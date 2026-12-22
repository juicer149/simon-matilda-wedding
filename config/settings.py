"""Settings for the wedding website.

Values that differ between machines come from the environment or .env, see
.env.example. With DJANGO_DEBUG=1 everything has a local default. Without it
nothing does: a missing value stops the start, so a deploy can never quietly
run on SQLite or without its protection.
"""
import os
import re
from datetime import timedelta
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

from rsvp_rules import config as rules

BASE_DIR = Path(__file__).resolve().parent.parent

RSVP_LIMITS = rules.limits()   # also reads .env into the environment
RSVP_DEADLINE_DATE = rules.deadline()
WEDDING = rules.wedding()

DEBUG = os.environ.get('DJANGO_DEBUG') == '1'


def env(name, local=''):
    """A value every deploy must set. local is used only while debugging: it is
    published here, so a deploy that copied it would be without protection."""
    value = os.environ.get(name, '').strip()
    if value and (DEBUG or value != local):
        return value
    if DEBUG and local:
        return local
    raise ImproperlyConfigured(f'Set {name} to a value of your own (see .env.example)')


def env_list(name):
    return [part.strip() for part in os.environ.get(name, '').split(',') if part.strip()]


SECRET_KEY = env('DJANGO_SECRET_KEY')
ALLOWED_HOSTS = env_list('DJANGO_ALLOWED_HOSTS')
# For links in mails and QR codes, without a slash at the end.
SITE_URL = env('SITE_URL', 'http://127.0.0.1:8000').rstrip('/')
CSRF_TRUSTED_ORIGINS = [SITE_URL] if SITE_URL.startswith('https://') else []

# The preview bar (?preview=1): try kinds of visit and times of the day.
DESIGN_PREVIEW = DEBUG

INSTALLED_APPS = [
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'axes',
    'anymail',
    'audit',
    'protection',
    'rsvp',
    'hosts',
    'website',
    # 'photos' is only a plan so far, see photos/__init__.py.
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'hosts.auth.HostSessionMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    'audit.middleware.PageViewMiddleware',
    'axes.middleware.AxesMiddleware',   # last
]

ROOT_URLCONF = 'config.urls'
WSGI_APPLICATION = 'config.wsgi.application'

TEMPLATES = [{
    'BACKEND': 'django.template.backends.django.DjangoTemplates',
    'DIRS': [BASE_DIR / 'templates'],
    'APP_DIRS': True,
    'OPTIONS': {
        'context_processors': [
            'django.template.context_processors.request',
            'django.contrib.auth.context_processors.auth',
            'django.contrib.messages.context_processors.messages',
            'website.context_processors.site',
        ],
    },
}]

if os.environ.get('PGHOST') or not DEBUG:
    DATABASES = {'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'HOST': env('PGHOST'), 'PORT': os.environ.get('PGPORT', '5432'), 'NAME': env('PGDATABASE'),
        'USER': env('PGUSER'), 'PASSWORD': env('PGPASSWORD'),
        'CONN_MAX_AGE': 60, 'CONN_HEALTH_CHECKS': True,
    }}
else:
    DATABASES = {'default': {
        'ENGINE': 'django.db.backends.sqlite3', 'NAME': os.environ.get('SQLITE_PATH') or BASE_DIR / 'db.sqlite3',
        'OPTIONS': {'timeout': 20, 'transaction_mode': 'IMMEDIATE'},
    }}
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# Sessions are in the database: they survive a deploy, so the browser still
# knows the guest code and its reply. A year covers invitation to album.
SESSION_COOKIE_AGE = 365 * 24 * 60 * 60
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = not DEBUG
if not DEBUG:
    # Railway ends HTTPS at its edge and passes plain HTTP on.
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SECURE_SSL_REDIRECT = True
    SECURE_HSTS_SECONDS = 30 * 24 * 60 * 60

# --- Protection (protection/__init__.py) ------------------------------------

# One code for all guests, inside the QR codes. This repository is public:
# the real code only ever lives in the environment.
GUEST_CODE = env('GUEST_CODE', '123456')
if not re.fullmatch(r'[0-9]{6}', GUEST_CODE):
    raise ImproperlyConfigured('GUEST_CODE must be six digits')

ON_RAILWAY = bool(os.environ.get('RAILWAY_ENVIRONMENT_ID') or os.environ.get('RAILWAY_ENVIRONMENT_NAME'))
# Only behind Railway's edge can X-Real-IP be trusted.
CLIENT_IP_HEADER = 'HTTP_X_REAL_IP' if ON_RAILWAY else 'REMOTE_ADDR'

