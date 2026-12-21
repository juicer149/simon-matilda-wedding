# Granskning av bröllopsprototypen

Historisk granskning av den tidigare prototypen. Se [aktuell guide](../context/guide/README.md) och [Django-överlämningen](../context/django-handoff.md) för den nya designen och återstående arbete.

> **Status 19 december 2026:** Avsnitt 1.1, 1.2, 1.4, 1.5 (`--on-action`), 1.6 (`.visually-hidden`, `<time>`), 1.7, 2, 3 och 5 är åtgärdade, utom de punkter som nämns nedan. CSS:en är uppdelad i `css/` enligt 2.6, varianterna `?bild`, `?fonster`, `?logga` och `?amp` är borttagna tillsammans med filtret `#watercolour`, och fokus på fält och val visas med ett penseldrag i bläck. Kvar: 1.3 (fältens kanter, ett designbeslut som bör provas på telefon), beslutet H eller I (`?port=i`), `?intro=dorr` (finns kvar i `css/doors.css`) och hela avsnitt 4 (Django). Radnumren nedan gäller den gamla `style.css`.

Granskat: `index.html`, `style.css`, `tokens.css`, `doors.css`, `fonts.css`, `app.js`, `i18n.js`, `dissolve.js`, `doors.js` och `assets/wash/*.svg`, som de ser ut ocommittade på `design/wedding-prototype` den 19 december 2026. En annan session ändrade `app.js`, `style.css` och `tokens.css` medan granskningen pågick: den lade till `reveal.js`, gjorde fokus blått (`--focus: var(--slate)`) och valt svar grönt (`--chosen: var(--sage)`), och införde `--chosen-mark` och `--declined-mark`. Radnumren och kontrastvärdena gäller läget efter de ändringarna. Ändras filerna igen kan raderna ha flyttats.

**Standardläget** (utan URL-parametrar) sätter `data-scene="c"`, `data-windows="f"`, `data-door="h"` och `data-logo="ljus"` (`app.js:14-23`). Det visar målning H i båda formaten, de målade namnen och det transparenta et-tecknet. När något nedan kallas dött betyder det att regeln inte gör någon skillnad i standardläget.

Kontrastvärdena är räknade med WCAG-formeln. Laveringens täckning är uppskattad ur maskernas filter: `field.svg` täcker ungefär 10 % inuti och 42 % i kanten, `pane.svg` ungefär 30–50 % inuti och upp till 100 % i kanten, och `blot.svg` ungefär 42 % inuti. Värdena är ungefärliga. Kontrollera dem i webbläsaren med en färgpipett innan de används som facit.

---

## Sammanfattning: de sju viktigaste fynden

1. **Fältens fokus syns för dåligt.** Konturen tas bort (`style.css:467`), och fokus visas bara med den blå laveringen, som har ungefär 1,6:1 mot pappret. WCAG 1.4.11 kräver 3:1.
2. **Svarsvalens streckade fokusring klipps bort av sin egen mask** (`style.css:471`). Ringen ritas på `::before`, som har `mask`. Masken klipper allt utanför elementets ram, och ringen ligger 3px utanför. Kvar blir bara den lilla ringen runt själva radioknappen (`style.css:507`).
3. **Ungefär en tredjedel av `style.css` är överskriven eller död.** Den består av den gamla formulärstilen (rad 125–126 och 193–216), den första `.sheet`-omgången (rad 283–304) och logga-varianterna. Hela tabellen finns i avsnitt 2.
4. **Det finns 20 hårdkodade färger kvar i `style.css`, och fyra av dem gör fortfarande skillnad.** Texten i fälten har `#304859` (`style.css:197`), skiljelinjerna har `#c5ac7e` (`style.css:206`, `style.css:214`) och et-tecknet är definierat fyra gånger med fyra olika opaciteter.
5. **Sex URL-parametrar och elva logga-varianter finns bara för jämförelse.** De styr bildval i både CSS och JS. `app.js` läser till och med målningens URL ur den beräknade CSS:en (`app.js:45`). Välj en variant av varje innan bygget i Django.
6. **Svarsvärdena är svenska ord** (`Ja`, `Nej`, `Kommer`, `Kanske`) och används både i logiken (`app.js:165`, `app.js:190`) och som CSS-selektor (`style.css:470`). Byt till språkneutrala värden i Django.
7. **Sidan fungerar inte utan JavaScript.** OSA-knappen är `disabled` i HTML (`index.html:18`), och formuläret är `hidden`. I Django bör OSA vara en riktig länk till formulärsidan och övergången ett tillägg ovanpå.

---

## 1. Tillgänglighet (högst vikt)

