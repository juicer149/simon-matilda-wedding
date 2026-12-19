"""Free text from the form: names, food needs and the message."""
import re

_SPACE = re.compile(r'\s+')


def clean_line(value, max_length):
    """One line: trimmed, inner whitespace collapsed, cut to the limit."""
    return _SPACE.sub(' ', value).strip()[:max_length]


def clean_text(value, max_length):
    """A message: trimmed, line breaks kept, at most two in a row."""
    value = re.sub(r'[ \t]+\n', '\n', value.replace('\r\n', '\n')).strip()
    return re.sub(r'\n{3,}', '\n\n', value)[:max_length]


def is_name(value):
    """Something to call a person by: at least one letter."""
    return any(ch.isalpha() for ch in value)
