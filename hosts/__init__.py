"""The couple's own pages, behind a login. Replaces Django's admin.

Two accounts with the same rights, so the log can say who did what.

Pages (/vardar/)
    guests       one row per PERSON (food, bus and allergies belong to a
                 person), with filters in the address, totals above and a
                 dialog per row: email, household, message and history
    reply        one reply: edit it (also after the deadline, through
                 rsvp.services), replace its personal link, link it to a card
    export       the filtered rows as CSV, for the kitchen and the bus company
    cards        the pasted guest list, one line per card, ticked off
                 against the replies
    log          what has happened, and how much the site is used

Matching a card to a reply (matching.py)
    Exact names (ignoring case, accents and spacing) match by themselves and
    are worked out when the page is read. A similar name is only a suggestion;
    the host's yes is stored as a Match, and a no as Dismissed so that it is
    not suggested again. A no also ends a match by an exact name. A host can also link any reply to a card by hand.
    Never tick off a similar name alone.
"""
