import logging
import threading
from datetime import timedelta
from unittest.mock import patch

import pytest
from django.db import connection
from django.test import Client, RequestFactory, TestCase, TransactionTestCase, override_settings
from django.utils import timezone

from protection import attempts, code
from protection.logs import HideCodes
from protection.models import Attempt

RIGHT, WRONG = '123456', '999999'
solved = patch('protection.turnstile.passed', return_value=True)
unsolved = patch('protection.turnstile.passed', return_value=False)


@override_settings(GUEST_CODE=RIGHT, CLIENT_IP_HEADER='HTTP_X_REAL_IP')
class CodeCase(TestCase):
    def setUp(self):
        self.client = self.visitor()

    def visitor(self, ip='203.0.113.7'):
        return Client(headers={'x-real-ip': ip})

    def give(self, typed, client=None, **data):
        return (client or self.client).post('/kod/', {'code': typed, **data})

    def miss(self, times=3, client=None):
        for _ in range(times):
            response = self.give(WRONG, client)
        return response

    def knows(self, client=None):
        return 'data-view="rsvp"' in (client or self.client).get('/program/').content.decode()


class PageTests(CodeCase):
    def test_the_right_code_opens_the_rsvp(self):
        self.assertRedirects(self.give('123 456', next='/osa/'), '/osa/')
        self.assertTrue(self.knows())
        self.assertFalse(Attempt.objects.exists())
        self.assertRedirects(self.client.get('/kod/?next=/osa/'), '/osa/')

    def test_a_wrong_code_is_counted_and_explained(self):
        self.assertContains(self.miss(1), 'Den koden stämmer inte', status_code=422)
        self.assertEqual(Attempt.objects.count(), 1)
        self.assertFalse(self.knows())

    def test_what_cannot_be_a_code_is_not_counted(self):
        for typed in ('', '12345', '1234567', 'abcdef', '１２３４５６', '1' * 5000):
            with self.subTest(typed[:9]):
                self.assertEqual(self.give(typed).status_code, 422)
        self.assertFalse(Attempt.objects.exists())

    def test_only_paths_on_this_site_come_next(self):
        for target in ('https://elsewhere.example/', '//elsewhere.example', '/\\elsewhere.example', 'javascript:alert(1)', '\t//elsewhere.example', 'osa', '', 'http://testserver/osa/'):
            with self.subTest(target):
                self.assertRedirects(self.give(RIGHT, self.visitor(), next=target), '/')
                self.assertContains(self.visitor().get('/kod/', {'next': target}), 'name="next" value="/"')

    def test_the_session_key_is_new(self):
        session = self.client.session
        session['kept'] = 1
        session.save()
        planted = session.session_key
        self.client.cookies['sessionid'] = planted
        self.give(RIGHT)
        self.assertNotEqual(self.client.session.session_key, planted)
        self.assertEqual(self.client.session['kept'], 1)
        thief = Client()
        thief.cookies['sessionid'] = planted
        self.assertFalse(self.knows(thief))

    def test_a_new_code_forgets_every_browser(self):
        self.give(RIGHT)
        with override_settings(GUEST_CODE='654321'):
            self.assertFalse(self.knows())
            self.assertRedirects(self.client.get('/osa/'), '/kod/?next=/osa/')

    def test_asking_for_the_page_makes_no_session(self):
        self.assertNotIn('sessionid', self.client.get('/kod/').cookies)
        self.assertNotIn('sessionid', self.miss(1).cookies)

    def test_the_address_does_not_leak_and_is_not_cached(self):
        response = self.client.get('/kod/')
        self.assertEqual(response['Referrer-Policy'], 'strict-origin')
        self.assertIn('no-store', response['Cache-Control'])


