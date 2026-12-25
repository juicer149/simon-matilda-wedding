"""Two at once. SQLite has no row locks, so this only says something on PostgreSQL."""
from datetime import timedelta
from threading import Barrier, Thread

import pytest
from django.db import connection
from django.test import TransactionTestCase, override_settings
from django.utils import timezone

from audit.models import Event
from rsvp import links, services
from rsvp.models import Guest, Submission

from .helpers import adult, as_saved, contact, create, party

pytestmark = [
    pytest.mark.postgresql,
    pytest.mark.skipif(connection.vendor != 'postgresql', reason='needs PostgreSQL'),
]


def at_once(*steps):
    """Runs the steps in threads of their own; an error is its result."""
    barrier, results = Barrier(len(steps)), [None] * len(steps)

    def run(i, step):
        try:
            barrier.wait(5)
            results[i] = step()
        except Exception as error:  # noqa: BLE001
            results[i] = error
        finally:
            connection.close()
    threads = [Thread(target=run, args=pair) for pair in enumerate(steps)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(20)
    return results


class ConcurrencyTests(TransactionTestCase):
    def test_one_address_gets_one_reply(self):
        for number in range(10):
            results = at_once(*[lambda n=number: create(email=f'par{n}@example.se')] * 4)
            self.assertEqual(sorted(type(result).__name__ for result in results), ['AlreadyReplied'] * 3 + ['Submission'])
        self.assertEqual((Submission.objects.count(), Guest.objects.count(), Event.objects.count()), (10, 10, 10))

    def test_the_second_change_is_stale(self):
        reply = create()
        guest = reply.guests.get()

        def change(diet):
            person = as_saved(guest, diet=diet, allergies=frozenset({'nuts'}))
            return services.change(reply.pk, party(person), reply.version, received_at=timezone.now())
        results = at_once(lambda: change('Ägg'), lambda: change('Nötter'), lambda: change('Fisk'))
        self.assertEqual(sorted(type(result).__name__ for result in results), ['StaleVersion', 'StaleVersion', 'Submission'])
        self.assertEqual(Event.objects.filter(kind='rsvp.changed').count(), 1)

    def test_two_who_ask_for_the_same_address_do_not_both_wait(self):
        replies = [create(email=f'par{n}@example.se') for n in range(3)]

        def ask(reply, email):
            return services.change(reply.pk, party(as_saved(reply.contact), email=email), Submission.objects.get(pk=reply.pk).version, received_at=timezone.now())
        for number in range(10):
            results = at_once(*[lambda reply=reply, n=number: ask(reply, f'ny{n}@example.se') for reply in replies])
            self.assertLessEqual({type(result).__name__ for result in results}, {'Submission', 'StaleVersion'})
            self.assertEqual(Submission.objects.filter(pending_email=f'ny{number}@example.se').count(), 1)

    def test_a_change_in_time_may_wait_for_the_lock_past_the_deadline(self):
        now = timezone.now()
        reply = create(contact(), adult('Nils'))
        with override_settings(RSVP_DEADLINE_DATE=now.date() - timedelta(days=1)):
            services.change(reply.pk, party(as_saved(reply.contact)), reply.version, received_at=now - timedelta(days=2))
        self.assertEqual(Guest.objects.filter(status='not_coming').count(), 1)

    def test_many_requests_do_not_slip_past_the_mail_limit(self):
        create()
        results = at_once(*[lambda: links.may_mail('astrid@example.se')] * 8)
        self.assertEqual(sorted(results), [False] * 5 + [True] * 3)
