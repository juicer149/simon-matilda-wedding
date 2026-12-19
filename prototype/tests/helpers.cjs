// Shared set-up for the browser tests: a static server for the prototype,
// headless Chromium, and waits for the page's own states.
const fs = require('node:fs')
const http = require('node:http')
const os = require('node:os')
const path = require('node:path')
const {chromium} = require('playwright-core')

const ROOT = path.resolve(__dirname, '..')
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8',
}

// Serves prototype/ on a free port, like `python3 -m http.server`.
function serve() {
  const server = http.createServer((request, response) => {
    const url = decodeURIComponent(new URL(request.url, 'http://x').pathname)
    const file = path.join(ROOT, url.endsWith('/') ? url + 'index.html' : url)
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      response.writeHead(404).end()
      return
    }
    response.writeHead(200, {'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream'})
    fs.createReadStream(file).pipe(response)
  })
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)))
}

// CHROME_PATH, else Playwright's downloaded Chromium, else an installed Chrome.
function chromeOptions() {
  if (process.env.CHROME_PATH) return {executablePath: process.env.CHROME_PATH}
  const cache = path.join(os.homedir(), '.cache', 'ms-playwright')
  const builds = fs.existsSync(cache) ? fs.readdirSync(cache).filter(name => name.startsWith('chromium-')).sort().reverse() : []
  for (const build of builds) {
    const executable = path.join(cache, build, 'chrome-linux', 'chrome')
    if (fs.existsSync(executable)) return {executablePath: executable}
  }
  return {channel: 'chrome'}
}

// One server and browser per test file. Software WebGL, so the dissolve runs
// as it would on a phone, only slower.
async function setUp() {
  const server = await serve()
  const browser = await chromium.launch({...chromeOptions(), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']})
  const base = `http://127.0.0.1:${server.address().port}/`
  return {
    base,
    // A page that records script errors, failed requests and console errors.
    async page(options = {}) {
      const page = await browser.newPage({viewport: {width: 390, height: 844}, locale: 'sv-SE', ...options})
      page.errors = []
      page.on('pageerror', error => page.errors.push(error.message))
      // A failed load is reported below with its address; the console's own
      // line about it has none, and would flag the browser's favicon request.
      page.on('console', message => message.type() === 'error' && !message.text().startsWith('Failed to load resource') && page.errors.push(message.text()))
      page.on('response', response => response.status() >= 400 && !/favicon/.test(response.url()) && page.errors.push(`${response.status()} ${response.url()}`))
      page.open = query => page.goto(base + (query ?? ''))
      return page
    },
    async tearDown() {
      await browser.close()
      server.close()
    },
  }
}

const timeout = {timeout: 20000}
// The card is painted in and OSA has appeared.
const ready = page => page.waitForFunction(() => document.documentElement.hasAttribute('data-ready') && !document.querySelector('main').className, null, timeout)
// A view on the sheet is shown and every transition has finished.
const shown = (page, selector) => page.waitForFunction(s => !document.querySelector(s).hidden && !document.querySelector('main').className && !document.querySelector('.sheet').getAnimations().length, selector, timeout)
const formShown = page => shown(page, '#rsvp')
const cardShown = page => page.waitForFunction(() => !document.querySelector('#invite').hidden && !document.querySelector('main').className, null, timeout)
// Waits out the reveal and conceal of guest fields (reveal.js).
const settle = page => page.waitForFunction(() => !document.querySelector('#rsvp').getAnimations({subtree: true}).length, null, timeout)
// SCREENSHOTS=<folder> saves a picture at each named step, to look at.
async function shot(page, name, options = {}) {
  if (!process.env.SCREENSHOTS) return
  fs.mkdirSync(process.env.SCREENSHOTS, {recursive: true})
  await page.screenshot({path: path.join(process.env.SCREENSHOTS, name + '.png'), ...options})
}

module.exports = {setUp, ready, shown, formShown, cardShown, settle, shot}
