// node --test tools/brush/brush.test.mjs
// What must not change by accident, and that the board does what it says.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {test} from 'node:test'
import {paint, settle, washes} from '../../static/js/brush/brush.js'
import {travel} from '../../static/js/brush/hand.js'
import {deepIn} from '../../static/js/brush/paper.js'
import {EXAMPLES} from './examples.js'
import {accents, variant} from './family.js'
import {fromText, RANGES, START, toText} from './settings.js'
import {describe, insert, knobs, nudges, remove, spans, turned} from './steps.js'

const here = import.meta.dirname, HASHES = join(here, 'hashes.json'), SEED = 4

// ---- No painting changes by accident
//
// A hash of the pixels, and of where they lie. When a change is meant to give the
// paintings a new look, look at them first and then write the hashes again:
//   WRITE=1 node --test tools/brush/brush.test.mjs
// They were made with Node 22. Another version may round the last decimal of a sine
// otherwise, so if all of them fail at once on a new Node, look there first.
const hash = (painting, scale) => {
  const {left, top, w, h, data} = paint(painting, {scale})
  return createHash('sha256').update(JSON.stringify([left, top, w, h])).update(data).digest('hex').slice(0, 24)
}
const read = file => fromText(readFileSync(join(here, file), 'utf8'))
const pinned = {
  ...Object.fromEntries(Object.entries(EXAMPLES).map(([name, [, make]]) => [`example ${name}`, () => hash(fromText(toText({seed: SEED, strokes: make(SEED, START)})), 1)])),
  ...Object.fromEntries(readdirSync(join(here, 'pages')).map(name => [`pages/${name}`, () => hash(read(`pages/${name}`), 1)])),
  ...Object.fromEntries(readdirSync(join(here, 'families')).filter(name => name.endsWith('.json')).map(name => [`families/${name}`, () => hash(read(`families/${name}`), 3)])),
}
if (process.env.WRITE) writeFileSync(HASHES, JSON.stringify(Object.fromEntries(Object.entries(pinned).map(([name, make]) => [name, make()])), null, 1) + '\n')
const hashes = JSON.parse(readFileSync(HASHES, 'utf8'))
for (const [name, make] of Object.entries(pinned)) test(`${name} looks as it did`, () => assert.equal(make(), hashes[name]))
test('no painting has gone missing', () => assert.deepEqual(Object.keys(hashes).sort(), Object.keys(pinned).sort()))

// ---- The board

// All that the paint of a painting takes from the light, and where its middle is, in
// px. quick is how it is worked out while the hand still moves.
function weigh(painting, quick = false) {
  let all = 0, x = 0, y = 0, edge = 0
  for (const wash of washes(painting)) {
    const {left, top, w, h, taken} = settle(wash, 1, quick)
    for (let k = 0; k < w * h; k++) {
      const much = taken[0][k] + taken[1][k] + taken[2][k], u = k % w, v = (k - u) / w
      all += much
      x += much * (left + u + .5)
      y += much * (top + v + .5)
      if (u < 2 || v < 2 || u > w - 3 || v > h - 3) edge += much
    }
  }
  return {all, x: x / all, y: y / all, edge: edge / all}
}
// How far the paint has moved because the board leans, and which way, in degrees.
function moved(painting, board, quick) {
  const flat = weigh(painting, quick), to = weigh({...painting, board}, quick), x = to.x - flat.x, y = to.y - flat.y
  return {x, y, far: Math.hypot(x, y), way: (Math.atan2(y, x) * 180 / Math.PI + 360) % 360}
}
const apart = (a, b) => Math.abs((a - b + 540) % 360 - 180)
const row = (y, long = 40) => ({line: [[-long / 2, y], [long / 2, y]]})
const FIELD = {seed: 3, size: 8, water: .9, strokes: [-16, -8, 0, 8, 16].map((y, i) => ({...row(y), wet: i > 0}))}      // wet strokes on dry paper
const POOL = {seed: 3, damp: 1, water: .9, brush: 'quill', size: 6, lean: .15, strokes: [{dab: true, line: [[0, 0]]}]}
const STROKE = {seed: 3, size: 8, water: .8, damp: 1, strokes: [row(0, 24)]}
const WAYS = [0, 45, 90, 135, 180, 225, 270, 315, 20, 110, 250]