### 1.1 Fokus på fält: bara blå lavering, ungefär 1,6:1 — **hög**
- `style.css:466`: `.sheet .field:focus-within::before {background:var(--focus); mask-image:var(--wash-pane); opacity:.45}`
- `style.css:467`: `.sheet :is(input,textarea):focus-visible {outline:0}` tar bort den enda kontur som fanns (`style.css:292`).
- `--focus` är nu `--slate`. Med 45 % opacitet mot `--paper` ger den ungefär 1,6:1 i den tätaste kanten, och inuti är den ännu svagare. Fältet i vila är sandfärgat, så det enda som skiljer fokus från vila är en ljus nyansskillnad.
- **Förslag:** Behåll den blå laveringen men lägg till en indikator med kontrast, till exempel en målad underkant i `--ink` (en `::after` med `--wash-field` som mask, 2–3px hög), eller samma streckade kontur som knapparna. Gör en token av det: `--focus-ring: 1.5px dashed var(--ink-soft)` och `--focus-offset: 4px`, och använd den på alla ställen (se 3.3).

### 1.2 Svarsvalens fokusring klipps av masken — **hög**
- `style.css:471`: `.sheet .choices label:has(:focus-visible)::before {outline:1.5px dashed …; outline-offset:3px}`
- Samma `::before` har `mask: var(--wash-field) …` (`style.css:457`) och `mask-image: var(--wash-pane)` när det är valt (`style.css:469`). Masken gäller hela elementets målning, inklusive konturen, och klipper vid `border-box`. Ringen ligger 3px utanför och syns därför inte.
- **Förslag:** Lägg konturen på `label` och inte på `::before`, alltså `.sheet .choices label:has(:focus-visible) {outline: var(--focus-ring); outline-offset: var(--focus-offset)}`, eller på en separat `::after` utan mask. Ta samtidigt bort den dubbla ringen på radioknappen inne i valet (`style.css:507`) så att det bara finns en indikator. Kryssrutan för bussen behöver den fortfarande.

### 1.3 Fältens kanter syns knappt — **medel**
- Fältet i vila är `--sand` genom `field.svg` (`style.css:456-457`). Kanten har ungefär 1,4:1 mot pappret, och WCAG 1.4.11 vill ha 3:1 för gränsen till en komponent.
- Rubriken flyter in i kanten och platshållaren har bra kontrast (`--ink-soft` ger 4,5:1), så fältet går att hitta. Men på en ljus skärm utomhus försvinner rutan.
- **Förslag:** Höj `slope` i `field.svg` (kantens täckning) från `.42` till cirka `.8`, eller ge fältet en målad underkant i `--ink-soft`. Det är ett designbeslut. Testa på telefon i solljus.

### 1.4 Språkvalet har för låg kontrast — **medel**
- `style.css:548-549`: `color:var(--ink-soft); opacity:.75` ger ungefär 2,9:1 för text i 15px. Kravet är 4,5:1.
- **Förslag:** Ta bort `opacity:.75` och låt `--ink-soft` (4,5:1) och understrykningen visa vilket språk som är valt (`style.css:551`).

### 1.5 Laveringar bakom text — **ok, men på gränsen**
| Var | Bakgrund (uppskattad) | Text | Kontrast |
|---|---|---|---|
| Skicka-knappen `style.css:519-527` | `--action`, blot ~34 % | `--ink` 16px | ~4,7:1 (hover ~4,3:1) |
| Valt Ja `style.css:469` | `--chosen` (grönt), pane ~40 % | `--ink` 19px fet | ~4,6:1 |
| Valt Nej `style.css:470` | `--declined`, pane ~40 % | `--ink` | ~4,3:1 |
| Fält i fokus | `--focus` (blått) ~18 % | `--ink` | ~5,6:1 |
| Fältets rubrik över kanten | `--paper` med oskarp platta `style.css:473-480` | `--ink` | ~6,7:1 |

- Laveringen är tätast i kanten, där `--ink` mot slate med full täckning bara ger 2:1, men texten ligger i mitten. Knappen och valen ligger nära gränsen 4,5:1 och klarar bara kravet för stor text (3:1). Valen är 19px fetstil (`style.css:281`), vilket räknas som stor text. Skicka-knappen är 16px Cinzel och räknas inte som stor.
- **Förslag:** Ge knappar och valda svar `--ink-deep` som textfärg. Den ger ungefär 5,5–6:1 på samma lavering. Gör det som en roll-token: `--on-action: var(--ink-deep)`.
- Valt svar anges inte bara med färg. Pricken i radioknappen (`style.css:505`) bär också betydelsen. Ja och Nej är nu grönt och rött (`style.css:469-470`, `style.css:506`), en kombination som många med färgblindhet inte kan skilja åt. Det fungerar ändå, eftersom texten, platsen och pricken säger samma sak. Men låt aldrig färgen vara det enda som skiljer dem åt, till exempel i ett kvitto eller en adminlista. Prickarna (`--chosen-mark` och `--declined-mark` med 80 % opacitet) har 3,4:1 respektive 3,8:1 mot pappret och klarar kravet 3:1 för grafik.

