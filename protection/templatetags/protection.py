from django import template
from django.conf import settings

register = template.Library()


@register.simple_tag
def turnstile_site_key():
    return settings.TURNSTILE_SITE_KEY
