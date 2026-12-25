// A flat nib, as on a cut quill: an edge held at a set angle, so a line is
// broad across the edge and a hair along it. The edge is divided into lanes,
// and each lane gives ink or not: that is what splits, tears and roughens the
// line.
import {clamp, smooth} from '../random.js'
import {lift, PULL, pushed} from '../hand.js'
import {hull} from './outline.js'

const LANES = 15

// The parts of the edge that touch and give ink at a point, as pairs from -1
// to 1 along it.
function contact(p, noise, shift) {
  // Pressed hard, the tines part and the ink no longer bridges the slit: the
  // line runs in two tracks for as long as it lasts.
  const slit = smooth((p.load - 1.25) / 1.1) * (.55 + .9 * noise(p.s / 20 + shift, 97.5)), middle = .12 * noise(shift, 13.5) + .05 * noise(p.s / 12, 17.5)
  const flow = u => {
    // Dry lanes run far along the line; the grain of the paper only speckles.
    const dry = .36 + .5 * noise(u * 4.6 + shift, p.s / 38 + shift) + .3 * noise(p.x / 1.1 + 9, p.y / 1.1)
    if (p.torn) {
      // Each finger of ink lets go and takes hold again at its own place.
      const {at, force, key} = p.torn
      const from = .24 + .75 * noise(u * 5.3 + key, 77.5), to = .8 + .6 * noise(u * 5.3 + key, 91.5)
      if (at > from && at < to && noise(u * 3.1 + key, 63.5) < .25 + .5 * force) return -1
    }
    return p.ink - dry - (slit > 0 ? 3.4 * slit * clamp(1.5 - Math.abs(u - middle) / (.07 + .16 * slit)) : 0)
  }
  const reach = p.press * (1 + .05 * noise(p.s / 9 + shift, 61.5))
  const rough = u => (.05 + .13 * clamp(1.3 - p.ink)) * noise(p.x / 1.2 + u * 7, p.y / 1.2 + 31) + .055 * noise(p.s / 5, shift + 20 * u)
  const [offLow, offHigh] = p.off
  const low = -reach * (1 - 2 * offLow) + rough(-1), high = Math.max(low + .1, reach * (1 - 2 * offHigh) + rough(1))
  const runs = []
  let from = null, before = null
  for (let i = 0; i <= LANES; i++) {
    const u = low + (high - low) * i / LANES, ink = flow(u)
    const cross = () => u - (high - low) / LANES * ink / (ink - before)
    if (ink > 0 && from === null) from = i ? cross() : u
    if (ink <= 0 && from !== null) {
      runs.push([from, cross()])
      from = null
    }
    before = ink
  }
  if (from !== null) runs.push([from, high])
  return runs
}

export const flat = {
  usual: {nib: 5, angle: 40},
  often: 1,
  gap: [.35, .8],
  rest: {start: .3, end: .4, size: 1, out: .45},
  taper: 1,

  // Pulled without trouble; pushed, or turned sharply, its edge digs in.
  risk: (p, sharp) => .14 + .6 * pushed(p) + sharp,

  hold(p, {nib, noise, shift, pressure, first, reach}) {
    p.angle = .07 * noise(p.s / 40 + shift, 33.5)
    // Pulled towards the hand the tines spread, pushed away they close.
    const pull = p.dx * PULL[0] + p.dy * PULL[1]
    p.press = (.96 + .13 * pull) * (.8 + .2 * smooth(p.s / nib)) * (1 + .1 * noise(p.s / 18 + shift, 41.5))
    // The nib holds less and less ink, and gives less when it is quick.
    p.ink = 1.2 - .0007 * (p.spent ?? p.s) - .25 * p.pace + .22 * noise(p.s / 45 + shift, 55.5)
    // The weight of the hand here. Pressing hard tells most where the pen is
    // pulled; a light hand all but lets go of the paper where it is pushed.
    p.load = pressure ** (1 + .4 * pull * Math.sign(pressure - 1) + .25 * noise(p.s / 26 + shift, 83.5))
    p.press *= p.load ** (p.load > 1 ? .55 : .42)
    p.ink += p.load < 1 ? -.62 * (1 - p.load) : .12 * Math.min(1, p.load - 1)
    // It is set down on one corner, in a hairline.
    p.off = [0, 0]
    lift(p, first, .8 * (1 - smooth(.15 + p.s / (nib * reach))))
  },

  // near goes from 0 to 1 as it digs in; past is how far it is from there, and
  // after how far from where it came down again.
  caught(p, {jam: {force, gap, side, thin, at}, nib, near, past, after}) {
    const corner = side > 0 ? 1 : 0
    // It digs in on one corner, and the other comes off the paper.
    if (near) lift(p, corner, .6 * force * near ** 2)
    if (past > -.45 * gap && past < 1.4 * gap) p.torn = {at: past / gap, force, key: at * .37}
    if (after < 0) return
    const fade = Math.exp(-after / (nib * 1.5))
    p.press *= 1 + .34 * force * Math.exp(-after / (nib * .6))
    p.ink += .5 * fade
    if (after > nib * .6) lift(p, 1 - corner, .55 * thin * Math.exp(-(after - nib * .6) / (nib * 2.6)))
    p.x += -p.dy * side * nib * .16 * force * fade
    p.y += p.dx * side * nib * .16 * force * fade
    p.angle += .2 * side * force * fade
  },

  lay(points, {nib, angle, noise, shift = 0}) {
    const steps = []
    let before = null
    for (const p of points) {
      const turn = angle + p.angle, across = [Math.cos(turn) * nib / 2, -Math.sin(turn) * nib / 2]
      const thick = Math.max(.3, nib * .07) * p.load ** .5 * (.85 + .25 * noise(p.s / 7 + shift, 71.5))
      const back = [Math.sin(turn) * thick, Math.cos(turn) * thick]
      const corners = (q, [low, high]) => [[low, -1], [low, 1], [high, -1], [high, 1]].map(([u, v]) => [q.x + across[0] * u + back[0] * v, q.y + across[1] * u + back[1] * v])
      const runs = contact(p, noise, shift), pieces = []
      for (const run of runs) {
        const joined = before?.runs.filter(other => other[0] < run[1] && other[1] > run[0]) ?? []
        if (!joined.length) pieces.push(hull(corners(p, run)))
        for (const other of joined) pieces.push(hull([...corners(p, run), ...corners(before.p, [Math.max(other[0], run[0] - .25), Math.min(other[1], run[1] + .25)])]))
      }
      steps.push({t: p.t, pieces, wet: clamp(p.ink - .3 * p.pace)})
      before = {p, runs}
    }
    return steps
  },

  // Along the jump or along the edge, and from the whole edge, so that the
  // streaks lie side by side.
  spray(random, {forward, angle}) {
    const edge = -angle + (random.chance(.5) ? Math.PI : 0)
    const [first, second] = random.chance(.6) ? [forward, edge] : [edge, forward]
    return {
      main: {way: first + random.gauss() * .16, spread: random.between(.07, .2)}, share: .62,
      side: {way: second + random.gauss() * .25, spread: random.between(.1, .3)}, split: random.between(0, .3),
      from: .6, count: [8, 34], reach: [.5, 2.1, 1.5], width: .1, streaks: .5, long: 1, blots: 1, beads: 0,
    }
  },
}
