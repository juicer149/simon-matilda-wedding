"""The personal link to Mitt OSA, and the reply this browser has opened.

A link holds the reply's id and link_key, signed, so asking for it again gives
the same link. The key is replaced when the address changes and when a host
asks for it (services.replace_link). The old link then stops working, and so
does every browser that opened it. That is how a lost phone is shut out, without
a list of browsers. The session holds the same two values and nothing of the
reply.

A mail to a changed address has a link that also carries a hash of that
address: confirming it there shows that the address works
(services.use_pending_email). It opens nothing once the guest has asked for yet
another address or another reply has this one, so a mistyped address does not
leave the reply open to a stranger.
Addresses never stand in a link, since links end up in server logs.
"""
from datetime import timedelta

from django.conf import settings
from django.core import signing
from django.db import transaction
from django.urls import reverse
from django.utils.crypto import constant_time_compare, salted_hmac

from protection import attempts
from protection.models import Attempt

from .models import Submission
from .rules import address

SESSION_KEY = 'rsvp_reply'
_signer = signing.Signer(salt='rsvp.link')


def _hash(email):
    return salted_hmac('rsvp.link.email', email).hexdigest()[:20]


def _find(submission_id, key):
    submission = Submission.objects.filter(pk=submission_id).first()
    return submission if submission and constant_time_compare(submission.link_key.hex, key) else None


def url(submission, *, for_pending_email=False):
    parts = [submission.pk, submission.link_key.hex]
    if for_pending_email:
        parts.append(_hash(submission.pending_email))
    return settings.SITE_URL + reverse('open_link', args=[_signer.sign_object(parts)])


def open_token(token):
    """(the reply or None, the pending address this link was sent to or '')"""
    try:
        submission_id, key, *email = _signer.unsign_object(token)
    except (signing.BadSignature, ValueError):
        return None, ''
    submission = _find(submission_id, key)
    if not submission or not email:
        return submission, ''
    if submission.pending_email and email == [_hash(submission.pending_email)]:
        return submission, submission.pending_email
    return (submission if email == [_hash(submission.email)] else None), ''


def opened_here(request, token):
    """An old link to the reply this browser already has open."""
    submission = reply(request)
    try:
        return submission is not None and _signer.unsign_object(token)[0] == submission.pk
    except signing.BadSignature:
        return False


def attach(request, submission):
    """This browser may now see and change the reply."""
    request.session.cycle_key()
    request.session[SESSION_KEY] = [submission.pk, submission.link_key.hex]


def reply(request):
    saved = request.session.get(SESSION_KEY)
    return _find(*saved) if saved else None


def forget(request):
    request.session.pop(SESSION_KEY, None)


@transaction.atomic
def may_mail(email):
    """Counts a mail with a link, and says no after a few in an hour.

    Counted alike whether or not the address has a reply. The reply's row is
    locked, so that many requests at once can not slip past the limit.
    """
    email = address(email)
    Submission.objects.select_for_update().filter(email=email).first()
    if attempts.count(Attempt.Kind.LINK, email, timedelta(hours=1)) >= settings.LINK_MAILS_PER_HOUR:
        return False
    attempts.add(Attempt.Kind.LINK, email)
    return True
