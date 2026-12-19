// The other views on the sheet: thanks, Mitt OSA with a remembered answer,
// an updated answer and the page for a new link.
const {test, before, after} = require('node:test')
const assert = require('node:assert/strict')
const {setUp, ready, formShown, shown, cardShown, settle, shot} = require('./helpers.cjs')

let env
before(async () => env = await setUp())
after(() => env.tearDown())

test('a new link: same answer for every address, then back to the card', async () => {
  const page = await env.page()
  await page.open(); await ready(page)
  await page.click('.lost-link'); await shown(page, '#lost')
  assert.equal(await page.isVisible('.brand'), true)
  await page.fill('[name=lost-email]', 'anna@')
  await page.click('#lost-form .primary')
  assert.equal(await page.isVisible('#lost-sent'), false, 'an invalid address was accepted')
  await page.fill('[name=lost-email]', 'anna@gmail.com'); await page.click('#lost-form .primary')
  await page.waitForSelector('#lost-sent:not([hidden])'); await shown(page, '#lost')
  assert.match(await page.textContent('#lost-sent'), /anna@gmail\.com/)
  assert.equal(await page.isHidden('#lost-form'), true)
  await shot(page, 'lost-sent')
  await page.click('#back'); await cardShown(page)
  assert.deepEqual(page.errors, [])
})

test('an answer is remembered: OSA opens Mitt OSA, which can be forgotten', async () => {
  const page = await env.page()
  await page.open(); await ready(page)
  await page.click('.portal'); await formShown(page)
  await page.fill('[name=contact]', 'Albin Larsson'); await page.fill('[name=email]', 'albin@example.com')
  await page.click('.choices label:first-child'); await settle(page)
  await page.click('.bus')
  await page.click('#add'); await settle(page)
  await page.fill('.guest:nth-child(2) [name=guest]', 'Bo Berg')
  await page.click('#submit'); await shown(page, 'article')
  assert.match(await page.textContent('article h2'), /Tack för ditt svar/)
  await shot(page, 'thanks')

  await page.reload(); await ready(page)
  await page.click('.portal'); await formShown(page)
  assert.match(await page.textContent('#rsvp h2'), /Mitt OSA/)
  assert.equal(await page.inputValue('[name=contact]'), 'Albin Larsson')
  assert.equal(await page.locator('.guest').count(), 2)
  assert.equal(await page.isChecked('.guest:first-child [name=bus]'), true)
  assert.match(await page.textContent('.not-you'), /Albin Larsson/)
  await shot(page, 'mine')

  await page.click('#submit'); await shown(page, 'article')
  assert.match(await page.textContent('article h2'), /Svaret är uppdaterat/)

  await page.click('#edit'); await formShown(page)
  await page.click('#forget')
  assert.equal(await page.inputValue('[name=contact]'), '')
  assert.equal(await page.evaluate(() => localStorage.getItem('osa-svar')), null)
  assert.match(await page.textContent('#rsvp h2'), /OSA/)
  assert.deepEqual(page.errors, [])
})
