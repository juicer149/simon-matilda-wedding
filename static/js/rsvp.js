// The RSVP form. The server draws and checks all of it; this shows one step
// and one guest at a time, and adds and removes guests without a reload.
import {dialogs, takeFocus} from './dialog.js'
import {bloom} from './flower.js'
import {meant} from './email.js'
import {keepAt, untilScrolled} from './hold.js'
import {menuDialog} from './menu.js'
import {GLIDE, duration, paint, pigment, reduced} from './motion.js'
import {inkAnswers} from './pen/answers.js'
import {keepPaint} from './repaint.js'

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
  // As high as it will be when left alone, margins and all, so the end does not jump.
  const full = panel.getBoundingClientRect().height
  // Clipped, not hidden: a field chosen meanwhile must not scroll the panel.
  panel.style.overflow = 'clip'
  const time = duration('--dur-move')
  const motion = panel.animate([{height: start + 'px'}, {height: (open ? full : 0) + 'px'}], {duration: time, easing: GLIDE, fill: 'forwards'})
  turns.set(panel, motion)
  // Lifted paint stays off until the panel is gone.
  await Promise.all([motion.finished.catch(() => {}), pigment(content, {reverse: !open, time: time * (open ? .96 : .76), hold: true})])
  if (turns.get(panel) !== motion) return
  panel.hidden = !open
  panel.style.overflow = ''
  motion.cancel()
  paint(content, 1, true)
}

// A message under a field takes its room and gives it back over a moment, so
// that nothing jumps from under a finger.
const folding = new WeakMap()
function say(error, shown) {
  if (!error || (folding.get(error)?.shown ?? !error.hidden) === shown) return
  folding.get(error)?.motion.cancel()
  folding.delete(error)
  error.hidden = false
  const time = duration('--dur-ink')
  if (reduced.matches || !time || !error.offsetParent) {
    error.hidden = !shown
    return
  }
  const {marginTop, marginBottom} = getComputedStyle(error)
  const full = {height: error.offsetHeight + 'px', marginTop, marginBottom, opacity: 1, overflow: 'clip'}
  const none = {height: '0px', marginTop: '0px', marginBottom: '0px', opacity: 0, overflow: 'clip'}
  const motion = error.animate(shown ? [none, full] : [full, none], {duration: time, easing: GLIDE, fill: 'forwards'})
  folding.set(error, {motion, shown})
  motion.finished.then(() => {
    error.hidden = !shown
    motion.cancel()
    folding.delete(error)
  }, () => {})
}

// Paints the groups in from the top, each a moment after the one above. All of
// them hold their room from the start and can be used at once.
function arrive(groups) {
  if (reduced.matches) return
  return Promise.all(groups.flatMap((group, i) => group.map(async element => {
    paint(element, 0)
    await new Promise(resolve => setTimeout(resolve, i * 150))
    await pigment(element)
  })))
}

