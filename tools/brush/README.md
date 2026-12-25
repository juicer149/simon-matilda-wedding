# The watercolour brush

A brush in code, sibling of the [quill pen](../pen/README.md). It takes the lines
someone meant to draw and works out how a real brush would have painted them: the
tip trails behind, the hair spreads under pressure, the paint runs out, and where
the paper is wet it runs on. Nothing is filled in. A leaf is one stroke, and an
area is the brush going back and forth.

It is made for illustrations and small marks: flowers, leaves, vines, a plus. The
brush itself lives in `static/js/brush/`. The site shows pictures painted with it, but
never paints itself. This
folder is the tool.

- A painting as steps, trying values, and making siblings: [Steps](#a-painting-is-steps).
- Everything that can be set, with pictures: [Parameters](#parameters).
- What the water and the leaning board do, and how to use it:
  [The board](#the-board), [Techniques](#techniques) and
  [What it cannot do](#what-it-cannot-do).
- What real paper, water and paint do, with sources, and what is only set by eye:
  [PAPER.md](PAPER.md).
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
| The controls, to the left | Brush, size, what it holds, how wet the paper is, colour and everything else about the next stroke, or about the step that is chosen. The surface of the paper (Papperets yta), the board (Målarbrädan), the seed and how much the hand varies are for the whole painting. |
| Paint (Måla) | The canvas. Paint with mouse, finger or pen. The painting stays in the browser until you clear it. |
| Try values (Prova värden) | One setting of one step, in five values side by side. |
| Siblings (Syskon) | Numbered variants of the painting. Pick some and save them. |
| The steps (Stegen), to the right | What the painting is made of, in order. |
| Undo (Ångra) | Takes back whatever was done last, up to 80 times. |
| Add a sample (Lägg till ett prov) | Ready-made things to start from: a drop in water, leaf, vine, plus, glaze, night sky, pools, lifted paint, spatter, a large pale field and more. |
| Save PNG (Spara PNG) | The picture with a transparent background, three pixels per px. |
| Save JSON (Spara JSON), Open JSON (Öppna JSON) | The strokes and settings. Open the file again and the painting looks the same and can be continued. The files in [img/](img/) and [families/](families/README.md) can be opened too. |

Do not save a recipe from `families/paper/` over itself from the tool. It opens and
looks right, but Save JSON leaves out `unit`, `width` and `height`, which `recipe.mjs`
needs, and rounds to two decimals: a `pigment` of 0.172 becomes 0.17, and the picture
is no longer the same. A `size` over 40 becomes 40 already when a file is opened.

`proofs.html` shows a vine, eight siblings of four marks, and some plus signs at
real size and enlarged. Add `?ranka=5,8,13` for other vines.

## A painting is steps

First water, or thin paint, over a place. Then a small dab of another colour into it,
that spreads and mixes at its edge. Two samples show it: water first, then a drop of
paint (Vatten först, sedan en dutt färg), and paint first, then a dab of another
(Färg först, sedan en dutt av en annan). How far the dab goes depends on how long the
wash has stood, which is `rests` of the step before it, here 0, 0.5 and 1:

![A dab into water and into paint, at once and after some time](img/drop.webp)

The first of them with a short rest: [water-and-a-drop.json](img/water-and-a-drop.json).

**The list** says for each step what it does, with which brush, on what, and whether that
is wet or dry: "Wet into wet: mixes with steps 1–3". Steps that are wet at the same time
are one wash (Lavering). Choose a step, and

- the canvas shows the painting as it was right after it, or all of it with "Show the
  later steps too" (Visa även stegen som kommer efter);
- the controls show its settings and change them, and all that comes after is worked out
  again;
- the ring on the canvas moves it;
- what you paint becomes a new step right after it;
- "Take the step out" (Ta bort steget) removes it. The others stay as they are.

**Try values.** Choose a step and a setting. It is shown with five values, the
one it has among them, in the middle if there is room on both sides. Click one to take it, and go on from there. Finer and
rougher steps (Finare steg, Grövre steg) change how far apart they are, and a value that
changes nothing says so. A step can also be moved a little this way, or its colour turned.

**Siblings.** Numbered variants of the painting that is open. The number is the seed, so
each has another shore and another play of the paint, and the same number is always the
same picture. Beside that, chosen steps may be moved, made a little weaker or stronger, or
turned a little in colour. The small dabs are chosen from the start. Tick the ones you
like: each is saved as a file of its own (`name-5.json`), and the whole sheet can be
saved as a picture to show somebody. That is how the buttons on the site were made.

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
| Lean (Penselns lutning) | `lean` | 0–1 | 0.3, quill 0.45, rigger 0.05 | How far the brush is tipped over. Upright, the tip trails the hand and the angle hardly shows. Leaning, the tip keeps its angle. The flat brush does not use it. |
| Speed (Fart) | `speed` | 0–1 | 0.5 | A quick hand gives drier strokes with gaps along the hair. |
| | `flick` | true | false | The brush is lifted on the move and the stroke ends in a point. |
| Uneven edge (Ojämn kant) | `ragged` | 0–1 | 0.5 | How uneven the edges and the ends get, and the shore of a pool. 0 is calm. |
| Uneven ends (Ojämna ändar) | `ends` | 0–1, or `[first, last]` | as the sides | The same for the two ends of the stroke only. |

These are the tilt and the angle of the **brush**. The board has
[a lean of its own](#the-board), `board`, with its direction in the same degrees.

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

`ragged`:

![Ragged from 0 to 1](img/ragged.webp)

`ends`, for calm sides and torn ends, or the other way round:

![Ends that differ from the sides](img/ends.webp)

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
| | `strength` | a list, 0–3 each | none | How strong the paint is in even steps along the stroke, times `pigment`. `[1, 0]` fades to nothing. |
| Grain of the pigment (Pigmentets korn) | `grain` | 0–1 | 0.4 | How much it gathers in the hollows of the paper. A coarse one also gets less far on wet paper. |
| Spatter, this far (Stänk, så långt) | `spatter` | 0–300 px | 0 | Drops are shaken off along the line instead of a stroke, at most this far from it. `load` is how many, `size` how large. With `flick` they get tails, and with `into` half of them the second colour. |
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

`strength`:

![A stroke that fades](img/strength.webp)

`grain`, on cold pressed paper with much water:

![Grain from 0 to 1](img/grain.webp)

`spatter`:

![Spatter with small and large brushes](img/spatter.webp)

`colour` and `into`:

![One colour, and one that turns into another](img/colour.webp)

### The paper, and strokes that meet

| Parameter | In code | Range | Usual | What it does |
| --- | --- | --- | --- | --- |
| How wet the paper is (Hur blött papperet är) | `damp` | 0–1 | 0 | In the tool dry 0, damp 0.5 and wet 1, and any value under Try values. The first stroke of a wash decides for all of it. It is only how wet the paper is: which way the water runs is up to [the board](#the-board). |
| Wet into wet (Vått i vått) | `wet` | true | false | Painted into the stroke before while it is wet. With `lift`: lifts only from that wash. |
| Left wet afterwards (Får stå blött efteråt) | `rests` | 0–1 | 0 | How long the wash is left alone after the stroke. Meanwhile the water runs on and there gets less of it. At 1 it has nearly dried. |
| | `gap` | 0–20 px | 0 | How much paper is left towards what is already wet. Needs `wet`. |
| Always on in the tool | `dab` | true | false | A line that goes nowhere, `[[x, y]]`, is a press straight down, and a pool on wet paper. Without it the brush is laid on its side, as in older files. |

`damp`. The edge gets softer all along the stroke, and only on really wet paper does
the paint go far:

![Damp from 0 to 1](img/damp.webp)

`rests`, on a flat board and on one that leans. The paint evens out, the blooms go, more
runs down the board, and since it dries fastest along the edge, water comes there and
leaves its paint in a thin dark rim. See [Time](#time).

![A wash left alone for longer and longer, on a flat board and on one that leans](img/rests.webp)

### The whole painting

| Parameter | In code | Range | Usual | What it does |
| --- | --- | --- | --- | --- |
| Surface of the paper (Papperets yta) | `paper` | `'hot'`, `'cold'`, `'rough'` | `'cold'` | Hot pressed (Varmpressat), cold pressed (Kallpressat) or rough (Grovt). See [The surface](#the-surface). |
| | `paperSize` | 0.25–8 | 1 | Only in the file. For a painting made larger than it is shown: how many times larger. The surface becomes as much larger, so that its hollows are the size of the page's. |
| Seed (Frö) | `seed` | whole numbers, in the tool 1–999 | 1 | The same seed always gives the same picture. |
| The board (Målarbrädan) | `board: {way, much}` | `way` 0–360°, `much` 0–90° | flat: `{way: 90, much: 0}` | Which way the board leans, and how much. See [The board](#the-board). |
| How differently the hand does it (Hur olika handen gör för varje frö) | `varies` | 0–1 | 0 | At 0 a new seed changes the paint but not the strokes. See [Siblings](#siblings). |

Any parameter written beside `seed`, and not in a stroke, counts for all strokes that
do not say otherwise. So a stroke can have a `board` of its own as well: that is how the
board leans from that stroke on, until one that says something else. The controls for the
board in the tool do not reach such a stroke.

Six seeds, with `varies` 0, 0.5 and 1:

![Six seeds with varies 0, 0.5 and 1](img/varies.webp)

- **A touch** without dragging sets the brush straight down. On dry paper it leaves
  a print: round with no lean, like a small leaf with much. On wet paper it leaves a
  pool. In covering paint it leaves a glow there instead.

## The surface

Paper has hills and hollows. Wet paint runs down into the hollows and leaves its pigment
there. A dry brush only reaches the hills.

- **Hot pressed** is smooth and drinks little. Even fields, whole strokes and a crisp edge.
  Everything the water did shows.
- **Cold pressed** is the usual one: a fine grain, and edges that are frayed, most on the side
  of the belly. A thin line gets uneven.
- **Rough** has deep hollows farther apart. Spots of pigment in a wash, white specks in a
  dry stroke, and thin lines that break up.

A low `ragged` calms the edge on all of them, but only hot pressed gives a clean one. On damp
paper no edge is frayed.

![The same strokes and washes on the three papers](img/paper.webp)

It is one word for the whole painting: `{"seed": 5, "paper": "hot", "strokes": [...]}`. How
much of the grain is seen also goes with `water` and `grain`. For a quiet grain in a pale
wash: cold pressed and `grain` 0.2 to 0.4. For text to be read on, hot pressed.

The hollows have their real size, also when a mark is painted large to be shown small. Then
the grain gets smaller as well.

## Paper and water

- **Dry paper** (torrt) gives sharp edges with a thin darker rim. Inside them the
  paint runs, if there is water in the brush.
- **Damp paper** (fuktigt) gives a soft edge all around, and the paint creeps a short
  way out. From 0.1, where the edge is hardly softened, to 0.7.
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

## The board

Water that is wet enough runs, takes the paint along, and stops at dry paper. That is
worked out and not drawn. The board says which way is down:

```js
{seed: 5, board: {way: 135, much: 20}, strokes: [...]}
```

| | Unit | Means |
| --- | --- | --- |
| `way` | degrees, 0 to 360 | The way the water runs, which is where the low side of the board is, seen from above: 0 right, 90 down, 180 left, 270 up. The same as `angle`. Any direction will do, not only those four. |
| `much` | degrees, 0 to 90 | How much the board leans: 0 is flat on the table and 90 is upright. |

In the tool, push the ball in the ring the way the water is to run, or use the two
sliders. In the middle the board is flat. The ring is finer near the middle. All of the
painting follows, also what is already painted.

Eight ways, with `much` 20:

![The same wet strokes with the board leaning in eight directions](img/way.webp)

`much` from 0 to 90:

![The same wet strokes on a flat board and on one that leans more and more](img/much.webp)

- **10 to 20 is a good start** for a wash: one side gets a little darker and the other
  paler. From 40 the paint gathers in a dark band along the low side and leaves the rest
  pale.
- **The board and the paper are two different things.** A flat board can have soaked
  paper: the paint spreads as far on all sides. A steep one can have dry paper: the
  paint runs, but stays inside what the brush has wetted.
- **What runs is water**, so it takes water in the brush, or on the paper. Half as much
  leaves most of the paint where it was.

![Dry, damp and wet paper on a board that is flat, leans 20 and leans 60 degrees](img/board-damp.webp)

`water` 0.25 to 1 in the brush, on dry paper and with `much` 40:

![More water in the brush, and more of the paint runs](img/board-water.webp)

**When the bead breaks.** From some 40 degrees, with `water` near 1 and on dry paper, what
gathers along the low side gets too heavy. It breaks there and runs down in streaks. At 30
it holds. Use less water, or lean the board less, for a calm edge:

![A wet wash on a board at 30, 45, 60 and 90 degrees](img/bead.webp)

How much of the paint lies in the lowest fifth of a wash of three strokes on dry, cold
pressed paper, 62 px high, on the whole of six seeds. An even one has 20. After the plus is
what has run out below it:

| `much` | `water` 0.5 | `water` 0.85 | `water` 1 |
| --- | --- | --- | --- |
| 0 | 19 % | 21 % | 21 % |
| 5 | 20 % | 24 % | 25 % |
| 10 | 21 % | 28 % | 29 % |
| 20 | 22 % | 36 % | 39 % |
| 40 | 27 % | 51 + 2 % | 55 + 4 % |
| 60 | 31 + 1 % | 56 + 9 % | 58 + 11 % |
| 90 | 33 + 3 % | 57 + 12 % | 58 + 14 % |

**What the degrees are.** The push goes with the sine of `much`, as the weight of the
water does. How strong it is at a given angle was chosen by eye and not measured on real
paper, so 20 is what looks like a board that leans 20 degrees.

**How exact the direction is.** The water goes from cell to cell, across and down, but
that does not show: with the board at sixteen directions the paint went as far along
the diagonals as along the sides. On wet paper it went within 4° of what was asked. In
a wash or a pool the uneven shore turns it a little: some 3° as a rule and 8° at most.

## Time

A wash is wet from its first stroke to its last, and the water runs a little after each.
`rests` leaves it alone for longer after a stroke: 0.3 is a moment, and at 1 it has nearly
dried. After the last stroke it is how long it takes to dry. It is not minutes, but a part
of the way to dry.

- **After the last stroke** it gives an edge: the paint that is still loose goes there
  with the water. With `water` 0.85 the lowest fifth of the wash above had, for `rests`
  0, 0.25, 0.5, 0.75 and 1, 36, 38, 40, 40 and 41 % at 20 degrees and 51, 53, 55, 55 and
  56 % at 40. On a flat board it stayed at 20.
- **Between two strokes** it decides how far the next one goes: at once it spreads and
  mixes, later it stays where it was put.
- **Before clean water**, or paint that is wetter than what lies there, it gives a bloom:
  the new water pushes the paint before it and leaves it in a jagged line. On a wash that is
  still flooded there is none. Without `rests` clean water waits a moment by itself.

![A drop of water after a short rest and after long ones, and on the three papers](img/bloom.webp)

The higher a field is, the less of it reaches the edge: at 20 degrees and `rests` 1, 42 %
was in the lowest fifth when it was 36 px high, 41 % at 100 px and 39 % at 160.

## The shore of a pool

A dab on wet paper runs out to a shore. On a board that leans, the pool is a little
longer that way, and the paint gathers along its low side. The thin dark line of a
pool is laid on top: it follows how much paint lies there. Its strength comes from `water` in the first dab, and it is stronger
in some places than others:

![The shore with water 0.2, 0.6 and 1 in the first dab](img/shore.webp)

## Techniques

All of them are made of the parameters above and nothing else. The files named here
can be opened in the tool.

### Paint that gathers along an edge

1. Lean the board towards that edge, some 20 degrees.
2. Clean water over the field, twice for a smoother one.
3. Paint into it, wet into wet, and leave it to dry: `rests` 0.5 to 1.

By hand in the tool: lean the board, choose Water (Vatten) and paint the field. The tool
ticks wet into wet by itself. Then choose paint, and set Left wet afterwards.

```json
{"seed": 5, "board": {"way": 90, "much": 20}, "strokes": [
  {"brush": "flat", "size": 10.57, "angle": 0, "water": 1, "pigment": 0, "load": 2, "release": 0.05, "speed": 0.2, "wet": true, "line": [[-146, 0], [0, 1], [146, 0]]},
  {"brush": "flat", "size": 10.57, "angle": 0, "water": 1, "pigment": 0, "load": 2, "release": 0.05, "speed": 0.2, "wet": true, "line": [[-146, 0], [0, 1], [146, 0]]},
  {"size": 3.08, "lean": 0, "water": 0.9, "pigment": 0.45, "load": 1.4, "release": 0.15, "colour": [62, 102, 130], "wet": true, "line": [[-124, 0], [0, 1], [124, 0]], "rests": 1}
]}
```

[pooled-edge.json](img/pooled-edge.json). For another edge change `way`, and nothing else.
Along two edges at once: a corner, for example 45.

![The same field with the paint along its lower edge and along its upper one](img/edge.webp)

Where the paint begins matters as well: laid near the edge, more of it gets there.

### A dark rim and a light middle

1. A shape of clean water, and let it sink in a moment: `rests` 0.35.
2. Paint along the inside of its edge, uneven pressure, `water` 0.5.
3. Clean water in the middle, in two drops beside each other. It pushes the paint out.
4. Leave it to dry: `rests` 0.8.

![A shape with a dark rim and a light middle on the three papers](img/rimmed.webp)

[dark-rim.json](img/dark-rim.json). More paint than `pigment` 0.7 fills the middle as well.

### A field with a line below, and nothing else

For something to write on. Two strokes: clean water with a calm edge, and a thin line of
paint low in it. The board leans 35 degrees, and it is left until it has nearly dried, so
the paint gathers in an even line along the lower edge. What makes the rest quiet:

- `ragged` 0.15 on the water, or the lower edge gets teeth.
- The paint begins and ends some 28 px inside the water, and is pressed lightly there. So
  the ends fade away, and one does not see that the flat brush cut the water straight.
- No paint reaches the top, so there is no edge to see there.
- A clear yellow such as `[222, 178, 104]`. A brown one gets muddy where it gathers.

[field-with-a-line.json](img/field-with-a-line.json). For ends that are soft in
themselves, take the round brush for the water and `damp` 0.1.

### Graded, and one colour into another

One stroke back and forth over the area, wet, with a brush that runs out (`release`),
or that turns into a second colour (`into`). The rows run together. On a board that leans
some of the paint gathers along the low side.

```json
{"seed": 5, "strokes": [
  {"size": 9.25, "lean": 0, "water": 1, "load": 1.6, "press": [1, 1], "speed": 0.3, "colour": [62, 102, 130], "pigment": 0.7, "release": 0.9,
   "line": [[-111.6, -33.6], [111.6, -33.6], [111.6, -16.8], [-111.6, -16.8], [-111.6, 0], [111.6, 0], [111.6, 16.8], [-111.6, 16.8], [-111.6, 33.6], [111.6, 33.6]]}
]}
```

[graded.json](img/graded.json). For the second colour, `"into": [104, 124, 84]`,
`"load": 2`, `"release": 0.05` and `"pigment": 0.5`:
[one-colour-into-another.json](img/one-colour-into-another.json). For a surface that is
even, `release` 0.05 and no `into`. Turn the line round to begin at the bottom.

A stroke for each row, each with less `pigment` and all of them wet, gives a grade
that goes further, down to nothing.

![One stroke on a flat board and on one that leans, a stroke for each row, into, several colours and a dry brush](img/washes.webp)

### Several colours

Water over the area first, then a very pale coat, then broad short strokes of the
colours beside each other, everything wet, and a moment to run together:
[variegated.json](img/variegated.json).
Colours that overlap run together. Those with space between them stay patches.

### A light, dry scrub

The flat brush with little on it, quick and not wet into wet: `load` 0.5, `water` 0.25,
`speed` 0.85, and `press` `[0.6, 1, 0.8, 0.5]`. A few strokes that overlap a little:
[dry-brush.json](img/dry-brush.json).

### A large, pale field

For a background: `veil()` in `shapes.js`, or the sample Ett stort ljust fält, med blommor.
It wets the paper with large dabs, lays thin paint towards one side, leaves it to dry, and
drops water in it if `blooms` is more than 0. One side gets a hard edge and the other is
lost in the white.

```js
veil(300, 260, random, {colour: [238, 208, 200], pigment: .2, blooms: 1})
```

Three washes of a whole phone page, 390 by 844 px, made of such fields, a few strokes and
spatter: [rose.json](pages/rose.json), [sky.json](pages/sky.json) and
[cream.json](pages/cream.json). Here on white, `paper: [255, 255, 255]` to `paint()`:

![A page in cream, one in rose and one in sky and sage](img/pages.webp)

- `pigment` 0.1 to 0.3. Text on it needs its contrast checked against the darkest place,
  which is a rim and not the field.
- The origin is in the middle of the page. Fields may go outside it, and are cut there.
- At two pixels to a px they took 5 to 8 seconds in Chrome and at three 7 to 14. So paint
  once and save the image.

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

Four uses. In the first three the board leans, the paint is laid low, and it is left to
dry:

![A pool for a word, a pool whose shore is a line, a field with a line below, and two lines](img/uses.webp)

| Picture | How | File |
| --- | --- | --- |
| A pool to put a word on | Dabs with a brush of 12 px and `water` 0.7, a pale broad stroke, a narrow one low | [pool-for-a-word.json](img/pool-for-a-word.json) |
| A pool whose shore is a line | Dabs with a brush of 7 px, one narrow stroke low. The top fades away | [field-with-a-shore.json](img/field-with-a-shore.json) |
| [A field with a line below](#a-field-with-a-line-below-and-nothing-else) | Water with the flat brush, one narrow stroke low | [field-with-a-line.json](img/field-with-a-line.json) |
| Lines, one with a third less paint | The rigger, the same stroke and seed, `pigment` 0.42 and 0.27 | |

### Alike, but not the same

For several of a kind, give each a seed of its own and a `varies` of 0.3 to 0.5, see
[Siblings](#siblings). A pool gets a new shore from the seed alone.

### Colour from one side of a page

The backgrounds of the site are not made with `veil()` but with many short, bent
strokes, all wet, after clean water on the side where the colour is to be lost. Two or
three such washes on top of each other, each dry before the next:

```js
// Along a line of points, broad px to each side. lost: the side that fades, 1 to the
// right of the way the line goes, -1 to the left. many: how many strokes of paint.
function wash(points, random, {colours, pigment = .05, broad = 150, lost = 1, many = 16, size = [16, 40], long = 200}) {
  const strokes = [], between = random.between
  const lay = (t, off, more) => {
    const at = Math.min(points.length - 1.001, t * (points.length - 1)), i = Math.floor(at), [a, b] = [points[i], points[i + 1]]
    const way = Math.atan2(b[1] - a[1], b[0] - a[0]), turn = way + between(-.7, .7), half = long * between(.25, .75), bow = half * between(-.6, .6)
    const x = a[0] + (b[0] - a[0]) * (at - i) - Math.sin(way) * off, y = a[1] + (b[1] - a[1]) * (at - i) + Math.cos(way) * off
    const point = (along, aside) => [x + Math.cos(turn) * along - Math.sin(turn) * aside, y + Math.sin(turn) * along + Math.cos(turn) * aside]
    strokes.push({brush: 'quill', lean: 0, water: 1, load: 2, release: .05, ragged: .9, press: [.7, 1, .75], size: between(...size), ...more, line: [point(-half, 0), point(0, bow), point(half, 0)], ...strokes.length && {wet: true}})
  }
  for (let i = 0; i < many * .7; i++) lay((i + random()) / (many * .7), lost * broad * between(.95, 1.35), {pigment: 0})
  for (let i = 0; i < many; i++) lay((i + random()) / many, broad * (between(-.75, .75) - lost * .35), {pigment: pigment * between(.6, 1.4), colour: colours[Math.floor(random() * colours.length)]})
  return strokes
}
```

The code is a tidied form of what was used: it gives the same kind of painting, not the
site's pictures again. The page's background is painted by `families/paper/sky.mjs`.

- **Enough strokes, or there are bare islets with a hard shore.** Along 1200 px, one
  stroke per 75 px left gaps in the middle of the paint for 6 seeds of 6, one per 50 px
  for 5, and one per 33 px for none. Towards the outer side some may still come: look,
  and take another seed.
- Let the line go past the picture on both sides, so that no wash ends inside it.
- `paper: 'cold'`, `grain` .15. The colours are `[224, 154, 136]`, `[238, 198, 152]`
  and `[226, 186, 124]`.

## What it cannot do

- **Water stays where it is wet**, but for a bead that breaks on a steep board. On a flat
  one, a puddle never gets so full that it goes out over dry paper.
- **The paper is flat.** It has hills and hollows for the paint but no light falls on them,
  and it does not buckle when it gets wet. On the site `surface.avif` adds the light,
  see [families/README.md](families/README.md).
- **How far it runs** goes with the size of the brush, `rests` and the number of strokes,
  and not with real minutes or millimetres. In a large field the paint gets a smaller part
  of the way across.
- **A bloom looks much the same** whether the wash has stood for a short or a long time,
  most of all in a small one. Its jagged line is partly drawn.
- **Rows show at the sides.** Where strokes end beside each other the side of the wash
  bulges. With `water` 0.8 or more and little `ragged` the water closes most of the
  notches, but not all, and least with broad brushes. One broad stroke, or one that goes back and forth, is calmer.
- **Water, grain, damp, ragged and cover** have one value for a whole stroke. Along a stroke
  only the pressure, the angle, the strength and the colour change, and the paint runs out. For
  anything else, several strokes wet into wet.
- **The shore** of a pool is uneven and up to chance. It cannot be drawn exactly, only
  built closer with smaller dabs.
- **Wet into wet** reaches the wash painted just before, and no older one.
- **Pigments differ in one thing**, `grain`. None stains more or lifts more easily than
  another.
- **The shore of a pool** is decided when the dab is set down, and so is how much longer it
  is down the board. The water that comes later does not move it.
- **In the tool** there is no `press`, `strength`, `flick`, `gap` or list of angles, `ends` is
  one number, and the controls have only dry, damp and wet, and whole sizes. A JSON file that has them keeps them.

What could be done about some of it is in [NEXT.md](NEXT.md).

## Recipes

| You want | Try |
| --- | --- |
| A background | [A large, pale field](#a-large-pale-field), or [colour from one side of a page](#colour-from-one-side-of-a-page) |
| Mist, sky | Wet paper, or an area of water with paint in it |
| An even surface | Water 0.75 or more, several strokes into each other, wet into wet. Or [one stroke](#graded-and-one-colour-into-another) |
| Colours that bloom into each other | [Water or thin paint, and then a dab](#a-painting-is-steps) |
| A calm edge | `ragged` 0 to 0.2 and `water` 0.9 or more |
| A darker edge or corner | [Paint that gathers](#paint-that-gathers-along-an-edge), with the board leaning that way |
| Dry brush | Paint on the brush 0.3–0.6, water 0.1, speed 0.8 or more. Rough paper for more holes |
| A stroke that fades away | `strength` `[1, 0]` |
| Fine spatter | `spatter` 60 to 150 with a small brush, `load` 0.3 to 1 |
| Pigment that shows its grain | Rough paper, `grain` 0.8, `water` 0.9 |
| A glaze | Pigment 0.3, and wet into wet unticked between layers |
| A broad stroke with the side | Lean 0.9 and an angle across the stroke |
| A ragged edge on an area | `ragged` 1 and `water` under 0.6, or small short touches along the edge, wet into wet |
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
| `veil(w, h, random, {colour, blooms, way, ...})` | A large pale field with one hard side, about `w` by `h` px. `way` is where that side is, in radians. |
| `cloud(size, random, {takes, ...})` | A cloud lifted out of what lies there. With `wet: true` only out of the last wash. |
| `plus(size, random, {...})` | A plus sign. With `lift: 'damp'` it is lifted instead of painted. |
| `leaf(size, random, {lobes, pale, dark, ...})` | A lobed leaf, like ivy. |
| `touch(size, random, {colour, dark, ...})` | A small leaf or a bud. |
| `stalk(line, random, {broad, colours, ...})` | A stem along a line. |
| `place(strokes, x, y, {turn, size})` | Moves, turns and scales strokes. `turn` is in degrees, clockwise. |

`turn` 0, 45, 90, 180 and 270. The brush is turned with the strokes, but the board is
not: add as much to its `way` if it is to follow.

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
- Chance follows a stroke's place in the list, so a new stroke in the middle changes all
  those after it. To prevent that, give those after it their old place as `nth`, counted
  from 0, and the new one a number nobody has. The tool does so by itself, and
  `insert()` and `remove()` in `steps.js` do it for a list of strokes.
- Do not pass settings that are `undefined`. They replace the usual values, and
  things break.
- `paint()` needs no browser. In Node it gives the pixels in `data`, with `w` and
  `h`. With nothing painted it gives `null`.
- Lifting comes after what it is lifted from. A stroke painted later is not touched.
- Large and wet paintings take time. A 600 px area takes about a second at double
  resolution, and a picture with several hundred strokes about ten.

## Using a painting on the site

Simplest is **Save PNG** and to add the image like any other. The colours are
exactly right on `#fff3e3` and nearly right on other light backgrounds. For the
guests' pages, `#fefbf5`, give `paint()` `paper: [254, 251, 245]`, or paint on white
and multiply. Save the JSON file too, so it can be changed later.

To paint it on the page, import `static/js/brush/brush.js` the same way as the
pen. Paint once and keep the canvas.

## The pictures here

`strips.mjs` paints them with the brush and writes them to `img/`, together with the
JSON files. It needs Python with Pillow, for the labels and to write webp.

```bash
node tools/brush/strips.mjs                 # all of them, half a minute or more
node tools/brush/strips.mjs water damp      # only these
```

After a change to the engine, run it and look through them.

## Tests

```bash
node --test tools/brush/brush.test.mjs
```

They paint every example, every file directly in `families/` (not `families/paper/`, so
not what the site shows now) and every file in `pages/`, and compare them with
`hashes.json`, so that no painting changes by accident. They also check what the water
does: that the paint goes the way the board leans, diagonals too, that none is lost, that
the dark band is even, that it creeps out evenly on damp paper, and what time does. The paper: that grain and holes
go from hot pressed to rough, that wet paint lies in the hollows and dry paint on the hills,
that a rim takes its paint from the wash, and when blooms and streaks come. And
the tool: that taking out a step leaves the others as they were, that only the step one
tries values on is changed, and that a sibling's number always gives the same picture. When a change is meant to be seen, look
at the paintings first, and then write the hashes again:

```bash
WRITE=1 node --test tools/brush/brush.test.mjs
```

## Font licences

The brush contains nothing from others. The tool's headings and text use Cinzel
and Cormorant Garamond from `prototype/assets/`, where their licences are.

## The paintings on the site

Their settings, and how the family of small signs is built, are in
[families](families/README.md).
