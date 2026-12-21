from django.conf import settings
from django.middleware.locale import LocaleMiddleware
from django.utils import translation
from django.utils.translation.trans_real import parse_accept_lang_header

NEIGHBOURS = {'sv', 'nb', 'nn', 'no', 'da'}


def guest_language(request):
    """The guest's own choice; else Swedish for Scandinavians, English for others."""
    chosen = request.COOKIES.get(settings.LANGUAGE_COOKIE_NAME)
    if chosen in dict(settings.LANGUAGES):
        return chosen
    accepted = parse_accept_lang_header(request.META.get('HTTP_ACCEPT_LANGUAGE', ''))
    if not accepted or any(code.split('-')[0] in NEIGHBOURS for code, _ in accepted):
        return 'sv'
    return 'en'


class GuestLocaleMiddleware(LocaleMiddleware):
    def process_request(self, request):
        translation.activate(guest_language(request))
        request.LANGUAGE_CODE = translation.get_language()
