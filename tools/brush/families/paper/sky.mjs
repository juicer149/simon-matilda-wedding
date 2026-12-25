// The one background of the guests' pages: a veil that thins out towards the column, and pink clouds in layers over
// it, deepest at the edges. node paper/sky.mjs [folder] [piece ...] paints static/images/paper/sky-*.webp (or the
// pieces named: top foot left right left-narrow right-narrow phone-top phone-foot). Needs Python with Pillow and numpy.
//
// All of it is wet: the veil on soaked paper, so it has no edge anywhere, and the clouds on damp paper, damper the
// farther in they lie. So what is seen as an edge, is seen at the outside only. The head and foot of a wide window
// are 1440 px across; its sides repeat downwards, and a tablet has a narrower pair of its own. The phone has the
// programme's painting with a few clouds in its corners.
import {readFileSync, writeFileSync, rmSync, mkdtempSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {paint} from '../../../../static/js/brush/brush.js'
import {fromText} from '../../settings.js'

const CH = [226, 186, 124], RO = [224, 154, 136], EL = [238, 198, 152], R = Math.round, R3 = v => R(1000 * v) / 1000
const DEPTH = .8, REACH = .48, VEIL = .74      // how strong; how far in the clouds come, and the veil, from the edge to the column
// Every random choice comes from a seed.
const slump = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const soft = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
const stroke = (x, y, long, turn, bow, more) => { const at = (d, e) => [R(x + Math.cos(turn) * d - Math.sin(turn) * e), R(y + Math.sin(turn) * d + Math.cos(turn) * e)]; return {brush: 'quill', lean: 0, water: 1, load: 2, release: .05, ragged: .9, press: [.7, 1, .75], ...more, line: [at(-long / 2, 0), at(0, bow), at(long / 2, 0)]} }

// The veil: touches all over. tone(x, y) is 1 at the edge and 0 where there is to be nothing, which gets clean water.
function veil(r, {W, H, tone, much, k = 1}) {
  const all = [], step = 78 * k, columns = Math.ceil((W + 80 * k) / step), rows = Math.ceil((H + 160 * k) / step)
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
    const x = (i / columns - .5) * (W + 80 * k) + (r() - .5) * 40 * k, y = (j / rows - .5) * (H + 160 * k) + (r() - .5) * 40 * k, t = tone(x, y)
    if (t <= 0 && tone(x + (x > 0 ? 60 : -60) * k, y) <= 0 && tone(x - (x > 0 ? 60 : -60) * k, y) <= 0 && tone(x, y - 70 * k) <= 0 && tone(x, y + 70 * k) <= 0) continue
    const pigment = t <= 0 ? 0 : much * t ** 1.35 * (.8 + .4 * r()), colour = t + (r() - .5) * .5 > .62 ? RO : t + (r() - .5) * .5 > .3 ? EL : CH
    all.push(stroke(x, y, (130 + 80 * r()) * k, (r() - .5) * 1.5, (r() - .5) * 60 * k, {damp: .9, size: R3((22 + 14 * r()) * k), pigment: R3(pigment), colour}))
  }
  // clean water first and the strongest last: water that comes after the paint pushes it before it, in jagged lines
  return all.sort((a, b) => a.pigment - b.pigment).map((s, i) => i ? {...s, wet: true} : s)
}
// One cloud: clean water on its inner side ([u, v] is the way in), so that it is lost there, then the colour.
function cloud(r, x, y, b, [u, v], {much, damp, colours, k = 1}) {
  const all = [], turn = (r() - .5) * .7, n = 8 + R(3 * r())
  for (let i = 0; i < 5; i++) { const a = (i / 4 - .5) * 1.8 * b, d = b * (.55 + .3 * r()); all.push(stroke(x + u * d - v * a, y + v * d + u * a, b * 1.3, Math.atan2(u, -v) + (r() - .5) * .8, (r() - .5) * .4 * b, {damp, size: R3((14 + 12 * r()) * k), pigment: 0, ...all.length && {wet: true}})) }
  for (let i = 0; i < n; i++) { const a = 2.4 * i + r(), d = b * Math.sqrt((i + .5) / n); all.push(stroke(x + Math.cos(a) * d * 1.25 - u * .2 * b, y + Math.sin(a) * d * .62 - v * .2 * b, b * (.7 + .7 * r()), turn + (r() - .5) * .9, (r() - .5) * .5 * b, {damp, size: R3((11 + 13 * r()) * k), pigment: R3(much * (.6 + .8 * r())), colour: colours[Math.floor(r() * colours.length)], wet: true})) }
  return all
}
// A side: its width, how far the column is, how long before it repeats, the overlap that joins it, and the clouds' size.
const WIDE = {W: 540, column: 500, long: 3000, over: 220, k: 1, kb: 1}, NARROW = {W: 240, column: 212, long: 1400, over: 160, k: .55, kb: .62}
function side(at, seed, {W, column, long, over, k, kb}) {
  const H = long + over, r = slump(seed), edge = at * W / 2, out = x => at < 0 ? x - edge : edge - x      // how far from the window's edge
  // the edge of the veil wanders slowly, and meets itself where the piece begins again
  const wander = y => 1 + .16 * Math.sin(2 * Math.PI * y / long * (k === 1 ? 2 : 1) + seed) + .09 * Math.sin(2 * Math.PI * y / long * (k === 1 ? 5 : 3) + 2 * seed)
  const strokes = veil(r, {W, H, k, tone: (x, y) => 1 - out(x) / (column * VEIL * wander(y)), much: .036 * DEPTH})
  const places = []
  for (let y = -H / 2 - 60, i = 0; y < H / 2 + 80; i++) { const d = column * REACH * [.12, .62, .3, .95, .05, .5][i % 6] * (.8 + .4 * r()); places.push([y, d, d / (column * REACH), i]); y += (95 + 70 * r()) * kb }
  for (const [y, d, t, i] of places) strokes.push(...cloud(r, edge - at * d, y, (78 + 62 * r()) * kb * (1 - .2 * t), [-at, 0], {k: kb, much: .05 * DEPTH * (1 - .6 * t), damp: R3(.16 + .74 * t), colours: i % 3 === 2 ? [EL, EL, CH] : [RO, RO, EL]}))
  return {width: W, height: H, over, strokes}
}
// The head (up -1) or the foot (up 1) of a wide window.
function end(up, seed) {
  const W = 1440, H = 560, r = slump(seed), reach = x => (70 + 430 * soft((Math.abs(x) - 150) / 560)) * (.62 + .5 * VEIL), from = y => up < 0 ? y + H / 2 : H / 2 - y, strength = x => .3 + .7 * soft((Math.abs(x) - 120) / 480)
  const strokes = veil(r, {W, H, tone: (x, y) => (1 - from(y) / reach(x)) * strength(x), much: .027 * DEPTH})
  for (let x = -W / 2 - 20, i = 0; x < W / 2 + 40; i++) {
    const q = strength(x), inward = [.1, .5, .25, .7][i % 4] * (.8 + .4 * r()), d = reach(x) * REACH * 1.05 * inward
    if (q > .42) strokes.push(...cloud(r, x, up < 0 ? -H / 2 + d : H / 2 - d, (70 + 75 * r()) * (.55 + .45 * q), [-Math.sign(x) * .5, -up * .86], {much: .038 * DEPTH * q * (1 - .5 * inward), damp: R3(.18 + .6 * inward + .3 * (1 - q)), colours: i % 3 === 1 ? [EL, EL, CH] : [RO, RO, EL]}))
    x += 80 + 60 * r()
  }
  return {width: W, height: H, strokes}
}
function phone(up, seed) {
  const programme = JSON.parse(readFileSync(new URL(`backgrounds/program-${up < 0 ? 'top' : 'foot'}.json`, import.meta.url))), r = slump(seed), strokes = [...programme.strokes]
  for (const [x, y, b] of [[-1, .02, 62], [1, .03, 70], [-.8, .17, 46], [1, .2, 56]]) strokes.push(...cloud(r, x * 195, up * (380 - 760 * y * (up < 0 ? 1 : .9)), b, [-Math.sign(x), 0], {k: .62, much: .034 * DEPTH * (1 - 1.4 * y), damp: R3(.4 + y), colours: [RO, RO, EL]}))
  return {width: 390, height: 760, strokes}
}
const PIECES = {top: () => end(-1, 61), foot: () => end(1, 83), left: () => side(-1, 17, WIDE), right: () => side(1, 29, WIDE),
  'left-narrow': () => side(-1, 37, NARROW), 'right-narrow': () => side(1, 53, NARROW), 'phone-top': () => phone(-1, 41), 'phone-foot': () => phone(1, 43)}

