// Two ways to look for a better painting: some values of one setting side by side,
// to take one of them and go on from there, and a sheet of numbered siblings to pick
// from. Both only suggest paintings: take() is what puts one on the easel.
import {accents, variant} from './family.js'
import {draw, frame, picture} from './painter.js'
import {ALL, describe, KNOBS, knobs, means, nudges, range} from './steps.js'

const $ = selector => document.querySelector(selector)
const number = (value, unit = '') => String(Math.round(value * 100) / 100).replace('.', ',').replace('-', '−') + unit
const AT_ONCE = 24

// The pictures as large as they can be in a place, with room for words under each.
function layout(place, many, [x0, y0, x1, y1], words, least = 120) {
  const wide = place.clientWidth, high = Math.max(260, place.clientHeight), ratio = (x1 - x0) / (y1 - y0), gap = 10
  let best = null
  for (let columns = 1; columns <= many; columns++) {
    const rows = Math.ceil(many / columns), w = Math.min((wide - gap * (columns - 1)) / columns - 18, ((high - gap * (rows - 1)) / rows - words) * ratio)
    if (!best || w > best.w) best = {columns, w}
  }
  if (best.w < least) best = {columns: Math.max(1, Math.floor((wide + gap) / (least + 18 + gap))), w: least}
  place.style.gridTemplateColumns = `repeat(${best.columns}, minmax(0, 1fr))`
  const w = Math.min(best.w, 560, wide - 18)
  return [w, w / ratio]
}
const sharpness = (wide, [x0, , x1]) => Math.min(3, Math.max(.4, wide * Math.min(2, devicePixelRatio) / (x1 - x0)))

// How much two pictures differ at the place where they do it most, a square of some
// px, from 0 to 1. They need not lie in the same box.
function differs(a, b) {
  if (!a || !b) return a === b ? 0 : 1
  const x = Math.round((a.left - b.left) * a.scale), y = Math.round((a.top - b.top) * a.scale), side = Math.ceil(6 * a.scale), across = Math.ceil(a.w / side), sums = new Float64Array(across * Math.ceil(a.h / side))
  for (let row = 0; row < a.h; row++) for (let i = 0; i < a.w; i++) {
    const k = 4 * (row * a.w + i), u = i + x, v = row + y, there = u >= 0 && v >= 0 && u < b.w && v < b.h, n = 4 * (v * b.w + u), mine = a.data[k + 3], other = there ? b.data[n + 3] : 0
    // As it looks on white.
    if (mine || other) for (let c = 0; c < 3; c++) sums[Math.floor(row / side) * across + Math.floor(i / side)] += Math.abs(mine * (255 - a.data[k + c]) - other * (255 - (there ? b.data[n + c] : 0)))
  }
  return sums.reduce((most, sum) => Math.max(most, sum), 0) / side / side / 3 / 255 / 255
}

