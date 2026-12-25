// Things to start from, each a few strokes in the middle of the sheet. They get
// the seed, and the brush as it is set.
import {createRandom} from '../../static/js/pen/random.js'
import {curve} from '../../static/js/pen/shapes.js'
import {KINDS} from '../../static/js/brush/kinds.js'
import {area, cloud, glow, leaf, place, plus, pool, stalk, star, touch, veil} from '../../static/js/brush/shapes.js'
import {rgb} from './settings.js'
import {VINE, vine} from './vine.js'

// A small sheet laid in three rows, with water or with much watered paint, and what is
// dropped into it.
const rows = pigment => [-22, 0, 22].map((y, i) => ({brush: 'quill', size: 5, lean: 0, water: 1, pigment, load: 2, release: .1, press: [.8, 1, 1, .8], colour: rgb('#3e6682'), ...i && {wet: true}, line: curve([-84, y], [-28, y - 3], [28, y + 2], [84, y])}))
const DAB = {brush: 'round', size: 8, dab: true, water: .8, pigment: 1.6, load: 1.5, wet: true}

export const EXAMPLES = {
  sizes: ['Alla storlekar', (seed, brush) => {
    let y = 0
    const rows = KINDS[brush.brush].sizes.map(size => {
      const broad = KINDS[brush.brush].wide(size), high = 3 + .25 * broad, long = 6 + .55 * broad
      y += broad / 2 + high + 5
      const line = Array.from({length: 161}, (_, i) => [2 * i - 160, y - high * Math.sin(2 * i / long)])
      y += broad / 2 + high + 5
      return {...brush, size, line}
    })
    return place(rows, 0, -y / 2)
  }],
  fade: ['Från mörkt till torrt', (seed, brush) => [1.4, .9, .6, .38, .2].map((load, i) => ({...brush, load, line: curve([60 * i - 120, -50], [60 * i - 122, -15], [60 * i - 118, 20], [60 * i - 120, 50])}))],
  papers: ['Torrt, fuktigt och vått papper', (seed, brush) => [0, .5, 1].map((damp, i) => ({...brush, damp, pigment: brush.pigment || .6, line: curve([130 * i - 130, -90], [130 * i - 120, -30], [130 * i - 140, 30], [130 * i - 130, 90])}))],
  drop: ['Vatten först, sedan en dutt färg', () => [...rows(0), {...DAB, colour: rgb('#b4625a'), line: [[-38, -4]]}, {...DAB, size: 6, pigment: 1.3, colour: rgb('#3e6682'), line: [[44, 6]]}]],
  blend: ['Färg först, sedan en dutt av en annan', () => [...rows(.45), {...DAB, colour: rgb('#b4625a'), line: [[-38, -4]]}, {...DAB, size: 6, colour: rgb('#d79c46'), line: [[44, 6]]}]],
  water: ['Vatten först, sedan färg, sedan vatten', (seed, brush) => {
    const water = {brush: 'quill', size: 8, lean: 0, water: 1, pigment: 0}, paint = {...brush, brush: 'round', size: 12, water: .9, pigment: 1.4, load: 1.6, damp: 0, wet: true}
    return [
      ...[-60, -25, 10, 45].map((x, i) => ({...water, wet: i > 0, press: [.6, 1, 1, 1, .7], line: curve([x, -100 + 8 * (i % 2)], [x + 5, -40], [x - 5, 40], [x - 2, 100 - 9 * (i % 2)])})),
      {...paint, line: curve([-8, -90], [2, -50], [-6, -10], [2, 30])}, {...water, size: 5, wet: true, line: curve([-58, 20], [-48, 14], [-38, 20], [-30, 30])}, {...water, size: 3, wet: true, line: [[28, 66], [36, 60]]},
    ]
  }],
  glaze: ['Tre lager ovanpå varandra', seed => {
    const random = createRandom(seed), round = (x, y, w, h) => Array.from({length: 9}, (_, i) => { const a = i * Math.PI * 2 / 9, r = random.between(.88, 1.1); return [x + w * r * Math.cos(a), y + h * r * Math.sin(a)] })
    return [[round(-60, -10, 85, 78), '#e6c84a'], [round(28, -38, 90, 80), '#dc8e98'], [round(40, 36, 118, 56), '#64a4d2']].flatMap(([outline, colour]) => area(outline, random, {broad: 32, colour: rgb(colour)}))
  }],
  night: ['Stjärnor och sken på en natthimmel', seed => {
    const random = createRandom(seed), sky = area([[-150, -95], [0, -108], [150, -92], [158, 10], [140, 95], [0, 104], [-145, 96], [-160, 0]], random, {broad: 56, pigment: .75, colour: [44, 62, 112]})
    const spots = Array.from({length: 34}, () => place(star(random.between(.9, 2.6) ** 1.1, random, {pigment: random.between(.4, 1.2)}), random.between(-145, 145), random.between(-92, 60))).flat()
    return [...sky, ...spots, ...place(star(46, random, {rays: 4}), -78, -44), ...place(star(15, random, {rays: 4}), 22, -66), ...place(glow(130, random), 72, 30)]
  }],
  pool: ['Pölar på mycket blött papper', seed => {
    const random = createRandom(seed)
    return [['#3e6682', -115], ['#b4625a', 115]].flatMap(([colour, x]) => place(pool(190, random, {colour: rgb(colour)}), x, 0))
  }],
  veil: ['Ett stort ljust fält, med blommor', seed => veil(340, 260, createRandom(seed), {colour: rgb('#b4625a'), blooms: 1})],
  spatter: ['Stänk', (seed, brush) => [['#3e6682', 4, 30], ['#d79c46', 8, 60]].map(([colour, size, spatter]) => ({...brush, brush: 'round', size, spatter, water: .8, pigment: .9, colour: rgb(colour), line: curve([-90, 30], [-30, 0], [30, -10], [100, -40])}))],
  board: ['Brädan plan, och lutad åt åtta håll', () => [225, 270, 315, 180, null, 0, 135, 90, 45].flatMap((way, i) => place([-1, 0, 1].map((n, j) => ({
    brush: 'quill', size: 3.4, lean: 0, water: .85, load: 1.8, release: .05, press: [1, 1], colour: rgb('#3e6682'), board: {way: way ?? 90, much: way === null ? 0 : 25}, ...j && {wet: true}, line: [[-30, 15 * n], [30, 15 * n]],
  })), 120 * (i % 3) - 120, 82 * Math.floor(i / 3) - 82))],
  lift: ['Färg lyft på tre sätt', seed => {
    const random = createRandom(seed), wash = (x, more) => place(area([[-75, -90], [0, -94], [75, -90], [79, 0], [75, 90], [0, 94], [-75, 90], [-79, 0]], random, {broad: 46, water: .9, pigment: .6, ...more}), x, 0)
    return [
      ...wash(-190, {colour: rgb('#b4625a')}), {lift: 'damp', size: 12, angle: 280, press: [.05, .8, 1.3, 1.2, 1.1, .8], line: curve([-196, -62], [-206, -25], [-204, 15], [-180, 66])},
      ...wash(0, {colour: rgb('#4a86c0'), damp: 1}), ...place(cloud(110, random, {wet: true}), -8, -26), ...place(cloud(56, random, {wet: true, takes: .6}), 36, 42),
      ...wash(190, {colour: rgb('#687c54')}), {lift: 'stiff', brush: 'flat', size: 8, angle: 90, line: [[160, -70], [158, 0], [160, 66]]}, {lift: 'stiff', size: 2, line: curve([200, -60], [212, -20], [204, 20], [222, 62])}, {lift: 'stiff', size: 0, line: curve([226, -50], [238, -15], [232, 15], [246, 50])},
    ]
  }],
  twist: ['Penseln vrids', (seed, brush) => [[185, 0], [[200, 180, 90, 60], 0], [180, -45]].map(([angle, twist], i) => ({...brush, brush: 'round', size: 12, angle, twist, lean: .9, pressure: 1.2, press: [.7, 1, 1.1, 1, .6], pigment: .5, line: curve([130 * i - 170, -60], [130 * i - 110, -50], [130 * i - 80, 20], [130 * i - 130, 60])}))],
  plus: ['Plus', seed => plus(120, createRandom(seed), {colour: [62, 102, 130]})],
  touch: ['Litet blad', seed => place(touch(110, createRandom(seed)), -50, 20, {turn: -20})],
  leaf: ['Rankans blad', seed => place(leaf(130, createRandom(seed)), 0, -40, {turn: 80})],
  stalk: ['Stjälk', seed => stalk(curve([-150, 60], [-50, 10], [40, 60], [150, -60], 60), createRandom(seed), {broad: 4})],
  vine: ['Ranka', seed => place(vine(seed).strokes, -VINE.width / 2, -VINE.height / 2)],
}
