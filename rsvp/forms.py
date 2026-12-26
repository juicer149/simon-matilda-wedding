"""The RSVP form as a guest sees it: what is typed, one field at a time.

Lengths and spelling come from rsvp_rules. How the household fits together
(limits, who is the contact) is only decided in rules.py, whose
InvalidParty is shown like any other error.
"""
from django import forms
from django.conf import settings
from django.forms import BaseFormSet, formset_factory

from rsvp_rules.email import looks_like_email, normalise
from rsvp_rules.meals import validate_meal
from rsvp_rules.text import clean_line, clean_text, is_name

from . import rules
from .datatypes import MEALS, Allergy, Kind, Party, Person, Status

LIMITS = settings.RSVP_LIMITS
COMING, NOT_COMING = Status.COMING, Status.NOT_COMING
# Never reached by a real household; people who dropped out also have a row.
MAX_ROWS = 2 * rules.MAX_PEOPLE
MEAL_ERROR = 'Välj kött, fisk eller vegetariskt.'


def _name(value):
    value = clean_line(value, LIMITS.name_max_length)
    if not is_name(value):
        raise forms.ValidationError('Skriv ett namn med bokstäver.')
    return value


def _email(value):
    if not looks_like_email(value, LIMITS.email_max_length):
        raise forms.ValidationError('Skriv en hel mejladress, till exempel namn@example.se.')
    return normalise(value)


class EmailField(forms.CharField):
    widget = forms.EmailInput(attrs={'autocomplete': 'email'})

    def __init__(self, **kwargs):
        super().__init__(max_length=LIMITS.email_max_length, error_messages={'required': 'Skriv din mejladress.'}, **kwargs)

    def clean(self, value):
        return _email(super().clean(value))


class MessageField(forms.CharField):
    def to_python(self, value):
        """Browsers count a line break as one character but send two."""
        return super().to_python(value).replace('\r\n', '\n')


class AnswerForm(forms.Form):
    attending = forms.ChoiceField(
        choices=[('yes', 'Ja, gärna'), ('no', 'Tyvärr inte')],
        error_messages={'required': 'Välj om du kan komma på festen.'},
    )
    name = forms.CharField(
        label='Namn', max_length=LIMITS.name_max_length,
        widget=forms.TextInput(attrs={'autocomplete': 'name'}),
        error_messages={'required': 'Skriv ditt namn.'},
    )
    email = EmailField(label='Mejl')
    message = MessageField(
        label='Meddelande', required=False, max_length=LIMITS.message_max_length,
        widget=forms.Textarea(attrs={'rows': 2, 'placeholder': 'Skriv en hälsning till oss …'}),
    )

    def clean_name(self):
        return _name(self.cleaned_data['name'])

    def clean_message(self):
        return clean_text(self.cleaned_data['message'], LIMITS.message_max_length)


class GuestForm(forms.Form):
    kind = forms.ChoiceField(choices=[(kind, kind) for kind in ('contact', 'guest', 'infant')], widget=forms.HiddenInput)
    # A saved person has an id, and is marked as not coming instead of removed.
    guest_id = forms.IntegerField(required=False, widget=forms.HiddenInput)
    status = forms.ChoiceField(choices=Status, widget=forms.HiddenInput)
    name = forms.CharField(
        label='Namn', required=False, max_length=LIMITS.name_max_length,
        widget=forms.TextInput(attrs={'autocomplete': 'off'}),
    )
    # Not required here: clean() checks the whole posted list, for adults who come.
    meal = forms.ChoiceField(choices=MEALS, required=False, error_messages={'invalid_choice': MEAL_ERROR})
    allergies = forms.MultipleChoiceField(
        label='Allergier eller specialkost', choices=Allergy.choices, required=False,
        error_messages={'invalid_choice': 'Välj bland alternativen i listan.'},
    )
    diet = forms.CharField(
        label='Annan allergi eller specialkost', required=False, max_length=LIMITS.diet_max_length,
        widget=forms.TextInput(attrs={'placeholder': 'Till exempel ägg eller sesam', 'autocomplete': 'off'}),
    )
    bus = forms.BooleanField(label='Åker med partybussen', required=False)

    meals = MEALS

    def clean_diet(self):
        return clean_line(self.cleaned_data['diet'], LIMITS.diet_max_length)

    def clean(self):
        data = super().clean()
        kind = data.get('kind')
        if data.get('status') == NOT_COMING:
            return data     # what they chose is already saved, and stays as it is
        if kind in ('guest', 'infant') and 'name' in data:
            if not data['name'].strip():
                self.add_error('name', 'Ange gästens namn.')
            else:
                try:
                    data['name'] = _name(data['name'])
                except forms.ValidationError as error:
                    self.add_error('name', error)
        if kind == 'infant':
            data.update(meal='', bus=False)
        else:
            try:
                data['meal'] = validate_meal(self.data.getlist(self.add_prefix('meal')), meals=dict(MEALS), attending=True)
            except ValueError:
                self.add_error('meal', MEAL_ERROR)
        return data

    def person(self, contact_name):
        data = self.cleaned_data
        is_contact = data['kind'] == 'contact'
        return Person(
            name=contact_name if is_contact else data['name'], status=data['status'], is_contact=is_contact, guest_id=data['guest_id'],
            kind=Kind.INFANT if data['kind'] == 'infant' else Kind.ADULT,
            meal=data['meal'], allergies=frozenset(data['allergies']), diet=data['diet'], bus=data['bus'],
        )


