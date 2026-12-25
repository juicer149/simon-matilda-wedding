"""Made-up invitations to go with the demo replies (see rsvp's seed_demo)."""
from .models import Invitation

UNANSWERED = ('Ines Exempelsson, Love Exempelsson', 'Tyra Påhittad', 'Folke Testberg, Siri Testberg', 'Malte Provén')


def _misspelt(name):
    """One letter doubled: close enough to be suggested, never exact."""
    middle = len(name) // 2
    return name[:middle] + name[middle] + name[middle:]


def add_invitations(submissions):
    """An invitation for most replies; every ninth has none and every sixth is misspelt."""
    invitations = []
    for number, submission in enumerate(submissions):
        if number % 9 == 8:
            continue
        names = [guest.name for guest in submission.guests.all() if guest.kind == 'adult']
        if number % 6 == 5:
            names = [_misspelt(name) for name in names]
        invitations.append(Invitation(names=', '.join(names)))
    invitations += [Invitation(names=names) for names in UNANSWERED]
    return Invitation.objects.bulk_create(invitations)
