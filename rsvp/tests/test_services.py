from datetime import UTC, date, datetime
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.utils import timezone

from audit.models import Event
from rsvp import datatypes, errors, rules, selectors, services
from rsvp.models import GuestAllergy, Submission

from .helpers import COMING, INFANT, NOT_COMING, adult, as_saved, contact, create, infant, party


class ServiceCase(TestCase):
    def change(self, submission, *people, version=None, host=None, at=None, **facts):
        """People are (guest, changes), or a Person for somebody new."""
        people = [entry if isinstance(entry, datatypes.Person) else as_saved(entry[0], **entry[1]) for entry in people]
        facts = {'email': submission.email, 'message': submission.message, **facts}
        return services.change(submission.pk, party(*people, **facts), version or submission.version, host=host, received_at=at or timezone.now())

    def state(self, submission):
        return [(guest.name, guest.status, guest.is_contact) for guest in submission.guests.all()]

    def details(self):
        return Event.objects.first().details


class CreateTests(ServiceCase):
    def test_a_reply_and_its_event(self):
        submission = create(contact(bus=True, diet=' Gluten  '), adult('Nils'), infant(), email=' Astrid@Example.SE ', message='Hej! ')
        self.assertEqual((submission.email, submission.message), ('astrid@example.se', 'Hej!'))
        self.assertEqual([guest.diet for guest in submission.guests.all()], ['Gluten', '', ''])
        event = Event.objects.get()
        self.assertEqual((event.kind, event.actor, event.subject_type, event.subject_id, event.details), ('rsvp.created', 'guest', 'rsvp.submission', str(submission.pk), {}))

    def test_an_address_replies_once_however_it_is_spelled(self):
        create()
        with self.assertRaises(errors.AlreadyReplied):
            create(contact('Någon Annan'), email='ASTRID@example.se')
        self.assertEqual((Submission.objects.count(), Event.objects.count()), (1, 1))

    def test_a_first_no_is_one_guest_with_a_name(self):
        submission = create(contact(status=NOT_COMING, meal=''))
        self.assertEqual(self.state(submission), [('Astrid Exempel', NOT_COMING, True)])
        self.assertFalse(submission.is_coming)

    def test_what_does_not_add_up(self):
        for people in (
            [adult()], [contact(), contact('Nils')], [infant(is_contact=True)], [contact(), infant(meal='fish')], [contact(), infant(bus=True)],
            [contact(meal='')], [contact(meal='soup')], [contact('123')], [contact(status='maybe')], [contact(guest_id=1)],
        ):
            with self.subTest(people), self.assertRaises(errors.InvalidParty):
                create(*people)
        with self.assertRaises(errors.InvalidParty):
            create(email='astrid')
        self.assertFalse(Submission.objects.exists())

    def test_guest_limits(self):
        for people in ([adult('Nils'), adult('Olle')], [infant(), infant('Olle')], [adult('Nils'), infant(), infant('Olle')]):
            with self.subTest(people), self.assertRaises(errors.TooMany):
                create(contact(), *people)

    def test_the_last_day_counts_to_midnight_at_the_venue(self):
        with override_settings(RSVP_DEADLINE_DATE=date(2027, 6, 1)):
            services.create(party(), datetime(2027, 6, 1, 21, 59, tzinfo=UTC))
            with self.assertRaises(errors.DeadlinePassed):
                services.create(party(email='nils@example.se'), datetime(2027, 6, 1, 22, 0, tzinfo=UTC))


