// One wash: the strokes that are wet at the same time, and what is left of
// them when they have dried. Worked out in fields, a number for each pixel,
// and not by painting on a canvas. For each stroke:
//   the edge    sharp where the tip drew it, rough where the heel did
//   the holes   where the hair ran dry, or fast, over the hollows of the paper
//   the tone    what the brush had left as it went off that spot
// Then the water takes over (water.js): paint that is not yet in the paper runs
// as far as it is wet, and settles.
import {clamp, smooth} from './../pen/random.js'
import {STEP} from './../pen/hand.js'
import {grainAt, noise as table, paperAt} from './chance.js'
import {takeOff} from './lift.js'
import {patch, reach, trace} from './mark.js'
import {absorb, body} from './pigment.js'
import {pond, thins} from './water.js'

// The pixels of the sheet inside a box in px.
const within = ({left, top, w, h, scale}, [x0, y0, x1, y1]) => [Math.max(0, Math.floor(x0 * scale - left)), Math.max(0, Math.floor(y0 * scale - top)), Math.min(w - 1, Math.ceil(x1 * scale - left)), Math.min(h - 1, Math.ceil(y1 * scale - top))]
function wipe(field, w, [x0, y0, x1, y1], value) {
  for (let y = y0; y <= y1; y++) field.fill(value, y * w + x0, y * w + x1 + 1)
}
const around = (points, edge, margin) => points.reduce((box, p) => {
  const [a, b, c, d] = reach(p, edge, margin)
  return [Math.min(box[0], a), Math.min(box[1], b), Math.max(box[2], c), Math.max(box[3], d)]
}, [Infinity, Infinity, -Infinity, -Infinity])

const FRESH = 'water'             // among the paints: water that came late
const PULL = 1.2                  // how long the fingers in a soft edge are, in cells
const FLOATS = .97                // how much less paint that covers sinks into wet paper

// Where the paper is wet before anything is painted. When it is only damp there
// are dry parts, most of them on one side of the stroke, and there the edge is
// sharp.
function moist({damp, place, wide, points}) {
  const far = 4 * wide + 8, a = points[0], b = points.at(-1), long = Math.hypot(b.x - a.x, b.y - a.y) || 1, turn = (place[0] % 1 < .5 ? .5 : -.5) / wide / long
  if (damp > .98) return () => 1
  const nx = (a.y - b.y) * turn, ny = (b.x - a.x) * turn, x0 = (a.x + b.x) / 2, y0 = (a.y + b.y) / 2
  return (x, y) => clamp(.5 + 30 * (damp - .36 + .36 * table(x / far + place[0], y / far + place[1]) + clamp((x - x0) * nx + (y - y0) * ny, -.22, .22) + .08 * table(1.7 * x / wide + 30, 1.7 * y / wide) + .02 * paperAt(x * .8, y * .8)))
}

// A dab on wet paper leaves a pool, with a shore of its own: some way out from
// the brush, uneven, and lower down the board where it hangs. Pools that touch
// run together. inside() is how far inside the shore a place is, in px.
function shore(dabs, damp) {
  const pools = dabs.map(({points, place, water}) => {
    const p = points.at(-1), half = Math.max(...points.map(({half}) => half))
    return {x: p.x + .3 * p.tx * p.away, y: p.y + .3 * p.ty * p.away, place, wide: half * (1 + damp * (.5 + 1.2 * water))}
  })
  const inside = ({x, y, place: [u, v], wide}, px, py) => {
    const a = (px - x) / wide, b = (py - y) / wide
    return wide * (1 + .36 * (table(.8 * a + u, .8 * b + v) - .7 * table(u, v)) + .2 * table(1.9 * a + v, 1.9 * b + u) + .07 * table(5 * a + u, 5 * b + v) - Math.hypot(a, b > 0 ? .92 * b : b)) + .35 * paperAt(px * .7, py * .7)
  }
  return {
    wide: Math.max(...pools.map(({wide}) => wide)),
    boxes: pools.map(({x, y, wide}) => [x - 1.8 * wide, y - 1.8 * wide, x + 1.8 * wide, y + 1.95 * wide]),
    inside: (px, py) => pools.reduce((far, pool) => {
      const here = inside(pool, px, py), join = .5 * pool.wide, close = Math.max(0, join - Math.abs(far - here))
      return Math.max(far, here) + close * close / 4 / join
    }, -1e4),
  }
}

