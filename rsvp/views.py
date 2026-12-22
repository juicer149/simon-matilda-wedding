from django.shortcuts import redirect, render
from django.views.decorators.http import require_GET, require_POST

from protection.views import ask_for_code
from website import access, content

from .forms import Party, RecoverForm, edited_rows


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
    if not access.is_invited(request):
        return ask_for_code(request)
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