### 1.6 Målade namn, datum och OSA — **bra, med två detaljer**
- Rubriken finns kvar för skärmläsare: `index.html:13` med `clip-path:inset(50%); opacity:0` (`style.css:58-61`). Det fungerar. Byt till en vanlig `.visually-hidden`-klass (`position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap`). Då tar rubriken ingen plats och det syns tydligt varför den finns.
- Datumet `index.html:17` har `alt="7 augusti 2027"`, och OSA `index.html:18` har `alt="OSA"`/`"RSVP"`. Alt-texterna översätts via `data-alt` (`i18n.js:84`). Bra. Ett tips: i en `<p>` läses datumet som en bild. Överväg `<time datetime="2027-08-07">` runt bilden.
- Namnbilden ligger som CSS-bakgrund (`style.css:52-57`) och har därför ingen alt-text, men rubriken täcker det. Bra.
- Med 200 % textzoom växer inte de målade orden. Det är ett medvetet val (README:21), men datumet är bara ~32–52px högt (`style.css:65`). Kontrollera att det går att läsa på en liten telefon. Bilderna skalas med `svh`, inte med textstorleken.
- `<html lang="sv">` och `<title>` är svenska i HTML:en (`index.html:2`, `index.html:5`) och byts av JS (`i18n.js:96-97`). I Django renderas de på serversidan.

### 1.7 Minskad rörelse — **mest bra**
- Upplösningen hoppas över (`app.js:50`, `app.js:119`), formulärets framtoning stängs av (`style.css:436-438`), gästerna och `#party` visas direkt (`reveal.js:56`, `reveal.js:71`), och dörrarna i `doors.css:96-98`.
- Kvar med `prefers-reduced-motion` är OSA-knappens oskärpa och toning på 1,1 s (`style.css:84`, `style.css:101`), att laveringen sväller vid hover och tryck (`style.css:94`, `style.css:97`, `style.css:100`, `style.css:526-530`) och att pricken roteras och skalas (`style.css:502-503`). `reveal.js` hoppar över sina animationer med minskad rörelse (`reveal.js:56`, `reveal.js:71`). Bra. Rörelserna är små, men samla dem: sätt alla `--dur-*` till `0ms` i ett enda block i `tokens.css`:
  ```css
  @media (prefers-reduced-motion: reduce) {
    :root {--dur-tick:0ms; --dur-hover:0ms; --dur-appear:0ms; --dur-leave:0ms; --dur-ink:0ms; --dur-wash:0ms; --dur-reveal:0ms}
  }
  ```
  Då kan de utspridda `animation:none!important`-blocken tas bort. `reveal.js` läser redan tiderna ur tokens (`reveal.js:7-8`), så med `0ms` behövs inte heller dess egen kontroll av `reduced`. Behåll den ändå, eftersom den också hoppar över mätningen av höjden.

### 1.8 Övrigt
- Hela kortet är en klickyta (`app.js:213`), och knappen OSA bubblar upp till samma hanterare. Med tangentbordet är OSA det enda stoppet, och det räcker. Men `#invite {cursor:pointer}` (`style.css:419`) säger att allt är klickbart, och det gäller bara musen. Det går bra.
- Valideringen är webbläsarens egen. I Django behövs felmeddelanden från servern som kopplas med `aria-describedby`, och med `aria-invalid` på fältet.
- `.brand` i kvittot (`index.html:26`) har `aria-label` som ersätter namnen. Det är bra eftersom knappen leder tillbaka.

---

## 2. `style.css`: döda och överskrivna regler

