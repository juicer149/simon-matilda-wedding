"""The shared guest code. See the package docstring for the rules."""
from django.conf import settings
from django.utils.crypto import constant_time_compare, salted_hmac

SESSION_KEY = 'guest_code'


def _fingerprint():
    return salted_hmac('protection.code', settings.GUEST_CODE).hexdigest()


def is_right(value):
    """Spaces are fine: a code may be printed as 123 456."""
    typed = ''.join(str(value).split())
    return bool(settings.GUEST_CODE) and constant_time_compare(typed.encode(), settings.GUEST_CODE.encode())


def remember(request):
    request.session[SESSION_KEY] = _fingerprint()


def has_code(request):
    """Whether this browser has given the code in use now."""
    saved = request.session.get(SESSION_KEY)
    return isinstance(saved, str) and constant_time_compare(saved, _fingerprint())


def forget(request):
    request.session.pop(SESSION_KEY, None)
