// Revealing and hiding parts of the form without a jump. The page first
// makes room, sliding what lies below down smoothly, and only then does the
// new part fade in, in the space made for it. Hiding runs the other way:
// fade out, then close the gap. Timing and easing come from tokens.css.
// With reduced motion the part simply appears or goes.
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
const ms = name => parseFloat(token(name)) || 0
const running = new WeakMap()

function stop(element) {
  running.get(element)?.forEach(animation => animation.cancel())
  running.delete(element)
}

async function play(element, steps) {
  const animations = []
  running.set(element, animations)
  for (const [keyframes, options] of steps) {
    const animation = element.animate(keyframes, {fill: 'both', ...options})
    animations.push(animation)
    try {
      await animation.finished
    } catch {
      return false  // cancelled by a newer reveal or conceal
    }
  }
  animations.forEach(animation => animation.cancel())
  running.delete(element)
  return true
}

// Where the content below the element starts, with the element shown at zero
// height. Margins collapse differently once it is in the flow; the difference
// is folded into the slide, so nothing below jumps.
function offset(element) {
  const next = element.nextElementSibling
  if (!next) return 0
  const {hidden, style} = element
  const saved = [style.height, style.overflow]
  element.hidden = true
  const gone = next.getBoundingClientRect().top
  element.hidden = false
  style.height = '0px'
  style.overflow = 'hidden'
  const flat = next.getBoundingClientRect().top
  ;[style.height, style.overflow] = saved
  element.hidden = hidden
  return flat - gone
}

export async function reveal(element) {
  if (!element.hidden && !running.has(element)) return
  stop(element)
  element.hidden = false
  if (reduced.matches) return
  const jump = offset(element)
  const height = element.scrollHeight
  const margin = getComputedStyle(element).marginBottom
  const glide = token('--ease-glide'), fade = token('--ease-fade')
  element.style.overflow = 'hidden'
  await play(element, [
    [[{height: '0px', marginBottom: -jump + 'px', opacity: 0}, {height: height + 'px', marginBottom: margin, opacity: 0}], {duration: ms('--dur-make-room'), easing: glide}],
    [[{opacity: 0}, {opacity: 1}], {duration: ms('--dur-appear'), easing: fade}],
  ])
  element.style.overflow = ''
}

export async function conceal(element) {
  stop(element)
  if (reduced.matches || element.hidden) {
    element.hidden = true
    return true
  }
  const jump = offset(element)
  const height = element.getBoundingClientRect().height
  const margin = getComputedStyle(element).marginBottom
  element.style.overflow = 'hidden'
  const done = await play(element, [
    [[{opacity: 1}, {opacity: 0}], {duration: ms('--dur-leave'), easing: token('--ease-fade')}],
    [[{height: height + 'px', marginBottom: margin, opacity: 0}, {height: '0px', marginBottom: -jump + 'px', opacity: 0}], {duration: ms('--dur-make-room'), easing: token('--ease-glide')}],
  ])
  element.style.overflow = ''
  if (done) element.hidden = true
  return done
}
