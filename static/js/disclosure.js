// Rows where at most one is open. The flower, the height and the paint share
// one progress value, so a quick second tap runs them back from where they are.
import {flower} from './flower.js'
import {keepAt, untilScrolled} from './hold.js'
import {duration, paintLate, reduced} from './motion.js'

// Takes over the .disclosure rows of a page. drawContent(content, progress,
// done) can replace how a panel's content is painted. Returns open(index),
// which opens a row in place if none is open.
export function disclosureGroup(items, drawContent = paintLate) {
  const rows = [...items].map(item => {
    const panel = item.querySelector('.disclosure-panel')
    return {
      item, panel,
      button: item.querySelector('.disclosure-toggle'),
      content: panel.firstElementChild,
      flower: flower(item.querySelector('.sprig')),
      progress: 0,
    }
  })
  let active = null
  let frame, held

  // The tapped row stays where it is while a row above it folds. Near the top
  // the page cannot be scrolled that far: then the row takes what is left in
  // one even movement, from the first moment, and is never let go of midway.
  function hold(row, folds) {
    const top = row.button.getBoundingClientRect().top, left = Math.max(0, folds - scrollY)
    const mine = held = untilScrolled()
    return t => {
      if (mine.signal.aborted || !row.button.isConnected) return
      keepAt(row.button, top - left * t * t * (3 - 2 * t))
    }
  }

  function update(row, open) {
    row.button.setAttribute('aria-expanded', open)
    row.panel.inert = !open
    row.item.classList.toggle('open', open)
  }

  function toggle(next, inPlace = false) {
    cancelAnimationFrame(frame)
    held?.abort()
    // Only what folds above can move the tapped row. Measured before anything changes.
    const above = rows.slice(0, rows.indexOf(next)).filter(row => row.progress)
    const folds = above.reduce((sum, row) => sum + row.panel.getBoundingClientRect().height, 0)
    const keep = above.length && !inPlace ? hold(next, folds) : null
    const previous = active
    active = next === active ? null : next
    if (previous) update(previous, false)
    if (active) update(active, true)

    const start = performance.now()
    const steps = rows.filter(row => row.progress !== Number(row === active) || row.moving).map(row => {
      const to = Number(row === active)
      return {row, from: row.progress, to, height: row.content.getBoundingClientRect().height}
    })
    const length = duration('--dur-bloom') * Math.max(0, ...steps.map(step => Math.abs(step.to - step.from)))

    function draw(now) {
      const t = reduced.matches || !length ? 1 : Math.max(0, Math.min(1, (now - start) / length))
      let total = 0
      for (const step of steps) {
        const p = step.row.progress = t === 1 ? step.to : step.from + (step.to - step.from) * t
        step.space = p * p * (3 - 2 * p)
        total += step.space
      }
      for (const {row, height, space} of steps) {
        row.moving = t < 1
        // Several panels may still be closing: they share the reserved space.
        row.panel.style.height = t === 1 || inPlace ? '' : height * space / Math.max(1, total) + 'px'
        drawContent(row.content, row.progress, t === 1)
        row.flower.set(row.progress)
      }
      keep?.(t)
      if (t < 1) frame = requestAnimationFrame(draw)
      else held?.abort()
    }
    draw(start)
  }

  for (const row of rows) {
    update(row, false)
    row.button.addEventListener('click', () => toggle(row))
  }
  return index => { if (!active && rows[index]) toggle(rows[index], true) }
}
