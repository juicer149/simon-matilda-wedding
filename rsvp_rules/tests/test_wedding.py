import unittest
from unittest.mock import patch

from rsvp_rules.config import wedding


class WeddingConfigTests(unittest.TestCase):
    @patch.dict('os.environ', WEDDING_DATE='2028-02-29', WEDDING_TIME_ZONE='America/New_York')
    def test_calendar_override(self):
        self.assertEqual(wedding(), {'date': '2028-02-29', 'timeZone': 'America/New_York'})

    @patch.dict('os.environ', WEDDING_DATE='2027-02-29')
    def test_rejects_invalid_date(self):
        with self.assertRaisesRegex(ValueError, 'WEDDING_DATE'):
            wedding()
