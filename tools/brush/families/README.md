# The paintings on the RSVP form

The settings of each painting on the form (`#prova`), so that it can be painted
again, or a sibling made. The page shows the images and never paints, so a change
to the brush does not change the site. It can change how these settings come out.

Open a file in the brush tool (`../brush.html`), or give `fromText()` of
`../settings.js` to `paint()` of `static/js/brush/brush.js`.

| settings | image in `static/images/` | on the form |
|---|---|---|
| `plus-guest.json` | `plus-wash.webp` | add a guest |
| `plus-infant.json` | `plus-wash-infant.webp` | add an infant |
| `i-meny.json` | `info-meny.webp` | beside "Visa meny" |
| `i-buss.json` | `info-buss.webp` | beside "Om bussen" |
| `send.json` | `send-wash.webp` | behind "Skicka svar" |
| `line-1.json` to `line-4.json` | `line-wash-1.webp` to `-4` | the dividers |

## Export

4 painting px are 1 CSS px in the signs, and 0,0 is the middle of the canvas.

| | canvas, CSS px | image, px | the pool across, CSS px |
|---|---|---|---|
| the plusses | 34 x 34 | 102 x 102 | about 27.5 |
| the i's | 32 x 32 | 96 x 96 | about 23.7 |

The button and the lines are cut to the paint and saved at 3 px per CSS px. The
button is shown in 256 x 81 px, a line about 338 px wide and 2.5 px high.

## The family of small signs

One small pool of watercolour, dried darkest along its shore, with a pale sign
lifted out of it. The strokes come in this order, and the order matters: each
stroke's chance follows from its place in the list.

**The pool**, one dab (two in the infant's plus, for a more irregular outline):

| setting | value |
|---|---|
| brush | `quill`, `dab: true` |
| colour | `[64, 95, 119]` |
| pigment | about 1.8, set per pool so that they look equally dark (1.5 to 2) |
| water, damp, lean | 0.9, 1, 0.15 |

**The sign**, lifted out, and the whole group of strokes listed twice:

| setting | value |
|---|---|
| lift, takes | `stiff`, 1 |
| water, lean, angle | 0.7, 0.1 (0 for the dot of the i), 235 |
| varies | 0, so the sign stays upright |

Sizes in CSS px. The plus: a bar and a stem, 16 long and 3.8 wide, press
`.9, 1.05, 1, 1, .95`, no serifs. The i: a stem 3.4 wide from (0, -1.9) to
(0, 8.2), a head serif and a foot serif 2 wide, and a dot (`dab: true`) 4 wide
at (0, -6.9).

**A new sign or sibling:** draw it with the lift strokes above, within about 8 px
of the middle (thinner than 3 px gets lost). Try many pool seeds, keep a compact
outline without a big bulge, then judge by eye beside the others at real size.
Keep colour, water, damp and the lift as they are.
