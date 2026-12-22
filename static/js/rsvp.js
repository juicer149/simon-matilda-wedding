// The RSVP form. The server draws and checks all of it; this shows one step
// and one guest at a time, and adds and removes guests without a reload.
import {dialogs} from './dialog.js'
import {bloom} from './flower.js'
import {menuDialog} from './menu.js'
import {duration, pigment, reduced} from './motion.js'
import {createPaintDab} from './paint-dab.js'
import {createSequinDab} from './sequins.js'

const EASE = 'cubic-bezier(.45,0,.2,1)'

// Painting takes a phone a moment, so the guests share these.
let sequins, wordDabs
const partyDab = () => sequins ??= createSequinDab()
const wordDab = i => (wordDabs ??= [0, 1, 2].map(() => createPaintDab(true)))[i % 3]

// Opens or closes a panel and paints its content the same way. A newer turn
// starts from the height the older one had reached.
const turns = new WeakMap()
async function setPanel(panel, open) {
  const content = panel.firstElementChild
  const start = panel.hidden ? 0 : panel.getBoundingClientRect().height
  turns.get(panel)?.cancel()
  panel.hidden = false
  panel.inert = !open
  if (reduced.matches) {
    panel.hidden = !open
    return
  }
  // Clipped, not hidden: a field chosen meanwhile must not scroll the panel.
  panel.style.overflow = 'clip'
  const time = duration('--dur-move')
  const motion = panel.animate([{height: start + 'px'}, {height: (open ? content.scrollHeight : 0) + 'px'}], {duration: time, easing: EASE, fill: 'forwards'})
  turns.set(panel, motion)
  await Promise.all([motion.finished.catch(() => {}), pigment(content, {reverse: !open, time: time * (open ? .96 : .76)})])
  if (turns.get(panel) !== motion) return
  panel.hidden = !open
  panel.style.overflow = ''
  motion.cancel()
}

