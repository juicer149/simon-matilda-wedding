"""Limits for an RSVP, read from the environment.

Each value has a default suited to a wedding; set the variable (or put it in
a .env file at the project root) to change it. Django settings, model field
lengths and the browser all read these, so a limit is changed in one place.
"""
import os
from dataclasses import asdict, dataclass
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def _load_dotenv(path=ROOT / '.env'):
    """Read KEY=value lines into the environment, without overriding it."""
    if not path.exists():
        return
    for line in path.read_text(encoding='utf-8').splitlines():
        line = line.strip()
        if not line or line.startswith('#') or '=' not in line:
            continue
        key, value = line.split('=', 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"\''))


def _int(name, default):
    value = os.environ.get(name, '').strip()
    if not value:
        return default
    number = int(value)
    if number < 0:
        raise ValueError(f'{name} must be zero or more, got {number}')
    return number


@dataclass(frozen=True)
class Limits:
    # Guests a contact person may add besides themselves.
    max_extra_guests: int
    name_max_length: int
    # 254 is the longest address SMTP delivers (RFC 5321).
    email_max_length: int
    diet_max_length: int
    message_max_length: int

    def as_dict(self):
        return asdict(self)


def wedding():
    """Public calendar settings for the wedding guide."""
    _load_dotenv()
    value = os.environ.get('WEDDING_DATE', '').strip() or '2027-08-07'
    try:
        if date.fromisoformat(value).isoformat() != value:
            raise ValueError
    except ValueError:
        raise ValueError('WEDDING_DATE must be a valid YYYY-MM-DD date') from None
    zone = os.environ.get('WEDDING_TIME_ZONE', '').strip() or 'Europe/Stockholm'
    return {'date': value, 'timeZone': zone}


def deadline():
    """The last day to reply, or None while it is undecided."""
    _load_dotenv()
    value = os.environ.get('RSVP_DEADLINE_DATE', '').strip()
    try:
        return date.fromisoformat(value) if value else None
    except ValueError:
        raise ValueError('RSVP_DEADLINE_DATE must be a valid YYYY-MM-DD date') from None


def limits():
    _load_dotenv()
    return Limits(
        max_extra_guests=_int('RSVP_MAX_EXTRA_GUESTS', 2),
        name_max_length=_int('RSVP_NAME_MAX_LENGTH', 100),
        email_max_length=min(_int('RSVP_EMAIL_MAX_LENGTH', 254), 254),
        diet_max_length=_int('RSVP_DIET_MAX_LENGTH', 200),
        message_max_length=_int('RSVP_MESSAGE_MAX_LENGTH', 1000),
    )