function lay(sheet, stroke, fields, pool, late) {
  const {scale, left, top, w, wet, soaked, inks, damped, touched, pooled} = sheet, {near, last} = fields
  const {points, place, fork, water, wide, kind, gap, colour, into} = stroke, noise = (x, y) => table(x + place[0], y + place[1])
  const joins = sheet.laid, margin = 1.5, box = within(sheet, around(points, kind.edge, margin)), [x0, y0, x1, y1] = box
  wipe(near, w, box, 99)
  trace(stroke, sheet, margin, fields)

  // A careful hand leaves a sliver of paper to what is wet already.
  const close = joins && gap ? nearby(sheet, box, gap) : null

  // What only depends on how far along the stroke it is.
  const tail = points.at(-1), end = points.length - 1 - .35 * wide / STEP
  for (const [i, p] of points.entries()) {
    const s = i * STEP
    p.rims = [-1, 1].map(hand => water * clamp(.4 + .9 * noise(s / wide / 2.5, 91.5 + 5 * hand) + .2 * hand * p.dx))
    p.thick = Math.min(1, .25 + p.half / 5)
  }

  const first = ink(inks, stroke, colour, near.length), second = into && ink(inks, stroke, into, near.length)
  const floats = 1 - FLOATS * stroke.cover, one = pool?.paint(named(stroke, colour), floats), two = into && pool?.paint(named(stroke, into), floats), part = 1 / scale, cells = pool && part / pool.cell, each = pool && cells * cells
  // What is wet of the same colour is evened out and not laid on top.
  const had = pool && joins && one.loose.map((much, k) => (much + one.sunk[k]) / Math.max(.3, pool.paper[k]))
  const under = pool && joins ? [...inks].map(([key, {field}]) => ({field, loose: pool.paint(key).loose})) : [], fresh = late && pool.paint(FRESH).loose
  const across = x1 - x0 + 1, rough = Math.min(.5, .08 + .018 * wide) * (.8 + 1.6 * clamp(.7 - water)), rimmed = .35 + .5 * water, grain = .1 + .2 * water, cloudy = .06 + .3 * water
  const broad = Math.max(1.2, .1 * wide), thin = Math.max(.8, .05 * wide), wobble = 4 + .5 * wide, cloudWide = 2 + .55 * wide, stays = (pooled ? .03 : .25) * damped * floats, runs = soaked ? .95 : sheet.many ? Math.min(1, .1 + 1.25 * water) : 0
  // One loop and not one in another: Chrome keeps it compiled more often, though
  // not always (tools/brush/ARCHITECTURE.md).
  for (let n = 0, many = across * (y1 - y0 + 1); n < many; n++) {
    const column = n % across, x = x0 + column, y = y0 + (n - column) / across, k = y * w + x
    let far = near[k]
    if (far > margin) continue
    const step = last[k], p = points[step], px = (x + left + .5) * part, py = (y + top + .5) * part
    const s = step * STEP + (px - p.x) * p.dx + (py - p.y) * p.dy, side = (py - p.y) * p.dx - (px - p.x) * p.dy, hand = side > 0 ? 1 : -1, which = side > 0 ? 1 : 0
    // Which side is the tip's: that one is sharp, the heel's is rough.
    const coarse = clamp(.5 - .7 * p.sharp * hand)
    if (far > -2.5) {
      far += p.thick * (.028 * wide * noise(px / wobble, py / wobble) + .16 * noise(px / 6 + 20, py / 6) + rough * ((.2 + 1.1 * coarse) * paperAt(px * .8 + 40, py * .8) + (.15 + coarse) * .5 * noise(px / 3.2, py / 3.2)))
      // Lifted off, it leaves the ends of the hair behind.
      if (step > end) {
        const ahead = smooth(1.6 * ((px - tail.x) * tail.dx + (py - tail.y) * tail.dy) / tail.half)
        if (ahead) far += ahead * .16 * tail.half * (.4 + 1.3 * noise(side / (.7 + .28 * tail.half), 71.5) + .5 * noise(side / .8, 77.5))
      }
    }
    if (fork && s > fork.from) far = Math.max(far, fork.wide * p.half * smooth((s - fork.from) / wide * 1.5) + .3 * paperAt(px, py) - Math.abs(side - fork.off * p.half))
    let cover = clamp(.5 - far * scale)
    if (close) cover *= 1 - clamp((close[(y - y0) * across + x - x0] + .05 * noise(px / 7 + 50, py / 7) - .1) * 9)
    if (cover <= 0) continue
    const before = wet[k], moist = soaked ? soaked[k] : 0, damp = before > moist ? before : moist

    // The hair runs dry in places, first on the side of the heel. It is in
    // locks, and each of them leaves paper over a long way before it touches
    // again; how long and how thin goes with the brush.
    const lane = side / p.half * wide, patchy = p.dry + .4 * noise(s / wide / 2.4, 15.5 + lane / wide * 1.4) + .4 * (coarse - .6) - clamp(water - .3) - damp
    if (patchy > .1) {
      const lock = .72 * noise(s / wide / 1.6, lane / broad) + .4 * noise(s / wide / .5 + 20, lane / thin + 40) + .6 * paperAt(px * 1.1 + 11, py * 1.1)
      cover *= 1 - smooth((lock - 1.08 + 1.2 * patchy) / .22)
      if (cover <= .003) continue
    }

    let much = p.much * (1 + cloudy * (.45 * noise(px / cloudWide + 3, py / cloudWide) + .75 * noise(s / cloudWide / 3.2 + 9, side / cloudWide))) * (1 + grain * grainAt(px, py)) * (1 + (.06 + .2 * p.dry) * noise(s / wide / 2, side / 1.3 + 50))
    // The rim it dries with: here and there, more on the side the sheet leans.
    if (!sheet.many && far > -2 * rimmed && far < .5) much *= 1 + .7 * p.rims[which] * (1 - damp) * Math.exp(-((far / rimmed) ** 2))
    much = Math.max(0, much) * cover

    const turn = into ? p.turn : 0
    if (pool) {
      const cell = Math.floor(py / pool.cell - pool.top) * pool.w + Math.floor(px / pool.cell - pool.left), loose = Math.min(1, runs + 1.4 * damp)
      if (had && before) much = Math.max(.15 * much, much - .85 * before * cover * (1 - turn) * had[cell])
      const goes = much * loose
      if (cover > before) pool.paper[cell] += (cover - before) * each * (1 - moist)
      pool.water[cell] += cover * each * (.25 + 1.1 * water) * (pooled && stroke.dab ? 2.5 : 1)
      // Some of it is in the paper before the water can take it.
      one.loose[cell] += goes * (1 - turn) * each * (1 - stays)
      one.sunk[cell] += goes * (1 - turn) * each * stays
      if (two) {
        two.loose[cell] += goes * turn * each * (1 - stays)
        two.sunk[cell] += goes * turn * each * stays
      }
      much -= goes
      // The hair goes through what lay there, and loosens it.
      if (fresh) fresh[cell] += cover * each
      if (before) for (const {field, loose} of under) if (field[k]) {
        const off = .75 * cover * field[k]
        field[k] -= off
        loose[cell] += off * each
      }
    }
    first[k] += much * (1 - turn)
    if (second) second[k] += much * turn
    if (cover > before) wet[k] = cover
    if (touched) touched[k] += (1 - touched[k]) * cover
  }
  sheet.laid = true
}

