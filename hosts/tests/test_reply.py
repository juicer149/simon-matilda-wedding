"""What a host does with one reply."""
import io
from datetime import date
from unittest.mock import patch

from django.conf import settings
from django.core import mail
from django.core.management import call_command
from django.test import Client, override_settings
from django.urls import reverse

from audit.models import Event
from hosts.models import Dismissed, Invitation, Match
from rsvp import links
from rsvp.models import Guest, Submission

from .helpers import HostCase, reply


def as_form(submission, **changes):
    """What the browser posts when nothing on the edit page has been touched."""
    guests = sorted(submission.guests.all(), key=lambda guest: not guest.is_contact)
    data = {
        'email': submission.email, 'message': submission.message, 'contact': '0', 'version': str(submission.version),
        'people-TOTAL_FORMS': len(guests), 'people-INITIAL_FORMS': len(guests),
    }
    for number, guest in enumerate(guests):
        fields = {'guest_id': guest.pk, 'name': guest.name, 'kind': guest.kind, 'status': guest.status, 'meal': guest.meal,
                  'allergies': list(guest.allergies), 'diet': guest.diet}
        data |= {f'people-{number}-{key}': value for key, value in fields.items()}
        if guest.bus:
            data[f'people-{number}-bus'] = 'on'
    return {**data, **changes}


def person(number, **fields):
    fields = {'guest_id': '', 'name': '', 'kind': 'adult', 'status': 'coming', 'meal': 'veg', 'diet': '', **fields}
    return {f'people-{number}-{key}': value for key, value in fields.items()}


