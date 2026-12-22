from django.contrib.auth import get_user_model
from django.test import TestCase

from rsvp.models import Guest, GuestAllergy, Submission


def reply(*people, email=None, **fields):
    """A saved reply. Each person is a name or a dict of Guest's fields and allergies."""
    email = email or f'svar{Submission.objects.count()}@example.se'
    submission = Submission.objects.create(email=email, **fields)
    for position, person in enumerate(people):
        person = {'name': person} if isinstance(person, str) else dict(person)
        allergies = person.pop('allergies', ())
        adult = person.get('kind', 'adult') == 'adult'
        guest = Guest.objects.create(submission=submission, position=position, **{
            'status': 'coming', 'meal': 'meat' if adult else '', 'is_contact': position == 0, **person})
        GuestAllergy.objects.bulk_create(GuestAllergy(guest=guest, allergy=allergy) for allergy in allergies)
    return submission


class HostCase(TestCase):
    def setUp(self):
        self.host = get_user_model().objects.create_user('vard', password='ett-langt-testlosen')
        self.client.force_login(self.host, backend='django.contrib.auth.backends.ModelBackend')
