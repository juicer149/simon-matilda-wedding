"""Where a visitor comes from: the one source for every count and limit.

settings.CLIENT_IP_HEADER names the only place it is read. On Railway that is
X-Real-IP, which the public edge overwrites; X-Forwarded-For is never read. A
request without a usable address is None, "unknown", and never borrows the
proxy's: everyone would then share one count.
"""
import ipaddress
import logging

from django.conf import settings

logger = logging.getLogger(__name__)


def _address(value):
    """One address and nothing else: no list, port or zone."""
    try:
        address = ipaddress.ip_address((value or '').strip())
    except ValueError:
        return None
    address = getattr(address, 'ipv4_mapped', None) or address
    if address.is_unspecified or getattr(address, 'scope_id', None):
        return None
    return address


def client_ip(request):
    """The visitor's address as text, or None. Read once per request."""
    if not hasattr(request, '_client_ip'):
        address = _address(request.META.get(settings.CLIENT_IP_HEADER))
        if address is None:
            logger.warning('No usable client address in %s', settings.CLIENT_IP_HEADER)
        request._client_ip = str(address) if address else None
    return request._client_ip


def counted_ip(request):
    """The address tries are counted under, or None.

    One IPv6 customer has at least a /64 of addresses to pick from, so those
    count as one, named by the first of them.
    """
    ip = client_ip(request)
    if ip and ':' in ip:
        return str(ipaddress.ip_network(f'{ip}/64', strict=False).network_address)
    return ip


def is_unknown(request, credentials=None):
    """Also axes' whitelist (settings.py): without an address there is no count
    of one's own, and a shared one would lock the hosts out together. Such a
    login must solve the check every time instead (hosts/auth.py)."""
    return client_ip(request) is None
