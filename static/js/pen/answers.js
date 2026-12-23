// Prototype: the guest's answers in quill ink on the RSVP, when the form is
// opened with #prova. A ring round what is chosen, and in the guest's row the
// chosen allergies crossed out, beside the meal and the bus.
import {play, write} from './pen.js'
import {cross, ring} from './shapes.js'
import {TIPS} from './tips/index.js'

const INK = [48, 79, 97]
// The broad nib for the line, with the pointed nib's way of throwing ink.
const BROAD = {...TIPS.flat, spray: TIPS.pointed.spray}
const PEN = {tip: BROAD, nib: 4.9, angle: 40, pressure: .38, catches: 2, splatter: 2.8, ink: INK}
const CROSS = {tip: 'pointed', nib: 4, catches: .8, splatter: .6}
// Each thing is ringed in its own colour.
const NIGHT = [51, 52, 90]
const DISH = {meat: [156, 79, 74], fish: [63, 107, 140], veg: [85, 119, 79]}
const ALLERGY = {gluten: [163, 128, 58], lactose: [79, 111, 150], nuts: [110, 122, 72], shellfish: [166, 90, 76], other: INK}
// The room each ring has to be drawn in, in px.
const ROOM = {answer: [240, 140], meal: [200, 200], diet: [170, 160], bus: [260, 170]}

const kindOf = label => label.querySelector('input').classList.contains('diet-more') ? 'other' : label.querySelector('input').value
const painting = kind => new URL(`../../img/allergy/${kind}.png`, import.meta.url).href

