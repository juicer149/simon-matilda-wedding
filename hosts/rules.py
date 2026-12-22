"""How a line of the pasted guest list is read. Pure functions over names."""
import re

from rsvp_rules.text import clean_line, is_name

from .matching import normalise

_BETWEEN = re.compile(r'[,;&\t]|\s+och\s+', re.IGNORECASE)


def parse_names(line):
    """'Anna Berg och Erik Berg' -> 'Anna Berg, Erik Berg', or '' for no names."""
    names = (clean_line(part, None) for part in _BETWEEN.split(line.replace('\0', '')))
    return ', '.join(name for name in names if is_name(name))


def same_people(names):
    """Two invitations are the same if they name the same people, in any order."""
    return frozenset(normalise(name) for name in names.split(',') if name.strip())
