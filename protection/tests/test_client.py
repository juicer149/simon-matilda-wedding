from django.test import RequestFactory, SimpleTestCase, override_settings

from protection.client import client_ip, counted_ip, is_unknown


def request(**meta):
    return RequestFactory().get('/', **meta)


@override_settings(CLIENT_IP_HEADER='HTTP_X_REAL_IP')
class RailwayTests(SimpleTestCase):
    def test_one_valid_address_is_normalised(self):
        for typed, address in (
            ('203.0.113.7', '203.0.113.7'), (' 203.0.113.7 ', '203.0.113.7'), ('::ffff:203.0.113.7', '203.0.113.7'),
            ('2001:DB8:0::1', '2001:db8::1'),
        ):
            with self.subTest(typed):
                self.assertEqual(client_ip(request(HTTP_X_REAL_IP=typed)), address)

    def test_anything_else_is_unknown_and_logged_once(self):
        for typed in ('', 'x', '0.0.0.0', '::', '::ffff:0.0.0.0', '203.0.113.7, 203.0.113.8', '203.0.113.7:80', 'fe80::1%eth0', '1' * 5000):
            with self.subTest(typed[:40]), self.assertLogs('protection.client') as logs:
                asked = request(HTTP_X_REAL_IP=typed, REMOTE_ADDR='192.0.2.9')
                self.assertIsNone(client_ip(asked))
                self.assertIsNone(counted_ip(asked))
                self.assertTrue(is_unknown(asked))
                self.assertEqual(len(logs.output), 1)
                self.assertNotIn('192.0.2.9', logs.output[0])

    def test_other_headers_are_never_read(self):
        with self.assertLogs('protection.client'):
            self.assertIsNone(client_ip(request(HTTP_X_FORWARDED_FOR='203.0.113.7', HTTP_FORWARDED='for=203.0.113.7')))

    def test_ipv6_is_counted_per_64(self):
        counted = [counted_ip(request(HTTP_X_REAL_IP=ip)) for ip in ('2001:db8:1:2::1', '2001:db8:1:2:ffff::9', '2001:db8:1:3::1', '203.0.113.7')]
        self.assertEqual(counted, ['2001:db8:1:2::', '2001:db8:1:2::', '2001:db8:1:3::', '203.0.113.7'])


class LocalTests(SimpleTestCase):
    @override_settings(CLIENT_IP_HEADER='REMOTE_ADDR')
    def test_a_forged_header_is_ignored(self):
        self.assertEqual(client_ip(request(HTTP_X_REAL_IP='203.0.113.7')), '127.0.0.1')
