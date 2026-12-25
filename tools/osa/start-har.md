# OSA-formuläret: börja här (2026-12-24)

Nästa steg är design och illustrationer, främst OSA-sidan.
Svara på svenska. Visa skisser och låt ägaren välja innan du bygger.

## Var

- Gren `design/flowers`.
- Designarbetet rör bara `static/css`, `static/js`, `templates/rsvp`, `templates/partials`, `tools/` och `website/tests/browser.test.cjs`. Python, värdarnas sidor och spec sköts i en annan chatt. Ändra inte modeller, regler eller fältnamn utan att fråga.
- Fråga före commit, push och PR. Repot är publikt: inga hemligheter eller kontaktuppgifter.
- Sidan: `/osa/` med gästkod. Prototypen med pennan: `/osa/#prova`.
- Till den som gör Python och integrationen: [till-django.md](till-django.md).
- Regler och plan för att bygga in prototypen: [regler.md](regler.md).
- Pennverktyget: [tools/pen/](../pen/README.md). Penselverktyget: [tools/brush/](../brush/README.md).

## Läge

- Grundformuläret: alla fält direkt, målade uppifrån; alla fel samtidigt; Enter skickar aldrig; frågan "Är du säker?" för en ny gäst med namn; rader med plus för gäst och spädbarn.
- Prototypen (`#prova`): bläckringar, allergimålningar (`static/img/allergy/`), överkryssade i gästraden och en provbuss i gästraden.

## Smak

- Kortet är akvarell, gästens svar är bläck med bred fjäderpenna. Inget som ser ut som knappar, ingen brun allergifärg.
- Behåll matvalens röda, blå och gröna akvarellfläckar, Hems egna rankor, tryckytor på minst 44 px och att allt fungerar utan JavaScript.
- Bara allergier, inga kostmönster. Ingen egen bil; soptunna avrådd.
- Ägaren granskar på telefonen.
- Ägaren gillar att bilder görs lokalt på den egna datorn.

## Valt och inbyggt 2026-12-24

Akvarell målas med penselverktyget ([tools/brush/](../brush/README.md)). Sidan visar färdiga bilder; inställningarna finns i [tools/brush/families/](../brush/families/README.md). Allt nedan utom menyn syns bara med `#prova`.

- **Menyn (alla sidor):** strecket under vald sida skrivs med gåspennan i guld, nytt för varje sida (`static/js/menu-ink.js`).
- **Lägg till gäst och spädbarn:** två olika plus, lyfta ur en akvarellpöl.
- **Visa meny och Om bussen:** bara ett i ur samma familj, utan ord (I4, se sist).
- **Skicka svar:** en blågrön pöl med mörk text.
- **Avdelare:** tunna målade guldlinjer, ljusa.
- **Gåspennan** skiftar inte längre färg medan den skriver.

**Nästa gemensamma målningsomgång** väntar på den förbättrade penseln. Uppskjutet tills dess, inget får falla bort:

- nya enradiga skrivytor (felmarkeringen måste få en egen lösning, dagens röda understrykning syns inte på en målad yta)
- nya flerradiga skrivytor
- målad bakgrund i allergifältet
- allergikryssens utseende
- blomman och knoppen kan komma att målas med penseln; dagens duger tills vidare (knoppen har fått samlat pigment)
- målade bakgrunder och ramar i dialogerna (tas med sidans topp; färgen runt om i variant 3 tilltalade, men såg utspilld ut)
- eventuella akvarellbakgrunder bakom rubriker
- nya bakgrunder för svaren i Bra att veta
- motsvarande målade ytor i Programmet
- inbyggnaden i Django ([regler.md](regler.md), [till-django.md](till-django.md))

**Beslutat i OSA-prototypen:** en blomstorlek överallt (knopp 90 px, utslagen 75 px), rubriken ”Allergier” utan instruktion tills vidare, vänsterställda fältrubriker utan målad bakgrund. **Inte låst:** rubrikernas storlek och färg, se [farghierarki.md](farghierarki.md).

**Animationerna** är granskade, inget åtgärdat: [animationsgranskning.md](animationsgranskning.md).

**Texterna** har förslag i [textgranskning.md](textgranskning.md), inte beslutade. Allergirubriken är beslutad: ”Allergier”, utan sammanfattning under (de överkryssade målningarna i gästraden visar valet).

