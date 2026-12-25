// Taking paint off again, so that the paper comes back. Nothing is painted: for
// every pixel it is worked out how much of what lies there is left, 1 for all of
// it and more than 1 where paint has been pushed aside.
//   damp    a clean, damp brush: a soft light stroke, with one edge that fades
//   blot    paper or a sponge, dabbed: torn patches. It only touches the hills of
//           the paper, so the grain shows
//   stiff   a stiffer brush and water on dry paint: a crisp edge, and streaks
// A brush that takes up paint gets full, as a loaded one runs dry (hand.js).
import {clamp, smooth} from './../pen/random.js'
import {STEP} from './../pen/hand.js'
import {noise as table} from './chance.js'
import {reach, trace} from './mark.js'
import {reliefOf, SHEETS} from './paper.js'

// takes is how much of the paint comes off where it is gone over once. The rest
// is a stain, and only 1 leaves the paper white.
export const LIFTS = {
  damp: {usual: {takes: .82}},
  blot: {usual: {takes: .85}},
  stiff: {usual: {takes: .65}},
}

// How far outside its mark a stroke takes something away, or pushes it, in px.
const beyond = ({lift, wide}) => 2 + (lift === 'stiff' ? .06 : .3) * wide

// What is left after the strokes, travelled (hand.js), one after another:
// {left, top, w, h, keeps}, in pixels.
export function lifted(strokes, {scale}) {
  const boxes = strokes.flatMap(stroke => stroke.points.map(p => reach(p, stroke.kind.edge, beyond(stroke)))), side = (n, how) => boxes.reduce((far, box) => how(far, box[n]), boxes[0][n])
  const left = Math.floor(side(0, Math.min) * scale), top = Math.floor(side(1, Math.min) * scale), w = Math.ceil(side(2, Math.max) * scale) - left + 1, h = Math.ceil(side(3, Math.max) * scale) - top + 1
  const {paper, paperSize} = strokes[0], sheet = {left, top, w, h, scale, paper: SHEETS[paper], high: reliefOf(paper, {left, top, w, h, scale}, paperSize)}, keeps = new Float32Array(w * h).fill(1), fields = {near: new Float32Array(w * h), last: new Uint16Array(w * h)}
  for (const stroke of strokes) {
    fields.near.fill(99)
    takeOff(stroke, sheet, fields, (k, much) => { keeps[k] *= much })
  }
  return {left, top, w, h, keeps}
}

// Goes over one stroke, and gives each pixel it changes and how much is left
// there. near must be far away everywhere to begin with.
export function takeOff(stroke, sheet, fields, each) {
  const {points, place, wide, lift, water, takes} = stroke, {left, top, w, scale, high, paper: {tooth}} = sheet, {near, last} = fields
  const margin = beyond(stroke), part = 1 / scale, noise = (x, y) => table(x + place[0], y + place[1])
  // The softer the edge, the farther in it has to be known.
  trace(stroke, sheet, margin, fields, -Math.max(3, .5 * wide))
  // Taken hard enough, it comes out of the hollows as well. On smooth paper there are none
  // for it to stay in, so more comes off.
  const bites = tooth / .55, hollows = Math.min(1, 2.5 * (1 - takes)) * (.5 + .5 * Math.min(1.5, bites)), softest = .8 + .13 * wide * (.4 + 1.2 * water), lock = 1.2 + .09 * wide, length = points.at(-1).s
  for (let k = 0; k < near.length; k++) {
    let far = near[k]
    if (far > margin) continue
    const x = k % w, y = (k - x) / w, px = (x + left + .5) * part, py = (y + top + .5) * part, step = last[k], p = points[step]
    const s = step * STEP + (px - p.x) * p.dx + (py - p.y) * p.dy, side = (py - p.y) * p.dx - (px - p.x) * p.dy, hollow = .5 + .62 * bites * high[k]
    let much, pushed = 0
    if (lift === 'blot') {
      // Folds and holes: it is pressed down harder in some places than others.
      // Towards its edge it lies lighter, and only the highest hills are touched.
      const deep = (-far / wide + .17 * noise(px / wide / .5, py / wide / .5) + .1 * noise(px / wide / .17 + 9, py / wide / .17)) / .62, down = 1.5 * clamp(deep + .16) ** .8 + .22 * noise(px / wide / .24 + 30, py / wide / .24) * clamp(3 * deep)
      much = smooth((down - (.25 + .75 * hollows) * (.95 * hollow + .1 * clamp(noise(px / 1.7, py / 1.7)))) / .95)
    } else {
      // The tip leaves the sharper edge, as it does when it paints.
      // It is set down and lifted along a torn edge, and not all at once.
      const coarse = clamp(.5 - .7 * p.sharp * (side > 0 ? 1 : -1)), torn = .7 * noise(side / wide / .22, 71.5) + .3 * noise(side / 1.5, 77.5)
      const full = clamp(1.3 * p.much) * (length < .5 * wide ? 1 : smooth(.75 + 3 * s / wide + torn) * smooth(.35 + 2.4 * (length - s) / wide + torn))
      if (lift === 'stiff') {
        far += .2 * noise(px / 6 + 20, py / 6) + (.15 + .5 * coarse) * bites * high[k] + .035 * wide * noise(px / (4 + .5 * wide), py / (4 + .5 * wide))
        const streak = noise(s / wide / 1.1, side / lock) + .35 * noise(s / wide / .5 + 20, side / .9 + 40)
        much = smooth(.5 - far / (1.8 + 2 * coarse)) * full * (1 - hollows * clamp(.4 * (hollow - .25) + (.07 + .5 * p.dry) * streak + .12 * noise(px / wide / .45, py / wide / .45 + 30) + .1))
        pushed = .3 * Math.exp(-(((far - 1.1) / .9) ** 2))
      } else {
        const soft = softest * (.35 + 1.3 * coarse)
        far += .1 * soft * bites * high[k] + .25 * soft * noise(px / soft / 2.5, py / soft / 2.5) + .02 * wide * noise(px / wide, py / wide)
        much = smooth(.42 - far / soft / 1.7) * full * (1 - hollows * clamp(.22 * (hollow - .3) + .1 * noise(s / wide, side / wide / .3)))
        pushed = .16 * Math.exp(-(((far - .75 * soft) / (.45 * soft)) ** 2))
      }
      // What was loosened has to go somewhere: it dries beside the stroke.
      pushed *= takes * water * full * clamp(.75 + .8 * noise(s / wide / 1.5, 91.5 + (side > 0 ? 9 : 0)))
    }
    much = clamp(1 - takes * much) + pushed
    if (much !== 1) each(k, much)
  }
}
