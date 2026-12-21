// Layer broad pigment pools, smaller shifts and grain into an alpha mask.
// The same dab is used for the attendance and meal selections in the guide.
export function createPaintDab(blue = true) {
  const width = 260, height = 124
  const pixels = new Uint8ClampedArray(width * height * 4)
  let seed = Math.floor(Math.random() * 2000000) + 1
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const grid = Array.from({length: 65536}, () => random() * 2 - 1)

  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y)
    const u = x - i, v = y - j
    const index = (i + j * 256) & 65535
    const at = offset => grid[(index + offset) & 65535]
    return (at(0) * (1-u) + at(1) * u) * (1-v) + (at(256) * (1-u) + at(257) * u) * v
  }

  const paint = blue ? [109,149,175] : [151,145,137]
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (x + y * width) * 4
      const broad = noise(x/24, y/21), middle = noise(x/9, y/8), grain = noise(x/3, y/3)
      const dx = x + 6*broad + 3*middle + 1.6*grain
      const dy = y + 6*broad + 3*middle + 1.8*grain
      const pool = (u, v, r, s) => Math.hypot((dx-u)/r, (dy-v)/s)
      const distance = blue
        ? Math.min(pool(79,66,61,41), pool(137,53,71,38), pool(188,63,53,27))
        : Math.min(pool(72,59,57,38), pool(121,69,76,39), pool(169,50,59,28), pool(212,52,29,18))
      paint.forEach((value, channel) => pixels[i+channel] = value + broad*11 + middle*6)
      const edge = Math.exp(-(((distance-.92)/.07)**2))
      const fade = Math.min(1, Math.max(0, (1.04-distance)*10))
      const density = .68 + .13*broad + .1*middle + .05*grain + .14*edge + .08*random()
      pixels[i+3] = 255 * Math.max(0, Math.min(.8, density * fade * (1-.64*(x/width)**1.5)))
    }
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d').putImageData(new ImageData(pixels, width, height), 0, 0)
  return 'url("'+canvas.toDataURL()+'")'
}
