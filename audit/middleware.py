import logging

from protection.code import visit

from .models import PageView
from .selectors import PAGES

logger = logging.getLogger(__name__)


class PageViewMiddleware:
    """Counts the guide's pages as they are read. Only reads the session, so
    nobody gets a cookie for being counted."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        try:
            if _is_read(request, response):
                PageView.objects.create(page=request.resolver_match.view_name, visit=visit(request))
        except Exception:   # a page is worth more than its count
            logger.exception('A page view was not counted')
        return response


def _is_read(request, response):
    fetched_ahead = 'prefetch' in request.headers.get('Sec-Purpose', '') + request.headers.get('Purpose', '')
    match = request.resolver_match
    return request.method == 'GET' and response.status_code == 200 and not fetched_ahead and match and match.view_name in PAGES