// Paint taken off while it is wet (lift.js), out of the water and out of the
// paper. What is left runs a little way back into the place, but how the paper
// was touched still shows, so that is kept in pixels.
function suck(sheet, stroke, fields, pool) {
  const {w, left, top, scale, inks} = sheet, {cell, paints, water} = pool, part = 1 / scale / cell, stays = new Float32Array(water.length).fill(1), hit = []
  const u = k => (k % w + left + .5) * part - pool.left, v = k => (Math.floor(k / w) + top + .5) * part - pool.top
  sheet.touched ??= new Float32Array(sheet.wet.length).fill(1)
  sheet.calm ??= new Float32Array(water.length)
  fields.near.fill(99)
  takeOff(stroke, sheet, fields, (k, much) => {
    for (const {field} of inks.values()) field[k] *= much
    stays[Math.floor(v(k)) * pool.w + Math.floor(u(k))] += (much - 1) * part * part
    hit.push(k, much)
  })
  for (let k = 0; k < water.length; k++) if (stays[k] !== 1) {
    stays[k] = Math.max(0, stays[k])
    water[k] *= Math.min(1, stays[k])
    for (const {loose, sunk} of paints.values()) { loose[k] *= stays[k]; sunk[k] *= stays[k] }
    // The edge of such a place is wiped, and has no fingers.
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) sheet.calm[k + y * pool.w + x] = 1
  }
  for (let i = 0; i < hit.length; i += 2) {
    const k = hit[i]
    stand(u(k) - .5, v(k) - .5, pool.w)
    sheet.touched[k] *= clamp(hit[i + 1] / Math.max(.05, at(stays, pool.w)), .2, 1.8)
  }
}

