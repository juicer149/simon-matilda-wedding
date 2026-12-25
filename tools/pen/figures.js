// Strokes as a hand would make them, for trying the pen without one: a heart
// in two strokes, a little figure, a flourish, dots. Mouse-like: whole px, 8 ms.
const curve = (points, ms, {shake = .5, every = 8, seed = 1} = {}) => {
  // points: a line through these, with the time spread so corners are slow.
  let a = seed * 7919; const random = () => ((a = a * 16807 % 2147483647) / 2147483647 - .5) * 2
  const at = t => { const f = t * (points.length - 1), i = Math.min(points.length - 2, Math.floor(f)), u = f - i, p = k => points[Math.max(0, Math.min(points.length - 1, k))]; return [0, 1].map(d => .5 * (2 * p(i)[d] + (p(i + 1)[d] - p(i - 1)[d]) * u + (2 * p(i - 1)[d] - 5 * p(i)[d] + 4 * p(i + 1)[d] - p(i + 2)[d]) * u * u + (3 * p(i)[d] - p(i - 1)[d] - 3 * p(i + 1)[d] + p(i + 2)[d]) * u ** 3)) }
  const out = []
  for (let t = 0; t <= ms; t += every) { const u = t / ms, eased = .75 * u + .25 * u * u * (3 - 2 * u), [x, y] = at(eased); out.push([Math.round(x + random() * shake), Math.round(y + random() * shake), t]) }
  return out
}
export const figures = {
  heart: slow => [curve([[0, -22], [-14, -46], [-44, -44], [-54, -16], [-34, 18], [0, 50]], 800 * slow), curve([[0, -22], [16, -48], [46, -42], [54, -12], [32, 20], [0, 50]], 760 * slow, {seed: 2})],
  heartInOne: slow => [curve([[0, 44], [-38, 10], [-52, -20], [-36, -44], [-10, -38], [0, -18], [12, -42], [40, -44], [52, -18], [36, 12], [2, 46]], 1300 * slow)],
  figure: slow => [curve([[0, -60], [-13, -52], [-13, -36], [0, -30], [13, -38], [12, -52], [0, -60]], 520 * slow), curve([[0, -30], [1, 14]], 260 * slow), curve([[-26, -2], [0, -14], [27, -6]], 300 * slow), curve([[1, 14], [-20, 52]], 240 * slow), curve([[1, 14], [22, 50]], 240 * slow), [[-5, -47, 0]], [[5, -47, 0]], curve([[-6, -40], [0, -37], [6, -41]], 160 * slow)],
  flower: slow => [curve([[0, 0], [-10, -24], [0, -36], [10, -24], [0, 0], [24, -12], [36, 0], [24, 11], [0, 0], [11, 24], [0, 37], [-11, 24], [0, 0], [-24, 10], [-36, 0], [-24, -11], [0, 0]], 2400 * slow), curve([[2, 38], [6, 64], [0, 96]], 420 * slow)],
  flourish: slow => [curve([[-80, 10], [-40, -30], [0, 0], [-20, 28], [-36, 6], [10, -20], [50, -26], [70, 2], [46, 16], [40, -6], [96, -18]], 1000 * slow)],
  zigzag: slow => [curve([[-60, 0], [-40, -30], [-20, 24], [0, -30], [20, 24], [40, -30], [60, 0]], 700 * slow)],
}
// What is hard: small writing, filling in, a quick circle in few samples, a
// trembling slow line, dashes, and one line over and over.
export const trials = {
  writing: () => [curve([[-60, 10], [-50, -24], [-54, 12], [-46, -2], [-40, 12]], 420), curve([[-32, 4], [-22, 2], [-26, -4], [-33, 4], [-22, 12]], 380), curve([[-12, -4], [-14, 20], [-22, 22]], 240), [[-11, -14, 0]], curve([[4, 0], [10, 12], [14, 2], [20, 12], [26, 0]], 420), curve([[36, 2], [32, 12], [42, 10], [42, -20], [42, 12]], 420)],
  filled: () => [curve(Array.from({length: 26}, (_, i) => [-50 + i * 4, i % 2 ? 26 : -26]), 2200)],
  quickCircle: () => [Array.from({length: 9}, (_, i) => [Math.round(50 * Math.sin(i * .85)), Math.round(-50 * Math.cos(i * .85)), i * 17])],
  trembling: () => [curve([[-80, 0], [-30, -20], [30, 10], [80, -10]], 6000, {shake: 1.6, every: 16})],
  dashes: () => [0, 1, 2, 3, 4, 5].map(i => curve([[-60 + i * 22, -8], [-54 + i * 22, 8 - i * 3]], 60 + 40 * i)),
  overAndOver: () => [curve(Array.from({length: 49}, (_, i) => [44 * Math.cos(i * .5) + (i % 3), 30 * Math.sin(i * .5)]), 2400)],
}
