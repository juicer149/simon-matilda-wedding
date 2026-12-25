// One wash: the strokes that are wet at the same time, and what is left of
// them when they have dried. Worked out in fields, a number for each pixel,
// and not by painting on a canvas. For each stroke:
//   the edge    sharp where the tip drew it, rough where the heel did
//   the holes   where the hair ran dry, or fast, over the hollows of the paper
//   the tone    what the brush had left as it went off that spot
// Then the water takes over (water.js): paint that is not yet in the paper runs
// as far as it is wet, and settles.
import {clamp, createRandom, smooth} from './../pen/random.js'
import {STEP} from './../pen/hand.js'
import {noise as table} from './chance.js'
import {KINDS} from './kinds.js'
import {takeOff} from './lift.js'
import {patch, reach, trace} from './mark.js'
import {deepIn, reliefOf, SHEETS} from './paper.js'
import {absorb, body} from './pigment.js'
import {LEAST, pond, slope, thins, unrow} from './water.js'

// The pixels of the sheet inside a box in px.
const within = ({left, top, w, h, scale}, [x0, y0, x1, y1]) => [Math.max(0, Math.floor(x0 * scale - left)), Math.max(0, Math.floor(y0 * scale - top)), Math.min(w - 1, Math.ceil(x1 * scale - left)), Math.min(h - 1, Math.ceil(y1 * scale - top))]
function wipe(field, w, [x0, y0, x1, y1], value) {
  for (let y = y0; y <= y1; y++) field.fill(value, y * w + x0, y * w + x1 + 1)
}
const around = (points, edge, margin) => points.reduce((box, p) => {
  const [a, b, c, d] = reach(p, edge, margin)
  return [Math.min(box[0], a), Math.min(box[1], b), Math.max(box[2], c), Math.max(box[3], d)]
}, [Infinity, Infinity, -Infinity, -Infinity])

const HANGS = .7                  // how much longer a pool is down the board, for its slope
const FRESH = 'water'             // among the paints: water that came late
const PULL = 1.2                  // how long the fingers in a soft edge are, in cells
const SLIDES = .12                // the slope() from which that is so all the way
const SKIN = .22                  // how much wet there has to be nearby for it to close
const RIM = .95                   // how much more paint there is along an edge that dries
const LONG = 30                   // how long and deep water has to stand for most of what it does
const SOFT = 1.6                  // px that an edge fades over on damp paper
const FLOATS = .97                // how much less paint that covers sinks into wet paper
const HOLDS = .67                 // how heavy a bead can be, for the slope(), before it breaks
const THIN = 2.7                  // and how deep it stands at least, however steep: a thin one clings
const DROPS = 130                 // how far it runs then at most, in px

// A box with more room the way that something goes, or some things: [x, y] each.
function farther([x0, y0, x1, y1], ways, far) {
  const most = (n, how) => far * how(0, ...ways.map(way => way[n]))
  return [x0 + most(0, Math.min), y0 + most(1, Math.min), x1 + most(0, Math.max), y1 + most(1, Math.max)]
}

// How much of the paper holds water before anything is painted. Damp paper holds a
// little everywhere, more in some parts than in others, and paint creeps a short way
// out into it; on soaked paper it goes far.
function moist({damp, place, wide}, deepAt) {
  if (damp > .98) return () => 1
  const far = 3 * wide + 12
  return (x, y) => clamp(damp * (1 + .22 * table(x / far + place[0], y / far + place[1]) + .1 * deepAt(x * .5, y * .5))) ** 1.4
}

// A dab on wet paper leaves a pool, with a shore of its own: some way out from
// the brush, uneven, and longer down the board, where it hangs. Pools that touch
// run together. inside() is how far inside the shore a place is, in px.
function shore(dabs, damp) {
  const pools = dabs.map(({points, place, water, leans, ragged}) => {
    const p = points.at(-1), half = Math.max(...points.map(({half}) => half)), steep = Math.hypot(...leans)
    return {x: p.x + .3 * p.tx * p.away, y: p.y + .3 * p.ty * p.away, place, ragged, wide: half * (1 + damp * (.5 + 1.2 * water)), hangs: HANGS * steep, down: steep ? leans.map(n => n / steep) : [0, 0]}
  })
  const inside = ({x, y, place: [u, v], wide, hangs, down, ragged}, px, py, far) => {
    const a = (px - x) / wide, b = (py - y) / wide, low = Math.max(0, a * down[0] + b * down[1]), out = Math.sqrt(a * a + b * b - hangs * (2 - hangs) * low * low)
    // Too far off to matter, however uneven it is.
    if (wide * (1.5 + .25 + 1.3 * ragged - out) < far) return -1e4
    // A large pool has finer teeth as well.
    const teeth = wide > 60 ? ragged * Math.min(4, .03 * (wide - 60)) * (table(px / 11 + v, py / 11 + u) + .6 * table(px / 4.3 + u, py / 4.3 + v)) : 0
    return wide * (1 + (.4 + 1.2 * ragged) * .36 * (table(.8 * a + u, .8 * b + v) - .7 * table(u, v)) + 2 * ragged * (.2 * table(1.9 * a + v, 1.9 * b + u) + .07 * table(5 * a + u, 5 * b + v)) - out) + teeth
  }
  return {
    wide: Math.max(...pools.map(({wide}) => wide)),
    boxes: pools.map(({x, y, wide, hangs, down}) => farther([x - 1.8 * wide, y - 1.8 * wide, x + 1.8 * wide, y + 1.8 * wide], [down], 1.8 * wide * hangs / (1 - hangs))),
    inside: (px, py) => pools.reduce((far, pool) => {
      const here = inside(pool, px, py, far), join = .5 * pool.wide, close = Math.max(0, join - Math.abs(far - here))
      return Math.max(far, here) + close * close / 4 / join
    }, -1e4),
  }
}

