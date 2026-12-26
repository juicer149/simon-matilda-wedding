// The guide in a real browser, against its own Django server. PYTHON chooses
// the interpreter and CHROME_PATH the browser.
const {describe, test, before, after} = require('node:test')
const assert = require('node:assert/strict')
const {spawn, execFileSync} = require('node:child_process')
const fs = require('node:fs')
const net = require('node:net')
const os = require('node:os')
const path = require('node:path')
const {chromium} = require('playwright-core')

const ROOT = path.resolve(__dirname, '../..')
let server, browser, base
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'wedding-'))
const python = process.env.PYTHON ?? 'python3'
// A database of its own, and SQLite whatever the shell says.
const env = {
  ...process.env, PGHOST: '', SQLITE_PATH: path.join(folder, 'db.sqlite3'), DJANGO_DEBUG: '1', DJANGO_SECRET_KEY: 'browser-tests',
  GUEST_CODE: '123456', TOASTMASTER_CONTACTS: '', RSVP_MAX_EXTRA_GUESTS: '2', RSVP_DEADLINE_DATE: '',
  DJANGO_SETTINGS_MODULE: 'website.tests.browser_settings',
}

before(async () => {
  const port = await new Promise(resolve => {
    const probe = net.createServer().listen(0, '127.0.0.1', () => {
      const {port} = probe.address()
      probe.close(() => resolve(port))
    })
  })
  base = `http://127.0.0.1:${port}`
  execFileSync(python, ['manage.py', 'migrate', '-v', '0'], {cwd: ROOT, env})
  server = spawn(python, ['manage.py', 'runserver', '--noreload', `127.0.0.1:${port}`], {
    cwd: ROOT, stdio: 'ignore', env,
  })
  for (let i = 0; ; i++) {
    if (server.exitCode !== null || i > 100) throw new Error('The Django server did not start')
    if (await fetch(base).then(response => response.ok, () => false)) break
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  browser = await chromium.launch({
    ...process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'},
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
})
after(async () => {
  await browser?.close()
  server?.kill()
  fs.rmSync(folder, {recursive: true, force: true})
})

// Tries are counted per network, so every visit comes from one of its own,
// except those about the guest code: they build on each other's wrong codes.
let visits = 0
const sameNetwork = {extraHTTPHeaders: {'X-Real-IP': '203.0.113.250'}}

// A visit of its own that must end without script errors or missing files.
function visit(name, options, steps) {
  test(name, {timeout: 40000}, async () => {
    const context = await browser.newContext({viewport: {width: 375, height: 800}, locale: 'sv-SE', extraHTTPHeaders: {'X-Real-IP': `203.0.113.${++visits}`}, ...options})
    const page = await context.newPage()
    page.setDefaultTimeout(9000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('response', response => response.status() >= 400 && !response.headers()['x-expected'] && ![409, 422].includes(response.status()) && !/favicon/.test(response.url()) && errors.push(`${response.status()} ${response.url()}`))
    try {
      await steps(page)
      assert.deepEqual(errors, [])
    } finally { await context.close() }
  })
}
const invited = async page => {
  await page.request.get(base + '/osa/123456/')     // the QR code's address
  await page.goto(base + '/osa/')
}
const painted = page => page.waitForFunction(() => !document.querySelector('#content').style.opacity && document.querySelector('#content').style.visibility !== 'hidden')
const go = async (page, view) => {
  await page.locator(`.masthead [data-view="${view}"]`).click()
  await page.locator(`[data-page="${view}"]`).waitFor()
  await painted(page)
}
// A saved reply starts folded.
const unfold = card => card.locator('.guest-toggle').click()
// A new address is looked at once more before it is sent.
const send = async page => {
  await page.getByRole('button', {name: 'Skicka svar'}).last().click()
  await page.locator('#check-email-dialog').getByRole('button', {name: 'Skicka', exact: true}).click()
}
// Each visit has an address of its own: they share a database.
async function reply(page, email, {companion} = {}) {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  await page.getByRole('textbox', {name: 'Namn'}).fill('Astrid Exempel')
  await page.getByRole('textbox', {name: 'Mejl'}).fill(email)
  await page.getByRole('radio', {name: 'Kött'}).check()
  if (companion) {
    await page.getByRole('button', {name: 'Lägg till gäst'}).click()
    const second = page.locator('.guest-card').nth(1)
    await second.getByRole('textbox', {name: 'Namn'}).fill('Nils Provsson')
    await second.getByRole('radio', {name: 'Fisk'}).check()
  }
  // Without JavaScript the form is sent as it is.
  if (await page.evaluate(() => document.documentElement.classList.contains('inked'))) await send(page)
  else await page.getByRole('button', {name: 'Skicka svar'}).last().click()
  await page.getByText('Tack för ditt svar!').waitFor()
}
const still = {reducedMotion: 'reduce'}

// Every visit has its own session, so they can run side by side.
describe('the guide', {concurrency: 3}, () => {

visit('the card is painted in, dissolves into the form, and comes back', {}, async page => {
  await page.goto(base + '/osa/123456/')
  await page.waitForFunction(() => document.documentElement.dataset.card === 'ready')
  await page.mouse.wheel(0, 500)
  assert.equal(new URL(page.url()).pathname, '/inbjudan/')
  await page.locator('.scene').click()
  await page.waitForURL('**/osa/')
  await page.getByText('Kan du komma på festen?').waitFor()
  await page.goBack()
  await page.waitForFunction(() => document.documentElement.dataset.card === 'ready')
})

visit('a tap while the card is still being painted is kept, and the form is fetched meanwhile', {}, async page => {
  await page.goto(base + '/osa/123456/')
  await page.waitForFunction(() => document.documentElement.dataset.card === 'painting')
  const fetched = page.waitForRequest(/js\/rsvp\.js/)
  await page.locator('.scene').click()
  await fetched
  assert.equal(new URL(page.url()).pathname, '/inbjudan/')
  await page.waitForURL('**/osa/')
})

visit('the header stays and pages keep their state between visits', {}, async page => {
  await invited(page)
  await page.evaluate(() => { document.querySelector('.masthead').dataset.same = '1' })
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  await page.getByRole('textbox', {name: 'Namn'}).fill('Test Person')
  await go(page, 'info')
  assert.equal(await page.title(), 'Bra att veta · Simon & Matilda')
  assert.equal(await page.locator('.question.open').count(), 1)
  await page.getByRole('button', {name: 'Är barn välkomna?'}).click()
  await page.waitForFunction(() => document.querySelectorAll('.question.open').length === 1 && document.querySelector('#question-ar-barn-valkomna').offsetHeight > 60)
  await go(page, 'program')
  await go(page, 'info')
  assert.equal(await page.getByRole('button', {name: 'Är barn välkomna?'}).getAttribute('aria-expanded'), 'true')
  await page.goBack()
  await page.locator('[data-page="program"]').waitFor()
  assert.equal(new URL(page.url()).pathname, '/program/')
  await painted(page)
  await go(page, 'rsvp')
  assert.equal(await page.getByRole('textbox', {name: 'Namn'}).inputValue(), 'Test Person')
  assert.equal(await page.locator('.masthead').getAttribute('data-same'), '1')
  assert.equal(await page.locator('.site-nav [aria-current]').textContent(), 'OSA')
})

visit('a dialog opens in the middle, never scrolls the page and gives focus back', {}, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  const guest = page.locator('.guest-card').first()
  await guest.getByRole('radio', {name: 'Fisk'}).check()
  const trigger = guest.getByRole('button', {name: 'Visa meny'})
  await painted(page)
  await page.waitForFunction(() => !document.querySelector('.party').style.opacity)
  await trigger.scrollIntoViewIfNeeded()
  const scroll = await page.evaluate(() => scrollY)
  await trigger.click()
  const dialog = page.getByRole('dialog', {name: 'Meny'})
  await page.waitForFunction(() => {
    const dialog = document.querySelector('#menu-dialog')
    return getComputedStyle(dialog).opacity === '1' && !dialog.querySelector('.dialog-content').style.opacity
  })
  const box = await dialog.boundingBox()
  assert(Math.abs(box.y + box.height / 2 - 400) < 3)
  assert.equal(await dialog.locator('[aria-pressed="true"]').textContent(), 'Fisk')
  await dialog.getByRole('button', {name: 'Kött'}).click()
  await page.keyboard.press('Escape')
  await dialog.waitFor({state: 'hidden'})
  assert.equal(await page.evaluate(() => scrollY), scroll)
  assert.equal(await guest.getByRole('radio', {name: 'Fisk'}).isChecked(), true)
  assert.equal(await trigger.evaluate(node => node === document.activeElement), true)
})

visit('a party of three replies, one drops out and comes back', still, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  const guests = page.locator('.guest-card')
  assert.match(await guests.nth(0).getByRole('textbox', {name: 'Namn'}).getAttribute('placeholder'), /^För- och efternamn$/)
  await guests.nth(0).getByRole('textbox', {name: 'Namn'}).fill('Astrid Exempel')
  await page.getByRole('textbox', {name: 'Mejl'}).fill('trio@example.se')
  await guests.nth(0).getByRole('radio', {name: 'Fisk'}).check()
  await page.getByRole('button', {name: 'Lägg till gäst'}).click()
  await page.getByRole('button', {name: 'Lägg till spädbarn'}).click()
  await guests.nth(2).getByRole('textbox', {name: 'Namn'}).fill('Maja Testberg')
  assert.equal(await page.locator('[name="add"]:visible').count(), 0)

  // Guest two still lacks a name: its card opens and says so.
  await page.getByRole('button', {name: 'Skicka svar'}).click()
  await guests.nth(1).getByText('Ange gästens namn.').waitFor()
  await guests.nth(1).getByRole('textbox', {name: 'Namn'}).fill('Nils Provsson')
  await guests.nth(1).getByRole('radio', {name: 'Vegetariskt'}).check()
  await guests.nth(1).getByRole('radio', {name: 'Jag vill åka med partybussen'}).check()
  await send(page)
  await page.waitForURL('**/osa/tack/')
  await page.getByRole('main').getByRole('link', {name: 'Mitt OSA'}).click()

  await guests.nth(2).waitFor()
  assert.match(await guests.nth(1).locator('.guest-toggle').innerText(), /Nils Provsson/)
  await guests.nth(1).locator('.guest-toggle').click()
  assert.equal(await guests.nth(1).getByRole('radio', {name: 'Vegetariskt'}).isChecked(), true)
  await guests.nth(1).getByRole('button', {name: 'Kan inte komma längre'}).click()
  await page.getByText('Nils Provsson kommer inte').waitFor()
  assert.equal(await page.getByRole('button', {name: 'Lägg till gäst'}).isVisible(), true)
  await page.getByRole('button', {name: 'Spara'}).click()
  await page.waitForURL('**/osa/tack/')

  // The line is still there next time, and his choices come back with him.
  await page.goto(base + '/osa/mitt/')
  assert.equal(await guests.nth(1).locator('.guest-toggle').isVisible(), false)
  assert.equal(await guests.nth(0).getByRole('button', {name: 'Kan inte komma längre'}).isVisible(), false)
  await page.getByRole('button', {name: 'Ändra till kommer'}).click()
  assert.equal(await guests.nth(1).getByRole('radio', {name: 'Vegetariskt'}).isChecked(), true)
  assert.equal(await page.locator('[name="add"]:visible').count(), 0)
  await page.getByRole('button', {name: 'Spara'}).click()
  await page.waitForURL('**/osa/tack/')
  await page.goto(base + '/osa/mitt/')
  assert.equal(await page.locator('[data-status="coming"]').count(), 3)
  assert.equal(await guests.nth(2).getAttribute('data-kind'), 'infant')
  assert.equal(await guests.nth(2).locator('.bus').count(), 0)
})

visit('the contact person leaves and the companion takes over', {}, async page => {
  await reply(page, 'par@example.se', {companion: true})
  await page.goto(base + '/osa/mitt/')
  await painted(page)
  const guests = page.locator('.guest-card')
  await page.evaluate(() => { document.querySelector('.masthead').dataset.same = '1' })
  await page.getByRole('textbox', {name: 'Mejl'}).fill('par@example.se')
  await unfold(guests.nth(0))
  await guests.nth(0).getByRole('button', {name: 'Kan inte komma längre'}).click()
  await page.getByText('Astrid Exempel kommer inte').waitFor()
  assert.equal(await page.locator('.masthead').getAttribute('data-same'), '1')
  // The form is drawn again, a saved reply with its guests folded.
  await unfold(guests.nth(0))
  assert.equal(await guests.nth(0).getByRole('textbox', {name: 'Namn'}).inputValue(), 'Nils Provsson')
  assert.equal(await page.getByRole('textbox', {name: 'Mejl'}).inputValue(), 'par@example.se')
  assert.equal(await guests.nth(0).getByRole('radio', {name: 'Fisk'}).isChecked(), true)
  await page.getByRole('button', {name: 'Spara'}).click()
  await page.waitForURL('**/osa/tack/')
  await page.goto(base + '/osa/mitt/')
  await unfold(guests.nth(0))
  assert.equal(await guests.nth(0).getByRole('textbox', {name: 'Namn'}).inputValue(), 'Nils Provsson')
  assert.equal(await page.getByText('Astrid Exempel kommer inte').isVisible(), true)
})

visit('a guest who comes back opens in view, also below an open card', {viewport: {width: 390, height: 844}}, async page => {
  await reply(page, 'tillbaka@example.se', {companion: true})
  await page.goto(base + '/osa/mitt/')
  await painted(page)
  const second = page.locator('.guest-card').nth(1)
  await second.locator('.guest-toggle').click()
  await second.getByRole('button', {name: 'Kan inte komma längre'}).click()
  await page.getByText('Nils Provsson kommer inte').waitFor()
  await page.locator('.guest-toggle').first().click()
  await page.waitForTimeout(1200)
  await page.getByRole('button', {name: 'Ändra till kommer'}).click()
  await page.waitForTimeout(1200)
  const {top, bottom} = await second.locator('.guest-toggle').evaluate(node => node.getBoundingClientRect())
  assert(top >= 0 && bottom < 844)
  assert.equal(await page.evaluate(() => document.activeElement.className), 'guest-toggle')
})

visit('dropping out and coming back works without JavaScript', {javaScriptEnabled: false}, async page => {
  await reply(page, 'utan-skript@example.se', {companion: true})
  await page.goto(base + '/osa/mitt/')
  const save = page.getByRole('button', {name: 'Spara'})
  await page.getByRole('button', {name: 'Kan inte komma längre'}).last().click()
  await page.getByText('Nils Provsson kommer inte').waitFor()
  await save.click()
  await page.getByText('Tack för ditt svar!').waitFor()
  await page.goto(base + '/osa/mitt/')
  await page.getByRole('button', {name: 'Ändra till kommer'}).click()
  await page.getByRole('button', {name: 'Kan inte komma längre'}).first().click()
  await page.getByText('Astrid Exempel kommer inte').waitFor()
  assert.equal(await page.getByRole('textbox', {name: 'Namn'}).first().inputValue(), 'Nils Provsson')
  await save.click()
  await page.getByText('Tack för ditt svar!').waitFor()
})

for (const [how, fail] of [
  ['the network is gone', route => route.abort()],
  ['the server is broken', route => route.fulfill({status: 500, headers: {'x-expected': '1'}, body: 'Server Error'})],
]) {
  visit(`an answer that cannot be sent because ${how} stays on the form and can be sent again`, {}, async page => {
    await invited(page)
    await page.getByRole('radio', {name: 'Tyvärr inte'}).check()
    await page.getByRole('textbox', {name: 'Namn'}).fill('Astrid Exempel')
    await page.getByRole('textbox', {name: 'Mejl'}).fill(`${how.split(' ')[1]}@example.se`)
    await page.route('**/osa/', route => route.request().method() === 'POST' ? fail(route) : route.continue())
    await send(page)
    await page.getByText('Svaret skickades inte').waitFor()
    assert.equal(await page.getByRole('textbox', {name: 'Namn'}).inputValue(), 'Astrid Exempel')
    assert.equal(new URL(page.url()).pathname, '/osa/')
    const again = page.getByRole('button', {name: 'Försök igen'})
    assert((await again.boundingBox()).height >= 44)
    await page.unroute('**/osa/')
    await again.click()
    await page.getByText('Tack för ditt svar!').waitFor()
  })
}

visit('a form from an older tab is not saved over a newer reply', {}, async page => {
  await reply(page, 'flikar@example.se')
  await page.goto(base + '/osa/mitt/')
  const other = await page.context().newPage()
  await other.goto(base + '/osa/mitt/')
  await unfold(other.locator('.guest-card'))
  await other.getByRole('radio', {name: 'Vegetariskt'}).check()
  await other.getByRole('button', {name: 'Spara'}).click()
  await other.waitForURL('**/osa/tack/')
  await unfold(page.locator('.guest-card'))
  await page.getByRole('radio', {name: 'Kött'}).check()
  await page.getByRole('button', {name: 'Spara'}).click()
  await page.getByText('Svaret har ändrats').waitFor()
  await unfold(page.locator('.guest-card'))
  assert.equal(await page.getByRole('radio', {name: 'Vegetariskt'}).isChecked(), true)
})

visit('a mistake opens the guest it concerns', still, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  await page.getByRole('textbox', {name: 'Namn'}).fill('Astrid')
  await page.getByRole('textbox', {name: 'Mejl'}).fill('astrid')
  await page.getByRole('radio', {name: 'Kött'}).check()
  await page.getByRole('button', {name: 'Skicka svar'}).click()
  await page.getByText('Skriv en hel mejladress').waitFor()
  assert.equal(await page.getByRole('textbox', {name: 'Mejl'}).inputValue(), 'astrid')
})

visit('Enter never sends, and a new guest with a name is asked about', still, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  await page.getByRole('textbox', {name: 'Namn'}).fill('Astrid')
  // The address stands first: Enter goes on from it to the name, and never sends.
  await page.getByRole('textbox', {name: 'Mejl'}).press('Enter')
  assert.equal(await page.evaluate(() => document.activeElement.name), 'name')
  await page.getByRole('textbox', {name: 'Namn'}).press('Enter')
  assert.equal(await page.locator('.summary-missing:visible').count(), 0)
  await page.getByRole('button', {name: 'Lägg till gäst'}).click()
  const second = page.locator('.guest-card').nth(1)
  await second.getByRole('textbox', {name: 'Namn'}).fill('Nils')
  const dialog = page.getByRole('dialog', {name: 'Är du säker?'})
  // Opened by a click, the box itself has the focus: no ring on an answer.
  await second.getByRole('button', {name: 'Ta bort gäst'}).click()
  assert.equal(await page.evaluate(() => document.activeElement.tagName), 'DIALOG')
  await page.keyboard.press('Escape')
  await dialog.waitFor({state: 'hidden'})
  await second.getByRole('button', {name: 'Ta bort gäst'}).press('Enter')
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Behåll')
  await page.keyboard.press('Enter')
  await dialog.waitFor({state: 'hidden'})
  assert.equal(await page.locator('.people .guest-card').count(), 2)
  await second.getByRole('button', {name: 'Ta bort gäst'}).click()
  await dialog.getByRole('button', {name: 'Ta bort'}).click()
  await page.waitForFunction(() => document.querySelectorAll('.people .guest-card').length === 1)
})

visit('"Annat" with nothing written is not sent', still, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  await page.getByRole('textbox', {name: 'Namn'}).fill('Astrid')
  await page.getByRole('textbox', {name: 'Mejl'}).fill('annat@example.se')
  await page.getByRole('radio', {name: 'Kött'}).check()
  await page.getByRole('button', {name: /^Allergier/}).click()
  await page.getByRole('checkbox', {name: /Annat/}).check()
  await page.getByRole('button', {name: /^Allergier/}).click()
  await page.getByRole('button', {name: 'Skicka svar'}).click()
  await page.getByText('Skriv vilken allergi, eller').waitFor()
  assert.equal(await page.evaluate(() => document.activeElement.className), 'guest-toggle')
  assert.equal(new URL(page.url()).pathname, '/osa/')
})

visit('a long name on a narrow phone stays inside the page', {...still, viewport: {width: 320, height: 640}}, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  await page.getByRole('textbox', {name: 'Namn'}).fill('Alexandra Lindqvist-Bergströmsson Wilhelmsdotter')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
})