export function createTrials({painting, chosen, choose, take, say, name, save}) {
  // --- Some values of one setting ---
  let turn = 0, coarse = 1
  function nudge() {
    const n = chosen() ?? painting.strokes.length - 1, list = $('#choices'), which = $('#which'), knob = $('#knob')
    which.innerHTML = describe(painting).map(({title}, i) => `<option value="${i}">${i + 1}. ${title}</option>`).join('')
    which.value = n
    const there = knobs(painting, n), option = key => `<option value="${key}">${range(key)[0]}</option>`, before = knob.value
    knob.innerHTML = `<optgroup label="Steg ${n + 1}">${there.filter(key => !ALL.includes(key)).map(option).join('')}</optgroup><optgroup label="Hela målningen">${ALL.map(option).join('')}</optgroup>`
    knob.value = there.includes(before) ? before : there[0]
    const key = knob.value, [by] = KNOBS[key], unit = range(key)[4], now = ++turn
    $('#means').textContent = means(painting, n, key)
    $('#finer').disabled = coarse <= .25 || key === 'seed' || key === 'paper'
    $('#rougher').disabled = coarse >= 4 || key === 'seed' || key === 'paper'
    if (!painting.strokes.length) { list.replaceChildren(); return }
    const all = nudges(painting, n, key, {by: by * coarse}), wanted = () => now === turn
    // First small, to know how large they are.
    Promise.all(all.map(one => picture(one.painting, .5, wanted))).then(async rough => {
      if (!wanted()) return
      const box = frame(rough, 6), [w, h] = layout(list, all.length, box, 44), sharp = await Promise.all(all.map(one => picture(one.painting, sharpness(w, box), wanted)))
      if (!wanted()) return
      const mine = sharp[all.findIndex(one => one.now)], told = one => { const far = differs(one, mine); return !far ? ' (ingen skillnad)' : far < .025 ? ' (knappt någon skillnad)' : '' }
      const back = list.contains(document.activeElement)
      list.replaceChildren(...all.map((one, i) => {
        const button = Object.assign(document.createElement('button'), {type: 'button', className: one.now ? 'now' : ''}), canvas = document.createElement('canvas'), words = document.createElement('span')
        draw(canvas, sharp[i], box, w, h)
        words.textContent = `${one.says ?? number(one.value, unit)}${one.now ? ' (nu)' : told(sharp[i])}`
        button.append(canvas, words)
        button.setAttribute('aria-pressed', one.now)
        button.onclick = () => {
          if (one.now) return
          take(one.painting)
          say(`${range(key)[0]} är nu ${one.says ?? number(one.value, unit)}${ALL.includes(key) ? '' : ` i steg ${n + 1}`}.`)
        }
        return button
      }))
      if (back) list.querySelector('.now')?.focus()
    })
  }
  $('#which').onchange = event => choose(+event.target.value)
  $('#knob').onchange = nudge
  $('#finer').onclick = () => { coarse /= 2; nudge() }
  $('#rougher').onclick = () => { coarse *= 2; nudge() }

  // --- Siblings ---
  let from = 1, sheet = 0, may = null, of = null, shown = []
  const picked = new Set()
  function settings() {
    return {fresh: $('#fresher').checked, steps: [...may], moves: $('#moves').value / 100, strength: $('#strength').value / 100, hue: +$('#tone').value}
  }
  function siblings() {
    const count = painting.strokes.length
    if (of !== count || !may) { may = new Set(accents(painting)); of = count; if (!may.size && chosen() !== null) may.add(chosen()) }
    $('#may').innerHTML = describe(painting).map(({title, colours}, i) => `<label title="${title}">${colours[0] ? `<i style="background:rgb(${colours[0]})"></i>` : ''}${i + 1}<input type="checkbox" value="${i}" ${may.has(i) ? 'checked' : ''} aria-label="Steg ${i + 1}: ${title}"></label>`).join('')
    for (const [id, unit] of [['moves', ' %'], ['strength', ' %'], ['tone', '°']]) $('#' + id).parentElement.querySelector('output').textContent = `${id === 'moves' ? '' : '±'}${$('#' + id).value}${unit}`
    for (const id of ['moves', 'strength', 'tone']) $('#' + id).disabled = !may.size
    const now = ++sheet, wanted = () => now === sheet, list = $('#family'), how = settings()
    if (!count) { list.replaceChildren(); shown = []; return tell() }
    shown = [{number: null, painting}, ...Array.from({length: AT_ONCE}, (_, i) => ({number: from + i, painting: variant(painting, from + i, how)}))]
    picture(painting, .5, wanted).then(rough => {
      if (!wanted()) return
      const box = frame([rough], 0), room = .12 * Math.min(box[2] - box[0], box[3] - box[1]) + 4, around = [box[0] - room, box[1] - room, box[2] + room, box[3] + room]
      const [w, h] = layout(list, shown.length, around, 40, Math.min(230, Math.max(110, 1.2 * (box[2] - box[0]))))
      list.replaceChildren(...shown.map(one => {
        const label = document.createElement('label'), canvas = document.createElement('canvas'), words = document.createElement('span')
        draw(canvas, null, around, w, h)
        words.textContent = one.number === null ? `Förlagan, frö ${painting.seed}` : one.number
        label.append(canvas, words)
        if (one.number !== null) {
          const box = Object.assign(document.createElement('input'), {type: 'checkbox', checked: picked.has(one.number)})
          box.setAttribute('aria-label', `Nummer ${one.number}`)
          box.onchange = () => { box.checked ? picked.add(one.number) : picked.delete(one.number); tell() }
          label.append(box)
        }
        one.canvas = canvas
        picture(one.painting, sharpness(w, around), wanted).then(painted => { if (wanted()) draw(canvas, painted, around, w, h) })
        return label
      }))
    })
    tell()
  }
  function tell() {
    const many = picked.size
    $('#keep').textContent = many ? `Spara ${many === 1 ? 'den valda' : `de ${many} valda`}` : 'Spara valda'
    $('#keep').disabled = !many
    $('#goon').disabled = many !== 1
    $('#sheet').disabled = !shown.length
    $('#from').value = from
  }
  const chosenOnes = () => [...picked].sort((a, b) => a - b).map(number => ({number, painting: variant(painting, number, settings())}))
  $('#may').onchange = ({target}) => { target.checked ? may.add(+target.value) : may.delete(+target.value); picked.clear(); siblings() }
  // Another setting makes other pictures of the same numbers.
  for (const id of ['moves', 'strength', 'tone', 'fresher']) $('#' + id).oninput = () => { picked.clear(); siblings() }
  $('#more').onclick = () => { from += AT_ONCE; siblings() }
  $('#from').onchange = event => { from = Math.max(1, Math.round(+event.target.value) || 1); siblings() }
  $('#keep').onclick = () => {
    chosenOnes().forEach(({number, painting}, i) => setTimeout(() => save(painting, `${name()}-${number}.json`), 250 * i))
  }
  $('#goon').onclick = () => { const [{number, painting}] = chosenOnes(); picked.clear(); take(painting, true); say(`Nummer ${number} ligger på staffliet.`) }
  // The sheet as one picture, with the numbers, to show somebody.
  $('#sheet').onclick = () => {
    const columns = getComputedStyle($('#family')).gridTemplateColumns.split(' ').length, {width: w, height: h} = shown[0].canvas, sharp = Math.min(2, devicePixelRatio), gap = 12 * sharp, words = 26 * sharp
    const canvas = Object.assign(document.createElement('canvas'), {width: columns * (w + gap) + gap, height: Math.ceil(shown.length / columns) * (h + words + gap) + gap}), pen = canvas.getContext('2d')
    pen.fillStyle = '#fff3e3'
    pen.fillRect(0, 0, canvas.width, canvas.height)
    pen.fillStyle = '#1c2b47'
    pen.font = `${17 * sharp}px Cormorant, serif`
    pen.textAlign = 'center'
    shown.forEach(({number, canvas: one}, i) => {
      const x = gap + i % columns * (w + gap), y = gap + Math.floor(i / columns) * (h + words + gap)
      pen.drawImage(one, x, y)
      pen.fillText(number === null ? 'förlagan' : number, x + w / 2, y + h + .75 * words)
    })
    canvas.toBlob(blob => save(blob, `${name()}-syskon-${from}.png`))
  }
  return {nudge, siblings, forget() { may = null; picked.clear(); from = 1 }}
}
