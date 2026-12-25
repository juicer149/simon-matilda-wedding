# How the brush is built

Plain JavaScript modules, no dependencies, no build step. It is in two parts: the
engine in `static/js/brush/`, and the tool in `tools/brush/` that imports it. The
engine never imports anything from here. It borrows the hand's movement and the
seeded chance from the quill (`static/js/pen/hand.js` and `random.js`).

What could be better, and where, is in [NEXT.md](NEXT.md). What rests on a source and
what on the eye is in [PAPER.md](PAPER.md).

## From a line to dry paint

```text
painting     {seed, strokes: [{line, brush, size, water, ...}]}    plain JSON
  |  washes()   strokes that are wet together                      brush.js
  v
hand         every .7 px: where the belly and the tip are, how     hand.js: travel()
  |          far the hair has spread, what it leaves; and where
  |          a drop is left behind
  v
mark         for every pixel: how far outside the mark it is,      mark.js: trace()
  |          and which step was the last to touch it
  v
wash         edge, holes, tone and grain, a number a pixel,        wash.js: dry(), lay()
  |  ^          over the hills and hollows of the paper              paper.js: reliefOf()
  v  |
water        on a coarse grid: what runs, how far, and where       water.js: pond()
  |          it stops. Then back into the pixels                   wash.js: settle()
  v
sheet        the washes on top of each other: what they take       brush.js: stack(), add()
  |          from the light, and what they give back
  |          (a wash that lifts makes that less instead: lift.js)
  |  develop()                                                     pigment.js
  v
pixels       with an opacity: a canvas or a PNG
```

`paint(painting, {scale, paper})` does all of it and gives
`{left, top, width, height, w, h, data}`: where it lies in px, and its pixels. It
needs no browser. `toCanvas()` puts that on a canvas.

A dried wash is `{left, top, w, h, taken, given, wet}`, in pixels. `taken` is three
fields, for red, green and blue. `given` is three more, or null when nothing in the
wash covers. `wet` is where the strokes have been.

The settings of a stroke are listed at the top of `brush.js`, the brushes in
`kinds.js`. A setting at the top of the painting counts for all of its strokes.

## The brush

- **One stroke is one shape.** Nothing is filled. A leaf is the brush set down,
  pressed and lifted, and `area()` goes along an outline and then across it.
  `press` says how hard, at even steps along the line.
- **Belly and tip.** The belly follows the line and the tip is dragged behind it
  like a trailer. So a stroke begins in a point, cuts its corners, and turns over
  in a bend. With `lean` the tip is pulled back to where it is held.
- **Slow hair.** It takes a while to spread and a longer while to gather again:
  `open` and `close` in `kinds.js`.
- **Twisting.** `angle` can be a list, at even steps along the line, and `twist`
  rolls the brush a number of degrees to 100 px. Only a brush that leans shows it.
- **The last touch counts.** A spot keeps what the brush left as it went off it.
  Therefore borders between tones have the shape of the brush.
- **The flat brush** has an edge instead of a belly and a tip.
- **A recorded line** has `[x, y, ms, pressed, lean, held]` in each point, the last
  three only from a stylus. The speed of the hand and its rests come from there.
- **A touch.** A line shorter than a quarter of the brush is one press. With `dab`
  the belly comes straight down where the line is, and the tip shows beside it only
  as much as the brush leans. Without it the tip is set down and the belly laid
  beside it, a long print; that is how files from before `dab` are painted. The tool
  sets `dab` on every stroke, and it only counts for those that go nowhere.

## The paint

What the brush does is a model of what is seen. What the water does is a small
simulation, since how far paint travels cannot be drawn beforehand.

- **It runs out.** Pigment leaves quickly at first and then slower, holes come
  late. `load`, `release`, `speed` and pressure all count.
- **Dry hair** is in locks. The holes follow the hair (`lane` and `lock` in
  `lay()`), many times as long as they are broad, and the paper frays them.
- **Edges.** The side of the tip is sharp, the side of the heel is rough. A wash
  dries with a thin rim around all of it, not around each of its strokes.