visit('all that is missing is shown at once, in every card', still, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  await page.getByRole('button', {name: 'Lägg till gäst'}).click()
  await page.getByRole('button', {name: 'Skicka svar'}).click()
  const [first, second] = [page.locator('.guest-card').nth(0), page.locator('.guest-card').nth(1)]
  await first.getByText('Skriv ditt namn.').waitFor()
  assert.equal(await page.getByText('Skriv din mejladress.').isVisible(), true)
  assert.equal(await first.getByText('Välj kött, fisk eller vegetariskt.').isVisible(), true)
  assert.equal(await second.locator('.summary-missing').textContent(), 'Namn och matval saknas')
  assert.equal(await page.evaluate(() => document.activeElement.name), 'email')
  await page.getByRole('button', {name: 'Lägg till spädbarn'}).click()
  assert.equal(await page.locator('.guest-card').nth(2).locator('.summary-missing').textContent(), '')
})

visit('a no with nothing filled in shows both fields, without a reload', still, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Tyvärr inte'}).check()
  await page.evaluate(() => { window.same = true })
  await page.getByRole('button', {name: 'Skicka svar'}).click()
  await page.getByText('Skriv ditt namn.').waitFor()
  assert.equal(await page.getByText('Skriv din mejladress.').isVisible(), true)
  assert.equal(await page.evaluate(() => window.same), true)
})

