// ?intro=dorr: two door leaves swing open and the view travels through the
// doorway to the form. Kept apart from the default intro for comparison.
const find = selector => document.querySelector(selector)

export function setUp() {
  const style = document.createElement('link')
  style.rel = 'stylesheet'
  style.href = 'css/doors.css'
  document.head.append(style)
  find('.painting').innerHTML = `
    <div class="room">
      <div class="light"></div>
      <div class="inside"></div>
      <span class="door left"></span>
      <span class="door right"></span>
    </div>`
  warmUpWhenReady()
}

// Laying out the form for the first time takes a few frames' worth of work
// (15 ms on a phone-sized screen in a test, against 2-4 ms the second time).
// Doing it at the tap would stall the doors just as they start, so it is done
// once while the card is at rest: the form is shown, measured and hidden again
// within one task, which the browser never paints.
function warmUpWhenReady() {
  const root = document.documentElement
  const warm = () => {
    const sheet = find('.sheet')
    const form = find('#rsvp')
    if (find('main').className || !sheet.hidden) return   // already on its way in
    const {dataset: {view}} = sheet
    const hidden = form.hidden
    sheet.dataset.view = 'form'
    sheet.hidden = form.hidden = false
    sheet.getBoundingClientRect()
    sheet.hidden = true
    form.hidden = hidden
    if (view === undefined) delete sheet.dataset.view
    else sheet.dataset.view = view
  }
  const idle = () => (window.requestIdleCallback ?? (callback => setTimeout(callback, 200)))(warm, {timeout: 1500})
  if (root.hasAttribute('data-ready')) idle()
  else new MutationObserver((changes, observer) => {
    if (!root.hasAttribute('data-ready')) return
    observer.disconnect()
    idle()
  }).observe(root, {attributes: true, attributeFilter: ['data-ready']})
}

export async function walkThrough(sheet, form, receipt) {
  const main = find('main')
  sheet.inert = true
  receipt.hidden = true
  // The doors start at the tap. Laying out the form behind them takes a
  // moment, so it waits until the first frame of the doors has been painted.
  main.classList.add('entering')
  await new Promise(requestAnimationFrame)
  await new Promise(requestAnimationFrame)
  const opening = find('.room').getBoundingClientRect()
  const dx = innerWidth / 2 - opening.left - opening.width / 2
  const dy = innerHeight / 2 - opening.top - opening.height / 2
  sheet.hidden = form.hidden = false
  const width = sheet.getBoundingClientRect().width
  const initial = Math.min(opening.width / width, opening.height / innerHeight) * .93

  // Both layers track the same center, with the closer facade moving faster.
  main.style.setProperty('--dx', dx + 'px')
  main.style.setProperty('--dy', dy + 'px')
  main.style.setProperty('--initial', initial)
  main.style.setProperty('--start-y', (innerHeight * (1 - initial) / 2 - dy) + 'px')
  // The doorway ends well beyond every edge of the screen, so the frame and
  // the leaves have left it by the time the form arrives.
  main.style.setProperty('--zoom', Math.max(1.3 / initial, 1.5 * Math.max(innerWidth / opening.width, innerHeight / opening.height)))
  await Promise.allSettled(sheet.getAnimations().map(animation => animation.finished))
  main.classList.remove('entering')
  sheet.inert = false
}
