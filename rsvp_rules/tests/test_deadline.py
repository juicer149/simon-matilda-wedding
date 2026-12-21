import os
import unittest
from datetime import date
from unittest.mock import patch

from rsvp_rules.config import deadline


class DeadlineTests(unittest.TestCase):
    def test_undecided_set_and_mistyped(self):
        with patch.dict(os.environ, {'RSVP_DEADLINE_DATE': ''}):
            self.assertIsNone(deadline())
        with patch.dict(os.environ, {'RSVP_DEADLINE_DATE': '2027-06-01'}):
            self.assertEqual(deadline(), date(2027, 6, 1))
        with patch.dict(os.environ, {'RSVP_DEADLINE_DATE': '1 juni'}), self.assertRaises(ValueError):
            deadline()
