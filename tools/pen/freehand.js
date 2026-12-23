// What somebody draws with a finger or a mouse, written with the pen. Only
// what the hand did is kept, as plain numbers that can be stored as JSON:
//   {seed, strokes: [[[x, y, ms], ...], ...]}
// in px from the middle of the sheet and ms from the start of the drawing. A
// stylus adds how hard it was pressed, from 0 to 1, as a fourth number.
//
// The ink has to come while the hand moves, before anybody knows where it is
// going. So a point depends on what lies AHEAD nibs in front of it and no
// more: up to there the ink is settled and never changes, and only the last
// bit is drawn provisionally. That is also why a drawing worked out again
// from its numbers is the same as the one that grew under the hand.
import {createNoise, createRandom, clamp, smooth} from '../../static/js/pen/random.js'
import {aim, grip, hold, lift, STEP} from '../../static/js/pen/hand.js'
import {bead, burst} from '../../static/js/pen/splatter.js'
import {cut, DRYING, gather, PIECE} from '../../static/js/pen/pen.js'

const NEAR = 2.5              // px between two samples worth keeping
const AHEAD = 4               // nibs
const AROUND = 8              // points on either side that tell a direction
const PAUSE = 260             // ms, the longest a replay waits for the hand
const PATIENCE = 6000         // ms a replay may take before it is hurried
const far = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1])

// Adds a sample to a stroke, unless the hand has hardly moved.
export function addSample(stroke, [x, y, ms, pressed], near = NEAR) {
  const before = stroke.at(-1), sample = [Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(ms)]
  if (pressed !== undefined) sample.push(Math.round(pressed * 100) / 100)
  if (before && far(before, sample) < near) return
  if (before) sample[2] = Math.max(sample[2], before[2])
  stroke.push(sample)
}

// Samples that lie close hold the shaking of the hand and the squares of the
// screen, and are evened out; those far apart are what a quick hand meant.
function even(samples, i) {
  const p = samples[i], a = samples[i - 1], b = samples[i + 1]
  if (!a || !b) return p
  const much = .5 * clamp(1.5 - Math.max(far(a, p), far(p, b)) / 9)
  return [0, 1].map(k => p[k] + much * ((a[k] + b[k]) / 2 - p[k]))
}
function speedAt(samples, i) {            // px a ms
  const a = Math.max(0, i - 2), b = Math.min(samples.length - 1, i + 2)
  let way = 0
  for (let k = a; k < b; k++) way += far(samples[k], samples[k + 1])
  return way / Math.max(8, samples[b][2] - samples[a][2])
}

// Walks a smooth line from sample i to the next, and puts out a point at every
// step. It looks two samples further, and one more to even them out. state
// goes on from one segment to the next.
function walk(samples, i, state, out) {
  const [z, a, b, c] = [i - 1, i, i + 1, i + 2].map(k => samples[k] && even(samples, k)), length = far(a, b)
  if (!length) return
  // Which way it runs through a sample, given those before and after.
  const slope = (from, at, to) => [0, 1].map(k => from && to ? (to[k] - from[k]) / (far(from, at) + far(at, to)) * length : b[k] - a[k])
  const leave = slope(z, a, b), arrive = slope(a, b, c), v = speedAt(samples, i), w = speedAt(samples, i + 1)
  const [, , ms, pressed] = samples[i], [, , later, then = pressed] = samples[i + 1], many = Math.ceil(length / 1.4)
  let from = a
  for (let k = 1; k <= many; k++) {
    const t = k / many, u = t * t * (3 - 2 * t)
    const to = [0, 1].map(d => a[d] + (b[d] - a[d]) * u + leave[d] * t * (1 - t) ** 2 - arrive[d] * t * t * (1 - t)), piece = far(from, to)
    for (; state.next < state.along + piece; state.next += STEP) {
      const f = (state.next - state.along) / piece, g = (k - 1 + f) / many
      out.push({x: from[0] + (to[0] - from[0]) * f, y: from[1] + (to[1] - from[1]) * f, s: state.next, speed: v + (w - v) * g, t: ms + (later - ms) * g, pressed: pressed === undefined ? undefined : pressed + (then - pressed) * g})
    }
    state.along += piece
    from = to
  }
}