### 2.1 Gamla formulärstilen (före laveringarna) — kan tas bort
| Rad | Regel | Skrivs över av | Effekt idag |
|---|---|---|---|
| 24 | `.primary,.date,h1,h2,.brand {font:… Cinzel}` | `.primary` 303, `h2` 271, `.brand`/`h1` behövs | `.date` döt (datumet är en bild). Behåll för `.brand`, `h1` och `h2` med `var(--display)`. |
| 25 | `i {color:#a67b37}` | 175, 320, 445 | Färgen är död. Typsnittet används. |
| 124 | `.date {font-size; letter-spacing}` | – | Död. Datumet är en bild, och höjden står i rad 65. |
| 79–81 | `.portal` font, letter-spacing, text-indent | – | Död. Knappen innehåller en bild. |
| 125 | `.primary {background:#506a7c; color:#fffaf0; …; outline:…}` | 303, 375, 512–516 | Bara `display:block`, `min-width:194px` och `border-radius:3px` gör skillnad. Flytta dem till 510. |
| 126 | `.primary:hover {background:#3e586c}` | 528 | Död. |
| 128 | `.sheet {padding:35px 24px}` | 248, 328, 341 | Död. `max-width` och `margin` används. |
| 129 | `.brand {font-size:min(24px,7vw)}` | 264 | Död. |
| 193 | `h2 {margin; font-size}` | 265–273, 331–334 | Död. Alla h2 ligger i `.sheet`. Behåll `outline:0` (h2 har `tabindex=-1`). |
| 195 | `label,legend,small {font:… system-ui}` | 281, 282 | Död. |
| 196 | `label {margin:18px 0}` | 369, 371, 373 | Marginalen är död. `text-align:left` och `display:block` används. |
| 197 | `input,textarea {accent-color; font: system-ui; color:#304859}` | 286, 482 | **`color:#304859` gör fortfarande skillnad** för all fälttext. Övrigt är dött. |
| 198 | `input… {padding; border; radius; background:#fffdf8; margin-top}` | 283–289, 379–384, 460–463 | Bara `display:block` och `width:100%` används. |
| 201–204 | `.choices` och `.choices label` med kanter och `#e0e7e8` | 293–300, 460–468 | `display:flex; gap`, `flex:1`, `justify-content`, `align-items` och `min-height` används. Färger och kanter är döda. |
| 206 | `.guest {border-top:1px solid #c5ac7e}` | – | **Gör skillnad.** Hårdkodad färg (se 3.1). |
| 207 | `.guest legend {font:18px Cinzel}` | 302 | Död. |
| 208 | `.guest:first-child button {display:none}` | JS tar bort knappen (`app.js:148`) | Död. |
| 210 | `.primary+small {margin}` | 304 | Död. |
| 211 | `#back,.guest button {font:14px system-ui; …}` | 305, 377 | Typsnittet är dött. `text-decoration` och padding för `#back` används. |
| 212 | `article img {width:70%; mix-blend-mode}` | 307 | Båda används, men `mix-blend-mode` står två gånger. Slå ihop med 307. |
| 216 | `@media(max-width:360px)` `.sheet` och `.choices label` | 310–313, 294 | Död. Dubblett av 311, och textstorleken skrivs över av clamp i 294. |

### 2.2 Första omgången av `.sheet`-formuläret — skrivs över av laveringarna
| Rad | Regel | Skrivs över av |
|---|---|---|
| 283–290 | `.sheet input… {background:#fff7eb; border:#aa987b99; padding; radius; min-height}` | 379–384, 460–463. Bara `font` (286) gör skillnad. |
| 292 | `.sheet :is(input,textarea):focus-visible {outline:2px solid #506a7c}` | 467 (`outline:0`). Se 1.1. |
| 295–298 | `.sheet .choices label {margin; border-color; background:#fff7eb; min-height}` | 371, 461–463, 566 |
| 300 | `.sheet .choices label:has(:checked) {background:#e2e8e4; border-color}` | 468, 469 |
| 301 | `.sheet .guest {margin-top:24px}` | 372 |
| 303 | `.sheet .primary {margin}` | 375. Typsnittet används. |
| 395 | `.sheet .field span {background:var(--paper)}` | 472 |
| 465 | `.sheet .field textarea {resize:none}` | Motsäger 291 (`resize:vertical`). Bestäm dig för ett av dem. |
| 508 | `.sheet .bus:has(:focus-visible) {outline:0}` | Död. Ingen regel ger `.bus` en kontur. |
| 529 | `.sheet .primary:hover {background:none}` | Behövs bara för att rad 126 finns. Försvinner med den. |
| 560 | `.sheet .guest:first-child legend {text-transform:none}` | Död. Inget sätter `text-transform`. |

### 2.3 Namnrubriken på kortet
I standardläget är `.heading` visuellt dold (`style.css:58-61`) och namnen kommer från bilden. Rubrikens hela layout gör då ingen skillnad för hur sidan ser ut: rad 33–42, 122, 130–151 (`.heading`-delen), 166 och 189–192. Den behövs bara för `?bild=29b|p20|p27`. Om de målade namnen blir det enda alternativet kan rubriken bli `.visually-hidden`, och den gemensamma layouten för `.heading,.brand` blir bara `.brand` (för kvittot).

### 2.4 Logga-varianterna (`data-logo`)
- Bara `?logga=original`: 130–151 (rutnätet med tre kolumner och den porträttanpassade varianten), 138–140, 122. I standardläget skrivs de över av 153–166 och 167–176.
- `?logga=slinga`: 177–188.
- `?logga=dis|ranka|murgrona|p08|p09|p10`: 217–242 och 315–318 (och `assets/ivy*.svg`).
- `?logga=ljus|guld`: 319–322. Standardläget är `ljus`, så rad 322 (`.brand {margin:24px auto}`) gör skillnad. Den skriver över 165 (`14px`).
- Et-tecknets färg sätts fyra gånger i standardläget: 25 → 175 (`#cfa461a6`) → 320 (55 %) → 445 (60 %). Rad 445 vinner.
- `bakom` står i listan (`app.js:22`) men har ingen egen CSS. Varianten är samma som standardläget utan `ljus`-färgen.
- **Förslag:** Behåll en enda regel, som ett påstående och utan `html:not([data-logo="original"])`:
  ```css
  .brand i {position:absolute; left:50%; top:50%; transform:translate(-57%,-43%);
            font-size:3.24em; letter-spacing:0; color:var(--ampersand); filter:url(#watercolour)}
  ```

