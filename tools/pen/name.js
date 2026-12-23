// A name written in Great Vibes, letter by letter as a pen would. The letters
// are the font's own: glyph-strokes.json only says along which way, and in
// which order, each of them is uncovered (tools/pen/extract_strokes.py).
// The font is the cut without ligatures, so that each sign is one glyph.
import {createNoise, createRandom, clamp} from '../../static/js/pen/random.js'
import {move} from '../../static/js/pen/hand.js'
import {burst} from '../../static/js/pen/splatter.js'
import {QUILL, tracePath} from '../../static/js/pen/pen.js'
import {tipOf} from '../../static/js/pen/tips/index.js'

const FAMILY = 'Great Vibes Names'
let data
export const loadLetters = () => data ??= Promise.all([
  fetch(new URL('./glyph-strokes.json', import.meta.url)).then(response => response.json()),
  document.fonts.load(`32px "${FAMILY}"`),
]).then(([letters]) => letters)

// A smooth line through the few points a stroke is kept as.
function curve(points) {
  const out = []
  points.forEach((b, i) => {
    const c = points[i + 1]
    if (!c) return out.push(b)
    const a = points[i - 1] ?? b, d = points[i + 2] ?? c
    for (let n = 0; n < 3; n++) {
      const t = n / 3
      out.push([0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)))
    }
  })
  return out
}

