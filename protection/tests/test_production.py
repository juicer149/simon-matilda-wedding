import os
import subprocess
import sys

from django.conf import settings
from django.test import SimpleTestCase

DEPLOY = {
    'DJANGO_DEBUG': '0', 'DJANGO_SECRET_KEY': 'x' * 50, 'DJANGO_ALLOWED_HOSTS': 'example.se', 'SITE_URL': 'https://example.se',
    'GUEST_CODE': '482913', 'TURNSTILE_SITE_KEY': 'site', 'TURNSTILE_SECRET_KEY': 'secret', 'BREVO_API_KEY': 'key',
    'DEFAULT_FROM_EMAIL': 'osa@example.se', 'PGHOST': 'db', 'PGDATABASE': 'db', 'PGUSER': 'db', 'PGPASSWORD': 'db',
}


class StartTests(SimpleTestCase):
    def start(self, **changes):
        run = subprocess.run(
            [sys.executable, '-c', 'import config.settings'], cwd=settings.BASE_DIR, env={**os.environ, **DEPLOY, **changes},
            capture_output=True, text=True,
        )
        return run.stderr.strip().rsplit('\n', 1)[-1]

    def test_a_deploy_never_starts_without_its_protection(self):
        self.assertEqual(self.start(), '')
        for name, value in (
            ('GUEST_CODE', ''), ('GUEST_CODE', '123456'), ('GUEST_CODE', '12345'), ('GUEST_CODE', '４８２９１３'),
            ('TURNSTILE_SITE_KEY', ''), ('TURNSTILE_SECRET_KEY', ''),
            ('TURNSTILE_SECRET_KEY', '1x0000000000000000000000000000000AA'),   # Cloudflare's test key says yes to all
        ):
            with self.subTest(name, value=value):
                self.assertIn(name, self.start(**{name: value}))
