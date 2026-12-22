// The program: the stalk follows the rows, the event that is on opens first,
// and what has passed fades. Leaves on the stalk mark the times within one.
import {dialogs} from './dialog.js'
import {disclosureGroup} from './disclosure.js'
import {menuDialog} from './menu.js'
import {paintLate} from './motion.js'
import {reservePanelSpace} from './reserve-space.js'
import {growLeaves, growStalk} from './stalk.js'
import {scheduleMinutes, weddingTime} from './wedding-clock.js'

const phase = (p, start, end) => Math.max(0, Math.min(1, (p - start) / (end - start)))
const timesOf = rows => scheduleMinutes(rows.map(row => row.dataset.time))

export function program(page) {
  const agenda = page.querySelector('.agenda')
  const events = [...agenda.querySelectorAll('.event')]
  const courses = [...agenda.querySelectorAll('.course-row')]
  const signals = agenda.querySelectorAll('[data-event="dine"] .signal')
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

  const leaves = new Map(events.map((event, i) => [event.querySelector('.disclosure-panel').firstElementChild, growLeaves(event, growStalk(event, i))]))
  // The lines of an answer are painted one after the other.
  const open = disclosureGroup(events, (content, p, done) => {
    leaves.get(content)(p)
    const lines = content.querySelectorAll('.event-body > p, .course-detail > :not(ol), .course-row')
    lines.forEach((line, i) => paintLate(line, phase(p, i * .035, .8 + i * .035), done))
  })
  reservePanelSpace(agenda)
  dialogs(page, menuDialog(page))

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
    courses.forEach((row, i) => {
      row.classList.toggle('is-past', i < course)
      signals[i].classList.toggle('is-past', i < course)
    })
    return finished ? 0 : Math.max(0, current)
  }
  open(refresh())
  setInterval(refresh, 60000)
}