visit('changing one’s mind quickly ends on the last answer', {}, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  await page.getByRole('radio', {name: 'Tyvärr inte'}).check()
  await page.waitForFunction(() => document.querySelector('.rsvp-form').dataset.answer === 'no')
  await page.getByRole('textbox', {name: 'Mejl'}).waitFor()
  assert.equal(await page.getByRole('radio', {name: 'Fisk'}).isVisible(), false)
})

// Whether anything is painted in a flower's canvas, and how much.
const paint = sprig => sprig.locator('canvas').evaluate(canvas => {
  const {data} = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
  return data.filter((_, i) => i % 4 === 3).reduce((sum, alpha) => sum + alpha, 0) / 255
})

visit('the dinner is open during the dinner, with a leaf at each of its times', {}, async page => {
  await page.goto(base + '/forhandsvisning/?minutes=1110&next=/program/')
  const dinner = page.locator('[data-event="dine"]')
  await dinner.getByText('Till bords').waitFor()
  await page.waitForTimeout(1300)
  const apart = await dinner.evaluate(event => {
    const rows = [...event.querySelectorAll('.course-row')]
    return [...event.querySelectorAll('.signal')].map((leaf, i) => {
      const [a, b] = [leaf, rows[i]].map(node => node.getBoundingClientRect())
      return Math.abs(a.top + a.height / 2 - b.top - b.height / 2)
    })
  })
  assert.equal(apart.length, 4)
  assert(apart.every(distance => distance < 14), apart.join())
  assert.equal(await page.locator('.event.is-past').count(), 3)
  assert.equal(await dinner.locator('.course-row.is-past').count(), 2)
  assert.equal(await dinner.locator('[aria-current="time"]').count(), 1)
})

visit('buds open and close with their rows, also after quick taps', {}, async page => {
  await page.goto(base + '/bra-att-veta/')
  const row = page.locator('.question').nth(1), toggle = row.getByRole('button').first(), sprig = row.locator('.sprig').first()
  await page.waitForTimeout(400)
  const bud = await paint(sprig)
  assert(bud > 50)
  await toggle.click()
  await page.waitForTimeout(1200)
  const open = await paint(sprig)
  assert(open > bud * 2)
  for (let i = 0; i < 3; i++) await toggle.click()
  await page.waitForTimeout(1300)
  // Chrome may draw the same bud a hair differently the second time.
  assert(Math.abs(await paint(sprig) - bud) < bud * .01)
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false')
})

// Each thing in the page: where it was, in the first frame after a press and at
// last, and its largest move in one frame.
const moves = (page, act, selectors) => page.evaluate(async ([act, selectors]) => {
  const at = () => selectors.map(selector => document.querySelector(selector)?.getBoundingClientRect()).map(box => box?.height ? [box.left, box.top] : null)
  let last = at()
  const first = last, most = selectors.map(() => 0)
  let next
  document.querySelector(act).click()
  for (const end = performance.now() + 1400; performance.now() < end;) {
    // As it is shown: when all that moves in this frame has moved.
    await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve)))
    const now = at()
    now.forEach((place, i) => { if (place && last[i]) most[i] = Math.max(most[i], Math.hypot(place[0] - last[i][0], place[1] - last[i][1])) })
    last = now
    next ??= now
  }
  return selectors.map((_, i) => ({first: first[i], next: next[i], last: last[i], most: most[i]}))
}, [act, selectors])

