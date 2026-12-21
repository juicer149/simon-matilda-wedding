"""The guide's texts, as plain data for the templates.

A page only sees these objects, so they can later be replaced by models with
the same attributes, without changing the templates.
"""
from dataclasses import dataclass

from django.utils.translation import gettext_lazy as _


@dataclass(frozen=True)
class Course:
    time: str
    name: str
    is_example: bool = True


@dataclass(frozen=True)
class Event:
    slug: str
    time: str
    title: str
    lead: str = ''
    text: str = ''
    courses: tuple = ()


@dataclass(frozen=True)
class Question:
    question: str
    answer: str
    wash: int   # which of the painted washes lies behind the answer


@dataclass(frozen=True)
class Topic:
    title: str
    questions: tuple


BUS = _('Från Halmstad resecentrum går bussen kl. 15.30 till Fjelldalens slott. Tillbaka från slottet åker vi kl. 02.00. Kryssa i bussen för varje person som vill åka med.')

# In programme order. A time earlier than the one before is after midnight.
PROGRAM = (
    Event('church', '12.30', _('Vigsel'), _('Vapnö kyrka'),
          _('Kom gärna en stund före vigseln. Efteråt finns tid för lunch eller incheckning på hotellet.')),
    Event('bus', '15.30', _('Partybuss'), _('Halmstad resecentrum'),
          _('Partybussen avgår mot Fjelldalens slott.')),
    Event('toast', '16.00', _('Mingel'), _('Fjelldalens slott'),
          _('Vi samlas för mingel och en skål innan middagen.')),
    # Only the start of the dinner is confirmed.
    Event('dine', '17.00', _('Middag'), courses=(
        Course('17.00', _('Till bords'), is_example=False),
        Course('17.30', _('Förrätt')),
        Course('18.30', _('Huvudrätt')),
        Course('20.00', _('Efterrätt')),
    )),
    Event('party', '22.00', _('Fest'), _('Vi ses på dansgolvet!'),
          _('Efter middagen fortsätter festen på slottet.')),
    Event('night', '02.00', _('Tack för ikväll'), _('Hemresa från slottet'),
          _('Partybussen kör tillbaka till Halmstad. Tack för att du firade med oss!')),
)

TOPICS = (
    Topic(_('Resan dit och hem'), (
        Question(_('Hur tar jag mig till vigseln?'), _('Vigseln börjar kl. 12.30 i Vapnö kyrka, 305 91 Halmstad. Kyrkan ligger omkring tio minuter med bil från centrala Halmstad. Du ordnar själv resan till och från kyrkan.'), 0),
        Question(_('Var ligger festlokalen?'), _('Fjelldalens slott ligger på Fjelldalens Gård 602, 305 61 Harplinge. Från centrala Halmstad tar det ungefär 20 minuter med bil.'), 2),
        Question(_('Varifrån går partybussen?'), BUS, 1),
    )),
    Topic(_('Festen'), (
        Question(_('Vad innebär klädkoden kavaj?'), _('En kostym med skjorta och slips eller fluga passar bra, liksom en festfin klänning, kjol eller byxdress.'), 3),
        Question(_('Är barn välkomna?'), _('Vi vill gärna fira i vuxet sällskap. Spädbarn är självklart välkomna. Lägg gärna till dem som extra gäster när du svarar.'), 4),
        Question(_('Vem kontaktar jag om tal?'), _('Hör av dig till våra toastmasters Anton och Ronja om du vill hålla tal eller ordna ett spex.'), 5),
    )),
    Topic(_('Ditt svar'), (
        Question(_('Hur meddelar jag specialkost?'), _('Ange allergier och kostönskemål för varje person i OSA. Du kan ändra dem senare i Mitt OSA.'), 6),
        Question(_('Kan jag ändra mitt svar?'), _('Öppna Mitt OSA via länken i ditt bekräftelsemejl för att ändra uppgifterna för ditt sällskap.'), 7),
    )),
)

# Keys as in rsvp_rules.meals.MEALS.
MEALS = (('meat', _('Kött')), ('fish', _('Fisk')), ('veg', _('Vegetariskt')))

# Made-up people, shown in empty fields and in the preview's sample answer.
EXAMPLE_NAMES = ('Astrid Exempel', 'Nils Provsson', 'Maja Testberg', 'Olle Mallgren')
SAMPLE_ANSWER = {
    'attending': 'yes', 'name': 'Astrid Exempel', 'email': 'astrid@example.se', 'message': '',
    'guests': [
        {'kind': 'contact', 'name': '', 'meal': 'fish', 'diet': '', 'bus': True},
        {'kind': 'guest', 'name': 'Nils Provsson', 'meal': 'veg', 'diet': '', 'bus': False},
    ],
}
