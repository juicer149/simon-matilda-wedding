import uuid

from django.conf import settings
from django.db import models
from django.db.models import Q

LIMITS = settings.RSVP_LIMITS


class Submission(models.Model):
    """One household's reply. Whether it comes follows from its guests."""

    email = models.EmailField(max_length=254, unique=True)   # stored as services.address() writes it
    # Asked for by the guest, and used once confirmed from its mail. A
    # typo can not shut anybody out, and an address in use is not revealed.
    pending_email = models.EmailField(max_length=254, blank=True)
    message = models.TextField(blank=True, max_length=LIMITS.message_max_length)
    # Replaced by every real change; a form drawn from an older one is refused.
    version = models.UUIDField(default=uuid.uuid4, editable=False)
    # Part of the personal link. A new link replaces it, which ends the old.
    link_key = models.UUIDField(default=uuid.uuid4, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'Submission {self.pk}'

    @property
    def contact(self):
        return next(guest for guest in self.guests.all() if guest.is_contact)

    @property
    def is_coming(self):
        return any(guest.is_coming for guest in self.guests.all())


class Guest(models.Model):
    """One person in a reply, coming or not."""

    class Kind(models.TextChoices):
        ADULT = 'adult', 'Vuxen'
        INFANT = 'infant', 'Spädbarn'

    class Status(models.TextChoices):
        COMING = 'coming', 'Kommer'
        NOT_COMING = 'not_coming', 'Kommer inte'

    class Meal(models.TextChoices):
        NONE = '', 'Inget valt'
        MEAT = 'meat', 'Kött'
        FISH = 'fish', 'Fisk'
        VEG = 'veg', 'Vegetariskt'

    class Allergy(models.TextChoices):   # the common ones; diet holds the rest
        GLUTEN = 'gluten', 'Gluten/celiaki'
        LACTOSE = 'lactose', 'Laktos'
        NUTS = 'nuts', 'Nötter'
        SHELLFISH = 'shellfish', 'Skaldjur'
        VEGAN = 'vegan', 'Vegan'

    submission = models.ForeignKey(Submission, on_delete=models.CASCADE, related_name='guests')
    position = models.PositiveSmallIntegerField()
    kind = models.CharField(max_length=10, choices=Kind, default=Kind.ADULT)
    is_contact = models.BooleanField(default=False)
    status = models.CharField(max_length=12, choices=Status)
    name = models.CharField(max_length=LIMITS.name_max_length)
    meal = models.CharField(max_length=10, choices=Meal, blank=True, default=Meal.NONE)
    diet = models.CharField(max_length=LIMITS.diet_max_length, blank=True)
    bus = models.BooleanField(default=False)

    class Meta:
        ordering = ['submission', 'position']
        constraints = [
            models.UniqueConstraint(fields=['submission', 'position'], name='rsvp_guest_position'),
            models.UniqueConstraint(fields=['submission'], condition=Q(is_contact=True), name='rsvp_one_contact'),
            models.CheckConstraint(condition=Q(kind='adult') | Q(is_contact=False, meal='', bus=False), name='rsvp_infant_has_no_choices'),
            models.CheckConstraint(condition=~Q(kind='adult', status='coming', meal=''), name='rsvp_coming_adult_has_meal'),
        ]

    def __str__(self):
        return f'Guest {self.pk}'

    @property
    def is_coming(self):
        return self.status == self.Status.COMING

    @property
    def allergies(self):
        """The chosen keys, in the order of the list. Prefetch allergy_rows for many guests."""
        chosen = {row.allergy for row in self.allergy_rows.all()}
        return tuple(key for key in self.Allergy.values if key in chosen)

    @property
    def food_needs(self):
        return food_needs(self.allergies, self.diet)


class GuestAllergy(models.Model):
    """One chosen allergy of one guest."""

    guest = models.ForeignKey(Guest, on_delete=models.CASCADE, related_name='allergy_rows')
    allergy = models.CharField(max_length=20, choices=Guest.Allergy)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['guest', 'allergy'], name='rsvp_guest_allergy')]

    def __str__(self):
        return f'GuestAllergy {self.pk}'


# The meals there are to choose, as (key, name).
MEALS = tuple((meal.value, meal.label) for meal in Guest.Meal if meal)


def food_needs(allergies, diet):
    """As people read it: the chosen words, then the text."""
    chosen = [name for key, name in Guest.Allergy.choices if key in allergies]
    return ', '.join([*chosen, diet] if diet else chosen)
