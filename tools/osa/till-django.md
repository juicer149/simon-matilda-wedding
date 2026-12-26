# Till Django-leaden

Underlag från designen: vad som måste ändras utanför designens filer, hur
mallarna hänger ihop med stilmallar och skript, och vad som lönar sig att göra
till gemensamma delar. Stilreglerna står i [regler.md](regler.md).

Utseendet från `#prova` (akvarellpapper på alla gästsidor, fjäderpennan i OSA)
är nu den vanliga sidan. Ingen modell, regel eller något fältnamn är ändrat.

## 1. Python som ändrats i `design/flowers`

Ägaren bad om det här (2026-12-25), så titta gärna på det.

- **Bussvalet** (`rsvp/forms.py`, `_typed_rows`). Två radioknappar skickar
  `guests-N-bus`, tomt för egen transport, och fältet räknades som valt så fort
  det fanns med. Partybussen slogs då på när servern ritade om formuläret, och
  sparades. **Svar som redan sparats kan ha partybussen påslagen fel.** Ingen
  databas är kontrollerad.
- **Testerna.** `conftest.py` sätter `SITE_URL` och sista svarsdag till sina
  standardvärden, och testerna väntar sig "Spara". Gränserna och `WEDDING_DATE` läses
  fortfarande ur `.env` när testerna startar: med
  `RSVP_MAX_EXTRA_GUESTS=4` faller några.
- **Migreringarna** är ihopslagna till en första per app, eftersom inget är i
  drift. En äldre lokal databas går inte att använda: ta bort eller döp om
  `db.sqlite3`, och kör `make migrate` och `make seed`.

## 2. Vad skripten och stilmallarna räknar med i mallarna

Byter en mall något av det här slutar något att fungera, ofta utan felmeddelande.

| I mallen | Används till |
| --- | --- |
| `data-page="…"` på sidans `<section>` | Vilket skript som startar, vilken målning sidan får och knappens form. En sida utan `data-page` (värdarnas) får inget papper |
| `.field` med `label` och fältet, och `p.field-error` **direkt efter** `.field` | `rsvp.js` hittar felet som nästa syskon |
| `data-wash` 2, 3, 4, 7 eller 10 på `.field` | Vilken målad skrivyta fältet får (`field.css`). Ett annat tal ger en heltäckande platta |
| `.guest-toggle`: först namnet, sedan `.guest-summary` med `.summary-missing`, `.summary-done`, `.summary-diet` | `pen/answers.js` flyttar in dem i egna rader |
| `data-kind`, `data-status`, `data-invalid` på `.guest-card` | Vad kortet visar |
| `data-answer` på `.rsvp-form` (`waiting`, `yes`, `no`) | Vilka delar som syns |
| `data-dialog="<id>"` på en knapp | Öppnar dialogen med det id:t |
| `data-dish` på matvalen | Ringens färg och menydialogen |
| `<template data-guest-kind>` | Nya gäster utan omladdning |

`rsvp.js` flyttar mejlfältet ur kontaktpersonens kort till `.reply-address`,
ovanför gästerna. Servern ritar det fortfarande i kortet, och utan JavaScript
stannar det där.

## 3. Mallbitar att göra gemensamma

I ordning efter nytta. Inget av det är gjort.

1. **Sidorna med en fråga** (`receipt`, `new_address`, `recover`, `closed`,
   `protection/code`, `hosts/login`) har samma stomme: `section.note`,
   `h1.heading`, text, ett formulär och en `.action`. En basmall
   `partials/note.html` med blocken `page`, `heading` och `body`.
2. **Den målade knappen.** Vilken målning en knapp får väljs i dag av sidans
   `data-page` (`page.css`). Med en mallbit och ett attribut blir den fri att
   använda var som helst:
   `{% include "partials/action.html" with brush="continue" label="Fortsätt" %}`
   och `.action[data-brush="continue"]` i CSS. Målningarna är
   `send`, `save`, `continue`, `link`, `yes`, `mine`, `login`.
3. **Fältet.** `diet_picker.html` och meddelandet i `form.html` skriver `.field`
   för hand. Får `field.html` ta dold etikett och egna attribut kan båda
   använda den.
4. **Matmålningen** (`<img class="meal-painting">`) står i både `meal_picker.html`
   och `menu_dialog.html`.
5. **Allergibilderna** skapas av skript (`pen/answers.js`), maträtterna ritas av
   mallen. Ritas de i `diet_picker.html` på samma sätt syns de även utan
   JavaScript och får hashade filnamn. Bilderna ligger i `static/img/allergy/`;
   flytta dem gärna bredvid matbilderna.
