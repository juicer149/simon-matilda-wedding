const {test, before, after} = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const {setUp} = require('./helpers.cjs')

let env
before(async () => env = await setUp())
after(() => env.tearDown())
const guide = pathToFileURL(path.resolve(__dirname, '../../context/guide/index.html')).href

for (const width of [375, 1280]) {
  test(`guide: RSVP and program at ${width}px`, async () => {
    const page = await env.page({viewport: {width, height: 900}})
    try {
      await page.goto(guide)
      assert.equal(await page.locator('#sm-entry-preview').isVisible(), false)
      assert.equal(await page.locator('[data-send]').isVisible(), false)
      await page.goto(guide + '?preview=1')
      await page.getByRole('button', {name: 'Ja, gärna', exact: true}).click()
      const first = page.locator('.guest-card').first()
      await first.getByRole('textbox', {name: 'Namn', exact: true}).fill('Test Person')
      await first.locator('label[data-dish="fish"]').click()
      const trigger = first.getByRole('button', {name: 'Visa meny'})
      await trigger.scrollIntoViewIfNeeded()
      const scroll = await page.evaluate(() => scrollY)
      await trigger.click()
      const dialog = page.locator('.wedding-dialog')
      await page.waitForFunction(() => {
        const sheet = document.querySelector('.wedding-dialog')
        return sheet.dataset.visible === 'true' && Number(getComputedStyle(sheet).opacity) > .98
          && getComputedStyle(sheet.querySelector('.dialog-content')).maskImage !== 'none'
      })
      const box = await dialog.boundingBox()
      assert(Math.abs(box.y + box.height / 2 - 450) < 3)
      assert.equal(await page.evaluate(() => scrollY), scroll)
      await dialog.getByRole('button', {name: 'Stäng'}).click()
      await dialog.waitFor({state: 'hidden'})
      assert.equal(await page.evaluate(() => scrollY), scroll)
      await page.locator('nav button[data-go="day"]').click()
      await page.locator('#program-preview-time').selectOption('1110')
      const dinner = page.locator('.event[data-event="dine"]')
      await dinner.locator('.course-row').last().waitFor()
      await page.waitForFunction(() => {
        const stem = document.querySelector('.course-stem')
        return stem?.getTotalLength() > 0 && Number(stem.style.strokeDashoffset) === 0
      })
      const direction = await dinner.locator('.course-stem').first().evaluate(stem => [
        stem.getPointAtLength(0).y, stem.getPointAtLength(stem.getTotalLength()).y
      ])
      assert(direction[0] > direction[1])
      assert.equal(await dinner.locator('.course-leaf').count(), 4)
      assert.equal(await page.locator('.agenda .event.is-past').count(), 3)
      assert.equal(await dinner.locator('.course-row.is-past').count(), 2)
      await page.locator('nav button[data-go="osa"]').click()
      await first.getByRole('textbox', {name: 'Namn', exact: true}).waitFor()
      assert.equal(await first.getByRole('textbox', {name: 'Namn', exact: true}).inputValue(), 'Test Person')
      assert.equal(await first.locator('input[value="fish"]').isChecked(), true)
      assert.deepEqual(page.errors, [])
    } finally { await page.close() }
  })
}
