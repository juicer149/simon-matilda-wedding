// The flower's paint, made once per page load: nine petals coloured by a real
// watercolour wash and one green sepal, and for each petal the grainy steps
// in which it settles on the paper. flower.js puts them together.
import {reduced} from './motion.js'

export const WIDTH = 96, HEIGHT = 140, SEPAL = 9, STEPS = 10
const {sin, cos} = Math
export const clamp = x => Math.min(1, Math.max(0, x))
export const ease = x => clamp(x) ** 2 * (3 - 2 * clamp(x))

const SHAPES = [
  'M48 132C41 112 18 98 18 74Q5 48 19 29Q22 18 32 19Q43 8 52 16Q63 10 69 21Q89 26 78 63C80 91 54 109 48 132Z',
  'M48 132Q47 107 21 78Q4 54 23 25Q32 21 41 13Q47 19 58 16Q76 12 81 36C98 69 60 86 48 132Z',
  'M48 132Q46 106 26 86Q15 72 19 54Q17 31 8 24Q21 27 34 19Q53 6 69 29Q89 45 70 84Q52 106 48 132Z',
  'M48 132C10 103 11 67 18 39Q27 48 42 27Q52 17 61 24Q76 25 86 13C75 38 90 61 74 88Q67 105 48 132Z',
  'M48 132C55 92 19 83 26 41Q38 35 40 14Q46 19 48 32Q72 12 77 9Q65 22 70 60C72 92 52 98 48 132Z',
]
// How much apricot and rose there is in each petal, and how much light shines
// through it: less in the programme's flowers than in those seen from above.
const APRICOT = [.12, .87, .41, .8, .2, .6, .35, .76, .53]
const ROSE = [0, .09, .04, .16, .63, 0, .26, .12, 0]
const LIGHT = {upright: .25, above: .4}

// The same flowers every time.
let seed = 175
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647

function surface() {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  return canvas.getContext('2d', {willReadFrequently: true})
}

const raw = []      // per shape: the opaque pigment and the same petal lit from behind
const grain = []    // per petal: STEPS - 1 masks, from the first specks to nearly dry
const mixed = new Map()

// Lays the pigment of wash (the pixels of petal-wash.webp) in a petal's shape.
function lay(k, wash) {
  const context = surface()
  context.fill(new Path2D(SHAPES[k % 5]))
  const image = context.getImageData(0, 0, WIDTH, HEIGHT)
  const dense = image.data, shape = dense.slice(), lit = new Uint8ClampedArray(dense.length)
  for (let y = 3; y < HEIGHT - 3; y++) for (let x = 3; x < WIDTH - 3; x++) {
    const i = 4 * (WIDTH * y + x)
    // A trembling hand along the edge.
    const dx = Math.round(1.05 * sin(y * .43 + k) + .65 * sin(y * .12) + 1.2 * (random() - .5))
    const dy = Math.round(1.07 * cos(x * .33) + 1.4 * (random() - .5))
    const j = i + 4 * (dx + WIDTH * dy)
    if (!shape[j + 3]) {
      dense[i + 3] = 0
      continue
    }
    const edge = Math.min(shape[j - 5], shape[j + 11], shape[j - 765], shape[j + 771]) < 100
    const from = 4 * (92 * (Math.floor(.74 * y) + k % 3 * 3) + Math.floor((k % 2 ? WIDTH - x : x) * .93))
    const paint = clamp((241 - wash[from + 1]) / 95)
    const speck = (random() - .5) * .24
    const vein = Math.max(0, cos((x - 48 + 5 * sin(y * .046 + k)) / (1.1 + (130 - y) * .036) * 2.1)) ** 14 * .11
    const depth = clamp(.05 + .39 * paint + .47 * (y / 135) ** 2 + speck + vein + (edge ? .26 : 0) + .07 * sin(x * .31 + y * .12 + k))
    const green = k === SEPAL
    dense[i] = green ? 190 - 91 * depth : 255 - 80 * depth
    dense[i + 1] = green ? 180 - 81 * depth : 226 - 123 * depth
    dense[i + 2] = green ? 104 - 58 * depth : 164 - 124 * depth
    dense[i + 3] = 255 * clamp(.43 + .28 * paint + .12 * sin(x * .14 + k) + .16 * y / 135 + speck + (edge ? .24 : 0))
    if (green) continue
    const root = ease((y - 60) / 66)
    const fold = sin(.095 * x + .012 * y + k * .78 + .6 * sin(.06 * y)) * .5 + .5
    const pool = clamp(.45 * paint + .42 * root + .23 * fold + .13 * speck + .84 * vein)
    const clear = (edge ? .22 + .45 * fold : 1) * clamp(1.14 - 1.25 * pool - .26 * root + .18 * cos(.15 * y + .09 * x + k))
    lit[i] = dense[i] + (255 - dense[i]) * clear * .89
    lit[i + 1] = dense[i + 1] + (242 - dense[i + 1]) * clear * .55 + 5 * root
    lit[i + 2] = dense[i + 2] + (192 - dense[i + 2]) * clear * .4 - 20 * pool
    lit[i + 3] = dense[i + 3] * (1 - .93 * clear)
  }
  raw[k] = {dense, lit}
}

