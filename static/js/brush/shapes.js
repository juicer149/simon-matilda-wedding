// What can be painted, as the strokes a right-handed painter makes, in order.
// Nothing is filled in: one stroke is one petal, one leaf, one lobe, and an
// area is gone over with the brush. Each gives
// a list of strokes for a painting (brush.js), in px, with its root or its
// middle at the origin.
import {curve} from './../pen/shapes.js'
import {KINDS, sizeFor} from './kinds.js'

// The strokes moved to a place, turned by some degrees and made larger. The
// brush, and how it is held, follow.
export function place(strokes, x, y, {turn = 0, size = 1} = {}) {
  const c = Math.cos(turn * Math.PI / 180) * size, s = Math.sin(turn * Math.PI / 180) * size
  return strokes.map(stroke => {
    const out = {...stroke, line: stroke.line.map(([u, v, ...rest]) => [x + u * c - v * s, y + u * s + v * c, ...rest])}
    if (stroke.angle !== undefined) out.angle = [stroke.angle].flat().map(angle => angle + turn)
    if (size !== 1) out.size = sizeFor(stroke.brush ?? 'round', KINDS[stroke.brush ?? 'round'].wide(stroke.size) * size)
    return out
  })
}

// A plus sign: across, and then down through it while it is wet. On dry paper:
// so small a thing would only be a smudge on wet. It is set down in one place
// and pulled thinner, and the paint is on its way out at the end.
export function plus(size, random, {broad = size * .21, pigment = .72, damp = 0, water = .7, ...brush} = {}) {
  const j = (n = .03) => random.between(-n, n) * size, half = size / 2, one = {size: sizeFor('round', broad), lean: .25, angle: 235, damp, water, load: 1.2, release: 4, ...brush}
  return [
    {...one, pigment, line: curve([-half, .06 * size + j()], [-.2 * size, -.02 * size + j()], [.2 * size, -.05 * size + j()], [half * .98, -.01 * size + j()]), press: [.6, 1.1, .85, .7, .95, .5]},
    {...one, pigment: pigment * .9, line: curve([j() + .04 * size, -half], [-.05 * size + j(), -.2 * size], [-.04 * size + j(), .2 * size], [.03 * size + j(), half * 1.02]), press: [.7, 1.1, .8, .8, .9, .3], wet: true},
  ]
}

// A leaf like the ivy's, hanging from its root. A few pale strokes first, that
// dry behind it. Then a stroke for each lobe, from the root out to its point,
// and shorter ones beside it that end in teeth, with slivers of paper between
// the lobes. While it is wet, dark paint is set down at the root and in some of
// the points, and runs a little way in.
export function leaf(size, random, {pale = [188, 166, 96], dark = [106, 98, 40], lobes = 5, spread = 200, water = .65, pigment = .3, strong = .78} = {}) {
  const behind = [], front = [], last = [], middle = (lobes - 1) / 2
  const to = ([x, y], turn, r) => [x + r * Math.cos(turn * Math.PI / 180), y + r * Math.sin(turn * Math.PI / 180)]
  // From one place out in a direction, bending on the way.
  const line = (from, turn, long, bend) => curve(from, to(from, turn, long / 3), to(from, turn + bend * .4, long * .68), to(from, turn + bend, long), 20)
  const brush = (broad, more) => ({size: sizeFor('round', broad), water, lean: .1, ...more})

  // The outer ones first: those in the middle are nearer.
  for (const i of Array.from({length: lobes}, (_, i) => i).sort((a, b) => Math.abs(b - middle) - Math.abs(a - middle))) {
    const far = middle ? (i - middle) / middle : 0, turn = far * spread / 2 + random.between(-7, 7), long = size * (1.1 - .4 * Math.abs(far) ** 1.3) * random.between(.88, 1.08)
    const bend = random.between(-8, 8) - 34 * far, broad = Math.min(long * .5, size * .4) * random.between(.88, 1.1), rib = line(to([0, 0], turn, .05 * size), turn, long, bend)
    if (random.chance(.35)) behind.push(brush(broad, {line: line(to([0, 0], turn + 14, .2 * size), turn + random.between(-16, 16), long * .85, bend), press: [.12, .8, 1.1, .8, .3, .05, 0], pigment: pigment * .5, colour: pale}))
    front.push(brush(broad, {line: rib, press: [.2, .8, 1.15, 1, .7, .4, .18, .06, 0], pigment: pigment * random.between(.8, 1.15), colour: pale, load: random.between(.8, 1.2), wet: !!front.length, gap: 1.8}))
    // The teeth: strokes that leave the rib and are lifted at the side.
    for (const side of random.chance(.5) ? [-1, 1] : [1, -1]) for (const [t, share] of Math.abs(far) > .8 ? [[.35, .5]] : [[.22, .5], [.5, .38]]) if (random.chance(.85)) {
      const from = rib[Math.round((t + random.between(-.04, .04)) * 20)]
      front.push(brush(broad * .56, {line: line(from, turn + bend * t + side * random.between(30, 46), long * share * random.between(.9, 1.15), -side * 22), press: [.7, 1, .85, .5, .2, .05, 0], pigment: pigment * random.between(.5, .8), colour: pale, wet: true}))
    }
    // Set down in the point, and drawn in along one side until it is empty.
    if (random.chance(Math.abs(far) < .1 ? .9 : .5)) last.push(brush(broad * .3, {line: rib.slice(11).reverse(), press: [.12, .3, .6, .8, .6, .3, .1], pigment: strong * random.between(.8, 1.2), colour: dark, into: pale, load: .5, release: 3, water: .3, wet: true}))
    last.push(brush(broad * .42, {line: rib.slice(0, 13), press: [.7, .9, .8, .5, .2, 0], pigment: strong * random.between(.5, 1), colour: dark, into: pale, load: .6, release: 2.5, water: .5, wet: true}))
  }
  return [...behind, ...front, ...last]
}

