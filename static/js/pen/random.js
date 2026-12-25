// Chance that can be repeated: the same seed gives the same drawing.
export function createRandom(seed) {
  let a = Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9
  const random = () => {
    a = a + 0x6d2b79f5 | 0
    let t = Math.imul(a ^ a >>> 15, 1 | a)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
  random.between = (low, high) => low + (high - low) * random()
  random.gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())
  random.chance = p => random() < p
  return random
}

// Smooth noise from -1 to 1, in one or two directions.
export function createNoise(random) {
  const grid = Float32Array.from({length: 4096}, () => random() * 2 - 1)
  const ease = t => t * t * (3 - 2 * t)
  return (x, y = 0) => {
    const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j)
    const at = (a, b) => grid[(i + a & 63) + (j + b & 63) * 64]
    return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v
  }
}

export const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x))
export const smooth = x => (x = clamp(x), x * x * (3 - 2 * x))
