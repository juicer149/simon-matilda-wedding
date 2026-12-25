// Watercolour motion shared by the pages: an alpha mask that lets paint
// settle on the paper, or lift off it, in blooms and grain.
export const reduced = matchMedia('(prefers-reduced-motion: reduce)')

// --ease-glide in tokens.css, for what is moved from here.
export const GLIDE = 'cubic-bezier(.45, 0, .2, 1)'

// A time in ms from tokens.css.
export const duration = name => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0

const SIZE = 156, STEPS = 26
const masks = []
let context, frame, noise

function prepare() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  context = canvas.getContext('2d')
  frame = context.createImageData(SIZE, SIZE)
  noise = new Float32Array(SIZE * SIZE)
  const mix = (a, b, t) => a + (b - a) * t
  // Broad blooms first, then smaller shifts and the grain of the paper.
  for (const size of [32, 14, 5, 1]) {
    const grid = Array.from({length: 160 * 160}, () => Math.random() - .5)
    for (let i = 0; i < noise.length; i++) {
      const x = i % SIZE / size, y = Math.floor(i / SIZE) / size
      const k = Math.floor(x) + 160 * Math.floor(y)
      noise[i] += mix(mix(grid[k], grid[k + 1], x % 1), mix(grid[k + 160], grid[k + 161], x % 1), y % 1) * size ** .4 * .21
    }
  }
}

function mask(step) {
  if (!noise) prepare()
  if (!masks[step]) {
    for (let i = 0; i < noise.length; i++) frame.data[i * 4 + 3] = 255 * (.5 + 3 * (step / STEPS * 2 - 1 + noise[i]))
    context.putImageData(frame, 0, 0)
    masks[step] = `url(${context.canvas.toDataURL()})`
  }
  return masks[step]
}

// The masks are made one at a time while nothing else happens, so that none
// has to be made in the middle of a movement.
const later = window.requestIdleCallback ?? (run => setTimeout(run, 60))
function warm(step) {
  if (reduced.matches || step > STEPS) return
  mask(step)
  later(() => warm(step + 1))
}
const whenLoaded = () => setTimeout(() => later(() => warm(0)), duration('--dur-page'))
document.readyState === 'complete' ? whenLoaded() : addEventListener('load', whenLoaded, {once: true})

const clamp = value => Math.max(0, Math.min(1, value))

// Shows an element painted to p, from 0 (blank) to 1. With done the mask is
// taken away, so finished text is drawn plainly.
export function paint(element, p, done = false) {
  element.style.maskImage = done ? '' : mask(Math.round(clamp(p) * STEPS))
  element.style.maskSize = done ? '' : '100% 100%'
}
// The same, for text inside a panel that is opening: the space comes first.
export const paintLate = (element, p, done) => paint(element, (p - .22) / .7, done)

// Paints an element in, or off with reverse. A newer call on the same
// element takes over from an older one, and goes on from where that one had
// come, so that a change of mind never makes the paint jump. With hold, paint
// lifted off stays off until the caller paints the element again.
const turns = new WeakMap()
export function pigment(element, {reverse = false, time = duration('--dur-page'), hold = false} = {}) {
  const from = turns.get(element)?.p ?? Number(reverse), to = Number(!reverse)
  const turn = {p: from}
  turns.set(element, turn)
  if (reduced.matches || !time) {
    turns.delete(element)
    paint(element, 1, true)
    return Promise.resolve()
  }
  const start = performance.now()
  return new Promise(resolve => {
    function tick(now) {
      if (turns.get(element) !== turn) return resolve()
      const t = clamp((now - start) / time)
      turn.p = from + (to - from) * t
      paint(element, turn.p)
      if (t < 1) return requestAnimationFrame(tick)
      turns.delete(element)
      if (!(hold && reverse)) paint(element, 1, true)
      resolve()
    }
    tick(start)
  })
}