class EditTests(HostCase):
    def setUp(self):
        super().setUp()
        self.reply = reply('Anna Berg', 'Erik Berg', email='anna@example.se')
        self.address = reverse('hosts:edit_reply', args=[self.reply.pk])

    def post(self, **changes):
        return self.client.post(self.address, as_form(self.reply, **changes), follow=True)

    def guests(self):
        return {guest.name: guest for guest in Guest.objects.all()}

    def test_an_untouched_form_changes_nothing(self):
        self.assertEqual(self.client.get(self.address).status_code, 200)
        self.assertContains(self.post(), 'Svaret är sparat.')
        self.assertFalse(Event.objects.exists())

    @override_settings(RSVP_DEADLINE_DATE=date(2000, 1, 1))
    def test_everything_after_the_deadline_and_more_people_than_a_guest_may_add(self):
        data = {'email': 'ny@example.se', 'message': 'Hej', 'people-1-status': 'not_coming', 'people-1-name': 'Erik Bergh',
                'people-0-meal': 'fish', 'people-0-bus': 'on', 'people-0-diet': 'skaldjur', 'people-TOTAL_FORMS': 6,
                **person(2, name='Liv Berg'), **person(3, name='Bo Berg'), **person(4, name='Lill Berg', kind='infant'), **person(5)}
        self.assertContains(self.post(**data), 'Svaret är sparat.')
        saved = Submission.objects.get()
        self.assertEqual((saved.email, saved.message), ('ny@example.se', 'Hej'))
        guests = self.guests()
        self.assertEqual(set(guests), {'Anna Berg', 'Erik Bergh', 'Liv Berg', 'Bo Berg', 'Lill Berg'})
        self.assertEqual((guests['Anna Berg'].meal, guests['Anna Berg'].bus, guests['Anna Berg'].diet), ('fish', True, 'skaldjur'))
        self.assertEqual((guests['Erik Bergh'].status, guests['Erik Bergh'].meal), ('not_coming', 'meat'))
        self.assertEqual(guests['Lill Berg'].meal, '')
        event = Event.objects.get()
        self.assertEqual((event.kind, event.actor, event.host), ('rsvp.changed', 'host', self.host))
        self.assertNotIn('skaldjur', str(event.details))
        log = self.client.get(reverse('hosts:log'))
        self.assertContains(log, 'specialkost')
        self.assertNotContains(log, 'skaldjur')

    def test_allergies_are_edited_and_kept_when_a_row_is_added(self):
        response = self.client.post(self.address, {**as_form(self.reply, **{'people-1-allergies': ['nuts', 'shellfish']}), 'add': '1'})
        self.assertContains(response, 'value="nuts" id="id_people-1-allergies_2" checked')
        self.assertFalse(self.guests()['Erik Berg'].allergies)
        self.post(**{'people-1-allergies': ['nuts', 'shellfish']})
        self.assertEqual(self.guests()['Erik Berg'].allergies, {'nuts', 'shellfish'})
        self.assertEqual(Event.objects.get().details['fields'], ['allergies'])
        self.reply.refresh_from_db()
        self.assertContains(self.post(), 'Svaret är sparat.')
        self.assertEqual(Event.objects.count(), 1)     # untouched: no change
        self.post(**{'people-1-allergies': []})
        self.assertEqual(self.guests()['Erik Berg'].allergies, set())
        log = self.client.get(reverse('hosts:log'))
        self.assertContains(log, 'allergier för Erik Berg')

    def test_a_new_row_with_allergies_but_no_name_is_not_skipped(self):
        empty = {'people-TOTAL_FORMS': '3', **person(2)}
        before = self.guests()
        self.assertContains(self.post(**empty), 'Svaret är sparat.')
        self.assertEqual(self.guests(), before)
        for typed in ({'people-2-diet': 'jordnöt'}, {'people-2-allergies': ['nuts']}):
            with self.subTest(typed=typed):
                self.assertContains(self.client.post(self.address, as_form(self.reply, **{**empty, **typed})),
                                    'Skriv ett namn med bokstäver.', status_code=422)
                self.assertEqual(self.guests(), before)

    def test_an_unknown_allergy_is_refused(self):
        response = self.client.post(self.address, as_form(self.reply, **{'people-1-allergies': ['soup']}))
        self.assertEqual(response.status_code, 422)
        self.assertFalse(Event.objects.exists())

    def test_a_stale_form_shows_the_choices_that_were_sent(self):
        data = as_form(self.reply, **{'people-1-allergies': ['shellfish'], 'people-1-diet': 'kiwi'})
        self.post(message='Först')
        self.assertContains(self.client.post(self.address, data), 'Skaldjur, kiwi', status_code=409)

    def test_a_contact_who_is_not_coming_hands_over(self):
        self.post(**{'people-0-status': 'not_coming'})
        self.assertTrue(self.guests()['Erik Berg'].is_contact)

    def test_a_stale_form_saves_nothing_and_shows_both(self):
        data = as_form(self.reply, message='Gammalt')
        self.post(message='Först')
        response = self.client.post(self.address, data)
        self.assertEqual(response.status_code, 409)
        for text in ('Svaret har ändrats', 'Gammalt', 'Först', str(Submission.objects.get().version)):
            self.assertContains(response, text, status_code=409)
        self.assertEqual(Submission.objects.get().message, 'Först')

    def test_adding_a_row_saves_nothing(self):
        response = self.client.post(self.address, {**as_form(self.reply, message='Skrivet'), 'add': '1'})
        self.assertContains(response, 'Ny person')
        self.assertContains(response, 'Skrivet')
        self.assertContains(response, 'name="people-TOTAL_FORMS" value="3"')
        self.assertEqual(Submission.objects.get().message, '')

    def test_what_is_wrong_is_said(self):
        reply('Någon Annan', email='annan@example.se')
        for changes, text in (({'email': 'annan@example.se'}, 'används redan'), ({'people-1-meal': ''}, 'Välj mat.'),
                              ({'contact': ''}, 'Välj vem som är kontaktperson.'), ({'people-0-name': ''}, 'Skriv ett namn')):
            with self.subTest(text):
                self.assertContains(self.client.post(self.address, as_form(self.reply, **changes)), text, status_code=422)
        self.assertFalse(Event.objects.exists())

    def test_correcting_the_address_ends_the_old_link_and_mails_a_new_one(self):
        old = links.url(self.reply).removeprefix(settings.SITE_URL)
        guest = Client()
        guest.get(old)
        self.assertEqual(guest.get(reverse('my_rsvp')).status_code, 200)
        self.assertContains(self.post(email='anna.berg@example.se'), 'Svaret är sparat. En ny länk har skickats till anna.berg@example.se.')
        saved = Submission.objects.get()
        self.assertRedirects(guest.get(reverse('my_rsvp')), reverse('recover'))     # the browser that opened it
        self.assertEqual(links.open_token(old.rstrip('/').split('/')[-1])[0], None)
        self.assertEqual([message.to for message in mail.outbox], [['anna.berg@example.se']])
        self.assertIn(links.url(saved), mail.outbox[0].body)
        event = Event.objects.get()
        self.assertEqual((event.kind, event.details['fields']), ('rsvp.changed', ['email', 'link_key']))

    def test_the_link_stays_when_the_address_does(self):
        key = self.reply.link_key
        self.post(message='Hej', email='ANNA@example.se')
        self.assertEqual((Submission.objects.get().link_key, mail.outbox), (key, []))

    def test_extra_places_are_given_from_the_reply_s_page(self):
        address = reverse('hosts:give_places', args=[self.reply.pk])
        page = self.client.post(address, {'places': '1'}, follow=True)
        self.assertContains(page, 'Sällskapet har 1 extra plats.')
        self.assertContains(page, 'Extra platser: 1')
        self.assertContains(page, 'Ändrade antalet extra platser')
        self.client.post(address, {'places': '1'})
        for places in ('-1', '21', 'x', ''):
            with self.subTest(places):
                self.assertContains(self.client.post(address, {'places': places}, follow=True), 'Skriv ett antal mellan 0 och 20.')
        self.assertEqual((Submission.objects.get().extra_places, Event.objects.get().kind), (1, 'rsvp.places_given'))
        self.assertEqual(Submission.objects.get().version, self.reply.version)

    def test_a_new_link_is_mailed_and_ends_the_old(self):
        key = self.reply.link_key
        page = self.client.post(reverse('hosts:replace_link', args=[self.reply.pk]), follow=True)
        self.assertContains(page, 'En ny länk har skickats till anna@example.se.')
        self.assertNotEqual(Submission.objects.get().link_key, key)
        self.assertEqual(mail.outbox[0].to, ['anna@example.se'])
        self.assertIn('Den gamla länken slutar fungera', mail.outbox[0].body)
        self.assertEqual(Event.objects.get().kind, 'rsvp.link_replaced')

    def test_a_failed_link_mail_is_told(self):
        with patch('django.core.mail.backends.locmem.EmailBackend.send_messages', side_effect=OSError), self.assertLogs('rsvp.mails'):
            page = self.client.post(reverse('hosts:replace_link', args=[self.reply.pk]), follow=True)
        self.assertContains(page, 'kom inte iväg')


