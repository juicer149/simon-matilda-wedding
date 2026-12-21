"""The RSVP form, without models. Nothing here is stored for good.

The limits and checks come from rsvp_rules. Who counts as a guest (infants,
exceptions, a contact person who stays at home) is still to be decided, and
the rules here follow the approved design until then.
"""
from django import forms
from django.conf import settings
from django.forms import BaseFormSet, formset_factory
from django.utils.translation import gettext_lazy as _

from rsvp_rules.email import looks_like_email, normalise
from rsvp_rules.meals import validate_meal
from rsvp_rules.text import clean_line, clean_text, is_name

from .content import MEALS

LIMITS = settings.RSVP_LIMITS
MAX_EXTRA = LIMITS.max_extra_guests
# At most one of the extra places is meant for an infant.
MAX_INFANTS = min(1, MAX_EXTRA)
MAX_COMPANIONS = max(MAX_EXTRA - 1, MAX_INFANTS)


def _name(value):
    value = clean_line(value, LIMITS.name_max_length)
    if not is_name(value):
        raise forms.ValidationError(_('Skriv ett namn med bokstäver.'))
    return value


def _email(value):
    if not looks_like_email(value, LIMITS.email_max_length):
        raise forms.ValidationError(_('Skriv en hel mejladress, till exempel namn@example.se.'))
    return normalise(value)


class EmailField(forms.CharField):
    widget = forms.EmailInput(attrs={'autocomplete': 'email'})

    def __init__(self, **kwargs):
        super().__init__(max_length=LIMITS.email_max_length, error_messages={'required': _('Skriv din mejladress.')}, **kwargs)

    def clean(self, value):
        return _email(super().clean(value))


class AnswerForm(forms.Form):
    attending = forms.ChoiceField(
        choices=[('yes', _('Ja, gärna')), ('no', _('Tyvärr inte'))],
        error_messages={'required': _('Välj om du kan komma på festen.')},
    )
    name = forms.CharField(
        label=_('Namn'), max_length=LIMITS.name_max_length,
        widget=forms.TextInput(attrs={'autocomplete': 'name'}),
        error_messages={'required': _('Skriv ditt namn.')},
    )
    email = EmailField(label=_('Mejl'))
    message = forms.CharField(
        label=_('Meddelande'), required=False, max_length=LIMITS.message_max_length,
        widget=forms.Textarea(attrs={'rows': 2, 'placeholder': _('Skriv en hälsning till oss …')}),
    )

    def clean_name(self):
        return _name(self.cleaned_data['name'])

    def clean_message(self):
        return clean_text(self.cleaned_data['message'], LIMITS.message_max_length)


class GuestForm(forms.Form):
    kind = forms.ChoiceField(choices=[(kind, kind) for kind in ('contact', 'guest', 'infant')], widget=forms.HiddenInput)
    name = forms.CharField(
        label=_('Namn'), required=False, max_length=LIMITS.name_max_length,
        widget=forms.TextInput(attrs={'autocomplete': 'off'}),
    )
    meal = forms.CharField(required=False)   # checked as the whole list in clean()
    diet = forms.CharField(
        label=_('Allergier eller specialkost'), required=False, max_length=LIMITS.diet_max_length,
        widget=forms.TextInput(attrs={'placeholder': _('Till exempel glutenfritt')}),
    )
    bus = forms.BooleanField(label=_('Åker med partybussen'), required=False)

    meals = MEALS

    def clean_diet(self):
        return clean_line(self.cleaned_data['diet'], LIMITS.diet_max_length)

    def clean(self):
        data = super().clean()
        kind = data.get('kind')
        if kind in ('guest', 'infant') and 'name' in data:
            if not data['name'].strip():
                self.add_error('name', _('Ange gästens namn.'))
            else:
                try:
                    data['name'] = _name(data['name'])
                except forms.ValidationError as error:
                    self.add_error('name', error)
        if kind == 'infant':
            data['meal'] = None
        else:
            try:
                data['meal'] = validate_meal(self.data.getlist(self.add_prefix('meal')), attending=True)
            except ValueError:
                self.add_error('meal', _('Välj kött, fisk eller vegetariskt.'))
        return data