// How far from the edge that was drawn the edge can end up, in px, beyond what is so for
// every brush: a broad one swings more, and has teeth of a size that a small one has not.
const scallopsOf = wide => .02 * Math.max(0, wide - 30)
const swings = ({wide, ragged, ends}) => wide > 30 ? 2 * Math.max(ragged, ...[ends ?? 0].flat()) * (.028 * (wide - 30) + 1.2 * scallopsOf(wide)) : 0

// How far an edge on dry paper goes from hill to hill, in px: the water stops at the brink of
// a hollow. That is the paper, so it is there also for a calm hand, but less of it.
const fraysOf = ({soaked, paper: {tooth}}, {ragged, cover}) => soaked ? .1 * tooth : tooth * (.6 + 1.5 * Math.min(1, 2 * ragged)) * (1 - .5 * cover)

function lay(sheet, stroke, fields, pool, late) {
  const {scale, left, top, w, wet, soaked, inks, damped, touched, pooled, high, paper: {tooth, drinks, clouds}} = sheet, {near, last} = fields
  const {points, place, fork, water, wide, kind, gap, colour, into, ragged, ends} = stroke, noise = (x, y) => table(x + place[0], y + place[1])
  const joins = sheet.laid, swing = swings(stroke), margin = 1.5 + swing, box = within(sheet, around(points, kind.edge, margin)), [x0, y0, x1, y1] = box
  wipe(near, w, box, 99)
  if (stroke.spatter) points.forEach((p, i) => patch(p, stroke, sheet, margin, near, last, i))
  else trace(stroke, sheet, margin, fields, -3 - swing)

  // A careful hand leaves a sliver of paper to what is wet already.
  const close = joins && gap ? nearby(sheet, box, gap) : null

  const tail = points.at(-1), end = points.length - 1 - .35 * wide / STEP
  for (const p of points) p.thick = Math.min(1, .25 + p.half / 5)

  const first = ink(inks, stroke, colour, near.length), second = into && ink(inks, stroke, into, near.length)
  const floats = 1 - FLOATS * stroke.cover, heavy = [floats * (.5 + 1.25 * stroke.grain), 1.2 - .5 * stroke.grain], one = pool.paint(named(stroke, colour), ...heavy), two = into && pool.paint(named(stroke, into), ...heavy), part = 1 / scale, each = (part / pool.cell) ** 2
  // What is wet of the same colour is evened out and not laid on top.
  const had = joins && one.loose.map((much, k) => (much + one.sunk[k]) / Math.max(.3, pool.paper[k]))
  const under = joins ? [...inks].map(([key, {field}]) => ({field, loose: pool.paint(key).loose})) : [], fresh = late && pool.paint(FRESH, 0, 0).loose
  const across = x1 - x0 + 1, length = (points.length - 1) * STEP, sides = 2 * ragged, [starts, stops] = ends === null ? [sides, sides] : (Array.isArray(ends) ? ends : [ends, ends]).map(n => 2 * n), roughly = Math.min(.5, .08 + .018 * wide) * (.8 + 1.6 * clamp(.7 - water)), cloudy = (.06 + .3 * water) * clouds
  // The paper: how much its hollows show in an edge, how much of the hair passes over them,
  // how little of a smooth sheet it misses, and how much of the paint ends in the hollows.
  // That is where water leaves it; from a dry brush it is rubbed off on the hills.
  const bites = tooth / .55, frays = fraysOf(sheet, stroke), skips = 1.7 * tooth, touches = .75 * (tooth - .55) - .12, scallops = scallopsOf(wide), grain = tooth * (2.5 * stroke.grain * (.05 + .45 * water) - .2 * (1 - water))
  const hairs = clamp(1.25 - water), drips = late ? 0 : 1.5, broad = Math.max(1.2, .1 * wide), thin = Math.max(.8, .05 * wide), wobble = 4 + .5 * wide, cloudWide = 2 + .55 * wide, stays = (pooled ? .03 : .25 * drinks / .6) * damped * floats, runs = soaked ? .95 : Math.min(1, .1 + 1.25 * water)
  // One loop and not one in another: Chrome keeps it compiled more often, though
  // not always (tools/brush/ARCHITECTURE.md).
  for (let n = 0, many = across * (y1 - y0 + 1); n < many; n++) {
    const column = n % across, x = x0 + column, y = y0 + (n - column) / across, k = y * w + x
    let far = near[k]
    if (far > margin) continue
    const step = last[k], p = points[step], px = (x + left + .5) * part, py = (y + top + .5) * part
    const s = step * STEP + (px - p.x) * p.dx + (py - p.y) * p.dy, side = (py - p.y) * p.dx - (px - p.x) * p.dy, hand = side > 0 ? 1 : -1
    // Which side is the tip's: that one is sharp, the heel's is rough.
    const coarse = clamp(.5 - .7 * p.sharp * hand), deep = high[k]
    if (far > -2.5 - swing) {
      // The ends may be calmer than the sides, or less so.
      const uneven = ends === null ? sides : sides + (starts - sides) * smooth(1.5 - s / wide / .5) + (stops - sides) * smooth(1.5 - (length - s) / wide / .5), rough = uneven * roughly
      far += p.thick * (uneven * (.028 * wide * noise(px / wobble, py / wobble) + .16 * noise(px / 6 + 20, py / 6)) + rough * ((.2 + 1.1 * coarse) * bites * deep + (.15 + coarse) * (.2 + .3 * bites) * noise(px / 3.2, py / 3.2)) + frays * (.2 + 1.1 * coarse) * deep)
      if (scallops) far += uneven * scallops * (noise(px / wobble / .2 + 7, py / wobble / .2) + .5 * noise(px / wobble / .08, py / wobble / .08 + 7))
      // Lifted off, it leaves the ends of the hair behind, unless they float.
      if (step > end && !stroke.dab) {
        const ahead = smooth(1.6 * ((px - tail.x) * tail.dx + (py - tail.y) * tail.dy) / tail.half)
        if (ahead) far += ahead * uneven * hairs * .16 * tail.half * (.4 + 1.3 * noise(side / (.7 + .28 * tail.half), 71.5) + .5 * noise(side / .8, 77.5))
      }
    }
    if (fork && s > fork.from) far = Math.max(far, fork.wide * p.half * smooth((s - fork.from) / wide * 1.5) + .4 * tooth * deep - Math.abs(side - fork.off * p.half))
    let cover = clamp(.5 - far * scale)
    if (close) cover *= 1 - clamp((close[(y - y0) * across + x - x0] + .05 * noise(px / 7 + 50, py / 7) - .1) * 9)
    if (cover <= 0) continue
    const before = wet[k], moist = soaked ? soaked[k] : 0, damp = before > moist ? before : moist

    // The hair runs dry in places, first on the side of the heel. It is in
    // locks, and each of them leaves paper over a long way before it touches
    // again; how long and how thin goes with the brush. And it goes from hill to
    // hill: the deeper the hollows, the more of them stay white.
    const lane = side / p.half * wide, patchy = p.dry + .4 * noise(s / wide / 2.4, 15.5 + lane / wide * 1.4) + .4 * (coarse - .6) - 1.35 * clamp(water - .3) - damp
    if (patchy > .1) {
      const lock = .72 * noise(s / wide / 1.6, lane / broad) + .4 * noise(s / wide / .5 + 20, lane / thin + 40) + skips * deep + touches
      cover *= 1 - smooth((lock - 1.08 + 1.2 * patchy) / .22)
      if (cover <= .003) continue
    }

    let much = p.much * (1 + cloudy * (.45 * noise(px / cloudWide + 3, py / cloudWide) + .75 * noise(s / cloudWide / 3.2 + 9, side / cloudWide))) * (1 + grain * deep) * (1 + (.06 + .2 * p.dry) * noise(s / wide / 2, side / 1.3 + 50))
    much = Math.max(0, much) * cover

    const turn = into ? p.turn : 0
    const cell = Math.floor(py / pool.cell - pool.top) * pool.w + Math.floor(px / pool.cell - pool.left), loose = Math.min(1, runs + 1.4 * damp)
    if (had && before) much = Math.max(.15 * much, much - .85 * before * cover * (1 - turn) * had[cell])
    const goes = much * loose
    if (cover > before) pool.paper[cell] += (cover - before) * each * (1 - moist)
    pool.water[cell] += cover * each * (.25 + 1.1 * water) * (stroke.dab ? pooled ? 2.5 : 1 + drips * before : 1)
    // Some of it is in the paper before the water can take it.
    one.loose[cell] += goes * (1 - turn) * each * (1 - stays)
    one.sunk[cell] += goes * (1 - turn) * each * stays
    if (two) {
      two.loose[cell] += goes * turn * each * (1 - stays)
      two.sunk[cell] += goes * turn * each * stays
    }
    much -= goes
    // The hair goes through what lay there, and loosens it.
    if (fresh) fresh[cell] += cover * each * (pooled ? 2.5 : 1)
    if (before) for (const {field, loose} of under) if (field[k]) {
      const off = .75 * cover * field[k]
      field[k] -= off
      loose[cell] += off * each
    }
    first[k] += much * (1 - turn)
    if (second) second[k] += much * turn
    if (cover > before) wet[k] = cover
    if (touched) touched[k] += (1 - touched[k]) * cover
  }
  sheet.laid = true
  sheet.late = Math.max(sheet.late, late)
  if (!sheet.careful && !stroke.spatter) fill(sheet, stroke, box, pool, each)
}