visit('the address is the reply\'s own at yes, and the message is always open', still, async page => {
  await invited(page)
  const no = page.getByRole('radio', {name: 'Tyvärr inte'}), yes = page.getByRole('radio', {name: 'Ja, gärna'})
  const address = page.getByRole('textbox', {name: 'Mejl'}), name = page.getByRole('textbox', {name: 'Namn'}).first()
  const top = async field => (await field.boundingBox()).y
  const messageOpen = async () => {
    assert(await page.getByRole('textbox', {name: 'Meddelande'}).isVisible())
    assert(await page.locator('.message-toggle').isDisabled())
  }
  await yes.check()
  await page.locator('.reply-address').waitFor()
  assert(await top(address) < await top(page.locator('.guest-toggle').first()))
  assert.equal(await page.getByText('Kontaktperson').isVisible(), false)
  await messageOpen()

  // It is not said of a guest that it is missing.
  await page.getByRole('button', {name: 'Skicka svar'}).click()
  await page.getByText('Skriv din mejladress.').waitFor()
  assert.equal(await page.locator('.guest-card .summary-missing').first().textContent(), 'Namn och matval saknas')
  assert.equal(new URL(page.url()).pathname, '/osa/')
  await address.fill('astrid@example.se')
  assert.equal(await page.getByText('Skriv din mejladress.').isVisible(), false)
  await address.press('Enter')
  assert.equal(await name.evaluate(node => node === document.activeElement), true)

  // At a no it stays before the name, with what was written.
  await no.check()
  await page.locator('.reply-address').waitFor({state: 'detached'})
  assert(await top(address) < await top(name))
  assert.equal(await address.inputValue(), 'astrid@example.se')
  await messageOpen()
})

visit('the address is checked before sending, and a slip is asked about', still, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Tyvärr inte'}).check()
  await page.getByRole('textbox', {name: 'Namn'}).fill('Astrid Exempel')
  const address = page.getByRole('textbox', {name: 'Mejl'}), dialog = page.locator('#check-email-dialog')
  await address.fill('astrid@gmaul.com')
  const sent = []
  page.on('request', request => request.method() === 'POST' && sent.push(new URLSearchParams(request.postData()).get('email')))
  await page.getByRole('button', {name: 'Skicka svar'}).click()
  await dialog.waitFor()
  await dialog.getByRole('button', {name: 'Ändra'}).click()
  await dialog.waitFor({state: 'hidden'})
  assert.equal(await address.evaluate(node => node === document.activeElement), true)
  await page.getByRole('button', {name: 'Skicka svar'}).click()
  await dialog.getByRole('button', {name: 'astrid@gmail.com'}).click()
  assert.equal(await address.inputValue(), 'astrid@gmail.com')
  assert.deepEqual(sent, [])
  await dialog.getByRole('button', {name: 'Skicka', exact: true}).click()
  await dialog.waitFor({state: 'detached'})
  assert.deepEqual(sent, ['astrid@gmail.com'])
})

visit('the menu marks the guest\'s own dish whichever is looked at', still, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  await page.getByRole('radio', {name: 'Fisk'}).check()
  await page.getByRole('button', {name: 'Visa meny', exact: true}).click()
  const dishes = page.locator('#menu-dialog button[data-dish]')
  await dishes.first().click()
  assert.equal(await page.locator('#menu-dialog [aria-pressed="true"]').getAttribute('data-dish'), await dishes.first().getAttribute('data-dish'))
  assert.deepEqual(await page.locator('#menu-dialog [data-chosen]').evaluateAll(nodes => nodes.map(node => node.dataset.dish)), ['fish'])
})

visit('a first allergy neither moves nor makes the row jump', {viewport: {width: 820, height: 1180}}, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  await page.getByRole('radio', {name: 'Kött'}).check()
  await page.getByRole('button', {name: 'Allergier'}).click()
  await page.waitForTimeout(1300)
  const row = '.guest-card .guest-toggle'
  for (let i = 0; i < 2; i++) {
    const [allergy, meal, flower] = await moves(page, '.diet-options input', ['.diet-options label', `${row} .summary-meal:not([hidden])`, `${row} .sprig`])
    assert(allergy.most < 3 && Math.abs(allergy.last[1] - allergy.first[1]) < 2)
    const way = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
    // With a dish already under the name they may well stay; if they move, they glide.
    for (const {first, next, last} of [meal, flower]) assert(way(first, last) < 2 || way(first, next) < way(first, last) / 2)
  }
})

visit('a guest who is taken away leaves room that closes in one movement', {viewport: {width: 820, height: 1180}}, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  await page.waitForTimeout(1000)
  await page.getByRole('button', {name: 'Lägg till gäst'}).click()
  await page.waitForTimeout(1600)
  await page.locator('.guest-card').nth(1).locator('.remove-guest').evaluate(node => { node.id = 'away' })
  const [below] = await moves(page, '#away', ['.message-group'])
  assert.equal(await page.locator('.guest-card').count(), 1)
  assert(Math.abs(below.last[1] - below.first[1]) > 100)
  assert(below.most < Math.abs(below.last[1] - below.first[1]) * .9)
})

visit('from yes to no, a folded guest is not unfolded first', {}, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  await page.locator('[data-answer="yes"] .guest-card.is-open').waitFor()
  await page.waitForTimeout(700)
  await page.locator('.guest-toggle').first().click()
  await page.waitForFunction(() => document.querySelector('.guest-panel').hidden)
  const [word, highest] = await page.evaluate(async () => {
    const form = document.querySelector('.rsvp-form'), panel = document.querySelector('.guest-panel'), no = document.querySelectorAll('.answers .answer')[1]
    let highest = 0, word = true
    no.querySelector('input').click()
    for (const end = performance.now() + 1600; performance.now() < end;) {
      await new Promise(resolve => requestAnimationFrame(resolve))
      if (form.dataset.answer === 'yes') highest = Math.max(highest, panel.offsetHeight)
      if (no.style.opacity) word = false     // the ring is drawn round words that stay
    }
    return [word, highest]
  })
  assert.equal(highest, 0)
  assert(word)
  assert.equal(await page.locator('.rsvp-form').getAttribute('data-answer'), 'no')
  assert(await page.getByRole('textbox', {name: 'Mejl'}).isVisible())
})

for (const width of [320, 390, 820]) visit(`the row and its signs keep their places at ${width}`, {...still, viewport: {width, height: 800}}, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  const box = selector => page.locator(selector).filter({visible: true}).first().boundingBox()
  const middle = async selector => { const {x, width} = await box(selector); return x + width / 2 }
  const line = await middle('.guest-toggle .sprig')
  for (const [name, selector] of [['Visa meny', '[data-dialog="menu-dialog"]'], ['Visa information om partybussen', '[data-dialog="bus-dialog"]']]) {
    const sign = await page.getByRole('button', {name, exact: true}).filter({visible: true}).boundingBox()
    assert(sign.width >= 44 && sign.height >= 44)
    assert(Math.abs(await middle(`.guest-card ${selector}`) - line) < 1)
  }
  assert(Math.abs(await middle('.add-guest .plus') - line) < 1)

  // Beside the flower for a short name, under a long one, never on top of it.
  await page.getByRole('button', {name: 'Skicka svar'}).last().click()
  const name = page.getByRole('textbox', {name: 'Namn'}).first(), toggle = page.locator('.guest-toggle').first()
  await page.locator('.guest-card .summary-missing').first().waitFor({state: 'attached'})
  for (const [text, beside] of [['', true], ['Alexandra Gustafsson-Lindqvist den yngre', false]]) {
    if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.click()
    await name.fill(text)
    await toggle.click()
    const who = await box('.guest-toggle .ink-who'), words = await box('.guest-toggle .summary-missing'), flower = await box('.guest-toggle .sprig')
    assert.equal(words.y < who.y + who.height, beside)
    assert(words.x + words.width <= flower.x && (!beside || who.x + who.width <= words.x))
  }
})

visit('paint that is turned back goes on from where it was', {}, async page => {
  await page.goto(base + '/bra-att-veta/')
  await painted(page)
  const [before, after] = await page.evaluate(async () => {
    const {pigment} = await import('/static/js/motion.js')
    const element = document.querySelector('.masthead')
    pigment(element, {time: 1000})
    await new Promise(resolve => setTimeout(resolve, 400))
    const before = element.style.opacity
    pigment(element, {reverse: true, time: 1000})
    return [before, element.style.opacity]
  })
  assert(before)
  assert.equal(after, before)
})

for (const motion of ['no-preference', 'reduce']) visit(`the tapped row stays while the one above folds, motion ${motion}`, {viewport: {width: 390, height: 600}, reducedMotion: motion}, async page => {
  await page.goto(base + '/bra-att-veta/')
  await page.waitForTimeout(700)
  const row = page.locator('.question .disclosure-toggle').nth(1)
  const top = () => row.evaluate(node => node.getBoundingClientRect().top)
  await row.evaluate(node => scrollTo(0, node.getBoundingClientRect().top + scrollY - 120))
  const above = await page.locator('.question .disclosure-panel').first().evaluate(node => node.offsetHeight)
  assert(above > 40 && await page.evaluate(() => scrollY) >= above)
  const before = await top()
  await row.click()
  await page.waitForTimeout(300)
  assert(Math.abs(await top() - before) < 2)
  await page.waitForTimeout(900)
  assert(Math.abs(await top() - before) < 2)
})

