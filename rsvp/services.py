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
        A host replaces link_key, which ends the old link and its browsers,
        and drops an address waiting to be confirmed.
    note_duplicate(email) -> Submission | None
        Logs that somebody replied with an address that has a reply.

A Party (datatypes.py) comes the same way from the guest's form and the host's
page. rules.settle() makes the household add up, or raises InvalidParty.

party.email from a guest is only a wish: a changed address waits in
pending_email. From a host it is used at once (AlreadyReplied if taken), and
link_key is replaced: the old address may have been somebody else's.

Each real change writes exactly one audit event in the same transaction,
naming the changed fields but never their values. Mails are not sent here:
the views send them with transaction.on_commit, since the page tells how it went.
"""
import uuid

from django.db import IntegrityError, transaction

from audit.models import Event
from audit.services import record

from .errors import AlreadyReplied, DeadlinePassed, StaleVersion
from .models import Guest, GuestAllergy, Submission
from .rules import address, before_deadline, contact_facts, settle
from .selectors import person_of

COLUMNS = ('name', 'kind', 'status', 'is_contact', 'meal', 'diet', 'bus')
FACTS = (*COLUMNS, 'allergies')     # allergies have rows of their own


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
        GuestAllergy.objects.bulk_create(GuestAllergy(guest=guest, allergy=allergy) for allergy in sorted(person.allergies))


@transaction.atomic
def create(party, received_at):
    if not before_deadline(received_at):
        raise DeadlinePassed
    email, message = contact_facts(party)
    people = settle(party, {})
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
    email, message = contact_facts(party)
    before = {pk: person_of(guest) for pk, guest in saved.items()}
    people = settle(party, before, by_host=host is not None)

    fields, guests = set(), set()
    if host and email != submission.email:
        submission.email, submission.pending_email = email, ''
        # Whoever got the mails at the wrong address has the link: end it.
        submission.link_key = uuid.uuid4()
        fields.update(('email', 'link_key'))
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
            changed = [fact for fact in FACTS if getattr(before[guest.pk], fact) != getattr(person, fact)]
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
    # A waiting address may be the stranger's: the next save would mail it again.
    # The new version stops a save already on its way from an old browser.
    submission.link_key, submission.version, submission.pending_email = uuid.uuid4(), uuid.uuid4(), ''
    submission.save(update_fields=['link_key', 'version', 'pending_email'])
    _record('rsvp.link_replaced', submission, host=host)
    return submission


@transaction.atomic
def note_duplicate(email):
    submission = _locked(email)
    if submission:
        _record('rsvp.duplicate', submission)
    return submission
