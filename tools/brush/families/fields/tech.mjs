// The strokes the surfaces are made of. Everything is in painted px; k is how much larger than
// it is shown a surface is painted (the picture is then rendered at 3/k pixels a px).
import {createRandom, curve, sizeFor, paint} from './lib.mjs'
export {createRandom, curve, sizeFor}
export const C = {
  OLD: [170, 130, 78], HONEY: [214, 180, 114], SAND: [224, 194, 142], GOLD: [189, 153, 88], STRAW: [228, 198, 124],
  ROSE: [218, 170, 146], PEACH: [230, 184, 140], MIST: [146, 166, 180], SAGE: [170, 180, 146],
}
const sweep = (y, x0, x1, d = .8) => curve([x0, y], [x0 + (x1 - x0) * .33, y + d], [x0 + (x1 - x0) * .66, y - d], [x1, y], 60)
// Clean water set down in touches, so close that they run together to a pool with a shore.
// line is how clear the shore dries (the water in the first touch).
export function dabs(r, w, h, {broad, dense = 1, askew = .05, water = 1, line = water, rows, inset = 0, ragged = 0, wave = 0} = {}) {
  const wide = broad / 2 * (1 + (.5 + 1.2 * water)), ax = wide + inset, across = Math.max(2, Math.round((w - 2 * ax) / wide / .9 * dense) + 1), down = rows ?? Math.max(1, Math.round((h - 2 * wide) / wide / .9) + 1), out = []
  // ragged: how unevenly the rows begin and end. wave: how much the hand strays from level, in px.
  const starts = Array.from({length: down}, () => [ragged && r.between(0, ragged), ragged && r.between(0, ragged)]), [p, q] = wave ? [r.between(0, 6), r.between(0, 6)] : [0, 0]
  const strays = x => wave && wave * (.6 * Math.sin(x / w * 5.1 + p) + .4 * Math.sin(x / w * 11.7 + q))
  for (let v = 0; v < down; v++) for (let i = 0; i < across; i++) {
    const n = v % 2 ? across - 1 - i : i, [s, e] = starts[v], x = ax + s + (w - 2 * ax - s - e) * n / (across - 1), y = strays(x) + (down === 1 ? h / 2 : wide + (h - 2 * wide) * v / (down - 1))
    out.push({brush: 'quill', size: sizeFor('quill', broad), dab: true, damp: 1, water: out.length ? water : line, pigment: 0, lean: 0, line: [[x + r.between(-askew, askew) * wide, y + r.between(-askew, askew) * wide]], ...(out.length && {wet: true})})
  }
  return out
}
export const flat = (w, h, o = {}) => ({brush: 'flat', size: sizeFor('flat', h), angle: 0, water: 1, pigment: 0, release: .05, load: 2, speed: .2, line: sweep(h / 2, 8, w - 8, .5), ...o})
export const stroke = (y, x0, x1, broad, o = {}) => ({wet: true, brush: 'round', size: sizeFor('round', broad), water: .9, release: .1, load: 1.4, lean: 0, pigment: .3, line: sweep(y, x0, x1), ...o})
export const after = (n, y) => Array.from({length: n}, (_, i) => ({wet: true, brush: 'round', size: sizeFor('round', 3), water: 1, pigment: 0, line: [[-30 + 2 * i, y], [-28 + 2 * i, y]]}))
export const lift = (y, x0, x1, broad, takes, o = {}) => ({wet: true, lift: 'damp', takes, water: .85, brush: 'round', size: sizeFor('round', broad), lean: 0, line: sweep(y, x0, x1), ...o})
export const graded = (w, h, n, lo, hi, colour, {exp = 1.4, m = 24, broad = h * .22} = {}) => Array.from({length: n}, (_, i) => stroke(h * (i + .5) / n, m, w - m, broad, {load: 1.6, press: [1, 1], speed: .3, release: .05, colour, pigment: lo + (hi - lo) * (i / Math.max(1, n - 1)) ** exp}))
export const patch = (x, y, wide, broad, colour, pigment) => stroke(y, x - wide / 2, x + wide / 2, broad, {water: 1, colour, pigment})

// Only what shows (alpha over 5), and how large that is on the page.
export function render(painting, k = 1) {
  const p = paint(painting, {scale: 3 / k})
  let x0 = p.w, y0 = p.h, x1 = 0, y1 = 0
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.data[4 * (y * p.w + x) + 3] > 5) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1) }
  const w = x1 - x0, h = y1 - y0, data = new Uint8ClampedArray(4 * w * h)
  for (let y = 0; y < h; y++) data.set(p.data.subarray(4 * ((y + y0) * p.w + x0), 4 * ((y + y0) * p.w + x1)), 4 * w * y)
  return {w, h, data, width: w / 3, height: h / 3}
}
// A wet place with a calm foot: small touches close together along the lower edge, larger ones
// above, where the shore will not be seen. foot is how high the calm part is.
export function wet(r, w, h, k, {broad = 4.5, dense = 4, foot = 3, line = 1, ragged = 4, wave = .7, askew = .05, above = 10, water = 1} = {}) {
  const wide = broad * k * 1.35, high = 2 * wide + (foot - 1) * wide * .9
  const low = dabs(r, w, high, {broad: broad * k, dense, rows: foot, ragged: ragged * k, wave: wave * k, line, askew, water}).map(s => ({...s, line: s.line.map(([x, y]) => [x, y + h - high])}))
  const up = dabs(r, w - 6 * k, h - high * .55, {broad: above * k, dense: 1.3, ragged: ragged * k, askew: .1, water}).map(s => ({...s, wet: true, line: s.line.map(([x, y]) => [x + 3 * k, y])}))
  return [...low, ...up]
}
// The flat brush does not get broader than some 150 px: two pulls for more.
export const flats = (w, h, o = {}) => h < 120 ? [flat(w, h, o)] : [flat(w, h, {...o, size: sizeFor('flat', h * .62), line: sweep(h * .31, 8, w - 8, .5)}), flat(w, h, {...o, size: sizeFor('flat', h * .62), line: sweep(h * .69, 8, w - 8, .5), wet: true})]
// The darkest paint, as a colour on the page: the part (of 1000) of all pixels that is darker.
export function darkest({data, w, h}, part) {
  const all = []
  for (let i = 0; i < w * h; i++) { const a = data[4 * i + 3] / 255; all.push([255, 243, 227].map((p, c) => p * (1 - a) + data[4 * i + c] * a)) }
  const lum = ([r, g, b]) => .2126 * r + .7152 * g + .0722 * b
  all.sort((a, b) => lum(a) - lum(b))
  return '#' + all[Math.floor(all.length * part / 1000)].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
}