**Senare, inte påbörjat:** fler blommor målade med penseln, med verktygets första blomma som förebild (dagens blomma ligger kvar), och punkt 3 och 4 i granskningen nedan.

## Beslut 2026-12-23

- **Pennan (`#prova`) är den variant som gäller.** Utgå från den, inte från grundformuläret.
- **Bara allergier.** Vegan, LCHF och andra kostmönster frågar vi inte om. Vegetariskt räcker.
- **Bussen i OSA:** ägaren är inte nöjd med bilden. Pröva två val utan illustration, med egen transport förvalt. Skissa och låt ägaren välja. Bilden kan användas i Programmet.

Byggt: två val i ord, ringade som Ja/Nej. Egen transport är dämpad tills gästen har tryckt på ett val. Det som krävs från Django står i [till-django.md](till-django.md).

## UX-granskning av `76444ec` (Sonnet 5.6), viktigast först

1. **Rättat: ringarna försvann i Mitt OSA** hos gäster som var hopfällda när sidan öppnades. Ringarnas mått och läge är nu fasta i stället för mätta, och ett webbläsartest vaktar det. Kvar är en CSS-ring som reserv, så att valet syns även om pennan inte laddas ([regler.md](regler.md), avsnitt 5).
2. **Bussen ser inte valbar ut** innan den är vald. Två val löser det.
3. **Vilande (kryssen ses över i nästa målningsomgång). Allergierna i gästraden:** den överkryssade nöten kan läsas som "borttagen", och det som skrivs under Annat blir bara en fjäder. Förslag: skriv "Nötter, kiwi" under namnet.
4. **"Ändra till kommer"** är knagglig svenska. Förslag: "Kommer ändå".

Behåll: alla fel samtidigt med ord i raden, inget rött före första försöket, plusraderna och frågan innan en namngiven gäst tas bort.

## Bussbilderna (för Programmet, inte vald, lägg inte mer tid på nya)

Tre kandidater finns kvar:

| Buss | Fil |
| --- | --- |
| Med girland, visas nu | `static/img/bus-trial.webp` |
| Från sidan | [bussar/profil.webp](bussar/profil.webp) |
| Halva bussen i champagne (äldre) | [bussar/halva_champagne.webp](bussar/halva_champagne.webp) |

De två nya är gjorda med Stable Diffusion XL lokalt, med djuren som stilförlagor och egna skisser som motiv. PNG-original, modellen (17 GB) och skripten ligger utanför git i `pen-verktyg/` i huvudmappen. Skripten pekar på en gammal tillfällig mapp och behöver nya sökvägar. När en buss är vald tas de andra och modellen bort.

## Öppet

- Förslag utan svar: tunt guldstreck under "Ta bort gäst".
- Fetare text syns knappt: typsnittsfilen för Cormorant har en enda vikt.
- "Specialkost" och "kostpreferenser" finns kvar i formulärets Python, värdarnas sidor och Bra att veta.
- Fråga paret om "Laktos" räcker (mjölkprotein är något annat).
- Två webbläsartester är ostadiga (kortet tonas in; knopparna öppnas).
- Inget är provat med Enter-tangenten eller skärmläsare på en riktig telefon.
- Repot har ingen LICENSE-fil.
- Bilderna bär ursprungsdata som bör rensas (se GitHub-issues).

## Writing surfaces (in #prova)

- E3 (one line, six siblings) and F1 (message) are built in: static/images/field/,
  the last block of static/css/rsvp-pen.css. Rest, focus and error are one painting
  in other colours. Placeholder #33495b.
