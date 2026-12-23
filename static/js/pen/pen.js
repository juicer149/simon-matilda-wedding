// A quill. write() works out a whole drawing at once: what lies on the paper
// and when it got there. The same seed always gives the same one. draw()
// shows it as it is at a time, and play() lets the pen travel.
import {createNoise, createRandom} from './random.js'
import {move} from './hand.js'
import {bead, burst} from './splatter.js'
import {tipOf} from './tips/index.js'

export const QUILL = {
  tip: 'flat',      // or 'pointed': what is cut at the end of it (tips/), which
                    // also says how wide it is, nib in px, and the angle it is
                    // held at, in degrees from the line
  pressure: 1,      // the weight of the hand, from .3 (barely touching) to 2
  catches: 1,       // how readily it catches
  splatter: 1,      // how much it throws when it lets go
  speed: 1,
  ink: [28, 43, 71],
}
export const PIECE = 7     // steps painted together, in one shade
export const DRYING = 520  // ms from wet to dry
// The usual ink when it is wet, and where it lies thin. Another ink darkens and
// pales as much as that one.
const WET = [15, 24, 46], THIN = [66, 82, 112], PAPER = 255
const wetOf = ink => ink.map((value, i) => Math.round(value * WET[i] / QUILL.ink[i]))
export const thinOf = ink => ink.map((value, i) => Math.round(value + (THIN[i] - QUILL.ink[i]) * (PAPER - value) / (PAPER - QUILL.ink[i])))

const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')

// The settings of a pen: what is asked for, and for the rest the usual.
export const cut = options => {
  const tip = tipOf(options?.tip ?? QUILL.tip)
  return {...QUILL, ...tip.usual, ...options, tip}
}

// Some steps make a piece, painted at once.
export function gather(steps) {
  const pieces = []
  for (let i = 0; i < steps.length; i += PIECE) {
    const part = steps.slice(i, i + PIECE)
    pieces.push({steps: part, t: part[0].t, end: part.at(-1).t, wet: part.reduce((sum, step) => sum + step.wet, 0) / part.length})
  }
  return pieces
}

export function write(strokes, options = {}) {
  const {seed = 1, tip, nib, angle: degrees, pressure, catches, splatter, speed, ink, clear} = cut(options)
  const random = createRandom(seed), noise = createNoise(random), angle = degrees * Math.PI / 180
  const shapes = typeof strokes === 'function' ? strokes(random) : strokes
  const pieces = [], drops = [], {rest} = tip
  const hand = move(shapes, {tip, nib, random, noise, speed, catches, pressure})
  hand.forEach((stroke, n) => {
    const steps = tip.lay(stroke.points, {nib, angle, noise, shift: n * 7.7 + .5})
    pieces.push(...gather(steps))
    for (const jam of stroke.catches) if (splatter) drops.push(...burst(jam.point, {tip, nib, angle, force: jam.force, amount: splatter, random, t: jam.t, clear, pressure}))
    const [first, last] = [stroke.points[0], stroke.points.at(-1)]
    if (random.chance(rest.start * pressure)) drops.push(bead({...first, t: first.t + 30}, {nib, random, pressure, size: rest.size}))
    if (!stroke.flick && random.chance(rest.end * pressure)) drops.push(bead(last, {nib, random, pressure, size: rest.size}))
  })
  // Drops land as a shower: kept together, a few to a path.
  drops.sort((a, b) => a.t - b.t)
  return {pieces, drops, ink, end: hand.at(-1).end, duration: hand.at(-1).end + DRYING}
}

// The size of a sheet that holds all of the ink, with the origin in the
// middle. A canvas costs by its size at every frame, so it should be no larger.
export function extent(mark) {
  const [left, top, right, bottom] = bounds(mark)
  return [Math.max(-left, right), Math.max(-top, bottom)].map(n => 2 * Math.ceil(n + 1))
}
// Where the ink is: [left, top, right, bottom].
export function bounds({pieces, drops}) {
  const box = [Infinity, Infinity, -Infinity, -Infinity]
  const reach = points => { for (const [x, y] of points) { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y) } }
  for (const piece of pieces) for (const step of piece.steps) step.pieces.forEach(reach)
  for (const drop of drops) reach(drop.points)
  return box
}

const trace = (path, points) => {
  path.moveTo(...points[0])
  for (let i = 1; i < points.length; i++) path.lineTo(...points[i])
  path.closePath()
}
export const tracePath = points => {
  const path = new Path2D()
  trace(path, points)
  return path
}
const pathOf = steps => {
  const path = new Path2D()
  for (const step of steps) for (const piece of step.pieces) trace(path, piece)
  return path
}
const mix = (a, b, t) => a.map((value, i) => Math.round(value + (b[i] - value) * t))

// Everything that has reached the paper at time t, in ms. Without a time the
// finished drawing.
export function draw(context, mark, t = Infinity) {
  const wet = wetOf(mark.ink), thin = thinOf(mark.ink)
  const shade = (dry, laid) => {
    const age = (t - laid) / DRYING
    return `rgb(${age < 1 ? mix(wet, dry, Math.max(0, age) ** .7) : dry})`
  }
  for (const piece of mark.pieces) {
    if (piece.t > t) break
    piece.dry ??= mix(thin, mark.ink, Math.min(1, .35 + .8 * piece.wet))
    context.fillStyle = shade(piece.dry, piece.end)
    context.fill(piece.end <= t ? piece.path ??= pathOf(piece.steps) : pathOf(piece.steps.filter(step => step.t <= t)))
  }
  for (const drop of mark.drops) {
    if (drop.t > t) break
    drop.path ??= tracePath(drop.points)
    context.fillStyle = shade(mark.ink, drop.t)
    context.fill(drop.path)
  }
}

// Draws the mark on a canvas with its origin in the middle, as the pen goes.
// Returns {finished, seek(ms), cancel()}. Without motion it is there at once.
// width is the canvas's in px on the page: say it if the canvas may be hidden,
// since it then has none to measure.
export function play(canvas, mark, {instantly = reduced?.matches, scale = 1, width = canvas.clientWidth} = {}) {
  const context = canvas.getContext('2d'), ratio = canvas.width / width
  let frame, done
  const seek = t => {
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.setTransform(ratio * scale, 0, 0, ratio * scale, canvas.width / 2, canvas.height / 2)
    draw(context, mark, t)
  }
  const finished = new Promise(resolve => { done = resolve })
  if (instantly) {
    seek(Infinity)
    done(true)
  } else {
    let start
    frame = requestAnimationFrame(function tick(now) {
      start ??= now
      seek(now - start)
      if (now - start < mark.duration) frame = requestAnimationFrame(tick)
      else {
        seek(Infinity)
        done(true)
      }
    })
  }
  return {finished, seek, cancel() { cancelAnimationFrame(frame); done(false) }}
}