// What was left on the paper where the brush was lifted, or rested. It lies as
// it happened to run off the hair, torn and to one side, and goes back into the
// stroke as far as that is wet.
function leave(pool, stroke) {
  const {points, place, drops, colour, into} = stroke, {cell, left, top, w, h, water, paper} = pool
  for (const {at, much, size, off} of drops) {
    const p = points[at], broad = Math.max(1.5 * cell, size * p.half), x = p.x + p.tx * p.away * .5 - p.dy * off * p.half, y = p.y + p.ty * p.away * .5 + p.dx * off * p.half
    const field = pool.paint(named(stroke, into && p.turn > .5 ? into : colour)).loose, reach = Math.ceil(2.6 * broad / cell) + 1, i = Math.round(x / cell - left - .5), j = Math.round(y / cell - top - .5)
    for (let v = Math.max(0, j - reach); v <= Math.min(h - 1, j + reach); v++) for (let u = Math.max(0, i - reach); u <= Math.min(w - 1, i + reach); u++) {
      const k = v * w + u, px = (u + left + .5) * cell, py = (v + top + .5) * cell, dx = px - x, dy = py - y, long = (dx * p.dx + dy * p.dy) / 1.7, across = dy * p.dx - dx * p.dy
      const near = clamp(1.6 * (1 - Math.hypot(long, across) / broad + 1.3 * table(px / broad / .8 + place[0], py / broad / .8 + place[1]) + .5 * paperAt(px * .4, py * .4))) * Math.min(1, paper[k])
      if (!near) continue
      water[k] += near
      field[k] += much * p.much * near
    }
  }
}

