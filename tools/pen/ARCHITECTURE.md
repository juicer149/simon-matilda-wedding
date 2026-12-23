# Så är gåspennan byggd

Pennan är vanlig JavaScript i moduler, utan beroenden och utan byggsteg. Den är
delad i två: motorn i `static/js/pen/`, som sajten laddar, och verktyget i
`tools/pen/`, som importerar motorn. Motorn importerar aldrig något härifrån.

## Från linje till bläck

```text
form            drag: [{line: [[x, y], …], flick}]          shapes.js
  │  write()                                                pen.js
  ▼
handen          en punkt per 0,7 px med riktning, fart,     hand.js: move()
  │             tryck, bläck och tid, samt var den hugger
  ├──────────────► hugget: stänk och plumpar                splatter.js: burst()
  ▼                vila i början och slutet: en droppe      splatter.js: bead()
spetsen         varje punkt blir månghörningar              tips/*.js: lay()
  ▼
bitar           sju steg i taget, i en och samma nyans      pen.js: gather()
  ▼
{pieces, drops, ink, end, duration}
  │  draw(context, mark, ms)                                pen.js
  ▼
canvas          allt som nått papperet vid den tiden, från vått till torrt
```

`write()` räknar ut hela teckningen på en gång, också **när** varje del når
papperet. Därför kan `draw()` visa vilket ögonblick som helst, och `play()` är
bara `draw()` en gång per bildruta.

- **Bit** (`pieces`): `{steps, t, end, wet}`, där varje steg är
  `{t, pieces, wet}` och stegets `pieces` är månghörningar.
- **Droppe** (`drops`): `{t, points}`.
- `t` och `end` är millisekunder, `wet` är 0–1 och styr nyansen.
- Bläcket torkar på `DRYING` = 520 ms. Hur det ser ut vått och tunt räknas ut
  från `ink`.

All slump kommer från `createRandom(seed)`, så samma frö och inställningar ger
samma bild. Baksidan: ändras ordningen på slumpanropen i motorn får alla frön
nya former.

## Motorn, `static/js/pen/`

| Modul | Gör | Anropas av |
| --- | --- | --- |
| `pen.js` | `write`, `draw`, `play`, mått (`extent`, `bounds`) och standardvärden (`QUILL`) | formuläret, verktyget |
| `hand.js` | Handens rörelse: jämna punkter, fart, darr, var den hugger | `pen.js`, `freehand.js`, `name.js`, spetsarna |
| `splatter.js` | Stänk (`burst`) och droppar (`bead`) | `pen.js`, `freehand.js`, `name.js` |
| `tips/index.js` | `TIPS`, och beskrivningen av vad en spets ska ha | `pen.js`, `splatter.js`, `answers.js`, verktyget |
| `tips/flat.js` | Platt spets: en egg i femton banor som var för sig ger bläck eller inte | `tips/index.js` |
| `tips/pointed.js` | Spetsig penna: två skänklar som särar sig på väg nedåt | `tips/index.js` |
| `tips/outline.js` | Konturen runt några punkter (`hull`) | spetsarna |
| `shapes.js` | `ring` och `cross` | `answers.js` |
| `random.js` | Slump med frö, brus, `clamp` och `smooth` | nästan alla |
| `answers.js` | Kopplar pennan till OSA-formuläret | `static/js/rsvp.js` |

## Verktyget, `tools/pen/`

| Fil | Gör |
| --- | --- |
| `demo.html` | Hela sidan: kortet, reglagen, ritytan, förstoringen |
| `settings.js` | Sorter, gränser, startvärden, färger, att spara och kopiera |
| `marks.js` | Varje form med mått och värden per spets |
| `shapes.js` | Formerna: även bock, streck, hjärta och snirkel |
| `board.js` | Ritytan: pekaren, ångra, spela upp, SVG |
| `freehand.js` | Skriver det handen ritar, medan den ritar |
| `name.js`, `glyph-strokes.json` | Skriver ett namn i Great Vibes |
| `svg.js` | Gör en färdig teckning till en SVG-kontur |
| `paint-box.js` | De målade rutorna |
| `freehand.html`, `figures.js` | Provark med färdiga handrörelser |
| `extract_strokes.py`, `hints.json` | Tar fram `glyph-strokes.json` |
| `serve.mjs` | Liten server som bara delar ut pennans mappar |

**Frihand** använder samma spetsar, hugg och stänk, men går inte genom
`write()`. Bläcket måste komma innan någon vet vart linjen är på väg. Därför
bestäms varje punkt av det som ligger ungefär fyra spetsbredder framför, och bara
den sista biten är preliminär. En ritning sparas som rena tal,
`{seed, strokes: [[[x, y, ms], …], …]}`, och blir likadan när den räknas om
med `writeDrawing()`.

