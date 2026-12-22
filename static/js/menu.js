// The menu's dialog, the same in the programme and the RSVP. Looking at a
// dish shows it and changes nothing else.
import {createPaintDab} from './paint-dab.js'

// For dialogs(page, ...). chosen(trigger) may say which dish to start with.
export function menuDialog(page, chosen = () => null) {
  const menu = page.querySelector('#menu-dialog')
  const dishes = [...menu.querySelectorAll('[data-dish]')]
  function show(dish) {
    for (const button of dishes) {
      const shown = button.dataset.dish === dish
      button.setAttribute('aria-pressed', shown)
      menu.querySelector('#' + button.getAttribute('aria-controls')).hidden = !shown
    }
  }
  for (const button of dishes) {
    button.style.setProperty('--dab', createPaintDab(true))
    button.addEventListener('click', () => show(button.dataset.dish))
  }
  return {
    'menu-dialog'(trigger) {
      show(chosen(trigger) ?? dishes[0].dataset.dish)
      return menu.querySelector('[aria-pressed="true"]')
    },
  }
}
