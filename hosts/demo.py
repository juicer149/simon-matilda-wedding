"""Made-up cards to go with the demo replies (see rsvp's seed_demo)."""
from .models import Card

UNANSWERED = ('Ines Exempelsson, Love Exempelsson', 'Tyra Påhittad', 'Folke Testberg, Siri Testberg', 'Malte Provén')


def _misspelt(name):
    """One letter doubled: close enough to be suggested, never exact."""
    middle = len(name) // 2
    return name[:middle] + name[middle] + name[middle:]


def add_cards(submissions):
    """A card for most replies; every ninth has none and every sixth is misspelt."""
    cards = []
    for number, submission in enumerate(submissions):
        if number % 9 == 8:
            continue
        names = [guest.name for guest in submission.guests.all() if guest.kind == 'adult']
        if number % 6 == 5:
            names = [_misspelt(name) for name in names]
        cards.append(Card(names=', '.join(names)))
    cards += [Card(names=names) for names in UNANSWERED]
    return Card.objects.bulk_create(cards)
