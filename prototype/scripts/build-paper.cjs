const fs = require('node:fs/promises')
const path = require('node:path')
const { chromium } = require('playwright-core')

const assets = path.resolve(__dirname, '../assets')
const output = path.join(assets, 'generated')
const opacity = 0.065

// Only the ground floor frames and glazing bars differ between C, D, E and F.
// The evenodd clip excludes the interior of each pane, preserving C's reflections.
function windowLines(x) {
  const paths = [`M${x-12} 467 q83 -36 164 0 v219 h-164 Z`]
  const columns = [[5, 28], [39, 61], [77, 100], [111, 134]]
  for (const [left, right] of columns) {
    const top = left === 5 || left === 111 ? 480 : 472
    for (const [y, end] of [[top, 512], [523, 565], [577, 619], [630, 672]]) {
      paths.push(`M${x+left} ${y} H${x+right} V${end} H${x+left} Z`)
    }
  }
  return paths.join(' ')
}

const frames = windowLines(420) + ' ' + windowLines(980)
const desktopLayers = [
  { file: 'Fjelldalen-windows-B', clip: 'M420 475 Q486 449 559 475 V676 H420 Z M980 475 Q1049 449 1119 475 V676 H980 Z' },
  { file: 'Fjelldalen-glass-C', clip: [
    'M695 475 Q770 435 847 475 L846 505 H695 Z',
    'M704 530H758V659H749Q747 661 749 664H758V681H704Z',
    'M784 530H839V681H784V664H793Q797 661 793 659H784Z'
  ].join(' ') }
]
// Blend E over C at export time for F, leaving the facade and glass alone.
const fFrames = { file: 'Fjelldalen-windows-E', clip: frames, alpha: 0.5 }
const ornaments = {
  file: 'Fjelldalen-ornaments-G',
  alpha: 0.6,
  clip: [
    'M703 699 H760 L758 711 Q752 724 739 724 L735 732 H727 L723 723 Q709 722 703 707 Z',
    'M783 699 H839 L836 711 Q831 724 818 724 L814 732 H806 L802 723 Q788 722 783 707 Z'
  ].join(' ')
}
// Cut out the lit panes so the original light remains inside each lantern.
const lanterns = {
  file: 'Fjelldalen-lanterns-H',
  alpha: 0.72,
  clip: [
    'M630 459 H643 L647 496 L642 501 L648 510 L662 521 V526 H657 L653 547 V554 L635 564 L619 554 V549 L613 526 H609 V520 L625 509 L630 500 L625 492 Z',
    'M619 526 L653 525 L647 547 H625 Z',
    'M899 459 H911 L916 495 L911 501 L917 510 L932 521 V526 H927 L923 548 V554 L906 564 L889 554 V549 L884 527 H880 V521 L895 510 L901 500 L894 492 Z',
    'M889 526 L923 526 L917 547 H895 Z'
  ].join(' ')
}
const desktopVariants = {
  C: [],
  D: [{ file: 'Fjelldalen-windows-D', clip: frames }],
  E: [{ file: 'Fjelldalen-windows-E', clip: frames }],
  F: [fFrames],
  G: [fFrames, ornaments],
  H: [fFrames, ornaments, lanterns]
}
// Preserve the original portrait door around C's glass, then add H's details.
const portraitDoor = {
  file: 'Fjelldalen-29B',
  clip: [
    'M396 720 Q510 650 622 720 V1158 H396 Z',
    'M408 727 Q510 665 610 727 V766 H408 Z',
    'M417 801 H491 V983 H480 V989 H491 V1014 H417 Z',
    'M527 801 H601 V1014 H527 V989 H540 V983 H527 Z'
  ].join(' ')
}
const sources = [
  { name: 'paper', width: 384 },
  { name: 'Fjelldalen-A08M2', width: 390 },
  { name: 'Fjelldalen-29B', width: 390 },
  { name: 'Fjelldalen-29B-wide', width: 930 },
  { name: 'Fjelldalen-29B-C', width: 390, layers: [portraitDoor] },
  { name: 'Fjelldalen-29B-H', base: 'Fjelldalen-29B-C', width: 390, layers: [
    portraitDoor,
    { file: 'Fjelldalen-mobile-H', alpha: ornaments.alpha, clip: [
      'M415 1039 H493 L488 1056 Q479 1074 462 1073 L459 1085 H449 L446 1073 Q424 1071 415 1049 Z',
      'M524 1039 H603 L599 1056 Q590 1074 572 1073 L568 1085 H558 L555 1073 Q533 1071 524 1049 Z'
    ].join(' ') },
    { file: 'Fjelldalen-mobile-H', alpha: lanterns.alpha, clip: [
      'M322 703 H340 L346 753 L339 763 L346 778 L362 790 V798 H355 L350 836 L329 850 L306 835 L301 798 H295 V790 L314 777 L321 764 L317 749 Z',
      'M309 797 H349 L342 826 H316 Z',
      'M675 703 H695 L701 753 L694 764 L702 778 L721 790 V798 H715 L706 836 L687 850 L665 835 L660 798 H653 V790 L672 777 L679 764 L671 749 Z',
      'M667 797 H707 L700 826 H674 Z'
    ].join(' ') }
  ] },
  ...Object.entries(desktopVariants).map(([version, layers]) => ({
    name: `Fjelldalen-29B-${version}-wide`, base: 'Fjelldalen-29B-wide', width: 930,
    layers: [...desktopLayers, ...layers]
  })),
  { name: 'Fjelldalen-P27', width: 390 },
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
    for (const { name, base = name, width, layers = [] } of sources) {
      const source = name === 'paper' ? null : await dataURL(base + '.png', 'png')
      const overlays = await Promise.all(layers.map(async ({ file, clip, alpha = 1 }) => ({
        url: await dataURL(file + '.png', 'png'), clip, alpha
      })))
      const result = await page.evaluate(async ({ source, texture, width, opacity, overlays }) => {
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
        for (const { url, clip, alpha } of overlays) {
          const layer = await load(url)
          if (layer.width !== canvas.width || layer.height !== canvas.height) {
            throw Error('The watercolor and its overlay must have the same dimensions')
          }
          ctx.save()
          ctx.globalAlpha = alpha
          ctx.clip(new Path2D(clip), 'evenodd')
          ctx.drawImage(layer, 0, 0)
          ctx.restore()
        }

        // Keep the grain similar in size at the typical display width of each scene.
        const scale = canvas.width / width
        ctx.scale(scale, scale)
        ctx.globalCompositeOperation = 'hard-light'
        ctx.globalAlpha = opacity
        ctx.fillStyle = ctx.createPattern(paper, 'repeat')
        ctx.fillRect(0, 0, width, canvas.height / scale)
        return canvas.toDataURL(image ? 'image/webp' : 'image/png', 0.98)
      }, { source, texture, width, opacity, overlays })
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
