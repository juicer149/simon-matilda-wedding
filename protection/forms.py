from django import forms

ERRORS = {'required': 'Skriv koden från din inbjudan.', 'invalid': 'Koden är sex siffror.'}


class CodeForm(forms.Form):
    code = forms.RegexField(
        r'^\s*(?:[0-9]\s*){6}$', label='Kod', max_length=20, error_messages={**ERRORS, 'max_length': ERRORS['invalid']},
        widget=forms.TextInput(attrs={'inputmode': 'numeric', 'autocomplete': 'off'}),
    )
