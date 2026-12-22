// Moving between the guide's pages without a reload: the header stays, the
// marker glides, and the page is painted off and the next one on. Links are
// ordinary links, so anything unexpected becomes an ordinary page load.
// A visited page is kept, with open rows and unsent answers as they were.
import {dialogOpen} from './dialog.js'
import {duration, pigment} from './motion.js'

export function navigation(mount) {
  const content = document.querySelector('#content')
  const nav = document.querySelector('.site-nav')
  const ink = nav.querySelector('.nav-ink')
  const kept = new Map()
  let shown = {path: location.pathname, title: document.title, view: nav.querySelector('[aria-current]')?.dataset.view}
  let turning = false, waiting = null

  function placeInk() {
    const link = nav.querySelector('[aria-current]')
    if (!link) return void delete ink.dataset.visible
    ink.style.setProperty('--nav-left', link.offsetLeft - 3 + 'px')
    ink.style.setProperty('--nav-width', link.offsetWidth + 6 + 'px')
    ink.dataset.visible = ''
  }
  placeInk()
  requestAnimationFrame(() => { ink.dataset.moving = '' })   // the first placing is not a move
  new ResizeObserver(placeInk).observe(nav)
  document.fonts.ready.then(placeInk)

  const menuOf = root => [...root.querySelectorAll('.site-nav a')].map(link => link.getAttribute('href')).join()

  // A page with a script of its own (Cloudflare's check) only works when it is
  // loaded for real, also on the way back to it.
  const ownScript = root => root.querySelector('script[src]')

  async function load(path) {
    if (kept.has(path)) return kept.get(path)
    const response = await fetch(path, {headers: {Accept: 'text/html'}})
    const next = new DOMParser().parseFromString(await response.text(), 'text/html')
    const nodes = next.querySelector('#content')
    // An error, another layout, a redirect or a changed menu: a real load.
    if (!response.ok || response.redirected || !nodes || menuOf(next) !== menuOf(document) || ownScript(nodes)) return null
    return {path, title: next.title, view: next.querySelector('.site-nav [aria-current]')?.dataset.view, nodes: [...nodes.childNodes], fresh: true, scroll: 0}
  }

  async function go(path, {push = true, focus = false} = {}) {
    if (turning) {
      waiting = [path, {push, focus}]
      return
    }
    if (path === shown.path) return
    turning = true
    const [page] = await Promise.all([
      load(path).catch(() => null),
      pigment(content, {reverse: true, time: duration('--dur-page') * .65}).then(() => { content.style.visibility = 'hidden' }),
    ])
    if (!page) {
      push ? location.assign(path) : location.reload()
      return
    }
    // The back button works with a dialog open: do not keep the page like that.
    document.querySelector('.wedding-dialog[open]')?.close()
    if (!ownScript(content)) kept.set(shown.path, {...shown, nodes: [...content.childNodes], scroll: scrollY})
    content.replaceChildren(...page.nodes)
    shown = {path, title: page.title, view: page.view}
    if (push) history.pushState(null, '', path)
    document.title = page.title
    for (const link of nav.querySelectorAll('a')) link.dataset.view === page.view ? link.setAttribute('aria-current', 'page') : link.removeAttribute('aria-current')
    placeInk()
    scrollTo({top: push ? 0 : page.scroll, behavior: 'instant'})
    if (page.fresh) mount(content)
    if (focus) content.focus({preventScroll: true})
    content.style.visibility = ''
    await pigment(content)
    turning = false
    if (waiting) {
      const [path, options] = waiting
      waiting = null
      go(path, options)
    }
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-view]')
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    // A link inside the page disappears with it, so the new page takes focus.
    if (!dialogOpen()) go(new URL(link.href).pathname, {focus: content.contains(link)})
  })
  addEventListener('popstate', () => go(location.pathname, {push: false}))
}
