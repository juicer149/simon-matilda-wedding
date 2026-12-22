"""The guests' shared album. NOT BUILT YET: this package is the plan.

Not in INSTALLED_APPS. models.py holds the intended tables as notes, so that
no migration exists until the open questions are answered.

What it does
    From the ceremony (12.30 on the wedding day) Home changes from countdown
    to the album: the couple and the next programme item on top, an upload
    button, and the photos below. Everyone with the guest code can see, add
    and download photos. The hosts can hide one.

Brought from Event Guestbook
    schedule.py, phase_configuration.py   which phase allows what
    image_processing.py                   clean JPEG original, WebP thumbnail
    posting.py                            files removed if the database fails
    static/js/gallery-lightbox.js         the viewer

Changed from Event Guestbook
    - Uploads stay open for weeks after the wedding, as a setting, not 24 h.
    - One photo per request, with progress. Twenty in one request on a slow
      phone held the only worker. gunicorn gets threads (.railway/railway.py).
    - The time a photo was taken is read BEFORE the metadata is removed. It
      cannot be found again later.
    - Files go to a bucket. A container's own disk is emptied by a deploy.

Occasions, not tags
    Each photo has one occasion: a slug from website.content.PROGRAM, whose
    painting is the filter button. Suggested from the time it was taken,
    changeable by the guest. Free tags are left out until someone misses them.

Undecided
    how long uploads stay open; which bucket; whether guests can remove their
    own photos later than in the same session
"""
