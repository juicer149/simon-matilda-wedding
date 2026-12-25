// The paper: hot pressed, cold pressed or rough. What is in one of them, and where
// from, is in tools/brush/PAPER.md.
//
// The surface is hills and hollows that lie the same way for every painting, at their
// real size: a px is a quarter of a millimetre. Everything that feels the paper reads
// the same place of it. So the hollow that a dry brush leaves white is the one that
// the pigment settles in when it is wet.
import {createRandom} from './../pen/random.js'

export const SHEETS = {
  // Pressed between hot rollers: next to smooth, and so dense that the paint stays on top
  // of it for longer.
  hot: {tooth: .22, drinks: .35, clouds: 1.5, surface: {seed: 3, cell: .42, fine: 1, wide: 3, fibre: .8, pits: 0}},
  // Pressed cold against felt: dimples a millimetre or so apart.
  cold: {tooth: .55, drinks: .45, clouds: 1, surface: {seed: 5, cell: .42, fine: 1, wide: 7, fibre: 1.1, pits: .13}},
  // Dried as the felt left it: farther between the hollows, and deep ones.
  rough: {tooth: .85, drinks: .75, clouds: .7, surface: {seed: 7, cell: .55, fine: 2, wide: 8, fibre: 1, pits: .2}},
}

// A surface: how deep it is at each place of a table, that repeats itself, from -1, a
// hill, to 1, a hollow. Chance, softened a little and with all that is broad taken away:
// that gives pebbles of about the same size, without any direction. pits is how much
// deeper the hollows are than the hills are high.
const SIDE = 512, MASK = SIDE - 1, made = new Map()
function surfaceOf(name) {
  if (!made.has(name)) {
    const {seed, cell, fine, wide, fibre, pits} = SHEETS[name].surface, random = createRandom(seed), chance = Float32Array.from({length: SIDE * SIDE}, () => random() * 2 - 1)
    const small = soften(chance, fine, 2), large = soften(chance, wide, 2), threads = even(soften(chance.slice().reverse(), 1, 1))
    const pebbles = even(small.map((much, i) => much - .6 * large[i])).map((much, i) => much + fibre * threads[i])
    made.set(name, {cell, deep: even(pebbles.map(much => much + pits * much * much)).map(much => Math.max(-1, Math.min(1, much / 2.6)))})
  }
  return made.get(name)
}
// The mean is 0 and the spread 1.
function even(field) {
  const mean = field.reduce((sum, much) => sum + much, 0) / field.length, size = Math.sqrt(field.reduce((sum, much) => sum + (much - mean) ** 2, 0) / field.length)
  return field.map(much => (much - mean) / size)
}
// Averages over 2r + 1 along the rows, written as columns: twice is both ways.
function soften(field, r, times) {
  let from = field.slice(), to = new Float32Array(field.length)
  for (let n = 0; n < 2 * times; n++) {
    for (let j = 0; j < SIDE; j++) {
      const row = j * SIDE
      let sum = 0
      for (let i = -r; i <= r; i++) sum += from[row + (i & MASK)]
      for (let i = 0; i < SIDE; i++) {
        to[i * SIDE + j] = sum / (2 * r + 1)
        sum += from[row + (i + r + 1 & MASK)] - from[row + (i - r & MASK)]
      }
    }
    [from, to] = [to, from]
  }
  return from
}

// How deep the paper is at a place, in px. The table lies a little turned, so that a
// large sheet does not show where it begins again. size is how many times larger than
// it is shown a painting is made: its paper has to be as much larger, or the hollows
// come out finer than those of the paper beside it.
const TURN = .31
export function deepIn(name, size = 1) {
  const {cell, deep} = surfaceOf(name), part = 1 / (cell * size)
  return (x, y) => {
    const u = (x + TURN * y) * part, v = (y - TURN * x) * part, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j
    const left = i & MASK, right = left + 1 & MASK, above = (j & MASK) * SIDE, below = (j + 1 & MASK) * SIDE
    const high = deep[above + left] * (1 - a) + deep[above + right] * a, low = deep[below + left] * (1 - a) + deep[below + right] * a
    return high + (low - high) * b
  }
}
// The same for every pixel of a sheet.
export function reliefOf(name, {left, top, w, h, scale}, size) {
  const at = deepIn(name, size), out = new Float32Array(w * h), part = 1 / scale
  for (let y = 0, k = 0; y < h; y++) for (let x = 0, v = (y + top + .5) * part; x < w; x++, k++) out[k] = at((x + left + .5) * part, v)
  return out
}