// Which specks of a petal come first. Skipped when nothing is to move.
function dry(k) {
  const order = Float32Array.from({length: WIDTH * HEIGHT}, (_, i) => {
    const x = i % WIDTH, y = Math.floor(i / WIDTH)
    return .12 * sin(.11 * x + .15 * y + k) + .14 * cos(.07 * y - .16 * x) + .07 * sin(.46 * y + .32 * x)
      + .11 * (random() - .5) + .28 * (y / HEIGHT - .5)
  })
  grain[k] = Array.from({length: STEPS - 1}, (_, step) => {
    const context = surface(), image = context.createImageData(WIDTH, HEIGHT)
    for (let i = 0; i < order.length; i++) image.data[i * 4 + 3] = 255 * clamp(.5 + ((step + 1) / STEPS - .5 + order[i]) * 2.4)
    context.putImageData(image, 0, 0)
    return context.canvas
  })
}

export function prepare(washImage) {
  const context = surface()
  context.drawImage(washImage, 0, 0)
  const wash = context.getImageData(0, 0, 92, 113).data
  for (let k = 0; k <= SEPAL; k++) {
    lay(k, wash)
    if (k !== SEPAL && !reduced.matches) dry(k)
  }
}

// A petal in its colours. A bud's petals are darker, and seen from above a
// bud is the colour of champagne.
function mix(k, view, bud) {
  const context = surface(), image = context.createImageData(WIDTH, HEIGHT), out = image.data
  const {dense, lit} = raw[k]
  const light = k === SEPAL ? 0 : LIGHT[bud ? 'upright' : view]
  for (let i = 0; i < out.length; i += 4) {
    const a = dense[i + 3] * (1 - light), b = lit[i + 3] * light
    out[i + 3] = a + b
    if (!out[i + 3]) continue
    for (let n = 0; n < 3; n++) out[i + n] = (dense[i + n] * a + lit[i + n] * b) / (a + b)
    if (k === SEPAL) continue
    const x = i / 4 % WIDTH, y = Math.floor(i / 4 / WIDTH) / HEIGHT
    const depth = clamp((244 - out[i + 1]) / 137)
    const fold = .67 + .33 * sin(4 * x * .021 + y * 3 + k)
    if (bud && view === 'above') {
      const pigment = clamp(.65 * depth + .4 * y + .1 * fold)
      // Where the paint already lies thick it has gathered, a deeper ochre:
      // the bud stands out on the paper without turning darker all over.
      const gathered = clamp((pigment - .38) / .5)
      out[i] = 254 - 62 * pigment - 62 * gathered
      out[i + 1] = 234 - 98 * pigment - 66 * gathered
      out[i + 2] = 172 - 108 * pigment - 36 * gathered
      out[i + 3] *= 1.14 + .4 * gathered
      continue
    }
    const apricot = APRICOT[k] * (.52 + .48 * fold), rose = ROSE[k] * (.43 + .57 * fold)
    out[i] += apricot * (3 + 11 * depth) + rose * 7 - (bud ? 6 : 0)
    out[i + 1] -= (apricot * (19 + 8 * depth) + rose * 42) * (bud ? 1.04 : 1) + (bud ? 9 : 0)
    out[i + 2] += rose * (12 + 12 * y) - apricot * 12 - (bud ? 9 : 0)
    if (bud) out[i + 3] *= 1.06
  }
  context.putImageData(image, 0, 0)
  return context.canvas
}

// The petal as it is at a step of its drying: a canvas to draw at once, since
// an unfinished one is shared.
let wet
export function petal(k, view, bud, step) {
  const key = `${k} ${view} ${bud}`
  if (!mixed.has(key)) mixed.set(key, mix(k, view, bud))
  const full = mixed.get(key), mask = grain[k]?.[step - 1]
  if (!mask) return full
  wet ??= surface()
  wet.globalCompositeOperation = 'copy'
  wet.drawImage(full, 0, 0)
  wet.globalCompositeOperation = 'destination-in'
  wet.drawImage(mask, 0, 0)
  return wet.canvas
}
