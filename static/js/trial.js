// The trial look, asked for with #prova (static/css/paper.css): painted paper
// under and over every page, a stroke of its own behind each button, and a field
// that turns green when what is written in it can be accepted. ?knappar=raka
// shows the straight-ended buttons for as long as the tab is open, and
// ?knappar=mjuka brings the soft ones back.
import {meant} from './email.js'

// What can be told on this side of the form. A code or a password can only be
// judged by the server, so those never turn green.
function accepted(input) {
  const value = input.value.trim()
  if (!value || input.type === 'password' || input.name === 'username' || input.name === 'code') return false
  if (input.name === 'email') return /^\S+@\S+\.\S+$/.test(value) && !meant(value)
  return true
}

function look(input) {
  input.closest('.field').toggleAttribute('data-ok', accepted(input))
}
const lookAll = root => root.querySelectorAll('.field :is(input, textarea)').forEach(look)

// A choice made in the address (?name=value) and kept while the tab is open,
// since moving between the pages drops it.
function chosen(name) {
  const asked = new URLSearchParams(location.search).get(name)
  try {
    if (asked) sessionStorage.setItem(name, asked)
    return sessionStorage.getItem(name)
  } catch {
    return asked     // storage is off: the address alone decides
  }
}

export function trial() {
  if (location.hash !== '#prova') return
  const root = document.documentElement, page = document.querySelector('.page')
  if (!page) return
  root.classList.add('paper')
  root.classList.toggle('straight-buttons', chosen('knappar') === 'raka')
  page.append(Object.assign(document.createElement('div'), {className: 'paper-surface', ariaHidden: 'true'}))
  lookAll(page)
  for (const type of ['input', 'change', 'focusout']) page.addEventListener(type, ({target}) => {
    if (target.matches('.field :is(input, textarea)')) look(target)
  })
  // Guests who are added, and pages that are moved to without a reload.
  new MutationObserver(records => {
    for (const {addedNodes} of records) for (const node of addedNodes) {
      if (node.nodeType === Node.ELEMENT_NODE) lookAll(node)
    }
  }).observe(page, {childList: true, subtree: true})
}
