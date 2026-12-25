// The paintings at the head and foot of the page change at once when the page
// does: another page, or the form opening out under them. The old ones are
// left lying over the new for a moment, and fade.
import {duration, reduced} from './motion.js'

// Call before the change; the returned function after it.
export function keepPaint() {
  const page = document.querySelector('.page'), time = duration('--dur-page')
  if (reduced.matches || !time) return () => {}
  const {backgroundImage, backgroundPosition, backgroundSize, backgroundRepeat, backgroundBlendMode, backgroundColor} = getComputedStyle(page)
  const height = page.offsetHeight
  const old = Object.assign(document.createElement('div'), {className: 'old-paint', ariaHidden: 'true'})
  Object.assign(old.style, {backgroundImage, backgroundPosition, backgroundSize, backgroundRepeat, backgroundBlendMode, backgroundColor})
  return () => {
    // Never longer than the new page, which it must not make longer.
    old.style.height = Math.min(height, page.offsetHeight) + 'px'
    page.prepend(old)
    old.animate({opacity: [1, 0]}, {duration: time, fill: 'forwards'}).finished.finally(() => old.remove())
  }
}
