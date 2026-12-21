// The program: the stalk follows the rows, the event that is on opens first,
// and what has passed fades. The dinner's times grow on an offshoot.
import {disclosureGroup} from './disclosure.js'
import {paintLate} from './motion.js'
import {reservePanelSpace} from './reserve-space.js'
import {scheduleMinutes, weddingTime} from './wedding-clock.js'

const phase = (p, start, end) => Math.max(0, Math.min(1, (p - start) / (end - start)))
const timesOf = rows => scheduleMinutes(rows.map(row => row.dataset.time))

export function program(page) {
  const agenda = page.querySelector('.agenda')
  const events = [...agenda.querySelectorAll('.event')]
  const courses = [...agenda.querySelectorAll('.course-row')]
  const eventTimes = timesOf(events), courseTimes = timesOf(courses)

  // The stalk runs from the middle of one row to the middle of the next.
  const middles = new ResizeObserver(entries => {
    for (const {target} of entries) {
      const event = target.closest('.event'), middle = target.offsetHeight / 2 + 'px'
      event.style.setProperty('--mid', middle)
      event.previousElementSibling?.style.setProperty('--next', middle)
    }
  })
  for (const event of events) middles.observe(event.querySelector('.disclosure-toggle'))

  const branches = new Map([...agenda.querySelectorAll('.course-detail')].map(detail => [detail, offshoot(detail)]))
  const open = disclosureGroup(events, (content, p, done) => (branches.get(content) ?? paintLate)(...branches.has(content) ? [p, done] : [content, p, done]))
  reservePanelSpace(agenda)

  const preview = agenda.dataset.previewMinutes
  const now = () => preview ? Number(preview) : weddingTime(agenda.dataset).minutes
  const latest = (times, minutes) => times.findLastIndex(time => time <= minutes)

  function refresh() {
    const minutes = now(), finished = minutes >= 2 * 1440
    const current = latest(eventTimes, minutes)
    events.forEach((event, i) => {
      event.classList.toggle('is-past', finished || i < current)
      const button = event.querySelector('.disclosure-toggle')
      i === current && !finished ? button.setAttribute('aria-current', 'time') : button.removeAttribute('aria-current')
    })
    const course = finished || (current >= 0 && events[current].dataset.event !== 'dine' && minutes > courseTimes.at(-1)) ? courses.length : latest(courseTimes, minutes)
    courses.forEach((row, i) => row.classList.toggle('is-past', i < course))
    return finished ? 0 : Math.max(0, current)
  }
  open(refresh())
  setInterval(refresh, 60000)
}

// The offshoot: drawn through its leaves and joined to the stalk further
// down, along the stalk's own direction there. Returns draw(progress, done).
function offshoot(detail) {
  const svg = detail.querySelector('.course-branch')
  const stems = [...svg.querySelectorAll('.course-stem')]
  const rows = [...detail.querySelectorAll('.course-row')].map(row => ({
    mark: row.querySelector('.course-mark'), leaf: row.querySelector('.course-leaf'), text: row.querySelector('.course-text'),
  }))
  const label = detail.querySelector('.course-label')
  const event = detail.closest('.event')
  const stalk = event.querySelector('.branch .stalk-line')

  function align() {
    const box = svg.getBoundingClientRect()
    if (!box.height || !box.width) return
    const toX = x => (x - box.left) / box.width * 70, toY = y => (y - box.top) / box.height * 220
    const points = rows.map(({mark}) => {
      const rect = mark.getBoundingClientRect()
      return [toX(rect.left + rect.width / 2), toY(rect.top + rect.height / 2)]
    })
    const joinY = Math.min(216, points.at(-1)[1] + 48)
    const matrix = stalk.getScreenCTM()
    const at = length => stalk.getPointAtLength(length).matrixTransform(matrix)
    const screenY = box.top + joinY / 220 * box.height
    let low = 0, high = stalk.getTotalLength()
    for (let i = 0; i < 12; i++) {
      const middle = (low + high) / 2
      at(middle).y < screenY ? low = middle : high = middle
    }
    const join = at(low), before = at(Math.max(0, low - 2))
    const slope = Math.abs(join.y - before.y) > .01 ? (toX(join.x) - toX(before.x)) / (toY(join.y) - toY(before.y)) : 0

    // One smooth curve from the stalk up through the leaves.
    const nodes = [[toX(join.x), joinY], ...points.toReversed()]
    const tangent = i => {
      const [x, y] = nodes[i], previous = nodes[i - 1], next = nodes[i + 1]
      if (!previous) return [slope * (next[1] - y), next[1] - y]
      if (!next) return [(x - previous[0]) * .65, (y - previous[1]) * .8]
      return [(next[0] - previous[0]) / 2, (next[1] - previous[1]) / 2]
    }
    let path = `M${nodes[0].join(' ')}`
    for (let i = 0; i < nodes.length - 1; i++) {
      const [x, y] = nodes[i], [nextX, nextY] = nodes[i + 1]
      const [tx, ty] = tangent(i), [nextTx, nextTy] = tangent(i + 1)
      path += ` C${x + tx / 3} ${y + ty / 3} ${nextX - nextTx / 3} ${nextY - nextTy / 3} ${nextX} ${nextY}`
    }
    for (const stem of stems) stem.setAttribute('d', path)
  }
  const observer = new ResizeObserver(align)
  observer.observe(detail)
  observer.observe(event)

  return (p, done) => {
    for (const stem of stems) {
      stem.style.strokeDasharray = '1'
      stem.style.strokeDashoffset = 1 - phase(p, .10, .52)
    }
    const finished = done && p === 1
    rows.forEach(({leaf, text}, i) => {
      const order = rows.length - 1 - i   // the lowest leaf comes first
      const growth = phase(p, .40 + order * .035, .68 + order * .038)
      const reveal = phase(p, .59 + order * .025, .89 + order * .025)
      leaf.style.opacity = growth
      leaf.style.scale = .6 + .4 * growth
      text.style.opacity = reveal
      paintLate(leaf, growth, finished)
      paintLate(text, reveal, finished)
    })
    label.style.opacity = phase(p, .59, .89)
    paintLate(label, phase(p, .59, .89), finished)
  }
}
