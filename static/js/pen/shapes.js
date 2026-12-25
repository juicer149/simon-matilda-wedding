// What a guest draws with the pen, as the lines a right-handed person means to draw, in
// the order they come. Sizes in px, the origin in the middle of the shape.
export const curve = (a, b, c, d, n = 40) => Array.from({length: n + 1}, (_, i) => {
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

// Two quick strokes across a small painting, one long and one shorter, so that
// they never make a neat X. 24px across.
export function strike(random) {
  const j = () => random.between(-1.4, 1.4), bow = random.between(-2.2, 2.2), lean = random.between(-2.2, 2.2)
  return [
    {line: curve([-12.1 + j(), -9.9 + j()], [-4 + bow, -4.5], [3 + bow, 4], [12.65 + j(), 11 + j()]), flick: true},
    {line: curve([7.5 + j(), -8.25 + j()], [4 + lean, -4], [-3 + lean, 4], [-7.9 + j(), 9.6 + j()]), flick: random.chance(.7)},
  ]
}
