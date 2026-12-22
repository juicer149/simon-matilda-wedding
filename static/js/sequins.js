// The party bus: a night sky of dark watercolour with sequins strewn over it,
// thinner behind the words so that they can be read.
const WIDTH = 560, HEIGHT = 132      // shown at half the size: sharp on a phone
const NIGHT = [[38, 45, 82], [72, 45, 92], [28, 66, 92]]      // indigo, plum, petrol
const SEQUINS = ['#f2d38b', '#e8b45e', '#fff1cf', '#e9a9b4', '#a9c8e6', '#c9b3ea', '#f6e3b0']

export function createSequinDab() {
  let seed = Math.floor(Math.random() * 2000000) + 1
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const grid = Array.from({length: 65536}, () => random() * 2 - 1)
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j
    const at = offset => grid[(i + j * 256 + offset) & 65535]
    return (at(0) * (1 - u) + at(1) * u) * (1 - v) + (at(256) * (1 - u) + at(257) * u) * v
  }
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d', {willReadFrequently: true})     // read once, as a PNG
  // The pigment is soft, so half the size is enough and four times as fast.
  const wash = document.createElement('canvas'), columns = wash.width = WIDTH / 2, rows = wash.height = HEIGHT / 2
  const image = context.createImageData(columns, rows), pixels = image.data

  // How far inside the paint a point is, about in pixels: 0 at its uneven
  // edge. One broad stroke, rounder where the brush was set down.
  const depth = (x, y) => {
    const broad = noise(x / 60, y / 44), middle = noise(x / 19, y / 17), fine = noise(x / 5, y / 5)
    const across = Math.abs((x - WIDTH / 2) / (WIDTH / 2 - 8)), up = Math.abs((y - HEIGHT / 2 - 5 * Math.sin(x / 95)) / (HEIGHT / 2 - 9))
    return (1 - (across ** 5 + up ** 2.6) ** .5) * 62 + 9 * broad + 5 * middle + 1.6 * fine
  }
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const x = column * 2, y = row * 2, inside = depth(x, y)
    if (inside <= 0) continue
    const i = 4 * (column + row * columns)
    // Three pigments run into each other; they pool dark along the edge.
    const mix = .5 + .5 * noise(x / 70, y / 48), run = .5 + .5 * noise(x / 90 + 40, y / 60 + 9)
    const pool = Math.exp(-(((inside - 4) / 4) ** 2)), light = 16 * noise(x / 26, y / 22) + 7 * noise(x / 4, y / 4) - 16 * pool
    for (let channel = 0; channel < 3; channel++) {
      const [indigo, plum, petrol] = NIGHT.map(pigment => pigment[channel])
      pixels[i + channel] = (indigo * (1 - mix) + plum * mix) * (1 - run * .45) + petrol * run * .45 + light
    }
    pixels[i + 3] = 255 * Math.min(1, inside / 7) * (.88 + .06 * noise(x / 30, y / 26))
  }
  wash.getContext('2d').putImageData(image, 0, 0)
  context.drawImage(wash, 0, 0, WIDTH, HEIGHT)

  // Sequins: small discs turned every way, strewn thickest along the ends
  // and the lower edge. Each has a dark rim, a shine, and some catch the light.
  for (let n = 0; n < 900; n++) {
    const x = random() * WIDTH, y = random() * HEIGHT, inside = depth(x, y)
    const end = Math.abs(x / WIDTH - .5) * 2, low = y / HEIGHT
    const words = end < .87 && Math.abs(y - HEIGHT / 2) < 25
    if (inside < 6 || random() > (words ? .035 : .12 + .55 * end ** 5 + .5 * low ** 3)) continue
    const size = words ? 1.5 + random() : 2.4 + 2.8 * random(), flat = .45 + .55 * random(), turn = random() * Math.PI
    const disc = (dx, dy, scale, colour, alpha) => {
      context.globalAlpha = alpha
      context.fillStyle = colour
      context.beginPath()
      context.ellipse(x + dx, y + dy, size * scale, size * flat * scale, turn, 0, 2 * Math.PI)
      context.fill()
    }
    const strength = words ? .5 : .62 + .38 * random()
    disc(.7, 1, 1.12, '#171a36', strength * .6)
    disc(0, 0, 1, SEQUINS[Math.floor(random() * SEQUINS.length)], strength)
    disc(-size * .25, -size * .25, .42, '#fffaf0', strength * .8)
    if (words || random() < .93) continue
    context.globalAlpha = .9
    context.strokeStyle = '#fffaf0'
    context.lineWidth = 1
    const ray = 6 + 4 * random()
    context.beginPath()
    context.moveTo(x - ray, y)
    context.lineTo(x + ray, y)
    context.moveTo(x, y - ray)
    context.lineTo(x, y + ray)
    context.stroke()
  }
  return `url("${canvas.toDataURL()}")`
}
