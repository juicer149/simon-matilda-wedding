from django.core.management import CommandError, call_command
from django.test import TestCase, override_settings

from rsvp import demo, selectors
from rsvp.models import Guest, GuestAllergy, Submission


class SeedTests(TestCase):
    def test_only_while_debugging(self):
        with self.assertRaises(CommandError):
            call_command('seed_demo', reset=True)

    @override_settings(DEBUG=True)
    def test_varied_replies_that_can_be_seeded_again(self):
        for reset in (False, False, True):
            call_command('seed_demo', reset=reset, verbosity=0)
            self.assertEqual(Submission.objects.count(), 40)
        counts = selectors.counts()
        for part in ('infants', 'bus', 'diet', 'meat', 'fish', 'veg', 'not_coming'):
            self.assertGreater(counts[part], 1, part)
        self.assertGreater(GuestAllergy.objects.count(), 5)
        # Two where the contact person has handed over.
        self.assertEqual(Guest.objects.filter(is_contact=True, position=1).count(), 2)

    def test_the_sample_is_made_once(self):
        self.assertEqual(demo.sample(), demo.sample())
