// A painting as steps: what each of them does, to what, and whether that is wet or
// dry; and how one is put in, taken out or changed without the others changing by
// chance. Nothing here paints.
import {BRUSH, washes} from '../../static/js/brush/brush.js'
import {KINDS} from '../../static/js/brush/kinds.js'
import {LIFTS} from '../../static/js/brush/lift.js'
import {LIFTERS, MOST, NAMES, PAPERS, RANGES} from './settings.js'

// A stroke with all that it has not said.
export const whole = stroke => ({...BRUSH, ...KINDS[stroke.brush ?? BRUSH.brush].usual, ...LIFTS[stroke.lift]?.usual, ...stroke})
export const wide = stroke => { const {brush, size} = whole(stroke); return KINDS[brush].wide(size) }
const still = ({line}) => line.every(([x, y]) => Math.hypot(x - line[0][0], y - line[0][1]) < 3)

// Which steps are wet at the same time: a list of [first, last].
export function spans(painting) {
  let n = 0
  return washes(painting).map(wash => [n, (n += wash.length) - 1])
}

const steps = (a, b) => a === b ? `steg ${a + 1}` : `steg ${a + 1}\u2060–\u2060${b + 1}`
const part = value => `${Math.round(100 * value)} %`
// Every step in words: {wash, first, title, says, colours}.
export function describe(painting) {
  const out = []
  spans(painting).forEach(([first, last], wash) => {
    for (let n = first; n <= last; n++) {
      const stroke = whole({...painting, ...painting.strokes[n]}), {lift, pigment, cover, damp, colour, into, gap, brush, size, spatter} = stroke, before = painting.strokes.slice(first, n).map(whole)
      const paints = pigment > 0 && !lift, tool = `${NAMES[brush]} ${String(Math.round(size * 10) / 10).replace('.', ',').replace('-', '−')}`
      const title = lift ? `Lyfter färg, ${LIFTERS[lift].toLowerCase()}` : `${paints ? cover ? 'Täckfärg' : 'Färg' : 'Vatten'}, ${spatter ? 'stänk' : still(stroke) ? 'en dutt' : 'ett drag'}`
      const wet = steps(first, n - 1)
      let says
      if (lift) says = n > first ? `Ur ${wet}, medan det är vått` : n ? `Ur allt som har torkat, ${steps(0, n - 1)}` : 'Det finns inget att lyfta än'
      else if (n > first) says = paints
        ? before.some(one => one.pigment > 0 && !one.lift) ? `Vått i vått: blandar sig med ${wet}` : `Vått i vått: rinner ut i vattnet från ${wet}`
        : before.some(one => one.pigment > 0 && !one.lift) ? `Vatten i den våta färgen: skjuter undan ${wet}` : `Mer vatten, ihop med ${wet}`
      else says = `På ${damp > .98 ? 'genomvått' : damp ? 'fuktigt' : 'torrt'} papper${damp && damp <= .98 ? ` (${part(damp)})` : ''}${n ? `, över ${steps(0, n - 1)} som har torkat` : ''}`
      if (gap && n > first) says += `, med ${gap} px papper emellan`
      const waits = n > first && whole({...painting, ...painting.strokes[n - 1]}).rests
      if (waits) says += waits > .75 ? ', som nästan har torkat' : ', som har fått stå en stund'
      if (stroke.rests && !lift) says += `. Får sedan stå (${part(stroke.rests)} av vägen till torrt)`
      out.push({wash, first, title, tool, says, colours: paints ? [colour, ...into ? [into] : []] : []})
    }
  })
  return out
}

// The strokes after a place, with the chance they had.
const chances = strokes => strokes.map((stroke, n) => stroke.nth ?? n)
function placed(strokes, kept) {
  return strokes.map(({nth, ...stroke}, n) => kept[n] === n ? stroke : {...stroke, nth: kept[n]})
}
export function insert(strokes, at, stroke) {
  const kept = chances(strokes), next = Math.max(-1, ...kept) + 1
  return placed([...strokes.slice(0, at), stroke, ...strokes.slice(at)], [...kept.slice(0, at), next, ...kept.slice(at)])
}
export const remove = (strokes, at) => placed(strokes.filter((_, n) => n !== at), chances(strokes).filter((_, n) => n !== at))

