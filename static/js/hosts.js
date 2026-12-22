// The hosts' pages. Without it every row still links to the reply's own page.
import {dialogs} from './dialog.js'

const page = document.querySelector('#hosts-content')

// A second press while the first is on its way would be a change of its own.
let sent = false
addEventListener('pageshow', () => { sent = false })
page.addEventListener('submit', event => {
  if (sent) event.preventDefault()
  sent = true
})

const dialog = page.querySelector('#reply-dialog')
if (dialog) {
  // A new tab or window is the browser's business, not the dialog's.
  page.addEventListener('click', event => {
    if (!event.target.closest('a[data-dialog]')) return
    if (event.ctrlKey || event.metaKey || event.shiftKey) event.stopPropagation()
    else event.preventDefault()
  }, {capture: true})

  dialogs(page, {
    'reply-dialog'(link) {
      const reply = page.querySelector('#reply-' + link.dataset.reply)
      dialog.querySelector('.dialog-heading').textContent = reply.dataset.name
      dialog.querySelector('.reply-slot').replaceChildren(reply.content.cloneNode(true))
      dialog.scrollTop = 0
    },
  })

  // A press anywhere on a row is a press on its name.
  page.querySelector('.rows')?.addEventListener('click', event => {
    if (event.target.closest('a') || String(getSelection())) return
    event.target.closest('tbody tr')?.querySelector('a[data-dialog]').click()
  })
}