// What has run, back in pixels. The grid is soft, so the edge of what was wet
// is taken from the pixels, and the soft parts get the fingers that paint makes
// along the threads of the paper.
function settle(sheet, pool) {
  const {scale, left, top, w, h, wet, soaked, many, wettest, inks, touched, calm, pooled} = sheet, {cell, paper, paints} = pool, part = 1 / scale
  const list = [...paints].filter(([key]) => key !== FRESH).map(([key, {loose, sunk}]) => ({from: loose.map((much, k) => much + sunk[k]), to: inks.get(key).field, thick: !!inks.get(key).gives}))
  const all = list.length > 1 ? list[0].from.map((_, k) => list.reduce((sum, {from}) => sum + from[k], 0)) : list[0].from, halo = thins(all, pool), fresh = paints.has(FRESH) && thins(paints.get(FRESH).loose, pool)
  const soft = many ? blur(wet.slice(), w, h, Math.max(1, Math.round(.8 * scale)), new Float32Array(w * h)) : null, across = pool.w, grainy = (.2 + .14 * wettest) * (pooled ? 1.8 : 1), coarse = (.05 + .25 * wettest) * (pooled ? 1.3 : 1), pull = list.every(({thick}) => thick) ? .3 * PULL : PULL
  for (let k = 0; k < w * h; k++) {
    const damp = soaked ? soaked[k] : 0, mask = 1 - (1 - wet[k]) * (1 - damp)
    if (!mask) continue
    const x = k % w, y = (k - x) / w, px = (x + left + .5) * part, py = (y + top + .5) * part, u = px / cell - pool.left - .5, v = py / cell - pool.top - .5
    if (!drawn(halo, pool, u, v, px, py, calm?.[(v | 0) * across + (u | 0)] ? .1 * pull : pull)) continue
    const grain = grainAt(px, py), hollow = paperAt(px * .55 + 7, py * .55), level = mask / Math.max(.12, at(paper, across)) * (touched ? touched[k] : 1)
    let much = level * (1 + grainy * grain + coarse * hollow)
    // All around what was wet it dries with a thin dark rim, where the paper
    // beyond it is dry.
    if (soft && !damp) much *= 1 + .55 * smooth(1.9 * (1 - soft[k])) * clamp(.7 + .6 * table(px / 14 + 5, py / 14))
    // The paint that hangs at the shore of a pool dries there, a dark uneven line.
    if (pooled) much *= dried(pooled, pooled.far[k], px, py)
    for (let i = 0; i < list.length; i++) list[i].to[k] += at(list[i].from, across) * (list[i].thick ? level * (1 + .1 * grain + .1 * hollow) : much)
    // Water that came late has pushed the paint before it, and stopped.
    if (fresh && drawn(fresh, pool, u, v, px, py)) {
      const front = at(fresh.field, across) - .3, clear = smooth(2.2 * at(fresh.fast, across) - .2)
      const dark = front < -.05 ? 0 : front < 0 ? 1 + front / .05 : Math.max(0, 1 - front / .4) ** 3 * (1 + 1.2 * paperAt(px * .7 + 60, py * .7))
      if (dark) for (const {to} of list) to[k] *= 1 + clear * 1.5 * dark
    }
  }
}
// How much more there is at a place for how close to the shore of a pool it is:
// more in some parts of it than in others.
function dried({wide, water}, far, x, y) {
  const line = .7 + .012 * wide, uneven = clamp(.6 + .9 * table(x / wide * 1.7 + 11, y / wide * 1.7 + 47) + .25 * table(x / 5 + 3, y / 5))
  return 1 + water * uneven * (2.1 * Math.exp(-(((far - line) / line) ** 2)) + .45 * Math.exp(-Math.max(0, far) / (.1 * wide)))
}
// A place on the grid, drawn out along the threads of the paper the way a field
// thins out there. at() reads any field at it. Nothing where there is nothing.
const spot = {n: 0, a: 0, b: 0}
function stand(u, v, w) {
  const i = u | 0, j = v | 0
  spot.n = j * w + i; spot.a = u - i; spot.b = v - j
}
function drawn({field, dx, dy, fast}, {w, h}, u, v, px, py, pull = PULL) {
  if (u < 0 || v < 0 || u >= w - 1 || v >= h - 1) return false
  stand(u, v, w)
  const {n} = spot
  if (field[n] + field[n + 1] + field[n + w] + field[n + w + 1] < .001) return false
  const much = at(fast, w)
  if (much > .02) {
    const x = at(dx, w), y = at(dy, w)
    let thread = 0
    for (let m = -2; m <= 2; m++) thread += paperAt(px * .8 + x * m * .9, py * .8 + y * m * .9)
    const by = pull * Math.min(1, 3 * much) * (.32 * thread + .5 * table(px / 5 + 9, py / 5))
    stand(Math.min(w - 1.01, Math.max(0, u + x * by)), Math.min(h - 1.01, Math.max(0, v + y * by)), w)
  }
  return true
}
function at(field, w) {
  const {n, a, b} = spot
  return (field[n] * (1 - a) + field[n + 1] * a) * (1 - b) + (field[n + w] * (1 - a) + field[n + w + 1] * a) * b
}

