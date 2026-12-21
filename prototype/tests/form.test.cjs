// The form: what a yes reveals, guests, limits from config.js, the email
// check, the language switch and sending.
const {test, before, after} = require('node:test')
const assert = require('node:assert/strict')
const {setUp, formShown, shown, settle, shot} = require('./helpers.cjs')
const config = require('fs').readFileSync(require('path').join(__dirname, '..', 'config.js'), 'utf8')
const limit = name => Number(config.match(new RegExp(`${name}"?: (\\d+)`))[1])

let env
before(async () => env = await setUp())
after(() => env.tearDown())

async function form(options) {
  const page = await env.page(options)
  await page.open('?osa'); await formShown(page)
  return page
}

test('a yes reveals bus, diet and guests; a no hides them again', async () => {
  const page = await form()
  assert.equal(await page.isHidden('#party'), true)
  await page.click('.choices label:first-child'); await settle(page)
  assert.equal(await page.isVisible('#party'), true)
  assert.equal(await page.isVisible('.guest:first-child .bus'), true)
  // The contact person is guest 1 and does not give a name again.
  assert.equal(await page.locator('.guest:first-child [name=guest]').count(), 0)
  await page.click('.choices label:nth-child(2)'); await settle(page)
  assert.equal(await page.isHidden('#party'), true)
  assert.deepEqual(page.errors, [])
})

test('guests are added and removed, up to the limit', async () => {
  const page = await form()
  const most = limit('max_extra_guests')
  await page.click('.choices label:first-child'); await settle(page)
  for (let i = 0; i < most; i++) { await page.click('#add'); await settle(page) }
  assert.equal(await page.locator('.guest').count(), most + 1)
  assert.equal(await page.isDisabled('#add'), true)
  assert.equal(await page.isVisible('.limit'), true)
  // Extra guests may not know yet.
  await page.click('.guest:nth-child(2) .choices label:nth-child(2)')
  assert.equal(await page.isChecked('.guest:nth-child(2) [value=Kanske]'), true)
  await shot(page, 'form-guests', {fullPage: true})
  await page.click('.guest:nth-child(3) .remove'); await settle(page)
  assert.equal(await page.locator('.guest').count(), most)
  assert.equal(await page.isDisabled('#add'), false)
  assert.equal(await page.isHidden('.limit'), true)
  assert.deepEqual(page.errors, [])
})

test('lengths and names follow config.js', async () => {
  const page = await form()
  const lengths = await page.evaluate(() => ['contact', 'email', 'message'].map(name => document.querySelector(`[name=${name}]`).maxLength))
  assert.deepEqual(lengths, [limit('name_max_length'), limit('email_max_length'), limit('message_max_length')])
  await page.fill('[name=contact]', '123')
  assert.notEqual(await page.evaluate(() => document.querySelector('[name=contact]').validationMessage), '')
  await page.fill('[name=contact]', 'Anna Andersson')
  assert.equal(await page.evaluate(() => document.querySelector('[name=contact]').checkValidity()), true)
})

test('the email field suggests domains and catches typos', async () => {
  const page = await form()
  await page.fill('[name=email]', 'anna@hot')
  const options = await page.evaluate(() => [...document.querySelectorAll('#mail-domains option')].map(option => option.value))
  assert.ok(options.some(value => value.startsWith('anna@hotmail.')), options.join(', '))
  await page.fill('[name=email]', 'anna@gmial.com'); await page.press('[name=email]', 'Tab')
  assert.match(await page.textContent('.hint'), /anna@gmail\.com/)
  await page.click('.hint button')
  assert.equal(await page.inputValue('[name=email]'), 'anna@gmail.com')
  await page.fill('[name=email]', 'anna@'); await page.press('[name=email]', 'Tab')
  assert.notEqual(await page.evaluate(() => document.querySelector('[name=email]').validationMessage), '')
  assert.deepEqual(page.errors, [])
})

test('the language switch translates the form and the receipt', async () => {
  const page = await form()
  assert.equal(await page.getAttribute('html', 'lang'), 'sv')
  await page.click('[data-lang=en]')
  assert.equal(await page.getAttribute('html', 'lang'), 'en')
  assert.match(await page.textContent('#submit'), /send/i)
  await page.fill('[name=contact]', 'Anna Andersson'); await page.fill('[name=email]', 'anna@example.com')
  await page.click('.choices label:nth-child(2)')
  await page.click('#submit'); await shown(page, 'article')
  assert.match(await page.textContent('#mail'), /anna@example\.com.*change your reply/)
  await page.click('[data-lang=sv]')
  assert.match(await page.textContent('#mail'), /anna@example\.com.*ändra ditt svar/)
  assert.deepEqual(page.errors, [])
})

test('the filled-in text uses the page type, in every field', async () => {
  const page = await form()
  const fonts = await page.evaluate(() => [...document.querySelectorAll('input:not([type=radio],[type=checkbox]), textarea')].map(field => getComputedStyle(field).fontFamily))
  assert.ok(fonts.length > 0)
  for (const font of fonts) assert.match(font, /Cormorant Garamond/)
})

test('each guest has an independent required meal and menu preview', async () => {
  const page = await form()
  await page.click('.choices label:first-child'); await settle(page)
  const first = page.locator('.guest').first()
  assert.equal(await first.locator('.meal-picker input:invalid').count(), 3)
  await first.locator('.meal-caption button').click()
  assert.equal(await page.locator('dialog [aria-pressed=true]').getAttribute('data-dish'), 'meat')
  await page.click('dialog [data-dish=fish]')
  await page.keyboard.press('Escape')
  assert.equal(await first.locator('.meal-picker :checked').count(), 0)
  await first.locator('[data-dish=veg]').click()
  await first.locator('[data-dish=fish]').click()
  await page.click('#add'); await settle(page)
  await page.locator('.guest').last().locator('[data-dish=meat]').click()
  assert.equal(await first.locator('.meal-picker :checked').count(), 1)
  await first.locator('.meal-caption button').click()
  assert.equal(await page.locator('dialog [aria-pressed=true]').getAttribute('data-dish'), 'fish')
  await page.click('.menu-close')
  assert.deepEqual(page.errors, [])
})
