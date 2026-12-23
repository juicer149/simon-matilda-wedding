// A box to tick, painted as part of the card: pale pigment that runs and dries,
// gathered darker where the brush went round. No two are alike.
const SIZE = 96      // shown at about 30px: sharp on a phone

// The paint inside and along the edge, and the dry line some strokes leave.
export const TONES = {
  sage: {wash: [142, 160, 128], pool: [72, 94, 74], dry: [156, 128, 70]},
  blue: {wash: [128, 160, 180], pool: [62, 90, 116], dry: [120, 130, 120]},
  champagne: {wash: [224, 190, 128], pool: [142, 112, 58], dry: [120, 130, 100]},
}

export function createPaintBox(tone = TONES.blue) {
  let seed = Math.floor(Math.random() * 2000000) + 1
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const grid = Array.from({length: 4096}, () => random() * 2 - 1)
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j
    const at = offset => grid[(i + j * 64 + offset) & 4095]
    return (at(0) * (1 - u) + at(1) * u) * (1 - v) + (at(64) * (1 - u) + at(65) * u) * v
  }
  const clamp = x => Math.min(1, Math.max(0, x))

  // The square, painted by hand: a little turned, its sides neither straight
  // nor equally long.
  const turn = (random() - .5) * .14, cos = Math.cos(turn), sin = Math.sin(turn)
  const half = () => SIZE * (.33 + .05 * random())
  const left = half(), right = half(), top = half(), bottom = half()

  const image = new ImageData(SIZE, SIZE), pixels = image.data
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const broad = noise(x / 25, y / 25), middle = noise(x / 9, y / 9), grain = noise(x / 2.2, y / 2.2)
    const dx = x - SIZE / 2, dy = y - SIZE / 2
    const u = dx * cos + dy * sin + 3.2 * middle + 1.2 * grain, v = dy * cos - dx * sin + 3.2 * noise(x / 9 + 17, y / 9) + 1.2 * grain
    // Distance inside the edge, in pixels. Corners are soft.
    const nx = Math.abs(u) / (u < 0 ? left : right), ny = Math.abs(v) / (v < 0 ? top : bottom)
    const inside = (1 - (nx ** 7 + ny ** 7) ** (1 / 7)) * SIZE * .36
    if (inside <= -1) continue
    const pool = Math.exp(-(((inside - 3.4) / (3 + 1.6 * broad)) ** 2))     // where the water dried
    const dark = clamp(pool * (.95 + .35 * middle) + .12 * broad)
    const dry = clamp((noise(x / 14 + 31, y / 14) - .12) * 3) * Math.exp(-(((inside - 1.2) / 1.6) ** 2))
    const light = 26 * clamp(noise(x / 18 + 5, y / 18 + 9) * 1.6)           // a bloom of clear water
    const i = 4 * (x + y * SIZE)
    for (let n = 0; n < 3; n++) {
      const paint = tone.wash[n] * (1 - dark) + tone.pool[n] * dark + light * (1 - dark) + 9 * grain
      pixels[i + n] = paint * (1 - dry) + tone.dry[n] * dry
    }
    const body = .34 + .17 * broad + .1 * middle + .1 * grain + .62 * pool + .5 * dry
    pixels[i + 3] = 255 * clamp(body) * clamp((inside + 1) / 2)
  }

  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const context = canvas.getContext('2d')
  context.putImageData(image, 0, 0)
  // A few drops beside it.
  for (let n = 0; n < 4; n++) {
    const angle = random() * 2 * Math.PI, far = SIZE * (.42 + .06 * random())
    context.fillStyle = `rgb(${tone.pool} / ${.25 + .35 * random()})`
    context.beginPath()
    context.arc(SIZE / 2 + Math.cos(angle) * far, SIZE / 2 + Math.sin(angle) * far, .5 + 1.6 * random() ** 2, 0, 2 * Math.PI)
    context.fill()
  }
  return `url("${canvas.toDataURL()}")`
}