class ChangeTests(ServiceCase):
    def setUp(self):
        self.reply = create(contact(bus=True), adult('Nils Provsson', meal='veg', diet='Nötter'), infant())
        self.astrid, self.nils, self.maja = self.reply.guests.all()

    def test_identical_facts_change_nothing(self):
        before = (self.reply.version, self.reply.updated_at)
        after = self.change(self.reply, (self.astrid, {}), (self.nils, {}), (self.maja, {}))
        self.assertEqual((after.version, after.updated_at), before)
        self.assertEqual(Event.objects.count(), 1)

    def test_one_event_names_fields_and_guests_but_no_values(self):
        after = self.change(self.reply, (self.astrid, {'bus': False}), (self.nils, {'diet': 'Skaldjur'}), (self.maja, {}), message='Hej')
        self.assertNotEqual(after.version, self.reply.version)
        self.assertEqual(Event.objects.count(), 2)
        self.assertEqual(self.details(), {'fields': ['bus', 'diet', 'message'], 'guests': [self.astrid.pk, self.nils.pk]})

    def test_an_old_version_is_refused(self):
        for version in (uuid4(), '', 'x'):
            with self.subTest(version), self.assertRaises(errors.StaleVersion):
                self.change(self.reply, (self.astrid, {'bus': False}), version=str(version) or 'none')
        self.assertEqual(Event.objects.count(), 1)

    def test_somebody_left_out_is_not_coming_and_keeps_their_choices(self):
        after = self.change(self.reply, (self.astrid, {}), (self.maja, {}))
        self.assertEqual(self.state(after), [('Astrid Exempel', COMING, True), ('Nils Provsson', NOT_COMING, False), ('Maja Testberg', COMING, False)])
        nils = after.guests.get(name='Nils Provsson')
        self.assertEqual((nils.meal, nils.diet), ('veg', 'Nötter'))
        self.assertEqual(self.details(), {'fields': ['status'], 'guests': [nils.pk]})

    def test_yes_no_yes_keeps_choices(self):
        no = self.change(self.reply, (self.astrid, {'status': NOT_COMING, 'meal': '', 'bus': False}))
        self.assertFalse(no.is_coming)
        astrid, nils, maja = no.guests.all()
        yes = self.change(no, (astrid, {'status': COMING}), (nils, {'status': COMING}), (maja, {'status': COMING}))
        self.assertEqual([(g.status, g.meal, g.diet, g.bus) for g in yes.guests.all()], [(COMING, 'fish', '', True), (COMING, 'veg', 'Nötter', False), (COMING, '', '', False)])

    def test_the_next_adult_takes_over_and_the_email_stays(self):
        after = self.change(self.reply, (self.astrid, {'status': NOT_COMING}), (self.maja, {}), (self.nils, {}))
        self.assertEqual(self.state(after), [('Astrid Exempel', NOT_COMING, False), ('Nils Provsson', COMING, True), ('Maja Testberg', COMING, False)])
        self.assertEqual(after.email, 'astrid@example.se')
        # Coming back makes her a guest like others.
        astrid, nils, maja = after.guests.all()
        back = self.change(after, (nils, {}), (astrid, {'status': COMING}), (maja, {}))
        self.assertEqual(back.contact.name, 'Nils Provsson')

    def test_somebody_new_can_take_over(self):
        after = self.change(self.reply, (self.astrid, {'status': NOT_COMING}), (self.nils, {'status': NOT_COMING}), adult('Olle'))
        self.assertEqual(after.contact.name, 'Olle')

    def test_an_infant_does_not_come_alone(self):
        after = self.change(self.reply, (self.astrid, {'status': NOT_COMING}), (self.maja, {}))
        self.assertFalse(after.is_coming)
        self.assertEqual(after.contact.name, 'Astrid Exempel')

    def test_guests_of_another_reply_are_refused(self):
        other = create(email='olle@example.se').guests.get()
        for people in ([(self.astrid, {}), (other, {'is_contact': False})], [(self.astrid, {}), (self.astrid, {'is_contact': False})]):
            with self.assertRaises(errors.InvalidParty):
                self.change(self.reply, *people)

    def test_only_coming_people_count_towards_the_limits(self):
        swapped = self.change(self.reply, (self.astrid, {}), adult('Olle'), (self.maja, {}))
        with self.assertRaises(errors.TooMany):
            self.change(swapped, *[(guest, {'status': COMING}) for guest in swapped.guests.all()])

    def test_people_can_not_be_added_for_ever(self):
        reply = self.reply
        for i in range(rules.MAX_PEOPLE - 3):
            reply = self.change(reply, (reply.contact, {}), adult(f'Nummer {i} a'))
        with self.assertRaises(errors.TooMany):
            self.change(reply, (reply.contact, {}), adult('En till'))

    def test_a_host_has_no_limits_or_deadline_and_the_guest_keeps_what_the_host_gave(self):
        host = get_user_model().objects.create_user('host')
        with override_settings(RSVP_DEADLINE_DATE=date(2020, 1, 1)):
            after = self.change(self.reply, (self.astrid, {}), (self.nils, {}), (self.maja, {}), adult('Olle'), adult('Pia'), host=host)
            self.assertEqual((Event.objects.first().actor, Event.objects.first().host), ('host', host))
            with self.assertRaises(errors.DeadlinePassed):
                self.change(after, *[(guest, {'diet': 'x'}) for guest in after.guests.all()])
        kept = self.change(after, *[(guest, {}) for guest in after.guests.all()], message='Tack!')
        self.assertEqual(kept.message, 'Tack!')
        with self.assertRaises(errors.TooMany):
            self.change(kept, *[(guest, {}) for guest in kept.guests.all()], adult('Lars'))