# Cloudflare's published test keys, which always pass.
TURNSTILE_SITE_KEY = env('TURNSTILE_SITE_KEY', '1x00000000000000000000AA')
TURNSTILE_SECRET_KEY = env('TURNSTILE_SECRET_KEY', '1x0000000000000000000000000000000AA')
TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
TURNSTILE_TIMEOUT_SECONDS = 4

ATTEMPT_WINDOW = timedelta(minutes=15)
CODE_FAILURES_BEFORE_CHECK = 3
CODE_FAILURES_IN_ALL = 50      # from all addresses, before everyone is asked for the check
LINK_MAILS_PER_HOUR = 3        # to one address

# The hosts' login: locked per name and address, counted in the database.
AUTHENTICATION_BACKENDS = ['axes.backends.AxesStandaloneBackend', 'django.contrib.auth.backends.ModelBackend']
AXES_FAILURE_LIMIT = 5
AXES_COOLOFF_TIME = timedelta(minutes=15)
AXES_LOCKOUT_PARAMETERS = [['username', 'ip_address']]
AXES_RESET_ON_SUCCESS = True
AXES_RESET_COOL_OFF_ON_FAILURE_DURING_LOCKOUT = False
AXES_CLIENT_IP_CALLABLE = 'protection.client.counted_ip'
AXES_WHITELIST_CALLABLE = 'protection.client.is_unknown'
AXES_LOCKOUT_CALLABLE = 'hosts.auth.locked_out'
AXES_DISABLE_ACCESS_LOG = True   # it keeps addresses for good; the audit log has the logins
LOGIN_FAILURES_BEFORE_CHECK = 3          # for one name from one address
LOGIN_FAILURES_BEFORE_CHECK_IP = 10      # for any names from one address
HOST_SESSION_IDLE = timedelta(days=30)   # the cookie lives longer, for the guest code
LOGIN_URL = 'hosts:login'
LOGIN_REDIRECT_URL = 'hosts:guests'
LOGOUT_REDIRECT_URL = 'hosts:login'
AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator', 'OPTIONS': {'min_length': 12}},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
]

# --- Mail -------------------------------------------------------------------

# Railway blocks SMTP, so production sends through Brevo's API.
if DEBUG:
    EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'
else:
    EMAIL_BACKEND = 'anymail.backends.brevo.EmailBackend'
    ANYMAIL = {'BREVO_API_KEY': env('BREVO_API_KEY'), 'REQUESTS_TIMEOUT': (3.05, 10)}
DEFAULT_FROM_EMAIL = env('DEFAULT_FROM_EMAIL', 'Simon & Matilda <osa@example.se>')

# --- People to contact --------------------------------------------------------

# "Name=link,Name=link", for example Anton=sms:+46700000000. Shown only to
# guests with the code. Empty until they have said how they want to be reached.
TOASTMASTER_CONTACTS = dict(part.split('=', 1) for part in env_list('TOASTMASTER_CONTACTS'))

# Swedish only. USE_I18N gives Swedish month names and Django's own messages.
LANGUAGE_CODE = 'sv'
USE_I18N = True
USE_TZ = True
TIME_ZONE = WEDDING['timeZone']

STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STATICFILES_DIRS = [
    BASE_DIR / 'static',
    # The paintings, fonts and washes shared with the prototype, so that new
    # illustrations show up here without being copied.
    ('assets', BASE_DIR / 'prototype' / 'assets'),
]
# The build runs collectstatic with local defaults, but hashed as in production.
HASHED_STATIC = not DEBUG or os.environ.get('DJANGO_HASHED_STATIC') == '1'
STORAGES = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {
        'BACKEND': 'config.storage.ModuleManifestStorage' if HASHED_STATIC
        else 'django.contrib.staticfiles.storage.StaticFilesStorage',
    },
}

LOGGING = {
    'version': 1, 'disable_existing_loggers': False,
    'formatters': {'hide_codes': {'()': 'protection.logs.HideCodes'}},
    'handlers': {'console': {'class': 'logging.StreamHandler', 'formatter': 'hide_codes'}},
    'root': {'handlers': ['console'], 'level': 'WARNING'},
    # Axes writes out the name as typed, which may be a password in the wrong
    # field. hosts/auth.py logs failed logins instead.
    'loggers': {'axes': {'level': 'ERROR'}},
}