export function rsvp(page) {
  const form = page.querySelector('.rsvp-form')
  const people = form.querySelector('.people')
  const total = form.querySelector('[name="guests-TOTAL_FORMS"]')
  const examples = JSON.parse(page.querySelector('#example-names').textContent).sort(() => Math.random() - .5)
  const guests = () => [...people.children]
  const isComing = guest => guest.dataset.status === 'coming'
  const panelOf = guest => guest.querySelector('.guest-panel')
  const nameOf = guest => guest.querySelector(guest.dataset.kind === 'contact' ? '[name="name"]' : '[name$="-name"]')
  let active = null
  let tried = Boolean(form.querySelector('[data-invalid]'))     // to send

  function mark(toggle, open, instantly = false) {
    toggle.setAttribute('aria-expanded', open)
    bloom(toggle.querySelector('.sprig'), open, {instantly})
    if (toggle.matches('.guest-toggle')) toggle.closest('.guest-card').classList.toggle('is-open', open)
  }
  function fold(guest, open) {     // at once, without motion
    mark(guest.querySelector('.guest-toggle'), open, true)
    panelOf(guest).hidden = panelOf(guest).inert = !open
  }
  // The same for a row inside the form, such as special food or the message.
  const panelBy = toggle => toggle.parentElement.querySelector('.optional-panel')
  function foldRow(toggle, open) {
    mark(toggle, open, true)
    panelBy(toggle).hidden = panelBy(toggle).inert = !open
  }
  function turnRow(toggle) {
    const open = toggle.getAttribute('aria-expanded') !== 'true'
    mark(toggle, open)
    setPanel(panelBy(toggle), open)
    return open
  }
  function openGuest(next) {
    if (next === active) return
    const previous = active
    active = next
    return Promise.all([[previous, false], [next, true]].filter(([guest]) => guest?.isConnected).map(([guest, open]) => {
      mark(guest.querySelector('.guest-toggle'), open)
      return setPanel(panelOf(guest), open)
    }))
  }

  // Opens a guest without losing them: the row stays under the finger while
  // the one above folds, and then goes to the top if the card does not fit.
  async function openInView(guest) {
    const row = guest.querySelector('.guest-toggle'), start = row.getBoundingClientRect().top
    let holding = true
    const letGo = () => { holding = false }
    const hold = () => scrollBy({top: row.getBoundingClientRect().top - start, behavior: 'instant'})
    addEventListener('touchmove', letGo, {once: true, passive: true})
    const opening = openGuest(guest)
    requestAnimationFrame(function frame() {
      if (!holding) return
      hold()
      requestAnimationFrame(frame)
    })
    await opening
    removeEventListener('touchmove', letGo)
    if (!holding) return     // the guest scrolls on their own
    letGo()
    hold()
    // A field chosen meanwhile has its own place (field-view.js).
    if (active !== guest || guest.contains(document.activeElement) && document.activeElement !== row) return
    const {top, bottom} = guest.getBoundingClientRect()
    if (top < 0 || bottom > innerHeight) scrollBy({top: top - 16, behavior: reduced.matches ? 'instant' : 'smooth'})
  }

  // The special food as it will be sent, in one line.
  function dietOf(guest) {
    const chosen = [...guest.querySelectorAll('.diet-options input:checked:not(.diet-more)')].map(input => input.nextElementSibling.textContent)
    const other = guest.querySelector('.diet-other input')
    return [...chosen, other.disabled ? '' : other.value.trim()].filter(Boolean).join(', ')
  }
  // What this guest still has to fill in, in the order of the form.
  function lacking(guest) {
    const {kind} = guest.dataset, email = guest.querySelector('[name="email"]')
    return [
      !nameOf(guest).value.trim() && 'Namn',
      email && !/^\S+@\S+\.\S+$/.test(email.value.trim()) && 'Mejl',
      kind !== 'infant' && !guest.querySelector('.meal-picker input:checked') && 'Matval',
    ].filter(Boolean)
  }

  // The closed card: name, dish, bus and a mark for special food.
  function summarise(guest, order) {
    const {kind} = guest.dataset
    const name = nameOf(guest).value.trim()
    const infant = kind === 'infant'
    const away = guest.querySelector('.away-name')
    if (away) away.textContent = name
    guest.querySelector('.guest-name').textContent = name || (infant ? form.dataset.infant : `${form.dataset.guest} ${order}`)
    if (infant) guest.querySelector('.guest-role').textContent = name ? form.dataset.infant : ''
    const dish = guest.querySelector('.meal-picker input:checked')?.value
    for (const picture of guest.querySelectorAll('.summary-meal')) picture.hidden = picture.dataset.dish !== dish
    // The bud is green when all is there. What is missing is only pointed
    // out in red once the guest has tried to send.
    const lacks = lacking(guest)
    guest.querySelector('.guest-toggle').dataset.state = lacks.length ? tried ? 'missing' : '' : 'done'
    guest.querySelector('.summary-done').hidden = lacks.length > 0
    const missing = guest.querySelector('.summary-missing')
    missing.textContent = (tried ? lacks[0] : lacks.find(lack => lack === 'Matval')) ?? ''
    if (missing.textContent) missing.textContent += ' saknas'
    missing.hidden = !missing.textContent
    const bus = guest.querySelector('.summary-bus')
    if (bus) bus.hidden = !guest.querySelector('.bus input').checked
    guest.querySelector('.summary-diet').hidden = !dietOf(guest)
  }

  // Numbers the guests as Django's formset expects them, and offers more
  // only while there is room.
  const ATTRIBUTES = ['name', 'id', 'for', 'aria-controls', 'aria-labelledby', 'aria-describedby']
  function refresh() {
    guests().forEach((guest, i) => {
      // Renaming a radio can cost it its choice, so choices are put back.
      if (guest.dataset.number !== String(i)) {
        const checked = [...guest.querySelectorAll('input')].filter(input => input.checked)
        for (const element of [guest, ...guest.querySelectorAll('*')]) {
          for (const attribute of ATTRIBUTES) {
            const value = element.getAttribute(attribute)
            if (value?.includes('guests-')) element.setAttribute(attribute, value.replace(/guests-(\d+|__prefix__)-/g, `guests-${i}-`))
          }
        }
        for (const input of checked) input.checked = true
        guest.dataset.number = i
      }
      summarise(guest, i + 1)
    })
    total.value = guests().length
    const others = guests().slice(1).filter(isComing)
    for (const button of form.querySelectorAll('[name="add"]')) {
      const kind = button.value
      const limit = Number(kind === 'infant' ? form.dataset.maxInfant : form.dataset.maxGuest)
      button.hidden = others.length >= Number(form.dataset.maxExtra) || others.filter(guest => guest.dataset.kind === kind).length >= limit
    }
    // The contact person can leave when another adult can take over.
    const leave = people.firstElementChild.querySelector('.remove-guest')
    if (leave) leave.hidden = !others.some(guest => guest.dataset.kind === 'guest')
  }

  // Paint and example texts, for each guest as they arrive.
  function dress(guest) {
    for (const dish of guest.querySelectorAll('[data-dish]:not(img)')) dish.style.setProperty('--dab', createPaintDab(true))
    for (const [i, word] of guest.querySelectorAll('.diet-options span').entries()) {
      word.style.setProperty('--dab', wordDab(i))
      word.style.setProperty('--tilt', Math.random() * 8 - 4 + 'deg')
    }
    const more = guest.querySelector('.diet-more'), other = guest.querySelector('.diet-other')
    more.checked = Boolean(other.querySelector('input').value)
    other.hidden = other.querySelector('input').disabled = !more.checked
    const diet = guest.querySelector('.diet .optional-toggle')
    diet.querySelector('.diet-chosen').textContent = dietOf(guest)
    foldRow(diet, Boolean(guest.querySelector('.diet .field-error')))
    const {kind} = guest.dataset
    if (kind === 'infant') return
    guest.querySelector('.bus-words').style.setProperty('--dab', partyDab())
    const example = examples.pop() ?? ''
    nameOf(guest).placeholder = example
    if (kind === 'contact') guest.querySelector('[name="email"]').placeholder = example ? example.split(' ')[0].toLowerCase() + '@example.se' : ''
  }

  async function add(kind) {
    const guest = page.querySelector(`template[data-guest-kind="${kind}"]`).content.querySelector('.guest-card').cloneNode(true)
    dress(guest)
    people.append(guest)
    fold(guest, false)
    refresh()
    // Not the name field: on a phone the keyboard would cover the new card.
    guest.querySelector('.guest-toggle').focus({preventScroll: true})
    await openInView(guest)
  }
  // A saved guest stays, as a quiet line with a way back. Only a guest who
  // was just added goes away.
  function setComing(guest, coming) {
    guest.dataset.status = guest.querySelector('[name$="-status"]').value = coming ? 'coming' : 'not_coming'
    if (!coming) fold(guest, false)
    refresh()
  }
  async function leave(guest) {
    await pigment(guest, {reverse: true, time: 280})
    if (active === guest) active = null
    setComing(guest, false)
    guest.querySelector('[name="restore"]').focus({preventScroll: true})
    await pigment(guest)
  }
  async function comeBack(guest) {
    setComing(guest, true)
    pigment(guest)
    await openGuest(guest)
    guest.querySelector('.guest-toggle').focus({preventScroll: true})
  }
  // When the contact person leaves, the server draws the form with the next
  // adult in their place, and it is swapped in without a reload.
  async function handOver(button) {
    const data = new FormData(form)
    data.set('remove', '0')
    try {
      const response = await fetch(location.pathname, {method: 'POST', body: data})
      const next = new DOMParser().parseFromString(await response.text(), 'text/html').querySelector('[data-page="rsvp"]')
      if (!response.ok || !next) throw new Error('No form')
      await pigment(people, {reverse: true, time: 280})
      page.replaceWith(next)
      rsvp(next)
      next.querySelector('.guest-toggle').focus({preventScroll: true})
      await pigment(next.querySelector('.people'))
    } catch {
      form.requestSubmit(button)
    }
  }
  async function remove(guest) {
    const next = guest.nextElementSibling ?? guest.previousElementSibling
    await pigment(guest, {reverse: true, time: 280})
    if (active === guest) active = null
    if (nameOf(guest).placeholder) examples.push(nameOf(guest).placeholder)
    guest.remove()
    refresh()
    next.querySelector('.guest-toggle').focus({preventScroll: true})
  }

  form.addEventListener('click', event => {
    const button = event.target.closest('button')
    if (!button) return
    const guest = button.closest('.guest-card')
    if (button.name === 'add') {
      event.preventDefault()
      add(button.value)
    } else if (button.name === 'remove') {
      event.preventDefault()
      if (guest.dataset.kind === 'contact') return handOver(button)
      if (guest.querySelector('[name$="-guest_id"]').value) return leave(guest)
      button.disabled = true
      remove(guest)
    } else if (button.name === 'restore') {
      event.preventDefault()
      comeBack(guest)
    } else if (button.closest('.diet')) {
      button.querySelector('.diet-chosen').textContent = dietOf(guest)
      turnRow(button)
    } else if (button.matches('.guest-toggle')) active === guest ? openGuest(null) : openInView(guest)
  })
  form.addEventListener('input', event => {
    const guest = event.target.closest('.guest-card')
    const error = event.target.closest('.field')?.nextElementSibling ?? event.target.closest('.meal-picker')?.querySelector('.field-error')
    if (error?.matches('.field-error')) error.hidden = true
    if (event.target.matches('.diet-more')) {
      const other = guest.querySelector('.diet-other')
      other.querySelector('input').disabled = !event.target.checked     // then it is not sent
      setPanel(other, event.target.checked)
    }
    if (guest) summarise(guest, guests().indexOf(guest) + 1)
  })

  // The question first. After an answer it moves up and the rest is painted.
  let turn = 0
  const party = form.querySelector('.party')
  const stage = form.querySelector('.attendance')
  for (const radio of form.elements.attending) radio.addEventListener('change', async () => {
    const mine = ++turn, first = form.dataset.answer === 'waiting'
    form.querySelector('#attending_error').hidden = true
    pigment(radio.parentElement, {time: 360})
    if (first) {
      stage.style.paddingTop = '0'
      await new Promise(resolve => setTimeout(resolve, duration('--dur-move')))
    }
    if (mine !== turn) return
    const {value} = [...form.elements.attending].find(input => input.checked)
    if (value === 'no') {
      if (active !== people.firstElementChild) await openGuest(people.firstElementChild)
    } else if (!active) openGuest(people.firstElementChild)
    if (mine !== turn) return
    form.dataset.answer = value
    stage.style.paddingTop = ''
    await pigment(party, {time: duration('--dur-ink')})
  })

  // What can be seen to be missing is pointed out before sending. The server
  // checks everything again.
  async function pointOut(guest, field, error) {
    await openGuest(guest)
    error.hidden = false
    field.focus()
  }
  // Sent twice, the second would look like somebody else with the same address.
  let sent = false
  addEventListener('pageshow', () => { sent = false })
  form.addEventListener('submit', event => {
    if (event.submitter?.name) return
    if (sent) return event.preventDefault()
    const coming = form.dataset.answer === 'yes' ? guests().filter(isComing) : []
    if (coming.some(guest => lacking(guest).length)) {
      tried = true
      refresh()
    }
    for (const guest of coming) {
      const picker = guest.querySelector('.meal-picker')
      const empty = [nameOf(guest), guest.querySelector('[name="email"]')].find(field => field && !field.value.trim())
      if (empty) {
        event.preventDefault()
        return pointOut(guest, empty, empty.closest('.field').nextElementSibling)
      }
      if (picker && !picker.querySelector(':checked')) {
        event.preventDefault()
        return pointOut(guest, picker.querySelector('input'), picker.querySelector('.field-error'))
      }
    }
    sent = true
  })

  const messageToggle = form.querySelector('.message-toggle')
  const message = form.querySelector('.message-panel textarea')
  let messageSeen = false
  messageToggle.addEventListener('click', () => {
    const open = turnRow(messageToggle)
    if (open && !messageSeen && !message.value.trim()) message.focus({preventScroll: true})
    messageSeen = true
  })

  // Looking through the menu starts at the guest's dish.
  dialogs(page, menuDialog(page, trigger => trigger.closest('.meal-picker').querySelector(':checked')?.value))

  // As the server drew it: the guest with something to correct open, else
  // the first.
  ;[...form.querySelectorAll('.answer')].forEach((answer, i) => {
    answer.style.setProperty('--dab', createPaintDab(!i))
    answer.style.setProperty('--tilt', Math.random() * 14 - 7 + 'deg')
  })
  guests().forEach(dress)
  const answered = form.dataset.answer === 'yes'
  active = (answered && guests().find(guest => guest.hasAttribute('data-invalid'))) || people.firstElementChild
  for (const guest of guests()) fold(guest, guest === active)
  foldRow(messageToggle, Boolean(message.value))
  refresh()
}