class CheckTests(CodeCase):
    def test_it_comes_after_three_wrong_codes(self):
        self.assertNotContains(self.miss(2), 'cf-turnstile', status_code=422)
        self.assertContains(self.miss(1), 'cf-turnstile', status_code=422)
        self.assertContains(self.client.get('/kod/'), 'cf-turnstile')
        self.assertNotContains(self.visitor('203.0.113.8').get('/kod/'), 'cf-turnstile')

    def test_without_it_right_and_wrong_look_the_same(self):
        self.miss()
        with unsolved:
            pages = [self.give(typed) for typed in (RIGHT, WRONG)]
            links = [self.client.get(f'/osa/{typed}/') for typed in (RIGHT, WRONG)]
        for right, wrong in (pages, links):
            self.assertEqual(right.status_code, wrong.status_code)
            self.assertEqual(set(right.cookies), set(wrong.cookies))
            right, wrong = (page.content.decode().split('<form')[1] for page in (right, wrong))
            token = 'csrfmiddlewaretoken" value="'
            strip = [page.split(token)[0] + page.split(token)[1][64:].replace(typed, 'X') for page, typed in ((right, RIGHT), (wrong, WRONG))]
            self.assertIn('inte är en robot', strip[0])
            self.assertEqual(*strip)
        self.assertFalse(self.knows())

    def test_the_code_is_not_even_looked_at(self):
        self.miss()
        with unsolved, patch('protection.code.is_right') as looked:
            self.give(RIGHT)
        looked.assert_not_called()

    def test_a_right_code_with_it_always_gets_in(self):
        with solved:
            self.miss(20)
            self.assertRedirects(self.give(RIGHT), '/')
        self.assertTrue(self.knows())

    def test_a_right_code_does_not_clear_the_count(self):
        """Someone who knows the code can not use it to help others guess."""
        self.miss()
        with solved:
            self.give(RIGHT)
        self.assertContains(self.visitor().get('/kod/'), 'cf-turnstile')

    def test_the_count_ends_after_a_while(self):
        self.miss()
        Attempt.objects.update(made_at=timezone.now() - timedelta(minutes=16))
        self.assertRedirects(self.give(RIGHT), '/')

    def test_a_new_browser_or_a_neighbouring_ipv6_address_is_no_way_around(self):
        self.miss(3, self.visitor('2001:db8:1:2::1'))
        with unsolved:
            self.assertEqual(self.give(RIGHT, self.visitor('2001:db8:1:2::ffff')).status_code, 422)

    @override_settings(CODE_FAILURES_IN_ALL=6)
    def test_many_addresses_together_are_no_way_around(self):
        for number in range(6):
            self.miss(1, self.visitor(f'198.51.100.{number}'))
        self.assertContains(self.client.get('/kod/'), 'cf-turnstile')
        with unsolved:
            self.assertEqual(self.give(RIGHT).status_code, 422)
        with solved:
            self.assertEqual(self.give(RIGHT).status_code, 302)

    def test_an_unknown_address_always_needs_it_and_is_not_counted(self):
        unknown = Client()
        with self.assertLogs('protection.client'):
            self.assertContains(unknown.get('/kod/'), 'cf-turnstile')
            with unsolved:
                self.assertEqual(self.give(RIGHT, unknown).status_code, 422)
            with solved:
                self.miss(5, unknown)
                self.assertEqual(self.give(RIGHT, unknown).status_code, 302)
        self.assertFalse(Attempt.objects.exists())


class LinkTests(CodeCase):
    def test_the_right_code_opens_the_card_and_leaves_the_address(self):
        self.assertRedirects(self.client.get(f'/osa/{RIGHT}/'), '/inbjudan/')
        self.assertTrue(self.knows())

    def test_a_wrong_code_is_counted_like_any_other(self):
        page = self.client.get(f'/osa/{WRONG}/', follow=True)
        self.assertEqual(page.redirect_chain, [('/kod/?next=%2Finbjudan%2F&fel=1', 302)])
        self.assertContains(page, 'Koden i länken stämmer inte')
        self.assertNotContains(page, WRONG)
        self.miss(2)
        with unsolved:
            page = self.client.get(f'/osa/{RIGHT}/')
        self.assertContains(page, f'value="{RIGHT}"')
        self.assertContains(page, 'cf-turnstile')
        self.assertContains(page, 'action="/kod/"')
        self.assertEqual(page['Referrer-Policy'], 'strict-origin')
        self.assertFalse(self.knows())

    def test_a_check_can_not_be_solved_in_the_address(self):
        self.miss()
        with patch('protection.turnstile.urllib.request.urlopen') as asked:
            self.assertEqual(self.client.get(f'/osa/{RIGHT}/?cf-turnstile-response=x').status_code, 200)
        asked.assert_not_called()

    def test_a_browser_that_knows_the_code_is_never_asked_again(self):
        self.give(RIGHT)
        self.miss(3, self.visitor())
        self.assertRedirects(self.client.get(f'/osa/{RIGHT}/'), '/inbjudan/')

    def test_codes_stay_out_of_the_log(self):
        record = logging.LogRecord('django.request', logging.WARNING, '', 0, 'Not Found: %s', (f'/osa/{RIGHT}/',), None)
        self.assertEqual(HideCodes().format(record), 'Not Found: /osa/[code]/')
        other = logging.LogRecord('x', logging.WARNING, '', 0, '%s: %s', ('/osa/tack/', 1), None)
        self.assertEqual(HideCodes().format(other), '/osa/tack/: 1')


@pytest.mark.postgresql
@override_settings(GUEST_CODE=RIGHT)
class RaceTests(TransactionTestCase):
    def setUp(self):
        if connection.vendor != 'postgresql':
            self.skipTest('Needs PostgreSQL')

    def test_guesses_at_the_same_moment_do_not_slip_past_the_count(self):
        verdicts, start = [], threading.Barrier(12)

        def guess():
            start.wait()
            try:
                verdicts.append(code.judge(RequestFactory().post('/kod/'), WRONG))
            finally:
                connection.close()
        threads = [threading.Thread(target=guess) for _ in range(12)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()
        self.assertEqual(len(verdicts), 12)
        self.assertLessEqual(verdicts.count(code.Verdict.WRONG), 3)
        self.assertEqual(Attempt.objects.count(), verdicts.count(code.Verdict.WRONG))


class PruneTests(TestCase):
    def test_old_tries_go(self):
        Attempt.objects.create(kind='code', key='x', made_at=timezone.now() - timedelta(hours=25))
        attempts.add('code', '203.0.113.7')
        self.assertEqual(attempts.count_all('code', timedelta(days=9)), 1)
