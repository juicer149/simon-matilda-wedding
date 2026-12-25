# Paper, water and paint: what is true and where it is from

Read before the paper was built in, and again when the other settings were gone
through. It says what real watercolour does, what the brush does of it, and which
numbers rest on a source and which were set by eye.

**In short: how things behave rests on sources, how much rests on the eye.** No source
gave a measured depth of the hollows or distance between them. The brush has been held against
[four films](#against-four-films) of somebody painting, but not against a sheet on the table.

## The three papers

| | Hot pressed | Cold pressed | Rough |
| --- | --- | --- | --- |
| Made | Pressed between hot, smooth rollers | Pressed cold | Dried as the felt left it |
| Surface | Next to smooth, dense | A light tooth | Deep hollows, clear hills |
| Water | Stays on top for longer | In between | Drunk soonest |
| A wash | Shows everything that happened in it, easily blotchy | Even, with a fine grain | Pigment gathers in the hollows |
| A dry brush | Nearly whole, streaks along the hair | Breaks up somewhat | Touches the hills only, white specks |
| Edges | Crisp | A little frayed | Frayed |
| Good for | Detail, clean lines, lifting | Most things | Broad washes, texture |

From [handprint on papers][paper], [Winsor & Newton][wn] and [Curtis et al.][curtis].

`paper.js` makes a surface of hills and hollows for each, and everything reads the same
one: a hollow that a dry brush leaves white is the hollow that pigment settles in when it
is wet.

| In `SHEETS` | hot | cold | rough | What it does | Rests on |
| --- | --- | --- | --- | --- | --- |
| `tooth` | .22 | .55 | .85 | Depth: grain, holes in dry strokes, frayed edges, how water finds its way | The order on sources, the numbers on the eye |
| `drinks` | .35 | .45 | .75 | How fast water and paint go into the paper; less gives a darker rim | The order on sources, hot and cold brought closer after a film |
| `clouds` | 1.5 | 1 | .7 | How uneven a wash gets by itself | The same |
| `surface` | | | | Hollows roughly 1.4 mm apart on cold pressed and 2.3 on rough | The eye only |

## What the sources say, and what was done

**Pigment settles in hollows**, more with more water, a longer time and heavier or coarser
pigment ([Curtis][curtis], [handprint on pigments][pigment], [Daniel Smith][ds]). Before, the
grain was the same whatever the water. Now it follows how deep the water stood there and for
how long, times `grain`. The formula is ours; Curtis moves pigment up and down in each step.

**Coarse pigment stays, fine pigment travels** ([Curtis][curtis], [handprint][wet]). `grain`
sets both: a coarse one sinks sooner and gets less far. In real paint weight, size and
staining are separate. Here there is one number for all three.

**The dark rim** comes from water that flows out to an edge that is pinned and dries
fastest there, and takes pigment with it from the inside ([Deegan et al.][deegan], and
[the longer paper][deegan2]). So the paint in the rim has to be missing elsewhere. Before, the
rim was added on top. Now the wash gets as much paler as the rim gets darker. How much paint
there is room for in one place has a limit (`FULL`), so a strong colour gives a broader rim
and not a black one. That limit is by eye.

**A bloom, or backrun**, comes when something wetter runs into a wash that has begun to dry.
On a flooded wash there is none, on one that has just lost its shine a soft broad one, and
later a small sharp one ([handprint on wet in wet][wet], [Curtis][curtis]). Before, the brush
guessed how wet the wash was. Now it measures it on the grid, where the stroke goes. The jagged
line at the front is still partly drawn.

**A board that leans.** Under some 6 degrees next to nothing happens, 6 to 15 suits most
pigments, and beyond some 40 the bead at the low side breaks and runs ([handprint on
washes][wash]). The slope here follows the sine of the angle, and at 5 degrees the paint
hardly moves. The bead now breaks at some 40 degrees with much water (`HOLDS`, set to agree
with that). That a thin one holds however steep it is (`THIN`), and how far it runs (`DROPS`),
is by eye.

**A dry brush** paints the hills only ([Curtis][curtis]), and a brush on its side with a light
hand more so. Both are in.

**Wet paper.** Sized paper hardly lets water creep between its fibres. Paint spreads with the
water on top ([handprint][wet]). Therefore a stroke on dry paper keeps its edge however wet it
is, and only `damp` lets it out.

## Against four films

Four short films of watercolour, looked at frame by frame and painted again with the brush.
They are not kept here. Sizes were judged from the brush in the picture, so they are rough.

**The same leaves on hot and on cold pressed paper.** The best test there is of `paper`.

- On cold pressed the side where the belly goes is frayed, on hot it is smooth. That was far too
  weak here. The edge now goes with the hollows on dry paper (`fraysOf()` in `wash.js`).
- Dry, the grain is fine and weak, with as many pale flecks as dark. The contrast was about .10 to
  .17 on hot and .19 to .29 on cold, compression of the film included; here .07 and .13. Ours had
  too many dark spots, and has fewer now.
- The rim is thin and equally dark on both. Ours was much stronger on hot. The difference is
  a little smaller now, but still there.
- A thin stem is whole on hot and breaks up on cold. So it does here, though less.
- **Not here:** a mixed green separates as it dries, brown at the rim and green inside.

**The same washes, dabs, dry strokes and layers on both papers.**

- A dry brush on cold pressed leaves white specks, one for each hollow. On hot pressed it touches
  nearly everything and leaves long streaks. Ours left as much bare on all three, 18, 21 and 22 %,
  because the paper only said where. Now it says how much too: 4, 18 and 30 % (`skips` and
  `touches` in `wash.js`).
- Wet over dry works: the edge of the upper layer is sharp on hot and frayed on cold.
- **Not here:** dabs into damp paper keep their places in the film, with white between them, soft
  on cold and with a hard core on hot. Ours run together, on both papers.
- **Not here:** hot pressed paper buckles where it is wet, and the paint lies in the dips.

**Water, dark paint along the edge, and water in the middle.** It works in the same order:
[the recipe](README.md#a-dark-rim-and-a-light-middle). The real rim is thinner and more uneven, in
some places a hair and in others a fringe that goes inwards.

**A drop and fine lines into wet paper.** The feathers from the lines and the drop look right, and
differ in the same way between papers. Before, a line got dark, torn islets along its middle:
the front of a bloom, which a thin line does not make. That is gone. **Not here:** the feathers
go to one side in the film, where the water is on its way. A drop also pushes away the pale
colour around it, and a pen leaves a hard line in the middle.

## Every setting, and what it rests on

| Setting | How it behaves | How much |
| --- | --- | --- |
| `paper`, `grain` | Source | Eye |
| `water` | Source: fewer holes, more grain, clearer rim, runs farther | Eye |
| `pigment`, `colour` | Source: Beer and Lambert's law, as before | Eye |
| `damp` | Source for the order: dry, damp, wet | Eye |
| `rests` | Source for the order: evens out, then a rim, then blooms. It is no clock | Eye |
| `board` | Source: the sine, and that beads break at some 40 degrees | Partly source |
| `speed`, `pressure`, `lean`, `load`, `release` | Eye, except that a light hand on its side skips | Eye |
| `ragged`, `ends`, `strength`, `varies` | Means to an end, not nature. That the paper frays an edge is from a film | Eye |
| `spatter` | Eye: many small drops and few large | Eye |
| `cover` | Eye, like gouache | Eye |
| `lift`, `takes` | Source: smooth paper gives paint back more easily. All pigments alike, which is wrong | Eye |

## Where the sources disagree, or were not found

- Whether rough paper dries sooner, and whether smooth or rough gives the stronger blooms.
  Here rough drinks more, and blooms are about as strong on all three.
- The distance between hollows and their depth: no figures found.
- Not read, since the pages could not be opened: Dick Blick and Jackson's on hot and cold
  pressed. Only summaries from a search, and nothing here rests on those alone. The two
  handprint pages on washes were read in a copy.

## Acrylic: what it would take

Not built. `cover` gives something like gouache, which is not the same thing.

Acrylic thinned with water flows, blooms and grains much as watercolour does, but the binder
does not dissolve again once it is dry. So glazes stay clean, and nothing can be lifted
([Golden][golden], [Tate][tate]). It would take:

1. **A kind of paint on the stroke**, `paint: 'acrylic'`, kept for each layer of the sheet.
   Today the sheet only knows how much light is taken in all (`stack()`), so a lift takes from
   everything. This is the large part, and the same as pigments that stain need.
2. **Lifting that passes over such layers** once they are dry, and paint that does not
   loosen when it is painted over.
3. **Numbers of its own**: dries sooner, evens out less, a crisper edge.
4. **For thick paint**: ridges after the hair, and light on them. That is a new part of the
   engine, since nothing here has a height.

For pale thin washes the first two hardly show. There watercolour will do.

[paper]: https://www.handprint.com/HP/WCL/paper1.html
[pigment]: https://www.handprint.com/HP/WCL/pigmt3.html
[wet]: https://bertverhees.github.io/tech23.html
[wash]: https://bertverhees.github.io/tech24.html
[curtis]: https://grail.cs.washington.edu/projects/watercolor/
[deegan]: https://www.nature.com/articles/39827
[deegan2]: https://public.websites.umich.edu/~rddeegan/PDF/Coffee_Rings_3_PRE.pdf
[ds]: https://danielsmith.com/product-updates/primatek-watercolor/what-causes-granulation-in-watercolors/
[wn]: https://uk.winsornewton.com/blogs/guides/difference-between-hot-cold-press-watercolour-paper
[golden]: https://goldenartistcolors.com/resources/watercolor-effects-with-acrylics
[tate]: https://tate.org.uk/research/tate-papers/02/conservation-concerns-for-acrylic-emulsion-paints-literature-review
