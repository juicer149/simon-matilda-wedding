"""The pages under /vardar/. Every one needs a login and every change is a POST."""
from functools import wraps

from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.core.paginator import Paginator
from django.http import Http404
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from audit import stats
from audit.models import Event
from rsvp import mails, services
from rsvp.models import Guest, Submission, food_needs

from . import cards, events, export, forms, replies
from . import guests as table
from .models import Card, Match

EVENTS_PER_PAGE = 50


def host_page(method):
    """A login first, the right method, and nothing kept by the browser."""
    def decorate(view):
        return wraps(view)(login_required(method(never_cache(view))))
    return decorate


@host_page(require_GET)
def guests(request):
    query = table.Query(request.GET)
    rows = table.rows(query)
    return render(request, 'hosts/guests.html', {
        'query': query, 'rows': rows, 'totals': table.totals(rows),
        'allergy_totals': table.allergy_totals(rows), 'replies': replies.details(rows),
        'export_query': query.address(),
    })


def _reply_row(pk):
    rows = [row for row in table.rows(table.Query({})) if row['submission'].pk == pk]
    if not rows:
        raise Http404
    return rows


@host_page(require_GET)
def reply(request, pk):
    return render(request, 'hosts/reply.html', {'reply': replies.details(_reply_row(pk))[0], 'cards': cards.of_reply(pk)})


def _sent(party):
    """What a host sent, listed like a saved reply (rsvp/people.html)."""
    meals = dict(Guest.Meal.choices)
    return [{
        'name': person.name, 'is_coming': person.status == Guest.Status.COMING,
        'meal': person.meal and meals[person.meal], 'bus': person.bus,
        'food': food_needs(person.allergies, person.diet),
    } for person in party.people]


@host_page(require_http_methods(['GET', 'POST']))
def edit_reply(request, pk):
    received_at = timezone.now()
    submission = get_object_or_404(Submission, pk=pk)

    def page(form, status=200, **context):
        return render(request, 'hosts/edit.html', {'form': form, 'submission': submission, **context}, status=status)

    if request.method == 'GET':
        return page(forms.saved(submission))
    if 'add' in request.POST:
        return page(forms.with_another(request.POST))
    form = forms.HostReply(data=request.POST)
    if not form.is_valid():
        return page(form, status=422)
    party = form.party()
    try:
        services.change(pk, party, form.version, host=request.user, received_at=received_at)
    except services.InvalidParty as error:
        form.error = str(error)
    except services.AlreadyReplied:
        form.error = 'Mejladressen används redan av ett annat svar.'
    except services.StaleVersion:
        # The reply as it is now, with what was sent beside it to compare.
        submission = Submission.objects.get(pk=pk)
        return page(forms.saved(submission), status=409, sent=party, sent_people=_sent(party))
    else:
        messages.success(request, 'Svaret är sparat.')
        return redirect('hosts:reply', pk)
    return page(form, status=422)


@host_page(require_POST)
def replace_link(request, pk):
    get_object_or_404(Submission, pk=pk)
    submission = services.replace_link(pk, host=request.user)
    if mails.send(mails.replaced_link, submission):
        messages.success(request, f'En ny länk har skickats till {submission.email}. Den gamla fungerar inte längre.')
    else:
        messages.error(request, 'Den gamla länken fungerar inte längre, men mejlet med den nya kom inte iväg. '
                                'Gästen kan be om länken på sidan Din länk.')
    return redirect('hosts:reply', pk)


@host_page(require_GET)
def export_guests(request):
    return export.response(table.rows(table.Query(request.GET)))


@host_page(require_GET)
def card_list(request):
    return render(request, 'hosts/cards.html', cards.overview())


@host_page(require_POST)
def add_cards(request):
    added, skipped, too_long = cards.add(request.POST.get('lines', ''), request.user)
    messages.success(request, f'{added} nya kort.' + (f' {skipped} fanns redan.' if skipped else ''))
    for line in too_long:
        messages.error(request, f'Raden är för lång och lades inte till: {line[:60]}…')
    return redirect('hosts:cards')


@host_page(require_POST)
def change_card(request, pk):
    if not cards.change(get_object_or_404(Card, pk=pk), request.POST.get('names', ''), request.user):
        messages.error(request, 'Kortet ändrades inte. Namnen saknas, är för långa eller finns redan på ett annat kort.')
    return redirect('hosts:cards')


@host_page(require_POST)
def remove_card(request, pk):
    cards.remove(get_object_or_404(Card, pk=pk), request.user)
    return redirect('hosts:cards')


def _posted(request, model, key):
    value = request.POST.get(key, '')
    if not value.isdecimal() or len(value) > 18:
        raise Http404
    return get_object_or_404(model, pk=value)


def _back(request, submission_pk):
    """To the page the button was pressed on: the reply's or the cards."""
    return redirect('hosts:reply', submission_pk) if request.POST.get('back') == 'reply' else redirect('hosts:cards')


@host_page(require_POST)
def add_match(request):
    card, submission = _posted(request, Card, 'card'), _posted(request, Submission, 'submission')
    cards.add_match(card, submission, request.user)
    return _back(request, submission.pk)


@host_page(require_POST)
def remove_match(request, pk):
    match = get_object_or_404(Match.objects.select_related('submission'), pk=pk)
    cards.remove_match(match, request.user)
    return _back(request, match.submission.pk)


@host_page(require_POST)
def dismiss_match(request):
    card, submission = _posted(request, Card, 'card'), _posted(request, Submission, 'submission')
    cards.dismiss(card, submission, request.user)
    return _back(request, submission.pk)


def _bars(rows, key):
    """Each row's share of the largest, for the width of its bar."""
    top = max((row[key] for row in rows), default=0)
    return [{**row, 'share': round(100 * row[key] / top) if top else 0} for row in rows]


@host_page(require_GET)
def log(request):
    kinds = list(Event.objects.order_by('kind').values_list('kind', flat=True).distinct())
    kind = request.GET.get('typ', '')
    found = Event.objects.select_related('host')
    if kind in kinds:
        found = found.filter(kind=kind)
    else:
        kind = ''
    page = Paginator(found, EVENTS_PER_PAGE).get_page(request.GET.get('sida'))
    return render(request, 'hosts/log.html', {
        'page': page, 'events': events.describe(page.object_list), 'kind': kind,
        'kinds': [(value, events.kind_name(value)) for value in kinds],
        'pages': _bars(stats.views_per_page(), 'views'), 'days': _bars(stats.visits_per_day()[::-1], 'visits'),
        'visits': stats.distinct_visits(),
    })