class PlacesTests(ServiceCase):
    def setUp(self):
        self.reply = create(contact(), adult('Nils'))
        self.host = get_user_model().objects.create_user('host')

    def everybody(self, reply):
        return [(guest, {}) for guest in reply.guests.all()]

    def test_a_place_from_a_host_can_be_used_by_the_guest(self):
        for new in (adult('Olle'), infant()):
            with self.subTest(new.kind):
                services.give_places(self.reply.pk, 0, host=self.host)
                full = self.change(self.reply, *self.everybody(self.reply)[:2], infant('Bo'), message=f'{new.kind}')
                with self.assertRaises(errors.TooMany):
                    self.change(full, *self.everybody(full), new)
                services.give_places(self.reply.pk, 1, host=self.host)
                # The form that was open can still be saved, and one place is one person.
                more = self.change(full, *self.everybody(full), new)
                with self.assertRaises(errors.TooMany):
                    self.change(more, *self.everybody(more), adult('Pia'))
                self.reply = self.change(more, *self.everybody(more)[:2])

    def test_somebody_a_host_brought_in_can_drop_out_and_come_back(self):
        full = self.change(self.reply, *self.everybody(self.reply), adult('Olle'), adult('Pia'), host=self.host)
        self.assertEqual(full.extra_places, 2)
        self.assertIn('extra_places', self.details()['fields'])
        fewer = self.change(full, *self.everybody(full)[:2])
        back = self.change(fewer, *[(guest, {'status': COMING}) for guest in fewer.guests.all()])
        self.assertEqual(selectors.counts()['coming'], 4)
        # Taken back: nobody is thrown out, and an untouched save gives nothing.
        services.give_places(back.pk, 0, host=self.host)
        self.assertEqual(self.change(back, *self.everybody(back), host=self.host).extra_places, 0)
        fewer = self.change(back, *self.everybody(back)[:2])
        with self.assertRaises(errors.TooMany):
            self.change(fewer, *[(guest, {'status': COMING}) for guest in fewer.guests.all()])


class AllergyTests(ServiceCase):
    def setUp(self):
        self.reply = create(contact(allergies=('nuts', 'gluten', 'nuts')), infant(allergies=['lactose']))
        self.astrid, self.maja = self.reply.guests.all()

    def test_one_row_each_and_read_in_the_order_of_the_list(self):
        self.assertEqual((self.astrid.allergies, self.maja.allergies), ({'gluten', 'nuts'}, {'lactose'}))
        self.assertEqual(self.astrid.food_needs, 'Gluten/celiaki, Nötter')
        self.assertEqual(GuestAllergy.objects.count(), 3)

    def test_the_same_choices_in_another_order_are_no_change(self):
        after = self.change(self.reply, (self.astrid, {'allergies': ('nuts', 'gluten')}), (self.maja, {}))
        self.assertEqual((after.version, Event.objects.count()), (self.reply.version, 1))

    def test_a_change_is_named_without_its_values(self):
        after = self.change(self.reply, (self.astrid, {'allergies': ('shellfish',)}), (self.maja, {}))
        self.assertNotEqual(after.version, self.reply.version)
        self.assertEqual(self.details(), {'fields': ['allergies'], 'guests': [self.astrid.pk]})
        self.assertEqual(after.guests.get(pk=self.astrid.pk).allergies, {'shellfish'})
        with self.assertRaises(errors.StaleVersion):
            self.change(self.reply, (self.astrid, {'allergies': ()}), (self.maja, {}))
        after = self.change(after, (self.astrid, {'allergies': ()}), (self.maja, {}))
        self.assertEqual(GuestAllergy.objects.filter(guest=self.astrid).count(), 0)

    def test_an_unknown_choice_is_not_stored(self):
        with self.assertRaises(errors.InvalidParty):
            self.change(self.reply, (self.astrid, {'allergies': ('gluten', 'soup')}), (self.maja, {}))
        with self.assertRaises(errors.InvalidParty):
            create(contact(allergies=('Laktos',)), email='olle@example.se')
        self.assertEqual(GuestAllergy.objects.count(), 3)

    def test_somebody_who_does_not_come_keeps_them(self):
        after = self.change(self.reply, (self.astrid, {'status': NOT_COMING, 'allergies': ()}))
        self.assertEqual([guest.allergies for guest in after.guests.all()], [{'gluten', 'nuts'}, {'lactose'}])


