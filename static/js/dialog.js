// The paper dialogs. A button with data-dialog="<id>" opens one: the paper
// first, then its text is painted in. Closing runs it backwards. The page
// behind never scrolls (dialog.css).
import {duration, paint, reduced} from './motion.js'

const wait = time => new Promise(resolve => setTimeout(resolve, time))
export const dialogOpen = () => Boolean(document.querySelector('.wedding-dialog[open]'))

// Whether the last thing done was done with the keyboard. Opened by a finger or
// a mouse, a box takes the focus itself: a ring round the cross would look like
// something chosen.
let keys = false
addEventListener('keydown', () => { keys = true }, true)
addEventListener('pointerdown', () => { keys = false }, true)
export function takeFocus(dialog, control) {
  const target = keys ? control : dialog
  if (target === dialog) dialog.tabIndex = -1
  target.focus({preventScroll: true})
}

function paperDialog(dialog) {
  const content = dialog.querySelector('.dialog-content')
  let progress = 0, turn = 0, closing = false, opener, scroll

  // Resolves when done, or at once when a newer move has taken over.
  function paintTo(target, time) {
    const mine = ++turn, from = progress, start = performance.now()
    const length = time * Math.abs(target - from)
    return new Promise(resolve => {
      function draw(now) {
        if (mine !== turn) return resolve(false)
        const t = length ? Math.max(0, Math.min(1, (now - start) / length)) : 1
        progress = from + (target - from) * t
        paint(content, progress, reduced.matches || progress === 1)
        t < 1 ? requestAnimationFrame(draw) : resolve(true)
      }
      draw(start)
    })
  }
  const keepScroll = () => { if (scrollX !== scroll.x || scrollY !== scroll.y) scrollTo({left: scroll.x, top: scroll.y, behavior: 'instant'}) }

  async function close() {
    if (!dialog.open || closing) return
    closing = true
    await paintTo(0, duration('--dur-dialog-out'))
    delete dialog.dataset.visible
    await wait(duration('--dur-dialog-paper'))
    closing = false
    if (!dialog.open) return   // the page was left meanwhile
    dialog.close()
    keepScroll()
    opener?.focus({preventScroll: true, focusVisible: keys})
  }

  async function open(trigger, focus) {
    if (dialog.open) return
    opener = trigger
    scroll = {x: scrollX, y: scrollY}
    progress = 0
    paint(content, 0, reduced.matches)
    dialog.showModal()
    takeFocus(dialog, focus ?? dialog.querySelector('.dialog-close'))
    keepScroll()
    dialog.scrollTop = 0            // a long one opens at its heading, not at the focused button
    dialog.dataset.visible = ''     // after showModal and focus, so the paper fades in
    await wait(duration('--dur-dialog-paper'))
    if (!closing && dialog.open) paintTo(1, duration('--dur-dialog-in'))
  }

  // Also when navigation.js closes it at once.
  dialog.addEventListener('close', () => { delete dialog.dataset.visible })
  dialog.addEventListener('cancel', event => {
    event.preventDefault()
    close()
  })
  dialog.addEventListener('click', event => {
    const box = dialog.getBoundingClientRect()
    const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom
    if (event.target.closest('.dialog-close') || (event.target === dialog && outside)) close()
  })
  return open
}

// Connects a page's dialogs. prepare[id](trigger, dialog) may set one up as
// it opens and return what to focus. Returns a way to open one without a press.
export function dialogs(page, prepare = {}) {
  const openers = new Map([...page.querySelectorAll('.wedding-dialog')].map(dialog => [dialog.id, {dialog, open: paperDialog(dialog)}]))
  page.addEventListener('click', event => {
    const trigger = event.target.closest('[data-dialog]')
    const target = trigger && openers.get(trigger.dataset.dialog)
    if (target) target.open(trigger, prepare[target.dialog.id]?.(trigger, target.dialog))
  })
  return (id, opener, focus) => openers.get(id)?.open(opener, focus)
}
