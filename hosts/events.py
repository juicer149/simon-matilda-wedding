"""The log's events in plain Swedish, with names looked up as they are read."""
from django.utils.text import capfirst

from audit.models import Event
from rsvp.models import Guest

from .models import Invitation

# kind: (short name for the filter, what happened)
KINDS = {
    'rsvp.created': ('Nya svar', 'Nytt svar'),
    'rsvp.changed': ('Ändrade svar', 'Ändrat svar'),
    'rsvp.link_sent': ('Länk igen', 'Länken skickad igen'),
    'rsvp.link_replaced': ('Bytta länkar', 'Bytte personlig länk'),
    'rsvp.places_given': ('Extra platser', 'Ändrade antalet extra platser'),
    'rsvp.waiting_ended': ('Avbrutna adressbyten', 'Väntar inte längre på en ny mejladress: ett annat svar vill ha den'),
    'rsvp.duplicate': ('Dubbla svar', 'Svarade igen med samma adress'),
    'hosts.logged_in': ('Inloggningar', 'Loggade in'),
    'hosts.invitations_added': ('Tillagda inbjudningar', 'Lade till inbjudningar'),
    'hosts.invitation_changed': ('Ändrade inbjudningar', 'Ändrade en inbjudan'),
    'hosts.invitation_removed': ('Borttagna inbjudningar', 'Tog bort en inbjudan'),
    'hosts.match_added': ('Ihopkopplingar', 'Kopplade ett svar till en inbjudan'),
    'hosts.match_removed': ('Ångrade ihopkopplingar', 'Ångrade en koppling'),
    'hosts.suggestion_dismissed': ('Avfärdade förslag', 'Avfärdade ett förslag'),
}
# Names of the facts services.change writes in details['fields'].
FIELDS = {
    'email': 'mejl', 'pending_email': 'ny mejladress väntar', 'message': 'meddelande', 'link_key': 'ny personlig länk',
    'guest': 'ny person', 'extra_places': 'extra platser',
    'name': 'namn', 'status': 'vem som kommer', 'meal': 'mat', 'diet': 'specialkost', 'allergies': 'allergier', 'bus': 'buss',
    'kind': 'spädbarn', 'is_contact': 'kontaktperson',
}


def kind_name(kind):
    return KINDS[kind][0] if kind in KINDS else kind


def _extra(details, people):
    """What changed and for whom, never the values. Unknown shapes are left out."""
    parts = ', '.join(FIELDS.get(field, field) for field in details.get('fields', []))
    names = [people[pk] for pk in details.get('guests', []) if pk in people]
    if names:
        parts += f' för {", ".join(names)}'
    if 'count' in details:
        parts = f'{details["count"]} st'
    return parts


def _people(events):
    """{guest id: name} for those the events say something changed for."""
    ids = {pk for event in events for pk in event.details.get('guests', [])}
    return dict(Guest.objects.filter(pk__in=ids).values_list('pk', 'name')) if ids else {}


def _names(events):
    """{(subject_type, subject_id): name} for the replies and invitations mentioned."""
    ids = {'rsvp.submission': set(), 'hosts.invitation': set()}
    for event in events:
        if event.subject_type in ids and event.subject_id.isdecimal():
            ids[event.subject_type].add(int(event.subject_id))
    names = {}
    if ids['rsvp.submission']:
        for guest in Guest.objects.filter(submission_id__in=ids['rsvp.submission'], is_contact=True):
            names['rsvp.submission', str(guest.submission_id)] = guest.name
    if ids['hosts.invitation']:
        for invitation in Invitation.objects.filter(pk__in=ids['hosts.invitation']):
            names['hosts.invitation', str(invitation.pk)] = invitation.names
    return names


def who(event):
    if event.actor == Event.Actor.HOST and event.host:
        return capfirst(event.host.get_short_name() or event.host.get_username())
    return event.get_actor_display()


def describe(events, *, with_subject=True, people=None):
    """Events (with host preloaded) as rows for a template. At most three queries."""
    events = list(events)
    names = _names(events) if with_subject else {}
    people = _people(events) if people is None else people
    return [{
        'at': event.occurred_at,
        'what': KINDS[event.kind][1] if event.kind in KINDS else event.kind,
        'extra': _extra(event.details, people),
        'who': who(event),
        'subject': names.get((event.subject_type, event.subject_id), 'Borttaget' if event.subject_type else '') if with_subject else '',
    } for event in events]
