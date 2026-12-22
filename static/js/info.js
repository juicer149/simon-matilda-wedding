import {dialogs} from './dialog.js'
import {disclosureGroup} from './disclosure.js'
import {reservePanelSpace} from './reserve-space.js'

export function info(page) {
  const open = disclosureGroup(page.querySelectorAll('.question'))
  reservePanelSpace(page)
  dialogs(page)
  open(0)
}
