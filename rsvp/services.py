"""Every write to a reply goes through here.

Contract (raise, never return error codes):

    create(party, received_at) -> Submission
        A new reply. AlreadyReplied if the address has one.
    change(submission_id, party, expected_version, *, host=None, received_at) -> Submission
        Locks the row, checks the deadline for guests (DeadlinePassed; a host
        may always change), compares versions (StaleVersion), applies the
        party. Identical facts change neither data, version nor log.
    use_pending_email(submission_id, email, *, received_at) -> Submission
        Confirmed from the mail to it: the reply now has that address, unless
        the guest has asked for another since. AlreadyReplied if taken.
    resend_link(email) -> Submission | None
        The guest asked for the link again. It is the same link: anybody who
        knows an address may ask, and must not be able to shut its owner out.
    replace_link(submission_id, *, host) -> Submission
        A host replaces link_key, which ends the old link and its browsers.
    note_duplicate(email) -> Submission | None
        Logs that somebody replied with an address that has a reply.

A party is a plain structure (Party/Person dataclasses, defined here), so the
guest's form and the host's page save the same way. It describes the whole
household; what is unlikely or wrong in it is settled in one place:

    - A saved person who is left out is not coming. Nobody is deleted.
    - A saved person who is not coming keeps their choices as saved, and their
      name too unless a host corrects it.
    - A contact who is not coming hands over to the first coming adult. Without
      a coming adult nobody is coming.
    - Anything else that does not add up raises InvalidParty, whose text can be
      shown to the guest. TooMany is the same for more guests than a guest may add.

party.email from a guest is only a wish: a changed address waits in
pending_email. From a host it is used at once (AlreadyReplied if taken).

Each real change writes exactly one audit event in the same transaction,
naming the changed fields but never their values. Mails are not sent here:
the views send them with transaction.on_commit, since the page tells how it went.
"""
import uuid
from dataclasses import dataclass, field, replace
from typing import NamedTuple
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db import IntegrityError, transaction

from audit.models import Event
from audit.services import record
from rsvp_rules.email import looks_like_email, normalise
from rsvp_rules.text import clean_line, clean_text, is_name

from .models import Guest, GuestAllergy, Submission

LIMITS = settings.RSVP_LIMITS
COMING, NOT_COMING = Guest.Status.COMING, Guest.Status.NOT_COMING
ADULT, INFANT = Guest.Kind.ADULT, Guest.Kind.INFANT
COLUMNS = ('name', 'kind', 'status', 'is_contact', 'meal', 'diet', 'bus')
FACTS = (*COLUMNS, 'allergies')     # allergies have rows of their own
# People who dropped out stay in the reply. This only stops a guest from
# adding and removing people for ever.
MAX_PEOPLE = 20


@dataclass(frozen=True)
class Person:
    name: str
    status: str                 # Guest.Status
    kind: str = 'adult'         # Guest.Kind
    meal: str = ''
    diet: str = ''               # what is not among the allergies
    bus: bool = False
    is_contact: bool = False
    guest_id: int | None = None   # the Guest being changed; None adds one
    allergies: tuple[str, ...] = ()   # Guest.Allergy


@dataclass(frozen=True)
class Party:
    email: str
    message: str = ''
    people: tuple[Person, ...] = field(default_factory=tuple)


class ReplyError(Exception):
    pass


class AlreadyReplied(ReplyError):
    pass


class StaleVersion(ReplyError):
    pass


class DeadlinePassed(ReplyError):
    pass


class InvalidParty(ReplyError):
    def __init__(self, message='Något i svaret stämmer inte. Ladda om sidan och försök igen.'):
        super().__init__(message)


class TooMany(InvalidParty):
    def __init__(self):
        super().__init__('Sällskapet har fler gäster än inbjudan gäller för. Hör av dig till oss om något inte stämmer.')


