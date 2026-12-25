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
from rsvp import links
from rsvp.rules import before_deadline

PREVIEW_CLOSED = 'preview_closed'


def venue_now():
    return datetime.now(ZoneInfo(settings.WEDDING['timeZone']))


def is_open(request):
    if settings.DESIGN_PREVIEW and request.session.get(PREVIEW_CLOSED):
        return False
    return before_deadline(venue_now())


def answer(request):
    """The saved reply (rsvp.Submission) this browser has opened, or None."""
    return links.reply(request)


def is_invited(request):
    return has_code(request)


def rsvp_page(request):
    """The RSVP page the menu leads to, or None when it shows no RSVP."""
    if answer(request):
        return 'my_rsvp'
    if is_invited(request) and is_open(request):
        return 'rsvp'
    return None