**Namn** ritas inte av spetsen. Bokstäverna är typsnittets, och pennans väg
avslöjar dem i skrivordning. Bara stänket kommer från spetsen.

## Vad formuläret använder

`rsvp.js` laddar `answers.js` när sidan öppnas med `#prova`. Då används
`pen.js`, `shapes.js`, spetsarna och det de i sin tur behöver. Frihand, namn,
SVG och de målade rutorna används **inte** i formuläret.

`answers.js` ritar en ring runt valt svar, maträtt, allergi och buss, och
kryssar allergierna i gästens rad. Den lägger också dit allergiernas målningar.
Svaren ändrar den aldrig, den läser bara vad som är valt. `form.inked(radio)` låter `rsvp.js` vänta
tills ringen är dragen. Utseendet i övrigt ligger i `static/css/rsvp-pen.css`.

Formulärets spets är en egen blandning, `BROAD`: allt från `flat` men stänket
från `pointed`.

## Lägga till en form

En form är en funktion som tar mått och `random` och ger en lista med drag. Rita
i den ordning och riktning en högerhänt drar, för riktningen avgör var pennan
hugger. Lägg den i `static/js/pen/shapes.js` om formuläret ska ha den, annars i
`tools/pen/shapes.js`.

```js
export function wave(width, random) {
  const high = random.between(10, 16)
  return [{line: Array.from({length: 61}, (_, i) => [(i / 60 - .5) * width, high * Math.sin(i / 8)]), flick: true}]
}
```

För att få reglage i verktyget behövs tre saker till, med samma namn överallt:

1. `marks.js`: `wave: {label: 'Våg', lines: r => shapes.wave(120, r), room: [190, 90], zoom: 3}`
2. `settings.js`: `wave: 'Våg'` i `KINDS`
3. `demo.html`: `<button class="spot" data-shape="wave"></button>` i kortet

Saknas någon av dem slutar sidan fungera när formen väljs.

## Lägga till en spets

En spets är ett objekt. Vad varje del ska göra står överst i `tips/index.js`.
Enklast är att utgå från en som finns:

```js
export const TIPS = {flat, pointed, soft: {...flat, usual: {nib: 4, angle: 30}, often: .5, spray: pointed.spray}}
```

Den kan då användas som `tip: 'soft'`. Ett objekt går också att skicka direkt,
som `answers.js` gör, utan att lägga till det i `TIPS`. I verktyget får spetsen
egna sparade värden av sig själv, men knappen läggs till för hand i `demo.html`:
`<button value="soft">Mjuk</button>` i `.tips`.

En helt ny spets behöver egna `hold` och `lay`. `hold` bestämmer hur spetsen
ligger an i en punkt, `caught` vad ett hugg i närheten gör med den, och `lay`
gör punkterna till månghörningar.

## Kända begränsningar

- `ring` och `cross` finns i två likadana kopior, i `static/js/pen/shapes.js`
  och `tools/pen/shapes.js`. Ändras den ena ska den andra följa med, annars
  visar verktyget något annat än formuläret.
- Verktyget kan inte visa formulärets penna exakt: `BROAD` går inte att välja,
  bussringen har mer hugg och stänk än reglagen når, och snedheten (`loose`)
  finns bara i `answers.js`.
- `write()` kräver minst ett drag, och varje drag måste ha en längd. En tom
  lista eller en enda punkt ger ett fel.
- `play()` läser canvasens bredd på sidan när den startar. Är den dold behövs
  något som i `answers.js`, där bredden sätts för hand.
- Det som hamnar utanför canvasen klipps. Formuläret har fasta ytor (`ROOM`),
  så större ringar eller mer stänk kan behöva större ytor.
- Pennan ritar i en färg åt gången. SVG-filen är en enda färg, utan skillnaden
  mellan tunt och tjockt bläck, och utan rörelse.
- `glyph-strokes.json` har 124 tecken. Andra bokstäver sveps fram från vänster
  till höger.
- När en ritning spelas upp står pennan still hela hugget. I färdiga former är
  stoppet kortat till en knapp tredjedel.
- Verktyget hämtar två typsnitt från `prototype/assets/`. Tas mappen bort faller
  texten tillbaka på webbläsarens egna.
- Det finns inga automatiska tester för pennan. Frön gör den lätt att jämföra:
  samma frö före och efter en ändring ska ge samma siffror ur `write()`.
