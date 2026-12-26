# The paintings on the site

The settings of each painting, so that it can be painted again, or a sibling
made. The first table is the earlier round: the paintings of the little signs,
buttons and lines in it are no longer on the site (git history has them), but the
settings are kept, and the brush tool's tests paint from them. The answers are
still used. "The paper look" below is what the site shows. The page shows the images and never paints, so a change
to the brush does not change the site. It can change how these settings come out.

Open a file in the brush tool (`../brush.html`), or give `fromText()` of
`../settings.js` to `paint()` of `static/js/brush/brush.js`.

| settings | image in `static/images/` | on the form |
|---|---|---|
| `plus-guest.json` | `plus-wash.webp` | add a guest |
| `plus-infant.json` | `plus-wash-infant.webp` | add an infant |
| `i-meny.json` | `info-meny.webp` | beside "Visa meny" |
| `i-buss.json` | `info-buss.webp` | beside "Om bussen" |
| `help.json` (seed 463) | `help-wash.webp` | the help sign on the RSVP (not built in yet) |
| `help-sibling.json` (seed 431) | `help-sibling-wash.webp` | approved sibling, for another place |
| `send.json` | `send-wash.webp` | behind "Skicka svar" |
| `send-thanks.json` (seed 2) | `send-thanks-wash.webp` | sibling of `send.json`: "Mitt OSA" after a reply and when the new address is taken |
| `send-save.json` (seed 17) | `send-save-wash.webp` | sibling: "Ja" for a new address |
| `send-4.json` (seed 89) | `send-4-wash.webp` | sibling: "Skicka länk" |
| `send-5.json` (seed 79) | `send-5-wash.webp` | sibling: "Spara" on Mitt OSA |
| `send-6.json` (seed 37) | `send-6-wash.webp` | sibling: "Fortsätt" on the code page |
| `send-7.json` (seed 11839) | `send-7-wash.webp` | sibling, the dark spot moved: "Logga in" |
| `send-8.json` (seed 89) | `send-8-wash.webp` | sibling, the dark spot moved: spare |
| `stroke-send.json`, `stroke-save.json` | `stroke-send.webp`, `stroke-save.webp` | one broad stroke for "Skicka svar" and "Spara", tried before the two-layer set in `paper/` |
| `line-1.json` to `line-4.json` | `paper/line-1.webp` to `-4`, recoloured | the dividers |
| `close-wash.json` (seed 431) | `close-wash.webp` | the cross that closes a dialog |
| `word-blue.json`, `word-rose.json`, `word-honey.json` | `word-blue.webp`, `-rose`, `-honey` | under the two words of a question in a dialog |
| `answer-1.json` to `answer-4.json` (seeds 3, 5, 8, 21) | `answer-1.webp` to `-4` | not on the form: behind the answers of "Bra att veta" and the programme |

## Export

4 painting px are 1 CSS px in the signs, and 0,0 is the middle of the canvas.

| | canvas, CSS px | image, px | the pool across, CSS px |
|---|---|---|---|
| the plusses | 34 x 34 | 102 x 102 | about 27.5 |
| the i's | 32 x 32 | 96 x 96 | about 23.7 |
| the help signs | 32 x 32 | 96 x 96 | about 23.7 |

The button and the lines are cut to the paint and saved at 3 px per CSS px. The
button is shown in 256 x 81 px, a line about 338 px wide and 2.5 px high.

The cross is 36 x 36 CSS px saved at 4 px per CSS px, the washes under words
170 x 100 saved at 3, both with 1 painting px to a CSS px.

The washes behind the answers were painted from these files with the brush in
`static/js/brush/`. 1.5 painting px are 1 CSS px, and the canvas is 350 x 340 CSS
px with 0,0 in its corner. Paint at `scale: 4 / 3`, shrink to 440 x 427 px, blur
by 1 px and round the alpha to steps of 3: WebP keeps alpha without loss, and the
grain in it is what weighs (170 kB a picture without this, 31 kB with it).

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

The question mark: the i's pool and lift, a hook 4.6 in brush size with a ball
where the pen starts, and a dot below; the finished line points are in the file.
One place always shows the same sibling: the variation is between places.

**A new sign or sibling:** draw it with the lift strokes above, within about 8 px
of the middle (thinner than 3 px gets lost). Try many pool seeds, keep a compact
outline without a big bulge, then judge by eye beside the others at real size.
Keep colour, water, damp and the lift as they are.

## The paper look

| recipes | images |
|---|---|
| `paper/buttons/*.json` | `static/images/buttons/` (two layers of one stroke) |
| `paper/sky.mjs` | `static/images/paper/sky-*.webp` (the one background of the guests' pages) |
| `paper/signs/*.json` | `static/images/signs/` |
| `paper/dialog/*.json` | `static/images/dialog/` |
| `fields/`, states rest, focus, error and ok: `node fields/cold.mjs folder [names] [states]`, for example `e1 ok` | `static/images/field/` |

The dividers, `static/images/paper/line-1.webp` to `-4`, are the pictures painted from
`line-1.json` to `line-4.json` recoloured: the alpha kept, every pixel `[188, 132, 78]`,
saved lossless.

`static/images/paper/surface.avif` is the sheet of paper as a clear layer of light
and shade, laid over the whole page.

The brush in `static/js/brush/` has since learnt paper and truer water. Recipes
from before that paint a little paler and grainier with it than the images on the
site, which were painted with the brush as it then was (git history).

## Sheets, buttons, signs and backgrounds

- `node surface.mjs surface.avif` makes the sheet of paper that lies over the pages
  (`static/images/paper/surface.avif`), the same file to the byte. It needs ffmpeg.
- `node recipe.mjs recipe.json picture.png` paints a recipe that has a `width` and a `height`: the
  buttons and the signs, at 3 px to a CSS px.
- `node paper/sky.mjs` paints the background, every piece straight to its webp, about five minutes one
  after another. `node paper/sky.mjs folder top foot` paints some of them somewhere else to look at. The
  phone's pieces start from the programme's painting, `paper/backgrounds/program-top.json` and `-foot.json`,
  which is why those two recipes remain.

`recipe.mjs` writes png. The site's signs are saved with Pillow, `method=6`, with opacity at quality
92. `paper/signs/plus.json` gives the site's file to the byte that way.

`node surface.mjs surface.png` gives the sheet of paper as png, without ffmpeg. Use it to see or
measure a painting under the paper: neither Pillow nor ffmpeg read the clear part of the avif here.

The signs in two layers (`../sketches/brush-knapp-bg-3-tecken`) have today's lifted strokes. The
sign has to stand where both layers are, or it is hard to see: the i and the ? are tall, so their
layers are moved sideways. The paint is weighed so that the bare paper in the sign is at least 3 to 1
against the palest tenth of what is round it.
`paper/signs/*.json` are the two-drop signs, in the quieter blue the owner chose; `close` is the plus with what is lifted turned.
`paper/dialog/*.json` are the four small buttons of the boxes.
