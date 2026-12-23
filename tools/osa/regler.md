# Gemensamma regler när OSA-prototypen byggs in

Granskat 2026-12-23. **Testat** betyder prövat i webbläsare (375 px, även utan JavaScript) eller i en kopia av koden. **[ANNAN CHATT]** betyder Python eller värdarnas sidor: stäm av där, ändra inte själv.

## 1. Kvar att rätta

Rättat efter granskningen: fokus på Behåll i bekräftelserutan, felens koppling till fälten, vänsterkanten på smala telefoner och länken som stoppade bygget.

1. **`font-weight:600` gör inget i Cormorant** (testat: 400–700 ger samma pixlar). Fontfilen har bara en vikt, och `fonts.css` säger att den täcker alla. Det enda som blir fetare av blocket sist i `rsvp.css` är Skicka-knappen, där webbläsaren konstgör fetstil av Cinzel. Texten är alltså mörkare, inte fetare. Lägg in en riktig Cormorant 600 eller stryk blocket.
2. **Pennans spetsar får inte hashade adresser** (testat). `tips/flat.js` och `tips/pointed.js` importerar `'../random.js'` och `'../hand.js'`, men `config/storage.py` känner bara igen `'./…'`. Filerna laddas då två gånger, och efter en ny version kan gammal och ny kod blandas. Enklast är att lägga spetsarna direkt i `static/js/pen/`; annars utöka mönstret **[ANNAN CHATT]**.

## 2. Mallbitar

Följ det som finns: `{% include … with … %}` för enkla delar, `{% extends %}` med block för sådant som har ett innehåll (`disclosure.html`, `dialog.html`), och en kommentar överst om vad som skickas in.

| Ny bit i `templates/partials/` | Ersätter | Skickas in |
| --- | --- | --- |
| `choice.html` | samma label, input, bild och namn i matval, allergier och buss | `type`, `name`, `value`, `checked`, `picture`, `text`, `kind` |
| `optional_row.html` (extends) | raden med knopp i `diet_picker.html` och Meddelande i `form.html` | block för id, etikett och panel |
| `add_row.html` | Lägg till gäst och spädbarn, med samma plus-svg två gånger | `value`, `text` |
| `field_error.html` | `<p class="field-error" …>`, skriven för hand i `form.html`, `field.html`, `meal_picker.html` och `diet_picker.html` | `id`, `text`, `shown` |
| `caption.html` | rubrik med länk till höger (Matval/Visa meny, Transport/Om bussen). `.transport` lånar i dag klassen `.meal-caption` | `title`, `dialog`, `link` |
| `guest_summary.html` | bilderna i gästens rad, som penn-skriptet i dag bygger till hälften | `form`, `meals` |

- **Använd `field.html` även för "Vilken allergi?" och Meddelande.** Den behöver då kunna dölja etiketten. Kommentaren där nämner `placeholder`, men mallen använder den inte.
- **`dialog.html`** kräver fyra block där tre bara är id:t igen, i alla dialoger. Låt den ta `id` och bilda `{{ id }}-title` själv. Då ändras även `hosts/reply_dialog.html` **[ANNAN CHATT]**.
- **Robotkontrollen** (feltext, Turnstile, knapp) står tre gånger: `form.html`, `recover.html` och `protection/code.html`. Bara knappens namn skiljer. Gör den till en bit.
- **"Svaret har ändrats"** finns också i `hosts/edit.html` **[ANNAN CHATT]**. Dela den bara om de vill; `rsvp/people.html` delas redan.
- Lämna `guest_panel.html`, `meal_picker.html` och `diet_picker.html` som egna filer. De blir kortare av bitarna ovan.

## 3. Stilregler

Råfärger står i `palette.css`, roller och mått i `tokens.css`, och varje del har en liten css-fil. Prototypen avviker på flera ställen.

**Färg**
- Rubriker `--ink-heading`, text `--ink`, bitext `--ink-soft`, det gästen valt eller skrivit `--quill`, fel `--error`. Paletten är delad: den mörkare texten syns på hela sajten och hos värdarna.
- Flytta pennans färger från `answers.js` till `palette.css`, till exempel `--ring-meat`, `--ring-gluten`, och läs dem som `duration()` läser tider. `INK` är redan `--ink-deep` och `NIGHT` är `--party`.
- Gör tokens av lösa färger i `rsvp.css` och `field.css`: `#263f49`, `#795c47`, `#a28355`, `#2e485b`, `#435767`.