class BaseGuestFormSet(BaseFormSet):
    def _empty(self, kind):
        return self.form(prefix=self.add_prefix('__prefix__'), initial=_row(kind), auto_id=self.auto_id,
                         empty_permitted=True, use_required_attribute=False, renderer=self.renderer)

    def empty_companion(self):
        return self._empty('guest')

    def empty_infant(self):
        return self._empty('infant')

    def contact_can_leave(self):
        """Somebody else who is coming can take over."""
        return any(form['kind'].value() == 'guest' and form['status'].value() == COMING for form in self.forms)


GuestFormSet = formset_factory(GuestForm, formset=BaseGuestFormSet, extra=0, max_num=MAX_ROWS, absolute_max=MAX_ROWS)


def _row(kind, **fields):
    return {'kind': kind, 'status': COMING, **fields}


def _saved_rows(submission):
    """The contact first. In the form a contact is always coming: the question
    above it says otherwise, or somebody else takes over."""
    guests = sorted(submission.guests.prefetch_related('allergy_rows'), key=lambda guest: not guest.is_contact)
    return [{
        'kind': 'contact' if guest.is_contact else 'infant' if guest.kind == Kind.INFANT else 'guest',
        'status': COMING if guest.is_contact else guest.status,
        'guest_id': guest.pk, 'name': guest.name, 'meal': guest.meal, 'allergies': list(guest.allergies), 'diet': guest.diet,
        'bus': guest.bus,
    } for guest in guests]


class ReplyForm:
    """The answer form and its guests, handled as one."""

    def __init__(self, data=None, submission=None, typed=None):
        """Drawn from posted data, else from typed (see edited), else from the saved reply."""
        self.data = data
        self.room = rules.room(submission.guests.all(), submission.extra_places) if submission else rules.room()
        self.pending_email = submission.pending_email if submission else ''
        self.version = submission.version if submission else ''
        if data is not None:
            self.version = data.get('version', '')
            self.answer = AnswerForm(data)
            self.guests = GuestFormSet(data, prefix='guests')
            return
        if typed:
            initial = typed
            self.version = typed['version']
        elif submission:
            initial = {
                'attending': 'yes' if submission.is_coming else 'no', 'name': submission.contact.name,
                'email': submission.pending_email or submission.email, 'message': submission.message, 'rows': _saved_rows(submission),
            }
        else:
            initial = {'rows': [_row('contact')]}
        self.answer = AnswerForm(initial=initial)
        self.guests = GuestFormSet(prefix='guests', initial=initial['rows'])

    @property
    def attending(self):
        value = self.answer['attending'].value()
        return value if value in ('yes', 'no') else 'waiting'

    def is_valid(self):
        """A party that stays at home needs no meals or names."""
        valid = self.answer.is_valid()
        if self.attending == 'no':
            # Drawn again without complaints about guests who are not coming.
            self.guests = GuestFormSet(prefix='guests', initial=_typed_rows(self.data))
            return valid
        return self.guests.is_valid() and valid

    def party(self):
        answer = self.answer.cleaned_data
        if self.attending == 'yes':
            people = [form.person(answer['name']) for form in self.guests]
        else:   # those left out are not coming either
            contact_id = _number(self.guests.forms[0].initial.get('guest_id'))
            people = [Person(
                name=answer['name'], status=NOT_COMING, is_contact=True, guest_id=contact_id,
            )]
        return Party(email=answer['email'], message=answer['message'], people=tuple(people))


def _number(value):
    """None for anything that no form of ours would send."""
    return int(value) if value and value.isdecimal() and len(value) < 20 else None


def _typed_rows(data):
    """The guest rows as typed, unchecked, to draw them again."""
    total = _number(data.get('guests-TOTAL_FORMS')) or 1
    rows = []
    for i in range(min(total, MAX_ROWS)):
        row = {key: data.get(f'guests-{i}-{key}', '') for key in ('kind', 'guest_id', 'status', 'name', 'meal', 'diet')}
        # Transport is two radios: own transport posts the field too, empty.
        rows.append({**row, 'allergies': data.getlist(f'guests-{i}-allergies'), 'bus': data.get(f'guests-{i}-bus') == 'on'})
    rows[0].update(kind='contact', status=COMING)
    return rows


def edited(data, submission=None):
    """Without JavaScript, the buttons on the guests post the form.

    Returns the form drawn again with the change, or None for a real answer.
    """
    rows = _typed_rows(data)
    typed = {key: data.get(key, '') for key in ('attending', 'name', 'email', 'message', 'version')}
    add, remove, restore = data.get('add'), _number(data.get('remove')), _number(data.get('restore'))
    if add in ('guest', 'infant'):
        room = rules.room(submission.guests.all(), submission.extra_places) if submission else rules.room()
        others = [row['kind'] for row in rows[1:] if row['status'] == COMING]
        if len(others) < room.extra and others.count(add) < (room.infants if add == 'infant' else room.companions):
            rows.append(_row(add))
    elif remove == 0:
        _hand_over(rows, typed)
    elif remove is not None and remove < len(rows):
        if rows[remove]['guest_id']:
            rows[remove]['status'] = NOT_COMING
        else:
            rows.pop(remove)
    elif restore is not None and 0 < restore < len(rows):
        rows[restore]['status'] = COMING
    else:
        return None
    return ReplyForm(submission=submission, typed={**typed, 'rows': rows})


def _hand_over(rows, typed):
    """The contact is not coming after all: the next adult takes the first
    place, and the email stays. The old contact becomes a guest like others."""
    new = next((row for row in rows if row['kind'] == 'guest' and row['status'] == COMING), None)
    if not new or not rows[0]['guest_id']:
        return
    rows[0].update(kind='guest', status=NOT_COMING, name=typed['name'])
    typed['name'] = new['name']
    new['kind'] = 'contact'
    rows.sort(key=lambda row: row is not new)


class RecoverForm(forms.Form):
    email = EmailField(label='Mejl')
