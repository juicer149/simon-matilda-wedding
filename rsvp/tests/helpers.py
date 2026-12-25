from dataclasses import replace
from unittest.mock import patch

from django.conf import settings
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone

from rsvp import services
from rsvp.datatypes import Kind, Party, Person, Status
from rsvp.selectors import person_of

COMING, NOT_COMING = Status.COMING, Status.NOT_COMING
INFANT = Kind.INFANT


def adult(name='Astrid Exempel', **fields):
    return Person(**{'name': name, 'status': COMING, 'meal': 'fish', **fields})


def contact(name='Astrid Exempel', **fields):
    return adult(name, is_contact=True, **fields)


def infant(name='Maja Testberg', **fields):
    return Person(**{'name': name, 'status': COMING, 'kind': INFANT, **fields})


def as_saved(guest, **changes):
    return replace(person_of(guest), **changes)


def party(*people, email='astrid@example.se', message=''):
    return Party(email, message, people or (contact(),))


def create(*people, **fields):
    return services.create(party(*people, **fields), timezone.now())


def answer(**changes):
    """A reply for one, as the form posts it. None leaves a field out."""
    data = {
        'attending': 'yes', 'name': 'Astrid Exempel', 'email': 'astrid@example.se', 'message': '', 'version': '',
        'guests-TOTAL_FORMS': '1', 'guests-INITIAL_FORMS': '0', **row(0, 'contact', meal='fish'),
    }
    data.update({key.replace('guests_', 'guests-').replace('__', '-'): value for key, value in changes.items()})
    return {key: value for key, value in data.items() if value is not None}


def row(number, kind='guest', **fields):
    return {f'guests-{number}-{key}': value for key, value in {'kind': kind, 'status': 'coming', 'guest_id': '', **fields}.items()}


def as_form(submission, **changes):
    """What the browser posts from Mitt OSA when nothing has been touched."""
    guests = sorted(submission.guests.all(), key=lambda guest: not guest.is_contact)
    data = {
        'attending': 'yes' if submission.is_coming else 'no', 'name': submission.contact.name, 'email': submission.email,
        'message': submission.message, 'version': str(submission.version),
        'guests-TOTAL_FORMS': len(guests), 'guests-INITIAL_FORMS': len(guests),
    }
    for i, guest in enumerate(guests):
        kind = 'contact' if guest.is_contact else 'infant' if guest.kind == INFANT else 'guest'
        data |= row(i, kind, guest_id=guest.pk, status='coming' if guest.is_contact else guest.status, name=guest.name, allergies=list(guest.allergies), diet=guest.diet)
        if guest.meal:
            data[f'guests-{i}-meal'] = guest.meal
        if kind != 'infant':    # two radios, own transport is the empty one
            data[f'guests-{i}-bus'] = 'on' if guest.bus else ''
    return {**data, **changes}


class PageCase(TestCase):
    """Visits with the card opened. Mails go out at once, as they do outside
    a test's own transaction."""

    def setUp(self):
        for target, replacement in (
            ('rsvp.views.transaction.on_commit', lambda callback: callback()),
            ('rsvp.mails.Thread', NoThread),
        ):
            patcher = patch(target, replacement)
            patcher.start()
            self.addCleanup(patcher.stop)
        self.client.get(reverse('protection:card_link', args=[settings.GUEST_CODE]))

    def post(self, data, page='rsvp'):
        return self.client.post(reverse(page), data)


class NoThread:
    def __init__(self, target, args):
        self.start = lambda: target(*args)
