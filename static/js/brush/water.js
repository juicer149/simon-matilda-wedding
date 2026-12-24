// Water on the paper, and what it carries. A coarse grid, a cell to a px or
// more, since what has run is soft; the sharp things are kept in pixels by the
// wash (wash.js).
//
// Water goes from where there is much to where there is less, the easier the
// wetter it is there, and never out on dry paper. It takes the paint along. So
// a wet stroke gets a halo on wet paper and a sharp edge on dry; and where more
// water runs into what has begun to dry, it pushes the paint before it and
// leaves it in a jagged front.
import {paperAt} from './chance.js'

const CARRIES = .9                     // of the paint, when all of the water goes

// A box in px: [left, top, right, bottom]. The cells lie at the same places on
// the paper for every box. In haste it takes longer and fewer steps.
export function pond([x0, y0, x1, y1], cell, haste = 1) {
  const left = Math.floor(x0 / cell) - 1, top = Math.floor(y0 / cell) - 1, w = Math.ceil(x1 / cell) + 2 - left, h = Math.ceil(y1 / cell) + 2 - top, size = w * h
  // How much of a cell is wet paper, the water on it, and how easily it runs.
  const paper = new Float32Array(size), water = new Float32Array(size), eases = new Float32Array(size), paints = new Map()
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) {
    const u = (x + left) * cell, v = (y + top) * cell, rough = paperAt(u * .9 + 3, v * .9) + .6 * paperAt(u * .23 + 40, v * .23)
    eases[k] = Math.min(1, Math.max(.08, .62 + .62 * rough))
  }
  // Of every paint, what is still in the water and what has sunk into the paper.
  // sinks is how easily it does that.
  const paint = (key, sinks = 1) => {
    if (!paints.has(key)) paints.set(key, {loose: new Float32Array(size), sunk: new Float32Array(size), sinks})
    return paints.get(key)
  }

  // Neighbours that water can go between, first the one of the two, and how
  // easily: across and down, each in two turns that share no cell.
  const turns = [[1, 0], [1, 1], [w, 0], [w, 1]].map(([step, odd]) => ({step, odd, many: 0, cells: new Int32Array(size >> 1), free: new Float32Array(size >> 1)}))
  function find() {
    // Deep water does not feel the paper under it.
    const open = eases.map((ease, k) => Math.min(1, paper[k]) * (ease + (1 - ease) * .85 * Math.max(0, Math.min(1, water[k] - .9))))
    for (const turn of turns) {
      const {step, odd, cells, free} = turn, across = step === 1
      let many = 0
      for (let y = across ? 0 : odd; y < (across ? h : h - 1); y += across ? 1 : 2) for (let k = y * w + (across ? odd : 0), end = y * w + (across ? w - 1 : w); k < end; k += across ? 2 : 1) {
        const both = open[k] * open[k + step]
        if (both > .004) { cells[many] = k; free[many++] = both }
      }
      turn.many = many
    }
  }

  // Lets it run for some time, while it dries. mixes is how much the paint
  // goes by itself, without any water going the same way; sinks how much of it
  // stays where it is, each time, most at once: that is why there is a dark
  // middle in a halo. lifts is how much of that new water loosens again. The
  // board leans towards the painter, so all of it runs more that way.
  function run(times, {mixes, dries, sinks = 0, lifts = 0, leans = .012}) {
    find()
    dries **= haste
    sinks *= haste
    lifts = Math.min(1, lifts * haste)
    const carried = [...paints.values()]
    for (let n = 0; n < times; n += haste) {
      for (const turn of turns) flow(turn, water, carried, .4 * mixes, turn.step === 1 ? 0 : leans)
      dry(water, dries)
      const settles = Math.min(1, sinks * (1 + 7 * Math.exp(-n / 5)))
      if (sinks || lifts) for (const paint of carried) sink(paint, water, settles * paint.sinks, lifts)
    }
  }
  return {left, top, w, h, cell, paper, water, paints, paint, run}
}

function dry(water, keeps) {
  for (let k = 0; k < water.length; k++) water[k] *= keeps
}
function sink({loose, sunk}, water, sinks, lifts) {
  for (let k = 0; k < loose.length; k++) if (loose[k] || sunk[k]) {
    const goes = sinks * loose[k] - lifts * Math.min(1, Math.max(0, water[k] - .3)) * sunk[k]
    loose[k] -= goes
    sunk[k] += goes
  }
}

// One turn of it. Water that goes takes its share of the paint, and where it is
// wet the paint evens out besides.
function flow({step, many, cells, free}, water, carried, mixes, slope) {
  const one = carried[0]?.loose, two = carried[1]?.loose
  for (let i = 0; i < many; i++) {
    const a = cells[i], b = a + step, here = water[a], there = water[b], both = here + there
    if (both < .02) continue
    const goes = .5 * free[i] * (both < 1.25 ? .8 * both : 1) * (here - there + slope), down = goes > 0, from = down ? a : b, to = down ? b : a, lies = down ? here : there
    const much = Math.min(down ? goes : -goes, .5 * lies), share = CARRIES * much / (lies + 1e-6), blend = Math.min(.45, mixes * (.2 + .8 * free[i]) * both)
    water[from] = lies - much
    water[to] += much
    if (one) {
      const p = one[from], q = one[to], moved = share * p + blend * (p - q)
      one[from] = p - moved
      one[to] = q + moved
    }
    if (two) {
      const p = two[from], q = two[to], moved = share * p + blend * (p - q)
      two[from] = p - moved
      two[to] = q + moved
    }
    for (let j = 2; j < carried.length; j++) {
      const {loose} = carried[j], moved = share * loose[from] + blend * (loose[from] - loose[to])
      loose[from] -= moved
      loose[to] += moved
    }
  }
}

// Which way a field on the grid gets thinner, and how fast against how much
// there is of it, from 0 to 1.
export function thins(field, {w, h}) {
  const dx = new Float32Array(w * h), dy = new Float32Array(w * h), fast = new Float32Array(w * h)
  for (let y = 1; y < h - 1; y++) for (let x = 1, k = y * w + 1; x < w - 1; x++, k++) {
    const gx = field[k + 1] - field[k - 1], gy = field[k + w] - field[k - w], steep = Math.sqrt(gx * gx + gy * gy), part = steep / (field[k] + .5 * steep + .02)
    dx[k] = gx / (steep + 1e-6)
    dy[k] = gy / (steep + 1e-6)
    fast[k] = Math.min(1, part)
  }
  return {field, dx, dy, fast}
}
