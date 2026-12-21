# Pappersbakgrunder

Den här prototypen innehåller den tidigare entrén, OSA-, redigerings- och mejlflödet. Den aktuella visuella referensen för guiden och nya OSA är [den sammanhållna skissen](../context/guide/index.html). Se [Django-överlämningen](../context/django-handoff.md) för nästa implementation.

Sidan är statisk. Bilderna i `assets/generated/` används direkt av CSS.
Ingen installation behövs för att visa sidan.

## Testa

Webbläsartesterna i `tests/` öppnar prototypen i headless Chromium och går igenom kortet, övergångarna, formuläret och vyerna på bladet. De startar en egen server, så inget annat behöver köras.

```bash
npm install
npm test
```

Testerna använder `CHROME_PATH` om den är satt, annars en Chromium som Playwright har laddat ned (`~/.cache/ms-playwright`), annars ett installerat Chrome. En körning tar ungefär 3,5 minuter, eftersom kortet målas fram på nytt i varje test. `SCREENSHOTS=shots npm test` sparar skärmbilder från de viktigaste stegen i mappen `shots`.

Testerna kontrollerar beteende och fel i sidan: inga skriptfel, inga saknade filer och inga konsolfel. De bedömer inte hur mjukt något rör sig, eftersom headless-tider inte är pålitliga. Webbläsarens autofyll kan inte heller utlösas headless. Prova det och rörelserna på riktiga telefoner.

## Bygg om efter ändringar

Kör från katalogen `prototype` med Node.js 20 eller senare, npm och Google Chrome installerade.

```sh
npm install
npm run build:paper
```

Alternativt kan du köra `node scripts/build-paper.cjs` när playwright-core finns installerat.
Sätt miljövariabeln `CHROME_PATH` till sökvägen till Chrome eller Chromium om webbläsaren finns på en annan plats, exempelvis i WSL.

Redigera originalen i `assets/` eller filtret i `assets/paper.svg`. Justera styrkan med `opacity` i skriptet. Skriptet skriver bara till `assets/generated/` och ersätter tidigare genererade filer. Ladda om sidan efteråt.