**Typografi**
- Cinzel för rubriker och knappar (`--font-section`, `--font-category`), Cormorant för allt annat, kursivt för bitext och länkar. Aldrig fetstil på Cinzel.
- Inför en token för 17 px kursiv bitext. Samma stil skrivs för hand på flera ställen.
- Vikt och storlek hör hemma i varje dels egen regel. Samlingsblocket sist i `rsvp.css` vinner över nästan allt.

**Rader och skiljelinjer**
- En gäst, Lägg till, allergiraden och Meddelande är samma sorts rad: text, 28 px ikon till höger, minst 59 px (vikrader 52). Gör en klass `.row` med `--row-inset:10px`, och ändra bara den variabeln på smala skärmar.
- Skiljelinjen är alltid `1px solid var(--hairline)`. Raden ovanför äger linjen, så att två aldrig möts. Utan JavaScript syns i dag två linjer efter varandra före Meddelande (testat), eftersom undantaget bara gäller `data-answer="yes"`.
- Avstånd kommer från `--gap-section`, `--gap-field`, `--gap-heading`, `--gap-category` och `--gap-control`. Lägg till ett namn för avståndet mellan bild och text i ett val; i dag är det 7, 10 och 12 px.

**Tryckytor och fokus**
- Minst 44 px, och hela bilden med namnet går att trycka på. Allt i formuläret klarar det (testat), utom själva textfältet på 42 px.
- Fokusramen på val är `2px solid currentColor` på fyra ställen, medan resten av sajten har `--focus-ring`. Välj en och skriv den en gång.

**Rörelse**
- Plats först, sedan målas innehållet fram. Inget hoppar.
- Tider och kurvor kommer från `tokens.css`. I `rsvp.js` ligger `EASE` (samma som `--ease-glide`), 150 ms mellan grupper, 280 ms ut, 360 ms för svaret och `--dur-move` × 2,2 för glidningen. Ge dem namn, till exempel `--stagger` och `--dur-leave`.
- `pen.js` har sin egen koll av reducerad rörelse. Använd `reduced` från `motion.js`. Med reducerad rörelse ska allt finnas direkt.

## 4. Designregler

1. **Kortet är akvarell, gästens svar är bläck.** Målat: blommor, fält, djur, allergier, buss, Skicka. Fjäderpenna: ringar och kryss.
2. **Ringen går runt bilden**, aldrig över namnet. Bara Ja/Nej, som saknar bild, ringas runt orden. Bilderna har full färg hela tiden och växer inte; ringen är det enda som visar valet.
3. **Varje val har sin egen ringfärg.** Ringen är ojämn men likadan varje gång den ritas om (fast frö).
4. **I formuläret ringas allergier, i gästens rad kryssas de.** Ett kryss i formuläret lästes som att allergin togs bort. Fjädern (Annat) kryssas aldrig.
5. **Inget fel visas före ett försök att skicka.** Inte heller i rad eller knopp. Mejlen kontrolleras igen när fältet lämnas, men bara efter ett försök.
6. **Alla fel visas samtidigt, hos alla gäster.** Första gästen med fel öppnas och fokus går till raden, inte till ett fält, så att tangentbordet inte täcker felen. Vid Nej går fokus till fältet. Färg är aldrig enda tecknet.
7. **Enter skickar aldrig.** Från namnet går det vidare till mejlen. Undantag: utan JavaScript skickar Enter, och den dolda knappen överst måste vara kvar, annars trycks Lägg till eller Ta bort. Kommentaren vid den i `form.html` behöver säga det.
8. **Allt fungerar utan JavaScript.** Servern avgör alltid. Valen måste alltså synas även utan pennan.
9. **Frågan gäller bara allergier.** Inga tips om vegan eller andra dieter.
10. **En ny gäst med namn tas inte bort utan fråga.** En sparad gäst tas aldrig bort, bara "Kommer inte".

## 5. Så kopplas pennan in

Behåll `static/js/pen/` som motor. Prototypens lager är `answers.js`, `rsvp-pen.css` och `#prova` i `rsvp.js`.

