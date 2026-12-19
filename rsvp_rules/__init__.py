"""Rules for an RSVP that do not depend on Django.

Limits come from the environment (see .env.example), so the Django forms,
the database constraints and the browser checks can all read the same
values. The browser receives them through `python3 -m rsvp_rules.export`.
"""
