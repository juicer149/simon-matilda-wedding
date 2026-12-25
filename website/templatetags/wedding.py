"""The painted parts whose shape depends on their place in a list, and the
links to people who can be contacted."""
import re

from django import template
from django.conf import settings
from django.utils.html import format_html, format_html_join

from protection.code import has_code

register = template.Library()

# The programme's stalk, one value per event. An uneven line, drawn by hand:
# each piece runs to the middle of the next row and starts where the last ended.
BRANCHES = (
    'M22 0C22 33 36 67 25 100', 'M25 0C16 32 19 67 31 100', 'M31 0C42 32 37 63 30 100',
    'M30 0C30 33 17 67 26 100', 'M26 0C32 33 37 65 24 100', 'M24 0C24 32 19 53 24 72Q28 90 35 100',
)
# The twig to the flower (none where it sits on the stalk itself), how far
# the flower stands from the middle, and which side it shows (bloom.html).
SHOOTS = ('', 'M25 29Q25 21 33 10', 'M31 29Q31 21 12 10', 'M30 29Q30 21 19 10', '', 'M24 29Q24 21 39 10')
SHIFTS = (-6, 5, -16, -9, -2, 11)
FLOWERS = ('face', 'half', 'side', 'half', 'face', 'side')
# A small leaf on some of the twigs: its size and angle.
LEAFLETS = (None, (13, -12), (12, 98), None, None, (14, -12))
# The order of the paintings in images/program.webp, three to a row.
PAINTINGS = ('church', 'bus', 'toast', 'dine', 'party', 'night')


@register.inclusion_tag('partials/stalk.html')
def stalk(order):
    """The stalk from this event to the next, and the twig to its flower."""
    place = order % len(BRANCHES)
    return {'branch': BRANCHES[place], 'shoot': SHOOTS[place], 'leaflet': LEAFLETS[place]}


@register.simple_tag
def flower_shift(order):
    return format_html('--shift:{}px', SHIFTS[order % len(SHIFTS)])


@register.filter
def flower_view(order):
    return FLOWERS[order % len(FLOWERS)]


@register.simple_tag
def painting(name):
    place = PAINTINGS.index(name)
    return format_html('<span class="art" style="--place:{}% {}%" aria-hidden="true"></span>', place % 3 * 50, place // 3 * 100)


# What a contact's link may be: nothing that can run a script.
CONTACT_SCHEMES = ('sms:', 'tel:', 'mailto:', 'https:')


@register.simple_tag(takes_context=True)
def with_contacts(context, text):
    """text, with the toastmasters' names as links for those who have the code."""
    contacts = {
        name.strip(): link.strip() for name, link in settings.TOASTMASTER_CONTACTS.items()
        if name.strip() and link.strip().lower().startswith(CONTACT_SCHEMES)
    }
    if not contacts or not has_code(context['request']):
        return text
    # With a group in the pattern, every second part is a name.
    parts = re.split(rf'\b({"|".join(map(re.escape, contacts))})\b', text)
    return format_html_join('', '{}', (
        (format_html('<a class="text-link contact" href="{}">{}</a>', contacts[part], part) if i % 2 else part,)
        for i, part in enumerate(parts)
    ))


@register.filter
def clock(value):
    """12.30 as the 12:30 a <time> element wants."""
    return value.replace('.', ':')
