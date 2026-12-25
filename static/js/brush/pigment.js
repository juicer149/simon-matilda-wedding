// Colour as watercolour has it: not laid on the paper but taking light away
// from it. A thin wash lets the paper shine through, and two washes on top of
// each other darken as two glasses do (Beer and Lambert's law).
//
// Paint that covers, as gouache does, has white in it, or is pale and thick. It
// takes light away too, and gives some back in its own colour.

// How much of red, green and blue one full measure of a pigment takes away.
export const absorb = colour => colour.map(value => -Math.log(Math.max(4, value) / 255))

// The same for paint that covers, from 0, not at all, to 1, whatever is under it
// in one layer: what a measure of it takes, and what it gives back.
export function body(colour, cover) {
  const white = -Math.log(1 - .99 * Math.min(1, cover))
  return {takes: absorb(colour).map(much => much * (1 - cover) + white), gives: colour.map(value => white * value / 255)}
}

// The picture of what has been taken away, and of what has been given back if
// there is any of that, as pixels with an opacity, so that it can lie on the
// page. On paper of the given colour it looks exactly right, and on another
// light paper very nearly.
export function develop(taken, out, paper, given) {
  const [red, green, blue] = taken, [r, g, b] = paper
  for (let i = 0, k = 0; i < red.length; i++, k += 4) {
    if (red[i] + green[i] + blue[i] < .002) {
      out[k + 3] = 0
      continue
    }
    const x = Math.exp(-red[i]), y = Math.exp(-green[i]), z = Math.exp(-blue[i])
    const clear = Math.min(x, y, z), alpha = 1 - clear
    out[k] = r * (x - clear) / alpha
    out[k + 1] = g * (y - clear) / alpha
    out[k + 2] = b * (z - clear) / alpha
    out[k + 3] = 255 * alpha
    if (given) for (let c = 0; c < 3; c++) out[k + c] += 255 * given[c][i] / alpha
  }
  return out
}
