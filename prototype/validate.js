// Checks in the browser, with the limits the server will enforce (config.js,
// generated from .env by rsvp_rules). They help the guest; the server still
// checks everything. The mail rules mirror rsvp_rules/email.py.
import config from './config.js'
import {t} from './i18n.js'

const LOCAL = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~\u00C0-\uFFFF-]+$/
const LABEL = /^(?!-)[A-Za-z0-9\u00C0-\uFFFF-]{1,63}(?<!-)$/

export function normalise(address) {
  address = address.trim()
  const at = address.lastIndexOf('@')
  return at < 0 ? address : address.slice(0, at) + '@' + address.slice(at + 1).toLowerCase()
}

export function looksLikeEmail(address) {
  address = normalise(address)
  if (!address || address.length > config.email_max_length || address.split('@').length !== 2) return false
  const [local, domain] = address.split('@')
  if (!local || local.length > 64 || !LOCAL.test(local)) return false
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false
  const labels = domain.split('.')
  if (labels.length < 2 || !labels.every(label => LABEL.test(label))) return false
  const tld = labels.at(-1)
  return tld.length >= 2 && !/^\d+$/.test(tld)
}

export function distance(a, b) {
  let before = null, previous = Array.from({length: b.length + 1}, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      let value = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] !== b[j - 1]))
      if (before && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) value = Math.min(value, before[j - 2] + 1)
      current.push(value)
    }
    before = previous
    previous = current
  }
  return previous[b.length]
}

const closest = (word, words) => words.reduce((best, known) => distance(word, known) < distance(word, best) ? known : best)

export function suggest(address) {
  address = normalise(address)
  const at = address.lastIndexOf('@')
  const local = address.slice(0, at), domain = address.slice(at + 1)
  if (at < 1 || !domain || config.domains.includes(domain)) return null
  const best = closest(domain, config.domains)
  if (distance(domain, best) <= (domain.length <= 6 ? 1 : 2)) return local + '@' + best
  const dot = domain.lastIndexOf('.')
  const name = domain.slice(0, dot), tld = domain.slice(dot + 1)
  if (dot > 0 && !config.tlds.includes(tld)) {
    const near = closest(tld, config.tlds)
    if (distance(tld, near) === 1) return local + '@' + name + '.' + near
  }
  return null
}

export function complete(address, limit = 5) {
  const at = address.lastIndexOf('@')
  if (at < 1) return []
  const local = address.slice(0, at).trim(), typed = address.slice(at + 1).toLowerCase()
  return config.domains.filter(domain => domain.startsWith(typed) && domain !== typed).slice(0, limit).map(domain => local + '@' + domain)
}

// Wiring to the form.

const LENGTHS = {contact: 'name_max_length', guest: 'name_max_length', email: 'email_max_length', 'lost-email': 'email_max_length', diet: 'diet_max_length', message: 'message_max_length'}

// Maximum lengths on every field, including guests added later.
export function limit(root) {
  for (const [name, key] of Object.entries(LENGTHS)) {
    for (const field of root.querySelectorAll(`[name="${name}"]`)) field.maxLength = config[key]
  }
  for (const field of root.querySelectorAll('[name=contact], [name=guest]')) {
    field.addEventListener('input', () => field.setCustomValidity(field.value.trim() && !/\p{L}/u.test(field.value) ? t('nameInvalid') : ''))
  }
}

export function checkEmail(field) {
  // Common domains as the guest types after @.
  const list = document.createElement('datalist')
  list.id = 'mail-domains'
  field.after(list)
  field.setAttribute('list', list.id)
  // A gentle "did you mean" under the field, never a change by itself.
  const hint = document.createElement('p')
  hint.className = 'hint'
  hint.hidden = true
  hint.setAttribute('aria-live', 'polite')
  field.closest('.field').after(hint)

  const validate = () => field.setCustomValidity(field.value && !looksLikeEmail(field.value) ? t('emailInvalid') : '')
  field.addEventListener('input', () => {
    list.replaceChildren(...complete(field.value).map(value => Object.assign(document.createElement('option'), {value})))
    if (field.validationMessage) validate()
    hint.hidden = true
  })
  field.addEventListener('change', () => {
    field.value = normalise(field.value)
    validate()
    const better = suggest(field.value)
    hint.hidden = !better
    if (!better) return
    const accept = Object.assign(document.createElement('button'), {type: 'button', textContent: better})
    accept.onclick = () => {
      field.value = better
      hint.hidden = true
      validate()
      field.focus()
    }
    hint.replaceChildren(t('didYouMean') + ' ', accept, '?')
  })
}

// A count of what is left, shown only near the end of the message.
export function countdown(field) {
  const note = document.createElement('small')
  note.className = 'count'
  note.setAttribute('aria-live', 'polite')
  field.closest('.field').after(note)
  const update = () => {
    const left = config.message_max_length - field.value.length
    note.textContent = left <= Math.max(50, config.message_max_length * .15) ? t('charsLeft', left) : ''
  }
  field.addEventListener('input', update)
  update()
}

// How many more guests may be added; the button rests at the limit.
export function guestLimit(add, extraGuests) {
  const full = extraGuests() >= config.max_extra_guests
  add.disabled = full
  let note = add.nextElementSibling?.classList.contains('limit') ? add.nextElementSibling : null
  if (full && !note) {
    note = Object.assign(document.createElement('small'), {className: 'limit'})
    add.after(note)
  }
  if (note) {
    note.hidden = !full
    note.textContent = t('guestLimit', config.max_extra_guests)
  }
}
