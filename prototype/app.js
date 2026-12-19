import {t, apply, setLang, translate} from './i18n.js'
import {reveal, conceal} from './reveal.js'
import {limit, checkEmail, countdown, guestLimit, looksLikeEmail, normalise} from './validate.js'

const find = selector => document.querySelector(selector)
const invite = find('#invite')
const sheet = find('.sheet')
const form = find('#rsvp')
const receipt = find('article')
const fields = form.elements
const people = find('#people')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const params = new URLSearchParams(location.search)
const scene = params.get('bild')
document.documentElement.dataset.scene = ['p20', 'p27', '29b'].includes(scene) ? scene : 'c'
if (document.documentElement.dataset.scene === 'c') {
  const frames = params.get('fonster')
  const defaultFrames = scene === 'c' ? 'c' : 'f'
  document.documentElement.dataset.windows = ['c', 'd', 'e', 'f'].includes(frames) ? frames : defaultFrames
  const door = params.get('port') ?? (!frames && scene !== 'c' ? 'h' : null)
  if (['g', 'h', 'i'].includes(door)) document.documentElement.dataset.door = door
}
const logo = params.get('logga')
document.documentElement.dataset.logo = ['bakom', 'original', 'slinga', 'p08', 'p09', 'p10', 'murgrona', 'ranka', 'ljus', 'guld', 'dis'].includes(logo) ? logo : 'ljus'
if (params.get('amp') === 'platt') document.documentElement.dataset.amp = 'platt'
// ?intro=dorr shows the earlier door animation, kept in doors.js for comparison.
const doors = params.get('intro') === 'dorr' ? import('./doors.js') : null
doors?.then(module => module.setUp())
let entering = false
let nextView = 'form'
let editing = false
let timer

// The sheet shows one view at a time: the form, the receipt or the page for
// a new link to Mitt OSA.
const lost = find('#lost')
function showSheet(view = 'form') {
  invite.hidden = true
  sheet.hidden = false
  receipt.hidden = view !== 'receipt'
  form.hidden = view !== 'form'
  lost.hidden = view !== 'lost'
  sheet.dataset.view = view
  window.scrollTo(0, 0)
  ;({form, receipt, lost})[view].querySelector('h2').focus({preventScroll: true})
}

// Between views on the sheet: the old one fades off the paper, the new one
// fades on, with the same timing as everywhere else.
async function switchView(view, before) {
  const fade = (from, to) => sheet.animate([{opacity: from}, {opacity: to}], {duration: parseFloat(token('--dur-appear')), easing: token('--ease-fade'), fill: 'forwards'}).finished.catch(() => {})
  if (!reduced.matches && !sheet.hidden) await fade(1, 0)
  before?.()
  showSheet(view)
  if (!reduced.matches) await fade(0, 1)
  sheet.getAnimations().forEach(animation => animation.cancel())
}

// The dissolve is prepared as soon as the page has loaded, and refitted when
// the layout changes, so a tap starts it without delay.
const painting = find('.painting')
// The painting and, when the lettering is painted, the names over it.
const layerUrl = pseudo => getComputedStyle(painting, pseudo).backgroundImage.match(/url\("?(.*?)"?\)/)?.[1]
const currentArt = () => [layerUrl('::before'), layerUrl('::after')].filter(Boolean)
let wash
let ready
function prepareWash() {
  if (doors || reduced.matches || invite.hidden) return
  // Created once; later calls only reload or refit the painting.
  wash ??= import('./dissolve.js').then(({Dissolve}) => {
    const canvas = document.createElement('canvas')
    canvas.className = 'wash'
    painting.append(canvas)
    return new Dissolve(canvas)
  })
  ready = (async () => {
    const dissolve = await wash
    await dissolve.prepare(currentArt())
    return dissolve
  })().catch(error => {
    console.warn('Akvarellövergången föll tillbaka till en enkel toning.', error)
    return null
  })
}
// OSA appears once everything it needs is in place, at most a few seconds
// after load, so a slow connection never leaves the guest without a button.
const portal = find('.portal')
function showPortal() {
  portal.disabled = false
  document.documentElement.dataset.ready = ''
}
// The card is painted in when the page opens, the same way as on the way
// back from the form. That also gives the dissolve time to get ready, so it
// is right from the first tap. (The head marks the page with .intro so the
// painting never flashes before this runs.)
addEventListener('load', async () => {
  const intro = document.documentElement.classList.contains('intro')
  if (intro && !invite.hidden) {
    invite.parentElement.classList.add('painting-back')
    document.documentElement.classList.remove('intro')
    await paintCard()
    showPortal()
    await fadeInDetails()
  } else {
    document.documentElement.classList.remove('intro')
    prepareWash()
    Promise.race([ready, new Promise(resolve => setTimeout(resolve, 4000))]).then(showPortal)
  }
})
let resizing
addEventListener('resize', () => {
  clearTimeout(resizing)
  resizing = setTimeout(prepareWash, 200)
})

