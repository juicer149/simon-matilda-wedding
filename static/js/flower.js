// A painted bud that opens petal by petal. The same paint serves two uses:
// above      seen from above, on a bed of pale leaves (questions, the RSVP)
// face, half, side   on the programme's stalk, from three directions
// templates/partials/bloom.html chooses with data-view.
import {duration, reduced} from './motion.js'
import {clamp, ease, HEIGHT, petal, prepare, SEPAL, STEPS} from './petals.js'

const {PI, sin, cos} = Math

const DELAYS = [.09, .15, .19, .175, .28, .31, .36]
const UPRIGHT = {
  face: {number: 0, lean: -.24, turn: .09, drop: 0, base: 6, width: 19, tilt: -3,
    angles: [7, 111, 205, 308, 61, 156, 259], lengths: [23, 19, 21, 20, 21, 18, 18], sheath: .96},
  half: {number: 1, lean: .48, turn: -.13, drop: 3.4, base: 1, width: 18, tilt: 5, heart: -5.5,
    angles: [-76, 6, 70, -32, 104, -113, 157], lengths: [20, 23, 19, 22, 14, 12, 9], sheath: 1.05},
  side: {number: 2, lean: -.78, turn: -.14, drop: 4, base: 1, width: 13, tilt: 0, heart: -10,
    angles: [-55, 36, -21, 6, 66, -37, 24], lengths: [18, 21, 24, 18, 17, 14, 12], sheath: 1},
}
const ABOVE = UPRIGHT.face
// The leaves under a bud seen from above, [angle, length], and how the whole
// flower is turned: no two neighbours alike.
const BEDS = [
  [[34, 10.8], [184, 9.4]], [[-49, 11.3], [121, 9.6], [163, 8.8]], [[146, 11.7], [210, 9.2]],
  [[68, 9.5], [262, 11.2], [312, 9.5]], [[215, 10.8], [12, 9.6]], [[-35, 9.5], [4, 10.6], [124, 10]],
  [[106, 11.4], [261, 9.8]], [[-85, 10.6], [70, 9.7], [166, 10.2]],
]
const TURNS = [[1, 0], [-1, 0], [1, 9], [1, 15], [-1, -8], [1, 12], [-1, 0], [1, 4]]     // mirrored or not, degrees

// One petal, rooted at (x, y). opacity is also how far its paint has dried.
function put(c, view, k, angle, width, height, {x = 0, y = 0, opacity = 1, bud = false} = {}) {
  if (opacity <= 0) return
  const step = Math.ceil(clamp(opacity) * STEPS)
  c.save()
  c.translate(x, y)
  c.rotate(angle * PI / 180)
  c.globalAlpha = k !== SEPAL && step < STEPS ? Math.sqrt(clamp(opacity)) : clamp(opacity)
  c.drawImage(petal(k, view === 'above' ? view : 'upright', bud, step), -width / 2, -height * 132 / HEIGHT, width, height)
  c.restore()
}

// The heart of the flower: twelve stamens around a mound of pollen.
function heart(c, p, y, flat, lift) {
  c.save()
  c.globalAlpha = ease((p - .43) / .38)
  c.translate(0, y)
  const grown = ease((p - .43) / .48)
  c.strokeStyle = 'rgba(151, 95, 32, .58)'
  c.lineWidth = .25
  for (let n = 0; n < 12; n++) {
    const angle = n * 2.399, reach = (4.2 + 1.6 * sin(n * 6.86)) * grown
    const tipX = reach * cos(angle), tipY = reach * sin(angle) * (flat ? .47 : 1) - lift
    c.beginPath()
    c.moveTo(0, 1)
    c.quadraticCurveTo(tipX * .38, tipY * .24, tipX, tipY)
    c.stroke()
    c.fillStyle = n % 3 ? '#c08837' : '#f3d683'
    c.beginPath()
    c.ellipse(tipX, tipY, .38, .69, angle, 0, 2 * PI)
    c.fill()
  }
  for (let n = 0; n < 21; n++) {
    const angle = n * 2.399, reach = .96 * Math.sqrt(n)
    c.fillStyle = ['#c08837', '#a57229', '#e1b654', '#ffedb9', '#d49831'][n % 5]
    c.beginPath()
    c.arc(reach * cos(angle) * .8, reach * sin(angle) * (flat ? .52 : 1) * .84, .31 + .13 * (n % 5), 0, 2 * PI)
    c.fill()
  }
  c.restore()
}

const inHalfTurns = angle => angle > 180 ? angle - 360 : angle

function drawAbove(c, p, row) {
  const [side, degrees] = TURNS[row]
  c.scale(side, 1)
  c.rotate(degrees * PI / 180)
  c.rotate(ABOVE.lean + ABOVE.turn * ease(p))
  c.scale(1 + .06 * ease(p), 1 + .06 * ease(p))
  const unfolded = ease(p / .56)
  for (const [j, [angle, length]] of (p < .65 ? BEDS[row] : []).entries()) {
    const size = 6.35 + (length - 9) * .48
    c.save()
    c.rotate((angle + (j % 2 ? 7 : -9) * unfolded) * PI / 180)
    c.translate(0, -3.18 - unfolded * .54)
    c.rotate(-2.39 + .09 * sin(angle))
    c.globalAlpha = (.77 - j * .09) * (1 - ease((p - .21) / .35))
    c.drawImage(leafImage, -.28 * size, -.23 * size, size, size)
    c.restore()
  }
  for (const [j, delay] of DELAYS.entries()) {
    const t = ease((p - delay) / .64), angle = inHalfTurns(ABOVE.angles[j]) + 24 * (1 - t)
    const width = ABOVE.width * (1 - .06 * (j % 3))
    // The bud's own petal gives way to the open one, which grows out of it.
    put(c, 'above', j, angle, 8.7 + 1.6 * t, 7.4 + .3 * sin(j * 8) + 5 * t, {opacity: .92 * (1 - ease((p - delay + .04) / .44)), bud: true})
    put(c, 'above', j, angle, 8.7 + (width - 8.7) * t, 7.4 + (ABOVE.lengths[j] - 7.4) * t, {opacity: .97 * ease((p - delay + .065) / .43)})
  }
  heart(c, p, 0, false, 0)
  const closed = 1 - ease((p - .2) / .42)
  for (const [j, k] of [3, 1, 2, 0].entries()) put(c, 'above', k, j * 93 + 35 - 34 * p, 5.6, 4.7 + 2 * p, {opacity: closed * .94, bud: true})
}

