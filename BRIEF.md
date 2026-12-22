# Överlämning: Simon & Matildas bröllopssida

Den här överlämningen gäller för nästa lead. Sidan byggs i Django: börja med README, sedan varje apps docstring i `__init__.py`, där reglerna och besluten står. [Drift på Railway](context/railway.md) beskriver inställningar och kontroller. Den aktuella designreferensen är [den sammanhållna klickbara guiden](context/guide/index.html). Öppna den lokalt och använd `?preview=1` för att testa behörighetslägen och programtider. Sidan ska vara redo när korten skickas i mars 2027.

För den senare bröllopsguiden, senaste designriktningen och planerade Django- och Alloy-arbetet, se [överlämning inför Django](context/django-handoff.md).

## Vad sidan är

Bröllopet är den 7 augusti 2027. Gästerna får ett tryckt kort med en QR-kod som leder till sidan. Där svarar de på OSA för sitt sällskap och får en personlig länk till **Mitt OSA**, där svaret kan ändras. Senare tillkommer bröllopsinformation och ett fotogalleri.

Hittills finns en klickbar, statisk prototyp i `prototype/` som visar hela OSA-flödet och designen. Det riktiga bygget görs i **Django med PostgreSQL**, med mallar, CSS och JS. Översättningarna flyttas då till Djangos po/mo-filer. Fotodelen bygger på [Event Guestbook](https://github.com/juicer149/event-guestbook).

## Tidigare prototyp och återanvändbara byggstenar

- **Kortet** (landningssidan) är en akvarell av fasaden, målning H, med namnen, datumet och OSA inmålade som bilder.
  - När sidan öppnas målas kortet fram på blankt papper, ljusa laveringar först och mörkt sist.
  - Ett tryck, Enter, mellanslag eller pil ned lyfter färgen av pappret i kontrastordning. Det är en WebGL-upplösning i `dissolve.js`.
  - Sedan målas formuläret fram på det tomma arket.
  - Scroll och svep gör medvetet ingenting, så att övergången inte startar av misstag.
  - Kortet går inte att scrolla.
- **Vyerna på bladet**: OSA-formuläret, Mitt OSA, tacksidan, uppdaterat svar och sidan för ny länk. Mellan dem tonas den gamla vyn bort och den nya fram. Bakåtknappen i webbläsaren och länkarna tillbaka målar kortet tillbaka.
- **Logotyp och språkval:** ett litet målat monogram högst upp i mitten på alla vyer utom kortet leder tillbaka till kortet. Språkvalet ligger i det övre högra hörnet. Tillsammans är det början på en header för nästa version.
- **Formuläret**:
  - Fält och val ligger på laveringar. Grönt betyder ja eller valt, dämpat rött nej, och blått fokus och handling.
  - Valen markeras med en målad färgklick i fyra slumpade former.
  - Fokus visas med ett penseldrag i bläck under fältet.
  - Kontaktpersonen är gäst 1 och skriver inte sitt namn igen.
  - Buss, kost och fler gäster fälls ut mjukt efter ett ja (`reveal.js`).
  - Extra gäster kan svara *Vet inte ännu*.
  - Antalet extra gäster har ett tak.
- **Språk:** svenska och engelska finns i `i18n.js`. Det är en tillfällig ersättning för po/mo.
- **Validering:** `validate.js` speglar Python-paketet `rsvp_rules/`. Det kontrollerar att mejladressen ser riktig ut, föreslår vanliga domäner, frågar "Menade du …?" vid stavfel och har maxlängder från env. Gränserna kommer från `config.js`, som genereras med `python3 -m rsvp_rules.export`. Servern ska ändå kontrollera allt själv.
- **Simulerat beteende:**
  - Sidan för ny länk ger alltid samma besked, så att den inte avslöjar vem som har svarat.
  - Prototypen minns ett svar i `localStorage`, och OSA leder då direkt till Mitt OSA med *Inte du? Börja om*.
  - Ingen data skickas någonstans.
- **Mejl** i sidans stil (bekräftelse, *Du har redan svarat*, ny länk) finns i `prototype/emails/`. De har en gemensam layout och en textversion. Förhandsvisningar skapas med `python3 prototype/scripts/preview-emails.py`.

## Var saker finns

| Sökväg | Innehåll |
| --- | --- |
| `context/osa.md` | OSA-reglerna. Avsnittet *Förslag från prototypen* väntar på beslut. |
| `context/guide/index.html` | Aktuell klickbar design för Hem, Program, Bra att veta och OSA. |
| `context/design.md` | Designidén för entrén och skärmarna. |
| `context/django-handoff.md` | Senaste designriktningen, mallkomponenter och beslut inför Django och Alloy. |
| `spec/wedding-rsvp.als` | Alloy-modellen: deadline, versions-UUID, logg och planeringslistor. |
| `rsvp_rules/` | Regler i ren Python utan Django: gränser från env, mejlkontroll och textstädning, med enhetstester. |
| `prototype/README.md` | Hur prototypen körs och byggs, och vad varje del gör. |
| `prototype/REVIEW.md` | Granskningen av design och kod. Överst står vad som är åtgärdat. Avsnitt 4 beskriver flytten till Django. |
| `prototype/css/` | `main.css` laddar `palette` → `tokens` → `base` → `wash` → `invite` / `sheet` / `form` / `receipt` → `transitions`. |
| `prototype/scripts/` | Bildbygget: pappret och målning H (`build-paper.cjs`), texten på kortet (`paint-lettering.py`), papperstonen (`match-paper.py`), rankan (`ivy-trail.py`) och mejlen. |

Taggen `archive/prototype-varianter`, som pekar på e258ee3, innehåller alla tidigare jämförelsevarianter och deras bilder. De är borttagna ur `main`.

## Köra och testa

```bash
cd prototype && python3 -m http.server 8795 --bind 0.0.0.0
```

```bash
python3 -m unittest discover -s rsvp_rules/tests -t .
```

URL-parametrar:
- `?osa` hoppar direkt till formuläret.
- `?lang=en` väljer engelska.
- `?intro=dorr` visar dörranimationen (kort → formulär). Den förbättras just nu, och upplösningen behålls tills paret valt.

```bash
cd prototype && npm install && npm test
```

Webbläsartesterna i `prototype/tests/` (node:test och playwright-core) täcker kortet, entrén, övergångarna, bakåt och framåt, formuläret, validering, gäster, språk och vyerna på bladet. De startar en egen server. Med `SCREENSHOTS=<mapp>` sparas skärmbilder. Headless kan inte utlösa webbläsarens autofyll, och tiderna där är inte pålitliga för att bedöma hur mjuk en animation är.

## Beslut som väntar på Simon och Matilda eller ägaren

1. **Dörranimation eller upplösning** för övergången kort → formulär. Båda finns kvar tills paret valt. Målning H är vald, och variant I är borttagen (finns i git-historiken).
2. **Förslagen i `context/osa.md`**:
   - dubblettmejl ger mejlet *Du har redan svarat* och samma bekräftelse på sidan,
   - en ny länk gör den gamla ogiltig,
   - en långlivad signerad cookie minns svaret (krockar med att länken är tidsbegränsad),
   - hur *Vet inte ännu* räknas i listorna,
   - gränser från env.
   
   Uppdatera Alloy-modellen när besluten är tagna.
3. **Textfält** har fått tydligare pigment och blå fokusmarkering i den aktuella guiden. Kontrollera dem på riktig telefon i solljus.
4. Faktiskt OSA-datum, och kontaktperson för sena ändringar (se `osa.md`).

## Inte gjort än

- Testa på riktiga telefoner, särskilt Safari och en riktig GPU: hur mjuk upplösningen och utfällningen är, autofyll och smala skärmar.
- Bygget i Django. Vägen dit beskrivs i `REVIEW.md` avsnitt 4:
  - formulär och formset,
  - språkneutrala värden i stället för `Ja`/`Nej`/`Kommer`/`Kanske`,
  - kvittot renderat på servern,
  - en version som fungerar utan JS, där OSA är en riktig länk och övergången ett tillägg,
  - po/mo,
  - mejl via Djangos mallar,
  - signerade länkar,
  - Turnstile på de publika formulären.
- Nästa version, i vår eller sommar efter OSA-perioden: headern med logotypen blir en navbar med program, boende och buss, och fotogalleriet tillkommer.

## Hur ägaren vill arbeta

- **Språk:** skriv på svenska i chatten. Koden, kommentarerna, commits och PR-texterna är på engelska, och dokumenten i `context/` och `prototype/` på svenska.
- **Git:** committa och pusha bara när du ombeds. Arbeta på en gren och öppna PR mot `main`. Ägaren mergar ofta snabbt, så kontrollera att en PR fortfarande är öppen innan du pushar mer till den, och öppna annars en ny. `origin` använder SSH. Lägg aldrig ägarens mejladress eller andra personuppgifter i kod, tester eller externa anrop.
- **Design:**
  - Allt ska kännas målat i vattenfärg men vara stilrent. Bokstäverna ska vara rena (Cinzel), med vattenfärg bara i färgen, aldrig vågiga kanter.
  - Det som tillkommer ska tonas fram och aldrig hoppa. Först görs plats mjukt, sedan tonas innehållet fram.
  - Använd få nivåer av hierarki och korta texter. Ta hellre bort än lägg till.
  - Alla värden kommer från tokens (`css/palette.css` och `css/tokens.css`). Hårdkoda inte färger, tider eller easing.
  - Strukturen följer swedesweets (`~/dev/project/work/swedesweets/static`): små filer per del och opt-in via data-attribut. Dess dokumentationsstil behöver inte följas.
  - Gemensamma regler är bättre än lösningar per formulär.
- **Bilder:** ändra dem via skripten i `prototype/scripts/` och kör sedan `match-paper.py`, så att papperstonen följer sidan.
- **Uppgifter:** ägaren skickar ofta flera önskemål i samma meddelande, också mitt i ett arbete. Gör dem alla, och säg kort vad som är kvar eller osäkert.
