// Pictures of whole paintings, many at a time, without the page standing still:
// a few workers share what is asked for. The same painting is only painted once.
const MANY = Math.min(4, Math.max(1, (navigator.hardwareConcurrency ?? 2) - 1))
const KEPT = 3e7      // pixels that are kept, 4 bytes each
const idle = [], waiting = [], asked = new Map(), done = new Map()
let made = 0, count = 0

function work() {
  while (waiting.length) {
    const worker = idle.pop() ?? (made < MANY ? hire() : null)
    if (!worker) return
    const task = waiting.shift()
    // Nobody waits for it any more.
    if (task.wanted.every(wanted => !wanted())) { asked.delete(task.key); idle.push(worker); task.done(null); continue }
    worker.now = task
    worker.postMessage({id: ++count, painting: task.painting, scale: task.scale})
  }
}
function hire() {
  made++
  const worker = new Worker(new URL('worker.js', import.meta.url), {type: 'module'})
  const next = painted => {
    const {key, done: tell} = worker.now
    asked.delete(key)
    done.set(key, painted)
    let much = [...done.values()].reduce((sum, one) => sum + (one ? one.w * one.h : 0), 0)
    for (const [old, one] of done) if (much > KEPT && old !== key) { done.delete(old); much -= one ? one.w * one.h : 0 }
    idle.push(worker)
    tell(painted)
    work()
  }
  worker.onmessage = ({data}) => { if (data.error) console.error(data.error); next(data.painted ?? null) }
  worker.onerror = event => { console.error(event.message); next(null) }
  return worker
}
// {left, top, w, h, scale, data, box}, or nothing if there is no paint, or if
// wanted() says no before it is begun.
export function picture(painting, scale, wanted = () => true) {
  const {seed, varies, paper, board, strokes} = painting, key = JSON.stringify([scale, seed, varies, paper, board, strokes])
  if (done.has(key)) return Promise.resolve(done.get(key))
  if (!asked.has(key)) {
    const task = {key, painting: {seed, varies, paper, board, strokes}, scale, wanted: []}
    task.promise = new Promise(tell => { task.done = tell })
    asked.set(key, task)
    waiting.push(task)
  }
  const task = asked.get(key)
  task.wanted.push(wanted)
  work()
  return task.promise
}

// The box that all of some pictures need.
export const frame = (pictures, margin = 0) => {
  const boxes = pictures.filter(one => one?.box).map(one => one.box)
  if (!boxes.length) return [-40, -30, 40, 30]
  return [0, 1].map(k => Math.min(...boxes.map(box => box[k])) - margin).concat([2, 3].map(k => Math.max(...boxes.map(box => box[k])) + margin))
}
// Lays a picture on a canvas that shows the part of the sheet in a box.
export function draw(canvas, painted, [x0, y0, x1, y1], wide, high) {
  const sharp = Math.min(2, devicePixelRatio), size = Math.min(wide / (x1 - x0), high / (y1 - y0)) * sharp, pen = canvas.getContext('2d')
  canvas.width = Math.round((x1 - x0) * size)
  canvas.height = Math.round((y1 - y0) * size)
  canvas.style.width = `${canvas.width / sharp}px`
  if (!painted) return
  const {left, top, w, h, scale, data} = painted, sheet = new OffscreenCanvas(w, h)
  sheet.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0)
  pen.imageSmoothingQuality = 'high'
  pen.drawImage(sheet, (left - x0) * size, (top - y0) * size, w / scale * size, h / scale * size)
}