// Averages over a square of 2r + 1, twice in each direction: nearly a soft
// round brush, at a price that does not grow with r.
function blur(field, w, h, r, spare) {
  const part = 1 / (2 * r + 1), sums = new Float32Array(w)
  const across = (from, to) => {
    for (let y = 0; y < h; y++) {
      const start = y * w, end = start + w
      let sum = 0
      for (let k = start; k < Math.min(end, start + r); k++) sum += from[k]
      for (let k = start; k < end; k++) {
        if (k + r < end) sum += from[k + r]
        to[k] = sum * part
        if (k - r >= start) sum -= from[k - r]
      }
    }
  }
  // Down the sheet a whole row at a time, which is how it lies in memory.
  const down = (from, to) => {
    sums.fill(0)
    for (let y = 0; y < Math.min(h, r); y++) for (let x = 0, k = y * w; x < w; x++, k++) sums[x] += from[k]
    for (let y = 0; y < h; y++) {
      if (y + r < h) for (let x = 0, k = (y + r) * w; x < w; x++, k++) sums[x] += from[k]
      for (let x = 0, k = y * w; x < w; x++, k++) to[k] = sums[x] * part
      if (y - r >= 0) for (let x = 0, k = (y - r) * w; x < w; x++, k++) sums[x] -= from[k]
    }
  }
  across(field, spare); across(spare, field); down(field, spare); down(spare, field)
  return field
}
// How much wet there is close by.
function nearby({w, wet, scale}, box, gap) {
  const out = cut(wet, w, box)
  return blur(out, box[2] - box[0] + 1, box[3] - box[1] + 1, Math.max(1, Math.round(gap * scale / 2)), new Float32Array(out.length))
}
// A copy of a part of a field.
function cut(field, w, [x0, y0, x1, y1]) {
  const across = x1 - x0 + 1, out = new Float32Array(across * (y1 - y0 + 1))
  for (let y = y0; y <= y1; y++) out.set(field.subarray(y * w + x0, y * w + x1 + 1), (y - y0) * across)
  return out
}
// The paints of a wash by name: how much there is of each, and what it does to
// the light.
const named = ({cover}, colour) => cover ? `${colour} ${cover}` : colour.join()
function ink(inks, stroke, colour, size) {
  const key = named(stroke, colour)
  if (!inks.has(key)) inks.set(key, {...stroke.cover ? body(colour, stroke.cover) : {takes: absorb(colour)}, field: new Float32Array(size)})
  return inks.get(key).field
}
// What the paints that cover give back. All the paints of a wash are mixed, so
// it goes out through as much of them as it lies under.
function give(inks, taken, size) {
  const given = [0, 1, 2].map(() => new Float32Array(size))
  for (const {gives, field} of inks) if (gives) for (let c = 0; c < 3; c++) for (let k = 0; k < size; k++) given[c][k] += field[k] * gives[c]
  for (let c = 0; c < 3; c++) for (let k = 0; k < size; k++) if (given[c][k]) given[c][k] *= (1 - Math.exp(-taken[c][k])) / taken[c][k]
  return given
}

// How wet each pixel of the sheet was from the start, or how far inside a shore.
function each({left, top, w, h, scale}, is) {
  const out = new Float32Array(w * h)
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) out[k] = is((x + left + .5) / scale, (y + top + .5) / scale)
  return out
}

// How large a cell of the grid is, in px, and the box that the wash needs then:
// on wet paper it goes far beyond the strokes, and farther down the board. Broad
// water carries less detail, and a long thin line should not cost more than it
// shows. A cell is a whole number of pixels. Paint that covers floats, and goes
// farther: floats says how much of that the wash began with, light the most of it.
const MOST = 40000, HASTE = 3
function room(box, broad, damp, scale, floats, light) {
  const whole = cell => Math.max(1, Math.round(cell * scale)) / scale
  const wider = cell => { const out = damp ? cell * (14 + 8 * damp + 14 * light * damp) : 0; return [box[0] - out, box[1] - out, box[2] + out, box[3] + out + (damp ? cell * 26 * damp ** 2 * (1 - floats) : 0)] }
  let cell = whole(clamp(.05 * broad, 1, 3.5 + 5 * floats * damp)), all = wider(cell)
  for (let n = 0; n < 4; n++) {
    const least = Math.sqrt((all[2] - all[0]) * (all[3] - all[1]) / MOST)
    if (cell >= least) break
    cell = Math.ceil(least * scale) / scale
    all = wider(cell)
  }
  return {cell, box: all}
}

