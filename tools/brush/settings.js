// What can be set, the colours, and how a painting is kept and read again.
import {BRUSH} from '../../static/js/brush/brush.js'
import {KINDS} from '../../static/js/brush/kinds.js'
import {LIFTS} from '../../static/js/brush/lift.js'
import {SHEETS} from '../../static/js/brush/paper.js'

export const NAMES = {round: 'Rund', quill: 'Quill', rigger: 'Rigger', flat: 'Platt'}
export const LIFTERS = {damp: 'Mjuk pensel', blot: 'Papper', stiff: 'Styv pensel'}
export const RANGES = {
  pressure: ['Tryck', .1, 2, .05, ''],
  angle: ['Vinkel', 0, 360, 5, '°'],
  twist: ['Vridning på 100 px', -180, 180, 5, '°'],
  lean: ['Penselns lutning', 0, 1, .05, ''],
  load: ['Färg i penseln', .1, 2, .05, ''],
  release: ['Hur fort den tar slut', 0, 4, .05, ''],
  water: ['Vatten', 0, 1, .05, ''],
  pigment: ['Pigment', .1, 2, .05, ''],
  grain: ['Pigmentets korn', 0, 1, .05, ''],
  cover: ['Täckning', .1, 1, .05, ''],
  takes: ['Hur mycket som lyfts', .1, 1, .05, ''],
  speed: ['Fart', 0, 1, .05, ''],
  ragged: ['Ojämn kant', 0, 1, .05, ''],
  ends: ['Ojämna ändar', 0, 1, .05, ''],
  rests: ['Får stå blött efteråt', 0, 1, .05, ''],
  spatter: ['Stänk, så långt', 0, 300, 5, ' px'],
}
export const PAPERS = {hot: 'Varmpressat', cold: 'Kallpressat', rough: 'Grovt'}
export const DAMPS = {0: 'Torrt', .5: 'Fuktigt', 1: 'Vått'}
export const SEEDS = 999
export const FLAT = BRUSH.board, MOST = {way: 360, much: 90}
const WAYS = ['åt höger', 'ned åt höger', 'nedåt', 'ned åt vänster', 'åt vänster', 'upp åt vänster', 'uppåt', 'upp åt höger']
export const wayOf = way => WAYS[Math.round(way / 45) % 8]

// Taken from the paintings on the site.
export const COLOURS = {
  '#3e6682': 'Skifferblå', '#33345a': 'Indigo', '#687c54': 'Salvia', '#aa984e': 'Blekt oliv', '#74682a': 'Oliv',
  '#d79c46': 'Ockra', '#96703a': 'Umbra', '#b4625a': 'Ros', '#fffaec': 'Vit', '#ffc876': 'Ljussken',
}
export const WHITE = rgb('#fffaec')
// How much the hand varies belongs to the painting and not to the brush, and so
// do the paper and the board that it lies on.
const {varies, board, paper, paperSize, ...USUAL} = BRUSH
export const START = {...USUAL, ...KINDS.round.usual, size: 8, colour: rgb('#3e6682'), lift: null, takes: LIFTS.damp.usual.takes}
export function rgb(hex) { return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) }
export const hex = colour => '#' + colour.map(value => Math.round(value).toString(16).padStart(2, '0')).join('')

// A painting as text: a line for each stroke, and no more decimals than show.
export function toText({seed, varies, paper, paperSize, board, strokes}) {
  const short = (key, value) => typeof value === 'number' ? Math.round(value * 100) / 100 : value
  return `{"seed": ${seed}, ${varies ? `"varies": ${short(0, varies)}, ` : ''}${paper && paper !== BRUSH.paper ? `"paper": "${paper}", ` : ''}${paperSize && paperSize !== 1 ? `"paperSize": ${short(0, paperSize)}, ` : ''}${board?.much ? `"board": ${JSON.stringify(board, short)}, ` : ''}"strokes": [\n${strokes.map(stroke => JSON.stringify(stroke, short)).join(',\n')}\n]}\n`
}