- Not yet in the repository: the recipes and the engine that painted them (the
  brush agent's worktree). Bring both in before committing new paintings.
- Next for the brush tool: water over an already painted line, to draw it out
  into gradients.

## Composition round

- Chosen: help sign q-463 (tools/brush/families/help.json), sibling q-431. One
  place always shows the same painting.
- Chosen and built in (#prova): R2, what is missing stands to the right, beside
  the rust bud, and takes a line of its own when the name needs the room; I4,
  the "i" without words, 35.2px on a 44px target, in the flowers' column (spoken
  names in pen/answers.js); and the same room from the end of each category to
  the next heading (--between in rsvp-pen.css: 3.5rem within the guests at a yes, with more room round a guest; what is chosen stands under the name, from the left;
  otherwise 4.5rem).
- Chosen: no sticky header.
- Chosen and built in: before a new answer is sent, a dialog shows the address
  to check, and asks about a likely slip in its domain (static/js/email.js).
  A saved answer with the same address is sent at once. Backgrounds behind the
  texts in the guide and the programme: variant A.
- Chosen and built in: the "?" stands at the threshold to the guests, on the line
  under the question. It is not shown before the answer, nor at "Tyvärr inte".
  Its dialog leaves out the plus rows: they say themselves what they do.
- Chosen and built in, for now: the form's dialogs are sheets with the heading,
  a painted line and a painted cross in one row, over a page faded as under
  tracing paper; a question has its two answers on small washes (rsvp-pen.css,
  pen/answers.js). Not the dialogs of the programme or "Bra att veta".
- Chosen and built in: "Mitt OSA" on the thanks page and "Spara" (was "Spara ändringar") are
  siblings of the send button's wash, all three with less green and a fainter
  dark spot, each in its own place. In Mitt OSA the guests start
  folded, and #prova follows along between the pages. More room above the button.
- Built in, waiting for the owner's eye: the code, new link, new address and
  login pages have a sibling of the send wash each and the form's painted lines
  (page.css, field.css). Mitt OSA's "Spara" has seed 79, for now.
- To redo, when the brush tool's round is finished: the button's wash as a whole.
  The owner finds it a bit careless and smeared. New variants from an agent
  (Opus, high effort): still watercolour, but cleaner, with some glamour and
  romance, and fitting the page as a whole. Sketches at phone size to choose
  from; nothing is built in before that.
  Second round (2026-12-24): the owner's idea is simply one broad brush stroke
  with the words on it; variants of that.
  On trial in #prova (rsvp-pen.css): M4, blue, its colour running out towards
  the end, on "Skicka svar" and "Spara". The owner likes it: cleaner, better for the page.
  Next: a family in its style for every button, a drier paper (a bit pale now),
  and the "i", "+" and "?" icons seen over, since their style now differs. Blue stays the colour
  of what can be pressed. The other pages' buttons are unchanged.
- Later, after the brush tool has a paper structure (hot/cold pressed): try a
  background for the whole site, a white base with very pale paint that spreads
  like watercolour instead of one flat colour. Not blue; test before building.
- Chosen and built in, at "Tyvärr inte": no lines at all, name and email a little
  closer to each other than the rest, and the message open under a heading that
  does not fold.
- Chosen and built in, at "Ja, gärna": the address, "Mejl", is the reply's own, under
  the dividing line and above the first guest, and no guest is called contact person; the message is
  always open there too. The open flower is a little smaller.
- Not decided: more room between the meal and the allergies in the folded row
  (G1). Leave it as it is.

## Trial look (#prova), on the owner's phone for judging

- static/js/trial.js, static/css/paper.css: a painting per page on one paper,
  two-layer buttons (soft ends; `?knappar=raka` shows the straight set), fields
  repainted with the same seeds, and green (the done flower's colour) when what
  is written can be accepted. Red still only after the first try to send.
  A code and a password never turn green: only the server can judge them.
- Undecided by the owner: soft or straight ends.
- The i, +, ? and closing signs are two drops in a quieter blue (approved),
  also on Bra att veta and in the boxes.
- The new fields and their green are approved. Resting fields, lines and the
  washes behind text follow each page's own colour (--tint in paper.css).
- The boxes are bare paper (chosen) with small two-layer buttons (`images/dialog/`).
- Not done: the invitation card (its painting has cream in it and its OSA
  button is the old one), the 404 page, the hosts' own pages and the mails; wide screens have only one wide painting (not built in).
  Not tried on a real phone or Safari (surface.avif needs Safari 16.4).
- Being judged: one shared measure for title, text and action in the boxes and on the pages
  with one message (`--above-title` and its siblings in paper.css).
- Later, when the phone version is done and in a pull request: tablet and
  desktop. The page's paintings end at the phone's width. The owner's idea: the
  phone paintings as the ground, paper in the middle, maybe colour toward the
  edges, painted wide; perhaps the wide ones become the standard and are cropped.
