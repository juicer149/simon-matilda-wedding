// Water on the paper, and what it carries. A coarse grid, a cell to a px or
// more, since what has run is soft; the sharp things are kept in pixels by the
// wash (wash.js).
//
// Water goes from where there is much to where there is less, the easier the
// wetter it is there, and never out on dry paper. It takes the paint along. So
// a wet stroke gets a halo on wet paper and a sharp edge on dry; and where more
// water runs into what has begun to dry, it pushes the paint before it and
// leaves it in a jagged front.
import {deepIn, SHEETS} from './paper.js'

const CARRIES = .9                     // of the paint, when all of the water goes
const UPRIGHT = 1 / 3                  // what a board that stands straight up adds, see slope()
const EVEN = .4, FEELS = .08           // how easily water runs on the whole, and how much
                                       // it feels the paper when it runs down the board

export const LEAST = .05                      // of a cell that is wet, that can hold anything
const BEAD = .6, STIFF = 3             // how deep water stands easily, and how much it resists more
const FULL = 2.1                       // how much paint there is room for, on paper that is all wet
const AGAIN = 40                       // steps before the paper is felt anew, as there gets less water

// How the board leans, as what it adds to the difference between the water in a
// cell and in the next one, across and down. 1 is about the water that a wet
// brush leaves: at 20 degrees (.11) it comes to rest when every cell holds a
// ninth of that more than the one above it. It goes with the sine of how much
// the board leans, as the weight of the water does.
export function slope({way = 90, much = 0}) {
  const steep = UPRIGHT * Math.sin(much * Math.PI / 180), turn = way * Math.PI / 180
  return [steep * Math.cos(turn), steep * Math.sin(turn)]
}

// A box in px: [left, top, right, bottom]. The cells lie at the same places on
// the paper for every box. In haste it takes longer and fewer steps. sheet is the paper
// (paper.js) and larger how many times its size: the deeper its hollows the more the water has to find its way through
// them, and the more it drinks the sooner there is less water on top of it.
export function pond([x0, y0, x1, y1], cell, sheet, larger = 1, haste = 1) {
  const {tooth, drinks} = SHEETS[sheet], deepAt = deepIn(sheet, larger), uneven = 1.12 * tooth, over = .35 + tooth, thirst = drinks / .6
  const left = Math.floor(x0 / cell) - 1, top = Math.floor(y0 / cell) - 1, w = Math.ceil(x1 / cell) + 2 - left, h = Math.ceil(y1 / cell) + 2 - top, size = w * h
  // How much of a cell is wet paper, the water on it, how many times that is as deep
  // as if all of the cell was wet, how long and deep it has stood there, and how
  // easily it runs.
  const paper = new Float32Array(size), water = new Float32Array(size), deep = new Float32Array(size), stood = new Float32Array(size), eases = new Float32Array(size), paints = new Map()
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) {
    const u = (x + left + .5) * cell, v = (y + top + .5) * cell
    eases[k] = Math.min(1, Math.max(.08, .62 + uneven * (deepAt(u, v) + .6 * deepAt(u * .23 + 40, v * .23))))
  }
  // Of every paint, what is still in the water and what has sunk into the paper.
  // sinks is how easily it does that, and goes how far it gets by itself.
  const paint = (key, sinks = 1, goes = 1) => {
    if (!paints.has(key)) paints.set(key, {loose: new Float32Array(size), sunk: new Float32Array(size), sinks, goes})
    return paints.get(key)
  }

  // Neighbours that water can go between, first the one of the two, and how
  // easily: across and down, each in two turns that share no cell. By itself it
  // finds its way through the hollows of the paper (free). Down the board its
  // weight takes all of it along, over them (falls), or it would lie in spots.
  const turns = [[1, 0], [1, 1], [w, 0], [w, 1]].map(([step, odd]) => ({step, odd, many: 0, cells: new Int32Array(size >> 1), free: new Float32Array(size >> 1), falls: new Float32Array(size >> 1), door: new Float32Array(size >> 1)}))
  let wet = new Int32Array(size), many = 0
  function find() {
    many = 0
    for (let k = 0; k < size; k++) {
      deep[k] = paper[k] > .004 ? 1 / Math.max(LEAST, Math.min(1, paper[k])) : 0
      if (deep[k] || water[k]) wet[many++] = k
    }
    // Water that stands over the hills does not feel the paper under it.
    const open = eases.map((ease, k) => Math.min(1, paper[k]) * (ease + (1 - ease) * .85 * Math.max(0, Math.min(1, water[k] * deep[k] - over))))
    for (const turn of turns) {
      const {step, odd, cells, free, falls, door} = turn, across = step === 1
      let many = 0
      for (let y = across ? 0 : odd; y < (across ? h : h - 1); y += across ? 1 : 2) for (let k = y * w + (across ? odd : 0), end = y * w + (across ? w - 1 : w); k < end; k += across ? 2 : 1) {
        const both = open[k] * open[k + step]
        if (both > .004) {
          const even = EVEN * Math.min(1, paper[k]) * Math.min(1, paper[k + step])
          cells[many] = k
          door[many] = Math.min(1, paper[k], paper[k + step])
          falls[many] = even + FEELS * (both - even)
          free[many++] = both
        }
      }
      turn.many = many
    }
  }

  // Lets it run for some time, while it dries. mixes is how much the paint
  // goes by itself, without any water going the same way; sinks how much of it
  // stays where it is, each time, most at once: that is why there is a dark
  // middle in a halo. lifts is how much of that new water loosens again. leans
  // is the slope() of the board, and all of it runs more that way. rings is how much
  // faster it dries along an edge: more water comes there instead, and leaves its paint.
  function run(times, {mixes, dries, sinks = 0, lifts = 0, rings = 0, leans: [across, down]}) {
    dries **= haste * (.7 + .3 * thirst)
    // How much of the water is left in each cell after a step.
    const stays = rings ? shores(paper, w, 1 - (1 - rings * (.6 + .4 * thirst)) ** haste).map(goes => dries * (1 - goes)) : new Float32Array(size).fill(dries)
    sinks *= haste * thirst
    lifts = Math.min(1, lifts * haste)
    // Fewer steps, and larger ones by the root of that.
    const more = Math.sqrt(haste)
    const carried = [...paints.values()].filter(({still}) => !still)
    for (let n = 0, felt = -AGAIN; n < times; n += haste) {
      if (n - felt >= AGAIN) { find(); felt = n }
      for (const turn of turns) flow(turn, water, deep, carried, .4 * mixes, more * (turn.step === 1 ? across : down))
      dry(wet, many, water, stays, deep, stood, haste)
      const settles = Math.min(1, sinks * (1 + 7 * Math.exp(-n / 5)))
      if (sinks || lifts) for (const paint of carried) sink(wet, many, paint, water, deep, settles * paint.sinks, lifts)
    }
  }
  return {left, top, w, h, cell, paper, water, deep, stood, paints, paint, find, run}
}

