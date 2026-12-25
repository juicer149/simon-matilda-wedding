// A watercolour brush. A painting is only what the hand did and what was on
// the brush, as plain values that can be kept as JSON:
//   {seed, strokes: [{line: [[x, y], ...], ...settings}, ...]}
// in px, in the order they are painted. paint() works out how it looks when it
// has dried. The same painting is always the same picture.
//
// A stroke has any of the settings in BRUSH, and
//   press   [.2, 1, .4]: how hard it is pressed, at even steps along the line
//   strength [1, .5, 0]: how strong the paint is, in the same way. So it can fade to nothing
//   flick   leaves the paper at speed
//   wet     painted into the stroke before while that is wet: they run together.
//           So water first (pigment: 0) and then paint, or paint and then water
//   gap     and how much paper is left between them instead, in px
//   dab     a line that goes nowhere is a dab straight down, and on wet paper
//           that leaves a pool; without it the brush is laid down on its side
//   lift    takes paint off instead, see lift.js: 'damp', 'blot' or 'stiff'.
//           From all that has dried, or with wet only from the wash before
//   takes   how much of it, from 0 to 1, where nothing is left
//   nth     the place in the list whose chance it has, when that is not its own: so
//           a stroke put in or taken out in the middle changes nothing after it
// A recorded line says what the hand did: [x, y, ms, pressed, lean, held], the
// last three only from a stylus, as pressure, lean and angle (in radians).
import {travel} from './hand.js'
import {KINDS} from './kinds.js'
import {lifted, LIFTS} from './lift.js'
import {develop} from './pigment.js'
import {dry} from './wash.js'

export const BRUSH = {
  brush: 'round',   // round, quill, rigger or flat, see kinds.js
  size: 6,          // the number on the brush
  pressure: 1,      // from 0, the very tip, to 2, flat against the paper
  angle: 225,       // where the tip points, in degrees; for the flat one, across its edge.
                    // A list turns it, at even steps along the line
  twist: 0,         // how much it is rolled between the fingers, in degrees to 100 px
  lean: .3,         // from 0, upright and dragged along, to 1, held on its side
  load: 1,          // the paint it holds from the start, from 0 to 2
  release: 1,       // how fast that leaves it, from 0 to 4
  water: .5,        // from 0 to 1: how much there is with the paint: rims, drops, how far it runs
  pigment: .6,      // from 0 to 2: how strong the colour is; 0 is nothing but water
  grain: .4,        // from 0, fine and even, to 1, heavy: how much it settles in the hollows of the paper
  speed: .5,        // from 0 to 1: a quick hand leaves less, and holes
  rests: 0,         // from 0 to 1: how long the wash is left alone after it, still wet: the water
                    // runs on and gets less. At 1 it has nearly dried
  paper: 'cold',    // hot, smooth, cold, with a tooth, or rough: see paper.js
  paperSize: 1,     // for a painting made larger than it is shown: how many times larger
  damp: 0,          // the paper under the wash, from 0, dry, to 1, soaked: how far it runs
  board: {way: 90, much: 0}, // how the board leans: the way its low side is, in degrees as angle, and
                    // how much, from 0, flat, to 90, upright
  ragged: .5,       // from 0, a calm edge, to 1: how uneven it gets, and the shore of a pool
  ends: null,       // the same for its two ends, one number or [first, last]; null is as the sides
  spatter: 0,       // shaken over the paper instead: how far from the line its drops get, in px.
                    // load is how many they are and size how large, see spatter.js
  cover: 0,         // from 0, clear as watercolour, to 1, thick as gouache: light on dark
  colour: [72, 98, 116],
  into: null,       // a second colour that the stroke turns into
  varies: 0,        // from 0 to 1: how differently the hand does it for every seed, see again.js
}
export const PAPER = [255, 243, 227]

// The strokes with all of their settings, and those that are wet together in
// one wash. Each has chance of its own, so what comes after changes nothing.
export function washes({seed = 1, strokes, ...settings}) {
  const out = []
  strokes.forEach((own, n) => {
    const given = {...settings, ...own}, stroke = {...BRUSH, ...KINDS[given.brush ?? BRUSH.brush].usual, ...LIFTS[given.lift]?.usual, ...given, seed: seed + 1013 * ((own.nth ?? n) + 1)}
    // What has been lifted out of dry paint is no wash to paint into.
    if (stroke.wet && out.length && (stroke.lift || !out.at(-1)[0].lift)) out.at(-1).push(stroke)
    else out.push([stroke])
  })
  return out
}
// The same painting made many times over by the same hand: no two alike, and each
// of them always the same.
export const siblings = (painting, many, varies = .5) => Array.from({length: many}, (_, i) => ({...painting, seed: (painting.seed ?? 1) + i, varies}))

