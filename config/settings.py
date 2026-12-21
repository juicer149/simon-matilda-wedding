"""Settings for the wedding website.

There is no database yet: this stage is templates and static content only.
Values that differ between machines come from the environment or .env, see
.env.example.
"""
import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

from rsvp_rules import config as rules

BASE_DIR = Path(__file__).resolve().parent.parent

RSVP_LIMITS = rules.limits()   # also reads .env into the environment
RSVP_DEADLINE_DATE = rules.deadline()
WEDDING = rules.wedding()

DEBUG = os.environ.get('DJANGO_DEBUG') == '1'
SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY', '')
if not SECRET_KEY:
    raise ImproperlyConfigured('Set DJANGO_SECRET_KEY, for example with: cp .env.example .env')
ALLOWED_HOSTS = [host.strip() for host in os.environ.get('DJANGO_ALLOWED_HOSTS', '').split(',') if host.strip()]

# The preview bar (?preview=1): try kinds of visit and times of the day.
DESIGN_PREVIEW = DEBUG

INSTALLED_APPS = [
    'django.contrib.sessions',
    'django.contrib.staticfiles',
    'website',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'website.middleware.GuestLocaleMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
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
            'django.template.context_processors.i18n',
            'website.context_processors.site',
        ],
    },
}]

DATABASES = {}

# Trial answers stay in this process's memory and are gone when it restarts.
# Replaced by the database when the RSVP models are built.
CACHES = {'default': {'BACKEND': 'django.core.cache.backends.locmem.LocMemCache'}}
SESSION_ENGINE = 'django.contrib.sessions.backends.cache'
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = not DEBUG

# Swedish is the source language of every text; locale/en holds the English.
LANGUAGE_CODE = 'sv'
LANGUAGES = [('sv', 'Svenska'), ('en', 'English')]
LOCALE_PATHS = [BASE_DIR / 'locale']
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
