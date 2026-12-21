import os
import unittest
from unittest import mock

from rsvp_rules import config
from rsvp_rules.email import complete, distance, looks_like_email, normalise, suggest
from rsvp_rules.text import clean_line, clean_text, is_name


class EmailShape(unittest.TestCase):
    def test_ordinary_addresses_pass(self):
        for address in ['anna@example.com', 'anna.berg+osa@gmail.com', ' Bo@Telia.SE ', 'åsa@exempel.se', 'a@b.co']:
            self.assertTrue(looks_like_email(address), address)

    def test_broken_addresses_fail(self):
        for address in ['', 'anna', 'anna@', '@gmail.com', 'anna@gmail', 'anna@@gmail.com', 'an na@gmail.com',
                        'anna@gmail..com', '.anna@gmail.com', 'anna.@gmail.com', 'anna@-gmail.com', 'anna@gmail.c',
                        'anna@1.2', 'a' * 65 + '@gmail.com']:
            self.assertFalse(looks_like_email(address), address)

    def test_length_limit(self):
        address = 'a@' + 'b' * 60 + '.com'
        self.assertTrue(looks_like_email(address))
        self.assertFalse(looks_like_email(address, max_length=40))

    def test_domain_is_lower_cased_local_part_kept(self):
        self.assertEqual(normalise('  Anna.B@GMail.COM '), 'Anna.B@gmail.com')


class Suggestions(unittest.TestCase):
    def test_typos_in_common_domains(self):
        self.assertEqual(suggest('anna@gmial.com'), 'anna@gmail.com')
        self.assertEqual(suggest('anna@gmail.con'), 'anna@gmail.com')
        self.assertEqual(suggest('anna@hotmial.se'), 'anna@hotmail.se')
        self.assertEqual(suggest('anna@outlok.com'), 'anna@outlook.com')

    def test_typo_in_the_ending_of_any_domain(self):
        self.assertEqual(suggest('anna@foretaget.con'), 'anna@foretaget.com')

    def test_no_suggestion_for_correct_or_unknown_domains(self):
        for address in ['anna@gmail.com', 'anna@foretaget.se', 'anna@bageriet.se', 'anna@uu.se', 'anna']:
            self.assertIsNone(suggest(address), address)

    def test_swapped_letters_count_once(self):
        self.assertEqual(distance('gmail', 'gmali'), 1)

    def test_completion(self):
        self.assertEqual(complete('anna@gm'), ['anna@gmail.com', 'anna@gmx.com'])
        self.assertIn('anna@hotmail.se', complete('anna@hot'))
        self.assertEqual(complete('anna'), [])


class Text(unittest.TestCase):
    def test_lines_are_trimmed_collapsed_and_cut(self):
        self.assertEqual(clean_line('  Anna \t  Berg ', 100), 'Anna Berg')
        self.assertEqual(clean_line('Anna Berg', 4), 'Anna')

    def test_messages_keep_paragraphs(self):
        self.assertEqual(clean_text('Hej!  \r\n\r\n\r\n\r\nVi ses.', 100), 'Hej!\n\nVi ses.')

    def test_a_name_needs_a_letter(self):
        self.assertTrue(is_name('Åsa'))
        self.assertFalse(is_name(' 123 '))


class Limits(unittest.TestCase):
    def test_defaults(self):
        with mock.patch.dict(os.environ, {}, clear=True), mock.patch.object(config, '_load_dotenv'):
            self.assertEqual(config.limits().max_extra_guests, 2)

    def test_environment_overrides(self):
        env = {'RSVP_MAX_EXTRA_GUESTS': '4', 'RSVP_EMAIL_MAX_LENGTH': '999'}
        with mock.patch.dict(os.environ, env, clear=True), mock.patch.object(config, '_load_dotenv'):
            limits = config.limits()
        self.assertEqual(limits.max_extra_guests, 4)
        self.assertEqual(limits.email_max_length, 254)  # SMTP's ceiling

    def test_negative_is_refused(self):
        with mock.patch.dict(os.environ, {'RSVP_MAX_EXTRA_GUESTS': '-1'}, clear=True), mock.patch.object(config, '_load_dotenv'):
            with self.assertRaises(ValueError):
                config.limits()


if __name__ == '__main__':
    unittest.main()
