from django.db import models
from django.utils import timezone


class Attempt(models.Model):
    """One counted try, kept only as long as its window needs it."""

    class Kind(models.TextChoices):
        CODE = 'code', 'Wrong guest code'
        LINK = 'link', 'New RSVP link asked for'
        REPLY = 'reply', 'New RSVP sent'

    kind = models.CharField(max_length=10, choices=Kind)
    # A keyed hash (HMAC) of the IP or email address, never the address itself.
    key = models.CharField(max_length=64)
    made_at = models.DateTimeField(default=timezone.now, editable=False)

    class Meta:
        indexes = [models.Index(fields=['kind', 'key', 'made_at'], name='protection_attempt_count')]

    def __str__(self):
        return self.kind
