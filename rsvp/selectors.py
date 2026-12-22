"""Who is coming. A person who is not coming keeps their choices in the
database, so count and list through here and never from Guest directly."""
from django.db.models import Count, Q

from .models import Guest, Submission


def all_guests():
    """Everybody who has answered, also those not coming, household by household."""
    return Guest.objects.select_related('submission').order_by('submission_id', 'position')


def coming_guests():
    return Guest.objects.filter(status=Guest.Status.COMING).select_related('submission')


def bus_list():
    return coming_guests().filter(bus=True)


def diet_list():
    return coming_guests().exclude(diet='')


def counts():
    """Totals of people, except replies, which counts households."""
    adult = Q(kind=Guest.Kind.ADULT)
    totals = coming_guests().aggregate(
        coming=Count('pk'),
        adults=Count('pk', filter=adult),
        infants=Count('pk', filter=~adult),
        bus=Count('pk', filter=Q(bus=True)),
        diet=Count('pk', filter=~Q(diet='')),
        **{meal: Count('pk', filter=Q(meal=meal)) for meal in Guest.Meal.values if meal},
    )
    return {
        **totals,
        'not_coming': Guest.objects.filter(status=Guest.Status.NOT_COMING).count(),
        'replies': Submission.objects.count(),
    }