for (const [name, painting, most] of [['wet strokes on dry paper', FIELD, 8], ['a pool', POOL, 15], ['a stroke on wet paper', STROKE, 5]]) {
  test(`${name}: the paint goes the way the board leans, diagonals too`, () => {
    const all = WAYS.map(way => ({asked: way, ...moved(painting, {way, much: 25})})), mean = all.reduce((sum, {far}) => sum + far, 0) / all.length
    for (const {asked, way, far} of all) {
      assert.ok(apart(way, asked) < most, `asked for ${asked}, went ${way.toFixed(1)}`)
      assert.ok(Math.abs(far / mean - 1) < .15, `as far in every direction: ${far.toFixed(1)} px towards ${asked}, ${mean.toFixed(1)} on the whole`)
    }
  })
  test(`${name}: the more it leans the farther it goes`, () => {
    const far = [5, 15, 30, 60, 90].map(much => moved(painting, {way: 300, much}).far)
    for (let i = 1; i < far.length; i++) assert.ok(far[i] > far[i - 1], far.join(' '))
    assert.ok(far[4] > 5 * far[0], far.join(' '))
  })
  test(`${name}: no paint is lost, and none is cut off`, () => {
    const flat = weigh(painting)
    for (const way of [0, 90, 225]) {
      const {all, edge} = weigh({...painting, board: {way, much: 90}})
      // The dark rim that it dries with is laid on top of what is there, so there
      // is more of that when more lies at the rim: up to a fifth on an upright board.
      assert.ok(all / flat.all > .97 && all / flat.all < 1.25, `${all / flat.all} of the paint`)
      assert.ok(edge < .001, `${edge} of it at the end of the sheet`)
    }
  })
  test(`${name}: while the hand moves it goes nearly as far`, () => {
    const full = moved(painting, {way: 45, much: 40}), quick = moved(painting, {way: 45, much: 40}, true)
    assert.ok(Math.abs(quick.far / full.far - 1) < .3, `${quick.far} against ${full.far}`)
    assert.ok(apart(quick.way, full.way) < 8)
  })
}

test('the board and the paper have nothing to do with each other', () => {
  const at = (damp, much, water = .8) => ({seed: 5, size: 8, water, damp, board: {way: 90, much}, strokes: [row(0, 60)]})
  const spread = painting => { const {w, h, data} = paint(painting, {scale: 1}); let n = 0; for (let k = 3; k < 4 * w * h; k += 4) if (data[k] > 2) n++; return n }
  // A flat board on wet paper: it spreads, and goes nowhere.
  assert.ok(spread(at(1, 0)) > 2 * spread(at(0, 0)), 'wet paper lets it out')
  assert.ok(Math.abs(weigh(at(1, 0)).y - weigh(at(0, 0)).y) < .5, 'but not down')
  // A steep one under dry paper: it goes down, and stays inside the stroke.
  assert.ok(weigh(at(0, 45)).y - weigh(at(0, 0)).y > 2, 'it runs on dry paper')
  assert.ok(spread(at(0, 45)) < 1.05 * spread(at(0, 0)), 'but not out on it')
  // And dry hair leaves too little water to run.
  assert.ok(weigh(at(0, 45, .1)).y - weigh(at(0, 0, .1)).y < .5, 'only what is wet runs')
})

test('the paint gathers along the side that is low', () => {
  // How much lies in the outer fifth of a field, on each of its sides.
  const wide = 90, wash = {seed: 6, size: 8, water: .9, strokes: Array.from({length: 11}, (_, i) => ({...row(8 * i - 40, wide - 8), wet: i > 0}))}
  const sides = board => {
    const [one] = washes({...wash, board}), {left, top, w, h, taken: [field]} = settle(one, 1), sums = {0: 0, 90: 0, 180: 0, 270: 0}
    let all = 0
    for (let k = 0; k < w * h; k++) {
      const x = left + k % w + .5, y = top + Math.floor(k / w) + .5, much = field[k]
      all += much
      if (x > .3 * wide) sums[0] += much
      if (y > .3 * wide) sums[90] += much
      if (x < -.3 * wide) sums[180] += much
      if (y < -.3 * wide) sums[270] += much
    }
    return Object.fromEntries(Object.entries(sums).map(([way, sum]) => [way, sum / all]))
  }
  const flat = sides({much: 0})
  for (const way of [0, 90, 180, 270]) {
    const now = sides({way, much: 40})
    assert.ok(now[way] > 1.4 * flat[way], `${way}: ${now[way]} against ${flat[way]}`)
    assert.ok(now[(way + 180) % 360] < .75 * flat[(way + 180) % 360], 'and leaves the other side')
  }
  const corner = sides({way: 315, much: 40})
  assert.ok(corner[0] > 1.2 * flat[0] && corner[270] > 1.2 * flat[270], 'in a corner on both of its sides')
})

