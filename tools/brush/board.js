// A sheet to paint on. While the hand moves, the stroke is wet and lies on a
// canvas of its own, as sharp as there is time for. When the hand is lifted it
// dries, and is worked out once in full.
import {add, PAPER, settle, stack, washes} from '../../static/js/brush/brush.js'
import {KINDS} from '../../static/js/brush/kinds.js'
import {develop} from '../../static/js/brush/pigment.js'

const SHARP = 2               // pixels a px at most: a sheet is large
const AT_ONCE = 90000         // pixels that can be painted at every frame
const LIFTED = 200000         // or that paint can be lifted from
const KEPT = 6e6              // pixels of washes that are kept, 16 bytes each
const UNDER = 1.5e6           // and of what lay under those that cover, 24 bytes each
const NEAR = 2.5              // px between two samples worth keeping
const WHITE = [255, 255, 255]

// under() gives the strokes that are shown, which a new one lies on: all of them,
// or the first few. brush() gives the settings of the brush, tilts() whether a
// stylus says how it is held, and gleams() whether it should show where the last
// wash is wet. painted() gets each finished stroke and puts it in its place,
// changed() is told when there is something else on the sheet, and bare() when
// there is no paint to lift.
export function createBoard(place, {painting, under, brush, tilts, gleams, painted, changed, bare}) {
  const seen = () => washes({...painting, strokes: under()})
  // What has dried, and on it the wet stroke: what that takes from the light,
  // and what it gives back if its paint covers.
  const [below, above, light] = ['', 'multiply', 'plus-lighter'].map(way => {
    const canvas = place.appendChild(document.createElement('canvas'))
    canvas.style.mixBlendMode = way
    return canvas.getContext('2d')
  })
  let ratio = 1, live = null, frame = null, pencil = false
  // What all that has dried does to the light, and which washes that is, in the
  // order they lie: {key, covers, lifts, under}.
  let sheet = null, image = null, on = []
  const recent = new Map()    // washes to take away or lay on again at once

  // A wash by what it is made of. Large ones are heavy, and few are kept.
  function dried(key) {
    const wash = recent.get(key) ?? settle(JSON.parse(key), ratio)
    recent.delete(key)
    recent.set(key, wash)
    let much = [...recent.values()].reduce((sum, {w, h}) => sum + w * h, 0)
    for (const [old, {w, h}] of recent) if (much > KEPT && old !== key) { recent.delete(old); much -= w * h }
    return wash
  }
  // Watercolour can be taken away as it was laid on, in any order. Where paint
  // covers it cannot, nor where some was lifted, so then what lay under a wash is
  // kept to be put back.
  function lay(key) {
    const wash = dried(key), one = {key, covers: !!wash.given, lifts: !!wash.keeps}
    if (sheet.given || wash.given || wash.keeps) {
      one.under = copy(wash)
      let much = [...on, one].reduce((sum, wash) => sum + room(wash), 0)
      for (const old of on) if (much > UNDER && old.under) { much -= room(old); old.under = null }
    }
    add(sheet, wash)
    on.push(one)
  }
  const room = ({under}) => under ? under.w * under.h : 0
  // Gives false if it is not known what lay there.
  function back() {
    const {key, lifts, under} = on.at(-1)
    if ((sheet.given || lifts) && !under) return false
    on.pop()
    if (under) put(under)
    else add(sheet, dried(key), -1)
    if (!on.some(({covers}) => covers)) sheet.given = undefined
    return true
  }
  // The part of the sheet under a wash, and back again.
  function copy(wash) {
    const x = Math.max(0, wash.left - sheet.left), y = Math.max(0, wash.top - sheet.top), w = Math.max(0, Math.min(sheet.w, wash.left + wash.w - sheet.left) - x), h = Math.max(0, Math.min(sheet.h, wash.top + wash.h - sheet.top) - y)
    return {x, y, w, h, fields: [...sheet.taken, ...sheet.given ?? []].map(field => {
      const part = new Float32Array(w * h)
      for (let row = 0; row < h; row++) part.set(field.subarray((y + row) * sheet.w + x, (y + row) * sheet.w + x + w), row * w)
      return part
    })}
  }
  function put({x, y, w, h, fields}) {
    [...sheet.taken, ...sheet.given ?? []].forEach((field, i) => {
      for (let row = 0; row < h; row++) {
        const at = (y + row) * sheet.w + x
        if (fields[i]) field.set(fields[i].subarray(row * w, row * w + w), at)
        else field.fill(0, at, at + w)
      }
    })
  }
  // Only what has changed since last time is worked out: that is at the end.
  function show(list = seen()) {
    if (!sheet) return
    const wanted = list.map(wash => JSON.stringify(wash))
    let same = 0
    while (same < on.length && on[same].key === wanted[same]) same++
    if (on.length - same > on.length / 2) clear()
    else while (on.length > same) if (!back()) clear()
    for (const key of wanted.slice(on.length)) lay(key)
    develop(sheet.taken, image.data, PAPER, sheet.given)
    below.putImageData(image, 0, 0)
  }
  function clear() {
    for (const field of sheet.taken) field.fill(0)
    sheet.given = undefined
    on = []
  }

  function paintLive() {
    frame = null
    if (!live) return
    // The last wash, for what is painted into it, and the stroke as it is now.
    const wash = washes({...painting, strokes: [...under(), live.stroke]}).at(-1)
    const all = wash.flatMap(stroke => stroke.line), reach = (1.8 + 4 * wash[0].damp) * Math.max(...wash.map(stroke => KINDS[stroke.brush].wide(stroke.size))) + 12
    const size = [0, 1].reduce((area, k) => area * (Math.max(...all.map(p => p[k])) - Math.min(...all.map(p => p[k])) + reach), 1)
    const scale = Math.min(ratio, Math.sqrt((wash[0].lift ? LIFTED : AT_ONCE) / size)), dried = settle(wash, scale, true), {w, h, taken, given} = dried
    above.canvas.style.mixBlendMode = dried.keeps ? 'normal' : 'multiply'
    if (dried.keeps) return paler(dried, scale)
    const paper = new OffscreenCanvas(w, h), image = new ImageData(w, h), pen = paper.getContext('2d')
    develop(taken, image.data, WHITE)
    pen.putImageData(image, 0, 0)
    wipe()
    lie(paper, dried, scale)
    if (given) {
      for (let k = 0; k < w * h; k++) {
        const most = Math.max(given[0][k], given[1][k], given[2][k])
        for (let c = 0; c < 3; c++) image.data[4 * k + c] = most && 255 * given[c][k] / most
        image.data[4 * k + 3] = 255 * most
      }
      pen.putImageData(image, 0, 0)
      lie(paper, dried, scale, light)
    }
    if (!live.stroke.pigment || live.stroke.wet) gleam(dried, scale)
  }
  // Where paint is lifted the sheet gets lighter, so what is left there is laid
  // over it, with the paper behind.
  function paler(lift, scale) {
    const {left, top, w, h, keeps} = lift, paper = new OffscreenCanvas(w, h), image = new ImageData(w, h), {data} = image, part = stack([], {left, top, w, h})
    if (sheet.given) part.given = [0, 1, 2].map(() => new Float32Array(w * h))
    for (let k = 0; k < w * h; k++) if (keeps[k] !== 1) {
      const x = k % w, u = Math.floor((left + x + .5) / scale * ratio) - sheet.left, v = Math.floor((top + (k - x) / w + .5) / scale * ratio) - sheet.top
      if (u >= 0 && v >= 0 && u < sheet.w && v < sheet.h) for (let c = 0; c < 3; c++) {
        part.taken[c][k] = sheet.taken[c][v * sheet.w + u]
        if (sheet.given) part.given[c][k] = sheet.given[c][v * sheet.w + u]
      }
    }
    add(part, lift)
    develop(part.taken, data, PAPER, part.given)
    for (let k = 0; k < w * h; k++) {
      const alpha = data[4 * k + 3] / 255
      for (let c = 0; c < 3; c++) data[4 * k + c] = data[4 * k + c] * alpha + PAPER[c] * (1 - alpha)
      data[4 * k + 3] = keeps[k] === 1 ? 0 : 255
    }
    paper.getContext('2d').putImageData(image, 0, 0)
    wipe()
    lie(paper, lift, scale)
  }
  const lie = (paper, {left, top, w, h}, scale, on = above) => on.drawImage(paper, left / scale * ratio + above.canvas.width / 2, top / scale * ratio + above.canvas.height / 2, w / scale * ratio, h / scale * ratio)
  // A faint light on what is wet, and its edge, or nobody would know where the
  // water is. Only on the sheet: it is not in the painting.
  function gleam(wash, scale) {
    const {w, h, wet} = wash, paper = new OffscreenCanvas(w, h), image = new ImageData(w, h), {data} = image
    for (let k = 0; k < wet.length; k++) if (wet[k]) {
      data[4 * k] = 110; data[4 * k + 1] = 150; data[4 * k + 2] = 178
      data[4 * k + 3] = 26 * wet[k] + 190 * wet[k] * (1 - wet[k])
    }
    paper.getContext('2d').putImageData(image, 0, 0)
    lie(paper, wash, scale)
  }
  const wipe = () => { for (const pen of [above, light]) pen.clearRect(0, 0, pen.canvas.width, pen.canvas.height) }

  // The hand: [x, y, ms] from the middle of the sheet, and from a stylus also
  // how hard it is pressed, how much it leans and which way its tip points.
  function sample(event, least) {
    const box = place.getBoundingClientRect(), {line} = live.stroke, last = line.at(-1)
    const x = event.clientX - box.left - box.width / 2, y = event.clientY - box.top - box.height / 2, round = (n, part = 10) => Math.round(n * part) / part
    // As it leaves, a stylus says that it is not pressed at all.
    const pressed = event.type === 'pointerup' && last ? last[3] : round(event.pressure, 100)
    if (last && Math.hypot(x - last[0], y - last[1]) < least) {
      // Pressed down on the spot, as for a petal.
      if (live.stylus) last[3] = Math.max(last[3], pressed)
      return
    }
    const point = [round(x), round(y), Math.max(last?.[2] ?? 0, Math.round(event.timeStamp - live.origin))]
    if (live.stylus) point.push(pressed)
    if (live.tilts) {
      const {lean, held} = tilt(event) ?? {lean: last?.[4] ?? live.stroke.lean, held: last?.[5] ?? live.stroke.angle * Math.PI / 180}
      // The short way round from where it was.
      point.push(round(lean, 100), round(last ? held + 2 * Math.PI * Math.round((last[5] - held) / 2 / Math.PI) : held, 100))
    }
    line.push(point)
  }
  place.addEventListener('pointerdown', event => {
    // A hand that rests on the sheet while a pencil paints is no brush.
    if (event.pointerType === 'pen') pencil = true
    if (live || event.button || !event.isPrimary || pencil && event.pointerType === 'touch') return
    event.preventDefault()
    place.setPointerCapture(event.pointerId)
    if (brush().lift && !under().length) return bare()
    const before = under().at(-1)?.line.at(-1)[2] ?? 0
    const stylus = event.pointerType === 'pen'
    live = {id: event.pointerId, stylus, tilts: stylus && tilts() && !!tilt(event), origin: event.timeStamp - before - 400, stroke: {...brush(), line: []}}
    if (!under().length) { live.origin = event.timeStamp; delete live.stroke.wet }
    sample(event, 0)
    place.toggleAttribute('data-painted', true)
    if (live.stroke.wet) show(seen().slice(0, -1))
    frame ??= requestAnimationFrame(paintLive)
  })
  place.addEventListener('pointermove', event => {
    if (event.pointerId !== live?.id) return
    const all = event.getCoalescedEvents?.() ?? []
    for (const one of all.length ? all : [event]) sample(one, NEAR)
    frame ??= requestAnimationFrame(paintLive)
  })
  function up(event) {
    if (event.pointerId !== live?.id) return
    if (event.type === 'pointerup') sample(event, .5)
    const {stroke} = live
    live = null
    painted(stroke)
    refresh()
  }
  place.addEventListener('pointerup', up)
  place.addEventListener('pointercancel', up)

  function refresh() {
    wipe()
    place.toggleAttribute('data-painted', painting.strokes.length > 0)
    show()
    const last = sheet && under().length ? seen().at(-1) : null
    // Water alone would not be seen otherwise.
    if (last && !last[0].lift && (gleams() || last.every(({pigment, lift}) => !pigment && !lift))) gleam(dried(JSON.stringify(last)), ratio)
    changed()
  }
  new ResizeObserver(() => {
    ratio = Math.min(SHARP, devicePixelRatio)
    recent.clear()
    on = []
    sheet = null
    for (const {canvas} of [below, above, light]) {
      // An even number, so that the middle lies between two pixels.
      canvas.width = 2 * Math.round(place.clientWidth * ratio / 2)
      canvas.height = 2 * Math.round(place.clientHeight * ratio / 2)
    }
    const {width: w, height: h} = below.canvas
    if (!w || !h) return
    sheet = stack([], {left: -w / 2, top: -h / 2, w, h})
    image = below.createImageData(w, h)
    show()
  }).observe(place)
  return {refresh}
}

// How a stylus is held: how much it leans, from 0 when it is upright to 1 when
// it lies down, and the way its tip points, in radians. Nothing if it does not
// say, or stands so straight that it points nowhere.
function tilt({altitudeAngle: up, azimuthAngle: way, tiltX = 0, tiltY = 0}) {
  if (up === undefined) {
    const x = Math.tan(tiltX * Math.PI / 180), y = Math.tan(tiltY * Math.PI / 180)
    up = Math.atan2(1, Math.hypot(x, y))
    way = Math.atan2(y, x)
  }
  const lean = 1 - up / (Math.PI / 2)
  return lean > .05 ? {lean, held: way + Math.PI} : null
}
