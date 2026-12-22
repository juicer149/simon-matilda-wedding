"""The shared guest code. See the package docstring for the rules."""
from enum import Enum
from uuid import uuid4

from django.conf import settings
from django.utils.crypto import constant_time_compare, salted_hmac

from . import attempts, turnstile
from .client import counted_ip
from .models import Attempt

SESSION_KEY = 'guest_code'
VISIT_KEY = 'visit'


class Verdict(Enum):
    RIGHT = 'right'
    WRONG = 'wrong'
    CHECK = 'check'   # nothing is said about the code until the check is solved


def _fingerprint():
    return salted_hmac('protection.code', settings.GUEST_CODE).hexdigest()


def is_right(value):
    """Spaces are fine: a code may be printed as 123 456."""
    typed = ''.join(str(value).split())
    return bool(settings.GUEST_CODE) and constant_time_compare(typed.encode(), settings.GUEST_CODE.encode())


def needs_check(request):
    """Many wrong codes from everywhere together also ask for it: someone with
    a whole network of addresses would otherwise get three tries from each."""
    kind = Attempt.Kind.CODE
    return turnstile.needs_check(request, kind) or attempts.count_all(kind) >= settings.CODE_FAILURES_IN_ALL


def judge(request, typed):
    """Try a code, from the form or a QR link.

    The try is counted before the code is looked at and taken back unless it
    was wrong. Tries at the same moment thus see each other, and no more than
    the allowed number can slip through together.
    """
    kind, ip = Attempt.Kind.CODE, counted_ip(request)
    counted = attempts.add(kind, ip) if ip else None
    free = (
        counted is not None
        and attempts.count(kind, ip) <= settings.CODE_FAILURES_BEFORE_CHECK
        and attempts.count_all(kind) <= settings.CODE_FAILURES_IN_ALL
    )
    verdict = Verdict.CHECK
    if free or turnstile.passed(request):
        verdict = Verdict.RIGHT if is_right(typed) else Verdict.WRONG
    if counted and verdict != Verdict.WRONG:
        counted.delete()
    return verdict


def remember(request):
    """Under a new session key: one planted in the browser gains nothing."""
    request.session.cycle_key()
    request.session[SESSION_KEY] = _fingerprint()
    # For the page views (audit). Set here, so that reading a page never
    # writes to the session, where it could undo a reply sent meanwhile.
    request.session.setdefault(VISIT_KEY, uuid4().hex)


def has_code(request):
    """Whether this browser has given the code in use now."""
    saved = request.session.get(SESSION_KEY)
    return isinstance(saved, str) and constant_time_compare(saved, _fingerprint())


def visit(request):
    """A random id for this browser, blank without the code."""
    return request.session.get(VISIT_KEY, '') if has_code(request) else ''


def forget(request):
    request.session.pop(SESSION_KEY, None)
    request.session.pop(VISIT_KEY, None)