6. **Dialogen** är delvis gjord: `dialog.html` är bara ramen,
   `paper_dialog.html` (läsruta med rubrik och kryss) och
   `question_dialog.html` (två svar) bygger på den. Kvar: tre block för ett och
   samma id; med ett `id` räcker ett. Värdarnas `reply_dialog.html` använder
   fortfarande bara ramen.

## 4. Stilmallar och skript som kan återanvändas

| Fil | Vad den ger | Kräver |
| --- | --- | --- |
| `css/paper.css` | Pappret, målningen i topp och fot, sidans färg `--tint` | `data-page`, två bilder per sida i `images/paper/` |
| `css/field.css` | Målade fält: vila, blått, grönt, rött | `.field` med `data-wash` |
| `js/accepted.js` | Grönt fält när texten går att godkänna | Fält i `.field`. Kod och lösenord blir aldrig gröna |
| `css/page.css` | `.action` och `.note` | Se punkt 3.1 och 3.2 |
| `css/dialog.css`, `js/dialog.js` | Rutorna (`data-box="read"` eller `"question"`; `.sheet` är värdarnas sidram) | `partials/paper_dialog.html`, `question_dialog.html` |
| `js/repaint.js` | Målningen i topp och fot tonar över när sidan byter innehåll | `.page`; anropas före och efter bytet |
| `css/tokens.css` | Färgroller, typsnitt, mått för rubrik, text och handling (`--above-title` med syskon), tider | |
| `js/pen/`, `css/rsvp-ink.css` | Bläckringar och gästradens bilder | Bara OSA |

`js/brush/` och `tools/brush/` är verktyget som målar bilderna. Sidan använder
dem inte. Bildernas inställningar finns i `tools/brush/families/`.

## 5. Drift

- `config/storage.py` hashar importer som börjar med `./` och `../`, också
  `import()`. Adresser som skripten bygger själva med `new URL(…)` (allergibilderna
  i `pen/answers.js`, blommans två bilder i `flower.js`) får inget hashat namn, så
  en gammal bild kan ligga kvar i gästens webbläsare efter en ny version.
- `css/main.css` hämtar tjugotalet filer med `@import`. Att slå ihop dem eller
  länka dem i mallen ger en snabbare första visning.
- `surface.avif` (pappret) kräver Safari 16.4. Utan den syns målningen utan
  korn.
- `python manage.py collectstatic` med hashade namn går igenom.

## 6. Kvar att göra, inte påbörjat

- **Inbjudningskortet** har bara fått den nya knappen. Mejlen och värdarnas
  sidor utom inloggningen har sitt gamla utseende. Det finns ingen mall för 404.
- **Bussbilden** är inte vald. Den gamla används på alla ställen. En ny över hela
  sajten kräver ändring i taggen `painting`.
- Exempeltexterna ("För- och efternamn", "namn@example.se") och `enterkeyhint`
  sätts av skript. De hör till fälten i `rsvp/forms.py`.

## 7. Tacksidan och serverfel

- Kvitto med gästens val på `/osa/tack/` (skissat, inte valt): vyn `receipt`
  behöver skicka med raderna (`_lines`), och bara när webbläsaren har svaret
  (`access.answer`), aldrig för en adress som redan hade svarat. Allergier i
  egna ord ska stå som text.
- **Sändfel, inbyggt 2026-12-25** (`deliver` i `rsvp.js`): vid serverfel eller
  inget nät står gästen kvar med det ifyllda, under rubriken ”Svaret skickades
  inte”, och knappen heter ”Försök igen”. Bryts nätet efter att servern sparat
  stämmer inte rubriken: ett nytt försök ger då mejlet om att adressen redan har
  svarat, eller ”Svaret har ändrats” i Mitt OSA. Utan JavaScript visar
  webbläsaren sin egen sida, och det finns ingen egen 500-sida.

## 8. Sett på vägen

- "Specialkost" och "kostpreferenser" finns kvar i `rsvp/forms.py`, `hosts/`,
  exporten och `website/content.py`. Bara allergier gäller.
- "Svaret har ändrats" står både i `rsvp/form.html` och `hosts/edit.html`.
- Feltexterna finns på tre ställen (mall, `rsvp.js`, `forms.py`).
- `python manage.py test` ger falska fel i samtidighetstesterna. Kör `pytest`.
