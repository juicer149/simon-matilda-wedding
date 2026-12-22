"""Every write to the guest list and its links to the replies, each with its
log event in the same transaction.

    add_invitations(text, host) -> (added, skipped as already there, too long)
    change_invitation(invitation, text, host) -> bool
    remove_invitation(invitation, host)
    add_match(invitation, submission, host)      a host's yes
    remove_match(match, host)
    dismiss(invitation, submission, host)        a host's no
"""
from django.db import transaction

from audit.models import Event
from audit.services import record
from rsvp.models import Submission

from .models import Dismissed, Invitation, Match
from .rules import parse_names, same_people

MAX_LENGTH = Invitation._meta.get_field('names').max_length


def _log(kind, host, subject, **details):
    record(kind, actor=Event.Actor.HOST, host=host, subject=subject, details=details)


@transaction.atomic
def add_invitations(text, host):
    """One invitation per line. Returns (added, skipped as already there, too long)."""
    there = {same_people(invitation.names) for invitation in Invitation.objects.all()}
    new, skipped, too_long = [], 0, []
    for line in text.splitlines():
        names = parse_names(line)
        if not names:
            continue
        if len(names) > MAX_LENGTH:
            too_long.append(line)
        elif same_people(names) in there:
            skipped += 1
        else:
            there.add(same_people(names))
            new.append(Invitation(names=names))
    if new:
        Invitation.objects.bulk_create(new)
        _log('hosts.invitations_added', host, None, count=len(new))
    return len(new), skipped, too_long


@transaction.atomic
def change_invitation(invitation, text, host):
    """False if the names are empty, too long or another invitation's."""
    names = parse_names(text)
    others = {same_people(other.names) for other in Invitation.objects.exclude(pk=invitation.pk)}
    if not names or len(names) > MAX_LENGTH or same_people(names) in others:
        return False
    if names != invitation.names:
        invitation.names = names
        invitation.save(update_fields=['names'])
        _log('hosts.invitation_changed', host, invitation)
    return True


@transaction.atomic
def remove_invitation(invitation, host):
    _log('hosts.invitation_removed', host, invitation)   # while it still has its id
    invitation.delete()


@transaction.atomic
def add_match(invitation, submission, host):
    """The host's word: this reply answers this invitation, and no other by hand."""
    Submission.objects.select_for_update().get(pk=submission.pk)   # two presses at once: one after the other
    match = Match.objects.filter(submission=submission).first()
    if match and match.invitation_id == invitation.pk:
        return
    if match:
        remove_match(match, host)
    Dismissed.objects.filter(invitation=invitation, submission=submission).delete()
    Match.objects.create(invitation=invitation, submission=submission)
    _log('hosts.match_added', host, submission, invitation=invitation.pk)


@transaction.atomic
def remove_match(match, host):
    _log('hosts.match_removed', host, match.submission, invitation=match.invitation_id)
    match.delete()


@transaction.atomic
def dismiss(invitation, submission, host):
    _, created = Dismissed.objects.get_or_create(invitation=invitation, submission=submission)
    if created:
        _log('hosts.suggestion_dismissed', host, submission, invitation=invitation.pk)
