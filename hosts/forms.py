"""A reply as a host edits it: every person on one page, without scripts.

Fields are checked here one at a time, how the household fits together in
rsvp.services, as for a guest. A new row without a name is left out.
"""
from django import forms
from django.conf import settings

from rsvp.datatypes import Allergy, Kind, Meal, Party, Person, Status
from rsvp.forms import MAX_ROWS, EmailField, MessageField
from rsvp.rules import MAX_PEOPLE
from rsvp_rules.text import clean_line, is_name

LIMITS = settings.RSVP_LIMITS


class PersonForm(forms.Form):
    guest_id = forms.IntegerField(required=False, widget=forms.HiddenInput)
    name = forms.CharField(label='Namn', required=False, max_length=LIMITS.name_max_length)
    kind = forms.ChoiceField(label='Vuxen eller spädbarn', choices=Kind, initial=Kind.ADULT)
    status = forms.ChoiceField(label='Svar', choices=Status, initial=Status.COMING)
    meal = forms.ChoiceField(label='Mat', choices=Meal, required=False)
    allergies = forms.MultipleChoiceField(
        label='Allergier', choices=Allergy.choices, required=False, widget=forms.CheckboxSelectMultiple,
    )
    diet = forms.CharField(label='Annan allergi eller specialkost', required=False, max_length=LIMITS.diet_max_length)
    bus = forms.BooleanField(label='Åker med partybussen', required=False)

    @property
    def is_new(self):
        return not self['guest_id'].value()

    @property
    def is_infant(self):
        return self['kind'].value() == Kind.INFANT

    def clean(self):
        data = super().clean()
        data['name'] = clean_line(data.get('name', ''), LIMITS.name_max_length)
        # Never skip a new row with somebody's allergies in it: ask for the name.
        data['blank'] = not any(data.get(key) for key in ('guest_id', 'name', 'allergies', 'diet'))
        if data['blank']:
            return data
        if not is_name(data['name']):
            self.add_error('name', 'Skriv ett namn med bokstäver.')
        if data.get('kind') == Kind.INFANT:
            data.update(meal='', bus=False)
        elif data.get('status') == Status.COMING and not data.get('meal'):
            self.add_error('meal', 'Välj mat.')
        return data


People = forms.formset_factory(PersonForm, extra=0, max_num=MAX_ROWS, absolute_max=MAX_ROWS)


class ReplyForm(forms.Form):
    email = EmailField(label='Mejl')
    message = MessageField(
        label='Meddelande', required=False, max_length=LIMITS.message_max_length, widget=forms.Textarea(attrs={'rows': 3}),
    )


class PlacesForm(forms.Form):
    places = forms.IntegerField(min_value=0, max_value=MAX_PEOPLE)


class HostReply:
    """The reply's own fields, its people and which of them is the contact."""

    def __init__(self, data=None, initial=None, version=''):
        """Bound to posted data, or drawn from initial (saved or typed)."""
        if data is None:
            self.reply = ReplyForm(initial=initial)
            self.people = People(initial=initial['people'], prefix='people')
            self.contact, self.version = initial['contact'], version
        else:
            self.reply = ReplyForm(data)
            self.people = People(data, prefix='people')
            self.contact, self.version = data.get('contact', ''), data.get('version', '')
        self.error = ''

    def is_valid(self):
        valid = self.reply.is_valid()
        valid = self.people.is_valid() and valid
        if valid:
            chosen = [form for number, form in enumerate(self.people) if str(number) == self.contact]
            if not chosen or chosen[0].cleaned_data.get('blank', True):
                self.error, valid = 'Välj vem som är kontaktperson.', False
        return valid

    def party(self):
        facts = ('guest_id', 'name', 'kind', 'status', 'meal', 'allergies', 'diet', 'bus')
        people = tuple(
            Person(**{fact: form.cleaned_data[fact] for fact in facts}, is_contact=str(number) == self.contact)
            for number, form in enumerate(self.people) if form.cleaned_data and not form.cleaned_data['blank']
        )
        return Party(email=self.reply.cleaned_data['email'], message=self.reply.cleaned_data['message'], people=people)


def saved(submission):
    """The form for the reply as it is stored, the contact first."""
    guests = sorted(submission.guests.prefetch_related('allergy_rows'), key=lambda guest: not guest.is_contact)
    fields = ('name', 'kind', 'status', 'meal', 'diet', 'bus')
    initial = {
        'email': submission.email, 'message': submission.message, 'contact': '0',
        'people': [{
            'guest_id': guest.pk, 'allergies': list(guest.allergies), **{field: getattr(guest, field) for field in fields},
        } for guest in guests],
    }
    return HostReply(initial=initial, version=submission.version)


def with_another(data):
    """The form as typed with one more, empty person. Nothing is checked or saved."""
    total = data.get('people-TOTAL_FORMS', '')
    total = min(int(total) if total.isdecimal() and len(total) < 4 else 0, MAX_ROWS - 1)
    people = []
    for number in range(total):
        row = {key: data.get(f'people-{number}-{key}', '') for key in ('guest_id', 'name', 'kind', 'status', 'meal', 'diet')}
        people.append({**row, 'allergies': data.getlist(f'people-{number}-allergies'), 'bus': f'people-{number}-bus' in data})
    initial = {key: data.get(key, '') for key in ('email', 'message', 'contact')}
    return HostReply(initial={**initial, 'people': [*people, {}]}, version=data.get('version', ''))
