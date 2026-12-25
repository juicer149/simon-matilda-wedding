// node surface.mjs surface.avif: the sheet of paper that lies over everything on the site, static/images/paper/surface.avif.
// Needs ffmpeg with libaom. A name that ends in .png is written as png, without ffmpeg.
//
// It is the brush's own cold pressed paper, lit low from the upper left. Nothing but the shadows is kept: black, more or
// less clear. A tile without seams, SIDE CSS px across at SCALE px each, so it is shown with background-size 360px.
// The hollows are as large as in a painting with the same paper and paperSize = painted px per CSS px.
import {execFileSync} from 'node:child_process'
import {rmSync} from 'node:fs'
import {reliefOf} from '../../../static/js/brush/paper.js'
import {png} from './fields/lib.mjs'

const PAPER = 'cold', SIDE = 360, SEAM = 40, SCALE = 2
const STRENGTH = .0095      // how deep the shadows are
const SOFT = .95            // CSS px: how rounded the hills are
const LIGHT = [.75, .66]    // how much of the slope across and down that is seen
const QUALITY = 14          // crf: 20 loses a tenth of the relief, 30 a quarter

const n = SIDE * SCALE, seam = SEAM * SCALE, wide = n + seam

// The strip past the edge is laid over the first strip, so that the tile meets itself. As sine and cosine the
// relief is as strong in the seam as beside it.
function joined(from, w, h) {       // w x h, joined across, and turned: h x n
  const to = new Float64Array(h * n)
  for (let y = 0; y < h; y++) for (let x = 0; x < n; x++) {
    const turn = (x + .5) / seam * Math.PI / 2, here = from[y * w + x]
    to[x * h + y] = x < seam ? here * Math.sin(turn) + from[y * w + n + x] * Math.cos(turn) : here
  }
  return to
}

function softened(from, spread) {   // across, round the edge, and turned
  const far = Math.ceil(6 * spread), to = new Float64Array(n * n), part = Array.from({length: 2 * far + 1}, (_, i) => Math.exp(-(((i - far) / spread) ** 2) / 2)), all = part.reduce((a, b) => a + b)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let sum = 0
    for (let i = -far; i <= far; i++) sum += part[i + far] * from[y * n + (x + i + n) % n]
    to[x * n + y] = sum / all
  }
  return to
}

export function surface() {         // the tile as rgba
  const raw = reliefOf(PAPER, {left: 0, top: 0, w: wide, h: wide, scale: SCALE}, 1)
  let deep = joined(joined(raw, wide, wide), wide, n)
  deep = softened(softened(deep, SOFT * SCALE), SOFT * SCALE)
  const at = (x, y) => deep[(y + n) % n * n + (x + n) % n], slope = new Float64Array(n * n)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) slope[y * n + x] = LIGHT[0] * (at(x - 1, y) - at(x + 1, y)) + LIGHT[1] * (at(x, y - 1) - at(x, y + 1))      // deep is down: what rises to the right is lit
  const mean = slope.reduce((a, b) => a + b) / slope.length, spread = Math.sqrt(slope.reduce((a, b) => a + (b - mean) ** 2, 0) / slope.length)
  const data = new Uint8ClampedArray(4 * n * n)
  slope.forEach((v, i) => {
    const lit = Math.min(2.6, Math.max(-2.6, (v - mean) / spread))
    data[4 * i + 3] = 255 - Math.round(255 * Math.min(1, 1 + STRENGTH * (lit - 2)))
  })
  return {w: n, h: n, data}
}

if (process.argv[1] === import.meta.filename) {
  const file = process.argv[2], {w, h, data} = surface(), still = file.endsWith('.png') ? file : file + '.png'
  png(still, w, h, data)
  if (still !== file) {
    // The clear part is a picture of its own in an avif.
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', still, '-filter_complex', '[0:v]format=rgba,split[a][b];[a]format=yuv420p[c];[b]alphaextract,format=gray[d]',
      '-map', '[c]', '-map', '[d]', '-frames:v', '1', '-c:v', 'libaom-av1', '-crf', String(QUALITY), '-b:v', '0', '-cpu-used', '3', '-still-picture', '1', file])
    rmSync(still)
  }
}
