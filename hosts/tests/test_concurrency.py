"""Two presses at once. Only PostgreSQL lets them meet."""
import pytest
from django.contrib.auth import get_user_model
from django.db import connection
from django.test import TransactionTestCase

from audit.models import Event
from hosts import services
from hosts.models import Invitation, Match
from rsvp.tests.test_concurrency import at_once

from .helpers import reply

pytestmark = [
    pytest.mark.postgresql,
    pytest.mark.skipif(connection.vendor != 'postgresql', reason='needs PostgreSQL'),
]


class ConcurrencyTests(TransactionTestCase):
    def test_a_reply_linked_twice_at_once_is_linked_once(self):
        host = get_user_model().objects.create_user('vard', password='ett-langt-testlosen')
        invitation = Invitation.objects.create(names='Anna Berg')
        for number in range(1, 11):
            submission = reply('Asa Berg')
            self.assertEqual(at_once(*[lambda s=submission: services.add_match(invitation, s, host)] * 4), [None] * 4)
            self.assertEqual((Match.objects.count(), Event.objects.count()), (number, number))
