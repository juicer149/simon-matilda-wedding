// node recipe.mjs recipe.json picture.png [px] [white]: paints a recipe that says how large it is:
// {unit, width, height, seed, strokes, ...}, width and height in CSS px, unit the painted px to one of them, and 0, 0 in the middle.
//
// The buttons and the signs: 3 px to a CSS px, painted twice as sharp and made smaller, so that the edges get fine.
// The backgrounds: `1.5 white`, painted as sharp as they are kept, on white, since the page multiplies them into its paper.
import {readFileSync} from 'node:fs'
import {paint} from '../../../static/js/brush/brush.js'
import {fromText} from '../settings.js'
import {png} from './fields/lib.mjs'

function painted(recipe, px) {
  const scale = px / (recipe.unit ?? 1), p = paint(fromText(JSON.stringify(recipe)), {scale})
  const w = Math.round(recipe.width * px), h = Math.round(recipe.height * px), data = new Uint8ClampedArray(4 * w * h)
  const dx = Math.round(w / 2 + p.left * scale), dy = Math.round(h / 2 + p.top * scale)
  for (let y = Math.max(0, -dy); y < p.h && y + dy < h; y++) for (let x = Math.max(0, -dx); x < p.w && x + dx < w; x++)
    for (let c = 0; c < 4; c++) data[4 * ((y + dy) * w + x + dx) + c] = p.data[4 * (y * p.w + x) + c]
  return {w, h, data}
}

// Half as large (Lanczos), the colours weighed by how much paint there is.
const PART = Array.from({length: 12}, (_, i) => { const x = (i - 5.5) / 2 * Math.PI; return Math.sin(x) / x * Math.sin(x / 3) / (x / 3) }), WHOLE = PART.reduce((a, b) => a + b)
function halved({w, h, data}) {
  const half = (from, w, h) => {      // across, and turned
    const to = new Float64Array(4 * h * (w / 2))
    for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) for (let c = 0; c < 4; c++) {
      let sum = 0, all = 0
      for (let i = 0; i < 12; i++) { const u = 2 * x + i - 5; if (u >= 0 && u < w) { sum += PART[i] * from[4 * (y * w + u) + c]; all += PART[i] } }
      to[4 * (x * h + y) + c] = Math.min(255, Math.max(0, sum / (all || WHOLE)))
    }
    return to
  }
  const thick = Float64Array.from(data, (v, i) => i % 4 === 3 ? v : v * data[i | 3] / 255)
  const small = half(half(thick, w, h), h, w / 2)
  return {w: w / 2, h: h / 2, data: Uint8ClampedArray.from(small, (v, i) => i % 4 === 3 ? v : small[i | 3] ? v * 255 / small[i | 3] : 0)}
}

function onWhite({w, h, data}) {
  return {w, h, data: data.map((v, i) => i % 4 === 3 ? 255 : 255 + (v - 255) * data[i | 3] / 255)}
}

if (process.argv[1] === import.meta.filename) {
  const [from, to, px = 3, ground] = process.argv.slice(2), recipe = JSON.parse(readFileSync(from, 'utf8'))
  const {w, h, data} = ground === 'white' ? onWhite(painted(recipe, +px)) : halved(painted(recipe, 2 * px))
  png(to, w, h, data)
}