// How much of the water goes at once beside dry paper.
function shores(paper, w, rings) {
  const out = new Float32Array(paper.length)
  for (let k = w; k < paper.length - w; k++) if (paper[k] > .1) out[k] = rings * Math.min(1, 4 - Math.min(1, paper[k - 1]) - Math.min(1, paper[k + 1]) - Math.min(1, paper[k - w]) - Math.min(1, paper[k + w]))
  return out
}
// Dries the same share of it everywhere. In truth as much goes everywhere, and what is thin
// is dry first; but on a grid this coarse every row that is laid then shows as a shore.
function dry(wet, many, water, stays, deep, stood, haste) {
  for (let i = 0; i < many; i++) {
    const k = wet[i], much = water[k]
    stood[k] += haste * much * deep[k]
    water[k] = much * stays[k]
  }
}
function sink(wet, many, {loose, sunk}, water, deep, sinks, lifts) {
  for (let i = 0; i < many; i++) {
    const k = wet[i], goes = sinks * loose[k] - lifts * Math.min(1, Math.max(0, water[k] * deep[k] - .3)) * sunk[k]
    loose[k] -= goes
    sunk[k] += goes
  }
}

// A bead stands up by its own skin, but not as high as one likes: the higher it is, the
// more it wants to get broader instead.
const bulge = deep => deep > BEAD ? STIFF * (deep - BEAD) : 0

// How much runs down the board where it is so deep. A thin film clings to the paper and
// hardly moves, so what drains leaves a paler and paler tone and no front.
const thick = deep => Math.min(3, .3 * deep + 1.9 * deep * deep)

