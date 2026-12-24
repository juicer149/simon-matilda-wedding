// The pictures in README.md, painted by the brush itself:
//   node tools/brush/strips.mjs            all of them, to tools/brush/img/
//   node tools/brush/strips.mjs water damp only these
// Needs python3 with Pillow, to write webp and the labels. What stands in PICTURES
// is all there is to a picture. All paintings but those of varies have the same seed,
// so what differs between two of them is the setting and nothing else. The paintings
// in FILES are written as JSON too, and can be opened in the tool.
import {execFileSync} from 'node:child_process'
import {mkdirSync, statSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {paint, PAPER, siblings} from '../../static/js/brush/brush.js'
import {sizeFor} from '../../static/js/brush/kinds.js'
import {place, touch} from '../../static/js/brush/shapes.js'
import {createRandom} from '../../static/js/pen/random.js'
import {fromText, toText} from './settings.js'

const WIDE = 800, SCALE = 2, LABEL = 24, SEED = 5
const BLUE = [62, 102, 130], ROSE = [180, 98, 90], SAGE = [104, 124, 84], OCHRE = [215, 156, 70], SAND = [204, 164, 112], UMBER = [170, 130, 78], WHITE = [255, 250, 236], NIGHT = [51, 52, 90]
const range = (many, make) => Array.from({length: many}, (_, i) => make(i))

// ---- What the strips are made of

// A stroke with a bend in it, long px across, with its middle at the origin.
const wave = (long, high = 8) => range(21, i => [long * (i / 20 - .5), -high * Math.sin(i / 20 * 2 * Math.PI)])
const across = long => [[-long / 2, 0], [0, 1], [long / 2, 0]]
const stroke = (more, long = 126) => ({size: 8, colour: BLUE, line: wave(long), ...more})
// One setting with some values: [label, strokes].
const vary = (key, values, more, long) => values.map(value => [`${value}`, [stroke({...more, [key]: value}, long)]])
// A dark wash to lay light on or lift from.
const ground = (colour, wide = 118) => [-13, 13].map((y, i) => ({brush: 'quill', size: 6, lean: 0, water: .85, pigment: .9, load: 1.6, release: .1, press: [1, 1], colour, line: [[-wide / 2 + 18, y], [wide / 2 - 18, y]], ...i && {wet: true}}))

// ---- What the techniques are made of. All of them are plain strokes.

// A dab of nothing beside the picture. Nobody sees it, but the first stroke says how
// wet the paper is for all of the wash, and with that how much the board leans. It
// also wakes the water, which a stroke by itself on dry paper has no use for.
const board = (x, y, damp = 1) => ({brush: 'quill', size: -1.7, dab: true, damp, water: 0, pigment: 0, line: [[x, y]]})
// Clean water, laid with the flat brush over an area w by h px, in rows.
const wetted = (w, h, rows = 1) => range(rows, i => ({brush: 'flat', size: sizeFor('flat', h / rows * (rows > 1 ? 1.15 : 1)), angle: 0, water: 1, pigment: 0, load: 2, release: .05, speed: .2, wet: true, line: across(w).map(([x, y]) => [x, y + h * ((i + .5) / rows - .5)])}))
// Paint along a line, into what is wet.
const band = (long, y, broad, colour, more) => ({size: sizeFor('round', broad), lean: 0, water: .9, pigment: .45, load: 1.4, release: .15, colour, wet: true, line: across(long).map(([x, v]) => [x, v + y]), ...more})
// Clean water once more, beside the picture: it gives what is wet more time to run.
const time = (many, x, y) => range(many, i => ({size: -.75, lean: 0, water: .9, pigment: 0, wet: true, line: [[x - 2 + i % 3, y], [x + i % 3, y]]}))
// Back and forth over an area in one stroke, from the top down.
const zigzag = (w, h, rows) => range(rows, i => {
  const y = h * ((i + .5) / rows - .5), far = (w - h / rows) / 2
  return i % 2 ? [[far, y], [-far, y]] : [[-far, y], [far, y]]
}).flat()
const brim = {size: 9.25, lean: 0, water: 1, load: 1.6, press: [1, 1], speed: .3}
// A pool of a given size, w by h px: dabs of clean water in rows, close enough to run
// together. The smaller the dabs, the straighter the shore.
const field = (w, h, random, {broad = h / 4, damp = 1, water = 1} = {}) => {
  const reach = broad / 2 * (1 + damp * (.5 + 1.2 * water)), many = far => Math.max(1, Math.round((far - 2 * reach) / reach / .9)) + 1, columns = many(w), rows = many(h)
  return range(columns * rows, i => {
    const j = Math.floor(i / columns), n = j % 2 ? columns - 1 - i % columns : i % columns, off = () => random.between(-.04, .04) * reach
    return {brush: 'quill', size: sizeFor('quill', broad), dab: true, damp, water, pigment: 0, line: [[(w / 2 - reach) * (2 * n / (columns - 1) - 1) + off(), (h / 2 - reach) * (2 * j / (rows - 1) - 1) + off()]], ...i && {wet: true}}
  })
}
// A wet field where the paint is laid low, and then given time.
const pooled = (damp, much, w = 236, h = 40) => [board(-w / 2 - 34, 0, damp), ...wetted(w, h), ...wetted(w, h), band(w - 44, .1 * h, 9, BLUE), ...time(much, -w / 2 - 36, 0)]
const patches = (list, broad) => list.map(([x, y, colour, pigment = .3]) => band(broad, y, broad * .95, colour, {pigment, line: [[x - broad * .4, y], [x + broad * .4, y]]}))

const EDGE = pooled(1, 3, 292)
const GRADED = [board(-190, 0, .3), {...brim, wet: true, colour: BLUE, pigment: .7, release: .9, line: zigzag(240, 84, 5)}]
const TURNING = [board(-190, 0, .3), {...brim, wet: true, colour: BLUE, into: SAGE, pigment: .5, load: 2, release: .05, line: zigzag(240, 84, 5)}]
const VARIEGATED = [board(-190, 0, .3), {...brim, wet: true, pigment: 0, line: zigzag(240, 84, 5)}, {...brim, wet: true, colour: SAND, pigment: .12, release: .03, line: zigzag(240, 84, 5)}, ...patches([[-86, -18, SAND], [-62, 22, ROSE], [-14, -12, UMBER], [30, 22, SAND], [52, -22, ROSE], [92, 14, UMBER]], 40), ...time(1, -190, 0)]
const BUTTON = [...field(196, 48, createRandom(7), {broad: 12, water: .7}), band(148, 0, 32, BLUE, {pigment: .2, load: 1.6, release: .05, press: [1, 1]}), band(150, 8, 8, BLUE, {pigment: .28}), ...time(1, -140, 0)]
const FIELD = [...field(300, 36, createRandom(9), {broad: 7}), band(276, 7, 7, UMBER, {pigment: .4, release: .1}), ...time(1, -190, 0)]
const STRAIGHT = [board(-190, 0), ...wetted(292, 38), ...wetted(292, 38), band(268, 8, 7, UMBER, {release: .1}), ...time(4, -192, 0)]
const SCRUB = range(4, i => ({brush: 'flat', size: 8, angle: 8, colour: UMBER, pigment: .3, water: .25, load: .5, release: .6, speed: .85, pressure: .8, press: [.6, 1, .8, .5], line: [[-112, 19 * i - 29], [0, 19 * i - 31], [112, 19 * i - 28]].sort((a, b) => (i % 2 ? b[0] - a[0] : a[0] - b[0]))}))

// ---- The pictures: how high a row is, and the rows, each a list of [label, strokes].
// A third value turns the finished picture, by a quarter or a half turn.

const PICTURES = {
  brushes: [60, [['round 8', [stroke({press: [.2, 1, .3]}, 160)]], ['quill 4', [stroke({brush: 'quill', size: 4, press: [.2, 1, .3]}, 160)]], ['rigger 2', [stroke({brush: 'rigger', size: 2}, 160)]], ['flat 8, angle 20', [stroke({brush: 'flat', angle: 20}, 150)]]]],
  size: [62, [0, 2, 4, 6, 8, 10, 12].map(size => [`${size}`, [stroke({size}, 84)]])],
  pressure: [66, vary('pressure', [.1, .5, 1, 1.5, 2])],
  press: [64, [['none', [stroke({size: 10}, 132)]], ['[0.2, 1, 0.4]', [stroke({size: 10, press: [.2, 1, .4]}, 132)]], ['[1, 0.1, 1]', [stroke({size: 10, press: [1, .1, 1]}, 132)]], ['[0.1, 0.1, 1.4]', [stroke({size: 10, press: [.1, .1, 1.4]}, 132)]], ['flick', [stroke({size: 10, flick: true}, 132)]]]],
  angle: [84, vary('angle', [0, 30, 60, 90, 135], {brush: 'flat', size: 8}, 110).map(([label, strokes]) => [`flat, ${label}°`, strokes]), [0, 45, 90, 180, 270].map(angle => [`round, lean 0.9, ${angle}°`, [stroke({size: 10, lean: .9, angle, press: [1, 1]}, 110)]])],
  turning: [70, [['angle 45', {angle: 45}], ['angle [90, 0, 90]', {angle: [90, 0, 90]}], ['angle 45, twist 60', {angle: 45, twist: 60}], ['angle 45, twist -60', {angle: 45, twist: -60}]].map(([label, more]) => [label, [stroke({brush: 'flat', size: 8, ...more}, 150)]])],
  lean: [84, vary('lean', [0, .25, .5, .75, 1], {size: 10, angle: 270, press: [.8, 1, .8]}, 120), [0, .25, .5, .75, 1].map(lean => [`a touch, ${lean}`, [{size: 12, lean, angle: 215, colour: BLUE, dab: true, line: [[0, 0]]}]])],
  load: [46, vary('load', [.2, .4, .7, 1, 2], {size: 4})],
  release: [46, vary('release', [0, .5, 1, 2, 4], {size: 4})],
  water: [60, vary('water', [0, .25, .5, .75, 1], {size: 10})],
  pigment: [60, vary('pigment', [.1, .3, .6, 1, 2], {size: 10})],
  speed: [60, vary('speed', [0, .4, .7, .85, 1], {size: 10, water: .3, load: .8})],
  damp: [112, vary('damp', [0, .3, .5, .7, 1], {size: 10, water: .7, pigment: .9}, 92)],
  colour: [72, [['colour', {}], ['into', {into: OCHRE}], ['into, release 3', {into: OCHRE, release: 3}], ['into, damp 0.6', {into: OCHRE, damp: .6, pigment: .8}]].map(([label, more]) => [label, [stroke({size: 10, water: .7, load: 1.4, colour: ROSE, ...more}, 150)]])],
  wet: [92, [
    ['dry between', [stroke({size: 10, line: across(100)}), {size: 10, colour: OCHRE, line: [[0, -32], [1, 0], [0, 32]]}]],
    ['wet', [stroke({size: 10, water: .8, line: across(100)}), {size: 10, water: .8, colour: OCHRE, wet: true, line: [[0, -32], [1, 0], [0, 32]]}]],
    ['wet, gap 3', [stroke({size: 10, water: .8, line: across(100)}), {size: 10, water: .8, colour: OCHRE, wet: true, gap: 3, line: [[0, -32], [1, 0], [0, 32]]}]],
    ['water first', [stroke({brush: 'quill', size: 8, lean: 0, water: 1, pigment: 0, press: [1, 1], line: across(80)}), {size: 8, water: .8, pigment: 1.2, colour: OCHRE, wet: true, line: [[0, -14], [1, 0], [0, 14]]}]],
    ['water after', [stroke({brush: 'quill', size: 6, lean: 0, water: .8, press: [1, 1], line: across(76)}), {size: 6, water: 1, pigment: 0, wet: true, line: [[-8, -3], [6, 2]]}]],
  ]],
  dab: [124, [['dry', {dab: true}], ['dry, without dab', {}], ['damp 0.5', {dab: true, damp: .5}], ['damp 1', {dab: true, damp: 1}], ['damp 1, water 0.4', {dab: true, damp: 1, water: .4}]].map(([label, more]) => [label, [{brush: 'quill', size: 4, lean: .15, water: .9, pigment: .7, colour: BLUE, line: [[0, 0]], ...more}]])],
  cover: [86, [.2, .5, .8, 1].map(cover => [`${cover}`, [...ground(NIGHT, 150), stroke({size: 4, cover, pigment: 1, colour: WHITE, water: .6, load: 1.4}, 106)]]).concat([['1, damp 1, a dab', [...ground(NIGHT, 150), {size: 4, cover: 1, damp: 1, water: 1, pigment: .8, colour: [255, 214, 140], dab: true, line: [[0, 0]]}]]])],
  lift: [86, [['damp', .4], ['damp', 1], ['blot', .4], ['blot', 1], ['stiff', .4], ['stiff', 1]].map(([lift, takes]) => [`${lift}, ${takes}`, [...ground(BLUE, 124), lift === 'blot' ? {lift, takes, brush: 'quill', size: 3, line: across(24)} : stroke({lift, takes, size: 6}, 76)]])],
  varies: [74, ...[0, .5, 1].map(varies => siblings({seed: 1, strokes: [stroke({size: 9, load: .8, press: [.5, 1, .8, .5]}, 96)]}, 6, varies).map(({seed, strokes}) => [`${varies}, seed ${seed}`, {seed, varies, strokes}]))],
  turn: [84, [0, 45, 90, 180, 270].map(turn => [`${turn}`, place(place(touch(64, createRandom(4)), -32, 0), 0, 0, {turn})])],

  board: [54, [0, 1, 3].map(many => [`damp 1, clean water after: ${many}`, pooled(1, many)]), [.1, .5, 1].map(damp => [`damp ${damp}, clean water after: 8`, pooled(damp, 8)])],
  edge: [60, [['as painted', EDGE], ['turned half round afterwards', EDGE, 2]]],
  shore: [80, [.2, .6, 1].map(water => [`water ${water} in the first dab`, [...field(220, 46, createRandom(3), {broad: 12, water: 1}).map((dab, i) => i ? dab : {...dab, water}), band(170, 0, 28, BLUE, {pigment: .25, load: 1.6, release: .05, press: [1, 1]}), band(180, 9, 9, BLUE, {pigment: .35}), ...time(2, -150, 0)]])],
  fields: [92, [18, 11, 6].map(broad => [`dabs of ${broad} px`, [...field(230, 44, createRandom(3), {broad}), band(190, 0, 26, BLUE, {pigment: .3, load: 1.6, release: .05, press: [1, 1]})]])],
  washes: [100,
    [['one stroke, dry', [{...brim, colour: BLUE, pigment: .7, release: .9, line: zigzag(240, 84, 5)}]], ['the same, into water', GRADED], ['a stroke for each row', range(6, i => ({...brim, colour: BLUE, pigment: Math.round(100 * (.6 * (1 - i / 5) ** 1.3 + .02)) / 100, release: .1, line: zigzag(240, 84, 6).slice(2 * i, 2 * i + 2), ...i && {wet: true}}))]],
    [['one stroke with into', TURNING], ['colours into water', VARIEGATED], ['dry and quick', SCRUB]]],
  uses: [82, [['a pool to put a word on', BUTTON], ['a pool whose shore is a line', FIELD]], [['the same with a straight edge', STRAIGHT], ['a line, pigment 0.42 and 0.27', [.42, .27].map((pigment, i) => ({brush: 'rigger', size: .5, water: .45, load: 1.2, release: .2, colour: UMBER, pigment, press: [.5, .9, 1, .8, .9, .4], line: across(330).map(([x, y]) => [x, y + 20 * i - 10])}))]]],
}
const FILES = {'pooled-edge': EDGE, graded: GRADED, 'one-colour-into-another': TURNING, variegated: VARIEGATED, 'dry-brush': SCRUB, 'pool-for-a-word': BUTTON, 'field-with-a-shore': FIELD, 'field-with-a-straight-edge': STRAIGHT}

// ---- Painting them

// What a saved file gives: the decimals are part of the painting.
const saved = painting => fromText(toText(painting))
const px = value => Math.round(value * SCALE)

function picture([high, ...rows]) {
  const w = px(WIDE), h = px((high + LABEL) * rows.length), sheet = new Uint8Array(3 * w * h), labels = []
  for (let i = 0; i < sheet.length; i++) sheet[i] = PAPER[i % 3]
  rows.forEach((cells, j) => cells.forEach(([label, what, turns = 0], i) => {
    const x = (i + .5) * WIDE / cells.length, y = j * (high + LABEL) + LABEL + high / 2
    lie(sheet, w, h, paint(saved(Array.isArray(what) ? {seed: SEED, strokes: what} : what), {scale: SCALE}), px(x), px(y), turns)
    labels.push([label, px(i * WIDE / cells.length + 8), px(j * (high + LABEL) + 3)])
  }))
  return {w, h, sheet, labels}
}
// The painting on the paper, with its origin at x and y in pixels, turned by some
// half turns of 90 degrees.
function lie(sheet, w, h, {w: wide, h: tall, left, top, data}, x, y, turns) {
  const c = [1, 0, -1, 0][turns], s = [0, 1, 0, -1][turns], x0 = Math.round(left * SCALE), y0 = Math.round(top * SCALE)
  for (let k = 0; k < wide * tall; k++) {
    const much = data[4 * k + 3] / 255, u = k % wide + x0, v = Math.floor(k / wide) + y0, at = [x + u * c - v * s, y + u * s + v * c]
    if (!much || at[0] < 0 || at[1] < 0 || at[0] >= w || at[1] >= h) continue
    for (let n = 0, to = 3 * (at[1] * w + at[0]); n < 3; n++) sheet[to + n] = Math.round(sheet[to + n] * (1 - much) + data[4 * k + n] * much)
  }
}

const WRITE = `
import json, sys
from PIL import Image, ImageDraw, ImageFont
what = json.loads(sys.argv[1])
image = Image.frombytes('RGB', (what['w'], what['h']), sys.stdin.buffer.read())
draw, font = ImageDraw.Draw(image), ImageFont.truetype(what['font'], what['size'])
for text, x, y in what['labels']: draw.text((x, y), text, font=font, fill=(38, 60, 78))
image.save(what['to'], quality=82, method=6)`

const here = import.meta.dirname, to = join(here, 'img'), asked = process.argv.slice(2), unknown = asked.filter(name => !PICTURES[name])
if (unknown.length) throw new Error(`no picture called ${unknown}: ${Object.keys(PICTURES)}`)
mkdirSync(to, {recursive: true})
for (const [name, strokes] of Object.entries(FILES)) writeFileSync(join(to, `${name}.json`), toText({seed: SEED, strokes}))
for (const name of asked.length ? asked : Object.keys(PICTURES)) {
  const {sheet, ...rest} = picture(PICTURES[name]), file = join(to, `${name}.webp`)
  const font = join(here, '../../prototype/assets/co3umX5slCNuHLi8bLeY9MK7whWMhyjypVO7abI26QOD_s06GnM.ttf')
  execFileSync('python3', ['-c', WRITE, JSON.stringify({...rest, font, size: px(15), to: file})], {input: sheet, stdio: ['pipe', 'inherit', 'inherit']})
  console.log(`${name}.webp`, `${Math.round(statSync(file).size / 1024)} kB`)
}