visit('a guest who scrolls with the keyboard is not held by a row that opens', {viewport: {width: 390, height: 600}}, async page => {
  await page.goto(base + '/bra-att-veta/')
  await page.waitForTimeout(900)
  await page.locator('.question .disclosure-toggle').nth(1).evaluate(node => scrollTo(0, node.getBoundingClientRect().top + scrollY - 120))
  await page.locator('.question .disclosure-toggle').nth(1).click()
  await page.waitForTimeout(150)
  const before = await page.evaluate(() => scrollY)
  await page.keyboard.press('PageDown')
  await page.waitForTimeout(1300)
  assert(await page.evaluate(() => scrollY) > before + 200)
})

visit('at the top of the page the tapped row glides evenly, and no further than it must', {viewport: {width: 390, height: 844}}, async page => {
  await page.goto(base + '/bra-att-veta/')
  await page.waitForTimeout(900)
  await page.evaluate(() => scrollTo(0, 60))
  const {places, folds} = await page.evaluate(async () => {
    const row = document.querySelectorAll('.question .disclosure-toggle')[1], places = []
    const folds = document.querySelector('.question .disclosure-panel').offsetHeight
    const start = performance.now()
    row.click()
    while (performance.now() - start < 1200) {
      places.push([(performance.now() - start) / 960, row.getBoundingClientRect().top])
      await new Promise(resolve => requestAnimationFrame(resolve))
    }
    return {places, folds}
  })
  const first = places[0][1], last = places.at(-1)[1]
  assert(Math.abs(first - last - (folds - 60)) < 2)
  assert(places.every(([, top], i) => !i || top <= places[i - 1][1] + 1))
  // It has set off well before it has run out of page above it.
  const [, early] = places.find(([t]) => t > .4)
  assert(first - early > (first - last) * .15)
})

visit('opening a row does not make the page taller', {}, async page => {
  for (const [path, rows] of [['/program/', '.event'], ['/bra-att-veta/', '.question']]) {
    await page.goto(base + path)
    await page.waitForTimeout(500)
    const height = () => page.evaluate(() => document.documentElement.scrollHeight)
    const before = await height()
    for (const i of [1, 3]) {
      await page.locator(rows).nth(i).getByRole('button').first().click()
      await page.waitForTimeout(300)
      assert.equal(await height(), before)
      await page.waitForTimeout(900)
      assert.equal(await height(), before)
    }
  }
})

visit('turning the phone and back leaves the page as tall as it was', still, async page => {
  await page.goto(base + '/program/')
  const height = () => page.evaluate(() => document.documentElement.scrollHeight)
  const before = await height()
  for (const width of [700, 375, 700, 375]) {
    await page.setViewportSize({width, height: 800})
    await page.waitForTimeout(250)
    // A busy computer may need longer to lay the page out again.
    if (width === 375) for (let i = 0; i < 30 && await height() !== before; i++) await page.waitForTimeout(100)
    if (width === 375) assert.equal(await height(), before)
  }
})

visit('the programme keeps its menu link in words after a visit to the form', still, async page => {
  await invited(page)
  await go(page, 'program')
  await page.locator('[data-event="dine"] .disclosure-toggle').click()
  const link = page.getByRole('button', {name: 'Visa meny'})
  await link.waitFor()
  assert(parseFloat(await link.evaluate(node => getComputedStyle(node).fontSize)) > 10)
})

visit('the menu in the programme leaves the answer alone', still, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  await page.getByRole('radio', {name: 'Kött'}).check()
  await go(page, 'program')
  await page.locator('[data-event="dine"] .disclosure-toggle').click()
  await page.getByRole('button', {name: 'Visa meny'}).click()
  const menu = page.locator('#menu-dialog')
  await menu.locator('[data-dish="fish"]').click()
  assert.equal(await menu.locator('[data-dish="fish"]').getAttribute('aria-pressed'), 'true')
  await menu.getByRole('button', {name: 'Stäng'}).click()
  await menu.waitFor({state: 'hidden'})
  await go(page, 'rsvp')
  assert.equal(await page.getByRole('radio', {name: 'Kött'}).isChecked(), true)
})

// A phone whose keyboard lies over the page, as on an iPhone: only the visual
// viewport gets smaller. Headless Chrome has no keyboard of its own.
const touchPhone = {...still, viewport: {width: 390, height: 760}, hasTouch: true, isMobile: true}
async function keyboard(page) {
  await page.addInitScript(() => {
    let height = null, offset = 0
    const real = Object.getOwnPropertyDescriptor(VisualViewport.prototype, 'height').get
    Object.defineProperties(visualViewport, {height: {get: () => height ?? real.call(visualViewport)}, offsetTop: {get: () => offset}})
    window.setKeyboard = open => {
      height = open ? 430 : null
      if (!open) offset = 0
      visualViewport.dispatchEvent(new Event('resize'))
    }
    // An iPhone also moves the view by itself, when it likes.
    window.pan = async distance => {
      for (let i = 1; i <= 10; i++) {
        offset = distance * i / 10
        visualViewport.dispatchEvent(new Event('scroll'))
        await new Promise(requestAnimationFrame)
      }
    }
  })
}
// In view, clear of the keyboard, and staying there.
const wellPlaced = (page, field) => page.waitForFunction(node => {
  const {top, bottom} = node.closest('.field').getBoundingClientRect(), {offsetTop} = visualViewport
  const good = top - offsetTop >= 12 && bottom - offsetTop <= 430 - 60 && document.activeElement === node
  node.goodSince = good ? node.goodSince ?? performance.now() : undefined
  return performance.now() - node.goodSince > 400
}, field)

visit('a field moves to a calm place above the keyboard, also the last one', touchPhone, async page => {
  await keyboard(page)
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  const email = await page.getByRole('textbox', {name: 'Mejl'}).elementHandle()
  await email.focus()
  await page.evaluate(() => setKeyboard(true))
  await wellPlaced(page, email)
  // The next field, with the keyboard still open.
  const message = await page.locator('.message-panel textarea').elementHandle()
  await message.focus()
  await wellPlaced(page, message)
  // The room made for it goes away with the keyboard.
  await page.evaluate(() => setKeyboard(false))
  assert.equal(await page.evaluate(() => document.body.style.paddingBottom), '')

  // A page shorter than the screen.
  await page.goto(base + '/osa/ny-lank/')
  const address = await page.getByRole('textbox').elementHandle()
  await address.focus()
  await page.evaluate(() => setKeyboard(true))
  await wellPlaced(page, address)
})

// The name of the first guest, after its card was closed and opened. wait is
// how long the card had to open, pan when the phone moved the view by itself.
for (const motion of ['no-preference', 'reduce']) for (const wait of [0, 200, 1100]) visit(`a name chosen ${wait} ms after its card opened again stays in view, motion ${motion}`, {...touchPhone, reducedMotion: motion}, async page => {
  await keyboard(page)
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  const toggle = page.locator('.guest-toggle').first()
  const name = await page.locator('[name="name"]').elementHandle()
  await name.waitForElementState('visible')
  await page.waitForTimeout(700)
  for (const pan of [null, 0, 150, 400]) {
    await toggle.evaluate(node => node.click())
    await page.waitForTimeout(700)
    await toggle.evaluate(node => node.click())
    await page.waitForTimeout(wait)
    await name.evaluate(async (node, pan) => {
      node.focus()
      setKeyboard(true)
      if (pan === null) return
      await new Promise(resolve => setTimeout(resolve, pan))
      await window.pan(220)
    }, pan)
    await wellPlaced(page, name)
    await name.evaluate(node => { node.blur(); setKeyboard(false) })
  }
})

visit('a page the guest scrolls is left where they put it', touchPhone, async page => {
  await keyboard(page)
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  const email = page.getByRole('textbox', {name: 'Mejl'})
  await email.focus()
  await page.evaluate(() => {
    document.dispatchEvent(new Event('touchmove'))
    scrollTo(0, 0)
    setKeyboard(true)
  })
  await page.waitForTimeout(600)
  assert.equal(await page.evaluate(() => scrollY), 0)
})