// The strokes of one wash, travelled (hand.js). scale is how many pixels there
// are to a px, and quick is for a stroke that is still being painted: nearly
// the same, sooner. Gives what the dry wash takes from the light and what
// it gives back, if there is paint in it that covers, where it lies, and which
// pixels the strokes have wetted.
export function dry(strokes, {scale, quick}) {
  const laid = strokes.filter(stroke => !stroke.lift), widest = Math.max(...laid.map(stroke => stroke.wide)), {damp} = strokes[0], many = strokes.length > 1 || damp > 0
  const wettest = Math.max(damp, ...laid.map(stroke => stroke.pigment ? 0 : stroke.water)), floats = strokes[0].cover, leans = .012 + .1 * damp ** 2 * (1 - floats)
  const boxes = laid.map(stroke => around(stroke.points, stroke.kind.edge, 2)), side = (n, how) => how(...boxes.map(box => box[n]))
  // Wet paper all around, or a pool on it.
  const pools = damp && laid[0].dab && !laid[0].cover ? shore(laid.filter(stroke => stroke.dab), damp) : null
  if (pools) boxes.push(...pools.boxes)
  const {cell, box} = room([side(0, Math.min), side(1, Math.min), side(2, Math.max), side(3, Math.max)], widest * (1 + wettest), pools ? 0 : damp, scale, floats, Math.max(...laid.map(stroke => stroke.cover)))
  const left = Math.floor(box[0] * scale), top = Math.floor(box[1] * scale), w = Math.ceil(box[2] * scale) - left, h = Math.ceil(box[3] * scale) - top, size = w * h
  const sheet = {left, top, w, h, scale, many, damped: damp, wettest, wet: new Float32Array(size), inks: new Map()}, fields = {near: new Float32Array(size), last: new Uint16Array(size)}
  if (pools) {
    sheet.pooled = {far: each(sheet, pools.inside), wide: pools.wide, water: laid[0].water}
    sheet.soaked = sheet.pooled.far.map(far => clamp(.5 + far * scale))
  } else if (damp) sheet.soaked = each(sheet, moist(strokes[0]))
  const pool = many || strokes[0].drops.length ? pond(box, quick ? Math.ceil(cell * Math.sqrt(HASTE) * scale) / scale : cell, quick ? HASTE : 1) : null
  if (damp) {
    const is = pools ? (x, y) => clamp(.5 + pools.inside(x, y) / pool.cell) : moist(strokes[0])
    for (let y = 0, k = 0; y < pool.h; y++) for (let x = 0; x < pool.w; x++, k++) {
      pool.paper[k] = is((x + pool.left + .5) * pool.cell, (y + pool.top + .5) * pool.cell)
      pool.water[k] = damp * pool.paper[k]
    }
  }
  // Damp paper has drunk the water and holds the paint; on standing water it
  // floats, and goes farther. So does it in a wash that is wet enough.
  const last = strokes.lastIndexOf(laid.at(-1))
  let painted = false, runs = false
  strokes.forEach((stroke, n) => {
    if (stroke.lift) {
      suck(sheet, stroke, fields, pool)
      return pool.run(8, {mixes: .25 * wettest, dries: .96, leans})
    }
    const {water, pigment, drops} = stroke, wetter = Math.max(water, wettest), sinks = pools ? .0015 : damp ? .012 : wettest ? .003 : .012 * clamp(1.7 - 2.1 * water)
    // Water by itself, into paint: it comes when that has begun to dry.
    const late = painted && !pigment
    if (late && runs) {
      pool.run(Math.round(90 * wettest), {mixes: wettest, dries: .99, sinks, leans})
      for (let k = 0; k < pool.water.length; k++) pool.water[k] *= .15
    }
    runs = pigment > 0
    lay(sheet, stroke, fields, pool, late)
    painted ||= runs
    if (late) pool.run(24, {mixes: .03, dries: .985, lifts: .3, leans})
    else if (many && painted) pool.run(Math.round(n === last ? 10 + 90 * wetter : 3 + 7 * wetter), {mixes: wetter * (.3 + wettest) + 1.5 * Math.max(0, water - .6), dries: 1 - .02 / (.2 + wetter), sinks, leans})
    if (drops.length && pigment && !(stroke.cover && wettest)) {
      leave(pool, stroke)
      pool.run(14 + Math.round(20 * water), {mixes: .1, dries: .97})
    }
  })
  if (pool) settle(sheet, pool)
  const taken = [0, 1, 2].map(() => new Float32Array(size))
  for (const {takes, field} of sheet.inks.values()) for (let c = 0; c < 3; c++) for (let k = 0; k < size; k++) taken[c][k] += field[k] * takes[c]
  const given = laid.some(stroke => stroke.cover) ? give([...sheet.inks.values()], taken, size) : null
  return {left, top, w, h, taken, given, wet: sheet.wet}
}
