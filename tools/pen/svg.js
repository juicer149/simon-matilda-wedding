// A finished drawing as an SVG path, for a file to keep or for a page without
// scripts. The drawing is painted large and its outline followed, so whatever
// the pen can draw can be exported, and overlapping strokes become one shape.
function outlines(alpha, w, h) {
  // Marching squares: where the ink is half covering, as closed lines. Half is
  // between two whole values, so a line never runs exactly through a pixel.
  const at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : alpha[4 * (x + y * w) + 3]
  const next = new Map(), key = p => p[0] * 8192 + p[1], cut = (a, b) => (127.5 - a) / (b - a)
  const link = (a, b) => next.set(key(a), b)
  for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
    const a = at(x, y), b = at(x + 1, y), c = at(x + 1, y + 1), d = at(x, y + 1)
    const kind = (a > 127) + 2 * (b > 127) + 4 * (c > 127) + 8 * (d > 127)
    if (!kind || kind === 15) continue
    const top = [x + cut(a, b), y], right = [x + 1, y + cut(b, c)], bottom = [x + cut(d, c), y + 1], left = [x, y + cut(a, d)]
    // Ink on the right hand all along.
    if (kind === 5) { link(left, top); link(right, bottom) }
    else if (kind === 10) { link(top, right); link(bottom, left) }
    else {
      const [from, to] = {1: [left, top], 2: [top, right], 3: [left, right], 4: [right, bottom], 6: [top, bottom], 7: [left, bottom], 8: [bottom, left], 9: [bottom, top], 11: [bottom, right], 12: [right, left], 13: [right, top], 14: [top, left]}[kind]
      link(from, to)
    }
  }
  const lines = []
  while (next.size) {
    let [first, p] = next.entries().next().value
    const line = []
    for (let k = first; next.has(k); k = key(p)) {
      p = next.get(k)
      next.delete(k)
      line.push(p)
    }
    lines.push(line)
  }
  return lines
}
// Ramer, Douglas and Peucker: only the points that matter.
function simplify(line, tolerance) {
  if (line.length < 3) return line
  const [a, b] = [line[0], line.at(-1)], length = Math.hypot(b[0] - a[0], b[1] - a[1])
  let far = 0, index = 0
  line.forEach((p, i) => {
    const d = length ? Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / length : Math.hypot(p[0] - a[0], p[1] - a[1])
    if (d > far) { far = d; index = i }
  })
  return far <= tolerance ? [a, b] : [...simplify(line.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(line.slice(index), tolerance)]
}

export const hex = ink => '#' + ink.map(value => value.toString(16).padStart(2, '0')).join('')

// paint(context) draws round the origin, which is put at x, y of a sheet
// width by height px.
export function toSVG(paint, {width, height, x = width / 2, y = height / 2, colour = '#1c2b47', scale = 5, tolerance = .07}) {
  const canvas = Object.assign(document.createElement('canvas'), {width: width * scale, height: height * scale})
  const context = canvas.getContext('2d', {willReadFrequently: true})
  context.setTransform(scale, 0, 0, scale, x * scale, y * scale)
  paint(context)
  const {data} = context.getImageData(0, 0, canvas.width, canvas.height)
  const round = n => String(Math.round((n + .5) / scale * 10) / 10).replace(/^(-?)0\./, '$1.')
  const d = outlines(data, canvas.width, canvas.height).map(line => simplify([...line, line[0]], tolerance * scale).slice(0, -1)).filter(line => line.length > 2)
    .map(line => 'M' + line.map(p => `${round(p[0])} ${round(p[1])}`).join('L') + 'Z').join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><path fill="${colour}" fill-rule="evenodd" d="${d}"/></svg>`
}