export function inkAnswers(form) {
  const seeds = new WeakMap(), written = new WeakMap(), lifted = new WeakMap()
  let next = 1
  const seedOf = element => seeds.get(element) ?? seeds.set(element, next += 7).get(element)
  const sheet = Object.assign(document.createElement('link'), {rel: 'stylesheet', href: new URL('../../css/rsvp-pen.css', import.meta.url)})
  const styled = new Promise(resolve => { sheet.onload = sheet.onerror = resolve })
  document.head.append(sheet)

  // A ring as a hand in a hurry leaves it: leaning, and out of true.
  function loose(strokes, random) {
    const turn = random.between(-.22, .22), squash = random.between(.88, 1.08), phase = random() * 7
    return strokes.map(stroke => ({...stroke, line: stroke.line.map(([x, y], i) => {
      const along = i / stroke.line.length, swell = 1 + .07 * Math.sin(along * 9 + phase) + .09 * (along - .5)
      const u = x * swell, v = y * swell * squash
      return [u * Math.cos(turn) - v * Math.sin(turn), u * Math.sin(turn) + v * Math.cos(turn)]
    })}))
  }
  // What each kind of choice is ringed with: its lines and its pen.
  const RINGS = {
    // Round the words of an answer, a little askew: it may well run over them.
    answer(label, canvas) {
      const width = label.querySelector('span').offsetWidth, lean = seedOf(label)
      canvas.style.translate = `calc(-50% + ${lean % 15 - 7}px) calc(-50% + ${lean % 9 - 4}px)`
      return [random => ring(Math.min(170, Math.max(112, width + 48)), 50, random), {...PEN, speed: 1.4}]
    },
    // Round the painting: the name is left clear.
    meal(label, canvas) {
      const picture = label.querySelector('.meal-painting')
      canvas.style.top = `${picture.offsetTop + picture.offsetHeight / 2 || 40}px`
      return [random => loose(ring(84, 74, random), random), {...PEN, ink: DISH[label.dataset.dish], speed: 1.9}]
    },
    diet: label => [random => loose(ring(64, 57, random), random), {...PEN, ink: ALLERGY[kindOf(label)], speed: 1.9}],
    bus: () => [random => loose(ring(150, 92, random), random), {...PEN, pressure: .5, catches: 4, splatter: 3.2, ink: NIGHT, speed: 1.9}],
  }

  // Ink on a chosen label: written once, gone when no longer chosen.
  function ink(label, kind, instantly) {
    const wanted = label.querySelector('input').checked
    const old = label.querySelector('.prova-ink')
    if (old && wanted) return
    written.get(label)?.cancel()
    old?.remove()
    if (!wanted) return
    const canvas = Object.assign(document.createElement('canvas'), {className: `prova-ink ${kind}-ring`})
    canvas.setAttribute('aria-hidden', 'true')
    const ratio = Math.min(devicePixelRatio || 1, 3), [wide, high] = ROOM[kind]
    canvas.width = wide * ratio
    canvas.height = high * ratio
    // The pen measures the canvas as it starts: it must have its size already.
    canvas.style.width = `${wide}px`
    canvas.style.height = `${high}px`
    label.append(canvas)
    const [lines, options] = RINGS[kind](label, canvas)
    const drawn = write(lines, {seed: seedOf(label), ...options})
    lifted.set(label, instantly ? 0 : Math.max(0, ...drawn.pieces.map(piece => piece.end)))
    written.set(label, play(canvas, drawn, instantly ? {instantly} : {}))
  }

  // The chosen allergies in the guest's row, beside the meal and the bus. Up
  // there they are notes, no longer choices, and are crossed; not the quill,
  // since a crossed pen would read as "do not write".
  function summaries() {
    for (const [i, guest] of [...form.querySelectorAll('.guest-card')].entries()) {
      const row = guest.querySelector('.guest-summary'), other = guest.querySelector('.diet-other input')
      const kinds = [...guest.querySelectorAll('.diet-options input:checked')]
        .map(input => kindOf(input.parentElement)).filter(kind => kind !== 'other' || other.value.trim())
      for (const old of row.querySelectorAll('.prova-chosen')) if (!kinds.includes(old.dataset.kind)) old.remove()
      for (const kind of kinds) {
        if (row.querySelector(`.prova-chosen[data-kind="${kind}"]`)) continue
        const item = Object.assign(document.createElement('span'), {className: 'prova-chosen'})
        item.dataset.kind = kind
        item.setAttribute('aria-hidden', 'true')
        item.append(Object.assign(document.createElement('img'), {src: painting(kind), alt: ''}))
        row.querySelector('.summary-diet').before(item)
        if (kind === 'other') continue
        const canvas = Object.assign(document.createElement('canvas'), {width: 120, height: 120})
        Object.defineProperty(canvas, 'clientWidth', {value: 40})     // the row may be hidden as it is drawn
        item.append(canvas)
        play(canvas, write(random => cross(24, random), {seed: 31 + i * 13 + kinds.indexOf(kind) * 7, ...CROSS, ink: ALLERGY[kind]}), {instantly: true})
      }
    }
  }
  // After the name, so that the name still follows its box; placed above by CSS.
  function picture(label) {
    if (label.querySelector('.prova-allergy')) return
    label.append(Object.assign(document.createElement('img'), {className: 'prova-allergy', alt: '', src: painting(kindOf(label))}))
  }

  const PLACES = {answer: '.answer', meal: '.guest-card .meal-options label', diet: '.diet-options label', bus: '.guest-card .bus label'}
  function all(instantly) {
    for (const label of form.querySelectorAll(PLACES.diet)) picture(label)
    for (const [kind, selector] of Object.entries(PLACES)) {
      for (const label of form.querySelectorAll(selector)) ink(label, kind, instantly)
    }
    summaries()
  }

  document.documentElement.classList.add('prova')
  form.addEventListener('change', () => all())
  form.addEventListener('input', () => summaries())
  // For rsvp.js: resolves when the ring round an answer is drawn.
  form.inked = radio => {
    const label = radio.parentElement
    ink(label, 'answer')
    // On when the pen is lifted, not when the last ink has dried.
    const playing = written.get(label)
    return playing && Promise.race([playing.finished, new Promise(resolve => setTimeout(resolve, lifted.get(label)))])
  }
  // Guests who are added later.
  new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes].some(node => node.matches?.('.guest-card')))) all(true)
  }).observe(form, {childList: true, subtree: true})
  Promise.all([styled, document.fonts.ready]).then(() => all(true))
}