// A small leaf or bud: one press of the brush, from the stalk and out. Some get
// a second, shorter one beside it.
export function touch(size, random, {colour = [222, 158, 66], dark = [168, 110, 40], water = .65, pigment = .42, second = random.chance(.55)} = {}) {
  const side = random.chance(.5) ? 1 : -1, one = (turn, long, broad, wet) => {
    const bend = random.between(-.2, .2) * long
    return place([{
      size: sizeFor('round', broad), lean: .1, water, pigment: pigment * random.between(.8, 1.2), colour: dark, into: colour, load: random.between(.6, 1), wet, gap: .7,
      line: curve([0, 0], [long * .3, bend * .3], [long * .65, bend], [long, bend * .5], 14), press: [.12, random.between(.6, .9), 1.1, .9, random.between(.4, .6), .15, .03, 0],
    }], 0, 0, {turn})
  }
  return [...one(second ? -14 * side : 0, size, size * random.between(.32, .46), false), ...second ? one(random.between(26, 44) * side, size * random.between(.5, .72), size * random.between(.26, .36), true) : []]
}

// A stalk along a line, with the long thin brush. It is pressed at the knots,
// where sometimes a spur leaves it, and between them it nearly lifts and the
// colour comes and goes.
export function stalk(line, random, {broad = 1.8, colours = [[168, 122, 50], [212, 160, 78], [146, 124, 60]], water = .45, pigment = .5, reach = 38} = {}) {
  const out = []
  let lean = 0
  const bent = line.map(([x, y], i) => {
    if (i) lean += random.between(-.3, .3) - .16 * lean
    return [x + lean, y - lean * .6]
  })
  for (let i = 0; i < bent.length - 2;) {
    const far = reach * random.between(.45, 1.5), part = [bent[i]]
    let length = 0
    while (++i < bent.length && length < far) { part.push(bent[i]); length += Math.hypot(bent[i][0] - part.at(-2)[0], bent[i][1] - part.at(-2)[1]) }
    if (i < bent.length && random.chance(.85)) i--
    const knots = Math.max(3, Math.round(length / 4.5))
    const brush = {brush: 'rigger', size: sizeFor('rigger', broad * random.between(.9, 1.2)), water, load: random.between(.4, 1), release: random.between(1, 4), pigment: pigment * random.between(.6, 1.15), colour: colours[Math.floor(random() ** 1.4 * colours.length)]}
    out.push({...brush, line: part, press: [random.between(.3, .8), ...Array.from({length: knots}, () => random.chance(.25) ? random.between(.8, 1.4) : random.between(.12, .45)), random.between(.1, .5)]})
    if (random.chance(.45) && part.length > 3) {
      const [x, y] = part[1], [u, v] = part[3], a = Math.atan2(v - y, u - x) + (random.chance(.5) ? 1 : -1) * random.between(.4, .9), long = broad * random.between(1.5, 3)
      out.push({...brush, line: [[x, y], [x + long * Math.cos(a) / 2, y + long * Math.sin(a) / 2], [x + long * Math.cos(a), y + long * Math.sin(a)]], press: [1, .6, .1], wet: true})
    }
  }
  return out
}

