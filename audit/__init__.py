"""What happened, and how much the site is used.

Two tables that only grow. ``Event`` records changes (a reply saved, a guest
list edited, a login) in the same transaction as the change itself, so one
never exists without the other. ``PageView`` counts which pages are read.

Privacy: neither holds names, addresses, allergies or IP addresses. An event
points at its subject by id, and the name is looked up when the log is read.
A page view carries a random visit id only for browsers that have given the
guest code (they have a session anyway); nobody else gets a cookie for being
counted. Page views are never linked to a reply.

Modules
    services.py    the only code that writes events, and prunes page views
    middleware.py  counts page views
    selectors.py   how much the site is used, for the hosts' log page

models.py and services.py import no other app of the project. The page views
ask protection whether the browser has the guest code.
"""
