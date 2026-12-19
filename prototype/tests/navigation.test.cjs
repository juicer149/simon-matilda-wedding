// Between the card and the sheet: the dissolve, the door variant, the
// browser's back and forward buttons, the back link and the logo.
const {test, before, after} = require('node:test')
const assert = require('node:assert/strict')
const {setUp, ready, formShown, cardShown, shot} = require('./helpers.cjs')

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
