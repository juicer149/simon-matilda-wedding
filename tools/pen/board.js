// A sheet to draw on. The drawing is only its strokes (freehand.js); the pen's
// settings are asked for each time, so a drawing can be written over again
// with another nib or another pressure.
import {addSample, createTracer, settings, writeDrawing} from './freehand.js'
import {bounds, draw, DRYING} from '../../static/js/pen/pen.js'
import {hex, toSVG} from './svg.js'

const SHARP = 2            // canvas pixels a px at most: a sheet is large

// pen() gives the settings of the pen, changed() is told when there is
// something else on the sheet.
export function createBoard(place, {pen, changed = () => {}, reduced = matchMedia('(prefers-reduced-motion: reduce)')}) {
  // What has dried is painted once, on the lower sheet. Only the wet ink, on
  // the upper one, is painted again at every frame.
  const [dry, wet] = [0, 1].map(() => place.appendChild(document.createElement('canvas')).getContext('2d'))
  const drawing = {seed: 1, strokes: []}
  let origin = null                    // when the drawing was begun
  let live = null                      // the stroke being drawn: {id, samples, tracer, hand, stylus}
  let ink = {pieces: [], drops: []}    // what is wet or about to be, in order
  let clock = null, frame = null, mark = null

  const clear = context => {
    const {canvas} = context, ratio = canvas.width / place.clientWidth
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.setTransform(ratio, 0, 0, ratio, canvas.width / 2, canvas.height / 2)
  }
  const written = () => mark ??= writeDrawing(drawing, pen())

  // Moves what has dried to the lower sheet and paints the rest anew.
  function show(t, tail = []) {
    const colour = pen().ink, old = list => {
      let n = 0
      while (list[n] && (list[n].end ?? list[n].t) <= t - DRYING) n++
      return list.splice(0, n)
    }
    draw(dry, {ink: colour, pieces: old(ink.pieces), drops: old(ink.drops)})
    clear(wet)
    draw(wet, {ink: colour, pieces: [...ink.pieces, ...tail], drops: ink.drops}, t)
  }
  function run() {
    frame ??= requestAnimationFrame(function tick() {
      const t = clock()
      if (live) add(live.tracer.grow())
      show(t, live?.tracer.tail(live.hand))
      frame = live || ink.pieces.length || ink.drops.length ? requestAnimationFrame(tick) : null
    })
  }
  const add = more => { ink.pieces.push(...more.pieces); ink.drops.push(...more.drops) }
  function empty() {
    cancelAnimationFrame(frame)
    frame = null
    ink = {pieces: [], drops: []}
    clear(wet)
    clear(dry)
    // The beginning of a stroke that is being drawn went as well.
    if (live) live.lost = true
  }
  // Everything at once, as it is when it has dried.
  function still() {
    empty()
    if (drawing.strokes.length) draw(dry, written())
  }
  function touch() {
    mark = null
    place.toggleAttribute('data-drawn', drawing.strokes.length > 0)
    changed(drawing)
  }

  // The hand. One finger draws; the time is that of the event, which is when
  // the hand was there and not when the page got to know.
  const sample = event => {
    const box = place.getBoundingClientRect()
    return [event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2, event.timeStamp - origin, ...live.stylus ? [event.pressure] : []]
  }
  place.addEventListener('pointerdown', event => {
    if (live || !event.isPrimary || event.button) return
    event.preventDefault()
    place.setPointerCapture(event.pointerId)
    // A replay is cut short, and ends as it would have.
    if (frame && clock.replay) still()
    // Later strokes go on in the drawing's own time.
    if (!drawing.strokes.length) origin = event.timeStamp
    clock = () => performance.now() - origin
    live = {id: event.pointerId, samples: [], stylus: event.pointerType === 'pen'}
    addSample(live.samples, sample(event))
    place.toggleAttribute('data-drawn', true)
    live.tracer = createTracer(live.samples, drawing.strokes.length, settings(drawing, pen()))
    run()
  })
  place.addEventListener('pointermove', event => {
    if (event.pointerId !== live?.id) return
    const all = event.getCoalescedEvents?.() ?? []
    for (const one of all.length ? all : [event]) addSample(live.samples, live.hand = sample(one))
    run()
  })
  const up = event => {
    if (event.pointerId !== live?.id) return
    if (live.hand) addSample(live.samples, live.hand, .3)
    add(live.tracer.finish())
    drawing.strokes.push(live.samples)
    const {lost} = live
    live = null
    touch()
    if (lost) still()
  }
  place.addEventListener('pointerup', up)
  place.addEventListener('pointercancel', up)

  new ResizeObserver(() => {
    const ratio = Math.min(SHARP, devicePixelRatio)
    for (const {canvas} of [dry, wet]) {
      canvas.width = Math.round(place.clientWidth * ratio)
      canvas.height = Math.round(place.clientHeight * ratio)
    }
    still()
  }).observe(place)

  return {
    drawing,
    busy: () => frame !== null,
    rewrite() { mark = null; still() },
    undo() { drawing.strokes.pop(); touch(); still() },
    clear() { drawing.strokes.length = 0; touch(); still() },
    // Written once more, as the hand went.
    replay() {
      if (!drawing.strokes.length || reduced.matches) return still()
      empty()
      const {pieces, drops} = written(), begun = performance.now()
      ink = {pieces: pieces.slice(), drops: drops.slice()}
      clock = Object.assign(() => performance.now() - begun, {replay: true})
      run()
    },
    svg() {
      const [left, top, right, bottom] = bounds(written()).map((n, i) => i < 2 ? Math.floor(n - 1) : Math.ceil(n + 1))
      return toSVG(context => draw(context, written()), {width: right - left, height: bottom - top, x: -left, y: -top, colour: hex(written().ink)})
    },
  }
}
