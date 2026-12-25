# If the brush is taken up again

What we would do, the most useful first. Every point was checked against the code
when this was written. How the parts fit together is in
[ARCHITECTURE.md](ARCHITECTURE.md).

It is at its best with small things of few strokes: a vine, a leaf, a sign. A large
picture with many parts takes far more work, and still looks more drawn than
painted.

## 1. More tests

`brush.test.mjs` pins what every example and saved painting looks like, and tests the
water, the paper, the board, the steps, the siblings and the files. Not tested: the page itself and
its workers, that undo gives back the same sheet, also with paint that
covers (`board.js` needs a browser), and the shapes in `shapes.js` one by one.

## 2. A real tablet

It has been run in Chrome on a computer, with a mouse and simulated pen events. Not
in Safari, not on an iPad and not with an Apple Pencil.

- `board.js`: `tilt()`, and the pressure that a pencil gives as it lands and lifts.
  Whether a resting hand is kept out.
- `board.js`: `plus-lighter` and `OffscreenCanvas`, which the wet stroke needs.
- `board.js`: `KEPT` and `UNDER` set how much memory the sheet may use. They were
  chosen without a tablet to try them on.

## 3. Longer steps

A step is a stroke, and a leaf or an area is many. The list in the tool would be easier to
read if they were one step that can be opened: a name on the strokes, `part: 'leaf'`, that
`describe()` in `steps.js` gathers by, and moving or removing all of them together.

## 4. The sides of an area

`ragged` sets how uneven an edge is, `ends` the two ends of a stroke, and the water closes
notches of up to 24 px. But rows that end beside each other, with a brush of 30 px or more,
still give a side that bulges. On real paper the painter goes round the outline first, and
`area()` (`shapes.js`) does. The zigzag and rows by hand do not.

- With little water and a quick brush the whole area turns to streaks, not only its edge.
  `area()` could make the stroke along its outline with uneven pressure and a drier brush
  here and there.
- `ends` in the tool is one number for both, and in a file `[first, last]`.

## 5. Light on dark

- A pale colour that covers a dark one turns greyish where it is thin, which shows at
  the rim of a `glow()`. A `glow()` that first lifts a little of the dark would have a
  cleaner light.
- One soft and one hard side of a single stroke: paint along the edge of clean water, `gap`,
  or `veil()` for a field. There is no setting for it.
- `strength` has no control in the tool.

## 6. Real paper beside it

All amounts were set by eye ([PAPER.md](PAPER.md)). An afternoon with one pigment on a sheet of
each paper would say more than anything here: a scanned stroke, wet and dry, a wash left flat
and one at 20 and 45 degrees, and a drop into it after one, three and six minutes. Measure the
distance between hollows in the scan (`surface` in `paper.js`), how dark the rim is (`RIM`,
`RINGS`), and when a bead breaks (`HOLDS`).

### What the films showed that is not here