### 2.5 Små dubbletter
- 64 och 416: samma mönster (`.dissolving .painting:has(.wash.ready)::after` och `::before`). Gör en regel av dem.
- 62–63 och 102–123: `--names` och `--art` sätts på `.scene` i två block. Lägg dem bredvid varandra.
- 141 (`aspect-ratio < 1/1`) jämfört med 63, 108 och 189 (`min-aspect-ratio:1/1`). Använd samma syntax för brytpunkten överallt, gärna `@media (aspect-ratio >= 1)` och en anpassad egenskap för formatet.
- 310–313 och 402–404: två block med `max-width:360px`. Slå ihop dem.
- `.sheet:has(form:not([hidden]))` upprepas nio gånger (325–358). Ge formuläret en klass (`.sheet[data-view="form"]`), eller låt JS sätta `data-view`. Då blir selektorn kort och billig.

### 2.6 Föreslagen ordning för en ny `style.css`
1. **`tokens.css`**: palett, roller, laveringar, typsnitt, typskala, rörelse, fokus, och blocket för minskad rörelse.
2. **Bas**: återställning, `body`, `button`, `:focus-visible`, `[hidden]`, `.visually-hidden`, `@keyframes` (`vanish`, `appear`, `leave`, `wash-in`, `ink-in`).
3. **Komponenter med lavering** (återanvänds på kortet och i formuläret): `.blot` (OSA och Skicka, med en enda definition i stället för dubbletterna 75–100 och 510–532), `.wash-field`, `.tick` (prick och ring), `.brand`.
4. **Landning**: `#invite`, `.scene`, `.painting`, namnlagret, `.details`, `.portal`, upplösningen (`.wash`, `.dissolving`).
5. **Formulär**: `.sheet` med ranka, `.lang`, h2 med hårlinjer, `.field`, `.choices`, `.guest`, `#party`, knappar, kvitto.
6. **Övergångar**: `.painting-in`. Gästernas och `#party`s in- och uttoning sköts nu av `reveal.js`.
7. **Varianter**: helst ingen. Om någon jämförelse ska finnas kvar läggs den i en separat `variants.css` som bara laddas med parametern, så som `doors.css` redan gör.

Med det borttaget krymper filen uppskattningsvis från 570 till cirka 300 rader.

---

## 3. Tokens: hårdkodade värden

### 3.1 Färger
| Fil:rad | Värde | Gör skillnad? | Förslag |
|---|---|---|---|
| `style.css:197` | `#304859` (text i fält) | **Ja** | `var(--ink-deep)` (`#2f4757`, nästan samma) |
| `style.css:206`, `style.css:214` | `#c5ac7e` (gästlinje, kvittolinjer) | **Ja** | `var(--gold)`, eller en ny roll `--hairline: var(--gold)` |
| `style.css:445` | `rgb(207 164 97 / 60%)` (et-tecknet) | **Ja** | Ny roll: `--ampersand: color-mix(in srgb, var(--ochre) 60%, transparent)` |
| `style.css:25`, `175`, `320`, `321` | `#a67b37`, `#cfa461a6`, 55 %, 78 % | Nej, eller bara med `?logga=` | Ta bort |
| `style.css:185` | `#dfbb83` | Bara `?logga=slinga` | Ta bort |
| `style.css:125`, `126` | `#506a7c`, `#fffaf0`, `#e8dfcc85`, `#3e586c` | Nej | Ta bort |
| `style.css:198`, `203`, `204` | `#aeb8b7`, `#fffdf8`, `#95a5ac`, `#e0e7e8`, `#506a7c` | Nej | Ta bort |
| `style.css:284`, `285`, `292`, `296`, `297`, `300` | `#fff7eb`, `#aa987b99`, `#506a7c`, `#e2e8e4` | Nej | Ta bort |
| `style.css:67-68` | `#000` i maskens gradient | – | Inte en färg utan en maskvärde. Skriv gärna `black` och lägg gradienten som token `--fade-edges` (samma mask finns i 260, 336 och 348). |
| `doors.css:56-57` | `#633c18a6`, `#59432e44` (skugga i dörröppningen) | Bara `?intro=dorr` | Ta bort med dörrarna, eller `--umber` i tokens |
| `index.html:83`, `85`, `88` | `#dcab55`, `#c4843f`, `#a8743d` (pigment i et-tecknets filter) | Ja | Tokens `--pigment-ochre`, `--pigment-sienna`, `--pigment-tideline`. `flood-color` är en CSS-egenskap, så filtret kan ta `#watercolour feFlood:nth-of-type(1){flood-color:var(--pigment-ochre)}`. |

