from django.conf import settings
from django.db import models
from django.utils import timezone


class AppendOnly(models.QuerySet):
    """History is added to, not edited. Pruning goes through audit.services."""

    def update(self, **kwargs):
        raise TypeError('The log is append-only')

    def delete(self):
        raise TypeError('The log is append-only')


class Event(models.Model):
    class Actor(models.TextChoices):
        GUEST = 'guest', 'Gäst'
        HOST = 'host', 'Värd'
        SYSTEM = 'system', 'Systemet'

    occurred_at = models.DateTimeField(default=timezone.now, editable=False, db_index=True)
    # "<app>.<what happened>", for example rsvp.changed.
    kind = models.CharField(max_length=60, db_index=True)
    actor = models.CharField(max_length=10, choices=Actor)
    # Only for actor=host. A host account with history cannot be deleted.
    host = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name='+')
    subject_type = models.CharField(max_length=40, blank=True)
    subject_id = models.CharField(max_length=40, blank=True)
    # Which facts changed, never their values when personal: ["diet", "bus"].
    details = models.JSONField(default=dict, blank=True)

    objects = AppendOnly.as_manager()

    class Meta:
        ordering = ['-occurred_at', '-id']
        indexes = [models.Index(fields=['subject_type', 'subject_id'], name='audit_event_subject')]

    def __str__(self):
        return f'{self.kind} {self.subject_type}:{self.subject_id}'


class PageView(models.Model):
    seen_at = models.DateTimeField(default=timezone.now, editable=False, db_index=True)
    page = models.CharField(max_length=40)          # the URL's name, never its address
    visit = models.CharField(max_length=32, blank=True)   # random; blank without a guest code

    objects = AppendOnly.as_manager()

    class Meta:
        ordering = ['-seen_at', '-id']

    def __str__(self):
        return self.page
