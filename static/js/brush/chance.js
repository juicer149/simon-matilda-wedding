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