// Light on what is dark and has dried, with paint that covers. What lies under
// it must be painted first.
const LIGHT = {cover: 1, release: 0, water: .6, load: 1.4, speed: .2, lean: 0}
const paler = (colour, much) => colour.map(value => value + (255 - value) * much)
// Set down round, with its middle at the origin. It has to move a little, or the
// belly is laid down beside the tip.
function dab(broad, random) {
  const way = random.between(0, 2 * Math.PI), far = Math.max(.4, .15 * broad), x = far * Math.cos(way), y = far * Math.sin(way)
  return {size: sizeFor('round', broad), line: [[-x, -y], [x, y]], press: [1, 1]}
}

// A star: a dot of the brush, size px across. With rays it is a cross that is
// as large, thin and lifted at the ends, with a faint light round the middle.
export function star(size, random, {rays = 0, colour = [255, 250, 232], pigment = 1, broad = rays ? Math.max(1.6, size * .09) : size, ...brush} = {}) {
  const one = {...LIGHT, colour, ...brush}, dot = {...one, ...dab(broad, random), pigment}
  if (!rays) return [dot]
  const turn = random.between(-3, 3), far = size / 2
  const ray = (way, long) => place([{...one, brush: 'rigger', size: sizeFor('rigger', Math.max(.9, broad * .45)), pigment: pigment * .8, line: [[0, 0], [long * .35, 0], [long, 0]], press: [1, .5, .25, .08, 0]}], 0, 0, {turn: way + turn})
  return [
    {...one, damp: 1, water: 1, ...dab(size * .16, random), pigment: pigment * .35},
    ...Array.from({length: rays}, (_, i) => ray(90 + 360 * i / rays, far * (i % 2 ? .8 : 1) * random.between(.9, 1.05))).flat(),
    dot,
  ]
}

// The light round a lamp or a flame, some size px across and without an edge:
// dabs on wetted paper, the broad and faint ones first, each dry before the
// next. core is the colour in the middle.
export function glow(size, random, {colour = [255, 200, 118], core = paler(colour, .75), pigment = 1, ...brush} = {}) {
  const dabs = [[.34, .3, paler(colour, .45)], [.22, .4, paler(colour, .15)], [.12, .6, colour], [.05, 1, core]]
  return dabs.map(([share, much, tone]) => ({...LIGHT, damp: 1, water: 1, ...dab(size * share, random), pigment: pigment * much, colour: tone, ...brush}))
}

// A pool, some size px across: the brush set down once or twice on very wet
// paper. It runs out as it likes, and dries darkest along its shore.
export function pool(size, random, {pigment = .55, water = .9, twice = random.chance(.6), ...brush} = {}) {
  const drop = (share, way, far) => ({brush: 'quill', size: sizeFor('quill', size * share), lean: .15, damp: 1, water, pigment: pigment * random.between(.85, 1.15), dab: true, ...brush, line: [[far * size * Math.cos(way), far * size * Math.sin(way)]]}), way = random.between(0, 2 * Math.PI)
  return twice ? [drop(.25, way, .07), {...drop(random.between(.12, .18), way + Math.PI + random.between(-.7, .7), .25), wet: true}] : [drop(.31, 0, 0)]
}

// A large and very pale field, w by h px, for a ground to put other things on: clear water
// in broad dabs that run together, and then weak paint let in from the side that is up.
// It dries with a hard edge where the paint got to the shore, and has none where only
// water did. blooms is how many drops of water fall into it when it has nearly dried.
export function veil(w, h, random, {colour, pigment = .22, rests = .85, blooms = 0, way = random.between(0, 2 * Math.PI), ...brush} = {}) {
  const broad = Math.min(200, .3 * Math.min(w, h)), quill = sizeFor('quill', broad), reach = 1.4 * broad, columns = Math.max(1, Math.round(w / reach)), rows = Math.max(1, Math.round(h / reach)), off = much => random.between(-much, much)
  const at = (n, many, far) => many > 1 ? (2 * n / (many - 1) - 1) * Math.max(0, far / 2 - reach) : 0, one = {brush: 'quill', water: 1, damp: 1, colour, ragged: .75, ...brush}
  const water = Array.from({length: columns * rows}, (_, i) => ({...one, size: quill, dab: true, pigment: 0, lean: .1, line: [[at(i % columns, columns, w) + off(.12 * broad), at(Math.floor(i / columns), rows, h) + off(.12 * broad)]], ...i && {wet: true}}))
  const side = [Math.cos(way), Math.sin(way)], from = far => [side[0] * w * far, side[1] * h * far], along = [-side[1] * w, side[0] * h]
  const paint = [.42, .12].map((far, i) => ({...one, size: sizeFor('quill', broad * .8), wet: true, pigment: pigment * (i ? .6 : 1) * random.between(.85, 1.15), lean: 0, load: 2, release: .1, press: [1, 1], line: [-.32, 0, .32].map(t => from(far + off(.05)).map((v, k) => v + t * along[k] + off(.1 * broad)))}))
  // One drop is round. A few, and they run together, are not.
  const drops = Array.from({length: blooms}, () => { const [x, y] = [off(.3 * w), off(.3 * h)], far = .28 * broad; return [far, .7 * far, .5 * far].map((size, i) => ({...one, size: sizeFor('quill', size), dab: true, wet: true, pigment: 0, lean: .1, line: [[x + (i && off(.8 * far)), y + (i && off(.8 * far))]]})) }).flat()
  return [...water, paint[0], {...paint[1], rests}, ...drops.map((drop, i) => i < drops.length - 1 ? drop : {...drop, rests: .4})]
}

