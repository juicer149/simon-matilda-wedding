"""Which reply answers which invitation. Pure functions over names.

Only an exact name ticks an invitation off by itself, and only when nobody else has
that name and no host has said no to it. Everything less certain is a suggestion for a host to confirm.
"""
import difflib
import unicodedata
from functools import lru_cache

SIMILAR_RATIO = 0.85
SHORTEST_NICKNAME = 3


def normalise(name):
    """Case, accents and spacing do not matter. å, ä and ö are letters, not accents."""
    letters = []
    for char in unicodedata.normalize('NFC', name).casefold():
        if char in 'åäö':
            letters.append(char)
        else:
            letters.extend(part for part in unicodedata.normalize('NFKD', char) if not unicodedata.combining(part))
    return ' '.join(''.join(letters).replace('-', ' ').split())


def sort_key(name):
    """Swedish order: å, ä and ö come after z."""
    return normalise(name).translate(str.maketrans('åäö', '{|}'))


@lru_cache(maxsize=2048)   # every invitation is compared with every reply
def _bare(name):
    """Also without the dots, to catch names typed on a foreign keyboard."""
    return normalise(name).translate(str.maketrans('åäö', 'aao'))


def similar(a, b):
    """Could these be the same person? Never enough to tick anything off."""
    a, b = _bare(a), _bare(b)
    matcher = difflib.SequenceMatcher(None, a, b)
    # The quick ones are never below the real one, and rule out nearly every pair.
    if all(ratio() >= SIMILAR_RATIO for ratio in (matcher.real_quick_ratio, matcher.quick_ratio, matcher.ratio)):
        return True
    a, b = a.split(), b.split()
    if len(a) < 2 or len(b) < 2 or a[-1] != b[-1]:
        return False
    # The same surname, and a first name that is the start of the other.
    short, long = sorted((a[0], b[0]), key=len)
    return len(short) >= SHORTEST_NICKNAME and long.startswith(short)


def with_borrowed_surnames(names):
    """"Anna och Erik Berg" leaves Anna without a surname: offer the invitation's."""
    surnames = {name.split()[-1] for name in names if len(name.split()) > 1}
    return names + [f'{name} {surname}' for name in names if len(name.split()) == 1 for surname in surnames]


def _owners(names_by_key):
    """normalised name -> the keys that carry it."""
    owners = {}
    for key, names in names_by_key.items():
        for name in names:
            owners.setdefault(normalise(name), set()).add(key)
    return owners


def match(invitations, replies, confirmed, dismissed=()):
    """invitations and replies: {id: [names]}. confirmed: {reply id: invitation id}, the hosts' yes.
    dismissed: (invitation id, reply id) pairs the hosts have said no to.

    Returns (answered, suggestions, loose):
        answered     {invitation id: {reply id: 'exact' or 'confirmed'}}
        suggestions  {invitation id: [reply ids]}, only for invitations nobody answered
        loose        reply ids that are on no invitation
    """
    answered = {}
    for reply, invitation in confirmed.items():
        answered.setdefault(invitation, {})[reply] = 'confirmed'
    invitation_owners, reply_owners = _owners(invitations), _owners(replies)
    placed = set(confirmed)
    for name, on_invitations in invitation_owners.items():
        in_replies = reply_owners.get(name, set())
        # The same name on two invitations or in two replies is for a host to decide.
        if len(on_invitations) == 1 and len(in_replies) == 1:
            (invitation,), (reply,) = on_invitations, in_replies
            if (invitation, reply) not in dismissed:
                answered.setdefault(invitation, {}).setdefault(reply, 'exact')
                placed.add(reply)

    loose = [reply for reply in replies if reply not in placed]
    suggestions = {}
    for invitation, names in invitations.items():
        if invitation in answered:
            continue
        candidates = with_borrowed_surnames(names)
        open_to_it = [reply for reply in loose if (invitation, reply) not in dismissed]
        near = [reply for reply in open_to_it if any(similar(a, b) for a in candidates for b in replies[reply])]
        if near:
            suggestions[invitation] = near
    return answered, suggestions, loose
