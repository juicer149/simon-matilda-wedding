// A pointed nib: two tines that meet in a tip. Untouched they leave a
// hairline. Pressed, on the way down, they spread, and the ink that hangs
// between them fills a swell; let go, they close again. What the films show
// (eight catches in seven films):
//   - a swell is four to seven hairlines broad, and tapers at both ends: the
//     weight comes after the turn at the top and is gone before the next one
//   - it never catches on the way down. It does going up, and to the left at
//     the bottom of a bowl: wherever it is pushed towards its own tip
//   - it stands with the tines apart for a tenth to half a second, then jumps
//     and leaves a gap; one narrow sheaf of streaks goes along with the jump,
//     fine drops land all round, and a single fat one off to some side
// How much is thrown is held back here. In the films it is as much as from
// the flat nib, only finer.
import {clamp, smooth} from '../random.js'
import {lift, pushed, STEP} from '../hand.js'
import {hull} from './outline.js'

const HAIR = .085        // half a hairline, in nibs
const OPEN = .8          // how far the tines spread, in nibs, from a usual hand
// The tip of a tine, as round as its size needs.
const disc = n => Array.from({length: n}, (_, i) => [Math.cos((i + .5) * 2 * Math.PI / n), Math.sin((i + .5) * 2 * Math.PI / n)])
const FINE = disc(6), ROUND = disc(10)

export const pointed = {
  usual: {nib: 5, angle: 0},
  often: .5,
  gap: [.45, .9],
  rest: {start: .16, end: .5, size: .85, out: 0},
  taper: 3.5,

  risk: (p, sharp) => (.03 + 1.4 * pushed(p) ** 1.3 + .7 * sharp) * clamp(1 - 2.5 * p.dy),

  hold(p, {nib, noise, shift, pressure, first, reach, before}) {
    p.angle = .06 * noise(p.s / 40 + shift, 33.5)
    p.press = 1
    p.load = pressure ** (1 + .25 * noise(p.s / 26 + shift, 83.5))
    // The hand leans on it going down, more when it takes its time, and thinks
    // ahead. Leaning hard spreads the tines a little whichever way it goes.
    const down = smooth((Math.min(p.dy, p.soon) - .1) / .95) ** 1.2
    const lean = clamp(1.25 - .4 * p.pace, .5, 1.15) * p.load ** (p.load > 1 ? .8 : 1.7) * (1 + .12 * noise(p.s / 22 + shift, 41.5))
    const want = down * lean + .3 * clamp(p.load - 1.1) * (1 - pushed(p)) + .09 * (1 + noise(p.s / 34 + shift, 47.5))
    // Neither the hand nor the steel gives at once: it takes some way to spread
    // the tines, and less to let them close.
    const follow = (from, to) => from + (to - from) * (1 - Math.exp(-STEP / nib / (to > from ? 1.1 : .5)))
    p.lean = follow(before?.lean ?? 0, want)
    p.open = follow(before?.open ?? 0, p.lean)
    p.wide = p.open
    p.ink = 1.12 - .0005 * (p.spent ?? p.s) - .42 * p.pace * (1 - clamp(p.open)) + .2 * noise(p.s / 45 + shift, 55.5) + .35 * clamp(p.open)
    if (p.load < 1) p.ink -= .5 * (1 - p.load)
    p.off = [0, 0]
    lift(p, first, .7 * (1 - smooth(.2 + p.s / (nib * reach))))
  },

  // While it stands it writes on; then a gap, and a small swell where the
  // tines come down apart.
  caught(p, {jam: {force, gap, side, thin}, nib, past, after}) {
    p.bare = past > .06 * gap && past < gap * (.72 + .3 * thin)
    if (after < 0) return
    const fade = Math.exp(-after / (nib * 1.2))
    p.wide += .42 * force * Math.exp(-after / (nib * .4))
    p.ink += .5 * fade
    p.x += -p.dy * side * nib * .12 * force * fade
    p.y += p.dx * side * nib * .12 * force * fade
  },

  lay(points, {nib, angle, noise, shift = 0}) {
    const steps = []
    let before = null
    for (const p of points) {
      const turn = angle + p.angle, across = [Math.cos(turn), -Math.sin(turn)], off = Math.max(...p.off)
      // With little ink the hairline thins, and now and then it skips over a
      // hollow in the paper.
      const short = clamp(.75 - p.ink + .3 * noise(p.s / 11 + shift, 97.5)), thin = 1 - .55 * short
      const dry = short > .62 && noise(p.x / 1.8 + 9, p.y / 1.8) > .15
      // Two tines, and the grain of the paper along the edge of the ink.
      const tine = Math.max(.36, nib * HAIR) * p.load ** .3 * (1 - .68 * off)
      const half = nib * OPEN / 2 * p.press * p.wide * (1 - off)
      const tines = [-1, 1].map(side => {
        const grain = noise(p.x / 2 + side * 9, p.y / 2 + 31), far = half * (1 + .08 * noise(p.s / 13, shift + 20 * side) + .05 * grain)
        return [p.x + across[0] * side * far, p.y + across[1] * side * far, tine * thin * (1 + .12 * grain)]
      })
      // Under a heavy hand the ink no longer bridges the tines: an eye opens
      // in the line, and each of them draws its own.
      const eye = .92 * smooth((p.load * p.wide - 2.4 - 1.5 * noise(p.s / 26 + shift, 13.5)) / .9)
      const inner = ([x, y, r]) => [p.x + (x - p.x) * eye, p.y + (y - p.y) * eye, .8 * r]
      const marks = p.bare || dry ? [] : eye > .02 && half > tine ? tines.map(one => [one, inner(one)]) : [tines], pieces = []
      const round = some => some.flatMap(([x, y, r]) => (r < .5 ? FINE : ROUND).map(([u, v]) => [x + u * r, y + v * r]))
      marks.forEach((mark, i) => {
        const last = before?.marks, joined = !last?.length ? [] : marks.length === 2 && last.length === 2 ? last[i] : marks.length === 2 ? [last[0][i]] : last.flat()
        pieces.push(hull(round([...mark, ...joined])))
      })
      steps.push({t: p.t, pieces, wet: clamp(p.ink - .35 + .5 * clamp(p.wide))})
      before = {marks}
    }
    return steps
  },

  // From the very tip, along with the jump.
  spray(random, {forward}) {
    const aside = forward + (random.chance(.5) ? 1 : -1) * random.between(.9, 2.2)
    return {
      main: {way: forward + random.gauss() * .2, spread: random.between(.03, .1)}, share: .5,
      side: {way: aside, spread: random.between(.2, .45)}, split: random.between(.08, .22),
      from: 0, count: [4, 12], reach: [.5, 2.2, 1.7], width: .115, streaks: .72, long: 1.35, blots: .45, beads: .5,
    }
  },
}
