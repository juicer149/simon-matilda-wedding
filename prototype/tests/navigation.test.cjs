// Between the card and the sheet: the dissolve, the door variant, the
// browser's back and forward buttons, the back link and the logo.
const {test, before, after} = require('node:test')
const assert = require('node:assert/strict')
const {setUp, ready, shown, formShown, cardShown, shot} = require('./helpers.cjs')

let env
before(async () => env = await setUp())
after(() => env.tearDown())

for (const query of ['', '?intro=dorr']) for (const viewport of [{width: 390, height: 844}, {width: 1440, height: 900}]) {
  test(`${query || 'dissolve'} at ${viewport.width}: in, back and in again`, async () => {
    const page = await env.page({viewport})
    await page.open(query)
    if (query) await page.waitForFunction(() => document.documentElement.hasAttribute('data-ready'), null, {timeout: 20000})
    else await ready(page)
    assert.equal(await page.locator('.door').count(), query ? 2 : 0)
    await page.click('.portal'); await formShown(page)
    await shot(page, `form${query.replace(/\W/g, '-')}-${viewport.width}`, {fullPage: true})
    await page.click('#back'); await cardShown(page)
    await page.click('.portal'); await formShown(page)
    assert.deepEqual(page.errors, [])
    await page.close()
  })
}

// The door path's steps, sampled every frame: the doors start at the tap,
// the leaves turn, the room behind them falls into shade and the light comes
// out while the facade is still there. The form is not seen in the room
// until one walks in, and the leaves pass out of sight instead of fading.
test('?intro=dorr on a landscape phone: the doors swing open at the tap, the room and the light appear, then the form', async () => {
  const page = await env.page({viewport: {width: 844, height: 390}})
  await page.open('?intro=dorr')
  await page.waitForFunction(() => document.documentElement.hasAttribute('data-ready'), null, {timeout: 20000})
  await page.evaluate(() => {
    window.seen = {turned: false, light: 0, room: 0, leaf: 0, formInRoom: 0, leafOpacity: 1}
    const style = (selector, pseudo) => getComputedStyle(document.querySelector(selector), pseudo)
    // Runs after the card's own click handler, in the same task.
    document.addEventListener('click', () => seen.atTap = document.querySelector('main').classList.contains('entering'), {once: true})
    const look = () => {
      if (!document.querySelector('#invite').hidden) requestAnimationFrame(look)
      if (!document.querySelector('main').classList.contains('entering')) return
      seen.leafOpacity = Math.min(seen.leafOpacity, +style('.door.left').opacity)
      if (!document.querySelector('.sheet').hidden && +style('.inside', '::before').opacity < .9) seen.formInRoom = Math.max(seen.formInRoom, +style('.sheet').opacity)
      if (+style('.painting').opacity < .9) return
      seen.turned ||= style('.door.left').transform !== 'none'
      seen.light = Math.max(seen.light, +style('.light').opacity)
      seen.room = Math.max(seen.room, +style('.inside', '::before').opacity)
      seen.leaf = Math.max(seen.leaf, +style('.door.left', '::after').opacity)
    }
    look()
  })
  await page.click('.portal'); await formShown(page)
  await shot(page, 'form-intro-dorr-844')
  const seen = await page.evaluate(() => window.seen)
  assert.ok(seen.atTap, 'the doors started at the tap')
  assert.ok(seen.turned, 'the leaves turned before the facade faded')
  assert.ok(seen.room > .5, `the room fell into shade (${seen.room})`)
  assert.ok(seen.leaf > .5, `the leaves darkened as they turned (${seen.leaf})`)
  assert.ok(seen.light > .3, `the light came out before the facade faded (${seen.light})`)
  assert.ok(seen.formInRoom < .05, `the form waited until one walked in (${seen.formInRoom})`)
  assert.equal(seen.leafOpacity, 1, 'the leaves passed out of sight without fading')
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.lang')).opacity), '1')
  assert.deepEqual(page.errors, [])
  await page.close()
})

test('?intro=dorr lays the form out once at rest and leaves the page as it was', async () => {
  const page = await env.page()
  await page.open('?intro=dorr'); await ready(page)
  // The warm-up runs when the browser is idle; give it that, then look.
  await page.evaluate(() => new Promise(resolve => requestIdleCallback(() => setTimeout(resolve, 300), {timeout: 2000})))
  const state = await page.evaluate(() => ({
    sheetHidden: document.querySelector('.sheet').hidden,
    formHidden: document.querySelector('#rsvp').hidden,
    view: document.querySelector('.sheet').dataset.view,
    cardShown: !document.querySelector('#invite').hidden,
  }))
  assert.deepEqual(state, {sheetHidden: true, formHidden: true, view: undefined, cardShown: true})
  // And the doors still work afterwards.
  await page.click('.portal'); await formShown(page)
  assert.deepEqual(page.errors, [])
  await page.close()
})

test('?intro=dorr: only OSA goes through the doors, the link for a new Mitt OSA link fades', async () => {
  const page = await env.page()
  await page.open('?intro=dorr'); await ready(page)
  await page.evaluate(() => {
    window.__doors = false
    new MutationObserver(() => { if (document.querySelector('main').classList.contains('entering')) window.__doors = true })
      .observe(document.querySelector('main'), {attributes: true, attributeFilter: ['class']})
  })
  await page.click('.lost-link')
  await shown(page, '#lost')
  assert.equal(await page.evaluate(() => window.__doors), false, 'the doors stayed shut')
  // Back to the card, and OSA still opens the doors.
  await page.click('#back'); await cardShown(page)
  await page.click('.portal'); await formShown(page)
  assert.equal(await page.evaluate(() => window.__doors), true, 'OSA opened the doors')
  assert.deepEqual(page.errors, [])
  await page.close()
})

test('?intro=dorr with reduced motion opens the form at once', async () => {
  const page = await env.page({reducedMotion: 'reduce'})
  await page.open('?intro=dorr')
  await page.waitForFunction(() => document.documentElement.hasAttribute('data-ready'), null, {timeout: 20000})
  await page.evaluate(() => new MutationObserver(() => document.querySelector('main').classList.contains('entering') && (window.walked = true))
    .observe(document.querySelector('main'), {attributes: true}))
  await page.click('.portal'); await formShown(page)
  assert.equal(await page.evaluate(() => window.walked), undefined)
  assert.deepEqual(page.errors, [])
  await page.close()
})

test('the browser buttons, the back link and the logo lead between card and form', async () => {
  const page = await env.page()
  await page.open(); await ready(page)
  await page.click('.portal'); await formShown(page)
  await page.goBack(); await cardShown(page)
  await page.goForward(); await formShown(page)
  await page.click('#back'); await cardShown(page)
  await page.click('.portal'); await formShown(page)
  await page.click('.brand'); await cardShown(page)
  assert.deepEqual(page.errors, [])
})

test('opened straight at the form, the back link stays on the site', async () => {
  const page = await env.page()
  await page.open('?osa'); await formShown(page)
  await page.click('#back'); await cardShown(page)
  assert.equal(new URL(page.url()).origin, new URL(env.base).origin)
  assert.deepEqual(page.errors, [])
})