**Från skript till mall och CSS**
- Allergibilderna: `answers.js` skapar dem med skript. Rita dem i mallen som matbilderna.
- Lägg dem bredvid maten, `prototype/assets/generated/allergies/<nyckel>.png`, och flytta provbussen från `static/img/` till `static/images/`, så att `static/img/` kan tas bort. De är 21–69 KB var för 52 px; maträtterna är 11–15 KB. Komprimera dem lika.
- Skriv adressen som `{% static 'assets/generated/allergies/'|add:key|add:'.png' %}`. Skriptets adresser, och dagens mönster för maträtterna, får inget hashat filnamn. En gammal bild kan då ligga kvar efter en ny version.
- Allergierna i gästens rad: rita alla dolda i mallen, som `summary-meal`. Skriptet visar rätt bilder och ritar krysset.
- `rsvp-pen.css`: flytta in reglerna i `rsvp.css` och `meals.css`, utan `html.prova`. I dag läggs filen till av skriptet, en gång till varje gång formuläret ritas om.
- Exempeltexterna ("För- och efternamn", "namn@example.se") och `enterkeyhint` sätts av skript. De hör till fälten i `rsvp/forms.py` **[ANNAN CHATT]**.

**Kvar i skriptet**
- Ringen ritas i en canvas i samma label. Importera modulen direkt i `rsvp.js`, låt `ink(label)` returnera ett löfte och ta bort `form.inked`, `#prova` och `MutationObserver`. Anropa den från `dress()` för nya gäster.
- Låt `play()` ta emot storleken i stället för att `answers.js` skriver över `clientWidth`.

**Reserv utan skript**
- Använd en färdig ring som CSS-mask med ringens färg, som `--blot` används i dag. `tools/pen/svg.js` kan göra sådana. Den visas vid `:checked` och döljs först när canvasen är ritad. Då syns valet även om modulen inte laddas.

**Kan sedan tas bort**
- Färgklickarna på svar, mat och buss, `sequins.js`, `--party-ink` och den bleka vilan i `meals.css`.
- `paint-dab.js` används också av menydialogen (även i Programmet). Bestäm först om den ska få full färg och ring.

## 6. Risker och skulder

- **Webbläsartesterna kör grundformuläret, inte pennan.** De är uppdaterade för nya texter och fel, men ringar, kryss och bilder är oprövade. Lägg till: valet syns utan JavaScript, ringen finns efter omladdning, och nya gäster får den. Jag har inte kört testsviten.
- **Feltexterna finns på tre ställen** (mall, `rsvp.js`, `forms.py`). Låt skriptet läsa dem från mallen.
- **En rad kan bli grön trots fel från servern.** `summarise()` räknar bara skriptets egna kontroller, så ett namn utan bokstäver ger "Klart" och grön knopp. Räkna med `data-invalid` tills fältet ändras. (Läst i koden, inte testat.)
- **Ordet specialkost lever kvar** i `rsvp/forms.py`, `hosts/`, exporten och Bra att veta ("kostpreferenser" i `website/content.py`). `context/osa.md` säger att vegan skrivs i fritexten, vilket går emot regel 9. **[ANNAN CHATT]**, efter besked från Simon och Matilda.
- **Bussen är inte vald.** Provbilden syns bara med `#prova`; kandidaterna står i [start-har.md](start-har.md). Den gamla delas av Programmet, bussdialogen, OSA och värdarnas tabell via `{% painting "bus" %}`. Bestäm om en ny ska gälla överallt; taggen ligger i Python **[ANNAN CHATT]**.
- **`rsvp.js` är drygt 500 rader.** Dela när pennan byggs in, till exempel i kontroll av fält, gästlista och rörelse.
- **Pennans verktyg** (reglage, ritläge) har flyttats till `tools/pen/` och använder motorn i `static/js/pen/`. Den kopian gäller. `pen-verktyg/` är arkiv med egna, äldre kopior av samma filer. Jag har inte granskat verktyget.
- **Prova på riktig iPhone och Android:** ringarnas flyt, glidningen vid Lägg till gäst, och tangentbordet.

## 7. Ordning

1. Punkterna i avsnitt 1.
2. Mallbitarna och `.row`, utan att något ser annorlunda ut.
3. Allergibilder i mallen, färger och tider till tokens.
4. Pennan in på riktigt med SVG-reserv och tester. Ta sedan bort `#prova`.
5. Bussen och menydialogen när de är beslutade.
