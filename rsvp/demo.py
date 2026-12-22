"""Made-up replies for local work. Every name and address is invented."""
import random
from datetime import UTC, datetime, timedelta

from django.utils import timezone

from . import services
from .models import Guest, Submission
from .services import Party, Person

COMING, NOT_COMING = Guest.Status.COMING, Guest.Status.NOT_COMING
EARLY = datetime(2000, 1, 1, tzinfo=UTC)    # so that a passed deadline does not stop a demo

FIRST = ('Alva', 'Birk', 'Cornelia', 'Douglas', 'Edith', 'Folke', 'Greta', 'Harry', 'Iris', 'Julius', 'Klara', 'Loke', 'Märta',
         'Nils', 'Ottilia', 'Pelle', 'Ronja', 'Sixten', 'Tyra', 'Ulf', 'Vera', 'Åke', 'Ängla', 'Östen')
LAST = ('Provsson', 'Exempelgren', 'Testberg', 'Låtsaslund', 'Påhittström', 'Demodal', 'Skissfors', 'Utkastman')
BABIES = ('Ebbe', 'Tuva', 'Lo', 'Vide')
DIETS = ('Inget fläsk', 'Äter inte ägg', 'Jordgubbar', 'Ingen koriander, tack')
MESSAGES = ('Vi längtar!', 'Så roligt, vi ses på dansgolvet.', 'Grattis i förskott!\nHälsa familjen.', 'Vi kommer direkt till kyrkan.')


def _adult(pick, name, **fields):
    choices = {
        'meal': pick.choice(('meat', 'meat', 'fish', 'veg')), 'bus': pick.random() < .6,
        'allergies': tuple(pick.sample(Guest.Allergy.values, pick.choice((1, 1, 2)))) if pick.random() < .2 else (),
        'diet': pick.choice(DIETS) if pick.random() < .1 else '',
    }
    return Person(name=name, status=COMING, **{**choices, **fields})


def _households():
    """40 households, the same every time."""
    pick = random.Random(807)
    names = [f'{first} {last}' for last in LAST for first in FIRST]
    pick.shuffle(names)
    for number in range(40):
        name = names.pop()
        family = name.split(' ', 1)[1]
        message = pick.choice(MESSAGES) if pick.random() < .3 else ''
        email = f'sallskap{number + 1}@example.se'
        if number % 8 == 5:
            yield Party(email, message, (Person(name=name, status=NOT_COMING, is_contact=True),))
            continue
        people = [_adult(pick, name, is_contact=True)]
        if number % 3:
            people.append(_adult(pick, f'{pick.choice(FIRST)} {family}' if number % 2 else names.pop()))
        if number % 6 == 2:
            people.append(Person(name=f'{pick.choice(BABIES)} {family}', status=COMING, kind=Guest.Kind.INFANT))
        yield Party(email, message, tuple(people))


def _changed_their_minds(submission, *, contact_leaves):
    """One of two drops out after replying."""
    people = [Person(
        guest_id=guest.pk, name=guest.name, kind=guest.kind, is_contact=guest.is_contact, meal=guest.meal, allergies=guest.allergies,
        diet=guest.diet, bus=guest.bus,
        status=NOT_COMING if guest.is_contact == contact_leaves else COMING,
    ) for guest in submission.guests.filter(kind=Guest.Kind.ADULT)]
    services.change(submission.pk, Party(submission.email, submission.message, tuple(people)), submission.version, received_at=EARLY)


def seed():
    """Adds the replies that are not there yet, and returns how many."""
    added = 0
    for number, party in enumerate(_households()):
        try:
            submission = services.create(party, EARLY)
        except services.AlreadyReplied:
            continue
        added += 1
        if number in (7, 14, 22, 31):
            _changed_their_minds(submission, contact_leaves=number % 2 == 0)
        # Spread over the last weeks, as they will arrive.
        Submission.objects.filter(pk=submission.pk).update(created_at=timezone.now() - timedelta(hours=17 * (40 - number)))
    return added


def sample():
    """The reply that ?preview=1 shows as already answered."""
    email = 'forhandsvisning@example.se'
    party = Party(email, '', (
        Person(name='Astrid Exempel', status=COMING, is_contact=True, meal='fish', bus=True),
        Person(name='Nils Provsson', status=COMING, meal='veg'),
    ))
    return Submission.objects.filter(email=email).first() or services.create(party, EARLY)