// The painting lifts off the paper, then the form is painted onto the blank sheet.
async function fadeThrough() {
  const main = invite.parentElement
  const heading = find('.heading')
  const smooth = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)))
  if (!ready) prepareWash()
  main.classList.add('dissolving')
  const dissolve = await ready
  if (dissolve) {
    dissolve.canvas.classList.add('ready')
    await dissolve.play({
      duration: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-dissolve')) || undefined,
      // The lettering goes with the darkest strokes, near the end.
      onFrame: p => heading.style.opacity = 1 - smooth(.6, .95, p),
    })
  } else {
    await painting.animate([{opacity: 1}, {opacity: 0}], {duration: 1200, easing: 'ease-in', fill: 'forwards'}).finished.catch(() => {})
  }
  await new Promise(resolve => setTimeout(resolve, 260))
  main.classList.remove('dissolving')
  dissolve?.canvas.classList.remove('ready')
  dissolve?.draw(0)
  heading.style.opacity = ''
  painting.getAnimations().forEach(animation => animation.cancel())

  Array.from(form.children).forEach((child, index) => child.style.setProperty('--i', index))
  main.classList.add('painting-in')
  showSheet(nextView)
  await Promise.allSettled(sheet.getAnimations({subtree: true}).map(animation => animation.finished))
  main.classList.remove('painting-in')
}
async function enter(view = 'form') {
  nextView = view
  if (view === 'lost') {
    find('#lost-form').hidden = false
    find('#lost-sent').hidden = true
  }
  if (entering || invite.hidden) return
  entering = true
  clearTimeout(timer)
  remember()
  if (view === 'form') restore()
  if (reduced.matches) showSheet(view)
  else if (doors) {
    await (await doors).walkThrough(sheet, form, receipt)
    showSheet(view)
  } else await fadeThrough()
  entering = false
}
// Back to the card: the form fades off the sheet, then the painting is
// painted back onto it, faint washes first and the darks last, and the date
// and OSA come back once it is done.
const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
let returning = false
// Paints the card onto the blank sheet: faint washes first, darks last.
async function paintCard() {
  const main = invite.parentElement
  main.classList.add('painting-back')
  prepareWash()
  const dissolve = await Promise.race([ready, new Promise(resolve => setTimeout(() => resolve(null), 4000))])
  if (dissolve) {
    dissolve.canvas.classList.add('ready')
    await dissolve.play({duration: parseFloat(token('--dur-repaint')), paint: true})
  } else {
    main.classList.remove('painting-back')
    await painting.animate([{opacity: 0}, {opacity: 1}], {duration: 1200, easing: token('--ease-fade')}).finished.catch(() => {})
  }
  main.classList.remove('painting-back')
  dissolve?.canvas.classList.remove('ready')
  dissolve?.draw(0)
}
const fadeInDetails = () => find('.details').animate([{opacity: 0}, {opacity: 1}], {duration: parseFloat(token('--dur-appear')), easing: token('--ease-fade')}).finished.catch(() => {})

async function replay() {
  if (returning || sheet.hidden) return
  returning = true
  const main = invite.parentElement
  if (!reduced.matches && !doors) {
    await sheet.animate([{opacity: 1}, {opacity: 0}], {duration: parseFloat(token('--dur-appear')), easing: token('--ease-fade'), fill: 'forwards'}).finished.catch(() => {})
  }
  sheet.getAnimations().forEach(animation => animation.cancel())
  sheet.hidden = true
  invite.hidden = false
  window.scrollTo(0, 0)
  if (!reduced.matches && !doors) {
    // The window may have changed size while the form was shown.
    await paintCard()
    // The card can be entered again as soon as it is painted.
    returning = false
    await fadeInDetails()
  } else prepareWash()
  main.classList.remove('painting-back')
  returning = false
}

