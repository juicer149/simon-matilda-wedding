// The card: painted onto blank paper on arrival. OSA lifts the paint off
// again, and the form is then painted onto the same paper by its own page.
import {duration, reduced} from './motion.js'

const root = document.documentElement
const painting = document.querySelector('.painting')
const portal = document.querySelector('.portal')
const state = value => { root.dataset.card = value }
const giveUpAfter = time => new Promise(resolve => setTimeout(resolve, time, null))
const artwork = pseudo => getComputedStyle(painting, pseudo).backgroundImage.match(/url\("?(.*?)"?\)/)[1]

let loading, prepared
function prepare() {
  loading ??= import('./dissolve.js').then(({Dissolve}) => {
    const canvas = document.createElement('canvas')
    painting.append(canvas)
    return new Dissolve(canvas)
  })
  prepared = loading.then(async dissolve => {
    await dissolve.prepare([artwork('::before'), artwork('::after')])
    return dissolve
  }).catch(error => {
    console.warn('The dissolve is not available; the card fades instead.', error)
    return null
  })
}

async function paintIn() {
  if (!reduced.matches) {
    prepare()
    const dissolve = await Promise.race([prepared, giveUpAfter(4000)])
    if (dissolve) {
      dissolve.draw(0, true)
      state('painting')
      await dissolve.play({duration: duration('--dur-repaint'), paint: true})
    } else {
      state('fading')
      await painting.animate([{opacity: 0}, {opacity: 1}], 1200).finished
    }
  }
  state('ready')
  fetchAhead()
  if (wanted) enter(wanted)
}

// The form's modules, fetched while the card is looked at, so that the form
// does not have to wait for them on blank paper. They only define things: its
// own main.js puts them to use.
const fetchAhead = () => Promise.allSettled([
  import('./rsvp.js'), import('./navigation.js'), import('./field-view.js'), import('./maps.js'),
  import('./home.js'), import('./info.js'), import('./program.js'),
])

// A tap while the card is still being painted is kept until it is done.
let leaving = false, wanted = null
async function enter(url) {
  if (leaving) return
  if (root.dataset.card !== 'ready') {
    wanted = url
    return
  }
  leaving = true
  if (!reduced.matches) {
    const dissolve = await prepared
    if (dissolve) {
      dissolve.fit()
      dissolve.draw(0)
      state('dissolving')
      await dissolve.play({duration: duration('--dur-dissolve')})
    } else {
      state('fading')
      await painting.animate([{opacity: 1}, {opacity: 0}], 1200).finished
    }
    state('gone')
  }
  location.assign(url)
}

// The whole card is a tap target. Scrolling and swiping do nothing, so the
// long transition never starts by mistake.
document.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.target.closest('.preview-bar')) return
  event.preventDefault()
  enter((event.target.closest('a') ?? portal).href)
})
addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.('a, button, select')) return
  if (!['ArrowDown', 'PageDown', 'Enter', ' '].includes(event.key)) return
  event.preventDefault()
  enter(portal.href)
})
let resizing
addEventListener('resize', () => {
  clearTimeout(resizing)
  resizing = setTimeout(() => { if (!reduced.matches && !leaving) prepare() }, 200)
})
// Back from the form, the browser may bring back this page as it was left:
// blank paper. Paint it again.
addEventListener('pageshow', event => {
  if (!event.persisted) return
  leaving = false
  wanted = null
  delete root.dataset.card
  paintIn()
})
paintIn()