class Room(NamedTuple):
    """How many a guest may have with them, besides the contact person."""
    extra: int
    companions: int
    infants: int


def before_deadline(moment):
    """The last day counts to midnight where the wedding is."""
    deadline = settings.RSVP_DEADLINE_DATE
    return deadline is None or moment.astimezone(ZoneInfo(settings.WEDDING['timeZone'])).date() <= deadline


def address(email):
    """One spelling per address: phones like to begin with a capital."""
    return normalise(email).lower()


def _companions_and_infants(people):
    coming = [person.kind for person in people if person.status == COMING]
    return max(coming.count(ADULT) - 1, 0), coming.count(INFANT)


def room(saved=()):
    """The usual limits, or what a host has already allowed this reply."""
    companions, infants = _companions_and_infants(saved)
    # At most one of the extra places is meant for an infant.
    for_infants = min(1, LIMITS.max_extra_guests)
    return Room(
        extra=max(LIMITS.max_extra_guests, companions + infants),
        companions=max(LIMITS.max_extra_guests - 1, for_infants, companions),
        infants=max(for_infants, infants),
    )


def _checked(person):
    person = replace(person, name=clean_line(person.name, LIMITS.name_max_length), diet=clean_line(person.diet, LIMITS.diet_max_length))
    if not is_name(person.name) or person.kind not in Guest.Kind.values or person.meal not in Guest.Meal.values:
        raise InvalidParty()
    if not set(person.allergies) <= set(Guest.Allergy.values):
        raise InvalidParty()
    # One order and no repeats, so that the same choices never count as a change.
    person = replace(person, allergies=tuple(key for key in Guest.Allergy.values if key in person.allergies))
    if person.kind == INFANT and (person.meal or person.bus or person.is_contact):
        raise InvalidParty()
    if person.kind == ADULT and person.status == COMING and not person.meal:
        raise InvalidParty('Välj kött, fisk eller vegetariskt för alla vuxna som kommer.')
    return person


def _as_saved(guest, **changes):
    return Person(**{**{fact: getattr(guest, fact) for fact in FACTS}, 'guest_id': guest.pk, **changes})


def _settle(party, saved, host):
    """The household as it will be stored. saved is {id: Guest}."""
    people = list(party.people)
    ids = [person.guest_id for person in people if person.guest_id is not None]
    if (len(set(ids)) != len(ids) or not saved.keys() >= set(ids) or sum(person.is_contact for person in people) != 1
            or not {person.status for person in people} <= set(Guest.Status.values)):
        raise InvalidParty()
    people += [_as_saved(guest, status=NOT_COMING, is_contact=False) for guest in saved.values() if guest.pk not in ids]

    adults = [person for person in people if person.kind == ADULT and person.status == COMING]
    if not adults:
        people = [replace(person, status=NOT_COMING) for person in people]
    elif not any(person.is_contact for person in adults):
        people = [replace(person, is_contact=person is adults[0]) for person in people]

    for i, person in enumerate(people):
        if person.guest_id is not None and person.status == NOT_COMING:
            # A no still tells who is answering, and a host may correct a spelling.
            name = {'name': person.name} if person.is_contact or host else {}
            people[i] = _as_saved(saved[person.guest_id], status=NOT_COMING, is_contact=person.is_contact, **name)
    people = [_checked(person) for person in people]

    if host is None:
        limit = room(saved.values())
        companions, infants = _companions_and_infants(people)
        if (companions > limit.companions or infants > limit.infants or companions + infants > limit.extra
                or len(people) > max(MAX_PEOPLE, len(saved))):
            raise TooMany()
    return people


def _contact_facts(party):
    email = address(party.email)    # checked as stored: İ grows in lower case
    if not looks_like_email(email, LIMITS.email_max_length):
        raise InvalidParty('Skriv en hel mejladress, till exempel namn@example.se.')
    return email, clean_text(party.message, LIMITS.message_max_length)