**Utanför CSS** finns samma palett på tre ställen till:
- `dissolve.js:4` och `dissolve.js:63`: papperstonen `[255,243,227]` i JS och GLSL. Läs `--paper` med `getComputedStyle` och skicka in värdet som uniform.
- `scripts/paint-lettering.py:34-35`: `INK` och et-tecknets pigment. Låt skriptet läsa `tokens.css`, eller skriv åtminstone en kommentar i båda filerna om att värdena hör ihop.
- `README.md:35` säger att papperstonen står i `dissolve.js`. Uppdatera texten när den läses från tokens.

### 3.2 Rörelse
| Fil:rad | Värde | Förslag |
|---|---|---|
| `style.css:84` | `1.1s` (OSA tonar fram) | `--dur-reveal: 1100ms` |
| `style.css:431` | `250ms` (nedre rankan efter den övre) | `--stagger-wash: 250ms` |
| `style.css:434` | `650ms + i × 90ms` | `--delay-ink: 650ms`, `--stagger-ink: 90ms` |
| `style.css:417` | `500ms` med `var(--ease-settle)` | Det finns ingen `--dur-*` för detaljerna som tonar bort. Använd `--dur-hover`, eller en ny `--dur-fade: 500ms`. |
| `app.js:100` | `1200`, `'ease-in'` (reservtoning utan WebGL) | Läs `--dur-fade-fallback` och `--ease-lift` ur CSS, som `--dur-dissolve` redan görs (`app.js:95`). |
| `app.js:102` | `260` (paus mellan upplösning och formulär) | `--dur-pause: 260ms` |
| `app.js:76` | `4000` (OSA visas senast efter) | Inte rörelse, utan en konstant. Behåll som namngiven konstant i JS. |
| `dissolve.js:215` | `duration = 2600` | Dubblett av `--dur-dissolve`. Ta bort standardvärdet eller låt det komma från anroparen. |
| `dissolve.js:138` | `ease`-kurvan i JS | Rimligt att ha i JS (används per bildruta). Dokumentera den bredvid `--ease-*` i tokens. |
| `doors.css:82-89` | sex tider och tre easings | Försvinner med `?intro=dorr` |

Oskärpa och förflyttning i nyckelbilderna (`style.css:424-428`: 7px, 3px, 6px, och `reveal.js:64`: 4px) kan få tokens, till exempel `--blur-wet` och `--drift: 6px`, men det är lågt prioriterat.

### 3.3 Typsnitt och storlekar
- `Cinzel, Georgia, serif` skrivs ut i `style.css:24`, `79`, `207`, `271`, `302` och `303`. Använd `var(--display)` (det mesta försvinner ändå med avsnitt 2).
- `'Great Vibes', cursive` i `style.css:25` och `183`. Använd `var(--script)`.
- `Georgia, serif` i `style.css:286` (text i fält). Det är medvetet, så inför en token: `--field-font: Georgia, serif`, eller använd `--serif`.
- `system-ui` i `style.css:195`, `197` och `211`. Död, ta bort.
- Det finns runt 25 olika textstorlekar i px. Föreslå en liten skala i tokens: `--text-s: 15px` (språk), `--text-m: 17px` (små texter, legend), `--text-l: 19px` (etiketter, val), `--text-h2: clamp(26px, …, 29px)`.
- Fokus: `1.5px dashed var(--ink-soft)` upprepas i `style.css:11`, `471`, `507` och `532` med olika offset (4, 3, 4 och 6px). Gör en token `--focus-ring` och en `--focus-offset`.

### 3.4 Kommentarer i `tokens.css`
- `--focus: var(--slate)` är nu samma färg som `--action`. Ett fält i fokus och en knapp ser därför likadana ut. Se 1.1: rollen behöver en markering med kontrast bredvid sig. Lägg till `--focus-ring`.
- `--ochre` används inte i CSS:en, bara via `rgb(207 164 97 / …)`. Det blir rätt med `--ampersand`.
- Lägg till `--on-action: var(--ink-deep)` (text på blå, grön eller röd lavering) och `--hairline`.

---

## 4. Struktur inför Django