visit('special food is folded, ticked, and comes back as it was sent', still, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  const guest = page.locator('.guest-card').first()
  const row = guest.getByRole('button', {name: /^Allergier/})
  const word = name => guest.getByRole('checkbox', {name})
  const other = guest.getByRole('textbox', {name: 'Vilken allergi?'}), said = guest.locator('.summary-diet')
  assert.equal(await word('Laktos').count(), 0)
  await row.click()
  await word('Laktos').check()
  await word('Nötter').check()
  await word('Skaldjur').check()
  await word('Skaldjur').uncheck()
  assert.equal(await other.count(), 0)
  await word('Annat').check()
  await other.fill('jordgubbar')
  assert.match(await guest.getAttribute('class'), /is-open/)
  // Folded it says what was chosen, and is still sent.
  await row.click()
  assert.equal(await said.textContent(), 'Allergier: Laktos, Nötter, jordgubbar')
  assert.equal(await guest.locator('.guest-summary .ink-chosen').count(), 3)
  await guest.getByRole('textbox', {name: 'Namn'}).fill('Astrid Exempel')
  await page.getByRole('textbox', {name: 'Mejl'}).fill('specialkost@example.se')
  await guest.getByRole('radio', {name: 'Fisk'}).check()
  // Every guest has choices of their own, and a text taken back is not sent.
  await page.getByRole('button', {name: 'Lägg till spädbarn'}).click()
  const child = page.locator('.guest-card').nth(1)
  await child.getByRole('textbox', {name: 'Namn'}).fill('Maja Testberg')
  await child.getByRole('button', {name: /^Allergier/}).click()
  await child.getByRole('checkbox', {name: 'Skaldjur'}).check()
  await child.getByRole('checkbox', {name: 'Annat'}).check()
  await child.getByRole('textbox', {name: 'Vilken allergi?'}).fill('ångrat')
  await child.getByRole('checkbox', {name: 'Annat'}).uncheck()
  await send(page)
  await page.waitForURL('**/osa/tack/')
  await page.goto(base + '/osa/mitt/')
  assert.equal(await said.textContent(), 'Allergier: Laktos, Nötter, jordgubbar')
  await unfold(guest)
  await row.click()
  assert.deepEqual([await word('Laktos').isChecked(), await word('Skaldjur').isChecked(), await other.inputValue()], [true, false, 'jordgubbar'])
  await page.locator('.guest-toggle').nth(1).click()
  assert.equal(await child.locator('.summary-diet').textContent(), 'Allergier: Skaldjur')
})

visit('the pen rings what a saved guest chose, also one who was folded', still, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  const cards = page.locator('.guest-card')
  await cards.first().getByRole('textbox', {name: 'Namn'}).fill('Astrid Exempel')
  await page.getByRole('textbox', {name: 'Mejl'}).fill('ringar@example.se')
  await cards.first().getByRole('radio', {name: 'Kött'}).check()
  await page.getByRole('button', {name: 'Lägg till gäst'}).click()
  const guest = cards.nth(1)
  await guest.getByRole('textbox', {name: 'Namn'}).fill('Nils Provsson')
  await guest.getByRole('radio', {name: 'Fisk'}).check()
  await guest.locator('.party-bus').check()
  await guest.locator('.diet .optional-toggle').click()
  await guest.getByRole('checkbox', {name: 'Nötter'}).check()
  await send(page)
  await page.waitForURL('**/osa/tack/**')
  await page.goto(base + '/osa/mitt/')
  await page.waitForFunction(() => document.querySelectorAll('.guest-card')[1]?.querySelectorAll('.quill-ink').length === 3)
  await guest.locator('.guest-toggle').click()
  await guest.locator('.diet .optional-toggle').click()
  // Where the ink lies on the page, against the middle of what it is round.
  const rings = await guest.evaluate(card => [['.meal-ring', '.meal-painting'], ['.diet-ring', '.ink-allergy'], ['.bus-ring', 'span']].map(([ring, picture]) => {
    const canvas = card.querySelector(ring), {width, height} = canvas
    const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data
    let [left, top, right, bottom] = [width, height, 0, 0]
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (pixels[(y * width + x) * 4 + 3] > 40) {
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y)
    }
    const sheet = canvas.getBoundingClientRect(), box = canvas.parentElement.querySelector(picture).getBoundingClientRect(), scale = sheet.width / width
    return {
      ring, wide: (right - left) * scale, high: (bottom - top) * scale,
      x: sheet.left + (left + right) / 2 * scale - box.left - box.width / 2, y: sheet.top + (top + bottom) / 2 * scale - box.top - box.height / 2,
    }
  }))
  for (const {ring, wide, high, x, y} of rings) {
    assert.ok(wide > 50 && high > 45, `${ring} is ${wide} × ${high}`)
    assert.ok(Math.abs(x) < 20 && Math.abs(y) < 20, `${ring} is ${x}, ${y} from its picture`)
  }
})

visit('the bud is green when all is there, and red only after trying to send', still, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  const guests = page.locator('.guest-card'), toggle = i => guests.nth(i).locator('.guest-toggle')
  const state = i => toggle(i).getAttribute('data-state')
  const colour = i => toggle(i).locator('canvas').evaluate(node => getComputedStyle(node).filter)
  assert.equal(await state(0), '')
  const open = await colour(0)
  await guests.nth(0).getByRole('textbox', {name: 'Namn'}).fill('Astrid Exempel')
  await guests.nth(0).getByRole('radio', {name: 'Fisk'}).check()
  assert.equal(await state(0), 'done')     // the address is the reply's, not a guest's
  await page.getByRole('textbox', {name: 'Mejl'}).fill('knopp@example.se')
  // The open flower turns green at once, before the guest is folded.
  assert.notEqual(await colour(0), open)

  await page.getByRole('button', {name: 'Lägg till gäst'}).click()
  await page.getByRole('button', {name: 'Lägg till spädbarn'}).click()
  await guests.nth(2).getByRole('textbox', {name: 'Namn'}).fill('Maja Testberg')
  assert.deepEqual([await state(0), await state(1), await state(2)], ['done', '', 'done'])
  const green = await colour(0), neutral = await colour(1)
  assert.notEqual(green, neutral)

  await page.getByRole('button', {name: 'Skicka svar'}).click()
  await guests.nth(1).getByText('Ange gästens namn.').waitFor()
  await toggle(1).click()
  assert.equal(await state(1), 'missing')
  assert.match(await toggle(1).innerText(), /Namn och matval saknas/)
  assert(![green, neutral].includes(await colour(1)))
  await toggle(1).click()
  await guests.nth(1).getByRole('textbox', {name: 'Namn'}).fill('Nils Provsson')
  await guests.nth(1).getByRole('radio', {name: 'Kött'}).check()
  await toggle(1).click()
  assert.equal(await state(1), 'done')
  assert.doesNotMatch(await toggle(1).innerText(), /saknas/)
})

for (const motion of ['no-preference', 'reduce']) visit(`an opened guest stays in view, motion ${motion}`, {...touchPhone, viewport: {width: 375, height: 640}, reducedMotion: motion}, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  await page.getByRole('textbox', {name: 'Mejl'}).waitFor()
  await page.waitForTimeout(700)
  await page.getByRole('button', {name: 'Lägg till gäst'}).click()
  await page.waitForTimeout(1200)
  await page.getByRole('button', {name: 'Lägg till spädbarn'}).click()
  await page.waitForTimeout(1200)
  for (const i of [0, 1, 2, 0, 2, 1]) {
    const toggle = page.locator('.guest-toggle').nth(i)
    if (await toggle.getAttribute('aria-expanded') === 'true') continue
    await toggle.scrollIntoViewIfNeeded()
    await toggle.click()
    await page.waitForTimeout(1200)
    const {top, bottom} = await toggle.evaluate(node => node.getBoundingClientRect().toJSON())
    assert(top >= 0 && bottom <= 640, `guest ${i + 1} is at ${top}`)
    // No keyboard was opened.
    assert.equal(await page.evaluate(() => document.activeElement.matches('input, textarea')), false)
  }
  // A card that is seen whole does not move the page.
  await page.setViewportSize({width: 375, height: 1800})
  await page.evaluate(() => scrollTo(0, 0))
  await page.locator('.guest-toggle').nth(2).click()
  await page.waitForTimeout(1200)
  assert.equal(await page.evaluate(() => scrollY), 0)
})

visit('adding a guest shows the card without opening the keyboard', touchPhone, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  await page.getByRole('button', {name: 'Lägg till gäst'}).click()
  const toggle = page.locator('.guest-card').nth(1).locator('.guest-toggle')
  await page.waitForFunction(node => node === document.activeElement, await toggle.elementHandle())
  const {y} = await toggle.boundingBox()
  assert(y >= 0 && y < 400, `the new card starts at ${y}`)
})