// Standing water has a skin. It never draws back from paper that is wet, but it closes
// over notches, and the corners between strokes: the more water the larger ones. So it
// is let out some way on all sides and drawn in again as far, and what was closed on
// the way stays.
function fill(sheet, stroke, [x0, y0, x1, y1], pool, each) {
  const {water, wide, cover, ragged} = stroke, {w, h, wet, scale, left, top, high} = sheet, r = Math.round(scale * (1 - cover) * smooth(2.6 * (water - .6)) * 2 * (1 - ragged) * Math.min(12, .3 * wide))
  if (r < 1) return
  // Beyond the sheet as well, or it would not be drawn in from there.
  const far = 2 * r, x2 = Math.max(0, x0 - far), y2 = Math.max(0, y0 - far), wide2 = Math.min(w - 1, x1 + far) - x2 + 1, across = x1 - x0 + 1 + 2 * far, down = y1 - y0 + 1 + 2 * far, out = new Float32Array(across * down), spare = new Float32Array(out.length)
  for (let y = y2, end = Math.min(h - 1, y1 + far); y <= end; y++) out.set(wet.subarray(y * w + x2, y * w + x2 + wide2), (y - y0 + far) * across + x2 - x0 + far)
  blur(out, across, down, r, spare)
  for (let i = 0; i < out.length; i++) out[i] = clamp(.5 + 2 * r * (out[i] - SKIN))
  blur(out, across, down, r, spare)
  // It holds on to the paper, and there it has the same teeth.
  const frays = .5 * scale * fraysOf(sheet, stroke)
  for (let i = 0, y = y0 - far; y <= y1 + far; y++) for (let x = x0 - far; x <= x1 + far; x++, i++) if (out[i]) out[i] = clamp(.5 + 2 * r * (out[i] - 1.03 + SKIN) - (x < 0 || y < 0 || x >= w || y >= h ? 0 : frays * high[y * w + x]))
  for (let i = 0; i < out.length; i++) if (out[i]) {
    const x = x0 - far + i % across, y = y0 - far + Math.floor(i / across)
    if (x < 0 || y < 0 || x >= w || y >= h) continue
    const k = y * w + x, more = out[i] - wet[k]
    if (more <= 0) continue
    const cell = Math.floor((y + top + .5) / scale / pool.cell - pool.top) * pool.w + Math.floor((x + left + .5) / scale / pool.cell - pool.left)
    pool.paper[cell] += more * each * (1 - (sheet.soaked ? sheet.soaked[k] : 0))
    wet[k] += more
  }
}

