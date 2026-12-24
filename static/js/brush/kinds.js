// The brushes, numbered as real ones are. All of them are a belly that holds
// the paint and hair that ends in a point (the flat one: in an edge); they
// differ in how long, how full and how springy the hair is. Sizes in mm as on
// the brush, turned into px as the browser counts them.
const MM = 96 / 25.4

export const KINDS = {
  // Springy, with a good point: thin lines from the tip, a petal from the side.
  round: {
    sizes: [0, 2, 4, 6, 8, 10, 12], usual: {size: 6, release: 1, lean: .3},
    wide: n => (1.05 + .36 * n + .023 * n * n) * MM,       // the belly, soaked
    long: 2.5,                             // the hair, in bellies
    spread: 1.45,                          // pressed flat, in bellies
    fine: n => .32 + .03 * n,              // half of the thinnest line, px
    point: .82,                            // below 1 a full tip, above a needle
    open: .2, close: .24,                  // how slowly it spreads and gathers, in bellies
    holds: 26,                             // how far it goes on one dip, in bellies
  },
  // Soft squirrel hair: a big belly, a needle of a point, and slow to gather.
  quill: {
    sizes: [0, 2, 4, 6, 8], usual: {size: 2, release: .7, lean: .45},
    wide: n => (3.6 + 1.35 * n) * MM, long: 2.4, spread: 1.6, fine: n => .4 + .05 * n, point: .95, open: .3, close: .85, holds: 40,
  },
  // Long and thin: it trails after the hand and evens out its corners.
  rigger: {
    sizes: [0, 1, 2, 4, 6], usual: {size: 1, release: .6, lean: .05},
    wide: n => (.75 + .3 * n) * MM, long: 7, spread: 1.15, fine: n => .3 + .04 * n, point: .7, open: .9, close: 1.4, holds: 150,
  },
  // An edge that is held at an angle: broad across it and thin along it.
  flat: {
    sizes: [2, 4, 6, 8, 10, 12, 16], usual: {size: 8, release: 1.2, lean: .3},
    wide: n => n * MM, long: .55, spread: 1.06, fine: n => .5, point: 1, open: .1, close: .2, holds: 11, edge: true,
  },
}

// The number of the brush that is so broad when it is pressed as usual, in px.
// It need not be a whole one.
export function sizeFor(brush, broad) {
  const {wide} = KINDS[brush]
  let low = -3, high = 40
  while (high - low > .02) {
    const middle = (low + high) / 2
    if (wide(middle) < broad) low = middle
    else high = middle
  }
  return Math.round(low * 100) / 100
}
