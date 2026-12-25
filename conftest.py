"""Settings the tests expect at their defaults, whatever a developer's .env says.

Only those read while a test runs: the guest limits and the wedding date are
read at import.
"""
import pytest


@pytest.fixture(autouse=True)
def _defaults_over_dotenv(settings):
    # .env may hold an address for trying the site on phones, or a deadline.
    settings.SITE_URL = 'http://127.0.0.1:8000'
    settings.RSVP_DEADLINE_DATE = None
