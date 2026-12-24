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
- **Visa meny och Om bussen:** text och ett litet i ur samma familj, utan understrykning.
- **Skicka svar:** en blågrön pöl med mörk text.
- **Avdelare:** tunna målade guldlinjer, ljusa.
- **Gåspennan** skiftar inte längre färg medan den skriver.

**Nästa:** enradiga och flerradiga skrivytor. Ägaren skriver om dem. Felmarkeringen måste få en egen lösning, dagens röda understrykning syns inte på en målad yta.

**Senare, inte påbörjat:** fler blommor målade med penseln, med verktygets första blomma som förebild (dagens blomma ligger kvar), och punkt 3 och 4 i granskningen nedan.

## Beslut 2026-12-23

- **Pennan (`#prova`) är den variant som gäller.** Utgå från den, inte från grundformuläret.
- **Bara allergier.** Vegan, LCHF och andra kostmönster frågar vi inte om. Vegetariskt räcker.
- **Bussen i OSA:** ägaren är inte nöjd med bilden. Pröva två val utan illustration, med egen transport förvalt. Skissa och låt ägaren välja. Bilden kan användas i Programmet.

Byggt: två val i ord, ringade som Ja/Nej. Egen transport är dämpad tills gästen har tryckt på ett val. Det som krävs från Django står i [till-django.md](till-django.md).

## UX-granskning av `76444ec` (Sonnet 5.6), viktigast först

1. **Rättat: ringarna försvann i Mitt OSA** hos gäster som var hopfällda när sidan öppnades. Ringarnas mått och läge är nu fasta i stället för mätta, och ett webbläsartest vaktar det. Kvar är en CSS-ring som reserv, så att valet syns även om pennan inte laddas ([regler.md](regler.md), avsnitt 5).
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