class BaseGuestFormSet(BaseFormSet):
    max_infants = MAX_INFANTS
    max_companions = MAX_COMPANIONS
    max_extra = MAX_EXTRA

    def _empty(self, kind):
        return self.form(prefix=self.add_prefix('__prefix__'), initial={'kind': kind}, auto_id=self.auto_id,
                         empty_permitted=True, use_required_attribute=False, renderer=self.renderer)

    def empty_companion(self):
        return self._empty('guest')

    def empty_infant(self):
        return self._empty('infant')

    def clean(self):
        kinds = [form.cleaned_data.get('kind') for form in self.forms if hasattr(form, 'cleaned_data')]
        extra = len(kinds) - 1
        if (kinds[:1] != ['contact'] or kinds.count('contact') != 1 or extra > MAX_EXTRA
                or kinds.count('infant') > MAX_INFANTS or kinds.count('guest') > MAX_COMPANIONS):
            raise forms.ValidationError(_('Sällskapet har fler gäster än inbjudan gäller för. Hör av dig till oss om något inte stämmer.'))


GuestFormSet = formset_factory(GuestForm, formset=BaseGuestFormSet, extra=0, max_num=1 + MAX_EXTRA, absolute_max=1 + MAX_EXTRA)


class RecoverForm(forms.Form):
    email = EmailField(label=_('Mejl'))


class Party:
    """The answer form and its guests, handled as one."""

    def __init__(self, data=None, saved=None):
        self.data = data
        if data is None:
            saved = saved or {}
            self.answer = AnswerForm(initial=saved)
            self.guests = GuestFormSet(prefix='guests', initial=saved.get('guests') or [{'kind': 'contact'}])
        else:
            self.answer = AnswerForm(data)
            self.guests = GuestFormSet(data, prefix='guests')

    @property
    def attending(self):
        value = self.answer['attending'].value()
        return value if value in ('yes', 'no') else 'waiting'

    def is_valid(self):
        """A party that stays at home needs no meals or names."""
        valid = self.answer.is_valid()
        if self.attending == 'no':
            # Drawn again without complaints about guests who are not coming.
            self.guests = GuestFormSet(prefix='guests', initial=raw_guests(self.data))
            return valid
        return self.guests.is_valid() and valid

    def cleaned(self):
        guests = [form.cleaned_data for form in self.guests] if self.attending == 'yes' else []
        return {**self.answer.cleaned_data, 'guests': guests}


def raw_guests(data):
    """The guest rows as typed, unchecked, to draw them again."""
    try:
        total = int(data.get('guests-TOTAL_FORMS', 1))
    except ValueError:
        total = 1
    rows = []
    for i in range(max(1, min(total, 1 + MAX_EXTRA))):
        row = {key: data.get(f'guests-{i}-{key}', '') for key in ('kind', 'name', 'meal', 'diet')}
        rows.append({**row, 'bus': f'guests-{i}-bus' in data})
    rows[0]['kind'] = 'contact'
    return rows


def edited_rows(data):
    """Without JavaScript, the add and remove buttons post the form.

    Returns the form drawn again with the change, or None for a real answer.
    """
    rows = raw_guests(data)
    kind, remove = data.get('add'), data.get('remove', '')
    if kind in ('guest', 'infant'):
        limit = MAX_INFANTS if kind == 'infant' else MAX_COMPANIONS
        if len(rows) <= MAX_EXTRA and sum(row['kind'] == kind for row in rows) < limit:
            rows.append({'kind': kind})
    elif remove.isdecimal() and 0 < int(remove) < len(rows):
        rows.pop(int(remove))
    else:
        return None
    saved = {key: data.get(key, '') for key in ('attending', 'name', 'email', 'message')}
    return Party(saved={**saved, 'guests': rows})
