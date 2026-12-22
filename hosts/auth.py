"""The hosts' login: Django's, with django-axes and Turnstile (settings.py).

After three failures for a name from an address, or ten from the address, a
solved check comes first. After five, axes closes the name for that address
for 15 minutes (locked_out). A request without an address of its own is never
locked, as everyone would share the lock, but always needs the check.
"""
import logging

from axes.handlers.proxy import AxesProxyHandler
from axes.models import AccessAttempt
from django.conf import settings
from django.contrib.auth import BACKEND_SESSION_KEY, HASH_SESSION_KEY, SESSION_KEY, get_user_model
from django.contrib.auth.forms import AuthenticationForm
from django.contrib.auth.views import LoginView
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Sum
from django.shortcuts import render
from django.utils import timezone

from audit.models import Event
from audit.services import record
from protection import turnstile
from protection.client import client_ip, counted_ip, is_unknown

logger = logging.getLogger(__name__)

SEEN = 'host_seen'
SEEN_STEP = 24 * 60 * 60   # written once a day, not on every request


def _failures_from_address(request):
    since = timezone.now() - settings.AXES_COOLOFF_TIME
    attempts = AccessAttempt.objects.filter(ip_address=counted_ip(request), attempt_time__gte=since)
    return attempts.aggregate(total=Sum('failures_since_start'))['total'] or 0


def needs_check(request, name=''):
    return (
        is_unknown(request)
        or _failures_from_address(request) >= settings.LOGIN_FAILURES_BEFORE_CHECK_IP
        or bool(name) and AxesProxyHandler.get_failures(request, {'username': name}) >= settings.LOGIN_FAILURES_BEFORE_CHECK
    )


class LoginForm(AuthenticationForm):
    error_messages = {
        'invalid_login': 'Namnet eller lösenordet stämmer inte. Försök igen.',
        'check': 'Vänta tills rutan här under är klar, skriv lösenordet och logga in igen.',
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['username'].label = 'Namn'
        self.fields['username'].error_messages['required'] = 'Skriv ditt namn.'
        self.fields['password'].error_messages['required'] = 'Skriv ditt lösenord.'
        del self.fields['username'].widget.attrs['autofocus']

    @property
    def check(self):
        """Read when the page is drawn, so a failure just now counts."""
        return needs_check(self.request, getattr(self, 'cleaned_data', {}).get('username', ''))

    def clean(self):
        name, password = self.cleaned_data.get('username'), self.cleaned_data.get('password')
        # A closed name is refused by axes, whatever the check says.
        closed = AxesProxyHandler.is_locked(self.request, {'username': name})
        if name and password and not closed and self.check and not turnstile.passed(self.request):
            raise ValidationError(self.error_messages['check'], code='check')
        return super().clean()

    def get_invalid_login_error(self):
        # What was typed as a name may be a password, so only real names are logged.
        name = self.cleaned_data.get('username')
        known = get_user_model().objects.filter(username=name).exists()
        logger.warning('Host login failed: name=%s ip=%s', name if known else '(unknown)', client_ip(self.request) or '(unknown)')
        return super().get_invalid_login_error()


class Login(LoginView):
    template_name = 'hosts/login.html'
    authentication_form = LoginForm
    redirect_authenticated_user = True

    @transaction.atomic
    def form_valid(self, form):
        response = super().form_valid(form)
        record('hosts.logged_in', actor=Event.Actor.HOST, host=form.get_user())
        return response

    def form_invalid(self, form):
        return self.render_to_response(self.get_context_data(form=form), status=422)


def locked_out(request, response, credentials):
    """Drawn by axes' middleware in place of the answer to a closed login."""
    minutes = int(settings.AXES_COOLOFF_TIME.total_seconds() / 60)
    return render(request, 'hosts/login.html', {'locked_minutes': minutes}, status=429)


class HostSessionMiddleware:
    """Logs a host out after 30 days without a visit. The session also holds
    the guest code and lives for a year, so only the login is taken from it."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        session = request.session
        if SESSION_KEY in session:
            now = int(timezone.now().timestamp())
            seen = session.get(SEEN, now)
            if now - seen > settings.HOST_SESSION_IDLE.total_seconds():
                for key in (SESSION_KEY, BACKEND_SESSION_KEY, HASH_SESSION_KEY, SEEN):
                    session.pop(key, None)
                session.cycle_key()
            elif SEEN not in session or now - seen > SEEN_STEP:
                session[SEEN] = now
        return self.get_response(request)
