import http.client
import io
import json
from unittest.mock import patch
from urllib.parse import parse_qs

from django.test import RequestFactory, SimpleTestCase, override_settings

from protection import turnstile


@override_settings(CLIENT_IP_HEADER='HTTP_X_REAL_IP', TURNSTILE_SECRET_KEY='secret')
class PassedTests(SimpleTestCase):
    def ask(self, answer, token='token', ip='203.0.113.7'):
        request = RequestFactory().post('/', {turnstile.FIELD: token} if token else {}, HTTP_X_REAL_IP=ip)
        reply = {'side_effect': answer} if isinstance(answer, Exception) else {'return_value': io.BytesIO(answer)}
        with patch('protection.turnstile.urllib.request.urlopen', **reply) as self.sent:
            return turnstile.passed(request)

    def test_a_clear_yes_passes(self):
        self.assertIs(self.ask(json.dumps({'success': True}).encode()), True)
        posted = parse_qs(self.sent.call_args.args[1].decode())
        self.assertEqual(posted, {'secret': ['secret'], 'response': ['token'], 'remoteip': ['203.0.113.7']})
        self.assertEqual(self.sent.call_args.kwargs['timeout'], 4)

    def test_an_unknown_address_is_not_sent(self):
        with self.assertLogs('protection.client'):
            self.assertTrue(self.ask(b'{"success": true}', ip=''))
        self.assertNotIn(b'remoteip', self.sent.call_args.args[1])

    def test_everything_else_refuses(self):
        for answer in (b'{"success": false}', b'{"success": "true"}', b'{"success": 1}', b'{}', b'[]', b'null'):
            with self.subTest(answer):
                self.assertIs(self.ask(answer), False)
        for answer in (b'', b'<html>', b'\xff\xfe\x00', TimeoutError(), ConnectionResetError(), http.client.BadStatusLine('x'), http.client.IncompleteRead(b'')):
            with self.subTest(answer), self.assertLogs('protection.turnstile'):
                self.assertIs(self.ask(answer), False)

    def test_no_token_or_a_huge_one_is_not_worth_asking(self):
        for token in ('', 'x' * 5000):
            self.assertFalse(self.ask(b'{"success": true}', token=token))
            self.sent.assert_not_called()
