// The programme's stalk: gives each plain line an uneven body of pigment, and
// keeps its twigs and leaves on it when the rows change height.
const {sin, ceil, hypot, min} = Math
const NS = 'http://www.w3.org/2000/svg'

// A wash, the stalk itself and a dry ochre edge along the line of svg.
function ink(svg, seed, width) {
  const line = svg.querySelector('.stalk-line'), length = line.getTotalLength()
  const steps = ceil(length / 1.35)
  const sides = {washLeft: [], washRight: [], left: [], right: [], edge: []}
  let before = line.getPointAtLength(0)
  for (let k = 0; k <= steps; k++) {
    const along = k / steps * length, u = along + seed * 37
    const point = line.getPointAtLength(along), after = line.getPointAtLength(min(length, along + 1))
    const dx = after.x - before.x, dy = after.y - before.y, size = hypot(dx, dy) || 1
    const half = width * (.57 + .21 * sin(u * .17) + .115 * sin(u * .42) + .12 * sin(u * 4.41) + .05 * sin(u * 8.6))
    const drift = .16 * sin(u * .86) + .09 * sin(u * 7.7)
    const beside = d => `${(point.x + (d + drift) * dy / size).toFixed(2)} ${(point.y - (d + drift) * dx / size).toFixed(2)}`
    sides.left.push(beside(-half))
    sides.right.push(beside(half * .87))
    sides.washLeft.push(beside(-half * 2.15 - .34 * sin(u * 3)))
    sides.washRight.push(beside(half * 1.64))
    sides.edge.push(beside(.82 * half + .2 * sin(u * .25)))
    before = point
  }
  const outline = (a, b) => `M${[...a, ...b.toReversed()].join('L')}Z`
  svg.querySelector('.ink')?.remove()
  const group = document.createElementNS(NS, 'g')
  group.setAttribute('class', 'ink')
  for (const [name, d, paint] of [
    ['stalk-wash', outline(sides.washLeft, sides.washRight), {fill: 'url(#stalk-sage)'}],
    ['stalk-body', outline(sides.left, sides.right), {fill: 'url(#stalk-sage)'}],
    ['stalk-edge', 'M' + sides.edge.join('L'), {fill: 'none', stroke: 'url(#stalk-ochre)'}],
  ]) {
    const path = document.createElementNS(NS, 'path')
    for (const [key, value] of Object.entries({class: name, d, ...paint})) path.setAttribute(key, value)
    group.append(path)
  }
  svg.append(group)
}

// Where the stalk is, x for a height from 0 to 100 along it.
function follow(line) {
  const length = line.getTotalLength()
  const points = Array.from({length: 65}, (_, i) => line.getPointAtLength(i * length / 64))
  return y => {
    const i = points.findIndex(point => point.y >= y)
    if (i < 1) return points.at(i).x
    const a = points[i - 1], b = points[i]
    return a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y || 1)
  }
}

// Paints one event's piece of stalk. Returns x(y) along it.
export function growStalk(event, seed) {
  const branch = event.querySelector('.branch'), shoot = event.querySelector('.shoot')
  const x = follow(branch.querySelector('.stalk-line'))
  ink(branch, seed, .97)
  if (!shoot) return x

  // The twig leaves the stalk along its own direction. It is drawn for a row
  // 100 high, and leans to still meet the stalk when the row is taller.
  const twig = shoot.querySelector('.stalk-line'), leaflet = event.querySelector('.leaflet')
  const root = x(100 * 28 / 120), bend = x(100 * 16 / 120), tip = twig.getPointAtLength(twig.getTotalLength()).x
  twig.setAttribute('d', `M${root} 38C${bend} 26 ${bend * .32 + tip * .68} 23 ${tip} 10`)
  ink(shoot, seed + 2, .85)
  const spot = twig.getPointAtLength(twig.getTotalLength() * .38)
  new ResizeObserver(([entry]) => {
    const {height} = entry.contentRect
    if (height < 30) return
    const slope = (x(2800 / height) - root) / 28
    shoot.style.transform = `matrix(1, 0, ${slope}, 1, 0, 0)`
    leaflet?.style.setProperty('--x', spot.x + slope * (spot.y - 10) + 'px')
    leaflet?.style.setProperty('--y', spot.y - 10 + 'px')
  }).observe(branch)
  return x
}

// The leaves that mark the times within an event. Closed they sit together
// under the flower; as the row opens each follows the stalk to its own line.
const PLACES = [[24, .59, -29], [43, .66, 103], [61, .54, -16], [79, .64, 112]]    // how far down, size, angle
const OPENED = [[.51, -10], [.36, -16], [.55, -15], [.44, 2]]                       // what is added to size and angle
export function growLeaves(event, x) {
  const leaves = [...event.querySelectorAll('.signal')]
  const lines = [...event.querySelectorAll('.course-row, .finish')]
  const button = event.querySelector('.disclosure-toggle')
  const content = event.querySelector('.disclosure-panel').firstElementChild
  let progress = 0, middle = 0, closed = 1, height = 0, targets = []

  function place() {
    const s = progress * progress * (3 - 2 * progress)
    leaves.forEach((leaf, i) => {
      const [down, size, angle] = PLACES[i % 4], [grow, turn] = OPENED[i % 4]
      const y = (leaves.length === 1 ? 52 : down + 74 * Math.floor(i / 4)) * (1 - s) + s * targets[i]
      leaf.style.transform = `translate(${x(100 * y / (closed + s * height))}px, ${middle + y}px) rotate(${angle + s * turn}deg) scale(${size + s * grow})`
      leaf.style.opacity = .8 + .2 * progress
    })
  }
  function measure() {
    const top = content.getBoundingClientRect().top
    const next = event.nextElementSibling?.querySelector('.disclosure-toggle').offsetHeight ?? button.offsetHeight
    middle = button.offsetHeight / 2
    closed = middle + next / 2
    height = content.offsetHeight
    targets = lines.map(line => {
      const box = line.getBoundingClientRect()
      return middle + box.top - top + box.height / 2
    })
    place()
  }
  const observer = new ResizeObserver(measure)
  observer.observe(content)
  observer.observe(button)
  measure()
  return p => {
    progress = p
    place()
  }
}