// One wash when it has dried. scale is how many pixels there are to a px, and
// quick is for one that is still being painted.
export function settle(wash, scale, quick = false) {
  const strokes = wash.map(stroke => ({...stroke, ...travel(stroke)}))
  return strokes[0].lift ? lifted(strokes, {scale}) : dry(strokes, {scale, quick})
}

// Washes on top of each other, in the box they need or the one given, in
// pixels: {left, top, w, h}.
export function stack(dried, box) {
  if (!box) {
    const painted = dried.filter(wash => wash.taken), left = Math.min(...painted.map(wash => wash.left)), top = Math.min(...painted.map(wash => wash.top))
    box = {left, top, w: Math.max(...painted.map(wash => wash.left + wash.w)) - left, h: Math.max(...painted.map(wash => wash.top + wash.h)) - top}
  }
  const sheet = {...box, taken: [0, 1, 2].map(() => new Float32Array(box.w * box.h))}
  for (const wash of dried) add(sheet, wash)
  return sheet
}
// Lays a wash on a sheet, or with -1 takes it away again. That cannot be done
// when something on the sheet covers what is under it (sheet.given).
export function add(sheet, wash, sign = 1) {
  if (wash.keeps) return thin(sheet, wash)
  if (wash.given) sheet.given ??= [0, 1, 2].map(() => new Float32Array(sheet.w * sheet.h))
  const from = Math.max(0, sheet.left - wash.left), to = Math.min(wash.w, sheet.left + sheet.w - wash.left)
  for (let y = Math.max(0, sheet.top - wash.top); y < Math.min(wash.h, sheet.top + sheet.h - wash.top); y++) {
    const shift = (y + wash.top - sheet.top) * sheet.w + wash.left - sheet.left
    for (let c = 0; c < 3; c++) {
      if (sheet.given) coverRow(sheet.given[c], shift + from, wash.taken[c], wash.given?.[c], y * wash.w + from, to - from)
      addRow(sheet.taken[c], shift + from, wash.taken[c], y * wash.w + from, to - from, sign)
    }
  }
}
// Leaves less of all that lies there. Of what was given back as much goes as
// there is less paint to give it.
function thin({left, top, w, h, taken, given}, lift) {
  for (let y = Math.max(0, lift.top - top); y < Math.min(h, lift.top + lift.h - top); y++) for (let x = Math.max(0, lift.left - left); x < Math.min(w, lift.left + lift.w - left); x++) {
    const k = y * w + x, much = lift.keeps[(y + top - lift.top) * lift.w + x + left - lift.left]
    if (much !== 1) for (let c = 0; c < 3; c++) {
      const was = taken[c][k]
      taken[c][k] = much * was
      if (given?.[c][k]) given[c][k] *= Math.expm1(-much * was) / Math.expm1(-was)
    }
  }
}
function addRow(sum, at, taken, k, many, sign) {
  for (let i = 0; i < many; i++) sum[at + i] += sign * taken[k + i]
}
// What was given back before now has to go through this wash as well.
function coverRow(sum, at, taken, given, k, many) {
  for (let i = 0; i < many; i++) if (taken[k + i]) sum[at + i] = sum[at + i] * Math.exp(-taken[k + i]) + (given ? given[k + i] : 0)
}

// The finished painting: {left, top, width, height} in px, and its pixels
// {w, h, data}, clear where there is no paint.
export function paint(painting, {scale = 2, paper = PAPER} = {}) {
  const dried = washes(painting).map(wash => settle(wash, scale))
  if (dried.every(wash => wash.keeps)) return null
  const {left, top, w, h, taken, given} = stack(dried)
  return {left: left / scale, top: top / scale, width: w / scale, height: h / scale, w, h, data: develop(taken, new Uint8ClampedArray(4 * w * h), paper, given)}
}

// A canvas with the painting on it, for the page or to be saved.
export function toCanvas(painted) {
  const canvas = document.createElement('canvas')
  canvas.width = painted.w
  canvas.height = painted.h
  canvas.style.cssText = `width:${painted.width}px; height:${painted.height}px`
  canvas.getContext('2d').putImageData(new ImageData(painted.data, painted.w, painted.h), 0, 0)
  return canvas
}
