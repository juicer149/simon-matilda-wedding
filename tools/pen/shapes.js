// What a guest draws, as the lines a right-handed person means to draw, in
// the order they come. Sizes in px, the origin in the middle of the shape.
const curve = (a, b, c, d, n = 40) => Array.from({length: n + 1}, (_, i) => {
  const t = i / n, u = 1 - t
  return [0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k])
})

// Round a word: from the top, against the clock, past the start and off.
export function ring(width, height, random) {
  const start = -Math.PI / 2 + random.between(-.1, .75), turns = 2 * Math.PI + random.between(.3, 1.35)
  const rx = width / 2, ry = height / 2, tilt = random.between(-.045, .012)
  const phase = random() * 7, inside = random.between(.86, .96), outside = random.between(1.02, 1.12)
  const line = Array.from({length: 181}, (_, i) => {
    const t = i / 180, a = start - turns * t
    const r = inside + (outside - inside) * t + .03 * Math.sin(a * 2 + phase) + .026 * Math.sin(a * 3 + phase * 2) + .03 * Math.sin(a + phase * 3)
    // A little squarer than an ellipse, to go round the ends of the word.
    const c = Math.cos(a), s = Math.sin(a), q = (Math.abs(c) ** 2.35 + Math.abs(s) ** 2.35) ** (-1 / 2.35)
    const x = c * q * rx * r, y = s * q * ry * r
    return [x - y * tilt, y + x * tilt]
  })
  return [{line, flick: true}]
}

export function cross(size, random) {
  const j = (n = .07) => random.between(-n, n) * size, s = size / 2, bow = j(.09), lean = j(.09)
  return [
    {line: curve([-.8 * s + j(), -.84 * s + j()], [-.3 * s + bow, -.42 * s], [.25 * s + bow, .18 * s], [.9 * s + j(), .86 * s + j()]), flick: random.chance(.45)},
    {line: curve([.86 * s + j(), -.88 * s + j()], [.36 * s + lean, -.44 * s], [-.24 * s + lean, .24 * s], [-.88 * s + j(), .96 * s + j()]), flick: random.chance(.7)},
  ]
}

export function tick(size, random) {
  const j = () => random.between(-.06, .06) * size, s = size / 2
  const turn = [-.22 * s + j(), .74 * s + j()]
  return [{line: [...curve([-.86 * s + j(), -.02 * s + j()], [-.62 * s, .1 * s], [-.38 * s, .42 * s], turn, 20), ...curve(turn, [.02 * s, .1 * s], [.5 * s, -.62 * s], [1.12 * s + j(), -1.06 * s + j()])], flick: true}]
}

// A line under a word, and with a curl it turns back under itself.
export function underline(width, random, {curl = true} = {}) {
  const w = width / 2, j = n => random.between(-n, n)
  const first = curve([-w, 1 + j(2)], [-.45 * w, -5 + j(2)], [.35 * w, 5 + j(2)], [.93 * w, -3 + j(2)], 60)
  if (!curl) return [{line: first, flick: true}]
  const end = first.at(-1), back = [.12 * w + j(8), 9.5 + j(1.5)]
  return [{line: [...first, ...curve(end, [w * 1.12, -6.5], [w * .98, 6 + j(1)], back, 50).slice(1), ...curve(back, [-.36 * w, 12.5], [-.58 * w, 17 + j(2)], [-.02 * w, 15 + j(2)], 40).slice(1)], flick: true}]
}

// A line that turns as it is told: [length, the turn a px at its end], each
// turning smoothly into the next. That is how an arm swings, and why it has no
// corners. Set in the middle, and as wide as wanted.
function swing(parts, {heading, turn, width, lean = 0}) {
  const line = [[0, 0]]
  let [x, y] = [0, 0]
  for (const [length, next] of parts) {
    const from = turn, n = Math.round(length * 1.5)
    for (let i = 1; i <= n; i++) {
      turn = from + (next - from) * i / n
      heading += turn * length / n
      x += Math.cos(heading) * length / n
      y += Math.sin(heading) * length / n
      line.push([x, y])
    }
  }
  // Level from end to end, but for the lean.
  const level = lean - Math.atan2(y, x), cos = Math.cos(level), sin = Math.sin(level), turned = line.map(([a, b]) => [a * cos - b * sin, a * sin + b * cos])
  const [xs, ys] = [0, 1].map(k => turned.map(p => p[k])), left = Math.min(...xs), top = Math.min(...ys)
  const scale = width / (Math.max(...xs) - left), high = (Math.max(...ys) - top) * scale
  return turned.map(([a, b]) => [(a - left) * scale - width / 2, (b - top) * scale - high / 2])
}

// Two strokes from the dip, one over each side and down to the point, where
// the second runs on in a small tail.
export function heart(size, random) {
  const j = (n = .03) => random.between(-n, n) * size, s = size / 2
  const dip = [j(), -.42 * s + j()], point = [.02 * s + j(), .96 * s + j()]
  const left = [...curve(dip, [-.12 * s, -1.02 * s + j()], [-1.0 * s + j(), -1.12 * s + j()], [-1.0 * s + j(), -.36 * s + j()]), ]
  const right = [...curve([dip[0] + .02 * s, dip[1] + .16 * s + j()], [.2 * s, -1.08 * s + j()], [1.1 * s + j(), -1.06 * s + j()], [1.0 * s + j(), -.28 * s + j()])]
  const [a, b] = [left.at(-1), right.at(-1)]
  return [
    {line: [...left, ...curve(a, [a[0], .16 * s], [-.36 * s + j(), .56 * s], point).slice(1)], flick: random.chance(.5)},
    {line: [...right, ...curve(b, [b[0] - .08 * s, .3 * s], [.3 * s + j(), .62 * s], [point[0] - .04 * s, point[1] + .02 * s]).slice(1), ...curve([point[0] - .04 * s, point[1] + .02 * s], [-.2 * s, 1.16 * s], [-.42 * s, 1.24 * s + j()], [-.56 * s + j(), 1.06 * s + j()], 14).slice(1)], flick: true},
  ]
}

// A flourish in one go: out of a curl, a sweep into a loop, and the same again
// into another curl.
export function flourish(width, random) {
  const much = () => random.between(.92, 1.08), half = () => [much(), much(), much(), much()]
  const [a, b] = [half(), half()]
  return [{flick: true, line: swing([
    [25 * a[0], .05], [38 * a[1], 0], [62 * a[2], -.02], [30 * a[3], -.085], [18, -.092],
    [18, -.085], [30 * b[3], -.02], [62 * b[2], 0], [38 * b[1], .05], [25 * b[0], .28],
  ], {heading: 1.75, turn: .29, width, lean: random.between(-.05, .03)})}]
}
