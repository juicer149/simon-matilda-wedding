from datetime import date

from django.conf import settings

from . import access

PREVIEW_TIMES = (
    ('', 'Aktuell tid'), ('-1', 'Före bröllopet'), ('558', '09.18 · Bröllopsdagen'), ('750', '12.30 · Vigsel'), ('990', '16.30 · Mingel'),
    ('1110', '18.30 · Middag'), ('1350', '22.30 · Fest'), ('1575', '02.15 · Hemresa'),
)
RSVP_PAGES = {'rsvp', 'receipt', 'my_rsvp', 'recover'}


def site(request):
    page = request.resolver_match.url_name if request.resolver_match else ''
    return {
        'wedding': {'date': date.fromisoformat(settings.WEDDING['date']), 'time_zone': settings.WEDDING['timeZone']},
        'current_page': 'rsvp' if page in RSVP_PAGES else page,
        'rsvp_page': access.rsvp_page(request),
        'preview_times': PREVIEW_TIMES,
        'show_preview': settings.DESIGN_PREVIEW and ('preview' in request.GET or 'preview_on' in request.session),
        'preview_minutes': request.session.get('preview_minutes', '') if settings.DESIGN_PREVIEW else '',
    }