function drawUpright(c, p, view) {
  const kind = UPRIGHT[view], face = view === 'face', side = view === 'side'
  c.rotate(kind.lean + kind.turn * ease(p))
  c.translate(0, kind.drop)
  // A bud is a little larger, and grows from where it sits on the stalk.
  const growth = 1.12 - .06 * ease(p), anchor = face ? 6 * (1 - ease(p)) : 1
  c.translate(0, anchor)
  c.scale(growth, growth)
  c.translate(0, -anchor)

  const layer = j => {
    const t = ease((p - DELAYS[j]) / .64), rise = ease((p - DELAYS[j] + .065) / .43)
    const angle = inHalfTurns(kind.angles[j]) * (face ? .48 + .52 * t : .09 + .91 * t)
    const width = kind.width * (1 - .06 * (j % 3))
    put(c, view, (j + 2 * kind.number) % 9, angle, width * (.26 + .74 * t), kind.lengths[j] * (.51 + .27 * rise + .22 * t),
      {y: face ? 5 * (1 - t) : side ? 0 : -4 * t, opacity: rise * .97})
  }
  const behind = face ? 7 : 4      // the rest stand in front of the heart
  for (let j = 0; j < behind; j++) layer(j)
  heart(c, p, kind.heart ?? 0, !face, side ? 2 : 0)
  for (let j = behind; j < 7; j++) layer(j)

  const closed = 1 - ease((p - .2) / .42), fold = ease((p - .1) / .55), swell = 1 + .18 * sin(PI * clamp(p * 2.8))
  for (const [j, k] of [1, 4, 3].entries()) {
    put(c, view, k, [-4, 9, -11][j] + kind.tilt + [-13, 26, -32][j] * fold, [10.8, 8.2, 9.3][j] * swell,
      [18, 16, 13][j] * kind.sheath * (1 + .045 * (swell - 1)), {y: kind.base, opacity: closed * .97, bud: true})
  }
  for (let j = 0; j < 3; j++) {
    put(c, view, SEPAL, [-24, 28, 5][j] + sin(kind.number * 4) * 6 + [-26, 24, 4][j] * fold, [4.6, 4.2, 3.6][j], [9, 7.8, 5][j],
      {y: kind.base + 1, opacity: face ? closed : side ? .94 : 1 - .82 * p})
  }
}

// The paint is made when the first flower is planted; what was planted
// meanwhile is drawn when it is ready.
let leafImage, painted = false, rows = 0
const waiting = new Set()
const flowers = new WeakMap()

async function load(path) {
  const image = new Image()
  image.src = new URL(path, import.meta.url)
  await image.decode()
  return image
}
async function makePaint() {
  const [wash, leaf] = await Promise.all([load('../images/petal-wash.webp'), load('../assets/generated/program-leaf.png')])
  prepare(wash)
  leafImage = leaf
  painted = true
  for (const draw of waiting) draw()
  waiting.clear()
}
let paint

// Plants a flower in a .sprig, once. Returns {progress, set(progress)}, where
// 0 is a bud and 1 a flower.
export function flower(host) {
  if (flowers.has(host)) return flowers.get(host)
  const canvas = document.createElement('canvas')
  const c = canvas.getContext('2d'), {view} = host.dataset
  // Drawn in 60 units, with pixels enough for a phone. Seen from above it may
  // be shown larger than 60px (rsvp-ink.css).
  const size = view === 'above' ? 225 : 150
  canvas.width = canvas.height = size
  host.replaceChildren(canvas)
  const row = rows++ % BEDS.length

  function draw() {
    c.setTransform(size / 60, 0, 0, size / 60, size / 2, size / 2)
    c.clearRect(-30, -30, 60, 60)
    c.save()
    view === 'above' ? drawAbove(c, plant.progress, row) : drawUpright(c, plant.progress, view)
    c.restore()
  }
  const plant = {
    progress: 0,
    set(progress) {
      plant.progress = progress
      painted ? draw() : waiting.add(draw)
    },
  }
  flowers.set(host, plant)
  paint ??= makePaint().catch(() => {})
  plant.set(0)
  return plant
}

// Opens or closes a flower on its own, from wherever it has come.
const moves = new WeakMap()
export function bloom(host, open, {instantly = false} = {}) {
  const plant = flower(host), from = plant.progress, to = Number(open)
  cancelAnimationFrame(moves.get(host))
  const time = instantly || reduced.matches ? 0 : duration('--dur-bloom') * Math.abs(to - from)
  const start = performance.now()
  function step(now) {
    const t = time ? clamp((now - start) / time) : 1
    plant.set(from + (to - from) * t)
    if (t < 1) moves.set(host, requestAnimationFrame(step))
  }
  step(start)
}