test('a flat board is the usual one, and the way is down if nothing is said', () => {
  assert.equal(hash(FIELD, 1), hash({...FIELD, board: {way: 200, much: 0}}, 1))
  assert.equal(hash({...FIELD, board: {much: 20}}, 1), hash({...FIELD, board: {way: 90, much: 20}}, 1))
  assert.equal(hash({...FIELD, board: {way: -90, much: 20}}, 1), hash({...FIELD, board: {way: 270, much: 20}}, 1))
})

test('the board can be tipped while the wash is wet', () => {
  const [first, ...rest] = FIELD.strokes, last = rest.pop(), tipped = {...FIELD, strokes: [first, ...rest, {...last, board: {way: 0, much: 40}}]}
  const flat = weigh(FIELD), {x, y} = weigh(tipped)
  assert.ok(x - flat.x > 2 && Math.abs(y - flat.y) < 1.5, `${x - flat.x}, ${y - flat.y}`)
})

// ---- Edges, damp paper and time

// The strength of a wash at a place in px, and how much of its paint lies below a line.
function field(painting) {
  const [one] = washes(painting), {left, top, w, h, taken: [much], wet} = settle(one, 1), sum = below => { let all = 0; for (let k = Math.max(0, below - top) * w; k < w * h; k++) all += much[k]; return all }
  return {left, top, w, h, much, wet, below: y => sum(y) / sum(-1e4), at: (x, y) => much[(Math.floor(y) - top) * w + Math.floor(x) - left] ?? 0}
}
const spread = numbers => { const mean = numbers.reduce((a, b) => a + b) / numbers.length; return Math.sqrt(numbers.reduce((sum, n) => sum + (n - mean) ** 2, 0) / numbers.length) / mean }
const BAND = {seed: 5, board: {way: 90, much: 30}, strokes: [
  {brush: 'flat', size: 12, angle: 6, water: 1, pigment: 0, load: 2, release: .05, line: [[-160, 0], [160, 0]]},
  {brush: 'round', size: 4, water: .9, pigment: .6, load: 1.6, release: .1, lean: 0, wet: true, line: [[-130, 6], [130, 6]]},
]}
const rested = (painting, rests) => ({...painting, strokes: painting.strokes.map((stroke, n) => n === painting.strokes.length - 1 ? {...stroke, rests} : stroke)})

