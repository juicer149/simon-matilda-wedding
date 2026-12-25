"""How much the site is used, as plain data for the hosts' log page.

A visit is one browser that has given the guest code. Views by others are
counted, but not who they come from.
"""
from datetime import timedelta

from django.db.models import Count, Q
from django.db.models.functions import TruncDate
from django.utils import timezone

from .models import PageView

# What is counted: the pages by their URL's name, and what to call them.
PAGES = {
    'home': 'Hem', 'program': 'Program', 'info': 'Bra att veta', 'invite': 'Inbjudan',
    'rsvp': 'OSA', 'receipt': 'Tack för svaret', 'my_rsvp': 'Mitt OSA', 'recover': 'Din länk',
}
VISITS = Count('visit', distinct=True, filter=~Q(visit=''))


def _since(days):
    """The first of the last days, today included, and its page views."""
    first = timezone.localdate() - timedelta(days=days - 1)
    return first, PageView.objects.filter(seen_at__date__gte=first).order_by()


def views_per_page(days=30):
    """[{'page', 'title', 'views', 'visits'}], the most read first, also those never read."""
    rows = {row['page']: row for row in _since(days)[1].values('page').annotate(views=Count('id'), visits=VISITS)}
    pages = [{'page': page, 'title': title, 'views': 0, 'visits': 0, **rows.get(page, {})} for page, title in PAGES.items()]
    return sorted(pages, key=lambda row: -row['views'])


def visits_per_day(days=30):
    """[{'day', 'views', 'visits'}], one for each day, the oldest first."""
    first, views = _since(days)
    rows = {row['day']: row for row in views.values(day=TruncDate('seen_at')).annotate(views=Count('id'), visits=VISITS)}
    every_day = (first + timedelta(days=number) for number in range(days))
    return [rows.get(day, {'day': day, 'views': 0, 'visits': 0}) for day in every_day]


def distinct_visits(days=30):
    """How many different browsers with the code have read something."""
    return _since(days)[1].aggregate(visits=VISITS)['visits']