class InvitationLinkTests(HostCase):
    def setUp(self):
        super().setUp()
        self.reply = reply('Asa Lind')
        self.near = Invitation.objects.create(names='Åsa Lind')
        self.other = Invitation.objects.create(names='Utan Svar')
        self.page = reverse('hosts:reply', args=[self.reply.pk])

    def post(self, name, *args, **data):
        return self.client.post(reverse(f'hosts:{name}', args=args), data)

    def invitations(self):
        return self.client.get(self.page).context['invitations']

    def test_a_dismissed_suggestion_stays_away_until_linked_by_hand(self):
        self.assertEqual(self.invitations()['suggested'], [self.near])
        response = self.post('dismiss_match', invitation=self.near.pk, submission=self.reply.pk, back='reply')
        self.assertRedirects(response, self.page)
        self.assertEqual(self.invitations()['suggested'], [])
        self.assertEqual(self.client.get(reverse('hosts:invitations')).context['suggested'], [])
        self.post('add_match', invitation=self.near.pk, submission=self.reply.pk)
        self.assertFalse(Dismissed.objects.exists())
        self.assertEqual([invitation for invitation, _ in self.invitations()['linked']], [self.near])

    def test_linking_by_hand_moves_the_link(self):
        self.post('add_match', invitation=self.near.pk, submission=self.reply.pk, back='reply')
        self.post('add_match', invitation=self.other.pk, submission=self.reply.pk, back='reply')
        self.assertEqual(Match.objects.get().invitation, self.other)
        kinds = [event.kind for event in Event.objects.order_by('pk')]
        self.assertEqual(kinds, ['hosts.match_added', 'hosts.match_removed', 'hosts.match_added'])
        self.assertContains(self.client.get(self.page), 'kopplat av er')


class SeedTests(HostCase):
    @override_settings(DEBUG=True)
    def test_one_command_gives_replies_and_invitations(self):
        for _ in range(2):
            call_command('seed_demo', stdout=io.StringIO())
        context = self.client.get(reverse('hosts:invitations')).context
        self.assertTrue(context['answered'] and context['suggested'] and context['waiting'] and context['loose'])
        invitations = Invitation.objects.count()
        call_command('seed_demo', reset=True, stdout=io.StringIO())
        self.assertEqual(Invitation.objects.count(), invitations)