test('the band along the low edge is calm: no lumps and no gaps', () => {
  const {top, h, at} = field(rested(BAND, .8)), dark = Array.from({length: 24}, (_, i) => { let most = 0; for (let x = 0; x < 5; x++) for (let y = top; y < top + h; y++) most = Math.max(most, at(5 * i - 60 + x, y)); return most })
  assert.ok(spread(dark) < .25, dark.map(n => n.toFixed(2)).join(' '))
})
test('the longer it is left, the more runs down the board, and on a flat one nothing does', () => {
  const low = [0, .3, .6, 1].map(rests => field(rested(BAND, rests)).below(14))
  for (let i = 1; i < low.length; i++) assert.ok(low[i] > low[i - 1], low.join(' '))
  assert.ok(low[3] > 1.4 * low[0], low.join(' '))
  const flat = {...BAND, board: {way: 90, much: 0}}
  assert.ok(Math.abs(weigh(rested(flat, 1)).y - weigh(flat).y) < 1.5)
})
test('what is dropped into water spreads less the longer that has stood', () => {
  const pool = rests => ({seed: 5, strokes: [...[-20, 0, 20].map((y, i) => ({brush: 'quill', size: 5, lean: 0, water: 1, pigment: 0, load: 2, wet: i > 0, rests: i === 2 ? rests : 0, line: [[-80, y], [80, y]]})), {size: 7, dab: true, water: .7, pigment: 1.4, wet: true, line: [[0, 0]]}]})
  const far = [0, .5, 1].map(rests => { const {left, top, w, much} = field(pool(rests)); let all = 0, sum = 0; much.forEach((n, k) => { all += n; sum += n * Math.hypot(left + k % w, top + Math.floor(k / w)) }); return sum / all })
  assert.ok(far[1] < .9 * far[0] && far[2] < far[1], far.join(' '))
})
test('on damp paper the paint stays by the stroke, on all of its sides', () => {
  const out = damp => { const {left, w, top, h, much} = field({seed: 5, size: 8, water: .8, damp, strokes: [row(0, 120)]}), side = [0, 0]; let all = 0; for (let k = 0; k < w * h; k++) { const x = left + k % w, y = top + Math.floor(k / w); if (Math.abs(x) > 50) continue; all += much[k]; if (Math.abs(y) > 13) side[+(y > 0)] += much[k] } return side.map(n => n / all) }
  const far = [0, .1, .2, .3, .45, .7, 1].map(out)
  for (let i = 1; i < far.length; i++) assert.ok(far[i][0] + far[i][1] >= far[i - 1][0] + far[i - 1][1] - .01, far.join(' '))
  for (const [up, down] of far.slice(1, 5)) assert.ok(up + down < .12 && Math.abs(up - down) < .04, far.join(' '))
  assert.ok(far[6][0] + far[6][1] > .1)
})
test('it creeps out everywhere on damp paper, and not in flaps', () => {
  // In parts of 10 px along the stroke, how much more lies outside it where that is most.
  for (const damp of [.1, .2, .3, .45]) for (const seed of [1, 2, 3]) {
    const {left, top, w, much} = field({seed, size: 8, water: .8, damp, strokes: [row(0, 160)]}), parts = []
    for (let x = -60; x < 60; x += 10) for (const side of [-1, 1]) { let sum = 0; for (let u = x; u < x + 10; u++) for (let y = 13; y < 60; y++) sum += much[(side * y - top) * w + u - left] ?? 0; parts.push(sum) }
    const flap = (Math.max(...parts) - parts.sort((a, b) => a - b)[12]) / (much.reduce((a, b) => a + b) / 16)
    assert.ok(flap < .045, `${flap} at ${damp}, seed ${seed}`)
  }
})
test('ragged makes the edge uneven, and 0 makes it calm', () => {
  const edge = ragged => { const {left, top, w, h, wet} = field({seed: 5, size: 14, water: .6, ragged, strokes: [row(0, 200)]}), low = []; for (let x = -70; x < 70; x++) { let y = h - 1; while (y && wet[y * w + x - left] < .5) y--; low.push(y + top) } return low.slice(1).reduce((sum, y, i) => sum + Math.abs(y - low[i]), 0) }
  const [calm, usual, rough] = [0, .5, 1].map(edge)
  assert.ok(calm < usual && usual < rough, `${calm} ${usual} ${rough}`)
})
test('the edge of a very broad brush swings, and has no teeth and no holes behind it', () => {
  const {left, top, w, h, wet} = field({seed: 5, paper: 'hot', brush: 'flat', size: 40, angle: 0, water: 1, load: 2, release: 0, speed: .2, ragged: .8, press: [1, 1], strokes: [row(0, 420)]}), edge = []
  for (let x = -150; x < 150; x++) {
    let y = h - 1
    while (y && wet[y * w + x - left] < .5) y--
    edge.push(y + top)
    for (; y + top > 0; y--) assert.ok(wet[y * w + x - left] > .4, `a hole at ${x}, ${y + top}`)
  }
  const jump = Math.max(...edge.slice(1).map((y, i) => Math.abs(y - edge[i])))
  assert.ok(jump <= 4 && Math.max(...edge) - Math.min(...edge) > 4, `${jump}, from ${Math.min(...edge)} to ${Math.max(...edge)}`)
})

// ---- The paper, the grain and what lands beside the brush

