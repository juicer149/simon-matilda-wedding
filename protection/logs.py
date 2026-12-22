"""Keeps guest codes in QR links out of our own logs, whoever writes them."""
import logging
import re

LINK = re.compile(r'(/osa/)\d+')


class HideCodes(logging.Formatter):
    """The last step before a line is written, so tracebacks are covered too."""

    def format(self, record):
        return LINK.sub(r'\1[code]', super().format(record))
