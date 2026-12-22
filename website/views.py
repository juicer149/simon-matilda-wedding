import re
from datetime import date

from django.conf import settings
from django.shortcuts import redirect, render
from django.utils.http import url_has_allowed_host_and_scheme
from django.views.decorators.http import require_GET

from protection import code
from rsvp import demo, links
from rsvp.datatypes import MEALS

from . import access, content


@require_GET
def home(request):
    return render(request, 'wedding/home.html', countdown(request))


# The ceremony, from the programme.
STARTS = next(event.time for event in content.PROGRAM if event.slug == 'church')


def countdown(request):
    """What the home page counts down to the ceremony with. home.js has the
    same rules and keeps it current."""
    hours, mins = map(int, STARTS.split('.'))
    starts = hours * 60 + mins
    # Minutes from the wedding day's midnight, as the program counts them.
    preview = request.session.get('preview_minutes') if settings.DESIGN_PREVIEW else None
    if preview:
        minutes = int(preview)
    else:
        now = access.venue_now()
        days = (now.date() - date.fromisoformat(settings.WEDDING['date'])).days
        minutes = days * 1440 + now.hour * 60 + now.minute

    left, clock = starts - minutes, False
    if minutes < 0:
        days = -(minutes // 1440)
        big, small = [days], 'dag kvar' if days == 1 else 'dagar kvar'
    elif left > 0:
        hours, mins = divmod(left, 60)
        big, small, clock = [f'{hours} tim', f'{mins} min'] if hours else [f'{mins} min'], 'kvar', True
    else:
        big, small = ['Idag' if minutes < 1440 else 'Tack'], ''
    return {'big': big, 'small': small, 'clock': clock, 'starts': starts}


@require_GET
def program(request):
    return render(request, 'wedding/program.html', {'events': content.PROGRAM, 'meals': MEALS})


@require_GET
def info(request):
    return render(request, 'wedding/info.html', {'topics': content.TOPICS})


@require_GET
def invite(request):
    """The painted card, for anyone. Its OSA asks for the code if needed."""
    return render(request, 'wedding/invite.html', {'rsvp_page': access.rsvp_page(request) or 'rsvp'})


@require_GET
def preview(request):
    """Design preview only: put the session in one of the kinds of visit."""
    session, visit, minutes = request.session, request.GET.get('visit'), request.GET.get('minutes', '')
    if visit == 'end':
        session.flush()
        return redirect('home')
    session['preview_on'] = True
    if visit:
        code.forget(request)
        session.pop(access.PREVIEW_CLOSED, None)
        links.forget(request)
        if visit == 'invited':
            code.remember(request)
        if visit in ('answered', 'answered-closed'):
            links.attach(request, demo.sample())
        if visit in ('closed', 'answered-closed'):
            session[access.PREVIEW_CLOSED] = True
    session['preview_minutes'] = minutes if re.fullmatch('-?[0-9]{1,6}', minutes) else ''
    target = request.GET.get('next', '')
    safe = url_has_allowed_host_and_scheme(target, allowed_hosts={request.get_host()})
    return redirect(target if safe else 'home')
