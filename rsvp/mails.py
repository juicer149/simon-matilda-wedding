"""The guests' five mails: the texts here, the look in templates/emails/.

The functions build a mail, ready to send(). A mail that fails is logged
without its address and never disturbs the reply, which is already saved.
"""
import logging
from datetime import date
from threading import Thread

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.defaultfilters import date as date_text
from django.template.loader import render_to_string
from django.templatetags.static import static

from . import links

logger = logging.getLogger(__name__)

TEXTS = {
    'confirmation': {
        'subject': 'Tack för ditt svar',
        'preheader': 'Ditt OSA är mottaget. Här är länken om du vill ändra något.',
        'heading': 'Tack för ditt svar!',
        'body': 'Hej {name}! Vi har tagit emot ditt OSA till bröllopet den {day}. '
                'Vill du se eller ändra ditt svar gör du det på Mitt OSA{until}.',
        'note': 'Länken är personlig och gäller ditt svar. Dela den bara med dem du svarade för.',
    },
    'already_replied': {
        'subject': 'Du har redan svarat',
        'preheader': 'Ditt tidigare svar finns kvar. Ändra det på Mitt OSA.',
        'heading': 'Du har redan svarat',
        'body': 'Hej {name}! Någon skrev nyss den här mejladressen i vårt OSA, men du har redan svarat, '
                'så ditt tidigare svar gäller fortfarande. Vill du ändra något gör du det på Mitt OSA.',
        'note': 'Var det inte du kan du bortse från det här mejlet. Inget har ändrats.',
    },
    'link_again': {
        'subject': 'Din länk till Mitt OSA',
        'preheader': 'Här är länken till ditt svar.',
        'heading': 'Din länk till Mitt OSA',
        'body': 'Hej {name}! Här är din länk, där du kan se och ändra ditt svar. Det är samma länk som förut.',
        'note': 'Bad du inte om länken kan du bortse från det här mejlet. Inget har ändrats.',
    },
    'replaced_link': {
        'subject': 'Din nya länk till Mitt OSA',
        'preheader': 'Du har fått en ny personlig länk. Den gamla slutar fungera.',
        'heading': 'Ny länk till Mitt OSA',
        'body': 'Hej {name}! Vi har gett dig en ny personlig länk. Den gamla länken slutar fungera, så använd den här i fortsättningen.',
        'note': 'Länken är personlig och gäller ditt svar. Dela den bara med dem du svarade för.',
    },
    'new_address': {
        'subject': 'Din nya mejladress',
        'preheader': 'Bekräfta att vi ska använda den här adressen.',
        'heading': 'Din nya mejladress',
        'body': 'Hej {name}! Öppna Mitt OSA och bekräfta, så använder vi den här adressen för ditt svar i fortsättningen.',
        'note': 'Länken är personlig och gäller ditt svar. Har du inte bytt mejladress kan du bortse från det här mejlet.',
    },
}


def _build(kind, submission, to, link):
    day = date_text(date.fromisoformat(settings.WEDDING['date']), 'j F Y')
    deadline = settings.RSVP_DEADLINE_DATE
    texts = {key: text.format(
        name=submission.contact.name, day=day, until=f', till och med {date_text(deadline, "j F")}' if deadline else '',
    ) for key, text in TEXTS[kind].items()}
    context = {**texts, 'link': link, 'day': day, 'monogram': settings.SITE_URL + static('assets/generated/monogram.png')}
    message = EmailMultiAlternatives(f'{texts["subject"]} · Simon & Matilda', render_to_string('emails/mail.txt', context), to=[to])
    message.attach_alternative(render_to_string('emails/mail.html', context), 'text/html')
    return message


def confirmation(submission):
    return _build('confirmation', submission, submission.email, links.url(submission))


def already_replied(submission):
    return _build('already_replied', submission, submission.email, links.url(submission))


def link_again(submission):
    return _build('link_again', submission, submission.email, links.url(submission))


def replaced_link(submission):
    return _build('replaced_link', submission, submission.email, links.url(submission))


def new_address(submission):
    return _build('new_address', submission, submission.pending_email, links.url(submission, for_pending_email=True))


def _guarded(step, kind, submission):
    try:
        return step()
    except Exception as error:   # noqa: BLE001
        # The mail service's own words may hold the address, so only its kind.
        logger.error('Mail %s for submission %s failed: %s', kind, submission.pk, type(error).__name__)


def send(build, submission):
    """Builds and sends one of the mails above. True if it was handed over."""
    return _guarded(lambda: build(submission).send(), build.__name__, submission) == 1


def send_later(build, submission):
    """Does not wait for the mail service, whose time would tell that there was
    a mail to send. Built first: a thread would need a database connection."""
    message = _guarded(lambda: build(submission), build.__name__, submission)
    if message:
        Thread(target=_guarded, args=(message.send, build.__name__, submission)).start()
