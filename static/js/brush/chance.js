// Smooth noise for whole fields of pixels. Everything that is uneven in a wash
// reads the same tables, each from a place of its own: making a table for every
// stroke, as the pen does, would cost more than painting a small mark.
import {createRandom} from './../pen/random.js'

const SIDE = 64, random = createRandom(29)
const table = Float32Array.from({length: SIDE * SIDE}, () => random() * 2 - 1)

// From -1 to 1. Repeats itself after 64 in either direction.
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
  const left = i & 63, right = left + 1 & 63, above = (j & 63) * SIDE, below = (j + 1 & 63) * SIDE
  const a = table[above + left], b = table[below + left]
  const high = a + (table[above + right] - a) * u
  return high + (b + (table[below + right] - b) * u - high) * v
}

// The surface of the paper: hollows and hills without any direction, which a
// table of plain chance would not have. White noise, softened twice over, one
// cell to a part of a px; the same sheet for every painting.
const CELL = .42, WIDE = 256, MASK = WIDE - 1
const rough = Float32Array.from({length: WIDE * WIDE}, () => random() * 2 - 1)
function soften(field, spread) {
  const reach = Math.ceil(spread * 2.5), weight = Array.from({length: 2 * reach + 1}, (_, i) => Math.exp(-(((i - reach) / spread) ** 2) / 2))
  const over = (from, dx, dy) => {
    const to = new Float32Array(from.length)
    for (let y = 0; y < WIDE; y++) for (let x = 0; x < WIDE; x++) {
      let sum = 0
      for (let i = -reach; i <= reach; i++) sum += weight[i + reach] * from[(y + i * dy & MASK) * WIDE + (x + i * dx & MASK)]
      to[y * WIDE + x] = sum
    }
    return to
  }
  const out = over(over(field, 1, 0), 0, 1), size = Math.sqrt(out.reduce((sum, v) => sum + v * v, 0) / out.length)
  return out.map(v => v / size)
}
const fine = soften(rough, .8), broad = soften(rough.slice().reverse(), 2.4)
const paper = fine.map((v, i) => Math.max(-1, Math.min(1, .27 * v + .3 * broad[i])))
// What settles in it: a fine and even grain, and here and there a dark speck.
const grain = soften(rough.slice().reverse(), .85).map(v => .3 * v + .6 * Math.max(0, v - 1.5))

// From -1, a hill, to 1, a hollow.
export const paperAt = (x, y) => at(paper, x, y)
export const grainAt = (x, y) => at(grain, x, y)
function at(paper, x, y) {
  x /= CELL
  y /= CELL
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, left = i & MASK, right = left + 1 & MASK, above = (j & MASK) * WIDE, below = (j + 1 & MASK) * WIDE
  const high = paper[above + left] * (1 - u) + paper[above + right] * u, low = paper[below + left] * (1 - u) + paper[below + right] * u
  return high + (low - high) * v
}
