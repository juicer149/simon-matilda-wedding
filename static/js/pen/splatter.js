// Ink thrown by a nib that lets go. Modelled on four moments filmed at 30
// frames a second (of films that are not kept here): the nib stands almost still for half a second,
// jumps, and everything lands within one frame. What the frames show, with
// the nib's width as the measure:
//   - the spray goes one or two ways, and some of it anywhere
//   - half of it lands within 4 nibs, a tenth beyond 8
//   - a mark is .1 wide; four in ten are streaks, up to 1.6 long, blunt and
//     broken, pointing away from the nib within some 10 degrees
//   - where the nib comes down there is a blot with a torn fringe
// Which ways, how much and how fine is up to the nib. Its spray() gives:
//   main, side   {way, spread} of the two lobes, in radians
//   share, split how much goes in each of them; the rest goes anywhere
//   from         how much of the nib it leaves from, 0 for the very tip
//   count        drops at least, and more by force
//   reach        [least, in a lobe, elsewhere] how far, in nibs
//   width        of a mark, in nibs
//   streaks,long how many in a lobe are streaks, and how long those are
//   blots, beads how often there is a blot where the nib comes down, and a
//                single fat drop to one side
import {clamp} from './random.js'
import {tipOf} from './tips/index.js'

const TAU = 2 * Math.PI
const CALM = .66         // how far it flies on this card, against the films

// One mark. Most are blunt and uneven; some have a tail towards the nib.
function drop(x, y, length, width, way, random) {
  const n = 6, tail = random.chance(.4), belly = tail ? random.between(.6, .9) : random.between(.3, .7)
  const one = [], other = [], sway = random.gauss() * width * .3
  for (let i = 0; i <= n; i++) {
    const t = i / n, near = t < belly ? t / belly : (1 - t) / (1 - belly)
    const profile = tail && t < belly ? .1 + .9 * near ** 1.6 : Math.max(0, near) ** .42
    const a = (t - .5) * length, bend = sway * Math.sin(t * 3.1)
    one.push([a, bend + width / 2 * profile * random.between(.6, 1.25)])
    other.unshift([a, bend - width / 2 * profile * random.between(.6, 1.25)])
  }
  const cos = Math.cos(way), sin = Math.sin(way)
  return [...one, ...other].map(([a, b]) => [x + a * cos - b * sin, y + a * sin + b * cos])
}

// Where the nib comes down again: an uneven blot, and thorns on the far side.
function blot(x, y, size, way, random) {
  const n = 13, lean = random() * TAU, long = random.between(1.1, 1.9)
  const body = Array.from({length: n}, (_, i) => {
    const a = i / n * TAU, r = size * random.between(.55, 1.2)
    const u = Math.cos(a) * r * long, v = Math.sin(a) * r
    return [x + u * Math.cos(lean) - v * Math.sin(lean), y + u * Math.sin(lean) + v * Math.cos(lean)]
  })
  const thorns = Array.from({length: 3 + Math.floor(random() * 4)}, () => {
    const a = way + random.gauss() * .55, length = size * random.between(1.4, 3.6)
    return drop(x + Math.cos(a) * length * .55, y + Math.sin(a) * length * .55, length, size * random.between(.25, .6), a + Math.PI, random)
  })
  return [body, ...thorns]
}

// {x, y}: the nib; dx, dy: the way it jumps; force from 0 to 1. Nothing lands
// in the clear space, [width, height] round the middle: a word stands there.
// Under pressure more is thrown, farther, and in bigger drops.
export function burst({x, y, dx, dy}, {tip = 'flat', nib, angle, force, amount, random, t, clear, pressure = 1, range = CALM * pressure ** .35}) {
  const out = [], forward = Math.atan2(dy, dx), spray = tipOf(tip).spray(random, {forward, angle, force}), {main, side, share, split} = spray
  const free = (px, py) => !clear || Math.abs(px) > clear[0] / 2 || Math.abs(py) > clear[1] / 2
  const add = (px, py, points) => { if (free(px, py)) out.push({t: t + Math.hypot(px - x, py - y) * .4, points}) }
  const count = Math.round((spray.count[0] + spray.count[1] * force) * amount * pressure ** .5 * random.between(.7, 1.3))

  for (let i = 0; i < count; i++) {
    const pick = random(), lobe = pick < share ? main : pick < share + split ? side : null
    const way = lobe ? lobe.way + random.gauss() * lobe.spread : random() * TAU, from = nib * random.between(-spray.from, spray.from)
    // Two throws added: seldom right beside the nib, seldom very far.
    const flown = -Math.log((1 - .97 * random()) * (1 - .97 * random())), reach = range * nib * (spray.reach[0] + (lobe ? spray.reach[1] : spray.reach[2]) * force ** .5 * flown)
    const px = x + Math.cos(angle) * from + Math.cos(way) * reach, py = y - Math.sin(angle) * from + Math.sin(way) * reach
    const heavy = random.chance(.07) ? random.between(1.8, 2.8) : 1
    const width = Math.max(.46, heavy * nib * spray.width * pressure ** .4 * Math.exp(.42 * random.gauss() - .18 * clamp(reach / nib / 8)))
    const streak = lobe && random.chance(spray.streaks), length = Math.min(1.6 * nib, width * (streak ? (2.6 + 3.4 * -Math.log(1 - .96 * random())) * spray.long : random.between(1, 2.4)))
    const lean = way + random.gauss() * .13
    add(px, py, drop(px, py, length, streak ? width : width * random.between(1, 1.5), lean, random))
    // A long streak is often broken, and goes on in the same line.
    if (streak && random.chance(.4)) {
      const on = length * random.between(.7, 1.1), rest = length * random.between(.2, .55)
      add(px, py, drop(px + Math.cos(lean) * on, py + Math.sin(lean) * on, rest, width * .8, lean, random))
    }
  }
  if (amount > .3) for (let n = 0, reach = nib * random.between(.2, .8); n < 2 && random.chance(spray.blots * (n ? .5 * force - .1 : .3 + .5 * force)); n++, reach += range * nib * random.between(2.5, 4.5)) {
    const px = x + Math.cos(main.way) * reach, py = y + Math.sin(main.way) * reach
    for (const part of blot(px, py, nib * pressure ** .4 * random.between(.13, .25) * (.6 + .6 * force) / (1 + n * .5), main.way, random)) add(px, py, part)
  }
  if (spray.beads && random.chance(spray.beads * (.4 + force) * Math.min(1, amount))) {
    const way = main.way + random.between(.8, 5.5), reach = range * nib * random.between(2, 5.5)
    add(x + Math.cos(way) * reach, y + Math.sin(way) * reach, bead({x: x + Math.cos(way) * reach, y: y + Math.sin(way) * reach}, {nib, random, pressure, size: .8}).points)
  }
  return out
}

// A bead where the pen rests before it is lifted.
export function bead({x, y, t}, {nib, random, pressure = 1, size = 1}) {
  const r = size * nib * pressure ** .6 * random.between(.16, .27), n = 11
  return {t, points: Array.from({length: n}, (_, i) => {
    const a = i / n * TAU, q = r * random.between(.84, 1.14)
    return [x + Math.cos(a) * q, y + Math.sin(a) * q]
  })}
}
