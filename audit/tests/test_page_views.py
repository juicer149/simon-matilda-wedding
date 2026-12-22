from datetime import timedelta
from io import StringIO
from unittest.mock import patch

from axes.models import AccessAttempt
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.urls import resolve
from django.utils import timezone

from audit import selectors
from audit.models import PageView
from protection.models import Attempt


@override_settings(GUEST_CODE='123456')
class PageViewTests(TestCase):
    def test_a_page_read_is_counted_without_a_session(self):
        response = self.client.get('/program/')
        self.assertEqual([(view.page, view.visit) for view in PageView.objects.all()], [('program', '')])
        self.assertFalse(response.cookies)

    def test_a_browser_with_the_code_is_one_visit(self):
        self.client.get('/osa/123456/')
        self.client.get('/program/')
        self.client.get('/osa/')
        visits = set(PageView.objects.values_list('visit', flat=True))
        self.assertEqual(len(visits), 1)
        self.assertRegex(visits.pop(), r'^[0-9a-f]{32}$')
        with override_settings(GUEST_CODE='654321'):
            self.client.get('/')
        self.assertEqual(PageView.objects.first().visit, '')

    def test_reading_never_writes_to_the_session(self):
        """It could overwrite a reply saved at the same time."""
        self.client.get('/osa/123456/')
        self.client.get('/')
        with patch('django.contrib.sessions.backends.db.SessionStore.save') as save:
            self.client.get('/program/')
        save.assert_not_called()

    def test_what_is_not_a_page_read_is_not_counted(self):
        self.client.get('/kod/')
        self.client.get('/vardar/logga-in/')
        self.client.get('/osa/')                 # sent on to the code
        self.client.get('/finns-inte/')
        self.client.get('/forhandsvisning/')
        self.client.get('/static/css/main.css')
        self.client.head('/program/')
        self.client.post('/osa/ny-lank/', {'email': 'astrid@example.se'})
        self.client.get('/program/', headers={'sec-purpose': 'prefetch;prerender'})
        self.client.get('/program/', headers={'purpose': 'prefetch'})
        self.assertFalse(PageView.objects.exists())

    def test_a_failure_never_breaks_the_page(self):
        for broken in ('audit.middleware.visit', 'audit.middleware.PageView.objects.create'):
            with self.subTest(broken), patch(broken, side_effect=RuntimeError), self.assertLogs('audit.middleware'):
                self.assertEqual(self.client.get('/program/').status_code, 200)

    def test_every_counted_page_exists(self):
        paths = ('/', '/program/', '/bra-att-veta/', '/inbjudan/', '/osa/', '/osa/tack/', '/osa/mitt/', '/osa/ny-lank/')
        self.assertEqual({resolve(path).view_name for path in paths}, set(selectors.PAGES))


class StatsTests(TestCase):
    def setUp(self):
        self.now = timezone.now()
        for days, page, visit in ((0, 'home', 'a'), (0, 'home', 'a'), (0, 'home', ''), (0, 'program', 'b'), (1, 'home', 'a'), (40, 'info', 'c')):
            PageView.objects.create(page=page, visit=visit, seen_at=self.now - timedelta(days=days))

    def test_pages(self):
        rows = selectors.views_per_page()
        self.assertEqual(rows[0], {'page': 'home', 'title': 'Hem', 'views': 4, 'visits': 1})
        self.assertEqual(rows[1], {'page': 'program', 'title': 'Program', 'views': 1, 'visits': 1})
        self.assertEqual(len(rows), len(selectors.PAGES))
        self.assertEqual(sum(row['views'] for row in rows), 5)

    def test_days(self):
        rows = selectors.visits_per_day(3)
        today = timezone.localdate()
        self.assertEqual([tuple(row.values()) for row in rows], [(today - timedelta(days=2), 0, 0), (today - timedelta(days=1), 1, 1), (today, 4, 2)])

    def test_visits(self):
        self.assertEqual(selectors.distinct_visits(), 2)
        self.assertEqual(selectors.distinct_visits(60), 3)


class PruneTests(TestCase):
    def test_only_what_is_old_goes(self):
        now = timezone.now()
        for days in (399, 401):
            PageView.objects.create(page='home', seen_at=now - timedelta(days=days))
        for hours in (23, 25):
            Attempt.objects.create(kind='code', key='x', made_at=now - timedelta(hours=hours))
            attempt = AccessAttempt.objects.create(username=str(hours), failures_since_start=1, get_data='', post_data='', http_accept='', path_info='')
            AccessAttempt.objects.filter(pk=attempt.pk).update(attempt_time=now - timedelta(hours=hours))
        out = StringIO()
        call_command('prune_logs', stdout=out)
        self.assertEqual((PageView.objects.count(), Attempt.objects.count(), AccessAttempt.objects.get().username), (1, 1, '23'))
        self.assertEqual(out.getvalue().strip(), 'Deleted 1 page views, 1 tries and 1 failed logins')