const PAPERS = ['hot', 'cold', 'rough'], rising = list => list.every((n, i) => !i || n > list[i - 1]), said = list => list.map(n => n.toFixed(3)).join(' ')
// The middle of a stroke: what lies there, against the soft tone round it.
const speckled = painting => { const {at} = field(painting), all = []; for (let x = -40; x < 40; x++) for (let y = -5; y < 6; y++) { let near = 0; for (let u = -4; u <= 4; u++) near += at(x + u, y) + at(x, y + u); all.push(at(x, y) / (near / 18 || 1)) } return spread(all) }
const holes = painting => { const {at} = field(painting); let none = 0, n = 0; for (let x = -60; x < 60; x++) for (let y = -6; y < 7; y++) { n++; none += at(x, y) < .02 } return none / n }
const WET = {seed: 5, size: 12, water: 1, pigment: .8, release: .1, strokes: [row(0, 140)]}, THIRSTY = {seed: 5, size: 12, water: .15, load: .45, speed: .7, strokes: [row(0, 160)]}
test('the deeper the hollows, the more paint gathers in them and the more a dry brush leaves', () => {
  const grain = PAPERS.map(paper => speckled({...WET, paper})), bare = [1, 2, 3, 4].map(seed => PAPERS.map(paper => holes({...THIRSTY, seed, paper}))).reduce((sum, one) => sum.map((n, i) => n + one[i] / 4), [0, 0, 0])
  assert.ok(rising(grain) && grain[2] > 2 * grain[0], said(grain))
  assert.ok(bare[1] > 1.5 * bare[0] && bare[2] > 1.3 * bare[1], said(bare))
  assert.equal(holes({...WET, paper: 'rough'}), 0, 'a full brush covers rough paper too')
})
test('wet paint lies in the hollows, and dry paint on the hills between them', () => {
  const deep = deepIn('rough'), leans = painting => { const {at} = field(painting); let much = 0, sum = 0; for (let x = -50; x < 50; x++) for (let y = -6; y < 7; y++) { much += at(x, y); sum += at(x, y) * deep(x + .5, y + .5) } return sum / much }
  assert.ok(leans({...WET, paper: 'rough'}) > .05, 'wet')
  assert.ok(leans({...THIRSTY, paper: 'rough'}) < -.02, 'dry')
})
test('the surface has as much of hills as of hollows, and no way of its own', () => {
  for (const paper of PAPERS) {
    const deep = deepIn(paper), next = [0, 0]
    let mean = 0
    for (let x = 0; x < 200; x++) for (let y = 0; y < 200; y++) { const here = deep(x, y); mean += here / 4e4; next[0] += (deep(x + 2, y) - here) ** 2; next[1] += (deep(x, y + 2) - here) ** 2; assert.ok(Math.abs(here) <= 1) }
    assert.ok(Math.abs(mean) < .05, `${paper}: ${mean}`)
    assert.ok(Math.abs(next[0] / next[1] - 1) < .1, `${paper}: ${next}`)
  }
})
test('coarse pigment grains, and fine pigment gets farther on wet paper', () => {
  const grain = [0, .4, 1].map(grain => speckled({...WET, grain}))
  assert.ok(rising(grain), said(grain))
  const far = [0, 1].map(grain => { const {top, w, much} = field({seed: 5, size: 8, water: .8, damp: 1, grain, strokes: [row(0, 120)]}); let all = 0, sum = 0; much.forEach((n, k) => { all += n; sum += n * Math.abs(top + Math.floor(k / w)) }); return sum / all })
  assert.ok(far[0] > 1.05 * far[1], said(far))
})
test('a rim is made of what the wash had, and does not get blacker for ever', () => {
  const wash = (rests, pigment = .5) => ({seed: 4, water: .85, pigment, load: 1.8, release: .05, press: [1, 1], brush: 'quill', size: 2, lean: 0, strokes: [-20, 0, 20].map((y, i) => ({...row(y, 120), wet: i > 0, ...i === 2 && {rests}}))})
  const [soon, late] = [0, 1].map(rests => weigh(wash(rests)).all)
  assert.ok(Math.abs(late / soon - 1) < .06, `${soon} ${late}`)
  const most = pigment => { const much = [...field(wash(1, pigment)).much].sort((a, b) => a - b), wet = much.filter(n => n > .02); return wet[Math.floor(.995 * wet.length)] / wet[wet.length >> 1] }
  assert.ok(most(1.4) < most(.3), 'a strong colour crowds less than a weak one')
})
test('water that falls into a wash leaves a front when that is half dry, and none when it is flooded', () => {
  const front = rests => { const {at} = field({seed: 5, water: .9, pigment: .5, load: 1.8, release: .05, press: [1, 1], brush: 'quill', size: 3, lean: 0, strokes: [...[-24, 0, 24].map((y, i) => ({...row(y, 170), wet: i > 0, ...i === 2 && {rests}})), {...row(0, 1), size: 2, dab: true, water: 1, pigment: .1, wet: true}]}), ring = r => { let sum = 0; for (let a = 0; a < 64; a++) sum += at(r * Math.cos(a / 32 * Math.PI), r * Math.sin(a / 32 * Math.PI)); return sum / 64 }; const by = Array.from({length: 32}, (_, i) => ring(4 + i)); return Math.max(...by.slice(2).map((n, i) => n - by[i])) / by.at(-1) }
  const [flooded, half] = [0, .6].map(front)
  assert.ok(half > 1.5 * flooded, `${flooded} ${half}`)
})
test('a bead breaks on a steep board with much water, and not else', () => {
  const low = (much, water) => {
    const {top, w, h, wet} = field({seed: 5, water, pigment: .4, load: 1.8, release: .05, press: [1, 1], brush: 'quill', size: 2, lean: 0, board: {way: 90, much}, strokes: [-20, 0, 20].map((y, i) => ({...row(y, 120), wet: i > 0, ...i === 2 && {rests: .4}}))})
    let y = h - 1
    while (y && !wet.subarray(y * w, (y + 1) * w).some(n => n > .5)) y--
    return y + top
  }
  assert.ok(Math.abs(low(35, 1) - low(0, 1)) < 3 && Math.abs(low(90, .4) - low(0, .4)) < 3, 'it holds')
  assert.ok(low(90, 1) > low(0, 1) + 20, 'it breaks')
})
test('an edge frays with the hollows of the paper, on the side of the belly most of all', () => {
  const uneven = (paper, up) => {
    const {left, top, w, h, wet} = field({seed: 5, paper, size: 14, water: .85, strokes: [row(0, 200)]}), edge = []
    for (let x = -70; x < 70; x++) {
      let y = up ? 0 : h - 1
      while (y > 0 || up) { if (wet[y * w + x - left] >= .5) break; y += up ? 1 : -1 }
      edge.push(y + top)
    }
    return edge.slice(1).reduce((sum, y, i) => sum + Math.abs(y - edge[i]), 0) / edge.length
  }
  const both = PAPERS.map(paper => [uneven(paper, true), uneven(paper, false)]), most = both.map(sides => Math.max(...sides))
  assert.ok(rising(most) && most[1] > 1.5 * most[0], said(most))
  assert.ok(Math.max(...both[1]) > 1.3 * Math.min(...both[1]), said(both[1]))
})
test('water dropped into the middle pushes the paint out to the edge', () => {
  const wet = {brush: 'quill', lean: 0, water: .8, pigment: 0, press: [1, 1]}, round = r => Array.from({length: 25}, (_, i) => [r * Math.cos(i / 4), .8 * r * Math.sin(i / 4)])
  const ring = last => {
    const {at} = field({seed: 5, strokes: [{...wet, size: 8, line: round(24)}, {...wet, size: 8, dab: true, wet: true, line: [[0, 0]], rests: .3}, {size: 5, water: .5, pigment: .9, load: 1.6, wet: true, line: round(45), rests: last ? .2 : .7}, ...last ? [{...wet, size: 6, water: 1, dab: true, wet: true, line: [[0, 0]], rests: .5}] : []]})
    let middle = 0, edge = 0
    for (let x = -10; x < 11; x++) for (let y = -10; y < 11; y++) middle += at(x, y) / 441
    for (const [x, y] of round(46)) edge += at(Math.round(x), Math.round(y)) / 25
    return edge / middle
  }
  assert.ok(ring(true) > 1.3 * ring(false), said([ring(true), ring(false)]))
})
test('strength lets a stroke fade to nothing, and ends sets those apart', () => {
  const {at} = field({seed: 5, size: 10, press: [1, 1], strokes: [{...row(0, 120), strength: [1, 0]}]}), part = x => { let sum = 0; for (let u = 0; u < 10; u++) sum += at(x + u, 0); return sum }
  assert.ok(part(-50) > 8 * part(48), `${part(-50)} ${part(48)}`)
  const end = ends => { const {left, top, w, wet} = field({seed: 5, brush: 'flat', size: 12, angle: 0, water: .5, load: 1.6, release: .1, speed: .2, ragged: .1, ends, strokes: [row(0, 120)]}), out = []; for (let y = -14; y < 15; y++) { let x = w - 1; while (x && wet[(y - top) * w + x] < .5) x--; out.push(x + left) } return out.slice(1).reduce((sum, x, i) => sum + Math.abs(x - out[i]), 0) }
  assert.ok(end(1) > 2 * end(0), `${end(0)} ${end(1)}`)
})
test('drops land around the line, most of them small, and more of them with more paint', () => {
  const thrown = more => travel({...washes({seed: 4, strokes: [{size: 6, spatter: 40, line: [[-60, 0], [60, 0]], ...more}]})[0][0]}).points, some = thrown({}), sizes = some.map(({half}) => half).sort((a, b) => a - b)
  assert.ok(some.every(({x, y}) => Math.abs(y) <= 40 && Math.abs(x) <= 100))
  assert.ok(sizes[sizes.length >> 1] < .45 * sizes.at(-1), sizes.map(n => n.toFixed(1)).join(' '))
  assert.ok(thrown({load: 2}).length > 1.8 * some.length)
})