// The browser's back button leads from the form to the card, the same way
// as the form's own back links: entering pushes a step onto the history.
let pushed = false
function remember() {
  if (history.state?.view === 'osa') return
  history.pushState({view: 'osa'}, '')
  pushed = true
}
function goBack() {
  if (pushed && history.state?.view === 'osa') history.back()
  else replay()
}
addEventListener('popstate', () => {
  if (history.state?.view === 'osa') enter()
  else replay()
})

// The person answering is the first guest: their name is already given, so
// their part asks only for the bus and food. Further guests add a name and
// may answer that they do not know yet.
let guests = 0
function renumber() {
  Array.from(people.children).forEach((guest, index) => {
    guest.querySelector('legend').textContent = index ? t('guest', index + 1) : fields.contact.value.trim() || t('you')
  })
}

// Each tick gets one of the four dabs, turned a little, so the marks on a
// page differ the way paint does.
function dab(root) {
  for (const input of root.querySelectorAll('input:is([type=radio],[type=checkbox])')) {
    input.style.setProperty('--dab', `var(--wash-dot-${1 + Math.floor(Math.random() * 4)})`)
    input.style.setProperty('--dab-turn', `${Math.round(Math.random() * 90 - 45)}deg`)
  }
}
dab(form)
limit(form)
checkEmail(fields.email)
countdown(fields.message)
const extraGuests = () => people.children.length - 1
const updateLimit = () => guestLimit(find('#add'), extraGuests)

function addGuest(first = false) {
  const guest = find('template').content.firstElementChild.cloneNode(true)
  guests += 1
  for (const radio of guest.querySelectorAll('[name=status]')) radio.name = 'status-' + guests
  if (first) guest.querySelectorAll('.extra, .remove').forEach(el => el.remove())
  guest.querySelector('.remove')?.addEventListener('click', async () => {
    find('#add').focus()
    if (!await conceal(guest)) return
    guest.remove()
    renumber()
    updateLimit()
  })
  translate(guest)
  dab(guest)
  limit(guest)
  if (!first) guest.hidden = true
  people.append(guest)
  renumber()
  if (!first) reveal(guest)
  if (!first) updateLimit()
  return guest
}

addGuest(true)
function updateParty() {
  const attending = fields.answer.value === 'Ja'
  attending ? reveal(find('#party')) : conceal(find('#party'))
  for (const guest of people.children) guest.disabled = !attending
}
updateParty()
form.onchange = event => {
  if (event.target.name === 'answer') updateParty()
}
fields.contact.addEventListener('input', renumber)
find('#add').onclick = () => addGuest().querySelector('input').focus()

function relabel() {
  renumber()
  const saved = JSON.parse(localStorage.getItem('osa-svar') || 'null')
  if (saved) find('#saved-as').textContent = t('savedAs', saved.contact)
  updateLimit()
  find('#submit span').textContent = t(editing ? 'save' : 'send')
  find('form h2 span').textContent = t(editing ? 'mine' : 'rsvp')
  find('article h2 span').textContent = t(editing ? 'updated' : 'thanks')
  if (!receipt.hidden) summarise()
}
// The receipt keeps to the essentials: thanks, and where the link to change
// the answer is sent. The answer itself is on Mitt OSA.
function summarise() {
  find('#mail').textContent = t('mail', fields.email.value)
}
form.onsubmit = event => {
  event.preventDefault()
  save()
  switchView('receipt', () => {
    summarise()
    find('article h2 span').textContent = t(editing ? 'updated' : 'thanks')
  })
}
find('#edit').onclick = () => switchView('form', () => {
  editing = true
  relabel()
})

// The page for a new link: from the card's small link, or from the form.
find('.lost-link').onclick = event => {
  event.stopPropagation()
  if (canEnter()) enter('lost')
}
find('#lost-form').onsubmit = event => {
  event.preventDefault()
  const field = event.target.elements['lost-email']
  field.setCustomValidity(looksLikeEmail(field.value) ? '' : t('emailInvalid'))
  if (!field.reportValidity()) return
  const sent = find('#lost-sent')
  switchView('lost', () => {
    sent.textContent = t('lostSent', normalise(field.value))
    sent.hidden = false
    event.target.hidden = true
  })
}

