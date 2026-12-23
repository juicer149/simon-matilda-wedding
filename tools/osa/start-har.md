# OSA-formuläret: börja här (2026-12-23)

Nästa steg är design och illustrationer, främst OSA-sidan.
Svara på svenska. Visa skisser och låt ägaren välja innan du bygger.

## Var

- Gren `design/flowers`.
- Designarbetet rör bara `static/css`, `static/js`, `templates/rsvp`, `templates/partials`, `tools/` och `website/tests/browser.test.cjs`. Python, värdarnas sidor och spec sköts i en annan chatt. Ändra inte modeller, regler eller fältnamn utan att fråga.
- Fråga före commit, push och PR. Repot är publikt: inga hemligheter eller kontaktuppgifter.
- Sidan: `/osa/` med gästkod. Prototypen med pennan: `/osa/#prova`.
- Regler och plan för att bygga in prototypen: [regler.md](regler.md).
- Pennverktyget: [tools/pen/](../pen/README.md).

## Läge

- Grundformuläret: alla fält direkt, målade uppifrån; alla fel samtidigt; Enter skickar aldrig; frågan "Är du säker?" för en ny gäst med namn; rader med plus för gäst och spädbarn.
- Prototypen (`#prova`): bläckringar, allergimålningar (`static/img/allergy/`), överkryssade i gästraden och en provbuss.

## Smak

- Kortet är akvarell, gästens svar är bläck med bred fjäderpenna. Inget som ser ut som knappar, ingen brun allergifärg.
- Behåll matvalens röda, blå och gröna akvarellfläckar, Hems egna rankor, tryckytor på minst 44 px och att allt fungerar utan JavaScript.
- Bara allergier, inga kostmönster. Ingen egen bil; soptunna avrådd.
- Ägaren granskar på telefonen.
- Ägaren gillar att bilder görs lokalt på den egna datorn.

## Bussen (inte vald, lägg inte mer tid på nya)

Tre kandidater finns kvar:

| Buss | Fil |
| --- | --- |
| Med girland, visas nu | `static/img/bus-trial.webp` |
| Från sidan | [bussar/profil.webp](bussar/profil.webp) |
| Halva bussen i champagne (äldre) | [bussar/halva_champagne.webp](bussar/halva_champagne.webp) |

De två nya är gjorda med Stable Diffusion XL lokalt, med djuren som stilförlagor och egna skisser som motiv. PNG-original, modellen (17 GB) och skripten ligger utanför git i `pen-verktyg/` i huvudmappen. Skripten pekar på en gammal tillfällig mapp och behöver nya sökvägar. När en buss är vald tas de andra och modellen bort.

## Öppet

- Förslag utan svar: raden "Hoppa över om du tar dig dit själv."; tunt guldstreck under "Ta bort gäst".
- Småfel i verktyget: ring och kryss finns i två kopior; `demo.html` säger "klistra in den i chatten" och har "prototyp" i titeln.
- Fetare text syns knappt: typsnittsfilen för Cormorant har en enda vikt.
- "Specialkost" och "kostpreferenser" finns kvar i formulärets Python, värdarnas sidor och Bra att veta.
- Fråga paret om "Laktos" räcker (mjölkprotein är något annat).
- Två webbläsartester är ostadiga (kortet tonas in; knopparna öppnas).
- Inget är provat med Enter-tangenten eller skärmläsare på en riktig telefon.
- Repot har ingen LICENSE-fil.
- Bilderna bär ursprungsdata som bör rensas (se GitHub-issues).
