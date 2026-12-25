// node paint.mjs NAME [state] [seed]: paints one surface for the page: ../png/NAME-state.png, the painting itself
// as JSON (the tool opens it), and ../png/NAME-state.meta.json. All states are cut to the box of the first.
import {writeFileSync} from 'node:fs'
import {paint, png} from './lib.mjs'
import {C, createRandom, darkest} from './tech.mjs'
import {T} from './recipes.mjs'
const [name, state = 'vila', sibling] = process.argv.slice(2), R = T[name], {k = 1, seed, rs, way = 90, much, w = 323, h = 48, f} = R, own = sibling ? +sibling : seed
// The same measure of paint in other colours: rest, focus, error.
const TO = {
  vila: {},
  fokus: {HONEY: [138, 164, 188], GOLD: [112, 142, 170], SAND: [156, 178, 198], STRAW: [164, 186, 204], PEACH: [152, 166, 198], MIST: [92, 128, 162]},
  fel: {HONEY: [208, 146, 122], GOLD: [184, 118, 94], SAND: [214, 162, 140], STRAW: [218, 168, 146], PEACH: [208, 140, 130], MIST: [190, 134, 112]},
}[state]
const map = Object.fromEntries(Object.entries(TO).map(([n, c]) => [C[n].join(), c])), turned = c => map[c.join()] ?? c
const strokes = f(w * k, h * k, createRandom(sibling ? own : rs), k), painting = {seed: own, board: {way, much}, strokes}
const shown = {...painting, strokes: strokes.map(s => ({...s, ...(s.colour && {colour: turned(s.colour)}), ...(s.into && {into: turned(s.into)})}))}
const box = p => { let x0 = p.w, y0 = p.h, x1 = 0, y1 = 0; for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.data[4 * (y * p.w + x) + 3] > 5) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1) } return [x0, y0, x1, y1] }
const first = paint(painting, {scale: 3 / k}), p = state === 'vila' ? first : paint(shown, {scale: 3 / k}), [x0, y0, x1, y1] = box(first), cw = x1 - x0, ch = y1 - y0, data = new Uint8ClampedArray(4 * cw * ch)
for (let y = 0; y < ch; y++) data.set(p.data.subarray(4 * ((y + y0) * p.w + x0), 4 * ((y + y0) * p.w + x1)), 4 * cw * y)
const file = `../png/${name}${sibling ? '-s' + sibling : ''}-${state}`
png(file + '.png', cw, ch, data)
writeFileSync(file + '.json', JSON.stringify(shown))
writeFileSync(file + '.meta.json', JSON.stringify({name, state, seed: own, touches_seed: sibling ? own : rs, board: {way, much}, painted_px: [w * k, h * k], painted_larger: k, render_scale: 3 / k, cut_pixels: [x0, y0, cw, ch], shown_css_px: [+(cw / 3).toFixed(1), +(ch / 3).toFixed(1)], darkest: {permille2: darkest({data, w: cw, h: ch}, 2), permille10: darkest({data, w: cw, h: ch}, 10)}, stroke_count: strokes.length}))
console.log(file, (cw / 3).toFixed(0), (ch / 3).toFixed(0), darkest({data, w: cw, h: ch}, 2))
