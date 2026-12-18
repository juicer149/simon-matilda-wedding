const fs = require('node:fs/promises')
const path = require('node:path')
const { chromium } = require('playwright-core')

const assets = path.resolve(__dirname, '../assets')
const output = path.join(assets, 'generated')
const opacity = 0.065
const sources = [
  { name: 'paper', width: 384 },
  { name: 'Fjelldalen-A08M2', width: 390 },
  { name: 'Fjelldalen-A08', width: 930 }
]

async function dataURL(file, type) {
  const bytes = await fs.readFile(path.join(assets, file))
  return 'data:image/' + type + ';base64,' + bytes.toString('base64')
}

// Export the untextured sprigs separately so rotating them never rotates the paper.
async function buildIvy(page) {
  const source = await dataURL('Fjelldalen-A08M2.png', 'png')
  const result = await page.evaluate(async url => {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = Math.round(canvas.width * 175 / 500)
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0)
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const data = pixels.data
    const paper = [255, 243, 227]
    for (let i = 0; i < data.length; i += 4) {
      // Remove the ivory matte, rejecting faint grain around painted pixels.
      const depth = Math.max(255 - data[i], 243 - data[i + 1], 227 - data[i + 2])
      const alpha = Math.min(1, Math.max(0, (depth - 16) / 135))
      data[i + 3] *= alpha
      if (!data[i + 3]) continue
      for (let c = 0; c < 3; c++) {
        data[i + c] = paper[c] + (data[i + c] - paper[c]) / Math.max(alpha, 0.26)
      }
    }
    ctx.putImageData(pixels, 0, 0)
    return canvas.toDataURL('image/png')
  }, source)
  await fs.writeFile(path.join(output, 'ivy.png'), Buffer.from(result.split(',')[1], 'base64'))
}

async function build() {
  const browser = await chromium.launch(process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: 'chrome' })
  try {
    const page = await browser.newPage()
    const texture = await dataURL('paper.svg', 'svg+xml')
    await fs.mkdir(output, { recursive: true })
    await buildIvy(page)
    for (const { name, width } of sources) {
      const source = name === 'paper' ? null : await dataURL(name + '.png', 'png')
      const result = await page.evaluate(async ({ source, texture, width, opacity }) => {
        async function load(url) {
          const image = new Image()
          image.src = url
          await image.decode()
          return image
        }
        const image = source && await load(source)
        const paper = await load(texture)
        const canvas = document.createElement('canvas')
        canvas.width = image?.naturalWidth ?? paper.naturalWidth
        canvas.height = image?.naturalHeight ?? paper.naturalHeight
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#fff3e3'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        if (image) ctx.drawImage(image, 0, 0)

        // Keep the grain similar in size at the typical display width of each scene.
        const scale = canvas.width / width
        ctx.scale(scale, scale)
        ctx.globalCompositeOperation = 'hard-light'
        ctx.globalAlpha = opacity
        ctx.fillStyle = ctx.createPattern(paper, 'repeat')
        ctx.fillRect(0, 0, width, canvas.height / scale)
        return canvas.toDataURL(image ? 'image/webp' : 'image/png', 0.98)
      }, { source, texture, width, opacity })
      const ext = source ? 'webp' : 'png'
      if (!result.startsWith('data:image/' + ext + ';base64,')) throw Error('Encoding failed: ' + name)
      const bytes = Buffer.from(result.split(',')[1], 'base64')
      await fs.writeFile(path.join(output, name + '.' + ext), bytes)
      console.log(name + '.' + ext, bytes.length, 'bytes')
    }
  } finally {
    await browser.close()
  }
}

build().catch(error => {
  console.error(error)
  process.exitCode = 1
})
