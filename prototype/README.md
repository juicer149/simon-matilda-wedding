# Pappersbakgrunder

Sidan är statisk. Bilderna i `assets/generated/` används direkt av CSS.
Ingen installation behövs för att visa sidan.

## Bygg om efter ändringar

Kör från katalogen `prototype` med Node.js 20 eller senare, npm och Google Chrome installerade.

```sh
npm install
npm run build:paper
```

Alternativt kan du köra `node scripts/build-paper.cjs` när playwright-core finns installerat.
Sätt miljövariabeln `CHROME_PATH` till sökvägen till Chrome eller Chromium om webbläsaren finns på en annan plats, exempelvis i WSL.

Redigera originalen i `assets/` eller filtret i `assets/paper.svg`. Justera styrkan med `opacity` i skriptet. Skriptet skriver bara till `assets/generated/` och ersätter tidigare genererade filer. Ladda om sidan efteråt.

- Startsidan visar H i både stående och liggande vy. `?bild=29b` visar de tidigare 29B-bilderna. OSA-knappen tonar bort akvarellens färg efter kontrast, svagaste laveringen först. Namnen lyfter tillsammans med dörren som det sista. Därefter målas formuläret fram på det tomma arket (`dissolve.js`). Tempot styrs av `duration` i samma fil. `?intro=dorr` visar den tidigare dörranimationen. Den ligger helt i `doors.js` och `doors.css`, med dörrarnas mått för varje bild, och laddas bara med den parametern.
- Namnen, datumet och ordet på OSA-knappen är målade bilder, som text på ett inbjudningskort, så att designen blir densamma i alla webbläsare och textstorlekar. Namnbilden ligger exakt över målningen och lyfter med den. Rubriken finns kvar för skärmläsare. Bygg om med `python3 scripts/paint-lettering.py`; den skriver `names(-wide).webp`, `monogram.webp/.png` (tack-sidan och mejlen), `date-sv/en.webp` och `rsvp-sv/en.webp`.
- Kortet målas fram när sidan öppnas, som på vägen tillbaka: blankt papper, ljusa laveringar, mörkt sist, sedan datum, OSA och språkval. Det ger också övergången tid att räkna klart.
- Mellan vyerna (formulär, tack, ny länk, Mitt OSA) tonas den gamla bort och den nya fram.
- Under OSA leder *Har du redan svarat? Få en ny länk* till en sida där gästen skriver sin adress och alltid får samma besked.
- Efter ett svar minns webbläsaren det (prototypen använder `localStorage`, med fiktiva uppgifter), och OSA öppnar då Mitt OSA direkt med *Inte du? Börja om*. Den riktiga sidan använder en signerad cookie, se [osa.md](../context/osa.md).
- Mejlen (bekräftelse, *Du har redan svarat*, ny länk) har en gemensam layout i `emails/_layout.html` och texter på svenska och engelska i `emails/messages.json`. `python3 scripts/preview-emails.py` skriver förhandsvisningar med textversion till `emails/preview/`, som öppnas via http://localhost:8795/emails/preview/.
- Kortet tar man sig in i med ett tryck, Enter, mellanslag, en tydlig scroll eller ett svep nedåt eller pil ned. Kortet själv rullar aldrig. Bakåtknappen i webbläsaren och formulärets egna tillbakalänkar leder tillbaka till kortet: formuläret tonas bort och målningen målas tillbaka, de svaga laveringarna först och det mörka sist.
- Formulärets kontroller använder gränserna i `config.js`, som genereras från `.env` av `python3 -m rsvp_rules.export` (se projektets README). Det gäller max antal tecken, mejl som måste se ut som en adress med domänförslag efter @ och "Menade du …?" vid stavfel, namn med bokstäver och max antal extra gäster. Logiken finns i `validate.js` och speglar `rsvp_rules/email.py`. Servern ska ändå kontrollera allt.
- Färgklickarna i valen är fyra olika former (`assets/wash/dot-1–4.svg`), och varje val får en slumpad form och vridning.
- På breda skärmar följer murgrönan formulärets längd (`ivy-trail.png` från `scripts/ivy-trail.py`). Den hänger uppifrån till vänster och växer nedifrån till höger.
- Målningarnas papper har samma ton som sidans: `python3 scripts/match-paper.py` mäter och justerar dem, och den bör köras igen efter `soften-details.py`.
- Sidan finns på svenska och engelska (`i18n.js`, en tillfällig ersättning för Djangos po/mo-filer). Språket väljs i formulärets hörn; landningssidan följer valet men har inget eget språkval och går inte att scrolla. Utan val startar sidan på svenska om webbläsaren har svenska eller ett grannspråk, annars på engelska. `?lang=en` väljer engelska.
- Den som svarar är gäst 1 och behöver inte skriva sitt namn igen. Buss, kost och fler gäster visas först när man svarat Ja: sidan gör först plats mjukt och sedan tonas det nya fram där (`reveal.js`). Borttagning går åt andra hållet. Extra gäster kan svara Kommer eller Vet inte ännu.
- All färg, form och rörelse kommer från gemensamma tokens i `tokens.css`: paletten och vad varje färg används till (grönt för ja och ikryssat, rött i samma ton för nej, blått för handling och fältet i fokus), laveringsformerna i `assets/wash/` som används som masker över en färg, typsnitten samt easing och tider, även för övergången. Formulärets fält, val, prickar och knappar byggs av dessa. &-tecknet på kvittot målas med SVG-filtret `#watercolour` i `index.html`; `?amp=platt` visar det platta tecknet.
- `?port=g` visar ett prov med försiktigt förenklade ornament under dörrglaset i F. Mobilbilden är oförändrad.
- `?port=h` visar standardversionen. Båda formaten har lättare penseldrag i dörrens ornament och lyktornas metallramar. Skriptet bevarar glaset och de tidigare fasaderna.
- `?port=i` visar H med dörr, lyktor, fönster och urnor målade lösare. Strukturlinjerna behålls skarpa medan ytorna mellan dem blir laveringar, med färgvariation, granulering och pigment som samlas i kanterna. Urnornas rad av bucklor tonas ned. Bygg om med `python3 scripts/soften-details.py` (Python 3 med Pillow, NumPy och SciPy). Ytor, styrka, förenkling och laveringsbredd anges i `REGIONS`.
- `?bild=c` visar C i båda formaten. Skriptet kombinerar mobilens nya akvarell med originalportens trä och beslag. På desktop används 29B med fönsterglas från B och dörrglas från C. Varje vy laddar en enda färdig akvarell med pappersstruktur.
- `?bild=c&fonster=d` och `?bild=c&fonster=e` provar nya karmar och spröjs på de två nedre sidofönstren i liggande vy. `?bild=c&fonster=f` blandar C och E i lika delar på just dessa ytor. Stående vy visar samma mobilbild som C.
- `Fjelldalen-P27.png` visas med `?bild=p27`.
- `Fjelldalen-A08M2.png` används för mobil med `?bild=p20`. Skriptet tar också ut rankorna från bildens överkant som `ivy.png` med transparent bakgrund innan pappersstrukturen läggs på. Då kan rankorna roteras i formuläret utan att pappret följer med.
- `Fjelldalen-A08.png` används för liggande vyer med `?bild=p20`.
- `paper.svg` ger pappersreliefen i WebP-bilderna och den upprepade bakgrunden `paper.png`.

Behåll originalens proportioner. Övergången läser kontrasten direkt ur den målning som visas, så en ny bild behöver inga mått i CSS. Den tonar mot papperstonen `#FFF3E3`, som står i `dissolve.js`.
