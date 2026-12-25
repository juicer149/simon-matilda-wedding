// node cold.mjs folder [names] [states]: the writing surfaces of the forms, painted again with the same seeds on
// the cold pressed paper of the site's backgrounds: folder/e1-rest.png and so on, three pixels to a CSS px.
//
// The water of today leaves less of a dark line along the foot, and the grain takes some of the paint.
// The line is what one writes on, so it is asked for (rests), and there is a little more paint (more).
// The paper is as much larger as the painting (k), so that its hollows are those of the page.
import {mkdirSync} from 'node:fs'
import {paint, png} from './lib.mjs'
import {C, createRandom} from './tech.mjs'
import {T} from './recipes.mjs'

// name: [recipe, seed]
export const SURFACES = {
  e1: ['E3', 7], e2: ['E3', 5], e3: ['E3', 23], e4: ['E3', 9], e5: ['E3', 13], e6: ['E3', 19], f1: ['F1', 5],
}
// What is kept, in pixels from where the painting's 0, 0 is: left, top, width, height. It is the same piece
// as in the first pictures, so that these can take their place as they are.
const CUT = {
  e1: [46, 89, 970, 130], e2: [50, 89, 962, 130], e3: [49, 89, 969, 131], e4: [32, 89, 979, 132],
  e5: [11, 63, 1032, 159], e6: [45, 89, 974, 132], f1: [35, 55, 993, 262],
}
export const STATES = {
  rest: {},
  focus: {HONEY: [138, 164, 188]},
  error: {HONEY: [208, 146, 122]},
  // An answer that is accepted. The green of the open flower of a guest who is complete, measured on screen
  // (132, 164, 116 through its CSS filter), as light as the blue and the red. A thin wash on this warm paper
  // looks yellower than its paint, so the paint is a little greener.
  ok: {HONEY: [138, 171, 121]},
}
const AGAIN = {E3: {more: 1.1, rests: .62}, F1: {more: 1.12, rests: .55}}, FADES = 24

export function surface(name, state) {
  const [recipe, seed] = SURFACES[name], {k, rs, way = 90, much, w, h, f} = T[recipe], {more, rests} = AGAIN[recipe], honey = STATES[state].HONEY ?? C.HONEY
  const strokes = f(w * k, h * k, createRandom(recipe === 'E3' ? seed : rs), k), last = strokes.length - 1
  return {painting: {seed, board: {way, much}, paperSize: k, strokes: strokes.map((stroke, n) => ({...stroke, ...(stroke.pigment && {pigment: more * stroke.pigment, colour: honey}), ...(n === last && {rests})}))}, scale: 3 / k}
}
if (process.argv[1] === import.meta.filename) {
  const [folder, ...chosen] = process.argv.slice(2), names = chosen.filter(word => word in SURFACES), states = chosen.filter(word => word in STATES)
  mkdirSync(folder, {recursive: true})
  for (const name of names.length ? names : Object.keys(SURFACES)) for (const state of states.length ? states : Object.keys(STATES)) {
    const {painting, scale} = surface(name, state), p = paint(painting, {scale})
    const [left, top, w, h] = CUT[name], dx = left - Math.round(p.left * scale), dy = top - Math.round(p.top * scale), data = new Uint8ClampedArray(4 * w * h)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x + dx, v = y + dy
      if (u < 0 || v < 0 || u >= p.w || v >= p.h) continue
      const from = 4 * (v * p.w + u), to = 4 * (y * w + x), near = Math.min(1, (Math.min(x, w - 1 - x) + .5) / FADES)
      for (let c = 0; c < 3; c++) data[to + c] = p.data[from + c]
      data[to + 3] = p.data[from + 3] * near * near * (3 - 2 * near)
    }
    png(`${folder}/${name}-${state}.png`, w, h, data)
  }
}
