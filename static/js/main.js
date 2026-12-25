// Every guide page: set up what is on it, paint it in, and take over the menu.
import {fieldView} from './field-view.js'
import {home} from './home.js'
import {info} from './info.js'
import {appleMaps} from './maps.js'
import {pigment} from './motion.js'
import {navigation} from './navigation.js'
import {program} from './program.js'
import {rsvp} from './rsvp.js'
import {trial} from './trial.js'

const pages = {home, info, program, rsvp}
function mount(content) {
  appleMaps(content)
  const page = content.querySelector('[data-page]')
  pages[page?.dataset.page]?.(page)
}

const content = document.querySelector('#content')
try {
  trial()
  mount(content)
  navigation(mount)
  fieldView()
} finally {
  content.dataset.ready = ''
}
pigment(content)