// What can be nudged: how much at a time, and what more of it does.
export const KNOBS = {
  water: [.15, 'Mer vatten: färgen rinner längre, jämnare yta, tydligare kant.'],
  pigment: [.12, 'Mer pigment: mörkare och mättare färg.'],
  grain: [.25, 'Grövre pigment: det sjunker, samlas i papperets gropar och rinner kortare. 0 är fint och jämnt.'],
  size: [.6, 'Större pensel: mer färg och vatten, bredare märke.'],
  x: [12, 'Flyttar steget åt höger.'],
  y: [4, 'Flyttar steget nedåt.'],
  hue: [10, 'Vrider färgen runt färgcirkeln.'],
  light: [.05, 'Ljusare eller mörkare färg.'],
  damp: [.15, 'Fuktigare papper: allt i laveringen rinner längre ut. Hör till laveringens första steg.'],
  pressure: [.2, 'Hårdare tryck: håret breder ut sig.'],
  load: [.25, 'Mer färg i penseln från början: den räcker längre.'],
  release: [.3, 'Penseln töms fortare: draget bleknar.'],
  speed: [.2, 'Snabbare hand: torrare drag med luckor.'],
  rests: [.25, 'Får stå längre efter steget: vattnet rinner vidare och minskar, färgen samlas i kanterna och nedåt brädan, och nästa steg sprider sig kortare.'],
  ragged: [.25, 'Ojämnare kant. 0 är lugn, 1 är riktigt ojämn.'],
  ends: [.25, 'Ojämnare ändar på draget, utan att sidorna ändras.'],
  spatter: [30, 'Stänker färgen runt linjen i stället för att måla: så långt når dropparna. Färg i penseln är hur många de är, storleken hur stora.'],
  lean: [.2, 'Penseln läggs ned på sidan: bredare, en skarp och en grov kant.'],
  angle: [30, 'Åt vilket håll spetsen pekar.'],
  twist: [30, 'Hur mycket penseln rullas mellan fingrarna.'],
  cover: [.15, 'Täcker mer av det som ligger under.'],
  takes: [.12, 'Lyfter mer färg.'],
  much: [8, 'Brädan lutar mer: färgen samlas åt det hållet.'],
  way: [30, 'Åt vilket håll vattnet rinner.'],
  paper: [1, 'Papperets yta. Varmpressat är slätt: jämna fält och hela drag. I grovt papper samlas färgen i groparna, och en torr pensel hoppar över dem.'],
  seed: [1, 'En ny slump: samma drag, men färgen lägger sig på ett annat sätt.'],
  varies: [.15, 'Handen gör mer olika för varje frö.'],
}
const NAMED = {size: ['Storlek', -3, 40, .1, ''], damp: ['Papperets fukt', 0, 1, .05, ''], hue: ['Färgton', -180, 180, 1, '°'], light: ['Ljushet', -.6, .6, .01, ''], x: ['I sidled', -1e4, 1e4, 1, ' px'], y: ['I höjdled', -1e4, 1e4, 1, ' px'],
  much: ['Brädans lutning', 0, MOST.much, 1, '°'], way: ['Åt vilket håll brädan lutar', 0, 360, 5, '°'], paper: ['Papperets yta', 0, 2, 1, ''], seed: ['Frö', 1, 1e6, 1, ''], varies: ['Hur olika handen gör', 0, 1, .05, '']}
export const range = key => NAMED[key] ?? RANGES[key]
export const ALL = ['paper', 'seed', 'varies', 'much', 'way']         // for the whole painting
const FROM_ZERO = ['x', 'y', 'hue', 'light']                 // what is moved from where it is

