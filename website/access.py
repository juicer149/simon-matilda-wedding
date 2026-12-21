"""What a visitor may do with the RSVP.

Provisional: an invitation is only remembered in the session once the card
has been opened. Whether the QR code carries a shared or a personal code is
still to be decided (context/django-handoff.md), and this module is the one
place to change then.
"""
from datetime import datetime
from zoneinfo import ZoneInfo

from django.conf import settings

INVITED = 'invited'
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


def rsvp_page(request):
    """The RSVP page the menu leads to, or None when it shows no RSVP."""
    if answer(request):
        return 'my_rsvp'
    if request.session.get(INVITED) and is_open(request):
        return 'rsvp'
    return None