### 4.1 Flytta till Django
| Idag | I Django |
|---|---|
| `i18n.js:3-70`, objektet `texts` | `{% translate %}` och `{% blocktranslate %}` i mallarna, med `.po`/`.mo` under `locale/sv` och `locale/en`. Funktionerna (`guest`, `declined`, `mail`) blir `blocktranslate` med `%(name)s` och `%(email)s`. |
| `i18n.js:72-75`: språk från `localStorage`, `?lang=` och `navigator.languages` | `LocaleMiddleware` och `i18n_patterns` (`/sv/osa/`, `/en/rsvp/`), och vyn `set_language` för språkvalet. Mappningen `nb|nn|no|da → sv` (`i18n.js:74`) kräver en liten egen middleware, eller `LANGUAGES` och `LANGUAGE_CODE='en'` plus en reservregel. Djangos standard väljer annars engelska för danska. |
| `i18n.js:95-102`: `lang`, `title`, bilderna för datum och OSA, `aria-pressed` | Renderas i basmallen: `<html lang="{{ LANGUAGE_CODE }}">`, `{% static 'generated/date-'|add:LANGUAGE_CODE|add:'.webp' %}`, och alt-texter med `{% translate %}`. |
| `i18n.js:81-86`, `data-t`/`data-ph`/`data-alt`/`data-label` | Försvinner. Texten finns redan i HTML:en. |
| `index.html:27-41`, formuläret | `RSVPForm` (`contact`, `email`, `answer`, `message`) och ett formset `GuestFormSet` för gästerna. Mallen `<template>` (`index.html:53-63`) blir `{{ formset.empty_form }}` med prefixet `__prefix__`. |
| Svarsvärdena `Ja`/`Nej`/`Kommer`/`Kanske` (`index.html:32`, `59`, `app.js:165`, `app.js:190`, `style.css:470`) | `TextChoices`: `answer = yes/no`, `status = coming/maybe`, med översatta etiketter. CSS-selektorn blir `[value="no"]`. |
| `app.js:183-197`, `summarise()` | En kvittomall som renderas på servern från det sparade svaret. |
| `app.js:198-208`, `onsubmit`, `#edit`, `editing` | POST → spara → omdirigera till kvittot (PRG). "Mitt OSA" blir en vy med en signerad länk (`django.core.signing` eller en token-modell) som skickas med e-post. `t('save')` och `t('mine')` väljs i mallen beroende på om svaret redan finns. |
| `app.js:148`, namnen `status-N` | Formsetets prefix (`form-0-status`). `TOTAL_FORMS` måste uppdateras av JS när en gäst läggs till eller tas bort. |
| Validering (`required`, `pattern=".*\S.*"`) | Behåll i HTML som stöd, men validera på servern (`strip` och `required`) och visa fel med `aria-describedby` (se 1.8). |
| `index.html:18`, `disabled` på OSA, och `form hidden` | Fungera utan JS: kortet på `/` med OSA som `<a href="{% url 'rsvp' %}">`, och formuläret på en egen sida. JS fångar klicket, kör övergången och visar sedan formuläret (antingen redan i DOM:en, eller via navigering med `view-transition`). |

### 4.2 Behåll som klientkod
- `dissolve.js`: hela upplösningen. Den är fristående och bra avgränsad. Låt papperstonen komma från tokens (3.1).
- Övergångarna: `fadeThrough()` (`app.js:85-114`), `.painting-in` och väntan på att OSA ska bli klar (`app.js:67-82`).
- Formulärets beteende som förbättring: visa eller dölj `#party` vid Ja/Nej (`app.js:164-172` med `reveal.js`, men rendera rätt läge på servern från början), lägg till eller ta bort gäst med animation (`app.js:144-161` och `reveal.js`, men med formsetets `empty_form` och `TOTAL_FORMS`), och att den första gästens rubrik följer namnet (`app.js:138-142`). Gästrubrikerna "Gäst 2, 3" kan i stället renderas på servern, och JS numrerar bara om vid borttagning. Texten för "Gäst %(n)s" behöver då finnas för JS, via `data-`-attribut eller `JavaScriptCatalog`.
- Språkknapparna kan ligga kvar som ett `<form>` som skickas till `set_language`. Varning: ett språkbyte mitt i formuläret laddar om sidan och tappar det som skrivits in. Lägg språkvalet så att det används innan man börjar fylla i, eller spara utkastet i `sessionStorage`.

### 4.3 Koppla loss JS från CSS-varianterna
- `app.js:45-46` läser målningens och namnens URL ur `getComputedStyle(...).backgroundImage`. Det fungerar, men det betyder att JS beror på vilka CSS-varianter som gäller. I Django kan mallen skriva `data-art` och `data-names` med `{% static %}` för båda formaten, eller använda `<picture>` med `media="(min-aspect-ratio:1/1)"`, och då läser `dissolve` därifrån.
- `app.js:12-27` (URL-parametrarna) försvinner när varianterna städas bort (avsnitt 5).

