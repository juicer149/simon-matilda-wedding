// The same stroke another time. No hand does it twice alike: it goes a little
// askew from where the brush was set down, bends more or less, goes farther or
// not so far; and the brush is dipped, held and pressed otherwise. Little of
// that shows at the beginning and most at the end, where the paint runs out
// sooner or later. A thin line is drawn with care, and only its end wanders.
import {clamp, createRandom} from './../pen/random.js'
import {noise} from './chance.js'

const FAR = 160          // px: a longer stroke does not go more astray than this one
const FINE = 12          // the least parts a line is in, so that it can bend

const size = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1])
// How far each point is along a line, from 0 to 1, and how long the line is.
function along(line) {
  let far = 0
  const at = line.map((p, i) => i ? far += size(line[i - 1], p) : 0)
  return {length: far, at: at.map(s => far ? s / far : 0)}
}
function finer(line, length) {
  return line.flatMap((b, i) => {
    if (!i) return [b]
    const a = line[i - 1], parts = Math.max(1, Math.ceil(FINE * size(a, b) / length))
    return Array.from({length: parts}, (_, n) => b.map((value, k) => a[k] + (value - a[k]) * (n + 1) / parts))
  })
}

// varies says how much, from 0 to 1, and the seed how it goes this time. wide is
// the breadth of the brush. Gives the line, what is on the brush and how fast it
// goes, and how much harder it is pressed and how much it is turned, in degrees,
// a part t of the way along.
export function again({varies, seed, load, release}, line, wide) {
  const random = createRandom(seed + 77777), some = () => varies * clamp(random.gauss(), -1.8, 1.8), place = random.between(0, 64)
  const [aside, down, askew, bend, wave, longer, harder, turned, dipped, thirsty] = Array.from({length: 10}, some)
  const free = clamp((wide - 3) / 11, .12, 1), grows = t => free * (.25 + .75 * t) + (1 - free) * .35 * t ** 3
  const [[x0, y0]] = line, {length} = along(line), fine = length ? finer(line, length) : line, {at} = along(fine), most = Math.min(length, FAR), held = length ? most / length : 1, stretched = 1 + .1 * longer * free * held
  return {
    line: fine.map(([x, y, ...rest], i) => {
      const t = at[i], much = grows(t), a = .1 * askew * much * held, u = (x - x0) * stretched, v = (y - y0) * stretched
      const p = fine[Math.max(0, i - 1)], q = fine[Math.min(fine.length - 1, i + 1)], long = size(p, q) || 1
      const off = most * much * (.075 * bend * Math.sin(Math.PI * t) + .03 * wave * Math.sin(5 * t + place)) / long
      return [x0 + .08 * wide * aside + u * Math.cos(a) - v * Math.sin(a) - (q[1] - p[1]) * off, y0 + .08 * wide * down + u * Math.sin(a) + v * Math.cos(a) + (q[0] - p[0]) * off, ...rest]
    }),
    load: load * Math.exp(.22 * dipped),
    release: release * Math.exp(.45 * thirsty),
    harder: t => Math.exp(free * .12 * harder + .35 * varies * grows(t) * noise(2.2 * t + place, 5.5)),
    turned: t => 16 * turned * (.4 + .6 * t),
  }
}
