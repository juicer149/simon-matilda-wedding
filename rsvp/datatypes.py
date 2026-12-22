"""What a reply is made of, as plain values. Imports nothing from the app.

The guest's form, the host's page, the demo and the saved rows all become the
same Party of Persons, which rules.py settles and services.py stores.
"""
from dataclasses import dataclass, field
from typing import NamedTuple

from django.db.models import TextChoices


class Kind(TextChoices):
    ADULT = 'adult', 'Vuxen'
    INFANT = 'infant', 'Spädbarn'


class Status(TextChoices):
    COMING = 'coming', 'Kommer'
    NOT_COMING = 'not_coming', 'Kommer inte'


class Meal(TextChoices):
    NONE = '', 'Inget valt'
    MEAT = 'meat', 'Kött'
    FISH = 'fish', 'Fisk'
    VEG = 'veg', 'Vegetariskt'


class Allergy(TextChoices):   # the common ones; Person.diet holds the rest
    GLUTEN = 'gluten', 'Gluten/celiaki'
    LACTOSE = 'lactose', 'Laktos'
    NUTS = 'nuts', 'Nötter'
    SHELLFISH = 'shellfish', 'Skaldjur'
    VEGAN = 'vegan', 'Vegan'


# The meals there are to choose, as (key, name).
MEALS = tuple((meal.value, meal.label) for meal in Meal if meal)


@dataclass(frozen=True, slots=True)
class Person:
    """One guest, as sent or as saved."""

    name: str
    status: Status
    kind: Kind = Kind.ADULT
    meal: Meal = Meal.NONE
    allergies: frozenset[Allergy] = frozenset()   # an allergy is there or not, never twice
    diet: str = ''                                # what is not among the allergies
    bus: bool = False
    is_contact: bool = False
    guest_id: int | None = None                   # the saved guest; None adds one


@dataclass(frozen=True, slots=True)
class Party:
    """The whole household: who is left out is not coming."""

    email: str
    message: str = ''
    people: tuple[Person, ...] = field(default_factory=tuple)


class Room(NamedTuple):
    """How many a guest may have with them, besides the contact person."""

    extra: int
    companions: int
    infants: int
