import {writeFileSync} from 'node:fs'
import {deflateSync, crc32} from 'node:zlib'
const T = import.meta.dirname + '/../../../..'
export const {createRandom} = await import(T + '/static/js/pen/random.js')
export const {curve} = await import(T + '/static/js/pen/shapes.js')
export const S = await import(T + '/static/js/brush/shapes.js')
export const {sizeFor} = await import(T + '/static/js/brush/kinds.js')
export const {paint} = await import(T + '/static/js/brush/brush.js')
export const INK = [48, 79, 97], GOLD = [172, 134, 70], TEAL = [62, 112, 116], SAND = [190, 150, 92], SLATE = [96, 130, 154], SAGE = [112, 132, 104]
const chunk = (type, data) => { const len = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type), data]), c = Buffer.alloc(4); len.writeUInt32BE(data.length); c.writeUInt32BE(crc32(body) >>> 0); return Buffer.concat([len, body, c]) }
export function png(file, w, h, data) {
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6
  const raw = Buffer.alloc((4 * w + 1) * h)
  for (let y = 0; y < h; y++) Buffer.from(data.buffer, 4 * w * y, 4 * w).copy(raw, (4 * w + 1) * y + 1)
  writeFileSync(file, Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0))]))
}
// A stroke of some breadth in px along a line.
export const st = (line, broad, more = {}) => ({size: sizeFor(more.brush ?? 'round', broad), line, ...more})
export function save(name, strokes, seed, opts = {}) {
  const p = paint({seed, strokes}, {scale: 3})
  // only what shows: the water's room round a pool is cut away
  let x0 = p.w, y0 = p.h, x1 = 0, y1 = 0
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.data[4 * (y * p.w + x) + 3] > 5) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1) }
  const w = x1 - x0, h = y1 - y0, cut = new Uint8ClampedArray(4 * w * h)
  for (let y = 0; y < h; y++) cut.set(p.data.subarray(4 * ((y + y0) * p.w + x0), 4 * ((y + y0) * p.w + x1)), 4 * w * y)
  png(`../png/${name}.png`, w, h, cut)
  writeFileSync(`../png/${name}.json`, JSON.stringify({seed, strokes}))
  return {width: w / 3, height: h / 3}
}
export const {KINDS} = await import(T + '/static/js/brush/kinds.js')
