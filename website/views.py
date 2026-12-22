from datetime import date

from django.conf import settings
from django.shortcuts import redirect, render
from django.utils.http import url_has_allowed_host_and_scheme
from django.views.decorators.http import require_GET

from . import access, content


@require_GET
def home(request):
    days = (date.fromisoformat(settings.WEDDING['date']) - access.venue_now().date()).days
    return render(request, 'wedding/home.html', {'days_left': max(0, days)})


@require_GET
def program(request):
    return render(request, 'wedding/program.html', {'events': content.PROGRAM})


@require_GET
def info(request):
    return render(request, 'wedding/info.html', {'topics': content.TOPICS})


@require_GET
def invite(request):
    """The painted card. Opening it is, for now, what makes a guest invited."""
    request.session[access.INVITED] = True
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
        for key in (access.INVITED, access.ANSWER, access.PREVIEW_CLOSED):
            session.pop(key, None)
        if visit == 'invited':
            session[access.INVITED] = True
        if visit in ('answered', 'answered-closed'):
            session[access.ANSWER] = content.SAMPLE_ANSWER
        if visit in ('closed', 'answered-closed'):
            session[access.PREVIEW_CLOSED] = True
    session['preview_minutes'] = minutes if minutes.lstrip('-').isdecimal() else ''
    target = request.GET.get('next', '')
    safe = url_has_allowed_host_and_scheme(target, allowed_hosts={request.get_host()})
    return redirect(target if safe else 'home')
