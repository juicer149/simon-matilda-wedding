"""The filtered rows as a CSV file that Swedish Excel opens as it is."""
import csv

from django.http import HttpResponse

from rsvp.models import Guest

# A cell that starts like this is run as a formula. The wide forms count too.
_FORMULA = ('=', '+', '-', '@', '\t', '\r', '\n', '＝', '＋', '－', '＠')

HEADER = ('Namn', 'Svar', 'Mat', 'Partybuss', 'Allergier/specialkost', 'Spädbarn', 'Sällskap')


def safe(value):
    """Guests choose their own names: an apostrophe keeps them as text."""
    return f"'{value}" if value.startswith(_FORMULA) or value.lstrip().startswith(_FORMULA) else value


def _line(row):
    guest = row['guest']
    coming = guest.is_coming   # who stays at home orders no food and no seat
    return (
        guest.name,
        guest.get_status_display(),
        guest.get_meal_display() if coming and guest.meal else '',
        'Ja' if coming and guest.bus else '',
        guest.food_needs if coming else '',
        'Ja' if guest.kind == Guest.Kind.INFANT else '',
        row['contact'].name,
    )


def response(rows):
    result = HttpResponse(content_type='text/csv; charset=utf-8')
    result['Content-Disposition'] = 'attachment; filename="gaster.csv"'
    result.write('\ufeff')   # tells Excel the file is UTF-8
    # All in quotes: a program that splits on commas must not find a formula after one.
    writer = csv.writer(result, delimiter=';', quoting=csv.QUOTE_ALL)
    writer.writerow(HEADER)
    writer.writerows([safe(value) for value in _line(row)] for row in rows)
    return result
