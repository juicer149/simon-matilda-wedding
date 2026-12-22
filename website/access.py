"""What a visitor may do with the RSVP.

Every card carries the same guest code, so a visit can be known to come from
an invitation but not from whom; guests give their name and email instead.
Invited means having given the code in use now (protection/). A browser that
has already replied keeps Mitt OSA without it.
"""
from datetime import datetime
from zoneinfo import ZoneInfo

from django.conf import settings

from protection.code import has_code

ANSWER = 'rsvp'
PREVIEW_CLOSED = 'preview_closed'


def venue_now():
    return datetime.now(ZoneInfo(settings.WEDDING['timeZone']))


def is_open(request):
    if settings.DESIGN_PREVIEW and request.session.get(PREVIEW_CLOSED):
        return False
    deadline = settings.RSVP_DEADLINE_DATE
    return deadline is None or venue_now().date() <= deadline


def answer(request):
    return request.session.get(ANSWER)


def is_invited(request):
    return has_code(request)


def rsvp_page(request):
    """The RSVP page the menu leads to, or None when it shows no RSVP."""
    if answer(request):
        return 'my_rsvp'
    if is_invited(request) and is_open(request):
        return 'rsvp'
    return None
