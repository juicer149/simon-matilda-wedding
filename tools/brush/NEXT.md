# If the brush is taken up again

What we would do, the most useful first. Every point was checked against the code
when this was written. How the parts fit together is in
[ARCHITECTURE.md](ARCHITECTURE.md).

It is at its best with small things of few strokes: a vine, a leaf, a sign. A large
picture with many parts takes far more work, and still looks more drawn than
painted.

## 1. Tests

There are none. A change to a constant or to the order of the random calls gives
every saved painting a new look, and nobody is told.

- `paint()` runs in Node, and the same painting gives the same pixels. A test can
  paint each of `EXAMPLES` with a fixed seed and compare a hash of `data` with a
  saved one. That was done by hand while the brush was built, and worked well.
- Worth a test each: `fromText(toText(painting))` paints the same, undo gives back
  the same sheet, also with paint that covers, and no halo is cut off at its box.

## 2. A real tablet

It has been run in Chrome on a computer, with a mouse and simulated pen events. Not
in Safari, not on an iPad and not with an Apple Pencil.

- `board.js`: `tilt()`, and the pressure that a pencil gives as it lands and lifts.
  Whether a resting hand is kept out.
- `board.js`: `plus-lighter` and `OffscreenCanvas`, which the wet stroke needs.
- `board.js`: `KEPT` and `UNDER` set how much memory the sheet may use. They were
  chosen without a tablet to try them on.

## 3. Chance that belongs to the stroke

`washes()` in `brush.js` makes the seed of a stroke from its place in the list. A
stroke put in the middle therefore changes all after it, and a `seed` on the stroke
itself is written over. Let a stroke that has a `seed` keep it, and let `fromText()`
in `settings.js` read it. Files without one stay as they are. A small change that
makes it much easier to work on a picture.

## 4. Torn and dry edges

The edge of a wash is even. `rough` in `lay()` (`wash.js`) moves it by a px or two,
and `area()` (`shapes.js`) is so wet that it never breaks up. With little water and a
quick brush the whole area turns to streaks, not only its edge.

- For now: many small dabs along the edge, `wet: true`, of different sizes. It
  works, but takes a hundred strokes, and they can look like petals.
- Better: let `area()` take a raggedness, and make the stroke along its outline with
  uneven pressure, a drier brush here and there, and gaps.

## 5. Highlights that fade away

A stroke can be thin at its end but not fade to nothing.

- `p.much` in `travel()` (`hand.js`) never goes below 13 percent of the pigment. A
  covering stroke that runs out went from about half to a sixth of full cover, and
  could not begin at full. Something like `press`, but for the pigment, would do it.
- One soft and one hard side takes damp paper, and which side is soft is up to the
  seed (`turn` in `moist()`, `wash.js`). It should be possible to say.
- A pale colour that covers a dark one turns greyish where it is thin, which shows at
  the rim of a `glow()`. A `glow()` that first lifts a little of the dark would have a
  cleaner light.

## 6. Even areas

`area()` leaves bands along its rows. On an area of 300 px the tone varied twice as
much across the rows as along them. The rows overlap by two fifths, and `had` in
`lay()` evens out most of that but not all: it works on the coarse grid, and always
lets 15 percent through. More water hardly helps, soaked paper a little. Try to vary
the direction and length of the rows, or to even out the whole wash once at the end.

## 7. Going back to a wash

`wet: true` joins the wash painted just before, never an older one. `area()` can do
it too, with `{wet: true}`, but only if nothing dry was painted in between. A name on
the wash, `wash: 'sky'`, that `washes()` gathers by, would let a sky be finished
after something else was begun. The first stroke of a wash decides how damp the
paper is for all of it (`dry()`), so that has to be thought through too.

## 8. Speed

- A picture of 730 strokes in 320 washes took 8 to 11 seconds in Node, an area of
  1200 px with two pixels to a px about four. A PNG is painted from the beginning
  each time (`picture()` in `brush.html`).
- All of it runs on the page's own thread, so the page stands still meanwhile.
  `settle()` in `brush.js` takes plain values and gives arrays, and would fit in a
  worker.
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
- Undo but no redo, and opening a file replaces the painting for good.
- Examples land in the middle and cannot be moved, turned or taken apart.
- Three pixels to a px is the only size of a PNG.

## 10. What does not look real yet

- The jagged front where water came late is a little drawn, and much alike from one
  to the next: the end of `settle()` in `wash.js`.
- On soaked paper the dark middle has an even, furry rim: how fast paint sinks at
  first (`run()` in `water.js`) and `PULL` in `wash.js`.
- On damp paper the step from wet to dry can be abrupt: `moist()` in `wash.js`.
- Paint that gathers at the end of a stroke is paler and milder than on real paper:
  `drops` in `hand.js`, `leave()` in `wash.js`.
- Pools differ a lot in shape, and now and then one gets a hole or an islet of its
  own: `shore()` in `wash.js`. Real ones also have fainter shores inside the last.
- Some strokes end blunt where a brush would leave a thin flick.
- The paper has a grain but no relief, and no light falls on it.

## 11. Odd input

- A flat brush of size 0 and a rigger of size −2.5 have no width at all: the first
  gives a picture without a size, the second an error. `fromText()` in
  `settings.js` lets sizes down to −3 through for all brushes, and below those two
  the width is even negative. The limit should be the brush's own.
- A setting that is `undefined` replaces the usual one and gives an error.

## 12. Lifting and siblings

- The sheet only knows how much light is taken, not by which paint or in which layer
  (`thin()` in `brush.js`). So all pigments lift equally well, and paint that covers
  thins out together with what is under it instead of showing it. A `stains` on the
  paint, kept as one more field on the sheet, would solve the first.
- Lifting from dry paint is worked out as if any paint could be loosened. Real paper
  and old paint resist.
- `varies` treats every stroke by itself. In a leaf or a plus the strokes drift apart
  rather than follow each other, so high values pull a shape to pieces. Moving a whole
  shape first and then its strokes a little would allow more.

## 13. The board as a setting

The board leans downwards only, and how much follows from `damp` (`leans` in `dry()`,
`wash.js`). To gather paint along another edge the finished picture has to be turned, and
to lean the board without wet paper an unseen dab has to be painted first, see the
techniques in [README.md](README.md#techniques). A `board: {way, much}` for the whole
painting would replace both. `flow()` in `water.js` already takes a slope for each
direction it goes in, but `shore()`, `room()` and the rim in `lay()` in `wash.js` also
count on down. Without the setting everything must stay as it is, or every saved
painting changes.
