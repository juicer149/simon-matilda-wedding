"""The painted parts whose shape depends on their place in a list, and the
links to people who can be contacted."""
import re

from django import template
from django.conf import settings
from django.utils.html import format_html, format_html_join

from protection.code import has_code

register = template.Library()

# The program's stalk, one value per event: where the flower sits beside it,
# how it leans, and where the stalk passes. An uneven line, drawn by hand.
OFFSETS = (-6, 13, -15, 2, -12, 13)
LEANS = (-15, 32, -38, 8, -27, 34)
STEMS = (22, 25, 31, 30, 26, 24)
DRIFTS = (11, -12, 8, -9, 12)
# The order of the paintings in images/program.webp, three to a row.
PAINTINGS = ('church', 'bus', 'toast', 'dine', 'party', 'night')


@register.inclusion_tag('partials/stalk.html')
def stalk(order, is_last):
    """The stalk from this event to the next, and the shoot to its flower."""
    place = order % len(OFFSETS)
    x, tip = STEMS[place], 28 + OFFSETS[place]
    if is_last or place == len(DRIFTS):
        branch = f'M{x} 0 C{x} 32 19 53 24 72 Q28 90 35 100'
    else:
        end = STEMS[place + 1]
        branch = f'M{x} 0 C {x} 35 {end + DRIFTS[place]} 57 {end} 100'
    return {'branch': branch, 'shoot': f'M{x} 29 Q {x} 21 {tip} 10' if order and tip != x else ''}


@register.simple_tag
def flower_place(order):
    place = order % len(OFFSETS)
    return format_html('--shift:{}px;--lean:{}deg', OFFSETS[place], LEANS[place])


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