visit('own transport is chosen until the party bus is', still, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  const own = page.getByRole('radio', {name: 'Jag har egen transport'}), bus = page.getByRole('radio', {name: 'Jag vill åka med partybussen'})
  const painted = radio => radio.evaluate(node => getComputedStyle(node.parentElement, '::before').opacity)
  // Faint while it is only the default.
  assert.deepEqual([await own.isChecked(), await painted(own), await painted(bus)], [true, '0.4', '0'])
  await own.focus()
  await page.keyboard.press('ArrowDown')
  assert.deepEqual([await bus.isChecked(), await painted(own), await painted(bus)], [true, '0', '1'])
  await page.keyboard.press('ArrowUp')
  assert.deepEqual([await painted(own), await painted(bus)], ['1', '0'])
  await page.keyboard.press('ArrowDown')
  // An added guest has a choice of their own.
  await page.getByRole('button', {name: 'Lägg till gäst'}).click()
  const second = page.locator('.guest-card').nth(1)
  assert.equal(await second.getByRole('radio', {name: 'Jag har egen transport'}).isChecked(), true)
  assert.equal(await page.locator('.guest-card').first().locator('.party-bus').isChecked(), true)
})

for (const width of [320, 390, 1280]) visit(`with three links the middle one is centred at ${width}px`, {viewport: {width, height: 800}}, async page => {
  await invited(page)
  await page.goto(base + '/bra-att-veta/')
  const middle = selector => page.locator(selector).evaluate(node => { const box = node.getBoundingClientRect(); return box.left + box.width / 2 })
  assert(Math.abs(await middle('.site-nav a:nth-of-type(2)') - await middle('.brand')) < 1)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
})

visit('the dress code opens in a dialog, also after moving between pages', still, async page => {
  await page.goto(base + '/')
  await go(page, 'info')
  await page.getByRole('button', {name: 'Vad är klädkoden?'}).click()
  const trigger = page.getByRole('button', {name: 'Om kavaj'})
  await trigger.click()
  const dialog = page.getByRole('dialog', {name: 'Kavaj'})
  await dialog.getByText('En kostym med skjorta').waitFor()
  assert.equal(await dialog.getByRole('link', {name: 'Läs mer om kavaj'}).getAttribute('href'), 'https://www.kladkoder.nu/kavaj/')
  await dialog.getByRole('button', {name: 'Stäng'}).click()
  await dialog.waitFor({state: 'hidden'})
  assert.equal(await trigger.evaluate(node => node === document.activeElement), true)
})

visit('the back button leaves an open dialog and the page can scroll again', {}, async page => {
  const overflow = () => page.evaluate(() => getComputedStyle(document.documentElement).overflowY)
  await page.goto(base + '/')
  await go(page, 'info')
  await page.getByRole('button', {name: 'Vad är klädkoden?'}).click()
  const trigger = page.getByRole('button', {name: 'Om kavaj'})
  await trigger.click()
  await page.getByRole('dialog').waitFor()
  assert.equal(await overflow(), 'hidden')
  await page.goBack()
  await page.locator('[data-page="home"]').waitFor()
  assert.notEqual(await overflow(), 'hidden')
  await painted(page)
  await page.goForward()
  await page.locator('[data-page="info"]').waitFor()
  await painted(page)
  assert.equal(await page.locator('dialog[open]').count(), 0)
  await trigger.click()
  await page.getByRole('dialog', {name: 'Kavaj'}).getByRole('button', {name: 'Stäng'}).click()
  await page.getByRole('dialog').waitFor({state: 'hidden'})
})

const phone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'
for (const [device, userAgent, start] of [['iPhone', phone, 'https://maps.apple.com/?q=Vapn'], ['Android', 'Mozilla/5.0 (Linux; Android 15)', 'https://www.google.com/maps/search/?api=1&query=Vapn']]) {
  visit(`an address opens the maps of ${device}`, {userAgent, ...still}, async page => {
    await page.goto(base + '/')
    await go(page, 'info')
    assert((await page.locator('[data-map^="Vapn"]').getAttribute('href')).startsWith(start))
    await go(page, 'program')
    assert((await page.locator('[data-map^="Vapn"]').getAttribute('href')).startsWith(start))
  })
}

visit('the count shows hours on the wedding day without moving the line below', still, async page => {
  // Measured within the count: the preview bar pushes the whole page down.
  const top = () => page.locator('.until').evaluate(node => node.offsetTop)
  await page.goto(base + '/')
  const before = await top()
  await page.goto(base + '/forhandsvisning/?minutes=558&next=/')
  assert.equal(await page.locator('.days').textContent(), '3 tim 12 min')
  assert(Math.abs(await top() - before) < 1)
  await page.goto(base + '/forhandsvisning/?minutes=750&next=/')
  assert.equal(await page.locator('.days').textContent(), 'Idag')
})

visit('the count keeps up with the clock', still, async page => {
  await page.clock.install({time: new Date('2027-08-07T12:28:30+02:00')})
  await page.goto(base + '/')
  await page.waitForFunction(() => document.querySelector('.days').textContent === '2 min')
  await page.clock.runFor(60000)
  assert.equal(await page.locator('.days').textContent(), '1 min')
  await page.clock.runFor(60000)
  assert.equal(await page.locator('.days').textContent(), 'Idag')
})

visit('everything can be read and sent without JavaScript', {javaScriptEnabled: false}, async page => {
  await page.goto(base + '/bra-att-veta/')
  assert.equal(await page.getByText('den här dagen vill vi gärna fira i vuxet sällskap').isVisible(), true)
  assert.equal(await page.getByRole('link', {name: 'Läs mer om kavaj'}).isVisible(), true)
  assert.equal(await page.locator('.help:visible').count(), 0)
  await page.goto(base + '/inbjudan/')
  await page.getByRole('link', {name: 'OSA', exact: true}).click()
  await page.getByRole('textbox', {name: 'Kod'}).fill('123456')
  await page.getByRole('button', {name: 'Fortsätt'}).click()
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  await page.getByRole('textbox', {name: 'Namn'}).fill('Astrid Exempel')
  await page.getByRole('textbox', {name: 'Mejl'}).fill('utan@example.se')
  await page.getByRole('radio', {name: 'Kött'}).check()
  await page.getByRole('button', {name: 'Lägg till gäst'}).click()
  const second = page.locator('.guest-card').nth(1)
  await second.getByRole('textbox', {name: 'Namn'}).fill('Nils Provsson')
  await second.getByRole('radio', {name: 'Fisk'}).check()
  await page.getByRole('button', {name: 'Skicka svar'}).last().click()
  await page.getByText('Tack för ditt svar!').waitFor()
})

for (const width of [320, 375, 1280]) {
  visit(`nothing is wider than the page at ${width}px`, {viewport: {width, height: 800}, ...still}, async page => {
    await page.goto(base + '/kod/')
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.request.get(base + '/osa/123456/')
    for (const address of ['/', '/program/', '/bra-att-veta/', '/osa/', '/osa/ny-lank/', '/vardar/logga-in/']) {
      await page.goto(base + address)
      if (address === '/osa/') await page.locator('[name="attending"]').first().check()
      if (address === '/bra-att-veta/') {
        for (const toggle of await page.locator('.disclosure-toggle').all()) {
          await toggle.click()
          await inside(page, address + await toggle.textContent())
        }
      }
      await inside(page, address)
    }
  })
}

async function inside(page, address) {
      // 16 px: a flower is drawn that much larger than its place (bloom.css). A
      // bud in quill size and a button's stroke reach further still.
      const wide = await page.evaluate(() => {
        const sheet = document.querySelector('.page').getBoundingClientRect()
        return [...document.querySelectorAll('.page :is(a,button,h1,h2,p,strong,.field,.dish-name)')].filter(node => {
          const box = node.getBoundingClientRect()
          return box.width > 1 && (box.left < sheet.left - 1 || box.right > sheet.right + 1 || node.scrollWidth > node.clientWidth + (node.matches('.action, .optional-toggle') ? 48 : 16) && node.clientWidth)
        }).map(node => node.className + ':' + node.textContent.trim().slice(0, 30))
      })
      assert.deepEqual(wide, [], address)
}

})