// The knobs that do something for a step.
export function knobs(painting, n) {
  const stroke = painting.strokes[n]
  if (!stroke) return ALL
  const {lift, pigment, cover, brush, dab, spatter} = whole({...painting, ...stroke}), paints = pigment > 0 && !lift, dabbed = dab && still(stroke)
  const out = {pigment: paints, grain: paints, spatter: !lift, ends: !lift && !dabbed && !spatter, hue: paints, light: paints, cover: paints && cover, load: !lift && !dabbed, release: !dabbed, speed: !dabbed, twist: !dabbed, takes: lift, damp: !painting.strokes[firstOf(painting, n)].lift, lean: !KINDS[brush].edge, ragged: !lift, rests: !lift}
  return [...Object.keys(KNOBS).filter(key => !ALL.includes(key) && (!(key in out) || out[key])), ...ALL]
}
// What more of a knob does to a step.
export const means = (painting, n, key) => key === 'water' && whole(painting.strokes[n]).lift ? 'Mer vatten i penseln: mjukare kant, och mer av färgen torkar in bredvid.' : KNOBS[key][1]
// Where a knob stands. Colour and place are moved from where they are.
export function stands(painting, n, key) {
  if (['seed', 'varies', 'paper'].includes(key)) return painting[key] ?? BRUSH[key]
  if (key === 'much' || key === 'way') return painting.board[key]
  if (FROM_ZERO.includes(key)) return 0
  const at = key === 'damp' ? firstOf(painting, n) : n
  const stroke = whole({...painting, ...painting.strokes[at]})
  return [key === 'ends' ? stroke.ends ?? stroke.ragged : stroke[key]].flat()[0]
}
// The step that decides how wet the paper is for this one.
export const firstOf = (painting, n) => spans(painting).findLast(([first]) => first <= n)[0]

// The same painting with one knob turned to a value.
export function turned(painting, n, key, value) {
  if (['seed', 'varies', 'paper'].includes(key)) return {...painting, [key]: value}
  if (key === 'much' || key === 'way') return {...painting, board: {...painting.board, [key]: value}}
  const at = key === 'damp' ? firstOf(painting, n) : n
  return {...painting, strokes: painting.strokes.map((stroke, i) => i !== at ? stroke : change(stroke, key, value))}
}
function change(stroke, key, value) {
  if (key === 'x' || key === 'y') return moved(stroke, key === 'x' ? value : 0, key === 'y' ? value : 0)
  if (key === 'hue' || key === 'light') {
    const how = {[key]: value}, {colour, into} = whole(stroke)
    return {...stroke, colour: shifted(colour, how), ...into && {into: shifted(into, how)}}
  }
  return {...stroke, [key]: value}
}
export const moved = (stroke, x, y) => ({...stroke, line: stroke.line.map(([a, b, ...rest]) => [a + x, b + y, ...rest])})

// Some values of a knob side by side, the one it has now in the middle, or nearer to
// the end when there is no more of it that way.
export function nudges(painting, n, key, {by = KNOBS[key][0], many = 5} = {}) {
  if (key === 'paper') return Object.entries(PAPERS).map(([value, says]) => ({value, says, now: value === stands(painting, n, key), painting: value === stands(painting, n, key) ? painting : turned(painting, n, key, value)}))
  const [, least, most, step] = range(key), now = stands(painting, n, key), far = Math.max(by, step), round = value => Math.round(value * 100) / 100
  const wheel = key === 'way' || key === 'angle', values = [now], put = value => { if (value > least - .7 * far && value < most + .7 * far) values.push(round(Math.min(most, Math.max(least, value)))) }
  if (key === 'seed') for (let i = 1; i < many; i++) values.push(now + i)
  else if (wheel) for (let i = 1; values.length < many; i++) values.push(...[i, -i].map(i => ((now + i * far) % 360 + 360) % 360))
  else for (let i = 1; i < 2 * many && new Set(values).size < many; i++) { put(now + i * far); if (new Set(values).size < many) put(now - i * far) }
  const order = wheel ? (a, b) => (a - now + 540) % 360 - (b - now + 540) % 360 : (a, b) => a - b
  return [...new Set(values)].slice(0, many).sort(order).map(value => ({value, now: value === now, painting: value === now ? painting : turned(painting, n, key, value)}))
}

// A colour turned round the wheel, in degrees, and made lighter or darker, from -1 to 1.
export function shifted(colour, {hue = 0, light = 0}) {
  const [r, g, b] = colour.map(value => value / 255), most = Math.max(r, g, b), least = Math.min(r, g, b), far = most - least, mid = (most + least) / 2
  const full = far && far / (1 - Math.abs(2 * mid - 1)), at = far && (most === r ? (g - b) / far : most === g ? (b - r) / far + 2 : (r - g) / far + 4) * 60
  const turn = ((at + hue) % 360 + 360) % 360, high = Math.min(1, Math.max(0, mid + light)), wave = full * Math.min(high, 1 - high)
  return [0, 8, 4].map(n => { const k = (n + turn / 30) % 12; return Math.round(255 * (high - wave * Math.max(-1, Math.min(k - 3, 9 - k, 1)))) })
}
