from django.db import models


class Invitation(models.Model):
    """One printed invitation: a household, as the couple wrote it."""

    names = models.CharField(max_length=300)   # "Anna Berg, Erik Berg"
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['names']

    def __str__(self):
        return f'Invitation {self.pk}'

    @property
    def people(self):
        return [name.strip() for name in self.names.split(',') if name.strip()]


class Match(models.Model):
    """A host said: this reply answers this invitation. Exact names need none."""

    invitation = models.ForeignKey(Invitation, on_delete=models.CASCADE, related_name='matches')
    submission = models.OneToOneField('rsvp.Submission', on_delete=models.CASCADE, related_name='match')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'Match {self.pk}'


class Dismissed(models.Model):
    """A host said: this reply is not this invitation. Never suggest it again."""

    invitation = models.ForeignKey(Invitation, on_delete=models.CASCADE, related_name='+')
    submission = models.ForeignKey('rsvp.Submission', on_delete=models.CASCADE, related_name='+')

    class Meta:
        constraints = [models.UniqueConstraint(fields=['invitation', 'submission'], name='hosts_dismissed_once')]

    def __str__(self):
        return f'Dismissed {self.pk}'
