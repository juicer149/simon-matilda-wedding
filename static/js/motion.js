// How things appear and go, shared by the pages: a plain fade, for now. An
// earlier painted mask, a new picture every frame, flickered in WebKit (Safari,
// and every browser on an iPad); git history has it. Whatever replaces this
// goes through paint() and pigment().
export const reduced = matchMedia('(prefers-reduced-motion: reduce)')

// --ease-glide in tokens.css, for what is moved from here.
export const GLIDE = 'cubic-bezier(.45, 0, .2, 1)'

// A time in ms from tokens.css.
export const duration = name => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0

const clamp = value => Math.max(0, Math.min(1, value))

// Shows an element painted to p, from 0 (blank) to 1. With done the style is
// taken away, and the page's own holds again.
export function paint(element, p, done = false) {
  element.style.opacity = done ? '' : clamp(p).toFixed(3)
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
