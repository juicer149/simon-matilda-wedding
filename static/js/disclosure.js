// Rows where at most one is open. The flower, the height and the paint share
// one progress value, so a quick second tap runs them back from where they are.
import {paintLate, reduced} from './motion.js'

const LENGTH = 840
const EASE = 'cubic-bezier(.45,0,.2,1)'

// Samples the flower's two painted ends once, and scrubs between them.
function bloomTracks(flower) {
  const parts = [...flower.children]
  const sample = open => {
    flower.classList.toggle('bloomed', open)
    return parts.map(part => {
      const {opacity, transform, filter} = getComputedStyle(part)
      return {opacity, transform, filter}
    })
  }
  const closed = sample(false), opened = sample(true)
  return parts.map((part, i) => {
    const track = part.animate([closed[i], opened[i]], {delay: Math.max(0, i - 1) * 31, duration: 650, easing: EASE, fill: 'both'})
    track.pause()
    return track
  })
}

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
      flower: item.querySelector('.sprig'),
      progress: 0,
    }
  })
  let active = null
  let frame

  function update(row, open) {
    row.button.setAttribute('aria-expanded', open)
    row.panel.inert = !open
    row.item.classList.toggle('open', open)
    row.flower.classList.toggle('bloomed', open)
  }

  function toggle(next, inPlace = false) {
    cancelAnimationFrame(frame)
    const previous = active
    active = next === active ? null : next
    if (previous) update(previous, false)
    if (active) update(active, true)

    const start = performance.now()
    const steps = rows.filter(row => row.progress !== Number(row === active) || row.moving).map(row => {
      const to = Number(row === active)
      if (!reduced.matches && !row.tracks) {
        row.tracks = bloomTracks(row.flower)
        row.flower.classList.toggle('bloomed', Boolean(to))
      }
      return {row, from: row.progress, to, height: row.content.getBoundingClientRect().height}
    })
    const length = LENGTH * Math.max(0, ...steps.map(step => Math.abs(step.to - step.from)))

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
        row.tracks?.forEach(track => { track.currentTime = row.progress * LENGTH })
      }
      if (t < 1) frame = requestAnimationFrame(draw)
    }
    draw(start)
  }

  for (const row of rows) {
    update(row, false)
    row.button.addEventListener('click', () => toggle(row))
  }
  return index => { if (!active && rows[index]) toggle(rows[index], true) }
}
