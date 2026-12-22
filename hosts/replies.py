"""One household's reply in full, for the dialog and its own page."""
from audit.models import Event

from . import events


def details(rows):
    """The replies behind these rows, with their history, in one query."""
    replies = {row['submission'].pk: row for row in rows}
    history = {}
    if replies:
        found = Event.objects.filter(subject_type='rsvp.submission', subject_id__in=[str(pk) for pk in replies]).select_related('host')
        for event in found:
            history.setdefault(int(event.subject_id), []).append(event)
    people = {guest.pk: guest.name for row in replies.values() for guest in row['household']}
    return [{
        'submission': row['submission'],
        'contact': row['contact'],
        'people': row['household'],
        'history': events.describe(history.get(pk, []), with_subject=False, people=people),
        'changed': (row['submission'].updated_at - row['submission'].created_at).total_seconds() > 60,
    } for pk, row in replies.items()]
