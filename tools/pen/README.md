# Gåspennan

En penna i kod. Den tar linjerna som någon tänkt dra och räknar ut hur en
gåspenna skulle ha skrivit dem: bredare och smalare drag, bläck som tar slut,
en spets som hugger i och stänker, och bläck som ligger tunnare här och där. Allt ritas på canvas.

Själva pennan ligger i `static/js/pen/` och används av OSA-formuläret. Här
finns verktyget som den ställs in med. Hur det hänger ihop står i
[ARCHITECTURE.md](ARCHITECTURE.md).

## Starta

Kräver Node 20.11 eller senare. Inget behöver installeras.

```bash
node tools/pen/serve.mjs          # eller: node tools/pen/serve.mjs 8124
```

Öppna adressen som skrivs ut, <http://127.0.0.1:8123/tools/pen/demo.html>.
Servern svarar bara på den egna datorn.

## Vad man kan göra

| Del av sidan | Till för |
| --- | --- |
| Kortet | Alla sorters märken i verklig storlek. Ett klick väljer sorten och skriver om märket. |
| Rita själv | Rita med mus, finger eller penna. Det går att ångra, spela upp igen och spara som SVG. |
| Dina värden | Alla inställningar som JSON. Kopiera, eller återställ en sort eller allt. |
| Förstorat | Ett märke i taget. Dra i reglaget för att stega genom rörelsen. |
| Flera i rad | Samma inställningar med olika frön. Titta här innan du bestämmer dig. |

`freehand.html` visar sex färdiga teckningar i olika fart och tryck.
Lägg till `?tip=pointed` för den spetsiga pennan, eller `?zoom=2`.

## Reglagen

Välj först vad du ställer in: en sort, eller **Alla**. Med Alla ändras bara det
reglage du rör, men då för alla sorter. Värdena sparas i webbläsaren, per
adress.

| Reglage | I koden | Från–till | Vad det gör |
| --- | --- | --- | --- |
| Platt / Spetsig | `tip` | `flat`, `pointed` | Platt är bred tvärs eggen och smal längs den. Spetsig är ett hårstreck som sväller nedåt. |
| Tryck | `pressure` | 0,3–2 | Bredare och mörkare, och fler och hårdare hugg. Under ungefär 0,5 spricker den platta linjen upp i streck. |
| Bredd | `nib` | 1–9 px | Spetsens storlek. Stänket följer med. |
| Vinkel | `angle` | −40–80° | Hur pennan hålls. Avgör var en platt spets blir bred. |
| Hugg | `catches` | 0–3 | Hur lätt den hugger i. 0 är aldrig. |
| Stänk | `splatter` | 0–3 | Hur mycket ett hugg stänker. |
| Bläck | `ink` | färg | Kontrasten visas, och en varning under 3:1. |
| Skrivfart | `speed` | 0,15–2,5 | Gäller allt på sidan. |

Två saker är avstängda med flit. Namnet har ingen vinkel, för bokstävernas form
kommer från typsnittet. Ett kryss med spetsig penna hugger aldrig, för den
spetsen hugger inte på väg nedåt.

## Rita en form i egen kod

Spara det här som `tools/pen/prov.html` och öppna
<http://127.0.0.1:8123/tools/pen/prov.html>.

```html
<!doctype html>
<meta charset="utf-8">
<canvas style="width:240px; height:140px"></canvas>
<script type="module">
import {play, write} from '../../static/js/pen/pen.js'
import {ring} from '../../static/js/pen/shapes.js'

const canvas = document.querySelector('canvas'), ratio = Math.min(devicePixelRatio, 3)
canvas.width = 240 * ratio
canvas.height = 140 * ratio
const drawn = write(random => ring(146, 56, random), {seed: 21, tip: 'flat', pressure: .65, ink: [48, 79, 97]})
await play(canvas, drawn).finished
</script>
```

En egen form är en lista med drag. Varje drag är punkter i px med mitten av
formen som origo, i den ordning handen drar dem:

```js
const wave = [{line: Array.from({length: 61}, (_, i) => [2 * i - 60, 14 * Math.sin(i / 8)]), flick: true}]
const drawn = write(wave, {seed: 3, tip: 'pointed'})
```

`flick: true` betyder att pennan lyfts i farten, annars stannar den först.

Bra att veta:

- Samma `seed` ger alltid samma teckning. Ge varje märke ett eget, annars ser
  de likadana ut.
- Canvasen ska ligga på sidan och ha en storlek i CSS innan `play` anropas.
  Annars hamnar bläcket fel.
- `extent(drawn)` ger bredd och höjd som rymmer allt bläck, även stänket.
- `clear: [bredd, höjd]` håller en ruta i mitten fri från stänk, till exempel
  runt ett ord.
- Skicka inte med inställningar som är `undefined`. De ersätter spetsens egna
  värden, och då kan linjen utebli.
- Har besökaren valt mindre rörelse visas märket färdigt direkt.

## Föra över inställningar till formuläret

1. Klicka på **Kopiera värden**. Varje sort är en rad:

   ```json
   "ring": {"tip":"flat","nib":5,"angle":40,"pressure":0.65,"catches":1,"splatter":1,"ink":"#304f61"}
   ```

2. Skriv in värdena överst i `static/js/pen/answers.js`: `PEN` för ringarna,
   `CROSS` för kryssen i gästens rad. Färgen skrivs där som rött, grönt och
   blått, så `#304f61` blir `[48, 79, 97]`:

   ```js
   const PEN = {tip: BROAD, nib: 5, angle: 40, pressure: .65, catches: 1, splatter: 1, ink: [48, 79, 97]}
   ```

3. Titta i formuläret: kör `make run`, öppna gästkodens adress en gång
   (`/osa/123456/` lokalt) och gå sedan till `/osa/#prova`. Var du redan på
   `/osa/` behöver sidan laddas om.

Värdena gäller inte rakt av överallt i formuläret:

- `BROAD` är en blandning som inte går att välja i verktyget: den platta
  spetsens linje med den spetsigas stänk. Byt till `'flat'` för att få det
  verktyget visar.
- Färgerna för maträtter, allergier och buss står för sig, i `DISH`, `ALLERGY`
  och `NIGHT`.
- `RINGS` ger varje ring egen skrivfart, och bussen eget tryck, hugg och stänk.
- Ringarna runt mat, allergier och buss görs också lite sneda (`loose`).

## Bokstäverna

Namn skrivs i Great Vibes. `glyph-strokes.json` säger i vilken ordning och åt
vilket håll varje bokstav dras. Den görs av `extract_strokes.py`, som kräver
numpy, scipy, Pillow och fontTools. Skriptet **ersätter hela filen**, så ange
alla tecken som ska finnas, även de gamla:

```bash
python3 -c "import json; print(''.join(json.load(open('tools/pen/glyph-strokes.json'))))"
python3 tools/pen/extract_strokes.py "abc…ABC…"
```

Börjar en bokstav på fel ställe går det att rätta i `hints.json`.

## Licens för typsnitten

Great Vibes är fritt under SIL Open Font License 1.1, och licensen ligger bredvid
i `fonts/GreatVibes-OFL.txt`. Den ska följa med när typsnittet kopieras vidare.

- `GreatVibes-Regular.ttf` är originalet och används bara av skriptet.
- `great-vibes-names.woff2` är en bearbetning med 125 tecken och utan
  ligaturer, så att varje tecken är en egen form. Samma licens gäller.

Rubriker och text i verktyget använder Cinzel och Cormorant Garamond från
`prototype/assets/`, där deras licenser ligger.
