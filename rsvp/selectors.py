"""Who is coming. A person who is not coming keeps their choices in the
database, so count and list through here and never from Guest directly."""
from django.db.models import Count, Q

from .datatypes import Person
from .models import Guest, GuestAllergy, Submission

# Chosen allergies, a text or both.
HAS_FOOD_NEEDS = ~Q(diet='') | Q(pk__in=GuestAllergy.objects.values('guest_id'))


def all_guests():
    """Everybody who has answered, also those not coming, household by household."""
    return Guest.objects.select_related('submission').prefetch_related('allergy_rows').order_by('submission_id', 'position')


def coming_guests():
    return Guest.objects.filter(status=Guest.Status.COMING).select_related('submission').prefetch_related('allergy_rows')


def bus_list():
    return coming_guests().filter(bus=True)


def diet_list():
    return coming_guests().filter(HAS_FOOD_NEEDS)


def counts():
    """Totals of people, except replies, which counts households."""
    adult = Q(kind=Guest.Kind.ADULT)
    totals = coming_guests().aggregate(
        coming=Count('pk'),
        adults=Count('pk', filter=adult),
        infants=Count('pk', filter=~adult),
        bus=Count('pk', filter=Q(bus=True)),
        diet=Count('pk', filter=HAS_FOOD_NEEDS),
        **{meal: Count('pk', filter=Q(meal=meal)) for meal in Guest.Meal.values if meal},
    )
    return {
        **totals,
        'not_coming': Guest.objects.filter(status=Guest.Status.NOT_COMING).count(),
        'replies': Submission.objects.count(),
    }


def person_of(guest):
    """A saved guest as a value, to compare with what is sent."""
    return Person(
        name=guest.name, status=guest.status, kind=guest.kind, meal=guest.meal, allergies=guest.allergies, diet=guest.diet,
        bus=guest.bus, is_contact=guest.is_contact, guest_id=guest.pk,
    )