- **Drops** are left where the brush is lifted, now and then where it is set down,
  and where a hand rested. Nowhere else, and torn: a round one reads as a stamp.
- **Colour.** A pigment takes away light (Beer and Lambert's law). Two washes add
  what they take, so glazes darken as they do on paper.
- **Paint that covers** (`cover`) takes light away as well and gives some back in
  its own colour: `given`, beside `taken`. The paints of one wash are mixed. A wash
  on top dims what was given back below it, so with such paint the order counts, and
  a wash can no longer be taken off a sheet by subtracting it.
- **Light.** On wet paper paint that covers floats instead of sinking in, so there
  is no dark middle and no edge: that is a glow. It covers best on what has dried;
  in a dark wash that is still wet it mixes.

## The paper

`paper.js` makes a table of 512 by 512 heights for each of the three, from chance that is
softened and has all that is broad taken away: pebbles of about one size and no direction.
-1 is a hill and 1 is a hollow. The table lies a little turned, so one does not see where it
begins again. `deepIn()` gives the height at a place in px, and `reliefOf()` for each pixel
of a sheet. The paper belongs to the painting, and a wash takes it from its first stroke.

Everything reads the same heights:

- **Edges** on dry paper are pushed out and in by it: `fraysOf()`, most on the side of the belly.
  Where the skin of the water has closed a notch, `fill()` gives the new edge the same teeth.
- **A broad brush** swings more at its edge, and further than the 3 px inside it that
  `trace()` knows by itself. `swings()` says how far, and `trace()` then goes as deep. Without
  that there come teeth and holes behind the edge.
- **Holes** in a dry stroke come in the hollows first (`skips`), and there are fewer of them the smoother the paper is (`touches`). What little a dry brush
  leaves lies on the hills, and `grain` in `lay()` changes sign with the water for that.
- **Water** runs more easily along hollows (`eases` in `pond()`), until it stands so high
  that it covers the hills (`over`).
- **Grain** comes when the wash is laid out in pixels: `hollow` in `settle()`. It goes with
  the depth of the hollow, `grain` of the paint, and `stood`: how deep the water was, times
  how long. It is a formula. No pigment moves within a cell.
- **Fingers** in a soft edge follow it (`drawn()`), and so do the hollows a lift leaves
  (`takeOff()`).

## The water

`pond()` is a grid of cells, 1 to 3.5 px wide and up to 8.5 for a glow, and coarser
if the wash is very large (`room()` in `wash.js`). Each cell knows how much of it is
wet, how high the water stands, and for each colour how much is loose in the water
and how much has sunk into the paper.

- Every wash has one, also a single stroke on dry paper. Then there is nowhere to go but
  inside the stroke, and that is where a rim and a leaning board show.
- Neighbours even out how **deep** their water is, the easier the wetter both are, and
  take the paint along. Paint evens out by how strong it is, not by how much there is. A
  cell at the edge is only partly on wet paper (`paper`), and by depth it holds as much
  less of both. Nothing goes out on dry paper, so there the edge is that of the pixels.
- **A bead** stands up by its own skin, but not as high as one likes: over `BEAD` it wants
  to get broader instead (`bulge()`). Together with the depth that gives an even dark band
  along a low edge. Before, each cell filled up as it could and the band came out in lumps.
- **The skin** closes notches as well: `fill()` in `wash.js`. What is wet is let out some
  way and drawn in again, and what was closed on the way stays wet. Wet paper never gets
  dry by it, as the edge of real water stays where it is. How far goes with the water, the
  breadth of the brush, up to 24 px, and `ragged`. Not in a wash with a `gap`, where the notches are the point.
- **The board leans** as `board: {way, much}` of each stroke says, and usually that comes
  from the painting. `slope()` in `water.js` makes it two numbers, across and down:
  `sin(much) / 3` times the cosine and the sine of `way`. `flow()` adds the one for its
  direction to the difference in water between a cell and the next. The unit is the water
  that a wet brush leaves, so at 20 degrees it comes to rest when each cell holds .11 more
  than the one above it. Two numbers are enough for any direction: a slope is a vector.
- **Two kinds of flow** meet there. By itself the water finds its way through the hollows
  of the paper (`free`), and that differs up to twelve times from cell to cell. What its
  weight takes along feels only a twelfth of that (`falls`). With all of it, the water
  stood still in the slow cells and a wash on a leaning board came out in spots. It goes
  with the depth, most of it with the square (`thick()`): a thin film clings to the paper
  and leaves a paler and paler tone, and no front that comes down the board.
- **A bead that breaks** (`breaks()` in `wash.js`). After the last stroke, and before a rest,
  it looks along the low side for cells that hold more than `HOLDS` allows for that slope.
  A thin one holds however steep it is (`THIN`).
  From the heaviest ones a way is laid out down over dry paper, and only made wet: the grid
  then lets the water and the paint run into it. So a streak takes its paint from the wash.
  Only on dry paper, and `room()` makes place for it.
- **Room for paint.** Over `FULL` a cell takes in less and less (`room()` in `water.js`), so
  what comes later stops beside it. A strong colour gets a broader rim and not a black one.
- **Every other row** can get more than the ones beside it on a steep board, since the
  cells take turns. `unrow()` evens out that pattern and nothing else.
- **What more follows the board**, all of it from the same two numbers: how much longer a
  pool is that way (`HANGS`, `shore()` in `wash.js`), and how much more room the grid gets
  there (`RUNS`, `room()`). The grid is closed at its end, so with too
  little room paint would pile up there. The tests look for that.
- **The dark rims** in `settle()` and `dried()` know nothing of the board. They are a factor
  on the paint that lies there, so they are darker where it has gathered. Afterwards all of
  the wash is made as much paler as they added (`laid / dries`): a rim is moved and not new.
- **While the hand moves** (`HASTE`) there are a third of the steps and the cells are
  larger by the root of three. The slope is made larger by as much, or the paint would not
  get as far as in the finished one.
- **`damp`**, the paper, from dry to soaked (`moist()`): damp paper holds a little water
  everywhere, in some parts more than in others. In the pixels the edge of the brush
  fades over a px or two, and the dark rim goes. The first stroke of a wash decides for all of it. Damp paper
  holds some of the paint at once, which gives a dark middle in a pale halo.
- **Plain water** is a stroke with `pigment: 0`. Paint that is dropped into it
  floats, and is let go of later. If the water comes after the paint it loosens it
  and pushes it before it.
- **A bloom.** `standing()` measures how wet the wash is where the next stroke goes, and
  `late` in `dry()` says how much of a bloom that gives: none when it is flooded, and none if
  the new stroke is no wetter, and none for a line under 5 px. The new water is followed by a paint nobody sees (`FRESH`), that
  only goes with the water. Where it stopped some paint stays in the paper (`stay()`), and
  `settle()` draws the jagged front, finer than the grid could.
- **Time** is steps. The water runs some after each stroke, most after the last, and 24
  with loosening after one of clean water. `rests` adds up to `RESTS` more: first the paint
  evens out, then there is less water, that runs on without mixing, and dries a little
  faster beside dry paper (`RINGS`). So more comes there and leaves its paint: that is
  the rim, and it is not drawn. All of the wash gets that time, and it runs with the board
  of the stroke just painted, so the board can be tipped while the wash is wet.
- **A pool.** A `dab` on wet paper does not wet all of the paper but a place with a
  shore: `shore()` in `wash.js` gives how far inside it each pixel is. More paint
  stays loose and more water comes with it, so it runs outwards, and `dried()` lays
  the dark line along the shore. That line is drawn: a factor on the paint that lies
  there, not paint carried out as the edge dries. Dabs in one wash share a shore. Paint
  that covers gets no pool, or it could not glow.
- **The same colour** on top of itself while wet evens out (`had` in `lay()`), so an
  area can be gone over in rows. Another colour is added and mixes.
- `settle()` in `wash.js` brings the grid back to pixels. It looks a little to the
  side, along the threads of the paper: that makes the fingers in a soft edge.

## Spatter

`drops()` in `spatter.js` gives points around the line instead of along it, each as large as
its drop, and `lay()` sets them down one by one (`patch()`), since `trace()` would join them.
They are not closed by the skin and make no pool. All else is as for a stroke, so on damp
paper they go soft and on dry they get a rim.

## Lifting

`takeOff()` in `lift.js` goes over the mark of a stroke and gives for each pixel how
much of the paint is left: 1 for all of it, a little more where some was pushed
aside. The three ways differ in their edge, and in what they leave in the hollows of
the paper. A brush that lifts is a brush with paint seen backwards: what it would
have left is how much it can still take up.

- **From what is dry** it is a wash of its own, `{left, top, w, h, keeps}`. `add()`
  multiplies the sheet by it, so all layers get thinner together. Therefore it
  cannot be subtracted again either.
- **Out of a wash that is wet** (`wet: true`) it happens inside that wash, in its
  place among the strokes: `suck()` in `wash.js` takes the paint and the water from
  the grid, and a little runs back. The grid is too coarse for the grain, so
  `touched` keeps that in pixels.

## Chance and size

All chance comes from the seed. A stroke's own is the seed of the painting and its
place in the list, so adding one last changes none of those before it, and adding
one in the middle changes all after it. A stroke with `nth` has the chance of that place
instead of its own. That is how the tool puts steps in and takes them out (`steps.js`). The paper itself is the same for every
painting. A `varies` above 0 lets the seed into the hand as well: `again.js` bends the
line and changes the load, the pressure and the angle before the stroke is painted.
It has a chance of its own, so with 0 nothing at all is changed. Changing the order of
the random calls, or a constant in the paint, gives
every saved painting a new look. The tests say so (`brush.test.mjs`), and `strips.mjs`
paints the README's pictures again, so they show it too.

Sizes are in px and not in pixels, so another `scale` gives the same picture,
sharper. One px is a CSS px, 0.26 mm, and the paper is made for that. The paper and its grain do not grow with the brush. A small mark
therefore looks more painted when it is made large and shown small.

## The engine, `static/js/brush/`

| Module | Does |
| --- | --- |
| `brush.js` | The painting, its settings (`BRUSH`), washes on top of each other |
| `kinds.js` | The four brushes and their sizes, and `sizeFor()` |
| `hand.js` | The brush in the hand |
| `again.js` | The same stroke another time, not quite alike (`varies`) |
| `mark.js` | Where the brush has been |
| `wash.js` | One wash: what the strokes leave, and how it dries |
| `water.js` | Water on the paper, and the paint in it |
| `lift.js` | Taking paint off: how much is left of it |
| `pigment.js` | Colour, and pixels with an opacity |
| `paper.js` | The three papers: their surface, and how much they drink |
| `spatter.js` | Where the drops of a spatter land |
| `chance.js` | Noise |
| `shapes.js` | `plus`, `leaf`, `touch`, `stalk`, `area`, `pool`, `veil`, `cloud`, `star` and `glow`, and `place` to move them |

## The tool, `tools/brush/`

| File | Does |
| --- | --- |
| `brush.html` | The page: the controls, the strip that shows the brush, saving and opening |
| `board.js` | The sheet: the pointer, the wet stroke, what has dried, undo |
| `settings.js` | Names, limits, colours, and a painting as text and back |
| `steps.js` | A painting as steps: in words, one put in or taken out, one setting turned. Paints nothing |
| `family.js` | Numbered variants of a painting. Paints nothing |
| `trials.js` | The two views with many pictures: values side by side, and siblings |
| `painter.js`, `worker.js` | Paint those pictures and the list's beside the page, and keep the latest |
| `examples.js`, `vine.js` | Finished things to start from |
| `proofs.html` | A vine, eight siblings of four marks, and the plus in its real size |
| `serve.mjs` | A server for this computer that hands out only what the tool needs |
| `strips.mjs` | Paints the pictures in the README, and the paintings beside them, to `img/` |
| `brush.test.mjs`, `hashes.json` | The tests, and what every example and saved painting should look like |
| `families/` | The settings of the paintings on the site |
| `pages/` | Three washes the size of a phone page. They are not used by the site |

**While the hand moves** the last wash is worked out again for every frame, on a
coarser grid, in fewer steps and with fewer pixels (`settle(…, true)`). When the
hand is lifted it is worked out once in full, so the picture changes a little as it
dries.

**Three canvases** lie on each other: what has dried, what the wet stroke takes
(`multiply`), and what it gives back (`plus-lighter`). A stroke that lifts from dry
paint makes the sheet lighter, which neither can, so then the second one covers and
shows what is left (`paler()` in `board.js`).

**The sheet** is added to and not painted anew. Watercolour is taken away by
subtracting it. As soon as something covers or lifts, `board.js` keeps what lay under the
last washes and puts that back. If it is too far back, all of it is laid on again.

**The steps.** The sheet shows the strokes that `under()` gives it: all of them, or those up
to the step that is chosen. A change to a step is a new list of strokes, never a change
inside one, so what is the same object is the same stroke. Undo keeps whole paintings as
text and knows nothing of what was done.

**Many pictures at once** are painted in workers, one for each core but one, at most four.
Each picture is asked for with a function that says whether it is still wanted, so nothing
is painted for a view that is gone.

**The board** of the painting is kept beside `seed` and `varies`, in `painting.board`, and
goes to every stroke in `washes()`. So when it is tipped every wash is worked out again. The
ball in the ring lies `sqrt(much / 90)` of the way out, which gives the small angles most of
the room.

**The paper** is kept in the same way, in `painting.paper`, and a file leaves it out when it
is cold pressed.

**A file** is read by `fromText()`. It moves what is out of bounds to within
`RANGES` and leaves out what it does not know, so a new setting has to be added
there as well.

## Adding a shape

A shape is a function that takes a size and `random` and gives a list of strokes,
in the order and direction of a right-handed painter, with its root or its middle
at the origin. Put it in `static/js/brush/shapes.js`:

```js
export function dash(size, random, brush = {}) {
  return [{size: sizeFor('round', size / 5), line: [[-size / 2, 0], [0, random.between(-.05, .05) * size], [size / 2, 0]], press: [.4, 1, .3], ...brush}]
}
```

Import it in `examples.js`, and a line in `EXAMPLES` there puts it in the tool's
list:

```js
  dash: ['Streck', seed => dash(120, createRandom(seed))],
```

## Adding a brush

A brush is an object in `KINDS` in `kinds.js`. What each part means is said beside
`round`. It is easiest to start from one that exists, at the end of the file:

```js
KINDS.fan = {...KINDS.round, spread: 2, long: 1.6, point: .5}
```

Give it a name in `NAMES` in `settings.js` too, or the tool does not show it.

## Good to know

- Modules outside the folder are imported as `'./../pen/random.js'`. The leading
  `./` is what makes `config/storage.py` give them their hashed names. Changing
  `hand.js` or `random.js` in the pen changes every painting too.
- The cost follows the box around a stroke, not its painted area. Wet paper is the
  dearest: the box grows by how far paint can run, and a soaked stroke takes some
  five times as long as a dry one, and more on a steep board. A glow takes a quarter of a second at 60 px and
  over a second at 240 px, at two pixels to a px.
- The box that `paint()` gives is larger than what is seen, most of all on wet
  paper. The tool cuts it to size when it saves a PNG (`picture()` in `brush.html`).
- The colours in a PNG are right on `#fff3e3` and very nearly so on other light paper.
  The guests' pages are `#fefbf5`: give `paint()` `paper: [254, 251, 245]` for those. On a dark ground only paint that covers holds up.
- An animation is not built. The strokes lie in the order they are painted, and
  `travel()` gives each point of a recorded line its time `t` in ms.
- The tool's two fonts come from `prototype/assets/`. Without that folder the text
  falls back on the browser's own.
