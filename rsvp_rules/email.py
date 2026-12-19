"""Does an address look like one that can receive mail, and is it a typo?

`looks_like_email` checks the shape only: one @, a local part and a domain
with a dot, no spaces, lengths SMTP accepts. Whether mail arrives is only
known when the confirmation link is used, so the check is kept forgiving.

`suggest` proposes a fix when the domain is one or two keystrokes from a
common one (gmial.com -> gmail.com, hotmail.con -> hotmail.com). It never
changes an address by itself; the guest decides.
"""
import json
import re
from pathlib import Path

_DATA = json.loads((Path(__file__).with_name('domains.json')).read_text(encoding='utf-8'))
DOMAINS = tuple(_DATA['domains'])
TLDS = tuple(_DATA['tlds'])

_LOCAL = re.compile(r"^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~\u00C0-\uFFFF-]+$")
_LABEL = re.compile(r'^(?!-)[A-Za-z0-9\u00C0-\uFFFF-]{1,63}(?<!-)$')


def normalise(address):
    """Trim it and lower-case the domain. The local part keeps its case."""
    address = address.strip()
    local, at, domain = address.rpartition('@')
    return f'{local}@{domain.lower()}' if at else address


def looks_like_email(address, max_length=254):
    address = normalise(address)
    if not address or len(address) > max_length or address.count('@') != 1:
        return False
    local, domain = address.split('@')
    if not local or len(local) > 64 or not _LOCAL.match(local):
        return False
    if local.startswith('.') or local.endswith('.') or '..' in local:
        return False
    labels = domain.split('.')
    if len(labels) < 2 or not all(_LABEL.match(label) for label in labels):
        return False
    return len(labels[-1]) >= 2 and not labels[-1].isdigit()


def distance(a, b):
    """Edits between two strings: insert, delete, replace or swap two letters."""
    previous2, previous = None, list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        current = [i]
        for j, cb in enumerate(b, 1):
            cost = ca != cb
            value = min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost)
            if previous2 is not None and i > 1 and j > 1 and ca == b[j - 2] and a[i - 2] == cb:
                value = min(value, previous2[j - 2] + 1)
            current.append(value)
        previous2, previous = previous, current
    return previous[-1]


def suggest(address):
    """A corrected address if the domain looks like a typo, otherwise None."""
    address = normalise(address)
    local, at, domain = address.rpartition('@')
    if not at or not local or not domain or domain in DOMAINS:
        return None
    # A known domain a keystroke or two away.
    best = min(DOMAINS, key=lambda known: distance(domain, known))
    limit = 1 if len(domain) <= 6 else 2
    if distance(domain, best) <= limit:
        return f'{local}@{best}'
    # Otherwise only the ending: example.con -> example.com.
    name, dot, tld = domain.rpartition('.')
    if dot and name and tld not in TLDS:
        close = min(TLDS, key=lambda known: distance(tld, known))
        if distance(tld, close) == 1:
            return f'{local}@{name}.{close}'
    return None


def complete(address, limit=5):
    """Common domains that finish what is typed after @, for autocomplete."""
    local, at, typed = address.strip().rpartition('@')
    if not at or not local:
        return []
    typed = typed.lower()
    return [f'{local}@{domain}' for domain in DOMAINS if domain.startswith(typed) and domain != typed][:limit]
