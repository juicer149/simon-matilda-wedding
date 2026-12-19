// The painted scroll bar (scrollbar.js): hidden when the page does not
// scroll, a thumb that follows the scroll, dragging, and no room taken from
// the layout.
const {test, before, after} = require('node:test')
const assert = require('node:assert/strict')
const {setUp, formShown, settle, ready} = require('./helpers.cjs')

let env
before(async () => env = await setUp())
after(() => env.tearDown())

// A yes and enough guests for the page to scroll on a short screen.
async function longForm(options) {
  const page = await env.page({viewport: {width: 1280, height: 600}, ...options})
  await page.open('?osa'); await formShown(page)
  await page.click('.choices label:first-child'); await settle(page)
  for (let i = 0; i < 3; i++) { await page.click('#add'); await settle(page) }
  return page
}
const bar = page => page.evaluate(() => {
  const root = document.scrollingElement
  const bar = document.querySelector('.scrollbar')
  const thumb = bar.querySelector('.thumb')
  return {
    scrollable: bar.hasAttribute('data-scrollable'),
    pageScrolls: root.scrollHeight > root.clientHeight,
    top: root.scrollTop,
    thumbTop: thumb.getBoundingClientRect().top,
    thumbHeight: thumb.getBoundingClientRect().height,
    barHeight: bar.getBoundingClientRect().height,
    native: getComputedStyle(root).scrollbarWidth,
    layoutWidth: root.clientWidth,
    windowWidth: innerWidth,
  }
})

test('the card does not scroll, so there is no scroll bar', async () => {
  const page = await env.page()
  await page.open(); await ready(page)
  assert.equal((await bar(page)).scrollable, false)
  assert.deepEqual(page.errors, [])
})

test('a long form gets a thumb that follows the scroll and takes no width', async () => {
  const page = await longForm()
  await page.waitForFunction(() => document.querySelector('.scrollbar').hasAttribute('data-scrollable'))
  const before = await bar(page)
  assert.equal(before.pageScrolls, true)
  assert.equal(before.native, 'none')
  assert.equal(before.layoutWidth, before.windowWidth, 'the browser scroll bar takes no width')
  assert.ok(before.thumbHeight < before.barHeight)
  await page.evaluate(() => scrollTo(0, document.scrollingElement.scrollHeight))
  await page.waitForFunction(top => document.querySelector('.thumb').getBoundingClientRect().top > top, before.thumbTop)
  const end = await bar(page)
  assert.ok(Math.abs(end.thumbTop + end.thumbHeight - (await page.evaluate(() => document.querySelector('.scrollbar').getBoundingClientRect().bottom))) < 24, 'the thumb ends near the bottom of its rail')
  assert.deepEqual(page.errors, [])
})

test('dragging the thumb scrolls the page, and the thumb grows when the page shrinks', async () => {
  const page = await longForm()
  await page.waitForFunction(() => document.querySelector('.scrollbar').hasAttribute('data-scrollable'))
  const box = await page.locator('.scrollbar .thumb').boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 120, {steps: 6})
  await page.mouse.up()
  assert.ok((await bar(page)).top > 100, 'the page followed the drag')
  // Back up and close the party: the page is shorter, so the thumb is longer.
  const long = (await bar(page)).thumbHeight
  await page.evaluate(() => scrollTo(0, 0))
  await page.click('.choices label:nth-child(2)'); await settle(page)
  await page.waitForFunction(height => document.querySelector('.thumb').getBoundingClientRect().height > height, long)
  assert.deepEqual(page.errors, [])
})
