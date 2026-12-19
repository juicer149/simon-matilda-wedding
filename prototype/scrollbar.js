// The page's scroll bar, painted over the page. The browser's own scroll bar
// is hidden (css/scrollbar.css) so it takes no width and the layout never
// jumps when the page grows past the screen. Scrolling itself stays the
// browser's: wheel, touch, keys and find-in-page all work as before, and this
// only shows where you are, and lets a mouse drag the thumb or click the rail.
// Look and timing come from tokens.css.
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
const ms = name => parseFloat(token(name)) || 0
const MIN_THUMB = 56   // px: short enough to see the page is long, long enough to grab

const make = (tag, className) => Object.assign(document.createElement(tag), {className})

export function paintScrollbar() {
  const root = document.scrollingElement
  const bar = make('div', 'scrollbar')
  const rail = make('span', 'rail')
  const thumb = make('span', 'thumb')
  bar.append(rail, thumb)
  bar.setAttribute('aria-hidden', 'true')
  document.body.append(bar)
  document.documentElement.dataset.paintScroll = ''

  let frame = 0
  let rest
  let track = 0     // px the thumb can travel
  let range = 0     // px the page can scroll

  function measure() {
    frame = 0
    const view = root.clientHeight
    range = root.scrollHeight - view
    const scrollable = range > 1
    bar.toggleAttribute('data-scrollable', scrollable)
    if (!scrollable) return
    const height = bar.clientHeight
    const size = Math.min(height, Math.max(MIN_THUMB, height * view / root.scrollHeight))
    track = height - size
    thumb.style.height = size + 'px'
    thumb.style.setProperty('--y', track * Math.min(1, Math.max(0, root.scrollTop / range)) + 'px')
  }
  const schedule = () => { frame ||= requestAnimationFrame(measure) }

  // On a touch screen the bar shows while scrolling and rests soon after.
  function wake() {
    bar.setAttribute('data-active', '')
    clearTimeout(rest)
    if (bar.hasAttribute('data-dragging')) return
    rest = setTimeout(() => bar.removeAttribute('data-active'), ms('--dur-scroll-rest'))
  }

  addEventListener('scroll', () => { schedule(); wake() }, {passive: true})
  addEventListener('resize', schedule)
  // The page grows and shrinks as parts of the form open and close.
  const watcher = new ResizeObserver(schedule)
  watcher.observe(document.body)
  watcher.observe(document.querySelector('main'))
  schedule()

  // A mouse: drag the thumb, or click the rail to move a screen towards it.
  // The whole width of the bar takes the click, so the slim thumb is easy to hold.
  let grab = null
  const onThumb = y => { const box = thumb.getBoundingClientRect(); return y >= box.top && y <= box.bottom }
  bar.addEventListener('pointermove', event => {
    if (!grab) bar.toggleAttribute('data-over-thumb', onThumb(event.clientY))
    else if (track) root.scrollTop = grab.top + (event.clientY - grab.y) * range / track
  })
  bar.addEventListener('pointerleave', () => bar.removeAttribute('data-over-thumb'))
  bar.addEventListener('pointerdown', event => {
    if (event.button || !bar.hasAttribute('data-scrollable')) return
    event.preventDefault()
    if (onThumb(event.clientY)) {
      bar.setPointerCapture(event.pointerId)
      grab = {y: event.clientY, top: root.scrollTop}
      bar.setAttribute('data-dragging', '')
      wake()
    } else {
      const above = event.clientY < thumb.getBoundingClientRect().top
      root.scrollBy({top: (above ? -1 : 1) * root.clientHeight * .9, behavior: reduced.matches ? 'auto' : 'smooth'})
    }
  })
  const release = () => {
    if (!grab) return
    grab = null
    bar.removeAttribute('data-dragging')
    wake()
  }
  bar.addEventListener('pointerup', release)
  bar.addEventListener('pointercancel', release)
}