// Remembering the answer. In the prototype the answer is kept in this
// browser's storage (fictive data only); the real site keeps a long-lived
// signed cookie for the Mitt OSA link instead (context/osa.md). Either way,
// OSA then leads straight to the saved answer.
const SAVED = 'osa-svar'
function save() {
  const guests = Array.from(people.children).slice(1).map(guest => ({
    name: guest.elements.guest.value,
    maybe: guest.querySelector('[value=Kanske]').checked,
    bus: guest.elements.bus.checked,
    diet: guest.elements.diet.value,
  }))
  const first = people.children[0].elements
  localStorage.setItem(SAVED, JSON.stringify({
    contact: fields.contact.value, email: fields.email.value, answer: fields.answer.value,
    bus: first.bus.checked, diet: first.diet.value, guests, message: fields.message.value,
  }))
}
function restore() {
  const saved = JSON.parse(localStorage.getItem(SAVED) || 'null')
  const note = find('.not-you')
  if (!saved || editing) {
    note.hidden = !editing || !saved
    return
  }
  editing = true
  fields.contact.value = saved.contact
  fields.email.value = saved.email
  for (const radio of form.querySelectorAll('[name=answer]')) radio.checked = radio.value === saved.answer
  while (people.children.length > 1) people.lastElementChild.remove()
  const first = people.children[0].elements
  first.bus.checked = saved.bus
  first.diet.value = saved.diet
  for (const guest of saved.guests) {
    const row = addGuest()
    row.hidden = false
    row.getAnimations().forEach(animation => animation.cancel())
    row.elements.guest.value = guest.name
    row.querySelector(guest.maybe ? '[value=Kanske]' : '[value=Kommer]').checked = true
    row.elements.bus.checked = guest.bus
    row.elements.diet.value = guest.diet
  }
  fields.message.value = saved.message
  find('#party').hidden = saved.answer !== 'Ja'
  for (const guest of people.children) guest.disabled = saved.answer !== 'Ja'
  find('#saved-as').textContent = t('savedAs', saved.contact)
  note.hidden = false
  relabel()
}
find('#forget').onclick = () => {
  localStorage.removeItem(SAVED)
  editing = false
  form.reset()
  while (people.children.length > 1) people.lastElementChild.remove()
  find('#party').hidden = true
  find('.not-you').hidden = true
  renumber()
  relabel()
  fields.contact.focus()
}
for (const button of document.querySelectorAll('[data-lang]')) button.onclick = () => setLang(button.dataset.lang, relabel)
apply()
relabel()
// The whole invitation is a tap target, as soon as OSA has appeared.
const canEnter = () => document.documentElement.hasAttribute('data-ready') && !invite.hidden && !returning
invite.onclick = () => canEnter() && enter()
// The card never scrolls, so a clear scroll or swipe downwards is another way
// in: the same transition as a tap. Small nudges are ignored.
let wheel = 0, wheelReset
addEventListener('wheel', event => {
  if (!canEnter() || event.deltaY <= 0) return
  wheel += event.deltaY
  clearTimeout(wheelReset)
  wheelReset = setTimeout(() => wheel = 0, 300)
  if (wheel > 60) {
    wheel = 0
    enter()
  }
}, {passive: true})
let touchStart = null
addEventListener('touchstart', event => touchStart = canEnter() ? event.touches[0].clientY : null, {passive: true})
addEventListener('touchmove', event => {
  if (touchStart !== null && touchStart - event.touches[0].clientY > 60) {
    touchStart = null
    enter()
  }
}, {passive: true})
addEventListener('keydown', event => {
  // Enter and space work anywhere on the card, as on its OSA button.
  if (!canEnter() || event.ctrlKey || event.metaKey || event.altKey) return
  // Other buttons, such as the language, keep their own Enter and space.
  const onControl = event.target.closest?.('button, a, input, textarea') && event.target !== portal
  if (onControl && ['Enter', ' '].includes(event.key)) return
  if (['ArrowDown', 'PageDown', 'Enter', ' '].includes(event.key)) {
    event.preventDefault()
    enter()
  }
})
find('#back').onclick = find('.brand').onclick = goBack
if (params.has('auto')) timer = setTimeout(enter, 1650)
if (params.has('osa')) showSheet()
limit(find('#lost'))
