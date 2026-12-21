"""The guide's texts, as plain data for the templates.

A page only sees these objects, so they can later be replaced by models with
the same attributes, without changing the templates.
"""
from dataclasses import dataclass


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


BUS = 'Från Halmstad resecentrum går bussen kl. 15.30 till Fjelldalens slott. Tillbaka från slottet åker vi kl. 02.00. Kryssa i bussen för varje person som vill åka med.'

# In programme order. A time earlier than the one before is after midnight.
PROGRAM = (
    Event('church', '12.30', 'Vigsel', 'Vapnö kyrka',
          'Kom gärna en stund före vigseln. Efteråt finns tid för lunch eller incheckning på hotellet.'),
    Event('bus', '15.30', 'Partybuss', 'Halmstad resecentrum',
          'Partybussen avgår mot Fjelldalens slott.'),
    Event('toast', '16.00', 'Mingel', 'Fjelldalens slott',
          'Vi samlas för mingel och en skål innan middagen.'),
    # Only the start of the dinner is confirmed.
    Event('dine', '17.00', 'Middag', courses=(
        Course('17.00', 'Till bords', is_example=False),
        Course('17.30', 'Förrätt'),
        Course('18.30', 'Huvudrätt'),
        Course('20.00', 'Efterrätt'),
    )),
    Event('party', '22.00', 'Fest', 'Vi ses på dansgolvet!',
          'Efter middagen fortsätter festen på slottet.'),
    Event('night', '02.00', 'Tack för ikväll', 'Hemresa från slottet',
          'Partybussen kör tillbaka till Halmstad. Tack för att du firade med oss!'),
)

TOPICS = (
    Topic('Resan dit och hem', (
        Question('Hur tar jag mig till vigseln?', 'Vigseln börjar kl. 12.30 i Vapnö kyrka, 305 91 Halmstad. Kyrkan ligger omkring tio minuter med bil från centrala Halmstad. Du ordnar själv resan till och från kyrkan.', 0),
        Question('Var ligger festlokalen?', 'Fjelldalens slott ligger på Fjelldalens Gård 602, 305 61 Harplinge. Från centrala Halmstad tar det ungefär 20 minuter med bil.', 2),
        Question('Varifrån går partybussen?', BUS, 1),
    )),
    Topic('Festen', (
        Question('Vad innebär klädkoden kavaj?', 'En kostym med skjorta och slips eller fluga passar bra, liksom en festfin klänning, kjol eller byxdress.', 3),
        Question('Är barn välkomna?', 'Vi vill gärna fira i vuxet sällskap. Spädbarn är självklart välkomna. Lägg gärna till dem som extra gäster när du svarar.', 4),
        Question('Vem kontaktar jag om tal?', 'Hör av dig till våra toastmasters Anton och Ronja om du vill hålla tal eller ordna ett spex.', 5),
    )),
    Topic('Ditt svar', (
        Question('Hur meddelar jag specialkost?', 'Ange allergier och kostönskemål för varje person i OSA. Du kan ändra dem senare i Mitt OSA.', 6),
        Question('Kan jag ändra mitt svar?', 'Öppna Mitt OSA via länken i ditt bekräftelsemejl för att ändra uppgifterna för ditt sällskap.', 7),
    )),
)

# Keys as in rsvp_rules.meals.MEALS.
MEALS = (('meat', 'Kött'), ('fish', 'Fisk'), ('veg', 'Vegetariskt'))

# Close friends of the couple: a little surprise, drawn at random as the
# placeholder names in the RSVP form.
EXAMPLE_NAMES = (
    'Albin Larsson', 'Anton Zetterlund', 'Victor Nordqvist', 'Oliver Håkansson',
    'Jonna Holmberg', 'Filippa Larsson', 'Alexandra Fröberg',
)

# Made up, for the design preview.
SAMPLE_ANSWER = {
    'attending': 'yes', 'name': 'Astrid Exempel', 'email': 'astrid@example.se', 'message': '',
    'guests': [
        {'kind': 'contact', 'name': '', 'meal': 'fish', 'diet': '', 'bus': True},
        {'kind': 'guest', 'name': 'Nils Provsson', 'meal': 'veg', 'diet': '', 'bus': False},
    ],
}
