"""The guest table's filters, sorting and totals. selectors.guest_rows() reads it.

Worked through in Python: a wedding is a couple of hundred people, and SQLite
cannot compare å, ä and ö ignoring case.
"""
from urllib.parse import urlencode

from rsvp.datatypes import MEALS, Allergy, Kind

from .matching import normalise

# key in the address: ((value, label), ...)
FILTERS = {
    'svar': (('kommer', 'Kommer'), ('inte', 'Kommer inte')),
    'mat': MEALS,
    'buss': (('ja', 'Partybuss'),),
    'kost': (('ja', 'Har specialkost'),),
    'barn': (('ja', 'Spädbarn'),),
}
SORTS = (('namn', 'Namn'), ('sallskap', 'Sällskap'), ('senast', 'Senaste svar'))
DEFAULT_SORT = SORTS[0][0]


class Query:
    """What the address asks for. Unknown values are dropped."""

    def __init__(self, params):
        self.chosen = {key: params[key] for key, options in FILTERS.items() if params.get(key) in dict(options)}
        self.search = ' '.join(params.get('q', '').split())[:100]
        self.sort = params.get('sortera') if params.get('sortera') in dict(SORTS) else DEFAULT_SORT

    def params(self, **changes):
        """The query string's parts with some replaced. None or '' drops one."""
        parts = {**self.chosen, 'q': self.search, 'sortera': '' if self.sort == DEFAULT_SORT else self.sort, **changes}
        return {key: value for key, value in parts.items() if value}

    def address(self, **changes):
        query = urlencode(self.params(**changes))
        return f'?{query}' if query else '?'

    def filter_links(self):
        """Pressing the chosen filter again takes it off."""
        links = []
        for key, options in FILTERS.items():
            for value, label in options:
                active = self.chosen.get(key) == value
                links.append({'label': label, 'active': active, 'url': self.address(**{key: None if active else value})})
        return links

    def sort_links(self):
        return [
            {'label': label, 'active': self.sort == value, 'url': self.address(sortera='' if value == DEFAULT_SORT else value)}
            for value, label in SORTS
        ]

    def keeps(self, row):
        guest, chosen = row['guest'], self.chosen
        # Food, bus and diet count only for those who come.
        wants_choices = any(key in chosen for key in ('mat', 'buss', 'kost'))
        return (
            (not wants_choices or guest.is_coming)
            and ('svar' not in chosen or guest.is_coming == (chosen['svar'] == 'kommer'))
            and ('mat' not in chosen or guest.meal == chosen['mat'])
            and ('buss' not in chosen or guest.bus)
            and ('kost' not in chosen or bool(guest.food_needs))
            and ('barn' not in chosen or guest.kind == Kind.INFANT)
            and all(word in row['searched'] for word in normalise(self.search).split())
        )


def totals(found):
    """Numbers for the rows shown. Food, bus and diet count only who comes."""
    coming = [row['guest'] for row in found if row['guest'].is_coming]
    counts = [
        (len(coming), 'kommer'),
        (len(found) - len(coming), 'kommer inte'),
        *((sum(guest.meal == meal for guest in coming), name.lower()) for meal, name in MEALS),
        (sum(guest.bus for guest in coming), 'på bussen'),
        (sum(bool(guest.food_needs) for guest in coming), 'med specialkost'),
        (sum(guest.kind == Kind.INFANT for guest in coming), 'spädbarn'),
    ]
    return [{'number': number, 'label': label} for number, label in counts]


def allergy_totals(found):
    """For the kitchen: each allergy among those who come."""
    coming = [row['guest'] for row in found if row['guest'].is_coming]
    counts = [(sum(key in guest.allergies for guest in coming), name.lower()) for key, name in Allergy.choices]
    # A text is not read as an allergy, so the kitchen has to see that there are some.
    counts.append((sum(bool(guest.diet) for guest in coming), 'med egen text'))
    return [{'number': number, 'label': label} for number, label in counts]
