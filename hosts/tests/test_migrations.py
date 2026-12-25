"""Card became Invitation: the rows and what the log says are kept."""
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TransactionTestCase

NEWEST = [('hosts', '0003_invitation_events'), ('rsvp', '0002_guestallergy'), ('audit', '0001_initial')]
BEFORE = [('hosts', '0001_initial'), *NEWEST[1:]]


def migrate(targets):
    executor = MigrationExecutor(connection)
    executor.migrate(targets)
    return MigrationExecutor(connection).loader.project_state(targets).apps


class InvitationMigrationTests(TransactionTestCase):
    def setUp(self):
        # Every app's last migration, not just NEWEST: the tests after this one need the whole schema.
        self.addCleanup(migrate, MigrationExecutor(connection).loader.graph.leaf_nodes())

    def test_there_and_back(self):
        apps = migrate(BEFORE)
        card = apps.get_model('hosts', 'Card').objects.create(names='Anna Berg')
        submission = apps.get_model('rsvp', 'Submission').objects.create(email='anna@example.se')
        apps.get_model('hosts', 'Match').objects.create(card=card, submission=submission)
        apps.get_model('hosts', 'Dismissed').objects.create(card=card, submission=submission)
        log = apps.get_model('audit', 'Event').objects
        log.create(kind='hosts.card_changed', actor='system', subject_type='hosts.card', subject_id=str(card.pk))
        log.create(kind='hosts.match_added', actor='system', subject_type='rsvp.submission', details={'card': card.pk})

        def events(apps):
            return list(apps.get_model('audit', 'Event').objects.order_by('pk').values_list('kind', 'subject_type', 'details'))

        before = events(apps)
        apps = migrate(NEWEST)
        self.assertEqual(apps.get_model('hosts', 'Invitation').objects.get().names, 'Anna Berg')
        self.assertEqual(apps.get_model('hosts', 'Match').objects.get().invitation_id, card.pk)
        self.assertEqual(apps.get_model('hosts', 'Dismissed').objects.get().invitation_id, card.pk)
        self.assertEqual(events(apps), [
            ('hosts.invitation_changed', 'hosts.invitation', {}), ('hosts.match_added', 'rsvp.submission', {'invitation': card.pk}),
        ])
        self.assertEqual(events(migrate(BEFORE)), before)
