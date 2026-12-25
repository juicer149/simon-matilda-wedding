"""The guest's pages under /osa/.

Every save ends on the receipt, which says what happened to the mail and never
more than is true. A reply with an address that already has one ends there
too, with the same words: only the mail tells the difference.
"""
from django.db import transaction
from django.shortcuts import redirect, render
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from protection import turnstile
from protection.models import Attempt
from protection.views import ask_for_code
from website import access, content

from . import links, mails, services
from .datatypes import MEALS, Status
from .errors import AlreadyReplied, DeadlinePassed, InvalidParty, StaleVersion
from .forms import RecoverForm, ReplyForm, edited
from .models import Submission
from .rules import before_deadline, food_needs

RECEIPT = 'rsvp_receipt'


def _form_page(request, template, form, *, status=200, **context):
    return render(request, template, {
        'party': form, 'examples': content.EXAMPLE_NAMES,
        'meals': MEALS, 'bus_text': content.BUS, **context,
    }, status=status)


def _invalid_page(request, template, form, error=None):
    if error:
        form.answer.add_error(None, str(error))
    return _form_page(request, template, form, status=422)


def _lines(people):
    """People as the guest reads them: name, dish, bus and special food."""
    meals = dict(MEALS)
    return [{
        'name': person.name, 'is_coming': person.status == Status.COMING,
        'meal': meals.get(person.meal), 'bus': person.bus,
        'food': food_needs(person.allergies, person.diet),
    } for person in people]


def _receipt(request, email, send=None):
    """To the receipt, after sending its mail once everything is saved."""
    request.session[RECEIPT] = {'email': email if send else '', 'mailed': False}

    def deliver():
        request.session[RECEIPT] = {'email': email, 'mailed': send()}
    if send:
        transaction.on_commit(deliver)
    return redirect('receipt')


def _tell_owner(email):
    """The address has a reply: its owner hears about it, nobody else."""
    if not links.may_mail(email):
        return True     # a few such mails have just been sent there
    owner = services.note_duplicate(email)
    return bool(owner) and mails.send(mails.already_replied, owner)


@never_cache
def rsvp(request):
    received_at = timezone.now()
    if access.answer(request):
        return redirect('my_rsvp')
    if not access.is_open(request):
        return render(request, 'rsvp/closed.html')
    if not access.is_invited(request):
        return ask_for_code(request)
    template = 'rsvp/form.html'
    if request.method != 'POST':
        return _form_page(request, template, ReplyForm(), check=turnstile.needs_check(request, Attempt.Kind.REPLY))
    if form := edited(request.POST):
        return _form_page(request, template, form)
    form = ReplyForm(data=request.POST)
    if not form.is_valid():
        return _invalid_page(request, template, form)
    if not turnstile.allows(request, Attempt.Kind.REPLY):
        return _form_page(request, template, form, status=422, check=True, ask_check=True)
    party = form.party()
    try:
        submission = services.create(party, received_at)
    except InvalidParty as error:
        return _invalid_page(request, template, form, error)
    except DeadlinePassed:
        return redirect('rsvp')
    except AlreadyReplied:
        request.session.cycle_key()     # as for a new reply; this browser is given nothing
        return _receipt(request, party.email, lambda: _tell_owner(party.email))
    links.attach(request, submission)
    return _receipt(request, party.email, lambda: mails.send(mails.confirmation, submission))


