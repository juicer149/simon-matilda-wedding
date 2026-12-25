// Where the brush has been. At every step it covers a patch of the paper: a
// round belly with a tip behind it, or an edge. The whole mark is all of those
// patches, but what a spot keeps is what the brush left there last, as it went
// off it. So the traces of a stroke have the shape of the brush.
import {STEP} from './../pen/hand.js'

const PARTS = 32, DEEP = -3          // px inside the edge, where nothing depends on it any more
const tapers = new Map()
function taperOf(point) {
  if (!tapers.has(point)) tapers.set(point, Float32Array.from({length: PARTS + 2}, (_, i) => Math.sin(Math.PI / 2 * Math.min(1, i / PARTS) ** point)))
  return tapers.get(point)
}

// Even the finest point has some hair in it.
const bluntOf = half => Math.max(Math.min(.9 * half, .45), Math.min(1.4, .16 * half))

// The pixels that a patch and a margin around it may reach.
export function reach({x, y, tx, ty, half, away, off}, edge, margin) {
  const cx = x - ty * off, cy = y + tx * off
  if (edge) {
    const bx = half * Math.abs(ty) + away * Math.abs(tx) + margin, by = half * Math.abs(tx) + away * Math.abs(ty) + margin
    return [cx - bx, cy - by, cx + bx, cy + by]
  }
  const r = half + margin, u = cx + tx * away, v = cy + ty * away
  return [Math.min(cx - r, u - margin - 1.5), Math.min(cy - r, v - margin - 1.5), Math.max(cx + r, u + margin + 1.5), Math.max(cy + r, v + margin + 1.5)]
}

// Goes over a patch and keeps in near how far outside it each pixel is, in px,
// or with a minus how far inside, if that is less than what was there; and in
// last, when given, the number of the step. deep is how far inside it is wanted.
export function patch(p, {kind}, {left, top, w, h, scale}, margin, near, last, step, deep = DEEP) {
  const {x, y, tx, ty, half, away, off} = p, cx = x - ty * off, cy = y + tx * off, edge = kind.edge, box = reach(p, edge, margin)
  const x0 = Math.max(0, Math.floor(box[0] * scale - left)), x1 = Math.min(w - 1, Math.ceil(box[2] * scale - left))
  const y0 = Math.max(0, Math.floor(box[1] * scale - top)), y1 = Math.min(h - 1, Math.ceil(box[3] * scale - top))
  const part = 1 / scale, table = taperOf(kind.point), blunt = p.blunt ?? bluntOf(half)
  const stub = Math.min(1, Math.max(0, away / half - .3)), body = Math.max(0, stub * half - blunt), steep = 1 / Math.hypot(1, body / away * .9)
  const broad = half + margin, front = edge ? away + margin : half + margin, back = Math.max(away + blunt, edge ? 0 : half) + margin, qx = part * tx, bx = part * ty
  for (let row = y0; row <= y1; row++) {
    const v = (row + top + .5) / scale - cy
    // Only the part of the row that crosses the patch as it is turned.
    let from = x0, to = x1
    if (Math.abs(ty) > .05) {
      const a = ((v * tx - broad) / ty + cx) * scale - left, b = ((v * tx + broad) / ty + cx) * scale - left
      from = Math.max(from, Math.floor(Math.min(a, b)) - 1); to = Math.min(to, Math.ceil(Math.max(a, b)) + 1)
    }
    if (Math.abs(tx) > .05) {
      const a = ((-front - v * ty) / tx + cx) * scale - left, b = ((back - v * ty) / tx + cx) * scale - left
      from = Math.max(from, Math.floor(Math.min(a, b)) - 1); to = Math.min(to, Math.ceil(Math.max(a, b)) + 1)
    }
    const u = (from + left + .5) / scale - cx
    // q runs from the belly towards the tip, b across.
    let q = u * tx + v * ty, b = v * tx - u * ty
    for (let k = row * w + from, end = row * w + to; k <= end; k++, q += qx, b -= bx) {
      const before = near[k]
      if (before <= deep) continue
      const c = b < 0 ? -b : b
      let far
      if (edge) {
        const a = (q < 0 ? -q : q) - away, d = c - half
        far = a > 0 && d > 0 ? Math.sqrt(a * a + d * d) : a > d ? a : d
      } else if (q <= 0) far = Math.sqrt(1.5 * q * q + b * b) - half
      else {
        if (q < away) {
          const at = (1 - q / away) * PARTS, i = at | 0
          far = (c - blunt - body * (table[i] + (table[i + 1] - table[i]) * (at - i))) * steep
        } else far = Math.sqrt((q - away) * (q - away) + b * b) - blunt
        // Just set down, the belly covers the tip.
        if (stub < 1) far = Math.min(far, Math.sqrt(q * q + b * b) - half)
      }
      if (far >= before || far > margin) continue
      if (last && (before > 0 || last[k] === step)) last[k] = step
      near[k] = far
    }
  }
}

// For every pixel of a stroke: how far outside the mark it is (near), and which
// step left it (last). From the end to the beginning, so that the first that is
// found is the last that was there.
export function trace({points, ...stroke}, sheet, margin, {near, last}, deep) {
  for (let i = points.length - 1; ;) {
    const p = points[i]
    patch(p, stroke, sheet, margin, near, last, i, deep)
    if (!i) return
    // The corners of an edge would show as teeth, so it is followed all the way.
    i = Math.max(0, i - (stroke.kind.edge ? 1 : Math.max(1, Math.floor(.2 / STEP * p.half))))
    if (stroke.kind.edge) continue
    // Where the tip goes sideways it draws the edge itself: closer together.
    const q = points[i], aside = Math.abs((q.x + q.tx * q.away - p.x - p.tx * p.away) * p.ty - (q.y + q.ty * q.away - p.y - p.ty * p.away) * p.tx)
    for (let n = Math.min(24, Math.ceil(aside / .5)), m = 1; m < n; m++) patch(tipOf(between(p, q, m / n)), stroke, sheet, margin, near, last, i, deep)
  }
}
function between(p, q, t) {
  const at = name => p[name] + (q[name] - p[name]) * t, far = Math.hypot(at('tx'), at('ty')) || 1
  return {x: at('x'), y: at('y'), tx: at('tx') / far, ty: at('ty') / far, half: at('half'), away: at('away'), off: at('off')}
}
// Only the tip of a patch, as a small one of its own.
function tipOf({x, y, tx, ty, half, away, off}) {
  const long = Math.min(away, 5), more = away - long
  return {x: x + tx * more, y: y + ty * more, tx, ty, half: Math.min(half, .3 + half * Math.sin(Math.PI / 2 * long / away) * .9), away: long, off, blunt: bluntOf(half)}
}
