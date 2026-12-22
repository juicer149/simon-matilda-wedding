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
    address: str = ''   # makes the lead a link to a map


@dataclass(frozen=True)
class Info:
    """The short explanation behind an "i", and where to read more."""
    title: str
    text: str
    url: str = ''
    url_label: str = ''


@dataclass(frozen=True)
class Question:
    question: str
    answer: str
    wash: int   # which of the painted washes lies behind the answer
    address: str = ''
    info: Info | None = None


@dataclass(frozen=True)
class Topic:
    title: str
    questions: tuple


CHURCH = 'Vapnö kyrka, 305 91 Halmstad'
CASTLE = 'Fjelldalens slott, Fjelldalens Gård 602, 305 61 Harplinge'
# Also the text behind the bus's "i" in the RSVP form.
BUS = ('Bussen går från Halmstad resecentrum 15.30 och tar er sedan tillbaka från lokalen klockan 02.00. '
       'Ange gärna i OSA om ni önskar åka partybussen.')

# In programme order. A time earlier than the one before is after midnight.
PROGRAM = (
    Event('church', '12.30', 'Vigsel', 'Vapnö kyrka',
          'Var gärna på plats senast 10 minuter innan. Efteråt finns en kort tid för lunch, '
          'incheckning på hotellet eller ett glas i solen.', address=CHURCH),
    Event('bus', '15.30', 'Partybuss', 'Halmstad resecentrum',
          'Partybussen avgår mot Fjelldalens slott.'),
    Event('toast', '16.00', 'Mingel', 'Fjelldalens slott',
          'Vi samlas för mingel och en skål innan middagen.', address=CASTLE),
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

# The couple's own answers.
TOPICS = (
    Topic('Vigseln och resan', (
        Question('När ska jag vara på plats?',
                 'Vigseln börjar 12.30, var gärna på plats senast 10 minuter innan. Därefter kommer det att finnas '
                 'en kort tid för lunch, incheckning på hotellet eller ett glas i solen.', 0),
        Question('Hur tar jag mig till vigseln?',
                 'Kyrkan ligger ca 10 minuter med bil från centrala Halmstad och vi hoppas att ni kan lösa smidig '
                 'transport till och från kyrkan.', 1, address=CHURCH),
        Question('Hur tar jag mig till festen?',
                 'Bröllopsfesten hålls i en lokal ca 20 minuter med bil från centrala Halmstad och de som vill får '
                 'gärna åka med partybussen både till och från lokalen.', 2, address=CASTLE),
        Question('När går partybussen?', BUS, 3),
        Question('Finns det lokalbuss?',
                 'Lokalbuss i Halmstad trafikeras av Hallandstrafiken. Ladda ner appen för att söka resor och köpa '
                 'biljetter. Ett litet tips: Hallandstrafiken tillämpar mängdrabatt vid biljettköp, så är ni ett '
                 'gäng, låt en person köpa biljetter till alla.', 4),
    )),
    Topic('Festen', (
        Question('Vad är klädkoden?', 'Kavaj.', 5, info=Info(
            'Kavaj',
            'En kostym med skjorta och slips eller fluga passar bra, liksom en festfin klänning, kjol eller byxdress.',
            'https://www.kladkoder.nu/kavaj/', 'Läs mer om kavaj')),
        Question('Är barn välkomna?',
                 'Barn är underbara, men den här dagen vill vi gärna fira i vuxet sällskap. Spädbarn är självklart '
                 'välkomna. Lägg i så fall gärna till spädbarn som en extra gäst i OSA.', 6),
        Question('Vem kontaktar jag om tal?',
                 'Vill du hålla tal eller annat spex, hör gärna av dig till våra eminenta toastmasters Anton och '
                 'Ronja.', 7),
    )),
    Topic('Ditt svar', (
        Question('Hur anger jag mat och allergier?',
                 'Menyval, allergier och kostpreferenser kan anges i OSA. Om något ändras efter att du svarat kan du '
                 'via länken du fått via mejl ändra ditt svar.', 8),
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
