// What the brush does under the hand: from the line somebody meant to paint to
// where its belly and its tip are at every step, how far the hair has spread,
// and what it leaves.
//
// The belly follows the line. The tip lies behind and is dragged along, as a
// trailer is: in a bend it cuts the corner, and where the brush is set down it
// stays, so a stroke begins in a point. The more the brush leans, the more the
// tip keeps the way it is held instead, and a stroke across that way becomes
// as broad as the hair is long.
import {clamp, createRandom, smooth} from './../pen/random.js'
import {move, STEP} from './../pen/hand.js'
import {again} from './again.js'
import {noise as table} from './chance.js'
import {KINDS} from './kinds.js'
import {drops as spatters} from './spatter.js'

// What the pen's hand asks of a tip. Hair never catches.
const HAIR = {often: 0, taper: 1, risk: () => 0, hold(p) { p.off = [0, 0] }, caught() {}}
const AWAY = .55         // how far behind the belly the tip lies, of the hair

// A recorded line is [x, y, ms, pressed, ...]: a few samples of a real hand.
// Gives a smooth curve through them, evened out where they lie close.
function curve(samples) {
  const far = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1])
  const even = samples.map((p, i) => {
    const a = samples[i - 1], b = samples[i + 1]
    if (!a || !b) return p
    const much = .5 * clamp(1.5 - Math.max(far(a, p), far(p, b)) / 9)
    return [0, 1].map(k => p[k] + much * ((a[k] + b[k]) / 2 - p[k])).concat(p.slice(2))
  })
  const out = [even[0]]
  for (let i = 1; i < even.length; i++) {
    const a = even[i - 1], b = even[i], z = even[i - 2] ?? a, c = even[i + 1] ?? b, many = Math.ceil(far(a, b) / 1.5)
    for (let n = 1; n <= many; n++) {
      const t = n / many, tt = t * t, ttt = tt * t
      const at = k => .5 * (2 * a[k] + (b[k] - z[k]) * t + (2 * z[k] - 5 * a[k] + 4 * b[k] - c[k]) * tt + (3 * a[k] - z[k] - 3 * b[k] + c[k]) * ttt)
      out.push([at(0), at(1), ...a.slice(2).map((value, k) => value + ((b[k + 2] ?? value) - value) * t)])
    }
  }
  return out
}

// A value given at even steps along a line, at t from 0 to 1.
export function along(list, t) {
  const at = clamp(t) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(at))
  return list.length < 2 ? list[0] : list[i] + (list[i + 1] - list[i]) * smooth(at - i)
}

// What the points of a recorded line carry, by the way they lie along it.
function carry(points, line) {
  let i = 1, passed = 0
  const size = n => Math.hypot(line[n][0] - line[n - 1][0], line[n][1] - line[n - 1][1])
  for (const p of points) {
    while (i < line.length - 1 && passed + size(i) < p.s) passed += size(i++)
    const t = clamp((p.s - passed) / (size(i) || 1)), a = line[i - 1], b = line[i], at = k => a[k] === undefined || b[k] === undefined ? undefined : a[k] + (b[k] - a[k]) * t
    p.t = at(2) - line[0][2]
    p.pressed = at(3)
    p.lean = at(4)
    p.held = b[5]
  }
}

