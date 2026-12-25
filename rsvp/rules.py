"""What a reply may be: limits and pure checks. No queries, no writes, no
clock, and no import of the app's models.

settle() makes the household add up, in one place for guests and hosts:

    - A saved person who is left out is not coming. Nobody is deleted.
    - A saved person who is not coming keeps their choices as saved, and their
      name too unless a host corrects it.
    - A contact who is not coming hands over to the first coming adult. Without
      a coming adult nobody is coming.
    - Anything else that does not add up raises InvalidParty. TooMany is the
      same for more guests than a guest may add.
"""
from dataclasses import replace
from zoneinfo import ZoneInfo

from django.conf import settings

from rsvp_rules.email import looks_like_email, normalise
from rsvp_rules.text import clean_line, clean_text, is_name

from .datatypes import Allergy, Kind, Meal, Room, Status
from .errors import InvalidParty, TooMany

LIMITS = settings.RSVP_LIMITS
# People who dropped out stay in the reply. This only stops a guest from
# adding and removing people for ever.
MAX_PEOPLE = 20


def before_deadline(moment):
    """The last day counts to midnight where the wedding is."""
    deadline = settings.RSVP_DEADLINE_DATE
    return deadline is None or moment.astimezone(ZoneInfo(settings.WEDDING['timeZone'])).date() <= deadline


def address(email):
    """One spelling per address: phones like to begin with a capital."""
    return normalise(email).lower()


def food_needs(allergies, diet):
    """As people read it: the chosen words in the list's order, then the text."""
    chosen = [allergy.label for allergy in Allergy if allergy in allergies]
    return ', '.join([*chosen, diet] if diet else chosen)


def _companions_and_infants(people):
    coming = [person.kind for person in people if person.status == Status.COMING]
    return max(coming.count(Kind.ADULT) - 1, 0), coming.count(Kind.INFANT)


def _usual_room():
    # At most one of the extra places is meant for an infant.
    for_infants = min(1, LIMITS.max_extra_guests)
    return Room(extra=LIMITS.max_extra_guests, companions=max(LIMITS.max_extra_guests - 1, for_infants), infants=for_infants)


def room(saved=(), extra_places=0):
    """The usual limits and what a host has given beyond them, for adults or
    infants alike. Never less than who is already coming."""
    companions, infants = _companions_and_infants(saved)
    usual = _usual_room()
    return Room(
        extra=max(usual.extra + extra_places, companions + infants),
        companions=max(usual.companions + extra_places, companions),
        infants=max(usual.infants + extra_places, infants),
    )


def places_needed(people):
    """The places beyond the usual limits that these people take."""
    companions, infants = _companions_and_infants(people)
    usual = _usual_room()
    return max(0, companions + infants - usual.extra, companions - usual.companions, infants - usual.infants)


def contact_facts(party):
    """The address and the message as they are stored."""
    email = address(party.email)    # checked as stored: İ grows in lower case
    if not looks_like_email(email, LIMITS.email_max_length):
        raise InvalidParty('Skriv en hel mejladress, till exempel namn@example.se.')
    return email, clean_text(party.message, LIMITS.message_max_length)


def _checked(person):
    person = replace(person, name=clean_line(person.name, LIMITS.name_max_length), diet=clean_line(person.diet, LIMITS.diet_max_length))
    if not is_name(person.name) or person.kind not in Kind.values or person.meal not in Meal.values:
        raise InvalidParty()
    if not set(person.allergies) <= set(Allergy):
        raise InvalidParty()
    person = replace(person, allergies=frozenset(Allergy(key) for key in person.allergies))
    if person.kind == Kind.INFANT and (person.meal or person.bus or person.is_contact):
        raise InvalidParty()
    if person.kind == Kind.ADULT and person.status == Status.COMING and not person.meal:
        raise InvalidParty('Välj kött, fisk eller vegetariskt för alla vuxna som kommer.')
    return person


def settle(party, saved, *, by_host=False, extra_places=0):
    """The household as it will be stored. saved is {guest id: Person}."""
    people = list(party.people)
    ids = [person.guest_id for person in people if person.guest_id is not None]
    if (len(set(ids)) != len(ids) or not saved.keys() >= set(ids) or sum(person.is_contact for person in people) != 1
            or not {person.status for person in people} <= set(Status.values)):
        raise InvalidParty()
    people += [replace(person, status=Status.NOT_COMING, is_contact=False) for pk, person in saved.items() if pk not in ids]

    adults = [person for person in people if person.kind == Kind.ADULT and person.status == Status.COMING]
    if not adults:
        people = [replace(person, status=Status.NOT_COMING) for person in people]
    elif not any(person.is_contact for person in adults):
        people = [replace(person, is_contact=person is adults[0]) for person in people]

    for i, person in enumerate(people):
        if person.guest_id is not None and person.status == Status.NOT_COMING:
            # A no still tells who is answering, and a host may correct a spelling.
            name = {'name': person.name} if person.is_contact or by_host else {}
            people[i] = replace(saved[person.guest_id], status=Status.NOT_COMING, is_contact=person.is_contact, **name)
    people = [_checked(person) for person in people]

    if not by_host:
        limit = room(saved.values(), extra_places)
        companions, infants = _companions_and_infants(people)
        if (companions > limit.companions or infants > limit.infants or companions + infants > limit.extra
                or len(people) > max(MAX_PEOPLE, len(saved))):
            raise TooMany()
    return people
