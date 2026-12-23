// The hand: how the pen travels. Takes the lines somebody meant to draw and
// gives the points the nib really passes, each with its time, its pressure
// and how much ink there is.
import {clamp, smooth} from './random.js'

export const STEP = .7                       // px between two points along a stroke
const DWELL = [70, 170]               // ms a caught nib stands still
export const PULL = [.55, .83]               // towards a right hand
const HARDEST = 1.35                  // no catch is harder than this
const SOON = 8                        // points a hand looks ahead

// How much a point is pushed, against the nib, from 0 to 1.
export const pushed = p => clamp(-(p.dx * PULL[0] + p.dy * PULL[1]))

// Evenly spaced points along a line, with direction and bend.
function follow(line) {
  const out = []
  let along = 0, next = 0
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], length = Math.hypot(bx - ax, by - ay)
    if (!length) continue
    for (; next <= along + length; next += STEP) {
      const t = (next - along) / length
      out.push({x: ax + (bx - ax) * t, y: ay + (by - ay) * t, s: next})
    }
    along += length
  }
  return out
}
export function aim(points) {
  const n = points.length
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 2)], b = points[Math.min(n - 1, i + 2)]
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
    p.dx = (b.x - a.x) / length
    p.dy = (b.y - a.y) / length
  })
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 4)], b = points[Math.min(n - 1, i + 4)]
    p.bend = Math.abs(a.dx * b.dy - a.dy * b.dx) / ((b.s - a.s) || 1)
    p.soon = points[Math.min(n - 1, i + SOON)].dy
  })
}

// One catch: how hard, how far the nib jumps, which side digs in, and how long
// it stands before it lets go.
export function grip(random, {tip, nib}, pressure) {
  const force = Math.min(HARDEST, (.3 + .7 * random() ** 1.3) * pressure ** .5)
  return {force, gap: nib * (tip.gap[0] + tip.gap[1] * force * random()), side: random.chance(.5) ? 1 : -1, thin: random() ** 1.5, dwell: random.between(...DWELL) * (.6 + .5 * force)}
}

// Where the nib catches: most often where it is pushed, up or to the left, and
// where it turns sharply; how readily is its own affair. Leaning on it makes it
// catch more often, and harder.
function findCatches(points, {tip, nib, random, catches, pressure}) {
  const length = points.at(-1).s, found = []
  if (length < 5 * nib) return found
  const wanted = catches * tip.often * (.34 + length / 330) * pressure ** 1.2
  let count = Math.floor(wanted) + (random.chance(wanted % 1) ? 1 : 0)
  for (let tries = 0; count > 0 && tries < 60; tries++) {
    const at = Math.floor(random.between(.1, .93) * points.length), p = points[at]
    if (!random.chance(tip.risk(p, 4 * p.bend))) continue
    if (found.some(other => Math.abs(points[other.at].s - p.s) < 7 * nib)) continue
    found.push({at, s: p.s, ...grip(random, {tip, nib}, pressure)})
    count--
  }
  return found.sort((a, b) => a.s - b.s)
}

// Takes so much of the nib off the paper, counted from one of its corners.
export const lift = (p, side, much) => { p.off[side] = Math.max(p.off[side], much) }

// How the nib sits on the paper at a point (tips/), and what the catch nearest
// by, jam, does to it. before is the point it comes from. Says how long the
// next step takes, given what it takes when nothing is in the way.
export function hold(p, cost, {tip, jam, nib, ...rest}) {
  tip.hold(p, {nib, ...rest})
  if (!jam) return cost
  const past = p.s - jam.s, after = past - jam.gap, near = past < 0 && past > -nib * 1.6 ? 1 + past / (nib * 1.6) : 0
  // A small jolt, and no slowing or leap in time: only a short stop (in move),
  // for a long one looked like lag.
  tip.caught(p, {jam: {...jam, force: jam.force * .4, gap: jam.gap * .35, thin: jam.thin * .3}, nib, near, past, after})
  return cost
}

// strokes: [{line: [[x, y], ...], flick}]. A flick leaves the paper at
// speed; otherwise the pen stops before it is lifted.
export function move(strokes, {tip, nib, random, noise, speed = 1, catches = 1, pressure = 1, steady = false}) {
  let time = 0, last = null
  return strokes.map(({line, flick = false}, n) => {
    const points = follow(line)
    aim(points)
    // Neither straight nor steady: a slow drift, and a slight unrest.
    const shift = n * 17.3 + 5
    for (const p of points) {
      const drift = steady ? 0 : .5 * noise(p.s / 24 + shift, 3.5) + .16 * noise(p.s / 5 + shift, 9.5)
      const [dx, dy] = [p.dx, p.dy]
      p.x -= dy * drift
      p.y += dx * drift
    }
    const caught = findCatches(points, {tip, nib, random, catches, pressure}), length = points.at(-1).s

    // Slow into a stroke and through a bend, quick along the open sweeps.
    const settle = Math.min(9, length * .3)
    let sum = 0
    for (const p of points) {
      const open = Math.min(1, (.022 / (p.bend + .004)) ** (1 / 3))
      const start = .22 + .78 * smooth(p.s / settle)
      const stop = flick ? 1 : .3 + .7 * smooth((length - p.s) / settle)
      p.pace = open * start * stop * (1 + .16 * noise(p.s / 30 + shift, 21.5))
      sum += STEP / p.pace
    }
    // A long stroke is made faster than a short one.
    const scale = 27 * length ** .6 / speed / sum
    if (last) {
      // Between strokes the pen is lifted, unless one goes on in the next.
      const far = Math.hypot(points[0].x - last.x, points[0].y - last.y)
      time += (far < nib * 1.2 ? 12 : 75 + 2.6 * far + random.between(0, 50)) / speed
    }
    const begin = time
    const first = random.chance(.7) ? 0 : 1, final = random.chance(.65) ? 1 : 0      // the sides it leaves
    const reach = random.between(.4, 1.3), tail = flick ? Math.min(random.between(3, 7), length / nib * .3) : Math.min(random.between(.25, .8) * tip.taper, length / nib * .3 + .5)

    let next = 0, before = null
    for (const p of points) {
      while (caught[next + 1] && p.s >= caught[next + 1].s) next++
      const jam = caught[next], past = jam ? p.s - jam.s : -Infinity
      const cost = hold(p, STEP / p.pace * scale, {tip, nib, noise, shift, pressure, first, reach, jam, before})
      lift(p, final, .97 * (1 - smooth((length - p.s) / (nib * tail))))
      if (past >= 0 && past < STEP) {
        jam.held = time
        time += jam.dwell * .3 / speed
        jam.t = time
        jam.point = p
      }
      p.t = time
      time += cost
      before = p
    }
    last = points.at(-1)
    return {points, flick, begin, end: time, length, catches: caught.filter(jam => jam.t !== undefined)}
  })
}