// One turn of it. What evens out is how deep the water is, and how strong the paint: a
// cell at the edge, that is only partly on wet paper, holds as much less of both.
// Water that goes takes its share of the paint, and where it is wet the paint evens out
// besides. The more paint there is in a place, the less room for more: it settles beside
// it instead, so a rim gets broader and not blacker.
const room = crowd => crowd > FULL ? (FULL / crowd) ** 6 : 1
function flow({step, many, cells, free, falls, door}, water, deep, carried, mixes, slope) {
  const one = carried[0]?.loose, two = carried[1]?.loose, far = carried[0]?.goes, near = carried[1]?.goes
  for (let i = 0; i < many; i++) {
    const a = cells[i], b = a + step, da = deep[a], db = deep[b], here = water[a] * da, there = water[b] * db, both = here + there
    if (both < .02) continue
    // Never more than makes the two alike, or it would sway back and forth.
    const more = here - there, most = door[i] * more, wants = free[i] * (more + bulge(here) - bulge(there)), evens = Math.abs(wants) < Math.abs(most) ? wants : most
    const goes = .5 * ((both < 1.25 ? .8 * both : 1) * evens + thick(slope > 0 ? here : there) * falls[i] * slope), down = goes > 0, from = down ? a : b, to = down ? b : a, lies = water[from], df = down ? da : db, dt = down ? db : da
    const much = Math.min(down ? goes : -goes, .5 * lies), share = CARRIES * much / (lies + 1e-6), blend = door[i] * Math.min(.45, mixes * (.2 + .8 * free[i]) * both)
    water[from] = lies - much
    water[to] += much
    if (one) {
      const p = one[from], q = one[to], moved = share * p * room(q * dt) + far * blend * (p * df - q * dt)
      one[from] = p - moved
      one[to] = q + moved
    }
    if (two) {
      const p = two[from], q = two[to], moved = share * p * room(q * dt) + near * blend * (p * df - q * dt)
      two[from] = p - moved
      two[to] = q + moved
    }
    for (let j = 2; j < carried.length; j++) {
      const {loose, goes} = carried[j], moved = share * loose[from] * room(loose[to] * dt) + goes * blend * (loose[from] * df - loose[to] * dt)
      loose[from] -= moved
      loose[to] += moved
    }
  }
}

// On a steep board so much runs at a time that every other row of cells can come out with
// more than the ones beside it. That is the grid and not the water, so where paint goes
// up and down from cell to cell along the slope, and only there, it is evened out.
export function unrow(field, {w, h, paper}, leans) {
  const out = field.slice()
  leans.forEach((lean, n) => {
    if (Math.abs(lean) < .02) return
    const step = n ? w : 1, from = field.slice()
    for (let y = n ? 1 : 0; y < h - (n ? 2 : 0); y++) for (let x = n ? 0 : 1, k = y * w + x; x < w - (n ? 0 : 2); x++, k++) {
      if (Math.min(paper[k - step], paper[k], paper[k + step], paper[k + 2 * step]) < .2) continue
      const goes = from[k] - from[k + step], turns = Math.min((from[k] - from[k - step]) * Math.sign(goes), (from[k + 2 * step] - from[k + step]) * Math.sign(goes))
      if (turns <= 0) continue
      const much = .25 * goes
      out[k] -= much
      out[k + step] += much
    }
    field = out
  })
  return out
}

// Which way the paint on the grid gets stronger, and how fast against how much there
// is of it, from 0 to 1. Dry paper beside it does not count: there it just ends. What
// has gathered along such an edge lies in standing water, in an even line, and is hardly
// drawn out.
export function thins(field, {w, h, paper}) {
  const dx = new Float32Array(w * h), dy = new Float32Array(w * h), fast = new Float32Array(w * h), strong = field.map((much, k) => paper[k] > .02 ? much / Math.max(LEAST, Math.min(1, paper[k])) : -1), inside = soften(paper, w)
  const from = (k, own) => strong[k] < 0 ? own : strong[k]
  for (let y = 1; y < h - 1; y++) for (let x = 1, k = y * w + 1; x < w - 1; x++, k++) {
    const own = strong[k]
    if (own < 0) continue
    const gx = from(k + 1, own) - from(k - 1, own), gy = from(k + w, own) - from(k - w, own), steep = Math.sqrt(gx * gx + gy * gy), part = steep / (own + .5 * steep + .02)
    // The way in from the edge, and how much the paint gets stronger the other way.
    const u = inside[k + 1] - inside[k - 1], v = inside[k + w] - inside[k - w], rim = -14 * (u * gx + v * gy) / (steep + 1e-6)
    dx[k] = gx / (steep + 1e-6)
    dy[k] = gy / (steep + 1e-6)
    fast[k] = Math.min(1, part) * Math.max(.06, 1 - Math.max(0, rim))
  }
  return {field, dx, dy, fast}
}
// How much of the paper is wet around each cell.
function soften(paper, w) {
  let from = paper.map(much => Math.min(1, much)), to = new Float32Array(from.length)
  for (let n = 0; n < 16; n++) {
    const step = n % 2 ? w : 1
    for (let k = step; k < from.length - step; k++) to[k] = (from[k - step] + from[k] + from[k + step]) / 3
    const spare = from
    from = to
    to = spare
  }
  return from
}