See [PAPER.md](PAPER.md#against-four-films). In the order they would show most:

- **Dabs that stay where they are put.** Several dabs into damp paper become one field here,
  since the water runs on for a while after every stroke, and a dab counts as late water that
  pushes a front before it. How far it runs should come from how wet the paper is at that place
  and not from how many strokes there are.
- **Paints that separate.** A mixed colour is one paint here. Two pigments in one brush, that sink
  and travel differently, would give a brown rim round a green leaf. `into` already lays two
  paints; it would take a `with: [r, g, b]` that lays both at once, each with a `grain` of its own.
- **A finer and more uneven rim**, a hair in some places and a fringe in others. The grid gives
  most of the rim after a long `rests`, and a cell is 1 to 3.5 px. The rim would have to be drawn
  from what the grid carried there instead of being laid out as cells.
- **Feathers with a direction.** Water on its way takes a fine line along to one side. The flow is
  there in `flow()` but is not kept, so `drawn()` only knows where the paint thins out.
- **Paint that pushes other paint away**, as a strong drop does to a pale tone around it.

## 7. Going back to a wash

`wet: true` joins the wash painted just before, never an older one. `area()` can do
it too, with `{wet: true}`, but only if nothing dry was painted in between. A name on
the wash, `wash: 'sky'`, that `washes()` gathers by, would let a sky be finished
after something else was begun. The first stroke of a wash decides how damp the
paper is for all of it (`dry()`), so that has to be thought through too.

## 8. Speed

- A picture of 730 strokes in 320 washes took 8 to 11 seconds in Node before the paper came
  in, an area of 1200 px with two pixels to a px about four. Since then small wet washes are
  faster by up to four tenths, and some large ones up to a fifth slower. A page in `pages/` takes 5 to 8 seconds in Chrome
  at two pixels to a px and 7 to 14 at three. A PNG is painted from the beginning
  each time (`picture()` in `brush.html`).
- The sheet and the PNG are worked out on the page's own thread, so the page stands still
  meanwhile. The small pictures are not (`painter.js`), and the sheet could go the same way.
- Every stroke that is painted into a wash makes all of that wash be worked out
  again, for each frame (`paintLive()` in `board.js`). Keeping the wash as it was
  before the stroke would help the most.
- Not solved: painting into what is wet took some 45 ms a frame in Chrome 140 on some
  loads of the page and some 145 on others, with the same strokes. Chrome drops the
  compiled code of `dry()` and what it calls, again and again. One loop instead of
  two in `lay()` and `settle()` made the slow case rarer, not gone. Measure many
  loads before you believe that a change has helped.

## 9. The tool

- No zoom and no pan. The sheet is as large as the window, and small things are hard
  to paint. `sample()` and `lie()` in `board.js` are where a view would go in.
- Undo but no redo.
- Examples land in the middle. Their steps can be moved one by one, but not together, and
  not turned.
- A step can be moved and changed but not put in another place in the order.
- `press`, `flick` and `gap` of a step have no controls.
- Three pixels to a px is the only size of a PNG.

## 10. What does not look real yet

- The jagged front of a bloom is partly drawn (the end of `settle()` in `wash.js`), and in a
  small wash it looks much the same after a short rest and a long one. Real ones are feathery
  early and tight late. The grid is too coarse to grow the branches by itself.
- On soaked paper the dark middle has an even, furry rim: how fast paint sinks at
  first (`run()` in `water.js`) and `PULL` in `wash.js`.
- Paint that gathers at the end of a stroke is paler and milder than on real paper:
  `drops` in `hand.js`, `leave()` in `wash.js`.
- Pools differ a lot in shape, and now and then one gets a hole or an islet of its
  own: `shore()` in `wash.js`. Real ones also have fainter shores inside the last.
- Some strokes end blunt where a brush would leave a thin flick.
- A stroke with ordinary water no longer shows the fine streaks that the hair leaves in
  the paint: the water runs on a grid that is coarser than they are. Only the part of the
  paint that does not run keeps them (`runs` in `lay()`, `wash.js`). Letting more stay
  there brings them back, but then the joins between strokes show.
- The paper has hills and hollows but no light falls on them, so where there is no paint it
  is as flat as the page. It does not buckle either, so no puddles form in dips.
- On rough paper the spots of pigment are a little too much of one size.
- `veil()` with several `blooms` may lay two on top of each other.

## 11. Odd input

- A flat brush of size 0 and a rigger of size −2.5 have no width at all: the first
  gives a picture without a size, the second an error. `fromText()` in
  `settings.js` lets sizes down to −3 through for all brushes, and below those two
  the width is even negative. The limit should be the brush's own.
- A setting that is `undefined` replaces the usual one and gives an error.

## 12. Lifting and siblings

- The sheet only knows how much light is taken, not by which paint or in which layer
  (`thin()` in `brush.js`). Acrylic would need the same, see [PAPER.md](PAPER.md). So all pigments lift equally well, and paint that covers
  thins out together with what is under it instead of showing it. A `stains` on the
  paint, kept as one more field on the sheet, would solve the first.
- Lifting from dry paint is worked out as if any paint could be loosened. Real paper
  and old paint resist.
- `varies` treats every stroke by itself. In a leaf or a plus the strokes drift apart
  rather than follow each other, so high values pull a shape to pieces. Moving a whole
  shape first and then its strokes a little would allow more.

## 13. More about the board and the water

- **Water breaks out only as a bead** on a steep board (`breaks()` in `wash.js`), along a way
  that is laid out beforehand. A puddle on a flat board that gets too full does not spread
  over dry paper, and streaks do not join. It has no setting of its own: less water or a
  flatter board stops it.
- The shore of a pool is a shape (`shore()` in `wash.js`), longer down the board by a
  formula, and is not moved by the water that comes later. Its dark line is drawn
  (`dried()`), though water that rests now carries paint there by itself.
- The wet paper dries evenly. On a real board the high side dries first, and a thin film
  before a deep one. That was tried, with as much water leaving every cell: rows that were
  painted after each other then showed as bands (`dry()` in `water.js`).
- How strong the slope is (`UPRIGHT`), how high a bead stands (`BEAD`), how fast an edge
  dries (`RINGS`) and how long a rest is (`RESTS`) were chosen by eye.
- In the tool the board is the same for all of the painting. A stroke in a file can have
  its own, but there is no way to say so by hand.