// A bead along the low side holds by its skin up to a point. With much water and a board
// at some 40 degrees or more it breaks where it is deepest, and runs down over dry paper
// in a streak. Only the way it takes is laid out here, from hollow to hollow: when that is
// wet the water finds it by itself, and takes the paint along.
function breaks(sheet, {seed, leans, place}, {near}, pool) {
  const {w, h, wet, soaked, scale, left, top, high} = sheet, {cell, paper, water, deep} = pool, steep = Math.hypot(...leans)
  if (5 * steep < HOLDS || soaked || sheet.careful) return
  pool.find()
  const [dx, dy] = leans.map(n => n / steep), beside = Math.round(dx) + pool.w * Math.round(dy), low = [], from = []
  for (let k = 3 * pool.w; k < paper.length - 3 * pool.w; k++) if (paper[k] > .5 && paper[k + beside] < .5 && paper[k + 2 * beside] < .02) {
    const x = (k % pool.w + pool.left + .5) * cell, y = (Math.floor(k / pool.w) + pool.top + .5) * cell, heavy = (water[k] * deep[k] + water[k - beside] * deep[k - beside]) * Math.min(steep / HOLDS, 1 / THIN) + .12 * table(x / 9 + place[0], y / 9 + place[1])
    if (heavy > 1) low.push({x, y, heavy})
  }
  for (const one of low.sort((a, b) => b.heavy - a.heavy)) if (from.length < 9 && from.every(({x, y}) => Math.hypot(x - one.x, y - one.y) > 14 + 60 / one.heavy)) from.push(one)
  if (!from.length) return
  const random = createRandom(seed + 77), each = (1 / scale / cell) ** 2
  for (const {x, y, heavy} of from) {
    const long = DROPS * (1 - Math.exp(-1.1 * (heavy - .8))) * random.between(.5, 1), half = Math.min(4.5, 1.1 + 1.1 * heavy) * random.between(.85, 1.1), points = []
    let turn = 0, side = 0
    for (let s = -2 * cell; s < long; s += .5) {
      turn += .16 * (random() - .5) - .05 * turn
      side += .5 * turn
      const px = x + dx * s - dy * side, py = y + dy * s + dx * side
      // Narrower on the way than where it leaves, and a drop at the end.
      points.push({x: px, y: py, tx: 1, ty: 0, away: .1, off: 0, half: half * (.72 + .35 * Math.exp(-Math.max(0, s) / 6) + .4 * smooth(1 - (long - s) / 2.2 / half))})
    }
    const box = within(sheet, around(points, false, 2))
    wipe(near, w, box, 99)
    for (const p of points) patch(p, {kind: KINDS.round}, sheet, 1.5, near)
    for (let v = box[1]; v <= box[3]; v++) for (let u = box[0], k = v * w + u; u <= box[2]; u++, k++) if (near[k] < 1.5) {
      const more = clamp(.5 - (near[k] + .5 * sheet.paper.tooth * high[k]) * scale) - wet[k]
      if (more <= 0) continue
      paper[Math.floor((v + top + .5) / scale / cell - pool.top) * pool.w + Math.floor((u + left + .5) / scale / cell - pool.left)] += more * each
      wet[k] += more
    }
  }
  pool.run(150, {mixes: .5, dries: .996, leans})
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
function leave(pool, stroke, deepAt) {
  const {points, place, drops, colour, into} = stroke, {cell, left, top, w, h, water, paper} = pool
  for (const {at, much, size, off} of drops) {
    const p = points[at], broad = Math.max(1.5 * cell, size * p.half), x = p.x + p.tx * p.away * .5 - p.dy * off * p.half, y = p.y + p.ty * p.away * .5 + p.dx * off * p.half
    const field = pool.paint(named(stroke, into && p.turn > .5 ? into : colour)).loose, reach = Math.ceil(2.6 * broad / cell) + 1, i = Math.round(x / cell - left - .5), j = Math.round(y / cell - top - .5)
    for (let v = Math.max(0, j - reach); v <= Math.min(h - 1, j + reach); v++) for (let u = Math.max(0, i - reach); u <= Math.min(w - 1, i + reach); u++) {
      const k = v * w + u, px = (u + left + .5) * cell, py = (v + top + .5) * cell, dx = px - x, dy = py - y, long = (dx * p.dx + dy * p.dy) / 1.7, across = dy * p.dx - dx * p.dy
      const near = clamp(1.6 * (1 - Math.hypot(long, across) / broad + 1.3 * table(px / broad / .8 + place[0], py / broad / .8 + place[1]) + .5 * deepAt(px * .4, py * .4))) * Math.min(1, paper[k])
      if (!near) continue
      water[k] += near
      field[k] += much * p.much * near
    }
  }
}

// What has run, back in pixels. The grid is soft, so the edge of what was wet
// is taken from the pixels, and the soft parts get the fingers that paint makes
// along the threads of the paper. Pigment has fallen into the hollows, the more of it
// the longer the water stood there. What lies in a rim was carried there by the water
// from the rest of the wash, so there is as much less of it everywhere.
function settle(sheet, pool) {
  const {scale, left, top, w, h, wet, soaked, damped, inks, touched, calm, pooled, leans, high, paper: {tooth, drinks}} = sheet, {cell, paper, paints} = pool, part = 1 / scale
  const list = [...paints].filter(([key]) => key !== FRESH).map(([key, {loose, sunk}]) => { const {field, gives, grain} = inks.get(key); return {from: unrow(loose.map((much, k) => much + sunk[k]), pool, leans), to: field, thick: !!gives, grain, laid: 0, dries: 0} })
  const all = list.length > 1 ? list[0].from.map((_, k) => list.reduce((sum, {from}) => sum + from[k], 0)) : list[0].from, halo = thins(all, pool), fresh = paints.has(FRESH) && thins(paints.get(FRESH).loose, pool), stood = pool.stood.map(much => 1 - Math.exp(-much / LONG))
  const soft = blur(wet.slice(), w, h, Math.max(1, Math.round(.8 * scale)), new Float32Array(w * h)), across = pool.w, falls = tooth * (pooled ? 1.5 : 1), pull = list.every(({thick}) => thick) ? .3 * PULL : PULL, rim = 1.15 * (1 - .6 * sheet.rests)
  // Where paint has slid down the board it lies in deep water, that has a smooth face.
  const steep = Math.hypot(...leans), slides = leans.map(n => n / Math.max(steep, SLIDES))
  // On damp paper no edge is sharp, not even that of the brush.
  const faded = Math.round(scale * SOFT * Math.min(1, 2 * damped)), edges = damped && !pooled && faded ? blur(wet.slice(), w, h, faded, new Float32Array(w * h)) : wet
  for (let k = 0; k < w * h; k++) {
    const damp = soaked ? soaked[k] : 0, mask = 1 - (1 - edges[k]) * (1 - damp)
    if (!mask) continue
    const x = k % w, y = (k - x) / w, px = (x + left + .5) * part, py = (y + top + .5) * part, u = px / cell - pool.left - .5, v = py / cell - pool.top - .5
    if (!drawn(halo, pool, u, v, px, py, sheet, k, calm?.[(v | 0) * across + (u | 0)] ? .1 * pull : pull, slides)) continue
    const deep = high[k], long = at(stood, across), hollow = falls * (.05 + .75 * long) * (deep + .04 - .25 * deep * deep), level = mask / Math.max(LEAST, at(paper, across)) * (touched ? touched[k] : 1)
    // All around what was wet it dries with a thin dark rim, where the paper
    // beyond it is dry, if there was water to carry the paint there. In a wash that was left
    // alone for long most of that has been seen to on the grid.
    let more = damp < .3 ? 1 + RIM * rim * (.15 + .95 * long) * (1 - damp / .3) * smooth(1.9 * (1 - soft[k])) * clamp(.6 + .9 * table(px / 14 + 5, py / 14)) : 1
    // The paint that hangs at the shore of a pool dries there, a dark uneven line.
    if (pooled) more *= dried(pooled, pooled.far[k], px, py, rim)
    for (const one of list) {
      const much = at(one.from, across) * level * (one.thick ? 1 + .3 * tooth * deep : Math.max(.12, 1 + one.grain * hollow))
      one.laid += much
      one.dries += one.thick ? much : much * more
      one.to[k] += one.thick ? much : much * more
    }
    // Water that came late has pushed the paint before it, and stopped.
    if (fresh && drawn(fresh, pool, u, v, px, py, sheet, k)) {
      const front = at(fresh.field, across) - .3 * (1 + .45 * table(px / 7 + 31, py / 7) + .6 * table(px / 24 + 17, py / 24) + .5 * tooth * deep), clear = smooth(2.2 * at(fresh.fast, across) - .2)
      const dark = front < -.05 ? 0 : front < 0 ? 1 + front / .05 : Math.max(0, 1 - front / .4) ** 3 * (1 + 2 * tooth * deep)
      if (dark) for (const {to} of list) to[k] *= 1 + sheet.late * clear * 1.5 * dark
    }
  }
  for (const {to, laid, dries} of list) if (dries > 1.001 * laid) for (let k = 0; k < w * h; k++) to[k] *= laid / dries
}
// How much more there is at a place for how close to the shore of a pool it is:
// more in some parts of it than in others.
function dried({wide, water}, far, x, y, rim) {
  const line = .7 + .012 * wide, uneven = clamp(.6 + .9 * table(x / wide * 1.7 + 11, y / wide * 1.7 + 47) + .25 * table(x / 5 + 3, y / 5))
  return 1 + rim * water * uneven * (2.1 * Math.exp(-(((far - line) / line) ** 2)) + .45 * Math.exp(-Math.max(0, far) / (.1 * wide)))
}
// A place on the grid, drawn out along the threads of the paper the way a field
// thins out there. at() reads any field at it. Nothing where there is nothing.
const spot = {n: 0, a: 0, b: 0}
function stand(u, v, w) {
  const i = u | 0, j = v | 0
  spot.n = j * w + i; spot.a = u - i; spot.b = v - j
}
function drawn({field, dx, dy, fast}, {w, h}, u, v, px, py, sheet, k, pull = PULL, [fx, fy] = [0, 0]) {
  if (u < 0 || v < 0 || u >= w - 1 || v >= h - 1) return false
  stand(u, v, w)
  const {n} = spot
  if (field[n] + field[n + 1] + field[n + w] + field[n + w + 1] < .001) return false
  const much = at(fast, w)
  if (much > .02) {
    const x = at(dx, w), y = at(dy, w)
    const {high, scale, w: wide, paper: {tooth}} = sheet, one = Math.round(1.1 * scale * x) + wide * Math.round(1.1 * scale * y)
    let thread = 0
    for (let m = -2; m <= 2; m++) thread += high[k + m * one] ?? 0
    const by = pull * (1 - .8 * Math.max(0, x * fx + y * fy)) * Math.min(1, 3 * much) * ((.12 + .36 * tooth) * thread + .5 * table(px / 5 + 9, py / 5) + .7 * table(px / 17 + 23, py / 17))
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
// The paints of a wash by name: how much there is of each, what it does to
// the light, and how much it grains against the usual one.
const named = ({cover, grain}, colour) => `${colour} ${cover} ${grain}`
function ink(inks, stroke, colour, size) {
  const key = named(stroke, colour)
  if (!inks.has(key)) inks.set(key, {...stroke.cover ? body(colour, stroke.cover) : {takes: absorb(colour)}, grain: 2.5 * stroke.grain, field: new Float32Array(size)})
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

// How wet each pixel of the sheet was from the start, or how far inside a shore. It is
// asked for at every px, and is even between them.
function each({left, top, w, h, scale}, is) {
  const out = new Float32Array(w * h), x0 = Math.floor(left / scale) - 1, y0 = Math.floor(top / scale) - 1, wide = Math.ceil((left + w) / scale) + 2 - x0
  const row = y => Float32Array.from({length: wide}, (_, i) => is(x0 + i, y))
  let above = null, below = null, now = null
  for (let y = 0, k = 0; y < h; y++) {
    const v = (y + top + .5) / scale - y0, j = Math.floor(v), b = v - j
    if (j !== now) { above = j - 1 === now ? below : row(y0 + j); below = row(y0 + j + 1); now = j }
    for (let x = 0; x < w; x++, k++) {
      const u = (x + left + .5) / scale - x0, i = Math.floor(u), a = u - i
      out[k] = (above[i] * (1 - a) + above[i + 1] * a) * (1 - b) + (below[i] * (1 - a) + below[i + 1] * a) * b
    }
  }
  return out
}

// How large a cell of the grid is, in px, and the box that the wash needs then:
// on wet paper it goes far beyond the strokes, and farther down the board. Broad
// water carries less detail, and a long thin line should not cost more than it
// shows. A cell is a whole number of pixels. Paint that covers floats, and goes
// farther: floats says how much of that the wash began with, light the most of it.
const MOST = 40000, HASTE = 3
const RINGS = .022                // how much more dries along an edge then
const RESTS = 360                 // steps that the longest rest is
const RUNS = 100                  // cells down the board, for its slope
function room(box, broad, damp, leans, scale, floats, light) {
  // On dry paper there is only a bead that may break.
  const drips = damp ? 0 : DROPS * (5 * Math.max(...leans.map(lean => Math.hypot(...lean))) > HOLDS)
  const whole = cell => Math.max(1, Math.round(cell * scale)) / scale
  const wider = cell => { const out = damp ? cell * (6 + 16 * damp + 14 * light * damp) : 0; return farther([box[0] - out, box[1] - out, box[2] + out, box[3] + out], drips ? leans.map(lean => lean.map(n => n / Math.hypot(...lean) || 0)) : leans, drips || damp * cell * RUNS) }
  let cell = whole(clamp(.05 * broad, 1, 3.5 + 5 * floats * damp)), all = wider(cell)
  for (let n = 0; n < 4; n++) {
    const least = Math.sqrt((all[2] - all[0]) * (all[3] - all[1]) / MOST)
    if (cell >= least) break
    cell = Math.ceil(least * scale) / scale
    all = wider(cell)
  }
  return {cell, box: all}
}

// How wet it is where a stroke goes, from 0, dry, to 1, flooded.
function standing({w, h, cell, left, top, paper, water}, [x0, y0, x1, y1]) {
  let all = 0, wide = 0
  for (let y = Math.max(0, Math.floor(y0 / cell) - top); y <= Math.min(h - 1, Math.floor(y1 / cell) - top); y++) for (let x = Math.max(0, Math.floor(x0 / cell) - left), k = y * w + x; x <= Math.min(w - 1, Math.floor(x1 / cell) - left); x++, k++) if (paper[k] > .5) {
    all += water[k]
    wide += Math.min(1, paper[k])
  }
  return wide ? 1 - Math.exp(-all / wide) : 0
}
// What the front of a backrun has pushed together stays in the paper there.
function stay({paper, paints}, fresh, late) {
  for (let k = 0; k < paper.length; k++) if (fresh[k]) {
    const share = fresh[k] / Math.max(LEAST, Math.min(1, paper[k])), holds = .4 * late * smooth(share / .15) * smooth((1.2 - share) / .6)
    if (holds) for (const {loose, sunk, still} of paints.values()) if (!still) {
      sunk[k] += holds * loose[k]
      loose[k] -= holds * loose[k]
    }
  }
}

// The strokes of one wash, travelled (hand.js). scale is how many pixels there
// are to a px, and quick is for a stroke that is still being painted: nearly
// the same, sooner. Gives what the dry wash takes from the light and what
// it gives back, if there is paint in it that covers, where it lies, and which
// pixels the strokes have wetted.
export function dry(strokes, {scale, quick}) {
  const {paper, paperSize} = strokes[0], deepAt = deepIn(paper, paperSize)
  const laid = strokes.filter(stroke => !stroke.lift), widest = Math.max(...laid.map(stroke => stroke.wide)), {damp} = strokes[0]
  const wettest = Math.max(damp, ...laid.map(stroke => stroke.pigment ? 0 : stroke.water)), floats = strokes[0].cover
  for (const stroke of strokes) stroke.leans = slope(stroke.board)
  const boxes = laid.map(stroke => around(stroke.points, stroke.kind.edge, 2 + swings(stroke))), side = (n, how) => how(...boxes.map(box => box[n]))
  // Wet paper all around, or a pool on it.
  const pools = damp && laid[0].dab && !laid[0].spatter && !laid[0].cover ? shore(laid.filter(stroke => stroke.dab && !stroke.spatter), damp) : null
  if (pools) boxes.push(...pools.boxes)
  const {cell, box} = room([side(0, Math.min), side(1, Math.min), side(2, Math.max), side(3, Math.max)], widest * (1 + wettest), pools ? 0 : damp, strokes.map(stroke => stroke.leans), scale, floats, Math.max(...laid.map(stroke => stroke.cover)))
  const left = Math.floor(box[0] * scale), top = Math.floor(box[1] * scale), w = Math.ceil(box[2] * scale) - left, h = Math.ceil(box[3] * scale) - top, size = w * h
  const sheet = {left, top, w, h, scale, paper: SHEETS[paper], high: reliefOf(paper, {left, top, w, h, scale}, paperSize), damped: damp, leans: strokes.at(-1).leans, rests: Math.max(...laid.map(({rests}) => rests)), careful: laid.some(({gap}) => gap), late: 0, wet: new Float32Array(size), inks: new Map()}, fields = {near: new Float32Array(size), last: new Uint16Array(size)}
  if (pools) {
    const {ragged} = laid[0], {tooth} = sheet.paper
    sheet.pooled = {far: each(sheet, pools.inside).map((far, k) => far + 1.3 * ragged * tooth * sheet.high[k]), wide: pools.wide, water: laid[0].water}
    sheet.soaked = sheet.pooled.far.map(far => clamp(.5 + far * scale))
  } else if (damp) sheet.soaked = each(sheet, moist(strokes[0], deepAt))
  const pool = pond(box, quick ? Math.ceil(cell * Math.sqrt(HASTE) * scale) / scale : cell, paper, paperSize, quick ? HASTE : 1)
  if (damp) {
    const is = pools ? (x, y) => clamp(.5 + pools.inside(x, y) / pool.cell) : moist(strokes[0], deepAt)
    for (let y = 0, k = 0; y < pool.h; y++) for (let x = 0; x < pool.w; x++, k++) {
      pool.paper[k] = is((x + pool.left + .5) * pool.cell, (y + pool.top + .5) * pool.cell)
      pool.water[k] = damp * pool.paper[k]
    }
  }
  // Damp paper has drunk the water and holds the paint; on standing water it
  // floats, and goes farther. So does it in a wash that is wet enough.
  const last = strokes.lastIndexOf(laid.at(-1))
  let painted = false, runs = false, rested = false, soaks = damp
  strokes.forEach((stroke, n) => {
    const {leans} = stroke
    if (stroke.lift) {
      suck(sheet, stroke, fields, pool)
      return pool.run(8, {mixes: .25 * soaks, dries: .96, leans})
    }
    const {water, pigment, drops} = stroke
    if (!pigment) soaks = Math.max(soaks, water)
    const wetter = Math.max(water, soaks), sinks = pools ? .0015 : damp ? .012 : soaks ? .003 : .012 * clamp(1.7 - 2.1 * water)
    // What is wetter than a wash that has begun to dry runs out in it and pushes the paint
    // before it. That is a backrun, and late says how much of one. Water by itself waits
    // until then, if nothing is said of how long the wash is left alone.
    // On a wash that is flooded there is none, on one that has lost its shine a broad one,
    // and the drier it is the smaller and the sharper.
    let late = 0
    if (painted && !pigment && runs && !rested) {
      pool.run(Math.round(90 * soaks), {mixes: soaks, dries: .99, sinks, leans})
      for (let k = 0; k < pool.water.length; k++) pool.water[k] *= .15
    }
    const stands = n ? standing(pool, around(stroke.points, stroke.kind.edge, 2)) : 0
    if (painted && (!pigment || rested)) late = clamp(5 * (.5 - stands)) * clamp(1.8 * (.8 * water - stands) + .2) * smooth((stroke.wide - 5) / 9)
    runs = pigment > 0
    lay(sheet, stroke, fields, pool, late)
    painted ||= runs
    if (late) {
      // Where that water has come to is where it stops: what runs later does not move it.
      const fresh = pool.paint(FRESH, 0, 0)
      fresh.still = false
      pool.run(Math.round(6 + 60 * stands), {mixes: .03 + .1 * stands, dries: .985, lifts: .3 * late, leans})
      fresh.still = true
      stay(pool, fresh.loose, late)
    }
    const mixes = wetter * (.3 + .25 * Math.max(soaks, stands)) + .6 * Math.max(0, water - .6)
    if (pigment && painted) pool.run(Math.round((1 - .6 * late) * (n === last ? 10 + 90 * wetter : 3 + 7 * wetter)), {mixes, dries: 1 - .02 / (.2 + wetter), sinks, leans})
    if (drops.length && pigment && !(stroke.cover && soaks)) {
      leave(pool, stroke, deepAt)
      // Wet paper drinks more of it than dry paper does.
      pool.run(14 + Math.round(20 * water), {mixes: .1, dries: pools ? .97 : .985, leans})
    }
    if (n === last || stroke.rests) breaks(sheet, stroke, fields, pool)
    if (stroke.rests) {
      // First the paint evens out. Then there is less water, that goes on running down
      // and out to the edges, and takes along what it can.
      const long = Math.round(RESTS * stroke.rests), evens = Math.min(long, 100), dries = (1 - .8 * stroke.rests) ** (1 / long)
      pool.run(evens, {mixes: .6 * mixes, dries, sinks: .001, lifts: .02, rings: RINGS, leans})
      pool.run(long - evens, {mixes: .14 * mixes, dries, sinks: .001, lifts: .02, rings: RINGS, leans})
      rested = true
    }
  })
  settle(sheet, pool)
  const taken = [0, 1, 2].map(() => new Float32Array(size))
  for (const {takes, field} of sheet.inks.values()) for (let c = 0; c < 3; c++) for (let k = 0; k < size; k++) taken[c][k] += field[k] * takes[c]
  const given = laid.some(stroke => stroke.cover) ? give([...sheet.inks.values()], taken, size) : null
  return {left, top, w, h, taken, given, wet: sheet.wet}
}
