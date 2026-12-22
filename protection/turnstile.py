"""Cloudflare's check. Drawn by templates/protection/turnstile.html, which
belongs inside the form, and always verified here on the server."""
import http.client
import json
import logging
import urllib.parse
import urllib.request

from django.conf import settings

from . import attempts
from .client import client_ip, counted_ip

logger = logging.getLogger(__name__)

FIELD = 'cf-turnstile-response'
TOKEN_MAX_LENGTH = 2048


def needs_check(request, kind):
    """Whether this address has tried so often that a check is asked for."""
    ip = counted_ip(request)
    return ip is None or attempts.count(kind, ip) >= settings.CODE_FAILURES_BEFORE_CHECK



def allows(request, kind):
    """Counts this try. False when it first needs a check that is not solved."""
    if needs_check(request, kind) and not passed(request):
        return False
    if ip := counted_ip(request):
        attempts.add(kind, ip)
    return True


def passed(request):
    """Whether the posted form carries a solved check. A token works once.

    Without a clear yes from Cloudflare the answer is no. Tests replace this.
    """
    token = request.POST.get(FIELD, '')
    if not token or len(token) > TOKEN_MAX_LENGTH:
        return False
    data = {'secret': settings.TURNSTILE_SECRET_KEY, 'response': token}
    if client_ip(request):
        data['remoteip'] = client_ip(request)
    try:
        with urllib.request.urlopen(
            settings.TURNSTILE_VERIFY_URL, urllib.parse.urlencode(data).encode(), timeout=settings.TURNSTILE_TIMEOUT_SECONDS,
        ) as response:
            answer = json.load(response)
    except (OSError, ValueError, http.client.HTTPException):
        logger.warning('Turnstile could not be reached or answered badly')
        return False
    return isinstance(answer, dict) and answer.get('success') is True