// ---- Steps, values side by side and siblings

const DRY = {seed: 7, strokes: [-60, 0, 60].map(x => ({size: 6, line: [[x, 0], [x + 30, 8]]}))}
const each = painting => washes(painting).map(wash => { const {left, top, taken: [much]} = settle(wash, 1); return [left, top, ...much.slice(0, 4000)].join() })
test('a step taken out or put in leaves the others as they were', () => {
  const was = each(DRY), without = {...DRY, strokes: remove(DRY.strokes, 1)}
  assert.deepEqual(each(without), [was[0], was[2]])
  assert.deepEqual(each(fromText(toText(without))), [was[0], was[2]], 'in a file too')
  const more = each({...DRY, strokes: insert(DRY.strokes, 1, {size: 4, line: [[0, 40], [20, 44]]})})
  assert.deepEqual([more[0], ...more.slice(2)], was)
  assert.deepEqual(each({...DRY, strokes: insert(without.strokes, 1, DRY.strokes[1])}).filter((_, n) => n !== 1), [was[0], was[2]], 'and not when it is put back')
})
test('the steps say what is wet when', () => {
  const read = name => fromText(toText({seed: 1, strokes: EXAMPLES[name][1](1, START)})), said = describe(read('drop'))
  assert.deepEqual(spans(read('drop')), [[0, 4]])
  assert.deepEqual(said.map(({title}) => title), ['Vatten, ett drag', 'Vatten, ett drag', 'Vatten, ett drag', 'Färg, en dutt', 'Färg, en dutt'])
  assert.match(said[0].says, /torrt papper/)
  assert.match(said[3].says, /rinner ut i vattnet/)
  assert.match(describe(read('blend'))[3].says, /blandar sig/)
  assert.match(describe(DRY)[1].says, /över steg 1 som har torkat/)
})
test('values side by side: the one it has is there, and only that step is another', () => {
  const painting = fromText(toText({seed: 3, strokes: EXAMPLES.blend[1](3, START)})), n = 3
  for (const key of knobs(painting, n)) {
    const all = nudges(painting, n, key)
    assert.ok(all.length >= 3 && all.filter(({now}) => now).length === 1, key)
    for (const {painting: other, value, now} of all) {
      if (now) { assert.equal(other, painting); continue }
      assert.notDeepEqual(other, painting, `${key} ${value}`)
      const changed = other.strokes.flatMap((stroke, i) => stroke === painting.strokes[i] ? [] : [i])
      assert.ok(changed.length <= 1 && (key === 'damp' ? changed[0] === 0 : !changed.length || changed[0] === n), `${key}: ${changed}`)
      if (RANGES[key]) assert.ok(value >= RANGES[key][1] && value <= RANGES[key][2], `${key} ${value}`)
    }
  }
  assert.equal(turned(painting, n, 'pigment', 1).strokes[n].pigment, 1)
})
test('a sibling has a number, and the same number is always the same painting', () => {
  const painting = read('families/send.json'), steps = accents(painting), how = {fresh: true, steps, moves: 1, strength: .15, hue: 8}
  assert.ok(steps.length > 0)
  const five = variant(painting, 5, how), six = variant(painting, 6, how)
  assert.equal(five.seed, 5)
  assert.deepEqual(variant(painting, 5, how), five)
  assert.notDeepEqual(five.strokes, six.strokes)
  five.strokes.forEach((stroke, n) => { if (!steps.includes(n)) assert.deepEqual(stroke, painting.strokes[n]) })
  assert.equal(hash(fromText(toText(five)), 1), hash(fromText(toText(fromText(toText(five)))), 1), 'and out of a file')
})