// One stroke as it grows. samples is the list the hand adds to. grow() gives
// the ink that has settled since last time, tail() what lies beyond it just
// now, and finish() all the rest, once the pen is lifted.
export function createTracer(samples, number, {seed, tip, nib, angle: degrees, pressure, catches, splatter, noise}) {
  const random = createRandom(seed + 1013 * (number + 1)), angle = degrees * Math.PI / 180, shift = number * 17.3 + 5
  const first = random.chance(.7) ? 0 : 1, final = random.chance(.65) ? 1 : 0, reach = random.between(.4, 1.3)
  const flown = random.between(2.2, AHEAD - .4), stopped = Math.min(random.between(.25, .8) * tip.taper, AHEAD - .4), blots = [random(), random()]
  const ahead = Math.ceil(AHEAD * nib / STEP) + AROUND, state = {along: 0, next: 0}
  const line = [], stops = []
  let segment = 0, done = 0, before = null                   // so far the line and its ink are settled
  let site = nib * random.between(1.5, 3), jam = null, coming = null

  const pace = speed => 1.3 * speed / (speed + .35)          // as in the hand: 1 is a sweep
  // Half of what a stylus can feel is the usual weight of a hand.
  const weight = ({pressed}) => pressed === undefined ? pressure : clamp(pressure * (2 * Math.max(.05, pressed)) ** .8, .25, 2.4)

  // Does the nib catch? Asked at one site after another. Quick strokes, sharp
  // turns and strokes that push the nib are the dangerous ones.
  function look(points, offset, until) {
    for (; !coming && site < until; site += nib * random.between(.8, 1.6)) {
      const at = Math.round(site / STEP), p = points[at - offset], own = random() * 2 ** 31, luck = random()
      if (!p) return
      const danger = nib / 80 * tip.often * tip.risk(p, 2.5 * Math.min(.2, p.bend)) * (.55 + .6 * pace(p.speed))
      if (luck < danger * catches * weight(p) ** 1.2 && (!jam || site - jam.s > 7 * nib)) coming = {at, s: at * STEP, own, ...grip(createRandom(own), {tip, nib}, weight(p))}
    }
  }

  // The ink of some points, offset steps into the stroke. When the pen has
  // been lifted the length is known, and the line ends as it was left.
  function write(points, offset, {drops, length}) {
    const pen = []
    for (const [i, point] of points.entries()) {
      const p = {...point, pace: pace(point.speed), spent: 420 * (1 - Math.exp(-point.s / 420))}, load = weight(p)
      const lets = coming && offset + i >= coming.at
      if (lets) [jam, coming] = [coming, null]
      hold(p, 0, {tip, nib, noise, shift, pressure: load, first, reach, before: pen.at(-1) ?? before, jam: coming && coming.s - p.s < 1.6 * nib ? coming : jam})
      // A slow line soaks; in a quick sweep the ink can hardly follow.
      p.press *= 1.07 - .13 * p.pace
      p.ink -= .55 * Math.max(0, p.pace - .8)
      const quick = smooth((p.speed - .25) / .6)
      if (length) lift(p, final, .97 * (1 - smooth((length - p.s) / nib / Math.min(stopped + (flown - stopped) * quick, length / nib * .3))))
      if (drops) {
        if (lets) {
          stops.push({t: p.t, dwell: jam.dwell})
          drops.push(...burst(p, {tip, nib, angle, force: jam.force * (.75 + .3 * p.pace), amount: splatter, random: createRandom(jam.own + 1), t: p.t, pressure: load}).sort((a, b) => a.t - b.t))
        }
        const starts = !offset && !i && blots[0] < tip.rest.start * load, ends = length && i === points.length - 1 && quick < .5 && blots[1] < tip.rest.end * load
        if (starts || ends) {
          // Under the corner that still touches.
          const touch = tip.rest.out * nib * (p.off[0] - p.off[1])
          drops.push(bead({x: p.x + Math.cos(angle) * touch, y: p.y - Math.sin(angle) * touch, t: p.t}, {nib, random: createRandom(seed + number), pressure: load, size: tip.rest.size}))
        }
      }
      pen.push(p)
    }
    const steps = tip.lay(before ? [before, ...pen] : pen, {nib, angle, noise, shift: number * 7.7 + .5})
    if (before) steps.shift()
    before = pen.at(-1)
    return gather(steps)
  }
  // The points that are not settled, with a direction. Some more on either
  // side tell it, and what has yet to come may be added.
  function stretch(until, more) {
    const from = Math.max(0, done - AROUND), points = line.slice(from, until)
    more?.(points)
    aim(points)
    return {points, from}
  }

  return {
    stops,
    grow() {
      const pieces = [], drops = []
      for (; segment + 3 < samples.length; segment++) walk(samples, segment, state, line)
      for (; done + PIECE + ahead <= line.length; done += PIECE) {
        const {points, from} = stretch(done + PIECE + ahead)
        look(points, from, (done + PIECE) * STEP + 1.7 * nib)
        pieces.push(...write(points.slice(done - from, done - from + PIECE), done, {drops}))
      }
      return {pieces, drops}
    },
    // hand: where the pointer is, if that is not yet a sample.
    tail(hand) {
      const last = Math.max(0, segment - 3), now = samples.slice(last), on = {...state}
      if (hand && far(samples.at(-1), hand) > .3) now.push(hand)
      const {points, from} = stretch(Infinity, out => { for (let i = segment - last; i < now.length - 1; i++) walk(now, i, on, out) })
      const kept = [before, jam, coming], pieces = write(points.slice(done - from), done, {})
      ;[before, jam, coming] = kept
      return pieces
    },
    finish() {
      const {pieces, drops} = this.grow(), [x, y, t, pressed] = samples[0]
      // A tap is a dot.
      if (samples.length < 3 && far(samples[0], samples.at(-1)) < .6 * nib) return {pieces, drops: [bead({x, y, t}, {nib, random, pressure: weight({pressed}), size: 1.8 * tip.rest.size})]}
      for (; segment < samples.length - 1; segment++) walk(samples, segment, state, line)
      const {points, from} = stretch(), length = state.along
      look(points, from, length - nib)
      pieces.push(...write(points.slice(done - from), done, {drops, length}))
      return {pieces, drops}
    },
  }
}