// Reads it again, whoever wrote it. What is not a painting is an error, and
// settings that are out of bounds are moved to within them.
export function fromText(text) {
  const {seed, varies, paper, paperSize, board, strokes, ...common} = JSON.parse(text)
  const number = value => typeof value === 'number' && Number.isFinite(value), part = value => Math.min(1, Math.max(0, value)), list = (value, most) => Array.isArray(value) && value.length > 0 && value.length <= most
  const colour = value => list(value, 3) && value.length === 3 && value.every(number) ? value.map(n => Math.min(255, Math.max(0, n))) : null
  const point = value => list(value, 6) && value.length > 1 && value.every(number) && Math.abs(value[0]) < 1e4 && Math.abs(value[1]) < 1e4
  const leans = ({way, much}) => ({way: number(way) ? (way % 360 + 360) % 360 : FLAT.way, much: number(much) ? Math.min(MOST.much, Math.max(0, much)) : 0})
  if (!Array.isArray(strokes) || strokes.length > 2000) throw new Error('not a painting')
  return {
    seed: number(seed) ? Math.round(seed) : 1,
    varies: number(varies) ? part(varies) : 0,
    paper: Object.hasOwn(SHEETS, paper) ? paper : BRUSH.paper,
    paperSize: number(paperSize) ? Math.min(8, Math.max(.25, paperSize)) : 1,
    board: leans(board ?? FLAT),
    strokes: strokes.map(given => {
      const from = {...common, ...given}, to = {}
      if (!list(from.line, 20000) || !from.line.every(point)) throw new Error('not a line')
      to.line = from.line
      if (Object.hasOwn(KINDS, from.brush)) to.brush = from.brush
      if (Object.hasOwn(LIFTS, from.lift)) to.lift = from.lift
      if (number(from.size)) to.size = Math.min(40, Math.max(-3, from.size))
      if (number(from.gap)) to.gap = Math.min(20, Math.max(0, from.gap))
      if (list(from.press, 500) && from.press.every(number)) to.press = from.press.map(n => Math.min(3, Math.max(0, n)))
      for (const [key, [, least, most]] of Object.entries(RANGES)) if (number(from[key])) to[key] = key === 'angle' ? from[key] % 360 : Math.min(most, Math.max(Math.min(0, least), from[key]))
      if (list(from.strength, 500) && from.strength.every(number)) to.strength = from.strength.map(n => Math.min(3, Math.max(0, n)))
      if (list(from.ends, 2) && from.ends.length === 2 && from.ends.every(number)) to.ends = from.ends.map(part)
      if (list(from.angle, 500) && from.angle.every(number)) to.angle = from.angle.map(n => Math.min(3600, Math.max(-3600, n)))
      if (Number.isInteger(from.nth) && from.nth >= 0) to.nth = Math.min(1e6, from.nth)
      for (const key of ['damp', 'varies']) if (number(from[key])) to[key] = part(from[key])
      if (from.board) to.board = leans(from.board)
      for (const key of ['colour', 'into']) if (colour(from[key])) to[key] = colour(from[key])
      for (const key of ['flick', 'wet', 'dab']) if (from[key] === true) to[key] = true
      return to
    }),
  }
}

// Kept on the device, so that the painting is there when the page is opened
// again. In a private window it lasts as long as the page.
const KEY = 'penseln-2'
export function keep(painting, brush) {
  try { localStorage.setItem(KEY, JSON.stringify({brush, painting: toText(painting)})) } catch { /* full or not allowed */ }
}
export function kept() {
  try {
    const found = JSON.parse(localStorage.getItem(KEY)), painting = fromText(found.painting)
    const [brush] = fromText(JSON.stringify({strokes: [{...found.brush, line: [[0, 0]]}]})).strokes
    delete brush.line
    return {painting, brush: {...START, ...brush}}
  } catch { return {painting: {seed: 21, varies: 0, paper: BRUSH.paper, board: FLAT, strokes: []}, brush: {...START}} }
}
