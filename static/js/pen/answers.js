// Prototype: the guest's answers in quill ink on the RSVP, when the form is
// opened with #prova. A ring round what is chosen, and in the guest's row the
// chosen allergies crossed out, beside the meal and the bus.
import {bloom} from '../flower.js'
import {keepAt, untilScrolled} from '../hold.js'
import {GLIDE, duration} from '../motion.js'
import {play, write} from './pen.js'
import {ring, strike} from './shapes.js'
import {TIPS} from './tips/index.js'

const INK = [48, 79, 97]
// The broad nib for the line, with the pointed nib's way of throwing ink.
const BROAD = {...TIPS.flat, spray: TIPS.pointed.spray}
const PEN = {tip: BROAD, nib: 4.9, angle: 40, pressure: .38, catches: 2, splatter: 2.8, ink: INK}
// Crossing out: the broad nib held flat, so both strokes weigh the same, in the
// guest's dark ink with a little thrown from it.
const CROSS = {tip: BROAD, nib: 3, angle: 0, pressure: .55, speed: 1.5, catches: 1.4, splatter: 1.6, ink: [28, 43, 71]}
// Each thing is ringed in its own colour.
const NIGHT = [51, 52, 90]
const DISH = {meat: [156, 79, 74], fish: [63, 107, 140], veg: [85, 119, 79]}
const ALLERGY = {gluten: [163, 128, 58], lactose: [79, 111, 150], nuts: [110, 122, 72], shellfish: [166, 90, 76], other: INK}
// The room each ring has to be drawn in, in px. Never measured: a saved guest
// is folded when the rings are drawn.
const ROOM = {answer: [240, 140], meal: [200, 200], diet: [170, 160], bus: [360, 130]}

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
    meal: label => [random => loose(ring(84, 74, random), random), {...PEN, ink: DISH[label.dataset.dish], speed: 1.9}],
    diet: label => [random => loose(ring(64, 57, random), random), {...PEN, ink: ALLERGY[kindOf(label)], speed: 1.9}],
    // Round the words, like an answer. Fixed widths: the row may be folded.
    bus: label => label.querySelector('.party-bus')
      ? [random => ring(280, 56, random), {...PEN, ink: NIGHT, speed: 1.6}]
      : [random => ring(232, 56, random), {...PEN, speed: 1.6}],
  }

  // Ink on a chosen label: written once, gone when no longer chosen.
  function ink(label, kind, instantly) {
    // A label with its input, or a dish in the menu, which is a pressed button.
    const wanted = label.querySelector('input')?.checked ?? (label.getAttribute('aria-pressed') === 'true' || 'chosen' in label.dataset)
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
    canvas.style.width = `${wide}px`
    canvas.style.height = `${high}px`
    label.append(canvas)
    const [lines, options] = RINGS[kind](label, canvas)
    const drawn = write(lines, {seed: seedOf(label), ...options})
    lifted.set(label, instantly ? 0 : Math.max(0, ...drawn.pieces.map(piece => piece.end)))
    written.set(label, play(canvas, drawn, {width: wide, ...instantly && {instantly}}))
  }

  // The guest's row in parts that CSS can place: who and what on the left, and
  // the words for what is missing beside the flower.
  function arrange(guest) {
    const toggle = guest.querySelector('.guest-toggle')
    if (toggle.querySelector('.prova-row')) return
    const part = className => Object.assign(document.createElement('span'), {className})
    const row = part('prova-row'), who = part('prova-who')
    who.append(toggle.firstElementChild, toggle.querySelector('.guest-summary'))
    row.append(who, who.querySelector('.summary-missing'))
    toggle.prepend(row)
    rows.observe(toggle)
  }

  // A row that gets higher or lower does it in one movement: its pictures and
  // its flower travel to their new places, what is new fades in, and what is
  // below glides. An allergy that is pressed stays under the finger.
  const PARTS = '.sprig, .summary-meal, .summary-bus, .prova-chosen, .summary-missing'
  const before = new WeakMap(), moving = new WeakMap()
  let pressed
  function layout(toggle) {
    const box = toggle.getBoundingClientRect(), parts = new Map()
    for (const part of toggle.querySelectorAll(PARTS)) {
      const {left, top, width} = part.getBoundingClientRect()
      if (width > 1) parts.set(part, [left - box.left, top - box.top])     // not what is only read out
    }
    return {width: box.width, height: box.height + parseFloat(getComputedStyle(toggle).marginBottom), parts}
  }
  // Before anything has changed: a press may change the row that is open too.
  function remember({target}) {
    for (const toggle of form.querySelectorAll('.guest-toggle')) before.set(toggle, layout(toggle))
    pressed = target.closest('.guest-panel') && {element: target, top: target.getBoundingClientRect().top}
  }
  const rows = new ResizeObserver(entries => {
    for (const {target: toggle} of entries) settle(toggle)
  })
  function settle(toggle) {
    const was = before.get(toggle)
    for (const motion of moving.get(toggle) ?? []) motion.cancel()
    const now = layout(toggle)
    before.set(toggle, now)
    if (!was?.height || !now.height || was.width !== now.width || Math.abs(was.height - now.height) < 1) return
    const options = {duration: duration('--dur-move'), easing: GLIDE}
    const motions = [toggle.animate({marginBottom: [was.height - now.height + 'px', '0px']}, options)]
    for (const [part, [x, y]] of now.parts) {
      const from = was.parts.get(part)
      motions.push(part.animate(from ? {translate: [`${from[0] - x}px ${from[1] - y}px`, '0px 0px']} : {opacity: [0, 1]}, options))
    }
    moving.set(toggle, motions)
    if (pressed && toggle.parentElement.contains(pressed.element)) stay(pressed, motions[0])
  }
  function stay({element, top}, motion) {
    const held = untilScrolled()
    const frame = () => {
      if (held.signal.aborted || !element.isConnected) return
      keepAt(element, top)
      if (motion.playState === 'running') requestAnimationFrame(frame)
      else held.abort()
    }
    frame()
  }
  for (const type of ['click', 'input']) form.addEventListener(type, remember, {capture: true})

  // The signs for the menu and the bus have no words to see (rsvp-pen.css).
  const SIGNS = {'menu-dialog': 'Visa meny', 'bus-dialog': 'Visa information om partybussen'}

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
        // Wider than the painting, to hold what the pen throws.
        const canvas = Object.assign(document.createElement('canvas'), {width: 180, height: 180})
        item.append(canvas)
        play(canvas, write(strike, {seed: 37 + i * 13 + kinds.indexOf(kind) * 7, ...CROSS}), {instantly: true, width: 40 * 1.7 / 1.3})
      }
    }
  }
  // After the name, so that the name still follows its box; placed above by CSS.
  function picture(label) {
    if (label.querySelector('.prova-allergy')) return
    label.append(Object.assign(document.createElement('img'), {className: 'prova-allergy', alt: '', src: painting(kindOf(label))}))
  }

  const PLACES = {answer: '.answers .answer', meal: '.guest-card .meal-options label', diet: '.diet-options label', bus: '.guest-card .bus label'}
  function all(instantly) {
    for (const guest of form.querySelectorAll('.guest-card')) arrange(guest)
    for (const [dialog, words] of Object.entries(SIGNS)) {
      for (const sign of form.querySelectorAll(`[data-dialog="${dialog}"]`)) sign.setAttribute('aria-label', words)
    }
    for (const label of form.querySelectorAll(PLACES.diet)) picture(label)
    for (const [kind, selector] of Object.entries(PLACES)) {
      for (const label of form.querySelectorAll(selector)) ink(label, kind, instantly)
    }
    summaries()
  }

  // The menu's dialog lies beside the form. The guest's own dish is ringed, and
  // one only looked at is ringed faintly (rsvp-pen.css).
  const menu = form.parentElement.querySelector('#menu-dialog')
  if (menu) {
    new MutationObserver(() => {
      for (const dish of menu.querySelectorAll('[data-dish]')) ink(dish, 'meal')
    }).observe(menu, {subtree: true, attributeFilter: ['aria-pressed', 'data-chosen']})
  }
  // The form's dialogs as one kind of sheet (rsvp-pen.css). Where there is one
  // way out, it is a painted cross in a row with the heading; it still says "Stäng".
  function sheets() {
    for (const dialog of form.parentElement.querySelectorAll('.wedding-dialog:not(.sheet)')) {
      dialog.classList.add('sheet')
      const content = dialog.querySelector('.dialog-content'), closes = content.querySelectorAll('.dialog-close')
      if (closes.length !== 1) continue     // a question has two answers
      const top = Object.assign(document.createElement('div'), {className: 'dialog-top'})
      closes[0].classList.add('dialog-cross')
      top.append(content.querySelector('.dialog-heading'), closes[0])
      content.prepend(top)
    }
  }
  // The help: its flowers planted, the signs ringed, and the sign put out.
  function help() {
    const dialog = form.parentElement.querySelector('#help-dialog')
    if (!dialog) return
    for (const sprig of dialog.querySelectorAll('.sprig')) bloom(sprig, sprig.classList.contains('bloomed'), {instantly: true})
    // A full ring round an allergy, and a faint empty one for the bus not chosen.
    const [wide, high] = ROOM.diet, ratio = Math.min(devicePixelRatio || 1, 3)
    for (const [selector, size, options] of [
      ['.help-nut', [64, 57], {ink: ALLERGY.nuts, seed: 5}],
      ['.help-pale', [58, 44], {seed: 16}],
    ]) {
      const canvas = Object.assign(document.createElement('canvas'), {width: wide * ratio, height: high * ratio})
      canvas.style.cssText = `width:${wide}px;height:${high}px`
      dialog.querySelector(selector).append(canvas)
      play(canvas, write(random => loose(ring(...size, random), random), {...PEN, ...options}), {instantly: true, width: wide})
    }
    form.querySelector('.help-sign').hidden = false
  }

  document.documentElement.classList.add('prova')
  sheets()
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
  Promise.all([styled, document.fonts.ready]).then(() => { all(true); help() })
}