export const settings = (drawing, options) => ({...cut(options), seed: drawing.seed, noise: createNoise(createRandom(drawing.seed))})

// Works out a whole drawing, as write() in pen.js does for a mark, to be drawn,
// played or exported in the same way. It is played as the hand went, but
// waits less, and stands still where the nib catches.
export function writeDrawing(drawing, options) {
  const pen = settings(drawing, options), pieces = [], drops = [], stops = []
  drawing.strokes.forEach((samples, n) => {
    const tracer = createTracer(samples, n, pen), ink = tracer.finish()
    pieces.push(...ink.pieces)
    drops.push(...ink.drops)
    stops.push(...tracer.stops)
  })
  // From when it was drawn to when it is played.
  const times = drawing.strokes.flat().map(sample => sample[2]), played = [0]
  for (let i = 1; i < times.length; i++) played.push(played[i - 1] + Math.min(PAUSE, times[i] - times[i - 1]))
  const whole = played.at(-1), haste = Math.min(1, (PATIENCE + .2 * (whole - PATIENCE)) / whole) / pen.speed
  let i = 0
  const when = t => {
    while (i && times[i] > t) i--
    while (times[i + 1] <= t) i++
    const wait = stops.reduce((sum, stop) => sum + (stop.t <= t ? stop.dwell : 0), 0)
    return haste * (played[i] + Math.min(t - times[i], (played[i + 1] ?? Infinity) - played[i]) + wait)
  }
  for (const piece of pieces) {
    for (const step of piece.steps) step.t = when(step.t)
    piece.t = piece.steps[0].t
    piece.end = piece.steps.at(-1).t
  }
  for (const drop of drops) drop.t = when(drop.t)
  drops.sort((a, b) => a.t - b.t)
  const end = pieces.at(-1)?.end ?? 0
  return {pieces, drops, ink: pen.ink, end, duration: Math.max(end, drops.at(-1)?.t ?? 0) + DRYING}
}
