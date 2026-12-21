from datetime import date

from django.conf import settings
from django.shortcuts import redirect, render
from django.utils.http import url_has_allowed_host_and_scheme
from django.views.decorators.http import require_GET, require_POST

from . import access, content
from .forms import Party, RecoverForm, edited_rows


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


def _form_page(request, template, party):
    return render(request, template, {
        'party': party, 'examples': content.EXAMPLE_NAMES,
        'meals': content.MEALS, 'bus_text': content.BUS,
    }, status=422 if party.data is not None else 200)


def _handle(request, template, saved=None):
    if request.method != 'POST':
        return _form_page(request, template, Party(saved=saved))
    edited = edited_rows(request.POST)
    if edited:
        return _form_page(request, template, edited)
    party = Party(data=request.POST)
    if not party.is_valid():
        return _form_page(request, template, party)
    request.session[access.ANSWER] = party.cleaned()
    return redirect('receipt')


def rsvp(request):
    if access.answer(request):
        return redirect('my_rsvp')
    if not access.is_open(request):
        return render(request, 'rsvp/closed.html')
    if not request.session.get(access.INVITED):
        return redirect('invite')
    return _handle(request, 'rsvp/form.html')


def my_rsvp(request):
    saved = access.answer(request)
    if not saved:
        return redirect('recover')
    if not access.is_open(request):
        meals = dict(content.MEALS)
        guests = [{**guest, 'name': guest['name'] or saved['name'], 'meal': meals.get(guest['meal'])} for guest in saved['guests']]
        return render(request, 'rsvp/closed.html', {'saved': {**saved, 'guests': guests}})
    return _handle(request, 'rsvp/my_rsvp.html', saved)


@require_GET
def receipt(request):
    saved = access.answer(request)
    return render(request, 'rsvp/receipt.html', {'saved': saved}) if saved else redirect('rsvp')


@require_POST
def forget(request):
    """Not you? Start over: this browser forgets the answer."""
    request.session.pop(access.ANSWER, None)
    return redirect('rsvp')


def recover(request):
    """The same reply whether or not the address has answered."""
    form = RecoverForm(request.POST or None)
    sent_to = form.cleaned_data['email'] if form.is_valid() else None
    return render(request, 'rsvp/recover.html', {'form': form, 'sent_to': sent_to})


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