export function rsvp(page) {
  const form = page.querySelector('.rsvp-form')
  const people = form.querySelector('.people')
  const total = form.querySelector('[name="guests-TOTAL_FORMS"]')
  const guests = () => [...people.children]
  const isComing = guest => guest.dataset.status === 'coming'
  const panelOf = guest => guest.querySelector('.guest-panel')
  const nameOf = guest => guest.querySelector(guest.dataset.kind === 'contact' ? '[name="name"]' : '[name$="-name"]')
  let active = null
  let quill          // the guest's pen, taken up once the form stands
  // The server draws the address in the contact's card, with its message. With
  // somebody coming it is the reply's own, between the line to the guests and
  // the first of them, so that no guest is set apart.
  const address = form.querySelector('[name="email"]')
  const addressRows = [address.closest('.field'), address.closest('.field').nextElementSibling]
  const pending = address.closest('.guest-content').querySelector(':scope > .field-note')
  if (pending) addressRows.push(pending)
  const own = document.createElement('div')
  own.className = 'reply-address'
  function placeAddress(answer) {
    if (answer === 'yes') {
      own.append(...addressRows)
      form.querySelector('.people').before(own)
    } else {
      // Before the name, so that the two never change places.
      nameOf(people.firstElementChild).closest('.field').before(...addressRows)
      own.remove()
    }
    address.enterKeyHint = 'next'
    nameOf(people.firstElementChild).enterKeyHint = 'done'
  }

  function mark(toggle, open, instantly = false) {
    toggle.setAttribute('aria-expanded', open)
    bloom(toggle.querySelector('.sprig'), open, {instantly})
    if (toggle.matches('.guest-toggle')) toggle.closest('.guest-card').classList.toggle('is-open', open)
  }
  function fold(guest, open) {     // at once, without motion
    const panel = panelOf(guest)
    mark(guest.querySelector('.guest-toggle'), open, true)
    // Also in the middle of a turn, which is then called off.
    turns.get(panel)?.cancel()
    turns.delete(panel)
    panel.style.overflow = ''
    pigment(panel.firstElementChild, {time: 0})
    panel.hidden = panel.inert = !open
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

  // Opens a guest without losing them, in one movement: while the card above
  // folds, the row glides from where it was tapped to where it will stay,
  // which is near the top if the card does not fit.
  let mover = 0     // a newer move of the page lets go of an older one
  async function openInView(guest) {
    const mine = ++mover
    const row = guest.querySelector('.guest-toggle'), from = row.getBoundingClientRect().top
    // The page may not be scrolled far enough to follow a card folding above.
    const above = active && active.compareDocumentPosition(guest) & Node.DOCUMENT_POSITION_FOLLOWING
      ? panelOf(active).getBoundingClientRect().height : 0
    const stays = from - Math.max(0, above - scrollY)
    const held = untilScrolled()
    let opened = false
    openGuest(guest).then(() => { opened = true })
    // Measured before anything has moved: the card as it will be.
    const card = guest.getBoundingClientRect(), panel = panelOf(guest)
    const height = card.height - panel.getBoundingClientRect().height + panel.firstElementChild.scrollHeight
    const offset = row.getBoundingClientRect().top - card.top
    const top = stays - offset
    const to = top < 0 || top + height > innerHeight ? 16 + offset : from
    const time = duration('--dur-move'), start = performance.now()
    let at = from
    await new Promise(resolve => {
      function frame(now) {
        if (held.signal.aborted || mine !== mover) return resolve()
        const t = reduced.matches || !time ? 1 : Math.min(1, Math.max(0, (now - start) / time))
        // A field chosen meanwhile has its own place (field-view.js): the row
        // is let go of. A closed card stays where it is.
        if (guest.contains(document.activeElement) && document.activeElement !== row) return resolve()
        if (active === guest) at = from + (to - from) * t * t * (3 - 2 * t)
        keepAt(row, at)
        if (t < 1 || !opened) requestAnimationFrame(frame)
        else resolve()
      }
      frame(start)
    })
    held.abort()
  }

  // The special food as it will be sent, in one line.
  function dietOf(guest) {
    const chosen = [...guest.querySelectorAll('.diet-options input:checked:not(.diet-more)')].map(input => input.nextElementSibling.textContent)
    const other = guest.querySelector('.diet-other input')
    return [...chosen, other.disabled ? '' : other.value.trim()].filter(Boolean).join(', ')
  }
  function addressProblems() {
    if (/^\S+@\S+\.\S+$/.test(address.value.trim())) return []
    const error = address.closest('.field').nextElementSibling
    return [{field: address, error, ...!address.value.trim() ? {gone: 'mejl', text: 'Skriv din mejladress.'}
      : {other: 'Kontrollera mejlen', text: 'Skriv en hel mejladress, till exempel namn@example.se.'}}]
  }
  // What this guest still has to fill in or put right, in the order of the
  // form: the field, its message, and the word for it in the guest's row.
  function problems(guest) {
    const found = [], name = nameOf(guest)
    const under = field => field.closest('.field').nextElementSibling
    if (!name.value.trim()) found.push({field: name, error: under(name), gone: 'namn'})
    if (guest.contains(address)) found.unshift(...addressProblems())
    const picker = guest.querySelector('.meal-picker')
    if (picker && !picker.querySelector(':checked')) found.push({field: picker, error: picker.querySelector('.field-error'), gone: 'matval'})
    const other = guest.querySelector('.diet-other input')
    if (guest.querySelector('.diet-more').checked && !other.value.trim()) {
      found.push({field: other, error: guest.querySelector('.diet-other .field-error'), other: 'Skriv vilken allergi'})
    }
    return found
  }
  // All of it in one line: "Namn och matval saknas".
  function inWords(found) {
    const gone = found.map(problem => problem.gone).filter(Boolean)
    const list = gone.length > 1 ? `${gone.slice(0, -1).join(', ')} och ${gone.at(-1)}` : gone[0]
    const parts = [list && `${list[0].toUpperCase()}${list.slice(1)} saknas`, ...found.map(problem => problem.other)]
    return parts.filter(Boolean).join('. ')
  }
  // The message under the field, the red line, and the two tied together.
  // Several at once: none of them interrupts a screen reader.
  function show({field, error, text}) {
    if (text) error.textContent = text
    error.removeAttribute('role')
    say(error, true)
    field.setAttribute('aria-invalid', 'true')
    if (error.id) field.setAttribute('aria-describedby', error.id)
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
    const lacks = problems(guest), tried = 'tried' in guest.dataset     // to send
    guest.querySelector('.guest-toggle').dataset.state = lacks.length ? tried ? 'missing' : '' : 'done'
    guest.querySelector('.summary-done').hidden = lacks.length > 0
    const missing = guest.querySelector('.summary-missing')
    missing.textContent = tried ? inWords(lacks) : ''
    missing.hidden = !missing.textContent
    const bus = guest.querySelector('.summary-bus')
    if (bus) bus.hidden = !guest.querySelector('.party-bus').checked
    const diet = dietOf(guest), mark = guest.querySelector('.summary-diet')
    mark.hidden = !diet
    mark.firstElementChild.textContent = `Allergier: ${diet}`
    // A new guest with a name is not removed without asking first.
    const remover = guest.querySelector('.remove-guest')
    if (remover && kind !== 'contact' && !guest.querySelector('[name$="-guest_id"]').value) {
      if (name) remover.dataset.dialog = 'remove-dialog'
      else delete remover.dataset.dialog
    }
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

  // How each guest stands as they arrive: their rows and placeholders.
  function dress(guest) {
    const more = guest.querySelector('.diet-more'), other = guest.querySelector('.diet-other')
    more.checked = Boolean(other.querySelector('input').value)
    other.hidden = other.querySelector('input').disabled = !more.checked
    const diet = guest.querySelector('.diet .optional-toggle')
    foldRow(diet, Boolean(guest.querySelector('.diet .field-error:not([hidden])')))
    const {kind} = guest.dataset
    nameOf(guest).placeholder = 'För- och efternamn'
    nameOf(guest).enterKeyHint = kind === 'contact' ? 'next' : 'done'
    for (const field of guest.querySelectorAll('.diet-other input')) field.enterKeyHint = 'done'
    address.placeholder = 'namn@example.se'
  }

  // Scrolls in step with the panels, and leaves off if the guest scrolls.
  function glide(target, time) {
    const from = scrollY, start = performance.now(), takeover = ['touchstart', 'wheel']
    let holding = true
    const letGo = () => { holding = false }
    for (const type of takeover) addEventListener(type, letGo, {once: true, passive: true})
    return new Promise(resolve => {
      function frame(now) {
        const t = reduced.matches || !time ? 1 : Math.min(1, Math.max(0, (now - start) / time))
        if (holding) scrollTo({top: from + (target() - from) * t * t * (3 - 2 * t), behavior: 'instant'})
        if (holding && t < 1) return requestAnimationFrame(frame)
        for (const type of takeover) removeEventListener(type, letGo)
        resolve()
      }
      frame(start)
    })
  }
  const inPage = element => element.getBoundingClientRect().top + scrollY

  // The open card folds first. Then the new one arrives and unfolds in its
  // place, with the line above the guests at the top of the screen, so that
  // those already there are still seen. Further down the list, the new name
  // stays in the upper part instead.
  async function addNow(kind) {
    if (form.querySelector(`[name="add"][value="${kind}"]`).hidden) return
    mover++
    const list = people.closest('.party'), time = duration('--dur-move')
    // Made ready before anything moves.
    const guest = page.querySelector(`template[data-guest-kind="${kind}"]`).content.querySelector('.guest-card').cloneNode(true)
    dress(guest)
    const target = () => Math.max(inPage(list), guest.isConnected ? inPage(guest) - innerHeight * .4 : 0)
    // The page keeps its length meanwhile, and the browser does not steady it
    // by itself: either would pull the screen past the place and back.
    const root = document.documentElement
    page.style.minHeight = page.offsetHeight + 'px'
    root.style.overflowAnchor = 'none'
    const gliding = glide(target, time * 2.2)
    if (active) await openGuest(null)
    people.append(guest)
    fold(guest, false)
    refresh()
    pigment(guest)
    // Not the name field: on a phone the keyboard would cover the new card.
    guest.querySelector('.guest-toggle').focus({preventScroll: true})
    await Promise.all([openGuest(guest), gliding])
    page.style.minHeight = root.style.overflowAnchor = ''
  }
  // One at a time, so that two quick taps keep their order.
  let adding = Promise.resolve()
  const add = kind => { adding = adding.then(() => addNow(kind)) }
  // Changes who is in the list. What is below glides to its new place, and a
  // row that is there again is painted in.
  function evenly(change) {
    const rows = [...people.children, ...form.querySelectorAll('[name="add"], .message-group')]
    const top = row => row.offsetHeight ? row.getBoundingClientRect().top - people.getBoundingClientRect().top : null
    const before = new Map(rows.map(row => [row, top(row)]))
    // As long as it was until the glide has begun: a shorter page would be
    // scrolled up at once.
    page.style.minHeight = page.offsetHeight + 'px'
    change()
    const after = rows.filter(row => row.isConnected).map(row => [row, top(row)])
    const options = {duration: duration('--dur-move'), easing: GLIDE}
    let carried = 0     // by the rows above
    for (const [row, now] of after) {
      if (now === null) continue
      if (before.get(row) === null) pigment(row)
      const by = before.get(row) === null ? 0 : before.get(row) - now - carried
      if (Math.abs(by) < 1) continue
      const margin = parseFloat(getComputedStyle(row).marginTop)
      row.animate({marginTop: [margin + by + 'px', margin + 'px']}, options)
      carried += by
    }
    page.style.minHeight = ''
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
    evenly(() => setComing(guest, false))
    guest.querySelector('[name="restore"]').focus({preventScroll: true})
    await pigment(guest)
  }
  async function comeBack(guest) {
    evenly(() => setComing(guest, true))
    pigment(guest)
    guest.querySelector('.guest-toggle').focus({preventScroll: true})
    await openInView(guest)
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
    evenly(() => {
      guest.remove()
      refresh()
    })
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
      if (button.dataset.dialog) return     // asked about first
      if (guest.dataset.kind === 'contact') return handOver(button)
      if (guest.querySelector('[name$="-guest_id"]').value) return leave(guest)
      button.disabled = true
      remove(guest)
    } else if (button.name === 'restore') {
      event.preventDefault()
      comeBack(guest)
    } else if (button.closest('.diet')) {
      turnRow(button)
    } else if (button.matches('.guest-toggle')) active === guest ? openGuest(null) : openInView(guest)
  })
  function corrected(field) {
    field.removeAttribute('aria-invalid')
    const error = field.closest('.field')?.nextElementSibling ?? field.closest('.meal-picker')?.querySelector('.field-error')
    if (error?.matches('.field-error')) say(error, false)
    // A hidden message still tied to its field would be read out.
    if (error?.id && field.getAttribute('aria-describedby') === error.id) field.removeAttribute('aria-describedby')
    field.closest('.meal-picker')?.removeAttribute('aria-invalid')
  }
  // An address is looked at again when the guest leaves it.
  form.addEventListener('focusout', event => {
    const field = event.target
    if (field !== address || !('tried' in field.closest('.guest-card, .reply-address').dataset)) return
    const [wrong] = addressProblems()
    if (wrong) show(wrong)
  })
  form.addEventListener('input', event => {
    const guest = event.target.closest('.guest-card')
    corrected(event.target)
    if (event.target.matches('.diet-more')) {
      const other = guest.querySelector('.diet-other')
      other.querySelector('input').disabled = !event.target.checked     // then it is not sent
      other.querySelector('.field-error').hidden = true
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
    say(form.querySelector('#attending_error'), false)
    // What answers the other way lifts off while the ring is drawn
    // (pen/answers.js). Part by part, or the mask would clip the help sign.
    const under = [...party.children, form.querySelector('.message-group'), form.querySelector('.send')]
    if (!first) for (const part of under) pigment(part, {reverse: true, time: 280, hold: true})
    await quill.ink(radio)
    if (mine !== turn) return
    if (first) {
      stage.style.paddingTop = '0'
      await new Promise(resolve => setTimeout(resolve, duration('--dur-move')))
    }
    if (mine !== turn) return
    const {value} = [...form.elements.attending].find(input => input.checked)
    if (value === 'no') {
      // At once, in the same step as the rest is taken away.
      const contact = people.firstElementChild
      if (active !== contact) {
        if (active) fold(active, false)
        fold(contact, true)
        active = contact
      }
    } else if (!active) openGuest(people.firstElementChild)
    // The page grows or shrinks here, and its foot with it.
    const fadePaint = keepPaint()
    placeAddress(value)
    form.dataset.answer = value
    stage.style.paddingTop = ''
    fadePaint()
    if (!first) {
      for (const part of [...under, own]) pigment(part, {time: duration('--dur-ink')})
      return
    }
    const all = selector => [...form.querySelectorAll(selector)]
    await arrive([
      all('.help-sign, .reply-address, .guest-toggle, .guest-away, .guest-content > :not(.guest-attending)'),
      all('.meal-picker, .diet'),
      all('.transport, .remove-guest, .add-guest, .add-infant, .message-group, .send'),
    ])
  })

  // What can be seen to be missing is pointed out before sending, all of it at
  // once. The server checks everything again.
  async function pointOut(guest, error) {
    // The guest's row, not a field: a keyboard would cover what is shown.
    guest.querySelector('.guest-toggle').focus({preventScroll: true})
    mover++
    await openGuest(guest)
    const card = guest.getBoundingClientRect().top - 16
    const to = error.getBoundingClientRect().bottom - card > innerHeight ? error.getBoundingClientRect().top - innerHeight * .4 : card
    scrollBy({top: to, behavior: reduced.matches ? 'instant' : 'smooth'})
  }
  // Sent twice, the second would look like somebody else with the same address.
  let sent = false
  const send = form.querySelector('.send')
  const action = send.querySelector('.action'), label = action.textContent
  const sending = send.querySelector('.sending'), failure = send.querySelector('.send-failed')
  function ready() {
    sent = false
    sending.textContent = ''
    pigment(action, {time: 0})
  }
  addEventListener('pageshow', () => {     // back by the back button
    failure.hidden = true
    action.textContent = label
    ready()
  })
  // Sent from the script, so that the guest stays here with what they filled in
  // when it does not get through.
  async function deliver() {
    sent = true
    failure.hidden = true
    pigment(action, {reverse: true, hold: true})
    sending.textContent = 'Skickar …'
    let response
    try {
      // Longer than the server waits for its mail service.
      response = await fetch(location.pathname, {method: 'POST', body: new URLSearchParams(new FormData(form)), signal: AbortSignal.timeout(60000)})
    } catch {
      return failed()
    }
    if (response.redirected) return location.assign(response.url)
    // The server has turned it down and drawn the form again: sent once more
    // as the browser does it, so that its page is shown.
    if (response.ok || [409, 422].includes(response.status)) return form.submit()
    failed()
  }
  function failed() {
    ready()
    window.turnstile?.reset()     // its token works once
    action.textContent = 'Försök igen'
    failure.hidden = false
    pigment(failure)
    action.scrollIntoView({block: 'nearest', behavior: reduced.matches ? 'instant' : 'smooth'})
  }
  form.addEventListener('submit', event => {
    if (event.submitter?.name) return
    if (sent) return event.preventDefault()
    // A no asks only who is answering. Without an answer the server says so.
    const {answer} = form.dataset
    const asked = answer === 'yes' ? guests().filter(isComing) : answer === 'no' ? [people.firstElementChild] : []
    const wrong = []
    for (const guest of asked) {
      guest.dataset.tried = ''
      const found = problems(guest).filter(({field}) => answer === 'yes' || field.matches('[name="name"], [name="email"]'))
      if (!found.length) continue
      wrong.push([guest, found])
      found.forEach(show)
      const diet = guest.querySelector('.diet .optional-toggle')
      if (found.some(problem => problem.field.closest('.diet-other'))) foldRow(diet, true)
    }
    // Above the guests, the address is nobody's to miss.
    const alone = own.isConnected ? addressProblems() : []
    if (alone.length) {
      own.dataset.tried = ''
      alone.forEach(show)
    }
    if (!wrong.length && !alone.length) {
      if (toCheck()) {
        event.preventDefault()
        return check(event.submitter)
      }
      event.preventDefault()
      deliver()
      return
    }
    event.preventDefault()
    refresh()
    if (alone.length) {
      // It comes first: to it, with the first guest who lacks something open below.
      if (wrong.length) openGuest(wrong[0][0])
      address.focus({preventScroll: true})
      own.scrollIntoView({block: 'center', behavior: reduced.matches ? 'instant' : 'smooth'})
      return
    }
    const [[guest, [first]]] = wrong
    // A no has no guest rows, and is short: the field itself is chosen.
    if (answer === 'no') first.field.focus()
    else pointOut(guest, first.error)
  })
  // Enter in a field never sends: that takes the button, by finger, mouse or
  // keyboard. From the address it goes on to the name.
  form.addEventListener('keydown', event => {
    const field = event.target
    if (event.key !== 'Enter' || event.isComposing || !field.matches('input')) return
    event.preventDefault()
    if (field.matches('[type="radio"], [type="checkbox"]')) return
    // From the address, which stands first, on to the name.
    const from = address, next = nameOf(people.firstElementChild)
    if (field === from && !next.closest('[hidden]')) next.focus()
    else field.blur()
  })
  // Looking through the menu starts at the guest's dish.
  const asking = page.querySelector('#remove-dialog')
  let asked = null, confirmed = false
  const openDialog = dialogs(page, {
    ...menuDialog(page, trigger => trigger.closest('.meal-picker').querySelector(':checked')?.value),
    'remove-dialog': trigger => {
      asked = trigger
      confirmed = false
      asking.querySelector('.remove-who').textContent = nameOf(trigger.closest('.guest-card')).value.trim()
      // Enter straight away keeps the guest.
      return asking.querySelector('.dialog-close:not(.dialog-confirm)')
    },
  })
  asking.querySelector('.dialog-confirm').addEventListener('click', () => { confirmed = true })
  asking.addEventListener('close', () => { if (confirmed) remove(asked.closest('.guest-card')) })

  // The link to the answer goes to the address, so it is looked at once more
  // before sending. A saved answer with the same address is not.
  const checking = page.querySelector('#check-email-dialog')
  const suggestion = checking.querySelector('.check-suggest'), fix = checking.querySelector('.check-fix')
  const saved = () => Boolean(form.querySelector('[name$="-guest_id"]').value)
  let checked, sender, choice
  function showAddress() {
    const value = address.value.trim(), better = meant(value)
    checking.querySelector('.check-address').textContent = value
    suggestion.hidden = !better
    fix.textContent = better ?? ''
  }
  function toCheck() {
    const value = address.value.trim()
    return form.dataset.answer !== 'waiting' && value !== checked && !(saved() && value === address.defaultValue.trim())
  }
  function check(submitter) {
    sender = submitter
    choice = ''
    showAddress()
    // Enter straight away goes back to the address rather than sends.
    openDialog('check-email-dialog', address, checking.querySelector('.dialog-close:not(.check-send)'))
  }
  fix.addEventListener('click', () => {
    address.value = fix.textContent
    showAddress()
    takeFocus(checking, checking.querySelector('.check-send'))
  })
  for (const button of checking.querySelectorAll('.dialog-close')) {
    button.addEventListener('click', () => { choice = button.matches('.check-send') ? 'send' : 'change' })
  }
  checking.addEventListener('close', () => {
    if (choice === 'change') address.closest('.field').scrollIntoView({block: 'center', behavior: reduced.matches ? 'instant' : 'smooth'})
    if (choice !== 'send') return
    checked = address.value.trim()
    form.requestSubmit(sender)
  })

  // A press on either way of getting there, also on the one already chosen.
  form.addEventListener('click', event => {
    if (event.target.matches('.bus input')) event.target.closest('.bus').dataset.chosen = ''
  })

  // As the server drew it: the guest with something to correct open, else the
  // first. A saved reply is looked over first, so its guests start folded.
  guests().forEach(dress)
  // Turned down by the server: what is missing is said in the rows too.
  if (form.querySelector('[data-invalid]')) for (const part of [...guests(), own]) part.dataset.tried = ''
  placeAddress(form.dataset.answer)
  const answered = form.dataset.answer === 'yes'
  const invalid = answered && guests().find(guest => guest.hasAttribute('data-invalid'))
  active = invalid || (answered && saved() ? null : people.firstElementChild)
  for (const guest of guests()) fold(guest, guest === active)
  // The message lies open, under a heading that does not fold.
  const messageToggle = form.querySelector('.message-toggle')
  messageToggle.disabled = true
  foldRow(messageToggle, true)
  refresh()
  quill = inkAnswers(form)
}
