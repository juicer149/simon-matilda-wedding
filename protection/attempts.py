"""Counts tries in the database. What a count leads to is the caller's."""
from datetime import timedelta

from django.conf import settings
from django.utils import timezone
from django.utils.crypto import salted_hmac

from .models import Attempt

KEEP = timedelta(days=1)   # longer than any window


def _key(value):
    return salted_hmac('protection.attempt', value).hexdigest()


def prune():
    return Attempt.objects.filter(made_at__lt=timezone.now() - KEEP).delete()[0]


def add(kind, value):
    """value is an IP or email address; only its keyed hash is stored."""
    prune()
    return Attempt.objects.create(kind=kind, key=_key(value))


def count(kind, value, window=None):
    return _recent(kind, window).filter(key=_key(value)).count()


def count_all(kind, window=None):
    """From all addresses together."""
    return _recent(kind, window).count()


def _recent(kind, window):
    return Attempt.objects.filter(kind=kind, made_at__gt=timezone.now() - (window or settings.ATTEMPT_WINDOW))