// One stroke with all of its settings, see brush.js.
export function travel(stroke) {
  const {brush, size, pressure, lean, water, speed, flick, lift, seed} = stroke, kind = KINDS[brush], pigment = lift ? 1 : stroke.pigment
  const random = createRandom(seed), place = [64 * random(), 64 * random()], noise = (x, y) => table(x + place[0], y + place[1])
  const wide = kind.wide(size), slow = Math.max(wide, 12), hair = wide * kind.long, fine = kind.fine(size)
  // How it is held, in radians; the hand may roll it between the fingers.
  const angles = [stroke.angle].flat(), rolled = stroke.twist / 100, turn = angles[0] * Math.PI / 180, turned = (s, length) => (along(angles, s / length) + rolled * s) * Math.PI / 180
  let {line} = stroke
  const recorded = line[0].length > 2
  if (recorded) line = curve(line)
  if (stroke.spatter && !lift) {
    const points = spatters(stroke, line, wide, random)
    return {points, place, drops: [], fork: false, wide: Math.min(wide, 2 * Math.max(...points.map(p => p.half))), kind: KINDS.round, dab: true}
  }
  const [x0, y0] = line[0], reaches = Math.max(...line.map(([x, y]) => Math.hypot(x - x0, y - y0)))
  // A touch: the tip is set down and the belly laid after it, away from it.
  const touch = reaches < Math.max(.25 * wide, STEP), pad = lift === 'blot', dab = touch && !!(stroke.dab || pad)
  // Or a dab, straight down: the belly at once, right there, and the tip only
  // shows beside it if the brush leans.
  const press = dab ? [1, 1].fill(Math.max(...stroke.press ?? [1])) : stroke.press
  if (dab) {
    const [, , , , , way = turn] = line[0], far = Math.max(.4, .1 * wide), x = far * Math.cos(way), y = far * Math.sin(way)
    line = [[x0 + x, y0 + y, ...line[0].slice(2)], [x0 - x, y0 - y, ...line.at(-1).slice(2)]]
  } else if (touch) {
    const [, , , pressed = .5, , way = turn] = line[0], long = (kind.edge ? .3 : .55) * hair * Math.min(1.1, .35 + 1.3 * pressure * pressed), on = [x0 - long * Math.cos(way), y0 - long * Math.sin(way)]
    line = [[x0, y0, ...line[0].slice(2)], [...on, ...line.at(-1).slice(2)]]
  }
  const now = stroke.varies ? again(stroke, line, wide) : null, {load, release} = now ?? stroke
  if (now) line = now.line
  const [{points, length}] = move([{line, flick}], {tip: HAIR, nib: Math.max(2, wide), random, noise, catches: 0, steady: recorded, speed: .7})
  if (recorded) carry(points, line)
  if (recorded) pace(points, wide)

  // Down in no time; up again over a longer way if it leaves in haste.
  const down = Math.min((kind.edge ? .02 : .5) * wide, .3 * length), up = flick ? Math.min(3.2 * wide, .45 * length) : Math.min(.3 * wide, .2 * length)
  const holds = kind.holds * wide * wide, quick = .5 + speed
  // Pressed from the very start it is laid down on its belly, and the stroke
  // begins round.
  const laid = press ? clamp(1.6 * press[0] * pressure - .5) : 0
  let open = 0, tip = null, used = 0, before = null, rush = null
  const gather = (from, to) => from + (to - from) * (1 - Math.exp(-STEP / wide / (to > from ? kind.open : kind.close)))
  for (const p of points) {
    const {s} = p, left = length - s, haste = dab ? .3 : clamp(p.pace * quick, .05, 2)
    let weight = pressure * (p.pressed === undefined ? 1 : (2 * p.pressed) ** 1.1)
    weight *= press ? along(press, s / length) : p.pressed === undefined ? Math.min(1, s / down) * (flick ? clamp(left / up) ** 1.2 : .55 + .45 * smooth(left / up)) : 1
    if (now) weight *= now.harder(s / length)
    weight *= 1 + .14 * noise(s / (1.3 * wide), 3.5) + .05 * noise(s / 4, 9.5)
    // It gathers slowly, but not when it is no longer on the paper.
    open = p === points[0] ? (press && !kind.edge ? laid * .62 : .1) * weight : Math.min(gather(open, .62 * weight), .04 * Math.min(1, 5 * weight) + 1.5 * weight)
    // Half of how broad it lies, and how much of the hair is on the paper.
    let half = fine + (wide * kind.spread / 2 - fine) * clamp(open, 0, 1.15) ** .9 * (1.04 - .08 * haste), lies = Math.max(1.6 * half, hair * clamp(open, 0, 1.1) ** .55)

    // The tip is dragged after the belly, and pulled towards where it is held.
    const held = (p.held === undefined ? turned(s, length) : p.held + rolled * s * Math.PI / 180) + (now ? now.turned(s / length) * Math.PI / 180 : 0), much = p.lean ?? lean
    const way = [-p.dx, -p.dy]
    if (!tip) tip = [way[0] * (1 - much) + Math.cos(held) * much, way[1] * (1 - much) + Math.sin(held) * much]
    else {
      const behind = Math.max(1.2, .8 * before.away)
      tip = [before.x + tip[0] * behind - p.x, before.y + tip[1] * behind - p.y]
      const far = Math.hypot(...tip) || 1, pull = 1 - Math.exp(-STEP * 6 * much ** 2 / wide)
      tip = [tip[0] / far + (Math.cos(held) - tip[0] / far) * pull, tip[1] / far + (Math.sin(held) - tip[1] / far) * pull]
    }
    const size = Math.hypot(...tip) || 1
    tip = [tip[0] / size, tip[1] / size]
    // It has not gone farther than it has gone: at first the tip is where it
    // was set down. Unless it is laid down on its side, all of it at once.
    p.away = Math.min(AWAY * lies, s + .4 * half + fine + 2 * clamp(2 * laid) * clamp(1.4 * much - .3) * lies)
    p.half = Math.min(half, fine + .62 * p.away + laid * half)
    if (kind.edge) {
      const drift = .1 * noise(s / (3 * wide), 55.5)
      // An edge touches with all of its breadth, or not at all.
      p.half = wide / 2 * clamp(weight * 6) * (.92 + .1 * open)
      p.away = Math.max(fine, hair * clamp(open) * .5)
      tip = [Math.cos(held + drift), Math.sin(held + drift)]
    }
    // A wad of paper has no tip.
    if (pad) {
      p.half = .6 * wide * clamp(weight * 1.2, .1, 1.2)
      p.away = .1
    }
    p.tx = tip[0]
    p.ty = tip[1]
    // The two sides of the hair do not spread alike.
    const one = 1 + .07 * noise(s / wide / .9, 61.5), other = 1 + .07 * noise(s / wide / .9, 71.5)
    p.off = p.half * (one - other) / 2
    p.half *= (one + other) / 2

    // What is on the brush, and what it leaves: strong colour first and more
    // and more water, until there is not enough of either.
    used += release * 2 * p.half * STEP * (1.15 - .3 * clamp(haste))
    const rest = 1 - used / holds / Math.max(.05, load)
    // Hair that has parted does not close at once when the hand slows down.
    rush = rush === null ? haste : Math.max(haste, rush + (haste - rush) * Math.min(1, STEP / wide / 1.5))
    p.dry = clamp(.75 - 1.5 * load) + clamp(.7 - 2.4 * rest) + .9 * clamp(rush - .75) * clamp(1.5 - water) + .55 * clamp(.4 - water) * (.5 + rush)
    // On its side, and lightly, it only touches the hills of the paper.
    p.dry += .6 * much * clamp(.7 - weight) * clamp(1.1 - water)
    p.much = pigment * (.13 + 1.05 * Math.exp(-1.9 * (1 - rest))) * (.45 + .55 * Math.min(1.3, load)) * (1 + .2 * noise(s / slow / 3, 21.5) + .05 * noise(s / slow / .7, 25.5)) * (1.1 - .2 * clamp(rush))
    // It runs down to the point of the hair, so the thinnest lines get the most.
    p.much *= 1 + .75 * Math.exp(-p.half / 2.5)
    if (stroke.strength) p.much *= along(stroke.strength, s / length)
    p.turn = clamp(smooth(s / length) + .4 * noise(s / wide / 2.5, 33.5) * smooth(4 * s / length))
    // Which side is the tip's own. That one is sharp; the other is drawn by
    // the heel, and rough.
    p.sharp = clamp(1.8 * (p.dx * p.ty - p.dy * p.tx), -1, 1) + .7 * noise(s / wide / 4, 81.5)
    before = p
  }

  // Lifted faster than the hair can follow, it leaves no point but a round end.
  const back = points.at(-1 - Math.min(points.length - 1, Math.round(.7 * wide / STEP))).half
  if (!touch && !kind.edge && !flick && back > .55 * Math.max(...points.map(p => p.half))) while (points.length > 8 && points.at(-1).half < .4 * back && length - points.at(-1).s < .4 * wide && points.at(-1).half < .5 * points.at(-1 - Math.min(points.length - 1, Math.round(.4 * wide / STEP))).half) points.pop()

  // Paint gathers where the brush is lifted, now and then where it was set
  // down, and where a hand has rested. Not on the way.
  const last = points.length - 1, drops = [], drop = (at, much, size) => much > .12 && drops.push({at, much, size, off: random.between(-.45, .45)})
  drop(touch ? Math.round(last * random.between(.2, .5)) : last, (.3 + water) * (flick ? .3 : 1) * random.between(-.3, 1), random.between(.4, .7))
  if (random.chance(.22)) drop(Math.round(Math.min(.25 * length, .5 * wide) / STEP), (.3 + water) * random.between(.2, .8), random.between(.4, .6))
  if (recorded) points.forEach((p, i) => { if (p.rest) drop(i, p.rest * (.3 + water), .6) })
  // Lifted off, the hair may part, and leaves two points with paper between.
  const from = length - wide * random.between(.35, .8), ends = points[last].half / Math.max(...points.map(p => p.half))
  const fork = !touch && !kind.edge && wide > 9 && ends < .75 && from > 0 && random.chance(.1 + .1 * stroke.varies) && {from, off: random.between(-.3, .3), wide: random.between(.08, .22)}
  return {points, place, drops, fork, wide, kind, dab}
}

// How fast a real hand was, against how fast hands are, and where it stopped.
function pace(points, wide) {
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 4)], b = points[Math.min(points.length - 1, i + 4)], ms = Math.max(1, b.t - a.t)
    p.pace = clamp((b.s - a.s) / ms / .35, .05, 1.8)
    const next = points[i + 1]
    if (next && next.t - p.t > 160) p.rest = clamp((next.t - p.t) / 700)
  })
}