class EmailTests(ServiceCase):
    def setUp(self):
        self.reply = create()
        self.me = (self.reply.guests.get(), {})

    def test_a_new_address_waits_until_its_mail_is_opened(self):
        reply = self.change(self.reply, self.me, email='Ny@example.se')
        self.assertEqual((reply.email, reply.pending_email), ('astrid@example.se', 'ny@example.se'))
        self.assertEqual(self.details()['fields'], ['pending_email'])
        reply = services.use_pending_email(reply.pk, reply.pending_email, received_at=timezone.now())
        self.assertEqual((reply.email, reply.pending_email), ('ny@example.se', ''))
        self.assertNotEqual(reply.link_key, self.reply.link_key)
        self.assertEqual(Event.objects.count(), 3)
        services.use_pending_email(reply.pk, reply.pending_email, received_at=timezone.now())
        self.assertEqual(Event.objects.count(), 3)

    def test_asking_for_the_old_address_again_takes_it_back(self):
        reply = self.change(self.reply, self.me, email='ny@example.se')
        reply = self.change(reply, self.me, email='astrid@example.se')
        self.assertEqual(reply.pending_email, '')

    def test_a_taken_address_is_not_revealed_but_never_used(self):
        create(email='nils@example.se')
        reply = self.change(self.reply, self.me, email='nils@example.se', message='Hej')
        self.assertEqual((reply.message, reply.pending_email), ('Hej', 'nils@example.se'))
        with self.assertRaises(errors.AlreadyReplied):
            services.use_pending_email(reply.pk, reply.pending_email, received_at=timezone.now())

    def test_the_latest_to_ask_for_an_address_is_the_only_one_waiting(self):
        first = self.change(self.reply, self.me, email='ny@example.se')
        other = create(contact('Olle'), email='olle@example.se')
        other = self.change(other, (other.guests.get(), {}), email='ny@example.se')
        self.assertEqual(other.pending_email, 'ny@example.se')
        self.assertEqual({event.kind for event in Event.objects.all()}, {'rsvp.created', 'rsvp.changed', 'rsvp.waiting_ended'})
        # A form drawn while the first waited must not take the address back unseen.
        with self.assertRaises(errors.StaleVersion):
            self.change(first, self.me, email='ny@example.se', message='Hej')
        first.refresh_from_db()
        self.assertEqual((first.email, first.pending_email), ('astrid@example.se', ''))
        services.use_pending_email(first.pk, 'ny@example.se', received_at=timezone.now())
        self.assertEqual(services.use_pending_email(other.pk, 'ny@example.se', received_at=timezone.now()).email, 'ny@example.se')

    def test_a_host_changes_it_at_once(self):
        create(email='nils@example.se')
        host = get_user_model().objects.create_user('host')
        self.assertEqual(self.change(self.reply, self.me, email='ny@example.se', host=host).email, 'ny@example.se')
        self.reply.refresh_from_db()
        with self.assertRaises(errors.AlreadyReplied):
            self.change(self.reply, self.me, email='nils@example.se', host=host)


class SelectorTests(ServiceCase):
    def test_only_people_who_come_are_counted(self):
        create(contact(bus=True, diet='Nötter'), adult('Nils', meal='veg'), infant())
        reply = create(contact('Olle', bus=True, allergies=('nuts',)), adult('Pia', bus=True, allergies=('shellfish',)), email='olle@example.se')
        services.change(reply.pk, party(as_saved(reply.guests.get(name='Olle')), email=reply.email), reply.version, received_at=timezone.now())
        self.assertEqual(selectors.counts(), {
            'coming': 4, 'adults': 3, 'infants': 1, 'bus': 2, 'diet': 2, 'meat': 0, 'fish': 2, 'veg': 1, 'not_coming': 1, 'replies': 2,
        })
        self.assertEqual({guest.name for guest in selectors.bus_list()}, {'Astrid Exempel', 'Olle'})
        self.assertEqual({guest.name for guest in selectors.diet_list()}, {'Astrid Exempel', 'Olle'})
        self.assertEqual(selectors.coming_guests().filter(kind=INFANT).count(), 1)
