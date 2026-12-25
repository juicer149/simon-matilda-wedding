from datetime import date, datetime
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import Client, override_settings
from django.urls import reverse

from audit.models import Event
from rsvp import datatypes, links, rules, services
from rsvp.models import Guest, Submission

from .helpers import PageCase, adult, answer, as_form, as_saved, contact, create, infant, row

MAIN = '<main'


class ReplyTests(PageCase):
    def saved(self):
        return Submission.objects.first()

    def test_a_reply_is_saved_and_confirmed(self):
        page = self.client.post(reverse('rsvp'), answer(message='Hej!'), follow=True)
        self.assertRedirects(page, reverse('receipt'))
        self.assertContains(page, 'Vi har skickat ett mejl till astrid@example.se')
        self.assertEqual((self.saved().email, self.saved().message, self.saved().contact.meal), ('astrid@example.se', 'Hej!', 'fish'))
        self.assertEqual([(message.to, message.subject) for message in mail.outbox], [(['astrid@example.se'], 'Tack för ditt svar · Simon & Matilda')])
        self.assertRedirects(self.client.get(reverse('rsvp')), reverse('my_rsvp'))
        self.assertContains(self.client.get(reverse('my_rsvp')), 'value="fish" checked')

    def test_the_session_holds_no_personal_details_of_the_party(self):
        self.post(answer())
        self.assertEqual(self.client.session[links.SESSION_KEY], [self.saved().pk, self.saved().link_key.hex])

    def test_a_new_reply_gets_a_new_session(self):
        before = self.client.session.session_key
        self.post(answer())
        self.assertNotEqual(self.client.session.session_key, before)

    def test_a_no_needs_only_name_and_email(self):
        self.assertRedirects(self.post(answer(attending='no', guests_0__meal=None)), reverse('receipt'))
        self.assertEqual([(g.name, g.status, g.meal) for g in Guest.objects.all()], [('Astrid Exempel', 'not_coming', '')])

    def test_a_no_with_an_error_does_not_ask_for_meals(self):
        page = self.post(answer(attending='no', email='', guests_0__meal=None))
        self.assertContains(page, 'Skriv din mejladress.', status_code=422)
        self.assertRegex(page.content.decode(), r'id="id_guests-0-meal_error" role="alert" hidden')

    def test_exactly_one_known_meal_per_guest(self):
        for meals in (None, ['fish', 'meat'], 'soup'):
            with self.subTest(meals):
                self.assertEqual(self.post(answer(guests_0__meal=meals)).status_code, 422)
        self.assertIsNone(self.saved())

    def test_special_food_is_chosen_and_written(self):
        self.post(answer(guests_0__allergies=['nuts', 'lactose'], guests_0__diet=' inte rå  lök '))
        contact = self.saved().contact
        self.assertEqual((contact.allergies, contact.diet), ({'lactose', 'nuts'}, 'inte rå lök'))
        page = self.client.get(reverse('my_rsvp'))
        self.assertContains(page, 'value="lactose" checked')
        self.assertContains(page, 'value="shellfish">')
        self.assertContains(page, 'value="inte rå lök"')

    def test_special_food_is_kept_when_the_form_is_drawn_again(self):
        # With an error, without JavaScript, and for a no.
        for change in ({'email': ''}, {'add': 'guest'}, {'attending': 'no', 'email': ''}):
            with self.subTest(change=change):
                page = self.post(answer(guests_0__allergies=['shellfish', 'nuts'], guests_0__diet='jordgubbar', **change))
                for text in ('value="shellfish" checked', 'value="nuts" checked', 'value="lactose">', 'value="jordgubbar"'):
                    self.assertContains(page, text, status_code=page.status_code)

    def test_an_unknown_allergy_is_refused_and_said(self):
        page = self.post(answer(guests_0__allergies=['nuts', 'soup']))
        self.assertContains(page, 'Välj bland alternativen i listan.', status_code=422)
        self.assertContains(page, 'value="nuts" checked', status_code=422)
        self.assertIsNone(self.saved())

    def test_an_infant_may_have_allergies(self):
        data = answer(**{'guests-TOTAL_FORMS': '2'}, **row(1, 'infant', name='Maja Testberg', allergies=['lactose'], diet='ägg'))
        self.assertRedirects(self.post(data), reverse('receipt'))
        maja = Guest.objects.get(kind='infant')
        self.assertEqual((maja.allergies, maja.diet, maja.meal, maja.bus), ({'lactose'}, 'ägg', '', False))

    def test_one_companion_and_one_infant(self):
        party = answer(**{'guests-TOTAL_FORMS': '3'}, **row(1, name='Nils Provsson', meal='veg', bus='on'), **row(2, 'infant', name='Maja Testberg', bus='on'))
        self.assertRedirects(self.post(party), reverse('receipt'))
        self.assertEqual([(g.kind, g.meal, g.bus) for g in Guest.objects.all()], [('adult', 'fish', False), ('adult', 'veg', True), ('infant', '', False)])

    def test_infants_are_not_asked_about_the_bus(self):
        page = self.post(answer(add='infant')).content.decode()
        self.assertEqual(page.split('<template')[0].count('partybussen</span>'), 1)

    def test_the_server_holds_the_guest_limits(self):
        two = answer(**{'guests-TOTAL_FORMS': '3'}, **row(1, name='Nils', meal='veg'), **row(2, name='Maja', meal='veg'))
        many = answer(**{'guests-TOTAL_FORMS': '4'}, **row(1, name='Nils', meal='veg'), **row(2, 'infant', name='Maja'), **row(3, 'infant', name='Olle'))
        self.assertContains(self.post(two), 'fler gäster än inbjudan gäller för', status_code=422)
        no_contact = answer(**{'guests-0-kind': 'guest', 'guests-0-name': 'Nils'})
        for data in (many, no_contact, answer(**{'guests-TOTAL_FORMS': '0'}), answer(**{'guests-TOTAL_FORMS': 'x'}), answer(guests_0__guest_id='7')):
            self.assertEqual(self.post(data).status_code, 422)
        self.assertIsNone(self.saved())

    def test_guests_can_be_added_and_removed_without_javascript(self):
        page = self.post(answer(add='guest', message='Hej!'))
        self.assertContains(page, 'name="guests-1-name"')
        self.assertContains(page, 'value="Astrid Exempel"')
        self.assertContains(page, 'Hej!')
        page = self.post(answer(remove='1', **{'guests-TOTAL_FORMS': '2'}, **row(1, name='Nils')))
        self.assertNotContains(page, 'name="guests-1-name"')
        self.assertIsNone(self.saved())

    def test_an_incomplete_address_is_explained(self):
        self.assertContains(self.post(answer(email='astrid')), 'Skriv en hel mejladress', status_code=422)

    def test_line_breaks_count_once_in_a_message(self):
        self.assertEqual(self.post(answer(message='hej\r\n' * 249 + 'hej!')).status_code, 302)
        self.client.post(reverse('forget'))
        page = self.post(answer(message='x' * 1001, email='annan@example.se'))
        self.assertContains(page, 'id="id_message_error"', status_code=422)

    def test_numbers_and_addresses_no_browser_sends(self):
        for name in ('remove', 'restore', 'guests-TOTAL_FORMS'):
            with self.subTest(name):
                self.assertLess(self.post({**answer(), 'attending': '', name: '9' * 5000}).status_code, 500)
        self.assertLess(self.post({**answer(attending='no'), 'guests-0-guest_id': '9' * 5000}).status_code, 500)
        self.client.post(reverse('forget'))
        # Longer in lower case than the column holds.
        self.assertEqual(self.post(answer(email='İ' * 64 + '@' + 'a.' * 90 + 'se')).status_code, 422)

    def test_typed_text_is_escaped(self):
        page = self.post(answer(name='<script>x</script>', email=''))
        self.assertNotContains(page, '<script>x', status_code=422)

    def test_the_same_receipt_when_the_address_has_a_reply(self):
        new = self.client.post(reverse('rsvp'), answer(), follow=True)
        first = self.saved()
        self.client.post(reverse('forget'))
        mail.outbox.clear()
        again = self.client.post(reverse('rsvp'), answer(name='Någon Annan', guests_0__meal='veg'), follow=True)
        self.assertEqual(again.content, new.content)
        self.assertEqual(again.redirect_chain, new.redirect_chain)
        self.assertEqual((Submission.objects.count(), self.saved().version, self.saved().contact.name), (1, first.version, 'Astrid Exempel'))
        self.assertEqual([message.subject for message in mail.outbox], ['Du har redan svarat · Simon & Matilda'])
        self.assertIn('Hej Astrid Exempel!', mail.outbox[0].body)
        self.assertNotIn(links.SESSION_KEY, self.client.session)
        self.assertRedirects(self.client.get(reverse('my_rsvp')), reverse('recover'))
        self.assertEqual(Event.objects.first().kind, 'rsvp.duplicate')

    def test_an_address_is_not_flooded(self):
        create()
        with patch('protection.turnstile.passed', return_value=True):
            for _ in range(5):
                page = self.client.post(reverse('rsvp'), answer(), follow=True)
                self.assertContains(page, 'Vi har skickat ett mejl')
        self.assertEqual(len(mail.outbox), 3)

    def test_a_fourth_reply_from_one_network_needs_the_check_and_keeps_what_was_typed(self):
        for number in range(3):
            self.post(answer(email=f'gast{number}@example.se'))
            self.client.post(reverse('forget'))
        self.assertContains(self.client.get(reverse('rsvp')), 'cf-turnstile')
        with patch('protection.turnstile.passed', return_value=False):
            page = self.post(answer(message='Hej!'))
        self.assertContains(page, 'inte är en robot', status_code=422)
        self.assertContains(page, 'Hej!', status_code=422)
        self.assertEqual(Submission.objects.count(), 3)
        with patch('protection.turnstile.passed', return_value=True):
            self.assertRedirects(self.post(answer()), reverse('receipt'))

    def test_a_reply_is_kept_when_the_code_changes(self):
        self.post(answer())
        with override_settings(GUEST_CODE='654321'):
            self.assertContains(self.client.get(reverse('my_rsvp')), 'Astrid Exempel')


