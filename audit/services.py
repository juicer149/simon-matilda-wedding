"""The only way to write to the log."""
from datetime import timedelta

from django.db import connection
from django.utils import timezone

from .models import Event, PageView

KEEP_PAGE_VIEWS = timedelta(days=400)


def record(kind, *, actor, host=None, subject=None, details=None):
    """Append one event in the caller's transaction.

    subject is a saved model instance; its label and id are stored.
    details names what changed. Never put names, addresses or diets in it.
    """
    if not connection.in_atomic_block:
        raise RuntimeError('record() belongs in the transaction of the change it describes')
    if (actor == Event.Actor.HOST) != (host is not None):
        raise ValueError('A host event names its host, and no other event does')
    return Event.objects.create(
        kind=kind, actor=actor, host=host,
        subject_type=subject._meta.label_lower if subject else '',
        subject_id=str(subject.pk) if subject else '',
        details=details or {},
    )


def prune_page_views():
    """Events are kept; page views have been useful long before this."""
    # The base manager, as the append-only one refuses.
    return PageView._base_manager.filter(seen_at__lt=timezone.now() - KEEP_PAGE_VIEWS).delete()[0]
