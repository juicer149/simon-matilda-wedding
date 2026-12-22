"""Keeps strangers and guessing machines out, without getting in guests' way.

Modules
    client.py     client_ip(request): the one source of a visitor's address,
                  and counted_ip(request), what tries are counted under
    turnstile.py  Cloudflare's check, asked on the server; allows() counts replies
                  and asked-for links too, and wants the check from the fourth
    attempts.py   counts attempts per address in the database
    code.py       the shared guest code, in the session or in a QR link
    views.py      /kod/, the QR address, and ask_for_code(request)
    logs.py       keeps codes in addresses out of our logs

The guest code
    Six digits, the same for everyone, printed on the card and inside the QR
    codes. It opens the RSVP, the toastmasters' contact details and the
    photos. It is no account: the browser just remembers it.

    After three wrong codes from one address within 15 minutes, further tries
    from that address need a solved Turnstile check. An address is NEVER
    locked: the guests may share one (the venue's wifi, a mobile network), so
    a right code with a solved check always gets in. A QR link is a try like
    any other, or it would be a way around the check. Many wrong codes from
    all addresses together ask everyone for the check, for a while.

    Until a needed check is solved nothing tells whether the code was right.

Lessons brought from SwedeSweets (Railway)
    - The address is X-Real-IP, which Railway's edge overwrites. Never read
      X-Forwarded-For: the number of hops is not fixed.
    - A request without a usable address is not given the proxy's: it must
      always solve the check.
    - Counters live in the database. The cache is per process and is emptied
      by every deploy.
    - Production refuses to start without its keys (config/settings.py).
"""