class DeadlineTests(PageCase):
    def at(self, *moment):
        now = datetime(*moment, tzinfo=ZoneInfo('Europe/Stockholm'))
        for target in ('website.access.venue_now', 'rsvp.views.timezone.now'):
            patcher = patch(target, return_value=now)
            patcher.start()
            self.addCleanup(patcher.stop)

    @override_settings(RSVP_DEADLINE_DATE=date(2027, 6, 1))
    def test_the_deadline_day_itself_is_open(self):
        self.at(2027, 6, 1, 23, 59)
        self.assertEqual(self.post(answer(attending='')).status_code, 422)
        self.at(2027, 6, 2, 0, 0)
        self.assertContains(self.post(answer()), 'OSA är stängd')
        self.assertFalse(Submission.objects.exists())
        self.assertNotContains(self.client.get(reverse('home')), 'data-view="rsvp"')

    def test_after_the_deadline_a_reply_can_be_read_but_not_changed(self):
        self.post(answer(guests_0__bus='on'))
        self.assertContains(self.client.get(reverse('my_rsvp')), '>Spara</button>')
        with override_settings(RSVP_DEADLINE_DATE=date(2020, 1, 1)):
            page = self.post(as_form(Submission.objects.get(), name='Annan Person'), 'my_rsvp')
            for text in ('Astrid Exempel', 'Fisk', 'Partybuss'):
                self.assertContains(page, text)
            self.assertNotContains(page, '>Spara</button>')
        self.assertEqual(Submission.objects.get().contact.name, 'Astrid Exempel')

    def test_received_in_time_and_saved_after_midnight(self):
        with override_settings(RSVP_DEADLINE_DATE=date(2020, 1, 1)), patch('website.access.is_open', return_value=True):
            self.assertRedirects(self.post(answer()), reverse('rsvp'))
        self.assertFalse(Submission.objects.exists())


