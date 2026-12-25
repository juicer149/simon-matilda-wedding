// Round "maleri2". E: one line. F: several lines. w and h are what is asked for in shown px, k how
// much larger it is painted.
import {flat, flats, wet, stroke, after, graded, patch, C} from './tech.mjs'
const taper = [.15, .6, .95, 1, .9, 1, .85, .5, .15]
const low = (w, h, k, y, broad, colour, pigment, {m = 18, ...o} = {}) => stroke(h * y, m * k, w - m * k, h * broad, {colour, pigment, ...o})
const calm = {broad: 3, dense: 8, foot: 2, wave: 1.1, ragged: 5}
const one = {k: 2, seed: 3, rs: 3, much: 20}
export const T = {
  E1: {...one, k: 1.5, h: 54, seed: 7, rs: 7, f: (w, h, r, k) => [...wet(r, w, h, k, {...calm, broad: 4, dense: 7, wave: 2.4, line: 1}), low(w, h, k, .72, .26, C.HONEY, .46, {press: [.25, .75, 1, 1, .95, 1, .9, .7, .25]}), ...after(3, h / 2)]},
  E2: {...one, f: (w, h, r, k) => [...wet(r, w, h, k, {...calm, line: .8}), low(w, h, k, .64, .28, C.GOLD, .32, {press: taper, m: 20}), ...after(3, h / 2)]},
  E3: {...one, k: 2.5, much: 14, w: 350, h: 72, seed: 7, f: (w, h, r, k) => [...flats(w, h), low(w, h, k, .7, .26, C.HONEY, .36, {press: taper, m: 22}), ...after(4, h / 2)]},
  E4: {...one, k: 2.5, much: 15, w: 354, h: 66, seed: 17, f: (w, h, r, k) => [flat(w, h, {angle: 14, press: [.8, .92, 1, .97, 1, .98, 1, .92, .8]}), low(w, h, k, .7, .28, C.GOLD, .27, {press: [.2, .6, .95, 1, .95, 1, .9, .55, .2], m: 22}), ...after(4, h / 2)]},
  E5: {...one, seed: 9, rs: 9, f: (w, h, r, k) => [...wet(r, w, h, k, {...calm, line: .8}), low(w, h, k, .72, .26, C.HONEY, .54, {into: C.PEACH, release: .05, press: taper}), ...after(3, h / 2)]},
  E6: {...one, seed: 13, rs: 13, f: (w, h, r, k) => [...wet(r, w, h, k, {...calm, line: .8}), low(w, h, k, .62, .3, C.HONEY, .46, {press: [.25, .95, 1.05, .95, .75, .6, .42, .25, .1]}), ...after(3, h / 2)]},
  E7: {...one, seed: 19, rs: 19, f: (w, h, r, k) => [...wet(r, w, h, k, {...calm, line: .8}), low(w, h, k, .8, .12, C.GOLD, .36, {press: taper, m: 22}), low(w, h, k, .48, .36, C.STRAW, .2, {press: taper, m: 22}), ...after(1, h / 2)]},
  E8: {...one, f: (w, h, r, k) => [...wet(r, w, h, k, {...calm, line: .8}), low(w, h, k, .62, .28, C.MIST, .3, {press: taper}), ...after(3, h / 2)]},
}
const F = {w: 343, h: 94, k: 2, seed: 5, rs: 4}, row = {m: 30}
const ends = [.55, .95, 1, 1, 1, .95, .55]
const soft = (list, m) => list.map(s => ({...s, press: ends}))
Object.assign(T, {
  F1: {...F, w: 350, h: 104, much: 20, f: (w, h, r, k) => [...flats(w, h), ...soft(graded(w, h, 5, .01, .2, C.HONEY, {m: 24 * k}))]},
  F2: {...F, h: 104, much: 24, seed: 11, f: (w, h, r, k) => [...flats(w, h), ...soft(graded(w, h, 7, .005, .15, C.GOLD, {m: 24 * k, exp: 1.7})), ...after(1, h / 2)]},
  F3: {...F, w: 350, much: 14, seed: 21, f: (w, h, r, k) => [...flats(w, h), ...soft(graded(w, h, 5, .02, .34, C.SAND, {m: 24 * k}))]},
  F4: {...F, h: 104, much: 16, seed: 31, f: (w, h, r, k) => [...flats(w, h), ...soft(graded(w, h, 6, .01, .24, C.HONEY, {m: 24 * k})).map((s, i) => ({...s, load: 2, into: i % 2 ? C.PEACH : C.STRAW, line: i % 2 ? s.line.toReversed() : s.line}))]},
  F5: {...F, w: 350, h: 100, much: 26, way: 78, seed: 41, f: (w, h, r, k) => [...flats(w, h), ...soft(graded(w, h, 7, .005, .24, C.STRAW, {m: 24 * k, exp: 1.5})), ...after(1, h / 2)]},
  F6: {...F, w: 332, h: 86, k: 1.5, much: 20, seed: 9, rs: 9, f: (w, h, r, k) => [...wet(r, w, h, k, {...calm, line: .7}), ...soft(graded(w, h, 5, .01, .22, C.HONEY, {m: 26 * k, exp: 1.6})), ...after(1, h / 2)]},
})
