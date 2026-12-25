// Keeps something in its place on the screen while what is above it changes
// height, until the guest moves the page on their own.
const EDGES = ['ArrowUp', 'ArrowDown', 'Home', 'End']
function scrolls({key, target}) {
  if (key === 'PageUp' || key === 'PageDown') return true
  if (key === ' ') return !target.closest('button, a, input, textarea')     // there it presses or types
  return EDGES.includes(key) && !target.closest('input, textarea')
}

// The signal is aborted when the guest scrolls. Abort it when done, too.
export function untilScrolled() {
  const own = new AbortController(), {signal} = own
  for (const type of ['touchmove', 'wheel']) addEventListener(type, () => own.abort(), {passive: true, signal})
  addEventListener('keydown', event => { if (scrolls(event)) own.abort() }, {signal})
  return own
}

// Moves the page so that the element is top px down the screen, as far as the
// page can be scrolled.
export function keepAt(element, top) {
  const by = element.getBoundingClientRect().top - top
  if (by) scrollBy({top: by, behavior: 'instant'})
}
