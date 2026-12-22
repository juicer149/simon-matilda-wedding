"""The guest list: reading it, writing it and ticking it off."""
import re

from django.db import transaction

from audit.models import Event
from audit.services import record
from rsvp.models import Submission
from rsvp.selectors import all_guests
from rsvp_rules.text import clean_line, is_name

from . import matching
from .models import Card, Dismissed, Match

MAX_LENGTH = Card._meta.get_field('names').max_length
_BETWEEN = re.compile(r'[,;&\t]|\s+och\s+', re.IGNORECASE)


def parse(line):
    """'Anna Berg och Erik Berg' -> 'Anna Berg, Erik Berg', or '' for no names."""
    names = (clean_line(part, None) for part in _BETWEEN.split(line.replace('\0', '')))
    return ', '.join(name for name in names if is_name(name))


def _same(names):
    """Two cards are the same if they name the same people, in any order."""
    return frozenset(matching.normalise(name) for name in names.split(',') if name.strip())


def _log(kind, host, subject, **details):
    record(kind, actor=Event.Actor.HOST, host=host, subject=subject, details=details)


@transaction.atomic
def add(text, host):
    """One card per line. Returns (added, skipped as already there, too long)."""
    there = {_same(card.names) for card in Card.objects.all()}
    new, skipped, too_long = [], 0, []
    for line in text.splitlines():
        names = parse(line)
        if not names:
            continue
        if len(names) > MAX_LENGTH:
            too_long.append(line)
        elif _same(names) in there:
            skipped += 1
        else:
            there.add(_same(names))
            new.append(Card(names=names))
    if new:
        Card.objects.bulk_create(new)
        _log('hosts.cards_added', host, None, count=len(new))
    return len(new), skipped, too_long


@transaction.atomic
def change(card, text, host):
    """False if the names are empty, too long or another card's."""
    names = parse(text)
    others = {_same(other.names) for other in Card.objects.exclude(pk=card.pk)}
    if not names or len(names) > MAX_LENGTH or _same(names) in others:
        return False
    if names != card.names:
        card.names = names
        card.save(update_fields=['names'])
        _log('hosts.card_changed', host, card)
    return True


@transaction.atomic
def remove(card, host):
    _log('hosts.card_removed', host, card)   # while it still has its id
    card.delete()


@transaction.atomic
def add_match(card, submission, host):
    """The host's word: this reply answers this card, and no other by hand."""
    Submission.objects.select_for_update().get(pk=submission.pk)   # two presses at once: one after the other
    match = Match.objects.filter(submission=submission).first()
    if match and match.card_id == card.pk:
        return
    if match:
        remove_match(match, host)
    Dismissed.objects.filter(card=card, submission=submission).delete()
    Match.objects.create(card=card, submission=submission)
    _log('hosts.match_added', host, submission, card=card.pk)


@transaction.atomic
def remove_match(match, host):
    _log('hosts.match_removed', host, match.submission, card=match.card_id)
    match.delete()


@transaction.atomic
def dismiss(card, submission, host):
    _, created = Dismissed.objects.get_or_create(card=card, submission=submission)
    if created:
        _log('hosts.suggestion_dismissed', host, submission, card=card.pk)


def overview():
    """Everything the cards page shows, in four queries."""
    cards = list(Card.objects.all())
    cards.sort(key=lambda card: matching.sort_key(card.names))
    matches = {match.submission_id: match for match in Match.objects.all()}
    replies = {}
    for guest in all_guests():
        replies.setdefault(guest.submission_id, []).append(guest)
    answered, suggestions, loose = matching.match(
        {card.pk: card.people for card in cards},
        {pk: [guest.name for guest in guests] for pk, guests in replies.items()},
        {pk: match.card_id for pk, match in matches.items()},
        set(Dismissed.objects.values_list('card_id', 'submission_id')),
    )

    def reply(pk, how=''):
        guests = replies[pk]
        return {
            'pk': pk, 'how': how, 'match': matches.get(pk),
            'names': ', '.join(guest.name for guest in guests),
            'coming': sum(guest.is_coming for guest in guests),
        }

    suggested = {pk for near in suggestions.values() for pk in near}
    return {
        'total': len(cards),
        'cards': cards,
        'answered': [(card, [reply(pk, how) for pk, how in answered[card.pk].items()]) for card in cards if card.pk in answered],
        'suggested': [(card, [reply(pk) for pk in suggestions[card.pk]]) for card in cards if card.pk in suggestions],
        'waiting': [card for card in cards if card.pk not in answered and card.pk not in suggestions],
        'loose': sorted(({**reply(pk), 'suggested': pk in suggested} for pk in loose), key=lambda row: matching.sort_key(row['names'])),
    }


def of_reply(pk):
    """The cards a reply answers or may answer, and those it can be linked to."""
    everything = overview()
    linked = [(card, reply) for card, replies in everything['answered'] for reply in replies if reply['pk'] == pk]
    suggested = [card for card, replies in everything['suggested'] if any(reply['pk'] == pk for reply in replies)]
    taken = {card.pk for card, _ in linked}
    return {'linked': linked, 'suggested': suggested, 'others': [card for card in everything['cards'] if card.pk not in taken]}