def _save_with_email(submission):
    """The database decides who was first with an address, so two at once are safe."""
    try:
        with transaction.atomic():
            submission.save()
    except IntegrityError:
        raise AlreadyReplied from None


def _record(kind, submission, *, host=None, **details):
    actor = Event.Actor.HOST if host else Event.Actor.GUEST
    record(kind, actor=actor, host=host, subject=submission, details=details)


def _store(guest, person, changed):
    for column in COLUMNS:
        setattr(guest, column, getattr(person, column))
    guest.save()
    if 'guest' in changed or 'allergies' in changed:
        GuestAllergy.objects.filter(guest=guest).delete()
        GuestAllergy.objects.bulk_create(GuestAllergy(guest=guest, allergy=allergy) for allergy in person.allergies)


@transaction.atomic
def create(party, received_at):
    if not before_deadline(received_at):
        raise DeadlinePassed
    email, message = _contact_facts(party)
    people = _settle(party, {}, None)
    submission = Submission(email=email, message=message)
    _save_with_email(submission)
    for position, person in enumerate(people):
        _store(Guest(submission=submission, position=position), person, ['guest'])
    _record('rsvp.created', submission)
    return submission


@transaction.atomic
def change(submission_id, party, expected_version, *, host=None, received_at):
    submission = Submission.objects.select_for_update().get(pk=submission_id)
    if host is None and not before_deadline(received_at):
        raise DeadlinePassed
    if str(submission.version) != str(expected_version):
        raise StaleVersion
    saved = {guest.pk: guest for guest in submission.guests.prefetch_related('allergy_rows')}
    email, message = _contact_facts(party)
    people = _settle(party, saved, host)

    fields, guests = set(), set()
    if host and email != submission.email:
        submission.email, submission.pending_email = email, ''
        fields.add('email')
    elif not host and email != (submission.pending_email or submission.email):
        submission.pending_email = '' if email == submission.email else email
        fields.add('pending_email')
    if message != submission.message:
        submission.message = message
        fields.add('message')
    # The old contact is saved before the new one: there is never more than one.
    position = max((guest.position for guest in saved.values()), default=-1)
    for person in sorted(people, key=lambda person: person.is_contact):
        guest = saved.get(person.guest_id)
        if guest is None:
            position += 1
            guest = Guest(submission=submission, position=position)
            changed = ['guest']
        else:
            changed = [fact for fact in FACTS if getattr(guest, fact) != getattr(person, fact)]
        if changed:
            _store(guest, person, changed)
            fields.update(changed)
            guests.add(guest.pk)

    if fields:
        submission.version = uuid.uuid4()
        _save_with_email(submission)
        _record('rsvp.changed', submission, host=host, fields=sorted(fields), guests=sorted(guests))
    return submission


@transaction.atomic
def use_pending_email(submission_id, email, *, received_at):
    submission = Submission.objects.select_for_update().get(pk=submission_id)
    if not email or submission.pending_email != email:
        return submission
    if not before_deadline(received_at):
        raise DeadlinePassed
    submission.email, submission.pending_email = submission.pending_email, ''
    submission.version = uuid.uuid4()
    _save_with_email(submission)
    _record('rsvp.changed', submission, fields=['email'], guests=[])
    return submission


def _locked(email):
    return Submission.objects.select_for_update().filter(email=address(email)).first()


@transaction.atomic
def resend_link(email):
    submission = _locked(email)
    if submission:
        _record('rsvp.link_sent', submission)
    return submission


@transaction.atomic
def replace_link(submission_id, *, host):
    submission = Submission.objects.select_for_update().get(pk=submission_id)
    submission.link_key = uuid.uuid4()
    submission.save(update_fields=['link_key'])
    _record('rsvp.link_replaced', submission, host=host)
    return submission


@transaction.atomic
def note_duplicate(email):
    submission = _locked(email)
    if submission:
        _record('rsvp.duplicate', submission)
    return submission
