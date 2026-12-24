# The watercolour brush

A brush in code, sibling of the [quill pen](../pen/README.md). It takes the lines
someone meant to draw and works out how a real brush would have painted them: the
tip trails behind, the hair spreads under pressure, the paint runs out, and where
the paper is wet it runs on. Nothing is filled in. A leaf is one stroke, and an
area is the brush going back and forth.

It is made for illustrations and small marks: flowers, leaves, vines, a plus. The
brush itself lives in `static/js/brush/`. The site does not use it yet. This
folder is the tool.

- Everything that can be set, with pictures: [Parameters](#parameters).
- What the water and the leaning board do, and how to use it:
  [The board and the shore](#the-board-and-the-shore), [Techniques](#techniques) and
  [What it cannot do](#what-it-cannot-do).
- How it is put together: [ARCHITECTURE.md](ARCHITECTURE.md).
- What could be better: [NEXT.md](NEXT.md).

## Start

Needs Node 20.11 or later. Nothing to install.

```bash
node tools/brush/serve.mjs          # or: node tools/brush/serve.mjs 8148
```

Open the address it prints, <http://127.0.0.1:8147/tools/brush/brush.html>. The
server only answers your own computer.

## What you can do

The tool's labels are in Swedish. They are given in brackets below.

| Part of the page | What it is for |
| --- | --- |
| The strip at the top | Shows how the brush paints right now. |
| The controls | Brush, size, what it holds, paper, colour and everything else about the next stroke. |
| The canvas | Paint with mouse, finger or pen. The painting stays in the browser until you clear it. |
| Add a sample (Lägg till ett prov) | Ready-made things to start from: leaf, vine, plus, glaze, night sky, pools, lifted paint and more. |
| Save PNG (Spara PNG) | The picture with a transparent background, three pixels per px. |
| Save JSON (Spara JSON), Open JSON (Öppna JSON) | The strokes and settings. Open the file again and the painting looks the same and can be continued. The files in [img/](img/) can be opened too. |

`proofs.html` shows a vine, eight siblings of four marks, and some plus signs at
real size and enlarged. Add `?ranka=5,8,13` for other vines.

## The brushes

| Brush | In code | Sizes | Width | Good for |
| --- | --- | --- | --- | --- |
| Round (Rund) | `round` | 0–12 | 4–33 px | Everything: thin lines with the tip, leaves and petals with the side. |
| Quill | `quill` | 0–8 | 14–54 px | Softer, holds a lot of paint. Large petals and areas. |
| Rigger | `rigger` | 0–6 | 3–10 px | Long thin hair. Stems and long even lines. |
| Flat (Platt) | `flat` | 2–16 | 8–60 px | An edge held at an angle: broad one way, thin the other. |

![The four brushes along the same line](img/brushes.webp)

Sizes are numbered as on real brushes. Widths are approximate, at normal
pressure. The round brush, 0 to 12:

![The round brush in seven sizes](img/size.webp)

In code a size can lie between the whole ones, and a little below the smallest.
`sizeFor('round', 12)` in `kinds.js` gives the one that is 12 px wide.

## Parameters

The names in brackets are those in the tool. **Usual** is what a stroke gets when
nothing is said. In code a value outside the range is not stopped, but a file that is
opened in the tool is moved to within it. What has no name in the tool can only be
set in code or in a JSON file.

### How the brush is held and moved

| Parameter | In code | Range | Usual | What it does |
| --- | --- | --- | --- | --- |
| Brush (Pensel) | `brush` | four kinds | `'round'` | See above. |
| Size (Storlek) | `size` | up to 40 | 6, quill 2, rigger 1, flat 8 | The number on the brush. |
| Pressure (Tryck) | `pressure` | 0–2, in the tool from 0.1 | 1 | From the tip only to flat against the paper. |
| | `press` | a list, 0–3 each | none | Pressure in even steps along the stroke, times `pressure`. Without it the brush goes down and up by itself. |
| Angle (Vinkel) | `angle` | 0–360° | 225 | Which way the tip points: 0 right, 90 down, 180 left, 270 up. For the flat brush: across its edge. |
| | `angle` as a list | degrees | | The angle in even steps along the stroke. |
| Twist (Vridning på 100 px) | `twist` | −180–180° | 0 | How far the brush is rolled between the fingers per 100 px, clockwise. It is added to the angle. |
| Lean (Lutning) | `lean` | 0–1 | 0.3, quill 0.45, rigger 0.05 | How far the brush is tipped over. Upright, the tip trails the hand and the angle hardly shows. Leaning, the tip keeps its angle. The flat brush does not use it. |
| Speed (Fart) | `speed` | 0–1 | 0.5 | A quick hand gives drier strokes with gaps along the hair. |
| | `flick` | true | false | The brush is lifted on the move and the stroke ends in a point. |

These are the tilt and the angle of the **brush**. The board has a tilt of its own,
see [below](#the-board-and-the-shore).

`pressure`:

![Pressure 0.1, 0.5, 1, 1.5 and 2](img/pressure.webp)

`press`, and `flick`:

![Four lists of pressure, and a flick](img/press.webp)

`angle`. The flat brush is broad across the stroke at 0° and thin at 90°. A round
brush that leans is laid on its side, broadest when it points across the stroke. The
side of the tip is sharp and the other one rough:

![Five angles for the flat brush and for a leaning round one](img/angle.webp)

`angle` as a list, and `twist`. The flat brush shows them best; a round one has to
lean:

![The flat brush turned along the stroke](img/turning.webp)

`lean`, with the tip pointing up (270°), and when the brush is only set down:

![Lean from 0 to 1, for a stroke and for a touch](img/lean.webp)

`speed`, with little water:

![Speed from 0 to 1](img/speed.webp)

**The pen's tilt steers the brush** (Pennans lutning styr penseln) lets a pen that
reports how it is held decide lean and angle, point by point. Its pressure is always
used. A line drawn by hand is kept as `[x, y, ms, pressed, lean, held]`, the last
three only from a pen: pressure and lean from 0 to 1, and the angle in radians. The
time counts too: a slow hand leaves more, and a rest leaves a drop.

### What is on the brush

| Parameter | In code | Range | Usual | What it does |
| --- | --- | --- | --- | --- |
| Paint on the brush (Färg i penseln) | `load` | 0–2, in the tool from 0.1 | 1 | How much it holds from the start. Little gives dry, broken strokes. |
| How fast it runs out (Hur fort den tar slut) | `release` | 0–4 | 1, quill 0.7, rigger 0.6, flat 1.2 | How much it leaves per distance. At 0 it never runs out. When it lifts: how fast it gets full. |
| Water (Vatten) | `water` | 0–1 | 0.5 | How wet it is: fewer holes, a smoother surface, a clearer rim, and the paint runs further. |
| Pigment | `pigment` | 0–2, in the tool from 0.1 | 0.6 | From pale to saturated. 0 is plain water, in the tool Water (Vatten) under What the brush does. |
| Colour (Färg) | `colour` | `[r, g, b]` | slate blue | |
| Changes into a second colour (Går över i en andra färg) | `into` | `[r, g, b]` | none | The stroke goes from the first colour to this one along its way. |
| Covering (Täckning) | `cover` | 0–1, in the tool from 0.1 | 0 | How much covering paint hides what is under it. 0 is ordinary watercolour. See [Light on dark](#light-on-dark). |
| Lifts (Lyfter), and how much (Hur mycket som lyfts) | `lift`, `takes` | `'damp'`, `'blot'`, `'stiff'`; 0–1 | none; 0.82, 0.85, 0.65 | Takes paint off instead. See [Lifting paint](#lifting-paint). |

**What the brush does** (Vad penseln gör) in the tool chooses between paint, covering
paint, water and lifting. Paint and covering paint each remember their colour.

`load`:

![Load from 0.2 to 2](img/load.webp)

`release`. A thin brush holds less and runs out sooner:

![Release from 0 to 4](img/release.webp)

`water`:

![Water from 0 to 1](img/water.webp)

`pigment`. Half the pigment takes half as much from the light, so 0.45 instead of 0.6
is a quarter less paint all along the stroke:

![Pigment from 0.1 to 2](img/pigment.webp)

`colour` and `into`:

![One colour, and one that turns into another](img/colour.webp)

### The paper, and strokes that meet

| Parameter | In code | Range | Usual | What it does |
| --- | --- | --- | --- | --- |
| Paper (Papperet) | `damp` | 0–1 | 0 | In the tool dry 0, damp 0.5 and wet 1. The first stroke of a wash decides for all of it, and also how much [the board leans](#the-board-and-the-shore). |
| Wet into wet (Vått i vått) | `wet` | true | false | Painted into the stroke before while it is wet. With `lift`: lifts only from that wash. |
| | `gap` | 0–20 px | 0 | How much paper is left towards what is already wet. Needs `wet`. |
| Always on in the tool | `dab` | true | false | A line that goes nowhere, `[[x, y]]`, is a press straight down, and a pool on wet paper. Without it the brush is laid on its side, as in older files. |

`damp`:

![Damp from 0 to 1](img/damp.webp)

### The whole painting

| Parameter | In code | Range | Usual | What it does |
| --- | --- | --- | --- | --- |
| Seed (Frö) | `seed` | whole numbers, in the tool 1–999 | 1 | The same seed always gives the same picture. |
| How differently the hand does it (Hur olika handen gör för varje frö) | `varies` | 0–1 | 0 | At 0 a new seed changes the paint but not the strokes. See [Siblings](#siblings). |

Any parameter written beside `seed`, and not in a stroke, counts for all strokes that
do not say otherwise.

Six seeds, with `varies` 0, 0.5 and 1:

![Six seeds with varies 0, 0.5 and 1](img/varies.webp)

- **A touch** without dragging sets the brush straight down. On dry paper it leaves
  a print: round with no lean, like a small leaf with much. On wet paper it leaves a
  pool. In covering paint it leaves a glow there instead.
- **The controls also change the last stroke** (Reglagen ändrar senaste draget också)
  is there for trying things out.

## Paper and water

- **Dry paper** (torrt) gives sharp edges with a thin darker rim.
- **Damp paper** (fuktigt) gives strokes that are soft on one side and sharp on
  the other. The seed decides which side.
- **Wet paper** (vått) lets the paint run far outside the stroke.
- **Water** (Vatten) in the brush wets the paper without colouring it. Draw the
  area first and then switch to paint: it runs out into the water and stops at its
  edge. Water laid after the paint pushes it ahead instead, and leaves pale blooms
  with a dark, jagged rim.

**Wet into wet** (Vått i vått) paints into the previous stroke while it is still
wet, so the colours run together. Without it the stroke lies on top, transparent,
as when the previous one has dried. While the box is ticked, what is wet shows as
a faint shadow on the canvas. It is not part of the picture.

![Dry between, wet, wet with a gap, water first, and water after](img/wet.webp)

## A pool

Choose wet paper and just press the brush down, without dragging. The water runs
out to an uneven shore, and dries with a darker line along it and grain in the
middle. A large round brush or a quill gives the best ones. More water makes a
larger pool. Press again beside it with wet into wet ticked, in the same colour or
another, and the two run together. The three to the right are pools:

![A dab on dry, damp and wet paper](img/dab.webp)

## Lifting paint

**Lifts** (Lyfter) takes paint off again, so that the paper comes back. It is not
white paint: in a saved PNG the place is transparent. There are three ways:

| Lift with | In code | Gives |
| --- | --- | --- |
| Soft brush (Mjuk pensel) | `damp` | A soft light stroke. One side fades, and a little paint is pushed out along it. |
| Paper (Papper) | `blot` | Torn, soft patches where the grain of the paper shows: clouds, mist, light on water. Dab, or drag to wipe. |
| Stiff brush (Styv pensel) | `stiff` | A crisper and weaker stroke, for small details. |

![The three ways to lift, with takes 0.4 and 1](img/lift.webp)

A stain is always left. Go over the same place again for more, or set how much it
takes (Hur mycket som lyfts) to 1, which leaves the paper bare. The brush gets full
as it goes, so a long stroke fades. Some real pigments stain more than others. The
brush does not know which, so for a strong blue or pink, take less.

It lifts from everything that lies there. With **wet into wet** ticked it only lifts
from the wash you just painted, and what had dried under it stays.

## Light on dark

Watercolour is transparent and can only make things darker. **Covering paint**
(Täckfärg) is like gouache: it covers what lies under it, in any colour. Paint the
dark first and let it dry (wet into wet unticked), then lay the light on top. Here
with `cover` 0.2 to 1, and a glow:

![Covering paint from 0.2 to 1, and a glow](img/cover.webp)

- **Stars and glints:** round 0 and a light touch. With a pen the pressure decides
  how large the dot gets, from about 1 px. With mouse or finger, turn Pressure
  down to 0.1.
- **Thin light lines:** rigger 0, or round 0 with little pressure.
- **Glow:** wet paper, a warm colour and a short touch. The glow fades out without
  an edge. Start large with little pigment and lay a smaller, lighter one in the
  middle. Outside the dark it shows as a faint tint on the paper.

## The board and the shore

Water that is wet enough runs, takes the paint along, and stops at dry paper. That is
worked out and not drawn. Two things about it are good to know.

**The board leans towards you.** Water and paint always run downwards in the picture.
How much follows from `damp` in the **first** stroke of the wash: at 1 the board leans
some nine times more than on dry paper. So `damp` is the setting for it, and the
direction cannot be set. A stroke by itself on dry paper has no running water, but for
the drop it may leave at its end. The board shows where something wet is painted into
something wet.

**Clean water gives it time.** Every stroke in a wash lets the water run a little more
before the next. Clean water after the paint loosens what has sunk in, and lets it run
on. It works from beside the picture as well, where it is not seen.

![More clean water afterwards, and a more damp first stroke, gather more paint along the lower edge](img/board.webp)

How much of the paint lies in the lowest fifth of these fields. An even one has 20:

| `damp` of the first stroke | Strokes of clean water after | Paint in the lowest fifth |
| --- | --- | --- |
| 1 | 0 | 20 % |
| 1 | 1 | 30 % |
| 1 | 3 | 38 % |
| 1 | 8 | 44 % |
| 0.5 | 8 | 28 % |
| 0.1 | 8 | 22 % |

It is at its best in fields up to 40 or 50 px high: with paint all over it, a field of
40 px had 37 % in its lowest fifth, and one of 90 px 28 %. The longer it runs, the more
mottled the rest becomes.

**The shore of a pool** is where a dab on wet paper stopped running out. More paint
lies along its lower part, since it ran there. The thin dark line is added to that:
it follows how much paint lies there, but how paint is drawn out to a drying edge is
not worked out. Its strength comes from `water` in the first dab, and it is stronger
in some places than others:

![The shore with water 0.2, 0.6 and 1 in the first dab](img/shore.webp)

## Techniques

All of them are made of the parameters above and nothing else. The files named here
can be opened in the tool.

### Paint that gathers along an edge

1. A dab of nothing beside the picture: wet paper, no water and no pigment. It is not
   seen, but it comes first and so makes the board lean.
2. Clean water over the field, wet into wet, twice for a smoother one.
3. Paint, a little below the middle.
4. Clean water beside the picture, one to eight strokes.

By hand in the tool: choose Wet (Vått) and Water (Vatten), set the Water slider to 0 and
press once beside the place. The tool ticks wet into wet by itself. Then turn the slider
up and go on with 2 to 4.

```json
{"seed": 5, "strokes": [
  {"brush": "quill", "size": -1.7, "dab": true, "damp": 1, "water": 0, "pigment": 0, "line": [[-180, 0]]},
  {"brush": "flat", "size": 10.57, "angle": 0, "water": 1, "pigment": 0, "load": 2, "release": 0.05, "speed": 0.2, "wet": true, "line": [[-146, 0], [0, 1], [146, 0]]},
  {"brush": "flat", "size": 10.57, "angle": 0, "water": 1, "pigment": 0, "load": 2, "release": 0.05, "speed": 0.2, "wet": true, "line": [[-146, 0], [0, 1], [146, 0]]},
  {"size": 3.08, "lean": 0, "water": 0.9, "pigment": 0.45, "load": 1.4, "release": 0.15, "colour": [62, 102, 130], "wet": true, "line": [[-124, 4], [0, 5], [124, 4]]},
  {"size": -0.75, "lean": 0, "water": 0.9, "pigment": 0, "wet": true, "line": [[-184, 0], [-182, 0]]},
  {"size": -0.75, "lean": 0, "water": 0.9, "pigment": 0, "wet": true, "line": [[-183, 0], [-181, 0]]},
  {"size": -0.75, "lean": 0, "water": 0.9, "pigment": 0, "wet": true, "line": [[-182, 0], [-180, 0]]}
]}
```

[pooled-edge.json](img/pooled-edge.json). For **another edge**, paint it as if that one
were the lower and turn the finished picture, for example with `rotate: 180deg` on the
canvas. `place(…, {turn})` does not do it: that turns the strokes, and the paint still
runs down.

![The same field, and turned half round](img/edge.webp)

### Graded, and one colour into another

One stroke back and forth over the area, with a brush that runs out (`release`), or
that turns into a second colour (`into`). By itself on dry paper such a stroke shows
its rows. With the dab of nothing first it runs, and the rows go together. Keep the
`damp` of that dab low, or the colour gathers at the bottom.

```json
{"seed": 5, "strokes": [
  {"brush": "quill", "size": -1.7, "dab": true, "damp": 0.3, "water": 0, "pigment": 0, "line": [[-190, 0]]},
  {"size": 9.25, "lean": 0, "water": 1, "load": 1.6, "press": [1, 1], "speed": 0.3, "wet": true, "colour": [62, 102, 130], "pigment": 0.7, "release": 0.9,
   "line": [[-111.6, -33.6], [111.6, -33.6], [111.6, -16.8], [-111.6, -16.8], [-111.6, 0], [111.6, 0], [111.6, 16.8], [-111.6, 16.8], [-111.6, 33.6], [111.6, 33.6]]}
]}
```

[graded.json](img/graded.json). For the second colour, `"into": [104, 124, 84]`,
`"load": 2`, `"release": 0.05` and `"pigment": 0.5` in the last stroke:
[one-colour-into-another.json](img/one-colour-into-another.json). For a surface that is
even, `release` 0.05 and no `into`. Turn the line round to begin at the bottom.

A stroke for each row, each with less `pigment` and all of them wet, gives a grade
that goes further, down to nothing.

![One stroke on dry paper and into water, a stroke for each row, into, several colours and a dry brush](img/washes.webp)

### Several colours

Water over the area first, then a very pale coat, then broad short strokes of the
colours beside each other, everything wet: [variegated.json](img/variegated.json).
Colours that overlap run together. Those with space between them stay patches.

### A light, dry scrub

The flat brush with little on it, quick and not wet into wet: `load` 0.5, `water` 0.25,
`speed` 0.85, and `press` `[0.6, 1, 0.8, 0.5]`. A few strokes that overlap a little:
[dry-brush.json](img/dry-brush.json).

### A pool of a given size

Dabs of clean water in rows, so close that they run together, and then the paint into
it. The smaller the dabs, the closer it comes to a rectangle and the finer its teeth:

![Pools made of dabs with a brush of 18, 11 and 6 px](img/fields.webp)

```js
import {sizeFor} from '../../static/js/brush/kinds.js'

// Clean water, w by h px and a little more, with its middle at the origin. broad is
// the width of the brush.
export function field(w, h, random, {broad = h / 4, damp = 1, water = 1} = {}) {
  const reach = broad / 2 * (1 + damp * (.5 + 1.2 * water)), many = far => Math.max(1, Math.round((far - 2 * reach) / reach / .9)) + 1
  const columns = many(w), rows = many(h), off = () => random.between(-.04, .04) * reach
  return Array.from({length: columns * rows}, (_, i) => {
    const j = Math.floor(i / columns), n = j % 2 ? columns - 1 - i % columns : i % columns
    const x = (w / 2 - reach) * (2 * n / (columns - 1) - 1), y = (h / 2 - reach) * (2 * j / (rows - 1) - 1)
    return {brush: 'quill', size: sizeFor('quill', broad), dab: true, damp, water, pigment: 0, line: [[x + off(), y + off()]], ...i && {wet: true}}
  })
}
```

The shore goes beyond `w` by `h`: with a brush of 6 to 12 px, fields of 36 to 48 px came
out some 10 px wider and 13 to 22 px higher, and with a larger one more. So ask for
less, or paint it and look.

Four uses. In the first three the paint is laid low, and clean water comes after it:

![A pool for a word, a pool whose shore is a line, a field with a straight edge, and two lines](img/uses.webp)

| Picture | How | File |
| --- | --- | --- |
| A pool to put a word on | Dabs with a brush of 12 px and `water` 0.7, a pale broad stroke, a narrow one low | [pool-for-a-word.json](img/pool-for-a-word.json) |
| A pool whose shore is a line | Dabs with a brush of 7 px, one narrow stroke low. The top fades away | [field-with-a-shore.json](img/field-with-a-shore.json) |
| The same with a straight edge | Two strokes of water with the flat brush instead of dabs, and more time | [field-with-a-straight-edge.json](img/field-with-a-straight-edge.json) |
| Lines, one with a third less paint | The rigger, the same stroke and seed, `pigment` 0.42 and 0.27 | |

### Alike, but not the same

For several of a kind, give each a seed of its own and a `varies` of 0.3 to 0.5, see
[Siblings](#siblings). A pool gets a new shore from the seed alone.

## What it cannot do

- **The board** leans downwards only, and how much cannot be set apart from `damp`.
- **Water, pigment, damp and cover** have one value for a whole stroke. Along a stroke
  only the pressure, the angle and the colour change, and the paint runs out. For
  anything else, several strokes wet into wet.
- **The shore** of a pool is uneven and up to chance. It cannot be drawn exactly, only
  built closer with smaller dabs.
- **Wet into wet** reaches the wash painted just before, and no older one.
- **All pigments are alike.** None is heavier, stains more or lifts more easily than
  another.
- **A stroke by itself on dry paper** does not run. Put the dab of nothing before it.
- **In the tool** there is no `press`, `flick`, `gap` or list of angles, only three
  kinds of paper, and only whole sizes. A JSON file that has them keeps them.

What could be done about some of it is in [NEXT.md](NEXT.md).

## Recipes

| You want | Try |
| --- | --- |
| Mist, sky | Wet paper, or an area of water with paint in it |
| An even surface | Water 0.75 or more, several strokes into each other, wet into wet. Or [one stroke](#graded-and-one-colour-into-another) |
| A darker lower edge | [Paint that gathers](#paint-that-gathers-along-an-edge) |
| Dry brush | Paint on the brush 0.3–0.6, water 0.1, speed 0.8 or more |
| A glaze | Pigment 0.3, and wet into wet unticked between layers |
| A broad stroke with the side | Lean 0.9 and an angle across the stroke |
| A ragged edge on an area | Small short touches along the edge, wet into wet |
| A lantern at night | The sky first, then the lantern, last glow and stars with covering paint |
| A light sign on colour | A pool, and then the plus with a soft brush that lifts, 1 for a white one |
| A small mark | Paint it four times as large and show it scaled down, so the brush shows |

## Painting in your own code

Save this as `tools/brush/trial.html` and open
<http://127.0.0.1:8147/tools/brush/trial.html>.

```html
<!doctype html>
<meta charset="utf-8">
<body style="background:#fff3e3">
<script type="module">
import {paint, toCanvas} from '../../static/js/brush/brush.js'
import {area, glow, place, star, touch} from '../../static/js/brush/shapes.js'
import {createRandom} from '../../static/js/pen/random.js'

const random = createRandom(4)
const strokes = [
  // The sky first, then the light on it.
  ...area([[0, 0], [150, -8], [300, 0], [306, 90], [300, 180], [150, 188], [0, 180], [-6, 90]], random, {colour: [44, 62, 112], pigment: .75}),
  ...place(glow(130, random), 220, 110),
  ...place(star(46, random, {rays: 4}), 70, 55),
  ...place(star(1.6, random), 130, 40),
  // A stroke of your own in covering paint, and a small leaf in watercolour.
  {cover: 1, colour: [255, 250, 232], brush: 'rigger', size: 0, line: [[30, 150], [90, 142]]},
  ...place(touch(40, random), 340, 90, {turn: -40}),
]
document.body.append(toCanvas(paint({seed: 4, strokes}, {scale: devicePixelRatio})))
</script>
```

A stroke is a line and the settings that should differ from the usual ones. The
line is points in px, in the order the hand draws them:

```js
{line: [[0, 0], [40, -8], [90, 5]], brush: 'round', size: 8, colour: [62, 102, 130], press: [.2, 1, .4]}
```

All settings are under [Parameters](#parameters).

Ready-made shapes in `shapes.js`. Each gives a list of strokes, with its root or
middle at the origin:

| Shape | What it gives |
| --- | --- |
| `area(outline, random, {broad, ...})` | An area around some points. `broad` is the width of the brush. With `wet: true` it runs together with what was painted just before. |
| `star(size, random, {rays, ...})` | A dot, or a cross with `rays: 4`. |
| `glow(size, random, {colour, core, pigment})` | A glow, `size` px across. `core` is the colour in the middle. |
| `pool(size, random, {colour, ...})` | A pool, about `size` px across. |
| `cloud(size, random, {takes, ...})` | A cloud lifted out of what lies there. With `wet: true` only out of the last wash. |
| `plus(size, random, {...})` | A plus sign. With `lift: 'damp'` it is lifted instead of painted. |
| `leaf(size, random, {lobes, pale, dark, ...})` | A lobed leaf, like ivy. |
| `touch(size, random, {colour, dark, ...})` | A small leaf or a bud. |
| `stalk(line, random, {broad, colours, ...})` | A stem along a line. |
| `place(strokes, x, y, {turn, size})` | Moves, turns and scales strokes. `turn` is in degrees, clockwise. |

`turn` 0, 45, 90, 180 and 270. The brush is turned with the strokes, but the board is
not: wet paint still runs downwards.

![A small leaf turned five ways](img/turn.webp)

### Siblings

Two marks painted the same way should not look copied. A new `seed` alone changes
the tone, the holes, the edge and the drops, and the whole shape of a pool, but the
strokes go exactly the same way. `varies` lets the hand differ as well: how far it
goes and how much it bends, how hard it presses, how it holds the brush, and how
soon the paint runs out. Most of it shows towards the end of a stroke. A thin line
stays nearly the same.

```js
import {paint, siblings, toCanvas} from '../../static/js/brush/brush.js'
import {plus} from '../../static/js/brush/shapes.js'
import {createRandom} from '../../static/js/pen/random.js'

const strokes = plus(60, createRandom(4))
for (const one of siblings({seed: 1, strokes}, 8)) document.body.append(toCanvas(paint(one)))
```

`siblings(painting, many, varies)` gives the same painting with seeds in a row.
`varies` is 0.5 if left out, and above 0.7 a plus starts to look careless. Each
sibling is always the same picture, so save its seed to get it again. A stroke can
have a `varies` of its own, for example 0 for one that must not move.

Good to know:

- The order is the order of painting. Light on dark goes last, without `wet`.
- `random` chooses the shape and `seed` how the paint behaves. The same values
  always give the same picture.
- Add new strokes last. Chance follows a stroke's place in the list, so a new
  stroke in the middle changes all those after it.
- Do not pass settings that are `undefined`. They replace the usual values, and
  things break.
- `paint()` needs no browser. In Node it gives the pixels in `data`, with `w` and
  `h`. With nothing painted it gives `null`.
- Lifting comes after what it is lifted from. A stroke painted later is not touched.
- Large and wet paintings take time. A 600 px area takes about a second at double
  resolution, and a picture with several hundred strokes about ten.

## Using a painting on the site

Simplest is **Save PNG** and to add the image like any other. The colours are
exactly right on the site's paper, `#fff3e3`, and nearly right on other light
backgrounds. Save the JSON file too, so it can be changed later.

To paint it on the page, import `static/js/brush/brush.js` the same way as the
pen. Paint once and keep the canvas.

## The pictures here

`strips.mjs` paints them with the brush and writes them to `img/`, together with the
JSON files. It needs Python with Pillow, for the labels and to write webp.

```bash
node tools/brush/strips.mjs                 # all of them, some 20 seconds
node tools/brush/strips.mjs water damp      # only these
```

After a change to the engine, run it and look through them.

## Font licences

The brush contains nothing from others. The tool's headings and text use Cinzel
and Cormorant Garamond from `prototype/assets/`, where their licences are.

## The paintings on the site

Their settings, and how the family of small signs is built, are in
[families](families/README.md).