### 4.4 Föreslagen fillayout
```
templates/
  base.html            # <html lang>, fonts, tokens, filter-SVG, språkval
  invite.html          # kortet: målning, namn (bild + visually-hidden h1), datum, OSA-länk
  rsvp/form.html       # formulär + formset + {{ formset.empty_form }}
  rsvp/receipt.html    # kvittot
static/
  css/tokens.css  css/base.css  css/invite.css  css/form.css
  js/dissolve.js  js/invite.js (övergång)  js/form.js (party, gäster)
locale/{sv,en}/LC_MESSAGES/django.po
```

---

## 5. Varianter som kan städas bort

| Parameter | Värden (standard i fetstil) | Används i | Syfte | Förslag |
|---|---|---|---|---|
| `?bild=` | **c** (visar H), `29b`, `p20`, `p27` | `app.js:13-14`; `style.css:52-61`, `102-123`, `190-191`; `doors.css:12-30` | Jämförelse av målningar | Ta bort. Byt även namnet `data-scene="c"`, som idag betyder "standard" men visar H. |
| `?fonster=` | `c`, `d`, `e`, **f** | `app.js:16-18`; `style.css:115-120` | Prov på fönsterkarmar (bara liggande vy) | Ta bort. F är inbakad i H-wide. |
| `?port=` | `g`, **h**, `i` | `app.js:19-20`; `style.css:106-107`, `118-120` | Prov på dörrornament. I (`soften-details.py`) är nyast och ocommittad. | **Beslut behövs: H eller I.** Behåll en av dem. |
| `?logga=` | **ljus** och tio till | `app.js:22-23`; `style.css:153-192`, `217-242`, `315-322`, `445` | Jämförelse av monogram (syns idag bara på kvittot, eftersom kortet har målade namn) | Ta bort. Gör `ljus` till den enda regeln (2.4). |
| `?amp=platt` | – | `app.js:24`; `style.css:443`, `445` | Platt et-tecken för jämförelse | Ta bort |
| `?intro=dorr` | – | `app.js:25-27`, `50`, `120-122`; `doors.js`; `doors.css` | Den tidigare dörrövergången | Ta bort `doors.js` och `doors.css`. Den finns kvar i git-historiken. |
| `?auto` | – | `app.js:215` | Startar övergången automatiskt (för inspelning) | Utvecklarverktyg. Behåll i prototypen men inte i Django. |
| `?osa` | – | `app.js:216` | Hoppar direkt till formuläret | Ersätts av egen URL för formuläret i Django. |
| `?lang=` | `sv`, `en` | `i18n.js:73` | Väljer språk | Ersätts av `i18n_patterns`. |

**Filer som bara behövs för varianterna** och kan tas bort ur det som serveras (originalen kan ligga kvar för `build-paper.cjs`):
- `assets/generated/`: `Fjelldalen-29B(-wide)`, `-29B-C(-wide)`, `-29B-D/E/F/G-wide`, `-A08`, `-A08M2`, `-P27`, samt `-29B-H` eller `-29B-I` beroende på beslutet ovan.
- `assets/ivy.svg`, `ivy-wash.svg`, `ivy-loop.svg`, `ivy-open.svg` och `ivy-stem.svg` (bara `?logga=`).
- README.md:20–32 beskriver varianterna. Korta ned den när de är borta.

---

## 6. Mindre fynd

- `style.css:291` och `465`: `resize:vertical`, sedan `resize:none`. Bestäm dig för ett.
- `style.css:554`: `html:has(#invite:not([hidden]))` gör kortet oscrollbart. Om en lång skärm i stående läge inte rymmer kortet (`width:min(107vw, …)` i `style.css:29`) kapas det. Kontrollera på en kort telefon i liggande läge.
- `app.js:97`: `onFrame` tonar `.heading`, men i standardläget är rubriken redan osynlig. Den gör bara skillnad med `?bild=`, så ta bort den tillsammans med varianterna.
- `app.js:140`: den första gästens rubrik blir namnet som skrivits in. Det är fint, men om namnet är långt blir `legend` lång. `overflow-wrap:anywhere` finns bara på `article` (`style.css:213`). Lägg den även på `.guest legend`.
- `index.html:39`: `<button class="primary" id="submit">` saknar `type="submit"` (det är standard, men skriv ut det).
- `index.html:26` och `50`: `.brand` och `#back` saknar `type="button"`. De ligger utanför formuläret, så det gör ingen skillnad idag.
- `i18n.js:13` och `46`: `＋` är ett plustecken med full bredd (U+FF0B). Skärmläsare kan läsa det som "fullbredd plus". Använd `+`, eller lägg tecknet i en `aria-hidden`-span.
- `scripts/paint-lettering.py` och `scripts/soften-details.py` kräver Python med Pillow, NumPy och SciPy, men `README.md` nämner bara Node för pappret. Lägg en `requirements.txt` bredvid när bygget flyttas.
