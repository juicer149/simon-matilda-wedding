// Siblings of a painting: numbered variants that are painted the same way. The number
// is the seed, and it decides everything else too, so a number is always the same
// picture. A step or two, as a dark dab, may be moved, and be a little stronger or
// weaker or of another tone. Each variant is a painting like any other.
import {createRandom} from '../../static/js/pen/random.js'
import {moved, shifted, spans, whole, wide} from './steps.js'

// steps are those that may differ. moves goes from 0, not at all, to 1, anywhere in
// the wash; strength is a part of the pigment; hue is degrees.
export function variant(painting, number, {fresh = true, steps = [], moves = 0, strength = 0, hue = 0} = {}) {
  const random = createRandom(7919 * number + 13)
  const strokes = painting.strokes.map((stroke, n) => {
    if (!steps.includes(n)) return stroke
    // Always as many, or one of the settings would change what the others do.
    const [along, across, much, tone] = [0, 0, 0, 0].map(() => random.between(-1, 1)), {pigment, colour, into, lift} = whole({...painting, ...stroke})
    const [x, y] = away(painting, n, steps, along, across, moves), out = moved(stroke, x, y)
    if (lift || !pigment) return out
    if (strength) out.pigment = Math.round(100 * pigment * (1 + strength * much)) / 100
    if (hue) for (const [key, value] of Object.entries({colour, into})) if (value) out[key] = shifted(value, {hue: hue * tone})
    return out
  })
  return {...painting, seed: fresh ? number : painting.seed, strokes}
}

// How far a step moves: along the wash that it lies in, and only a little across, so
// that what lies at an edge stays there.
function away(painting, n, steps, along, across, moves) {
  if (!moves) return [0, 0]
  const {line} = painting.strokes[n], [first, last] = spans(painting).find(([first, last]) => first <= n && n <= last), half = wide(painting.strokes[n]) / 2
  const middle = [0, 1].map(k => (Math.min(...line.map(p => p[k])) + Math.max(...line.map(p => p[k]))) / 2)
  const others = painting.strokes.slice(first, last + 1).filter((stroke, i) => !steps.includes(first + i) && !stroke.lift)
  if (!others.length) return [moves * along * 2 * half, moves * across * half]
  const box = [0, 1].map(k => [Math.min(...others.map(one => Math.min(...one.line.map(p => p[k])) - wide(one) / 2)), Math.max(...others.map(one => Math.max(...one.line.map(p => p[k])) + wide(one) / 2))])
  const long = box[0][1] - box[0][0] >= box[1][1] - box[1][0] ? 0 : 1, [from, to] = box[long], room = Math.max(0, (to - from) / 2 - half)
  const goes = [0, 0]
  goes[long] = moves * ((from + to) / 2 + along * room - middle[long])
  goes[1 - long] = moves * across * .12 * (box[1 - long][1] - box[1 - long][0])
  return goes
}

// The steps that one would think of first: dabs of paint that are smaller than most,
// into what is wet.
export function accents(painting) {
  const paints = painting.strokes.map((stroke, n) => ({n, wide: wide(stroke), stroke: whole({...painting, ...stroke})})).filter(({stroke}) => stroke.pigment > 0 && !stroke.lift)
  if (!paints.length) return []
  const middle = paints.map(({wide}) => wide).sort((a, b) => a - b)[Math.floor(paints.length / 2)]
  return paints.filter(({stroke, wide}) => stroke.wet && wide < .8 * middle).map(({n}) => n)
}
