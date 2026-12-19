// The card: painted in on arrival, never scrolls, and entered on purpose only.
const {test, before, after} = require('node:test')
const assert = require('node:assert/strict')
const {setUp, ready, formShown, shot} = require('./helpers.cjs')

let env
before(async () => env = await setUp())
after(() => env.tearDown())

test('the names never show as large text before the card is painted', async () => {
  const page = await env.page()
  await page.goto(env.base, {waitUntil: 'commit'})
  await page.waitForSelector('h1')
  // The heading is for screen readers only, from the very first paint.
  const box = await page.locator('h1').boundingBox()
  assert.ok(box.width <= 1 && box.height <= 1, `heading is ${box.width}×${box.height}`)
  await ready(page)
  await shot(page, 'card-390')
  assert.deepEqual(page.errors, [])
})

for (const viewport of [{width: 390, height: 844}, {width: 375, height: 667}, {width: 1440, height: 900}, {width: 1280, height: 640}]) {
  test(`the card fits ${viewport.width}×${viewport.height} without scrolling`, async () => {
    const page = await env.page({viewport})
    await page.open(); await ready(page)
    await page.mouse.move(viewport.width / 2, viewport.height / 2)
    await page.mouse.wheel(0, 600); await page.waitForTimeout(200)
    const scroll = await page.evaluate(() => ({y: scrollY, height: document.documentElement.scrollHeight}))
    assert.equal(scroll.y, 0)
    assert.equal(scroll.height, viewport.height)
    await page.close()
  })
}

test('scroll and swipe do nothing; tap, Enter, space and arrow down enter', async () => {
  const onCard = page => page.evaluate(() => !document.querySelector('#invite').hidden && !document.querySelector('main').className)
  let page = await env.page({viewport: {width: 1440, height: 900}})
  await page.open(); await ready(page)
  await page.mouse.move(700, 400); await page.mouse.wheel(0, 400); await page.waitForTimeout(1500)
  assert.ok(await onCard(page), 'a scroll started the transition')
  await page.close()

  page = await env.page({hasTouch: true, isMobile: true})
  await page.open(); await ready(page)
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x: 200, y}]})
  await touch('touchStart', 600); for (const y of [560, 500, 440]) await touch('touchMove', y); await touch('touchEnd')
  await page.waitForTimeout(1500)
  assert.ok(await onCard(page), 'a swipe started the transition')
  await page.close()

  for (const key of ['Enter', ' ', 'ArrowDown', 'tap']) {
    page = await env.page()
    await page.open(); await ready(page)
    if (key === 'tap') await page.click('.portal')
    else await page.keyboard.press(key)
    await formShown(page)
    assert.deepEqual(page.errors, [], key)
    await page.close()
  }
})

test('painting I with ?port=i, in both formats', async () => {
  for (const [width, art] of [[390, 'Fjelldalen-29B-I.webp'], [1440, 'Fjelldalen-29B-I-wide.webp']]) {
    const page = await env.page({viewport: {width, height: 900}})
    await page.open('?port=i'); await ready(page)
    const shown = await page.evaluate(() => getComputedStyle(document.querySelector('.painting'), '::before').backgroundImage)
    assert.match(shown, new RegExp(art.replace('.', '\\.')))
    assert.deepEqual(page.errors, [])
    await page.close()
  }
})

test('with reduced motion the form opens at once', async () => {
  const page = await env.page({reducedMotion: 'reduce'})
  await page.open(); await page.waitForFunction(() => document.documentElement.hasAttribute('data-ready'))
  await page.click('.portal')
  await formShown(page)
  assert.deepEqual(page.errors, [])
})