- Startsidan visar målning H i både stående och liggande vy. OSA-knappen tonar bort akvarellens färg efter kontrast, svagaste laveringen först. Namnen lyfter tillsammans med dörren som det sista. Därefter målas formuläret fram på det tomma arket (`dissolve.js`). Tempot styrs av `--dur-dissolve` och `--dur-repaint` i `css/tokens.css`. `?intro=dorr` visar dörranimationen: vid trycket ger låset efter och dörrarna svänger upp i samma rörelse. Bladen mörknar ju mer de vrids, rummet innanför växer fram i mjuk skugga, ljust i mitten och mörkare mot väggarna, och ljuset flödar ut över tröskeln och trappan. Formuläret syns inte i rummet. När man går in glider dörrbladen förbi och ut åt sidorna, fasaden lämnar bilden och rummet går över i formuläret, som landar samtidigt. Skuggor och ljus är färdigmålade gradienter där bara opaciteten ändras, allt som rör sig gör det med transform, och ljuset och rummet är borta innan de blir stora. Den ligger helt i `doors.js` och `css/doors.css`, med dörrarnas mått för varje bild, och laddas bara med den parametern. Tempot styrs av `--dur-door-give`, `--dur-door-swing`, `--dur-door-walk`, `--ease-door` och `--ease-walk` i `css/tokens.css`, och skuggan och ljuset av `--door-shade` och `--door-light`.
- Med `?intro=dorr` är det bara OSA som går genom dörren. Länken *Har du redan svarat?* tonar i stället kortet bort och sidan fram (`fadeToSheet` i `app.js`), som mellan vyerna på bladet.
- Dörrvägen (`doors.js`) lägger ut formuläret en gång i vila när kortet är klart (visa, mät, dölj i samma uppgift, så att inget ritas). Första layouten kostar annars ett par bildrutor just när dörrarna startar.
- Namnen, datumet och ordet på OSA-knappen är målade bilder, som text på ett inbjudningskort, så att designen blir densamma i alla webbläsare och textstorlekar. Namnbilden ligger exakt över målningen och lyfter med den. Rubriken finns kvar för skärmläsare. Bygg om med `python3 scripts/paint-lettering.py`; den skriver `names(-wide).webp`, `monogram.webp/.png` (tack-sidan och mejlen), `date-sv/en.webp` och `rsvp-sv/en.webp`.
- Kortet målas fram när sidan öppnas, som på vägen tillbaka: blankt papper, ljusa laveringar, mörkt sist, sedan datum, OSA och språkval. Det ger också övergången tid att räkna klart.
- Mellan vyerna (formulär, tack, ny länk, Mitt OSA) tonas den gamla bort och den nya fram.
- Under OSA leder *Har du redan svarat? Få en ny länk* till en sida där gästen skriver sin adress och alltid får samma besked.
- Efter ett svar minns webbläsaren det (prototypen använder `localStorage`, med fiktiva uppgifter), och OSA öppnar då Mitt OSA direkt med *Inte du? Börja om*. Den riktiga sidan använder en signerad cookie, se [osa.md](../context/osa.md).
- Mejlen (bekräftelse, *Du har redan svarat*, ny länk) har en gemensam layout i `emails/_layout.html` och texter på svenska och engelska i `emails/messages.json`. `python3 scripts/preview-emails.py` skriver förhandsvisningar med textversion till `emails/preview/`, som öppnas via http://localhost:8795/emails/preview/.
- Kortet tar man sig in i med ett tryck, Enter, mellanslag eller pil ned. Scroll och svep gör ingenting, så att övergången inte startar av misstag. Kortet själv rullar aldrig. Bakåtknappen i webbläsaren och formulärets egna tillbakalänkar leder tillbaka till kortet: formuläret tonas bort och målningen målas tillbaka, de svaga laveringarna först och det mörka sist.
- Formulärets kontroller använder gränserna i `config.js`, som genereras från `.env` av `python3 -m rsvp_rules.export` (se projektets README). Det gäller max antal tecken, mejl som måste se ut som en adress med domänförslag efter @ och "Menade du …?" vid stavfel, namn med bokstäver och max antal extra gäster. Logiken finns i `validate.js` och speglar `rsvp_rules/email.py`. Servern ska ändå kontrollera allt.
- Scrollisten är målad och ligger över sidan (`scrollbar.js`, `css/scrollbar.css`): webbläsarens egen är dold, så den tar ingen bredd och layouten hoppar inte när formuläret växer. Skrollningen är fortfarande webbläsarens (hjul, svep, tangenter). Listen visar var man är, och en mus kan dra i droppen eller klicka på linjen. Linjen är mörk överst och blekare nedåt, droppen är en akvarellfläck (`assets/wash/scroll-*.svg`). På pekskärmar syns den bara under scroll.
- Färgklickarna i valen är fyra olika former (`assets/wash/dot-1–4.svg`), och varje val får en slumpad form och vridning.
- På breda skärmar följer murgrönan formulärets längd (`ivy-trail.png` från `scripts/ivy-trail.py`). Den hänger uppifrån till vänster och växer nedifrån till höger.
- Målningarnas papper har samma ton som sidans: `python3 scripts/match-paper.py` mäter och justerar dem.
- Sidan finns på svenska och engelska (`i18n.js`, en tillfällig ersättning för Djangos po/mo-filer). Språket väljs i sidans övre hörn, på kortet och på bladet. Kortet går inte att scrolla. Utan val startar sidan på svenska om webbläsaren har svenska eller ett grannspråk, annars på engelska. `?lang=en` väljer engelska.
- Den som svarar är gäst 1 och behöver inte skriva sitt namn igen. Buss, kost och fler gäster visas först när man svarat Ja: sidan gör först plats mjukt och sedan tonas det nya fram där (`reveal.js`). Borttagning går åt andra hållet. Extra gäster kan svara Kommer eller Vet inte ännu.
- CSS:en ligger i `css/` och laddas via `css/main.css`, i den här ordningen:
  - `palette.css`: målningens färger, bara råa värden. `dissolve.js` läser papperstonen härifrån.
  - `tokens.css`: vad varje färg används till (grönt för ja och ikryssat, rött i samma ton för nej, blått för handling och fältet i fokus, bläck för fokusmarkeringen), laveringsformerna i `assets/wash/` som används som masker över en färg, typsnitt, fokus samt easing och tider. Med minskad rörelse sätts tiderna till noll här.
  - `base.css`: återställning, sidan och `.visually-hidden`.
  - `wash.css`: delarna i vattenfärg som återkommer: blottknappar, fält och val på lavering, prickar och penseldraget vid fokus.
  - `invite.css`, `sheet.css`, `form.css` och `receipt.css`: kortet, bladet med ranka och språkval, formuläret, samt tack-sidan och sidan för ny länk.
  - `transitions.css`: upplösningen, inmålningen och formulärets framträdande.
- Fokus på fält, val och kryssrutor visas med ett penseldrag i bläck under dem (`assets/wash/stroke.svg`), som målas fram från vänster. Den blå laveringen ensam syntes för dåligt. Knappar och länkar har en streckad ring.
- Båda formaten har lättare penseldrag i dörrens ornament och lyktornas metallramar.
- Tidigare jämförelser av målningar, fönster, monogram och et-tecken (`?bild`, `?fonster`, `?logga`, `?amp`) är borttagna, tillsammans med deras bilder. Allt finns kvar under taggen `archive/prototype-varianter` (`git checkout archive/prototype-varianter`). `build-paper.cjs` bygger nu bara pappret och målning H i båda formaten, från originalen som finns kvar i `assets/`. `A08M2` ger fortfarande rankorna `ivy.png` från bildens överkant.
- `paper.svg` ger pappersreliefen i WebP-bilderna och den upprepade bakgrunden `paper.png`.

Behåll originalens proportioner. Övergången läser kontrasten direkt ur den målning som visas, så en ny bild behöver inga mått i CSS. Den tonar mot papperstonen `--paper` i `css/palette.css`.
