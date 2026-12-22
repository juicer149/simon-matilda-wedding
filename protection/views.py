from urllib.parse import urlencode

from django.shortcuts import redirect, render
from django.urls import reverse
from django.utils.http import url_has_allowed_host_and_scheme
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_http_methods

from .code import Verdict, has_code, judge, needs_check, remember
from .forms import CodeForm


def ask_for_code(request):
    """Send a visitor without the code to its page, and back here after."""
    return redirect(f'{reverse("protection:code")}?{urlencode({"next": request.path})}')


def _target(request):
    """Where to go after the code: a path on this site, else home."""
    target = request.POST.get('next') or request.GET.get('next', '')
    safe = target.startswith('/') and url_has_allowed_host_and_scheme(target, allowed_hosts=None)
    return target if safe else reverse('home')


def _page(request, form, target, *, ask_check=False, status=200, wrong_link=False):
    response = render(request, 'protection/code.html', {
        'form': form, 'next': target, 'wrong_link': wrong_link,
        'ask_check': ask_check, 'check': ask_check or needs_check(request),
    }, status=status)
    # The address may hold a code (link below), so no address leaves the page.
    # Not no-referrer: browsers then send "Origin: null", which fails CSRF.
    response['Referrer-Policy'] = 'strict-origin'
    return response


@never_cache
@require_http_methods(['GET', 'POST'])
def code(request):
    target = _target(request)
    if has_code(request):
        return redirect(target)
    if request.method == 'GET':
        return _page(request, CodeForm(), target, wrong_link='fel' in request.GET)
    form = CodeForm(request.POST)
    if not form.is_valid():   # cannot be a guess, so it is not counted
        return _page(request, form, target, status=422)
    verdict = judge(request, form.cleaned_data['code'])
    if verdict == Verdict.RIGHT:
        remember(request)
        return redirect(target)
    if verdict == Verdict.WRONG:
        form.add_error('code', 'Den koden stämmer inte. Titta på inbjudan och försök igen.')
        return _page(request, form, target, status=422)
    return _page(request, form, target, ask_check=True, status=422)


@never_cache
@require_GET
def link(request, code, then):
    """A QR code's address. then: the page it opens. The guest is always sent
    on, so the code does not stay in the address bar, except when a check
    comes first. That page says the same for a right and a wrong code."""
    if has_code(request):
        return redirect(then)
    verdict = judge(request, code)
    if verdict == Verdict.CHECK:
        return _page(request, CodeForm(initial={'code': code}), reverse(then), ask_check=True)
    if verdict == Verdict.RIGHT:
        remember(request)
        return redirect(then)
    return redirect(f'{reverse("protection:code")}?{urlencode({"next": reverse(then), "fel": 1})}')
