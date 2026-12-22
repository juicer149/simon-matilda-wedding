"""Every read behind the hosts' pages: the guest table, a reply in full, and the
invitations ticked off against the replies."""
from audit.models import Event
from rsvp.selectors import all_guests

from . import events, matching
from .matching import normalise, sort_key
from .models import Dismissed, Invitation, Match


def guest_rows(query):
    """One dict per person who matches, in the order asked for."""
    households = {}
    for guest in all_guests():
        households.setdefault(guest.submission_id, []).append(guest)
    everyone = []
    for household in households.values():
        contact = next((guest for guest in household if guest.is_contact), household[0])
        for guest in household:
            everyone.append({
                'guest': guest, 'submission': guest.submission, 'contact': contact, 'household': household,
                'others': ', '.join(other.name for other in household if other.pk != guest.pk),
                'searched': f'{normalise(guest.name)} {normalise(guest.submission.email)}',
            })
    found = [row for row in everyone if query.keeps(row)]
    found.sort(key=lambda row: sort_key(row['guest'].name))
    if query.sort == 'sallskap':
        found.sort(key=lambda row: (sort_key(row['contact'].name), row['guest'].submission_id, row['guest'].position))
    elif query.sort == 'senast':
        found.sort(key=lambda row: (row['submission'].updated_at, row['guest'].submission_id, -row['guest'].position), reverse=True)
    return found


def reply_details(rows):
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


def invitation_overview():
    """Everything the invitations page shows, in four queries."""
    invitations = list(Invitation.objects.all())
    invitations.sort(key=lambda invitation: sort_key(invitation.names))
    matches = {match.submission_id: match for match in Match.objects.all()}
    replies = {}
    for guest in all_guests():
        replies.setdefault(guest.submission_id, []).append(guest)
    answered, suggestions, loose = matching.match(
        {invitation.pk: invitation.people for invitation in invitations},
        {pk: [guest.name for guest in guests] for pk, guests in replies.items()},
        {pk: match.invitation_id for pk, match in matches.items()},
        set(Dismissed.objects.values_list('invitation_id', 'submission_id')),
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
        'total': len(invitations),
        'invitations': invitations,
        'answered': [(each, [reply(pk, how) for pk, how in answered[each.pk].items()]) for each in invitations if each.pk in answered],
        'suggested': [(each, [reply(pk) for pk in suggestions[each.pk]]) for each in invitations if each.pk in suggestions],
        'waiting': [each for each in invitations if each.pk not in answered and each.pk not in suggestions],
        'loose': sorted(({**reply(pk), 'suggested': pk in suggested} for pk in loose), key=lambda row: sort_key(row['names'])),
    }


def invitations_of_reply(pk):
    """The invitations a reply answers or may answer, and those it can be linked to."""
    everything = invitation_overview()
    linked = [(invitation, reply) for invitation, replies in everything['answered'] for reply in replies if reply['pk'] == pk]
    suggested = [invitation for invitation, replies in everything['suggested'] if any(reply['pk'] == pk for reply in replies)]
    taken = {invitation.pk for invitation, _ in linked}
    others = [invitation for invitation in everything['invitations'] if invitation.pk not in taken]
    return {'linked': linked, 'suggested': suggested, 'others': others}