@never_cache
def my_rsvp(request):
    received_at = timezone.now()
    submission = access.answer(request)
    if not submission:
        return redirect('recover')
    if not access.is_open(request):
        people = _lines(submission.guests.prefetch_related('allergy_rows'))
        return render(request, 'rsvp/closed.html', {'saved': submission, 'people': people})
    template = 'rsvp/my_rsvp.html'
    if request.method != 'POST':
        return _form_page(request, template, ReplyForm(submission=submission))
    if form := edited(request.POST, submission):
        return _form_page(request, template, form)
    form = ReplyForm(data=request.POST, submission=submission)
    if not form.is_valid():
        return _invalid_page(request, template, form)
    party = form.party()
    try:
        submission = services.change(submission.pk, party, form.version, received_at=received_at)
    except InvalidParty as error:
        return _invalid_page(request, template, form, error)
    except DeadlinePassed:
        return redirect('my_rsvp')
    except StaleVersion:
        # The reply as it is now, with what was sent beside it to compare.
        sent = [person for person in party.people if person.status == Status.COMING]
        current = Submission.objects.get(pk=submission.pk)
        return _form_page(request, template, ReplyForm(submission=current), status=409,
                          stale=True, sent=_lines(sent), sent_message=party.message)
    pending = submission.pending_email
    return _receipt(request, pending, (lambda: _ask_new_address(submission)) if pending else None)


def _ask_new_address(submission):
    """The same words on the page whether or not another reply has the address."""
    if Submission.objects.filter(email=submission.pending_email).exists():
        return _tell_owner(submission.pending_email)
    return not links.may_mail(submission.pending_email) or mails.send(mails.new_address, submission)


@never_cache
@require_GET
def receipt(request):
    submission, sent = access.answer(request), request.session.get(RECEIPT)
    if not submission and not sent:
        return redirect('rsvp')
    # The menu is the same too when the address already had a reply.
    return render(request, 'rsvp/receipt.html', {'sent': sent, 'rsvp_page': 'my_rsvp'})


def _address_taken(request, email):
    """Told only to somebody who reads the address's mail, who gets no further."""
    return render(request, 'rsvp/new_address.html', {'email': email, 'taken': True}, status=409)


@never_cache
@require_http_methods(['GET', 'HEAD', 'POST'])
def open_link(request, token):
    """The link in a mail. It works without the guest code, and leaves the
    address bar before anybody can copy it from there. Only a new address
    stops to be confirmed: mail scanners open links too, and must not do that.

    HEAD is allowed since Django logs the address of a method it refuses."""
    received_at = timezone.now()
    submission, new_email = links.open_token(token)
    if not submission:
        return redirect('my_rsvp') if links.opened_here(request, token) else redirect(f'{reverse("recover")}?gammal')
    if new_email and Submission.objects.filter(email=new_email).exists():
        return _address_taken(request, new_email)
    new_email = new_email if before_deadline(received_at) else ''
    if new_email and request.method != 'POST':
        return render(request, 'rsvp/new_address.html', {'email': new_email})
    if new_email:
        try:
            submission = services.use_pending_email(submission.pk, new_email, received_at=received_at)
        except AlreadyReplied:
            return _address_taken(request, new_email)
        transaction.on_commit(lambda: mails.send(mails.replaced_link, submission))
    links.attach(request, submission)
    return redirect('my_rsvp')


@require_POST
def forget(request):
    """Not you? Start over: this browser forgets the reply, nothing else."""
    links.forget(request)
    request.session.pop(RECEIPT, None)
    return redirect('rsvp')


@never_cache
@require_http_methods(['GET', 'HEAD', 'POST'])
def recover(request):
    """The same reply whether or not the address has answered."""
    form = RecoverForm(request.POST or None)
    if not form.is_valid():
        return render(request, 'rsvp/recover.html', {
            'form': form, 'old_link': 'gammal' in request.GET, 'check': turnstile.needs_check(request, Attempt.Kind.LINK),
        })
    if not turnstile.allows(request, Attempt.Kind.LINK):
        return render(request, 'rsvp/recover.html', {'form': form, 'check': True, 'ask_check': True}, status=422)
    email = form.cleaned_data['email']
    if links.may_mail(email):
        submission = services.resend_link(email)
        if submission:
            transaction.on_commit(lambda: mails.send_later(mails.link_again, submission))
    return render(request, 'rsvp/recover.html', {'sent_to': email})
