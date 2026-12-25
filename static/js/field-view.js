// On a phone the keyboard covers half the page. When it opens for a text
// field, or the next field is chosen with it open, the field and its label
// move to a calm place in what is still visible.
//
// The phone moves the page too, in its own time, and a card may still be
// opening. So nothing is measured once and trusted: the field is followed for
// a moment, and moved only while everything stands still.
import {reduced} from './motion.js'

const TEXT = ':is(input:not([type="radio"], [type="checkbox"], [type="hidden"]), textarea)'
const KEYBOARD = 120     // px: more than the browser's own bars take when they come and go
const STILL = 100        // ms without movement
const FOLLOW = 2500      // ms a field is followed after it was chosen
const MOVES = 4          // a page that cannot come closer is left as it is

export function fieldView() {
  const view = window.visualViewport
  if (!view || !matchMedia('(pointer: coarse)').matches) return
  let width = view.width, tallest = view.height
  let following = null
  const keyboard = () => tallest - view.height >= KEYBOARD

  // How far the page should scroll, or 0 where the field is well placed.
  function distance(box) {
    const top = box.top - view.offsetTop
    const room = view.height - box.height
    if (top >= Math.min(12, room * .15) && top <= Math.max(12, room * .55)) return 0
    return Math.round(top - Math.max(12, room * .35))
  }
  function move(by) {
    // The last field has too little page below it to come up over the keyboard.
    const page = document.scrollingElement
    const missing = by - (page.scrollHeight - page.clientHeight - page.scrollTop)
    if (missing > 0) document.body.style.paddingBottom = parseFloat(getComputedStyle(document.body).paddingBottom) + missing + 'px'
    scrollBy({top: by, behavior: reduced.matches ? 'instant' : 'smooth'})
  }
  function follow(field) {
    const mine = following = {}
    const block = field.closest('.field') ?? field
    const end = performance.now() + FOLLOW
    let last = '', since = 0, moves = 0
    function tick(now) {
      if (following !== mine || now > end || document.activeElement !== field || view.scale > 1.1) return
      const box = block.getBoundingClientRect()
      const state = [box.top, box.height, view.offsetTop, view.height].map(Math.round).join()
      if (state !== last) [last, since] = [state, now]
      else if (keyboard() && now - since >= STILL) {
        const by = distance(box)
        if (by && ++moves > MOVES) return
        if (by) move(by)
        since = now
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }

  document.addEventListener('focusin', event => {
    following = null
    if (event.target.matches(TEXT)) follow(event.target)
  })
  // A guest who scrolls on their own is left alone.
  document.addEventListener('touchmove', () => { following = null }, {passive: true})
  view.addEventListener('resize', () => {
    if (view.width !== width) [width, tallest] = [view.width, 0]     // the phone was turned
    tallest = Math.max(tallest, view.height)
    if (!keyboard()) document.body.style.paddingBottom = ''
  })
}
