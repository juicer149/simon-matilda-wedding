// What each kind of mark is written with, as chosen on the demo page. The two
// nibs keep values of their own, so one can be tried and the other is still
// as it was left.
import {MARKS} from './marks.js'
import {TIPS} from '../../static/js/pen/tips/index.js'

export const KINDS = {ring: 'Ring', cross: 'Kryss', tick: 'Bock', underline: 'Streck', name: 'Namn', heart: 'Hjärta', flourish: 'Snirkel', freehand: 'Fritt'}
export const RANGES = {nib: [1, 9, .1], angle: [-40, 80, 1], pressure: [.3, 2, .05], catches: [0, 3, .1], splatter: [0, 3, .1]}

// Inks that go with the site. All but the first and the plum are in its palette.
export const PAPER = '#fff3e3', BOX = '#d3d8d7'   // the middle of a painted box, on average
export const INKS = {'#1c2b47': 'Dagens', '#304f61': 'Petrol', '#405f77': 'Blå', '#5d7384': 'Blågrå', '#6d8aa0': 'Ljus blågrå', '#485e4a': 'Djup salvia', '#5b3f58': 'Plommon'}

// Where everybody starts: the broad nib from a light hand round the answers,
// the fine one in the boxes, and the rest as it has been.
const FINE = ['cross', 'tick']
const own = {ring: {flat: {pressure: .65}}, name: {flat: {nib: 2.88, splatter: .6}, pointed: {nib: 2.88, splatter: .6}}}
const start = kind => ({
  tip: FINE.includes(kind) ? 'pointed' : 'flat',
  ink: '#1c2b47',
  ...Object.fromEntries(Object.keys(TIPS).map(tip => [tip, {...TIPS[tip].usual, pressure: 1, catches: 1, splatter: 1, ...MARKS[kind]?.[tip], ...own[kind]?.[tip]}])),
})
export const starts = () => ({speed: 1, ...Object.fromEntries(Object.keys(KINDS).map(kind => [kind, start(kind)]))})

// The letters of a name are the font's, so no nib can be turned there.
export const has = (kind, value) => kind !== 'name' || value !== 'angle'
// The pointed nib never catches on its way down, and a cross is written down.
export const idle = (all, kind, value) => kind === 'cross' && all[kind].tip === 'pointed' && (value === 'catches' || value === 'splatter')
export const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
export const penOf = (all, kind) => ({tip: all[kind].tip, ...all[kind][all[kind].tip], ink: rgb(all[kind].ink), speed: all.speed})

// To keep on the device, and to read again whatever is found there.
const KEY = 'gaspennan'
export function keep(all) {
  const text = JSON.stringify(all)
  // As at the start is nothing to keep, so a better start is seen by all.
  try { text === JSON.stringify(starts()) ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, text) } catch { /* private window: the choices last as long as the page */ }
}
export function kept() {
  let found
  try { found = JSON.parse(localStorage.getItem(KEY)) } catch { /* nothing to read */ }
  return mended(found)
}
export function mended(found) {
  const all = starts(), number = (value, [least, most], or) => Number.isFinite(value) ? Math.min(most, Math.max(least, value)) : or
  all.speed = number(found?.speed, [.15, 2.5], 1)
  for (const kind of Object.keys(KINDS)) {
    const from = found?.[kind], to = all[kind]
    if (Object.hasOwn(TIPS, from?.tip)) to.tip = from.tip
    if (/^#[0-9a-f]{6}$/i.test(from?.ink)) to.ink = from.ink.toLowerCase()
    for (const tip of Object.keys(TIPS)) for (const value of Object.keys(RANGES)) to[tip][value] = number(from?.[tip]?.[value], RANGES[value], to[tip][value])
  }
  return all
}

// The chosen values alone, a line for each kind of mark.
export function brief(all) {
  const line = ({tip, ink, ...nibs}, kind) => JSON.stringify({tip, ...Object.fromEntries(Object.entries(nibs[tip]).filter(([value]) => has(kind, value))), ink})
  return `{\n"speed": ${all.speed},\n${Object.keys(KINDS).map(kind => `"${kind}": ${line(all[kind], kind)}`).join(',\n')}\n}`
}

// How well a colour is seen on the paper, as WCAG counts it.
const light = hex => rgb(hex).map(value => value / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4).reduce((sum, value, i) => sum + value * [.2126, .7152, .0722][i], 0)
export const contrast = (hex, paper = PAPER) => {
  const [a, b] = [light(hex), light(paper)].sort((a, b) => b - a)
  return (a + .05) / (b + .05)
}
