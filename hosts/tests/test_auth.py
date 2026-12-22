from datetime import timedelta
from unittest.mock import patch

from axes.models import AccessAttempt
from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from audit.models import Event

PASSWORD = 'målad-i-vattenfärg'
solved = patch('protection.turnstile.passed', return_value=True)
unsolved = patch('protection.turnstile.passed', return_value=False)


@override_settings(LOGIN_REDIRECT_URL='/program/', GUEST_CODE='123456', CLIENT_IP_HEADER='HTTP_X_REAL_IP')
class LoginTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.host = get_user_model().objects.create_user('astrid', password=PASSWORD)

    def setUp(self):
        self.client = self.visitor()

    def visitor(self, ip='203.0.113.7'):
        return Client(headers={'x-real-ip': ip})

    def login(self, name='astrid', password=PASSWORD, client=None, **data):
        return (client or self.client).post('/vardar/logga-in/', {'username': name, 'password': password, **data})

    def miss(self, times, name='astrid', client=None):
        for _ in range(times):
            response = self.login(name, 'fel', client)
        return response

    def is_in(self, client=None):
        return '_auth_user_id' in (client or self.client).session

    def test_in_and_out(self):
        self.client.get('/osa/123456/')
        key = self.client.session.session_key
        self.assertRedirects(self.login(), '/program/')
        self.assertTrue(self.is_in())
        self.assertNotEqual(self.client.session.session_key, key)
        self.assertContains(self.client.get('/program/'), 'data-view="rsvp"')   # the guest code is still there
        event = Event.objects.get()
        self.assertEqual((event.kind, event.actor, event.host), ('hosts.logged_in', 'host', self.host))
        self.assertEqual(self.client.get('/vardar/logga-ut/').status_code, 405)
        self.assertTrue(self.is_in())
        self.assertRedirects(self.client.post('/vardar/logga-ut/'), '/vardar/logga-in/')
        self.assertFalse(self.is_in())

    def test_only_paths_on_this_site_come_next(self):
        self.assertRedirects(self.login(next='https://elsewhere.example/'), '/program/')
        self.assertRedirects(self.login(client=self.visitor(), next='/bra-att-veta/'), '/bra-att-veta/')

    def test_a_failure_says_the_same_for_every_name_and_logs_no_password(self):
        with self.assertLogs('hosts.auth') as logs:
            pages = [self.login(name, 'hemligt') for name in ('astrid', 'losenordet-i-fel-falt')]
        for page in pages:
            self.assertContains(page, 'Namnet eller lösenordet stämmer inte', status_code=422)
        self.assertIn('name=astrid ip=203.0.113.7', logs.output[0])
        self.assertNotIn('losenordet', logs.output[1])
        self.assertNotIn('hemligt', ''.join(logs.output))
        self.assertFalse(AccessAttempt.objects.filter(post_data__contains='hemligt').exists())
        self.assertFalse(Event.objects.exists())

    def test_empty_fields_are_not_failures(self):
        for name, password in (('', ''), ('astrid', ''), ('', 'x'), ('a\0', 'x')):
            self.assertEqual(self.login(name, password).status_code, 422)
        self.assertFalse(AccessAttempt.objects.exists())

    def test_the_check_comes_after_three_failures(self):
        self.assertNotContains(self.miss(2), 'cf-turnstile', status_code=422)
        self.assertContains(self.miss(1), 'cf-turnstile', status_code=422)
        with unsolved:
            pages = [self.login(password=password).content.decode() for password in (PASSWORD, 'fel')]
        self.assertIn('Vänta tills rutan', pages[0])
        self.assertIn('Vänta tills rutan', pages[1])
        self.assertFalse(self.is_in())
        with solved:
            self.login()
        self.assertTrue(self.is_in())

    def test_the_check_comes_after_ten_failures_whatever_the_names(self):
        for number in range(10):
            page = self.miss(1, f'namn{number}')
        self.assertContains(page, 'cf-turnstile', status_code=422)
        self.assertContains(self.client.get('/vardar/logga-in/'), 'cf-turnstile')
        self.assertNotContains(self.visitor('203.0.113.8').get('/vardar/logga-in/'), 'cf-turnstile')

    def test_five_failures_close_the_name_for_that_address_only(self):
        with solved:
            page = self.miss(5)
            self.assertContains(page, 'Vänta 15 minuter', status_code=429)
            self.assertEqual(self.login().status_code, 429)
            self.assertFalse(self.is_in())
        elsewhere = self.visitor('203.0.113.8')
        self.login(client=elsewhere)
        self.assertTrue(self.is_in(elsewhere))
        AccessAttempt.objects.update(attempt_time=timezone.now() - timedelta(minutes=16))
        self.login()
        self.assertTrue(self.is_in())

    def test_neighbouring_ipv6_addresses_are_one(self):
        with solved:
            for number in range(5):
                self.miss(1, client=self.visitor(f'2001:db8:1:2::{number + 1}'))
            self.assertEqual(self.login(client=self.visitor('2001:db8:1:2::99')).status_code, 429)

    def test_an_unknown_address_is_never_closed_but_always_checked(self):
        unknown = Client()
        with self.assertLogs('protection.client'):
            self.assertContains(unknown.get('/vardar/logga-in/'), 'cf-turnstile')
            with unsolved:
                self.login(client=unknown)
            self.assertFalse(self.is_in(unknown))
            with solved:
                self.miss(7, client=unknown)
                self.login(client=unknown)
            self.assertTrue(self.is_in(unknown))

    def test_a_forged_address_header_changes_nothing(self):
        with override_settings(CLIENT_IP_HEADER='REMOTE_ADDR'), solved:
            for number in range(5):
                page = self.miss(1, client=self.visitor(f'198.51.100.{number}'))
        self.assertEqual(page.status_code, 429)

    def test_a_host_is_logged_out_after_30_days_without_a_visit(self):
        self.client.get('/osa/123456/')
        self.login()
        self.client.get('/program/')
        start = timezone.now()
        for days, still_in in ((29, True), (58, True), (89, False)):
            with self.subTest(days), patch('hosts.auth.timezone.now', return_value=start + timedelta(days=days)):
                self.client.get('/program/')
                self.assertEqual(self.is_in(), still_in)
        self.assertContains(self.client.get('/program/'), 'data-view="rsvp"')

    def test_the_login_page_is_not_kept(self):
        self.assertIn('no-store', self.client.get('/vardar/logga-in/')['Cache-Control'])