class MyRsvpTests(PageCase):
    def setUp(self):
        super().setUp()
        self.reply = create(contact(), adult('Nils Provsson', meal='veg', bus=True), infant())
        self.client.get(links.url(self.reply).removeprefix('http://127.0.0.1:8000'))
        self.astrid, self.nils, self.maja = self.reply.guests.all()

    def now(self):
        return Submission.objects.get(pk=self.reply.pk)

    def save(self, **changes):
        return self.client.post(reverse('my_rsvp'), as_form(self.now(), **changes), follow=True)

    def statuses(self):
        return {guest.name.split()[0]: guest.status for guest in Guest.objects.filter(submission=self.reply)}

    def test_changes_are_saved_without_a_mail(self):
        page = self.save(**{'guests-0-meal': 'meat', 'name': 'Astrid Exempelgren'})
        self.assertContains(page, 'Vi har sparat det.')
        self.assertEqual((self.now().contact.name, self.now().contact.meal), ('Astrid Exempelgren', 'meat'))
        self.assertEqual(mail.outbox, [])

    def test_a_companion_drops_out_and_comes_back(self):
        page = self.save(remove='1')
        self.assertContains(page, 'data-kind="guest" data-status="not_coming"')
        self.assertEqual(self.statuses()['Nils'], 'coming')     # not until it is saved
        self.save(**{'guests-1-status': 'not_coming'})
        self.assertEqual(self.statuses(), {'Astrid': 'coming', 'Nils': 'not_coming', 'Maja': 'coming'})
        self.assertContains(self.client.get(reverse('my_rsvp')), '<span class="away-name">Nils Provsson</span> kommer inte')
        page = self.save(restore='1')
        self.assertNotContains(page, 'data-status="not_coming"')
        self.save(**{'guests-1-status': 'coming'})
        nils = Guest.objects.get(pk=self.nils.pk)
        self.assertEqual((nils.status, nils.meal, nils.bus), ('coming', 'veg', True))

    def test_the_contact_leaves_and_the_companion_takes_over(self):
        page = self.save(remove='0', email='halv')
        self.assertContains(page, 'name="name" value="Nils Provsson"')
        self.assertContains(page, 'value="halv"')     # what was typed is kept
        forms = page.context['party'].guests.forms
        self.assertEqual([(form['guest_id'].value(), form['kind'].value(), form['status'].value()) for form in forms], [
            (str(self.nils.pk), 'contact', 'coming'), (str(self.astrid.pk), 'guest', 'not_coming'), (str(self.maja.pk), 'infant', 'coming'),
        ])
        data = as_form(self.now(), name='Nils Provsson')
        data |= row(0, 'contact', guest_id=self.nils.pk, meal='veg', bus='on') | row(1, guest_id=self.astrid.pk, status='not_coming', name='Astrid Exempel')
        self.post(data, 'my_rsvp')
        self.assertEqual((self.now().contact.name, self.now().email), ('Nils Provsson', 'astrid@example.se'))
        self.assertEqual(self.statuses(), {'Astrid': 'not_coming', 'Nils': 'coming', 'Maja': 'coming'})

    def test_the_transport_stays_as_chosen_when_the_form_is_drawn_again(self):
        # The radio for own transport posts guests-N-bus empty, it does not leave it out.
        for changes in ({'remove': '0'}, {'add': 'guest'}, {'attending': 'no', 'email': 'halv'}):
            with self.subTest(changes):
                forms = self.save(**changes).context['party'].guests.forms
                chosen = {int(form['guest_id'].value()): form['bus'].value() for form in forms if form['guest_id'].value()}
                self.assertEqual(chosen, {self.astrid.pk: False, self.nils.pk: True, self.maja.pk: False})

    def test_the_contact_can_only_leave_when_somebody_takes_over(self):
        way_out = 'name="remove" value="0">Kan inte komma längre'
        self.assertContains(self.client.get(reverse('my_rsvp')), way_out)
        self.save(**{'guests-1-status': 'not_coming'})
        self.assertNotContains(self.client.get(reverse('my_rsvp')), way_out)

    def test_no_and_yes_again(self):
        self.save(attending='no')
        self.assertEqual(set(self.statuses().values()), {'not_coming'})
        self.assertEqual(self.now().contact.name, 'Astrid Exempel')
        page = self.client.get(reverse('my_rsvp'))
        self.assertContains(page, 'data-answer="no"')
        self.assertContains(page, 'value="veg" checked')
        self.save(attending='yes', **{'guests-1-status': 'coming'})
        self.assertEqual(self.statuses(), {'Astrid': 'coming', 'Nils': 'coming', 'Maja': 'not_coming'})

    def test_allergies_are_saved_kept_and_shown_and_an_untouched_form_changes_nothing(self):
        self.save(**{'guests-1-allergies': ['shellfish', 'gluten'], 'guests-1-diet': 'kiwi'})
        saved = self.now()
        self.save()
        self.assertEqual((self.now().version, Event.objects.count()), (saved.version, 2))     # created, then the one change
        self.save(**{'guests-1-status': 'not_coming', 'guests-1-allergies': [], 'guests-1-diet': ''})
        self.save(restore='1')
        self.save(**{'guests-1-status': 'coming'})
        nils = Guest.objects.get(pk=self.nils.pk)
        self.assertEqual((nils.status, nils.allergies, nils.diet), ('coming', {'gluten', 'shellfish'}, 'kiwi'))
        with override_settings(RSVP_DEADLINE_DATE=date(2020, 1, 1)):
            self.assertContains(self.client.get(reverse('my_rsvp')), 'Gluten/celiaki, Skaldjur, kiwi')

    def test_allergies_follow_their_guest_when_the_contact_leaves(self):
        self.save(**{'guests-0-allergies': ['shellfish'], 'guests-1-allergies': ['nuts']})
        page = self.save(remove='0')
        forms = page.context['party'].guests.forms
        self.assertEqual([form['allergies'].value() for form in forms][:2], [['nuts'], ['shellfish']])

    def test_a_form_from_an_older_version(self):
        old = as_form(self.now(), message='Min hälsning')
        old['guests-1-meal'] = 'fish'
        self.save(**{'guests-0-meal': 'meat'})
        page = self.post(old, 'my_rsvp')
        self.assertContains(page, 'Svaret har ändrats', status_code=409)
        self.assertContains(page, 'Min hälsning', status_code=409)
        form = page.context['party']
        self.assertEqual((form.version, form.guests.forms[0]['meal'].value()), (self.now().version, 'meat'))
        self.assertEqual(self.now().message, '')
        self.assertEqual(self.post({**as_form(self.now()), 'version': ''}, 'my_rsvp').status_code, 409)

    def test_a_new_address_is_confirmed_by_its_mail(self):
        page = self.save(email='ny@example.se')
        self.assertContains(page, 'Vi har skickat ett mejl till ny@example.se')
        self.assertEqual((self.now().email, mail.outbox[0].to), ('astrid@example.se', ['ny@example.se']))
        self.assertContains(self.client.get(reverse('my_rsvp')), 'Vi byter till ny@example.se när')
        old, old_browser = links.url(self.reply).removeprefix('http://127.0.0.1:8000'), Client()
        self.assertRedirects(old_browser.get(old), reverse('my_rsvp'))
        self.assertEqual(self.now().email, 'astrid@example.se')     # an ordinary link shows nothing about it
        link = links.url(self.now(), for_pending_email=True).removeprefix('http://127.0.0.1:8000')
        scanner = Client()
        self.assertContains(scanner.get(link), 'Vill du använda ny@example.se')
        self.assertRedirects(scanner.get(reverse('my_rsvp')), reverse('recover'))
        self.assertEqual(self.now().email, 'astrid@example.se')     # a mail scanner opens links too
        self.assertRedirects(self.client.post(link), reverse('my_rsvp'))
        self.assertRedirects(self.client.get(link), reverse('my_rsvp'))
        self.assertEqual((self.now().email, self.now().pending_email), ('ny@example.se', ''))
        # Whoever read the mails at the old address is out, and the new one has the link.
        self.assertRedirects(old_browser.get(reverse('my_rsvp')), reverse('recover'))
        self.assertRedirects(old_browser.get(old), reverse('recover') + '?gammal')
        self.assertEqual((mail.outbox[-1].to, mail.outbox[-1].subject.split(' ·')[0]), (['ny@example.se'], 'Din nya länk till Mitt OSA'))
        self.assertIn(links.url(self.now()), mail.outbox[-1].body)

    def test_a_link_to_a_mistyped_address_opens_nothing_once_corrected(self):
        self.save(email='fel@example.se')
        old = links.url(self.now(), for_pending_email=True).removeprefix('http://127.0.0.1:8000')
        self.save(email='ny@example.se')
        stranger = Client()
        self.assertRedirects(stranger.post(old), reverse('recover') + '?gammal')
        self.assertRedirects(stranger.get(reverse('my_rsvp')), reverse('recover'))

    def test_an_address_taken_while_its_mail_was_on_the_way(self):
        self.save(email='ny@example.se')
        create(contact('Olle'), email='ny@example.se')
        link = links.url(self.now(), for_pending_email=True).removeprefix('http://127.0.0.1:8000')
        owner = Client()    # who reads the mail has a reply of their own, and gets no further into this one
        for ask in (owner.get, owner.post):
            self.assertContains(ask(link), 'används redan för ett annat svar', status_code=409)
        self.assertRedirects(owner.get(reverse('my_rsvp')), reverse('recover'))
        self.assertEqual(self.now().email, 'astrid@example.se')

    def test_a_taken_address_looks_the_same(self):
        create(contact('Olle'), email='olle@example.se')
        free = self.save(email='olga@example.se').content.decode().replace('olga', 'X')
        before = self.client.get(reverse('my_rsvp')).content.decode()
        taken = self.save(email='olle@example.se').content.decode().replace('olle', 'X')
        after = self.client.get(reverse('my_rsvp')).content.decode()
        self.assertEqual(free, taken)
        self.assertIn('Vi byter till olga@example.se', before)
        self.assertIn('Vi byter till olle@example.se', after)
        self.assertEqual([(message.to[0], message.subject.split(' ·')[0]) for message in mail.outbox], [('olga@example.se', 'Din nya mejladress'), ('olle@example.se', 'Du har redan svarat')])

    def test_guests_of_another_reply_can_not_be_reached(self):
        other = create(contact('Olle'), email='olle@example.se').contact
        page = self.save(**{'guests-1-guest_id': other.pk})
        self.assertEqual(page.status_code, 422)
        other.refresh_from_db()
        self.assertEqual(other.name, 'Olle')

    def test_a_host_s_larger_party_can_be_saved_by_the_guest(self):
        with patch.object(rules, 'room', return_value=datatypes.Room(9, 9, 9)):
            services.change(self.reply.pk, datatypes.Party('astrid@example.se', '', (
                *(as_saved(guest) for guest in self.reply.guests.all()), adult('Olle'), adult('Pia'))), self.reply.version, received_at=self.reply.created_at)
        self.assertContains(self.save(message='Tack!'), 'Vi har sparat det.')

    def test_the_form_has_room_for_a_place_from_a_host(self):
        self.assertContains(self.client.get(reverse('my_rsvp')), 'data-max-extra="2" data-max-guest="1" data-max-infant="1"')
        services.give_places(self.reply.pk, 1, host=get_user_model().objects.create_user('vard'))
        self.assertContains(self.client.get(reverse('my_rsvp')), 'data-max-extra="3" data-max-guest="2" data-max-infant="2"')

    def test_start_over_forgets_only_this_browser(self):
        self.assertRedirects(self.client.post(reverse('forget')), reverse('rsvp'))
        self.assertRedirects(self.client.get(reverse('my_rsvp')), reverse('recover'))
        self.assertTrue(Submission.objects.exists())
