// Paint shaken or knocked off the hair: drops that land around the line and never
// touched the brush. Most are fine and some are large, as when a sheet of water breaks up,
// and the large ones do not get far. Each lies where it fell, a small pool with an edge
// of its own, or a soft spot if the paper is wet.
import {clamp} from './../pen/random.js'

const MANY = 18          // drops for every spatter of line, with an ordinary load
const LEAST = .3         // px, half of the smallest drop that shows

// line is the way the brush was held over, spatter how far from it the drops get, wide
// the breadth of the brush: the more it holds the larger they are. Gives them as points,
// each a brush of its own that was only there.
export function drops({spatter, load, pigment, flick, into}, line, wide, random) {
  const ways = line.slice(1).map((b, i) => Math.hypot(b[0] - line[i][0], b[1] - line[i][1])), length = ways.reduce((sum, long) => sum + long, 0)
  const at = s => {
    let i = 0
    while (i < ways.length - 1 && s > ways[i]) s -= ways[i++]
    const [x, y] = line[i], [u, v] = line[i + 1] ?? line[i], t = clamp(s / (ways[i] || 1))
    return [x + (u - x) * t, y + (v - y) * t, (u - x) / (ways[i] || 1), (v - y) / (ways[i] || 1)]
  }
  return Array.from({length: Math.max(1, Math.round(MANY * load * (1 + length / spatter)))}, () => {
    const [x, y, dx, dy] = at(length * random()), way = 2 * Math.PI * random(), far = clamp(.45 * Math.abs(random.gauss()))
    const half = clamp((.2 + .035 * wide) * Math.exp(.62 * random.gauss()) * (1.25 - .6 * far), LEAST, .3 * wide)
    // Thrown while the hand moves they land aslant, and get a tail the way they went.
    const aslant = flick ? random.between(.6, 2.2) : .1, out = [Math.cos(way) + 2 * dx, Math.sin(way) + 2 * dy], size = Math.hypot(...out) || 1
    return {
      x: x + spatter * far * Math.cos(way), y: y + spatter * far * Math.sin(way), tx: out[0] / size, ty: out[1] / size, dx: 1, dy: 0, half, away: Math.max(.1, aslant * half), off: 0,
      dry: 0, sharp: 0, much: pigment * random.between(.55, 1.1), turn: into && random.chance(.5) ? 1 : 0, s: 0,
    }
  })
}
