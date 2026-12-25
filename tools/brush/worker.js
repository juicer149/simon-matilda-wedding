// Paints off the page's own thread, for painter.js.
import {PAPER, settle, stack, washes} from '../../static/js/brush/brush.js'
import {develop} from '../../static/js/brush/pigment.js'

onmessage = ({data: {id, painting, scale}}) => {
  try {
    const all = painting.strokes.length ? washes(painting).map(wash => settle(wash, scale)) : []
    if (!all.some(wash => wash.taken)) return postMessage({id, painted: null})
    const {left, top, w, h, taken, given} = stack(all), data = develop(taken, new Uint8ClampedArray(4 * w * h), PAPER, given), last = washes(painting).at(-1)
    // Water with nothing in it yet would not be seen.
    if (last.every(({pigment, lift}) => !pigment && !lift)) gleam(all.at(-1), {left, top, w, data})
    postMessage({id, painted: {left: left / scale, top: top / scale, w, h, scale, data, box: ink(data, w, h, scale, left, top)}}, [data.buffer])
  } catch (error) { postMessage({id, error: String(error)}) }
}

function gleam({left, top, w, wet}, sheet) {
  for (let k = 0; k < wet.length; k++) if (wet[k]) {
    const at = 4 * ((Math.floor(k / w) + top - sheet.top) * sheet.w + k % w + left - sheet.left)
    if (sheet.data[at + 3] > 40) continue
    sheet.data[at] = 110; sheet.data[at + 1] = 150; sheet.data[at + 2] = 178
    sheet.data[at + 3] = 26 * wet[k] + 190 * wet[k] * (1 - wet[k])
  }
}
// The box in px that there is something in, or nothing.
function ink(data, w, h, scale, left, top) {
  const box = [w, h, -1, -1]
  for (let i = 3, k = 0; i < data.length; i += 4, k++) if (data[i] > 6) {
    const x = k % w, y = (k - x) / w
    if (x < box[0]) box[0] = x
    if (y < box[1]) box[1] = y
    if (x > box[2]) box[2] = x
    if (y > box[3]) box[3] = y
  }
  return box[2] < 0 ? null : [(box[0] + left) / scale, (box[1] + top) / scale, (box[2] + 1 + left) / scale, (box[3] + 1 + top) / scale]
}
