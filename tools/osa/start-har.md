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

## Beslut 2026-12-23

- **Pennan (`#prova`) är den variant som gäller.** Utgå från den, inte från grundformuläret.
- **Bara allergier.** Vegan, LCHF och andra kostmönster frågar vi inte om. Vegetariskt räcker.
- **Bussen i OSA:** ägaren är inte nöjd med bilden. Pröva två val utan illustration, med egen transport förvalt. Skissa och låt ägaren välja. Bilden kan användas i Programmet.

Bussvalet per gäst är i dag en ruta: ikryssad betyder bussen, annars inte. Två val kan betyda samma sak utan ny modell, men formuläret i `rsvp/forms.py` behöver då en liten ändring **[ANNAN CHATT]**.

## UX-granskning av `76444ec` (Sonnet 5.6), viktigast först

1. **Ringarna försvinner i Mitt OSA.** Hos en gäst som är hopfälld när sidan öppnas syns bara lösa bläckstreck, så att sparad mat och buss ser ovalda ut. `pen.js` mäter `clientWidth` medan panelen är dold och får 0. I `answers.js` faller matringens `top` av samma skäl tillbaka på 40 px. Rita med fasta mått eller när panelen öppnas, och ha en CSS-ring som reserv.
2. **Bussen ser inte valbar ut** innan den är vald. Två val löser det.
3. **Allergierna i gästraden:** den överkryssade nöten kan läsas som "borttagen", och det som skrivs under Annat blir bara en fjäder. Förslag: skriv "Nötter, kiwi" under namnet.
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