// Last and one at a time: wrong codes are counted together.
describe('the guest code', () => {

const give = async (page, code) => {
  await page.getByRole('textbox', {name: 'Kod'}).fill(code)
  await page.getByRole('button', {name: 'Fortsätt'}).click()
}
const cloudflare = 'https://challenges.cloudflare.com/**'

visit('the code opens the RSVP, also after a wrong one', {...sameNetwork, ...still}, async page => {
  await page.goto(base + '/osa/')
  assert.equal(new URL(page.url()).pathname, '/kod/')
  const field = page.getByRole('textbox', {name: 'Kod'})
  assert.equal(await field.getAttribute('inputmode'), 'numeric')
  await give(page, '999999')
  await page.getByText('Den koden stämmer inte.').waitFor()
  assert.equal(await field.inputValue(), '999999')
  await give(page, '123 456')
  await page.waitForURL('**/osa/')
  await page.getByText('Kan du komma på festen?').waitFor()
})

visit('after three wrong codes a link shows the check and says nothing about the code', {...sameNetwork, viewport: {width: 320, height: 800}, ...still}, async page => {
  const asked = []
  await page.route(cloudflare, route => {
    asked.push(route.request().headers())
    route.fulfill({contentType: 'text/javascript', body: `
      const box = document.querySelector('.cf-turnstile')
      box.innerHTML = '<div style="width:300px;height:65px"></div><input type="hidden" name="cf-turnstile-response" value="">'`})
  })
  await page.goto(base + '/osa/999999/')
  await page.getByText('Koden i länken stämmer inte.').waitFor()
  assert.equal(asked.length, 0)
  await give(page, '999999')
  await page.locator('.cf-turnstile input').waitFor({state: 'attached'})
  await page.locator('.check-help').waitFor({state: 'hidden'})

  await page.goto(base + '/osa/123456/')
  assert.equal(await page.getByRole('textbox', {name: 'Kod'}).inputValue(), '123456')
  await page.locator('.cf-turnstile input').waitFor({state: 'attached'})
  const box = await page.locator('.cf-turnstile').boundingBox()
  assert(box.x >= 0 && box.width >= 300 && box.x + box.width <= 320)
  await page.getByRole('button', {name: 'Fortsätt'}).click()
  await page.waitForURL('**/kod/')
  await page.getByText('Vi behöver se att du inte är en robot.').waitFor()
  assert(asked.every(headers => !/\d{6}/.test(headers.referer ?? '')), 'the code is not told to Cloudflare')

  // Away and back: the check only works in a page loaded for real.
  await page.locator('.masthead [data-view="program"]').click()
  await page.locator('[data-page="program"]').waitFor()
  await page.goBack()
  await page.locator('.cf-turnstile input').waitFor({state: 'attached'})
})

visit('a check that never shows is explained', {...sameNetwork, ...still}, async page => {
  await page.route(cloudflare, route => route.abort())
  await page.goto(base + '/kod/')
  const help = page.getByText('Syns ingen ruta här?')
  assert.equal(await help.isVisible(), false)
  await help.waitFor()
})

visit('without JavaScript the check says what it needs', {...sameNetwork, javaScriptEnabled: false}, async page => {
  await page.route(cloudflare, route => route.abort())
  await page.goto(base + '/kod/')
  assert.equal(await page.locator('.check noscript p').isVisible(), true)
  assert.equal(await page.getByText('Syns ingen ruta här?').isVisible(), false)
})

})

// The hosts' pages, with replies of their own in the shared database.
describe('the hosts', () => {

const password = 'ett-langt-testlosen'
before(() => {
  execFileSync(python, ['manage.py', 'createsuperuser', '--noinput', '--username', 'vard', '--email', 'vard@example.se'], {
    cwd: ROOT, stdio: 'ignore', env: {...env, DJANGO_SUPERUSER_PASSWORD: password},
  })
  execFileSync(python, ['manage.py', 'seed_demo'], {cwd: ROOT, stdio: 'ignore', env})
})

async function logIn(page) {
  await page.goto(base + '/vardar/')
  await page.getByRole('textbox', {name: 'Namn'}).fill('vard')
  await page.getByLabel('Lösenord').fill(password)
  await page.getByRole('button', {name: 'Logga in'}).click()
  await page.getByRole('heading', {name: 'Gäster'}).waitFor()
}
const shot = async (page, name) => {
  if (!process.env.SCREENSHOTS) return
  await page.screenshot({path: path.join(process.env.SCREENSHOTS, `${name}-${page.viewportSize().width}.png`)})
}
const narrow = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
const chip = (page, name) => page.locator('.chips a', {hasText: new RegExp(`^${name}$`)})
const names = page => page.locator('.rows .col-name a').allTextContents()

for (const width of [375, 1280]) {
  visit(`log in, filter the table and open a reply at ${width}px`, {viewport: {width, height: 800}, ...still}, async page => {
    await logIn(page)
    const everyone = (await names(page)).length
    await shot(page, 'guests')
    await chip(page, 'Fisk').click()
    await page.waitForURL(url => url.search === '?mat=fish')
    await chip(page, 'Partybuss').click()
    await page.waitForURL(url => url.search === '?mat=fish&buss=ja')
    const some = await names(page)
    assert(some.length > 0 && some.length < everyone)
    assert(await narrow(page))
    await page.locator('.rows .col-status').first().click()
    const dialog = page.locator('#reply-dialog[open]')
    await dialog.getByText('Ändra svaret').waitFor()
    await shot(page, 'dialog')
    await dialog.getByRole('button', {name: 'Stäng'}).click()
    await dialog.waitFor({state: 'hidden'})
    for (const address of ['/vardar/inbjudningar/', '/vardar/logg/', '/vardar/svar/1/', '/vardar/svar/1/andra/']) {
      await page.goto(base + address)
      assert(await narrow(page), address)
      await shot(page, address.split('/').filter(part => part && part !== 'vardar').join('-'))
    }
  })
}

visit('a reply is edited from its dialog, with one more person', still, async page => {
  await logIn(page)
  await page.locator('.rows a[data-dialog]').nth(2).click()
  await page.locator('#reply-dialog').getByText('Ändra svaret').click()
  await page.getByRole('button', {name: 'Lägg till en person'}).click()
  const added = page.locator('.edit fieldset').last()
  await added.getByLabel('Namn').fill('Ny Gäst')
  await added.getByLabel('Mat').selectOption('veg')
  await page.getByRole('button', {name: 'Spara'}).click()
  await page.getByText('Svaret är sparat.').waitFor()
  await page.locator('.reply-people').getByText('Ny Gäst').waitFor()
})

visit('saving with a double press saves once', still, async page => {
  await logIn(page)
  await page.goto(base + '/vardar/svar/2/andra/')
  await page.getByLabel('Meddelande').fill('Dubbelt tryck')
  let posts = 0
  await page.route('**/andra/', async route => {   // an answer slow enough for a second press
    posts++
    await new Promise(resolve => setTimeout(resolve, 400))
    await route.continue()
  })
  await page.getByRole('button', {name: 'Spara'}).evaluate(async button => {
    button.click()
    await new Promise(resolve => setTimeout(resolve, 100))
    button.click()
  })
  await page.getByText('Svaret är sparat.').waitFor()
  assert.equal(posts, 1)
})

visit('without JavaScript the table, the reply and its changes all work', {javaScriptEnabled: false}, async page => {
  await logIn(page)
  await chip(page, 'Kött').click()
  await page.locator('.rows a[data-dialog]').nth(5).click()
  await page.waitForURL('**/vardar/svar/*/')
  await page.getByRole('link', {name: 'Ändra svaret'}).click()
  await page.getByLabel('Meddelande').fill('Ändrat utan skript')
  await page.getByRole('button', {name: 'Spara'}).click()
  await page.getByText('Ändrat utan skript').waitFor()
  await page.getByText('Byt personlig länk').click()
  await page.getByRole('button', {name: 'Byt och skicka mejl'}).click()
  await page.getByText('En ny länk har skickats till').waitFor()
})

visit('a field turns green when what is written can be accepted', still, async page => {
  await invited(page)
  await page.getByRole('radio', {name: 'Ja, gärna'}).check()
  const address = page.getByRole('textbox', {name: 'Mejl'}), field = page.locator('.field:has([name="email"])')
  const green = async () => await field.getAttribute('data-ok') !== null
  await address.fill('astrid@')
  assert.equal(await green(), false)
  await address.fill('astrid@gmaul.com')     // probably a slip
  assert.equal(await green(), false)
  await address.fill('astrid@example.se')
  assert.equal(await green(), true)
})

visit('without JavaScript the pages lie on their paper and a choice still shows', {javaScriptEnabled: false}, async page => {
  await invited(page)
  const painting = () => page.locator('.page').evaluate(node => getComputedStyle(node).backgroundImage)
  assert.match(await painting(), /rsvp-top/)
  const yes = page.getByRole('radio', {name: 'Ja, gärna'})
  await yes.check()
  assert.equal(await yes.evaluate(node => getComputedStyle(node.parentElement, '::before').display), 'block')
})

})