// ---- Files

test('a file keeps how uneven, how long and whose chance', () => {
  const [stroke] = fromText('{"strokes": [{"ragged": 0.2, "rests": 0.7, "nth": 4, "line": [[0, 0]]}]}').strokes
  assert.deepEqual([stroke.ragged, stroke.rests, stroke.nth], [.2, .7, 4])
  const [odd] = fromText('{"strokes": [{"ragged": 7, "rests": -1, "nth": -2, "line": [[0, 0]]}]}').strokes
  assert.deepEqual([odd.ragged, odd.rests, odd.nth], [1, 0, undefined])
})

test('a file keeps the paper, and what is not one is cold pressed', () => {
  const painting = {...FIELD, paper: 'rough'}, strokes = [{grain: .8, strength: [1, 0, 9], ends: [0, 4], spatter: 25, line: [[0, 0]]}, {ends: .3, line: [[0, 0]]}]
  assert.equal(fromText(toText(painting)).paper, 'rough')
  assert.notEqual(hash(fromText(toText(painting)), 1), hash(FIELD, 1))
  for (const paper of ['silk', 'constructor', 7, undefined]) assert.equal(fromText(JSON.stringify({paper, strokes: []})).paper, 'cold')
  const [first, second] = fromText(JSON.stringify({strokes})).strokes
  assert.deepEqual([first.grain, first.strength, first.ends, first.spatter, second.ends], [.8, [1, 0, 3], [0, 1], 25, .3])
})
test('a file keeps the board', () => {
  const painting = {...FIELD, varies: .4, board: {way: 292.5, much: 17.25}}, again = fromText(toText(painting))
  assert.deepEqual(again.board, painting.board)
  assert.deepEqual(fromText(toText(again)), again)
  const {strokes, seed, varies, board, ...common} = painting, written = {seed, varies, board, strokes: strokes.map(stroke => ({...common, ...stroke}))}
  assert.equal(hash(fromText(toText(written)), 1), hash(painting, 1))
})
test('a painting made larger can have a paper as much larger', () => {
  const real = deepIn('cold'), larger = deepIn('cold', 2.5)
  for (const [x, y] of [[0, 0], [13.2, 40], [-7, 311.5]]) assert.ok(Math.abs(larger(2.5 * x, 2.5 * y) - real(x, y)) < 1e-6)
  const old = '{"strokes": [{"line": [[0, 0]]}]}'
  assert.equal(fromText(old).paperSize, 1)
  assert.equal(fromText(toText({...fromText(old), paperSize: 2.5})).paperSize, 2.5)
  assert.ok(!toText(fromText(old)).includes('paperSize'), 'only written when it is used')
})
test('a file without a board is painted on a flat one', () => {
  const old = '{"seed": 3, "strokes": [{"size": 8, "damp": 1, "line": [[0, 0], [40, 0]]}]}'
  assert.deepEqual(fromText(old).board, {way: 90, much: 0})
  assert.ok(!toText(fromText(old)).includes('board'))
})
test('a stroke in a file can have a board of its own', () => {
  const one = {seed: 1, board: {way: 90, much: 10}, strokes: [{board: {way: 180, much: 30}, line: [[0, 0], [9, 0]]}, {line: [[0, 9], [9, 9]]}]}, [first, second] = washes(fromText(toText(one)))
  assert.deepEqual([first[0].board, second[0].board], [{way: 180, much: 30}, {way: 90, much: 10}])
})
test('a board that is out of bounds is moved to within them', () => {
  const board = given => fromText(JSON.stringify({board: given, strokes: []})).board
  assert.deepEqual(board({way: 450, much: 200}), {way: 90, much: 90})
  assert.deepEqual(board({way: -45, much: -5}), {way: 315, much: 0})
  assert.deepEqual(board({way: 'up', much: null}), {way: 90, much: 0})
  assert.deepEqual(board(null), {way: 90, much: 0})
  assert.deepEqual(board(7), {way: 90, much: 0})
})
