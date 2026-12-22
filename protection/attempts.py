"""Counts tries in the database. What a count leads to is the caller's."""
from datetime import timedelta

from django.conf import settings
from django.utils import timezone
from django.utils.crypto import salted_hmac

from .models import Attempt

KEEP = timedelta(days=1)   # longer than any window


def _key(value):
    return salted_hmac('protection.attempt', value).hexdigest()


def add(kind, value):
    """value is an IP or email address; only its keyed hash is stored."""
    now = timezone.now()
    Attempt.objects.filter(made_at__lt=now - KEEP).delete()
    Attempt.objects.create(kind=kind, key=_key(value), made_at=now)


def count(kind, value, window=None):
    since = timezone.now() - (window or settings.ATTEMPT_WINDOW)
    return Attempt.objects.filter(kind=kind, key=_key(value), made_at__gt=since).count()
