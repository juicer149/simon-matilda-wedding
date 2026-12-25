// A field turns green (field.css, data-ok) when what is written in it can be
// accepted, as far as this side of the form can tell. A code or a password can
// only be judged by the server, so those never turn green.
import {meant} from './email.js'

function accepted(input) {
  const value = input.value.trim()
  if (!value || input.type === 'password' || input.name === 'username' || input.name === 'code') return false
  if (input.name === 'email') return /^\S+@\S+\.\S+$/.test(value) && !meant(value)
  return true
}

const look = input => input.closest('.field').toggleAttribute('data-ok', accepted(input))
const lookAll = root => root.querySelectorAll('.field :is(input, textarea)').forEach(look)

export function acceptedFields(page) {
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