// On white, a repeating piece joined head to foot. The wide pieces are saved three times as strong and shown at a
// third (paper.css): what webp rounds off is then a third too, or the palest tones come out as bands.
const SAVE = `
import sys, numpy as np
from PIL import Image
raw, w, h, over, strong, quality, out = sys.argv[1:8]
i = Image.frombytes('RGBA', (int(w), int(h)), open(raw, 'rb').read()); white = Image.new('RGB', i.size, 'white'); white.paste(i, (0, 0), i)
a = np.asarray(white, float); o = int(over); n = a.shape[0] - o; b = a[:n].copy()
if o:
    t = (np.arange(o) + .5) / o; t = (t * t * (3 - 2 * t))[:, None, None]; b[:o] = a[:o] * t + a[n:n + o] * (1 - t)
b = 255 - (255 - np.round(b)) * int(strong); assert b.min() >= 0
Image.fromarray(np.round(b).astype(np.uint8)).save(out, quality=int(quality), method=6)
`
const [, , folder = new URL('../../../../static/images/paper', import.meta.url).pathname, ...named] = process.argv
for (const name of named.length ? named : Object.keys(PIECES)) {
  const {width, height, over = 0, strokes} = PIECES[name](), isPhone = name.startsWith('phone'), px = isPhone ? 1.5 : 1
  const recipe = {unit: 1, width, height, seed: 7, paper: 'cold', grain: isPhone ? .15 : .12, strokes}
  const p = paint(fromText(JSON.stringify(recipe)), {scale: px}), W = R(width * px), H = R(height * px), all = Buffer.alloc(W * H * 4)
  const dx = R(W / 2 + p.left * px), dy = R(H / 2 + p.top * px)
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const X = x + dx, Y = y + dy, i = 4 * (y * p.w + x)
    if (X >= 0 && Y >= 0 && X < W && Y < H) for (let c = 0; c < 4; c++) all[4 * (Y * W + X) + c] = p.data[i + c]
  }
  const work = mkdtempSync(`${tmpdir()}/sky-`), raw = `${work}/raw`, to = `${folder}/sky-${name}.webp`
  writeFileSync(raw, all)
  execFileSync('python3', ['-I', '-c', SAVE, raw, W, H, R(over * px), isPhone ? 1 : 3, isPhone ? 93 : 85, to].map(String))
  rmSync(work, {recursive: true})
  console.log(to)
}