// Something pale lifted out of what lies there, some size px across: paper that
// is dabbed a few times side by side. Clouds, mist, or light on water. With wet
// it is only taken from the wash before.
export function cloud(size, random, {takes = .8, ...brush} = {}) {
  const many = random.chance(.5) ? 5 : 4
  return Array.from({length: many}, (_, i) => {
    const t = (i + .5) / many * 2 - 1, broad = size * (.36 - .16 * t * t) * random.between(.85, 1.15)
    return {lift: 'blot', takes: Math.min(1, takes * random.between(.85, 1.1)), brush: 'quill', size: sizeFor('quill', broad), ...brush, line: [[.36 * size * t + random.between(-.03, .03) * size, -.35 * broad + .08 * size + random.between(-.03, .03) * size]]}
  })
}

// An even area, for a sky or a ground or to be laid over another when that is
// dry: along its edge, and then across it in rows, all of it wet together. The
// outline is a few places around it, [x, y], and is round between them.
export function area(outline, random, {broad, water = .75, pigment = .35, ...brush} = {}) {
  const around = outline.flatMap((b, i) => {
    const at = n => outline[(n + outline.length) % outline.length], a = at(i - 1), c = at(i + 1), d = at(i + 2)
    return Array.from({length: 12}, (_, n) => { const t = n / 12; return [0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)) })
  })
  const far = (axis, how) => how(...around.map(p => p[axis])), next = i => around[(i + 1) % around.length], high = far(1, Math.max) - far(1, Math.min)
  broad ??= Math.min(high, far(0, Math.max) - far(0, Math.min)) / 5
  const inside = Math.sign(around.reduce((sum, [x, y], i) => sum + x * next(i)[1] - next(i)[0] * y, 0))
  const inner = around.map((p, i) => {
    const a = around[(i + around.length - 1) % around.length], b = next(i), long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, deep = .46 * broad * inside
    return [p[0] - (b[1] - a[1]) / long * deep, p[1] + (b[0] - a[0]) / long * deep]
  })
  const one = {size: sizeFor('round', broad), lean: 0, water, pigment, load: 1.5, release: .15, speed: .3, ...brush}
  const out = [{...one, line: [...inner, ...inner.slice(0, 8)], press: [1, 1]}], tilt = random.between(-.12, .04), ways = inner.map(([x, y]) => [x, y - tilt * x])
  const top = Math.min(...ways.map(p => p[1])), low = Math.max(...ways.map(p => p[1])), rows = Math.max(1, Math.round((low - top) / broad / .6))
  for (let n = 0; n < rows; n++) {
    const y = top + (low - top) * (n + .5) / rows, cuts = ways.flatMap(([x, v], i) => {
      const [u, w] = ways[(i + 1) % ways.length]
      return (v < y) !== (w < y) ? [x + (u - x) * (y - v) / (w - v)] : []
    }).sort((a, b) => a - b)
    for (let i = 0; i + 1 < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > .3 * broad) {
      const line = [0, .33, .67, 1].map(t => { const x = cuts[i] + (cuts[i + 1] - cuts[i]) * t; return [x, y + tilt * x + random.between(-.06, .06) * broad] })
      out.push({...one, line: curve(...(n % 2 ? line.reverse() : line), 12), press: [1, 1], wet: true})
    }
  }
  return out
}