// Works out a name: {width, ascent, descent, duration, draw}. Everything in
// px, from the start of the baseline. The shape of the letters is the font's:
// another nib than the usual one only makes them broader or thinner.
export async function writeName(text, {size = 32, seed = 1, ratio = globalThis.devicePixelRatio ?? 1, tip = QUILL.tip, splatter = .6, catches = 1, pressure = 1, speed = 1, ink = QUILL.ink, nib = size * .09} = {}) {
  const letters = await loadLetters(), random = createRandom(seed), noise = createNoise(random)
  const font = `${size}px "${FAMILY}", cursive`, probe = document.createElement('canvas').getContext('2d')
  probe.font = font
  const width = probe.measureText(text).width, em = size / 1000
  const side = Math.ceil(size * .7), ascent = Math.ceil(size * 1.15), descent = Math.ceil(size * .65)

  // The way of the pen, all through the name.
  const signs = [...text], strokes = [], broad = []
  signs.forEach((sign, i) => {
    const before = signs.slice(0, i).join(''), x = probe.measureText(before + sign).width - probe.measureText(sign).width
    const known = letters[sign] ?? letters[sign.normalize('NFD')[0]]
    const lines = known?.map(flat => curve(Array.from({length: flat.length / 3}, (_, n) => flat.slice(3 * n, 3 * n + 3))))
      // An unknown sign is swept over from left to right.
      ?? (sign.trim() ? [curve(Array.from({length: 6}, (_, n) => [n * 200 * probe.measureText(sign).width / size, -250, 520]))] : [])
    for (const line of lines) {
      broad.push(line.map(p => p[2] * em))
      strokes.push({line: line.map(p => [x + p[0] * em, p[1] * em]), flick: true})
    }
  })
  const hand = move(strokes, {tip: tipOf(tip), nib, random, noise, catches: 0, steady: true}), points = hand.flatMap(stroke => stroke.points)
  // Written as if in one go: a long name faster than a short one.
  const time = Math.min(2700, 800 + 125 * signs.length) / speed, pace = time / (hand.at(-1)?.end || 1)
  for (const p of points) p.t *= pace
  // Once or twice in a name the nib catches, where it is pushed upwards. The
  // small letters are kept readable: most of the spray lands beside them.
  const drops = [], beside = ({points: [[, y]]}) => y > .04 * size || y < -.36 * size
  for (let n = 0; n < 2 && points.length; n++) if (random.chance((n ? .3 : .75) * catches * pressure)) {
    const p = Array.from({length: 12}, () => points[Math.floor(random() * points.length)]).sort((a, b) => a.dx + a.dy - b.dx - b.dy)[0]
    drops.push(...burst(p, {tip, nib: nib * 1.3, angle: .7, force: random.between(.25, .8), amount: splatter, random, t: p.t, pressure}).filter(drop => beside(drop) || random.chance(.15)))
  }
  drops.sort((a, b) => a.t - b.t)
  const way = hand.flatMap((stroke, n) => stroke.points.map((p, i) => {
    const at = i / Math.max(1, stroke.points.length - 1) * (broad[n].length - 1), k = Math.floor(at)
    return {x: p.x, y: p.y, t: p.t, r: broad[n][k] + ((broad[n][k + 1] ?? broad[n][k]) - broad[n][k]) * (at - k), first: !i}
  }))

  // The written name as it dries: the letters with the edge a pen gives them
  // on paper, and ink that gathers and thins.
  const w = Math.ceil((width + 2 * side) * ratio), h = (ascent + descent) * ratio
  const sheet = () => Object.assign(document.createElement('canvas'), {width: w, height: h}).getContext('2d', {willReadFrequently: false})
  // The way of the pen from one point to another, as broad as wanted.
  const trail = (context, from, to, broadness) => {
    context.lineCap = 'round'
    for (let i = from; i < to; i++) {
      const p = way[i], q = p.first ? p : way[i - 1]
      context.lineWidth = broadness(p.r)
      context.beginPath()
      context.moveTo(q.x, q.y)
      context.lineTo(p.x + .01, p.y)
      context.stroke()
    }
  }
  const place = context => context.setTransform(ratio, 0, 0, ratio, side * ratio, ascent * ratio)
  const done = Object.assign(document.createElement('canvas'), {width: w, height: h}).getContext('2d', {willReadFrequently: true})
  place(done)
  done.font = font
  done.fillText(text, 0, 0)
  // Pressed hard the letters swell; from a light hand they are thinner, and
  // the grain of the paper shows here and there.
  const broader = nib / (size * .09) - 1, dry = Math.max(0, 1 - pressure)
  const swell = Math.max(0, pressure - 1) * size * .022 + Math.max(0, broader) * size * .03
  if (swell) {
    done.lineWidth = swell
    done.lineJoin = 'round'
    done.strokeText(text, 0, 0)
  }
  if (dry || broader < 0) {
    const thin = sheet()
    place(thin)
    trail(thin, 0, way.length, r => Math.max(.62, 2.1 * r * (1 - .62 * dry) * (1 + .75 * Math.min(0, broader))))
    done.setTransform(1, 0, 0, 1, 0, 0)
    done.globalCompositeOperation = 'destination-in'
    done.drawImage(thin.canvas, 0, 0)
  }
  const pale = [22, 24, 26].map((value, k) => value * (255 - ink[k]) / (255 - QUILL.ink[k]))   // where it lies thin
  const image = done.getImageData(0, 0, w, h), pixels = image.data
  for (let i = 3, n = 0; i < pixels.length; i += 4, n++) if (pixels[i]) {
    const x = n % w / ratio, y = Math.floor(n / w) / ratio
    const grain = noise(x / .8, y / .8), pool = .5 + .5 * noise(x / 13 + 40, y / 9 + 7) + .12 * grain
    const bare = dry && dry * (.62 * noise(x / 5 + 11, y / 6 + 23) + .4 * grain)
    pixels[i] = 255 * clamp((pixels[i] / 255 - .5 + .3 * grain - bare) * 1.7 + .56) * (.9 + .1 * clamp(pool + .5))
    for (let k = 0; k < 3; k++) pixels[i - 3 + k] = ink[k] + (1 - clamp(pool * 1.5)) * pale[k]
  }
  done.putImageData(image, 0, 0)

  const mask = sheet(), layer = sheet()
  let shown = 0
  const duration = Math.max(time, drops.at(-1)?.t ?? 0)
  return {
    width: w / ratio, height: h / ratio, side, ascent, descent, duration, drops,
    // Draws the name as far as it is written at t ms. The canvas is w by h.
    draw(context, t = Infinity) {
      if (t >= duration) {
        context.drawImage(done.canvas, 0, 0)
      } else {
        if (shown && way[shown - 1].t > t) {
          shown = 0
          mask.setTransform(1, 0, 0, 1, 0, 0)
          mask.clearRect(0, 0, w, h)
        }
        place(mask)
        const before = shown
        while (way[shown]?.t <= t) shown++
        trail(mask, before, shown, r => 2.5 * r + 1.2 + swell)
        layer.globalCompositeOperation = 'copy'
        layer.drawImage(mask.canvas, 0, 0)
        layer.globalCompositeOperation = 'source-in'
        layer.drawImage(done.canvas, 0, 0)
        context.drawImage(layer.canvas, 0, 0)
      }
      context.save()
      place(context)
      context.fillStyle = `rgb(${ink})`
      for (const drop of drops) {
        if (drop.t > t) break
        context.fill(tracePath(drop.points))
      }
      context.restore()
    },
  }
}

// Writes the name on a canvas, which is given its size.
export function playName(canvas, name, {instantly = matchMedia('(prefers-reduced-motion: reduce)').matches} = {}) {
  const context = canvas.getContext('2d'), ratio = globalThis.devicePixelRatio ?? 1
  canvas.width = Math.round(name.width * ratio)
  canvas.height = name.height * ratio
  let frame, finish
  const seek = t => { context.clearRect(0, 0, canvas.width, canvas.height); name.draw(context, t) }
  const finished = new Promise(resolve => { finish = resolve })
  if (instantly) { seek(Infinity); finish(true) }
  else {
    let start
    frame = requestAnimationFrame(function tick(now) {
      start ??= now
      const t = now - start
      seek(t < name.duration ? t : Infinity)
      if (t < name.duration) frame = requestAnimationFrame(tick)
      else finish(true)
    })
  }
  return {finished, seek, cancel() { cancelAnimationFrame(frame); finish(false) }}
}
