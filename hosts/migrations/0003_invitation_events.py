from django.db import migrations

KINDS = {
    'hosts.cards_added': 'hosts.invitations_added',
    'hosts.card_changed': 'hosts.invitation_changed',
    'hosts.card_removed': 'hosts.invitation_removed',
}


def _rename(apps, kinds, old, new):
    events = apps.get_model('audit', 'Event').objects
    for before, after in kinds.items():
        events.filter(kind=before).update(kind=after)
    events.filter(subject_type=f'hosts.{old}').update(subject_type=f'hosts.{new}')
    for event in events.filter(kind__startswith='hosts.'):
        if old in event.details:
            event.details[new] = event.details.pop(old)
            event.save(update_fields=['details'])


def forwards(apps, schema_editor):
    _rename(apps, KINDS, 'card', 'invitation')


def backwards(apps, schema_editor):
    _rename(apps, {after: before for before, after in KINDS.items()}, 'invitation', 'card')


class Migration(migrations.Migration):
    """The log says the same as before, under the new name."""

    dependencies = [
        ('hosts', '0002_invitation'),
        ('audit', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(forwards, backwards),
    ]
