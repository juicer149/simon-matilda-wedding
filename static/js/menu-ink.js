// The line under the page one is on: written with the quill in gold as the page
// is turned to, never twice alike, with the ink it throws on the way.
import {play, write} from './pen/pen.js'
import {createRandom} from './pen/random.js'
import {curve} from './pen/shapes.js'
import {burst} from './pen/splatter.js'
import {TIPS} from './pen/tips/index.js'

// The broad nib for the line, with the pointed nib's way of throwing ink.
const TIP = {...TIPS.flat, spray: TIPS.pointed.spray}
const PEN = {tip: TIP, nib: 4.4, pressure: .58, speed: 2.1, ink: [176, 138, 70]}
const HIGH = 90, ROOM = 70     // the sheet: its height, and its room beside the word

function stroke(word, seed) {
  const random = createRandom(seed), j = (a, b) => random.between(a, b)
  // Its own length, lean and bow every time.
  const line = curve([-word / 2 + j(-5, 3), j(-.5, 2.5)], [-word / 6, j(-.5, 4)], [word / 6, j(-2.5, 2)], [word / 2 + j(-2, 8), j(-3, .5)])
  const angle = j(34, 48)
  const mark = write(() => [{line, flick: random.chance(.8)}], {...PEN, seed, angle})
  // The nib catches somewhere along the last part, and throws ink onwards.
  const i = Math.round((line.length - 1) * j(.55, .95)), [x, y] = line[i], [px, py] = line[i - 1], far = Math.hypot(x - px, y - py) || 1
  mark.drops.push(...burst({x, y, dx: (x - px) / far, dy: (y - py) / far}, {tip: TIP, nib: PEN.nib, angle: angle * Math.PI / 180, force: 1, amount: 2.2, random, t: mark.end * i / line.length, pressure: PEN.pressure}))
  mark.drops.sort((a, b) => a.t - b.t)
  mark.duration = Math.max(mark.end, mark.drops.at(-1)?.t ?? 0)
  return mark
}

// Gives place(link): call it when the page turns, and again when the menu may
// have changed size. A new page gets a new line; the same page keeps its own.
export function menuInk() {
  let shown = null, placed = false
  // The sheet lies in the menu, not in the link: it is wider than the word.
  const settle = (canvas, link) => {
    canvas.style.left = `${link.offsetLeft + link.offsetWidth / 2}px`
    canvas.style.top = `${link.offsetTop + link.offsetHeight - 11}px`
  }
  return link => {
    const word = link?.offsetWidth ?? 0
    if (shown && shown.link === link && shown.word === word) return settle(shown.canvas, link)
    const turned = shown?.link !== link, seed = turned ? 1 + Math.floor(Math.random() * 1e6) : shown.seed
    shown?.playing.cancel()
    shown?.canvas.remove()
    shown = null
    if (!word) return
    const canvas = document.createElement('canvas'), ratio = Math.min(devicePixelRatio || 1, 3), wide = word + ROOM
    canvas.className = 'nav-ink'
    canvas.setAttribute('aria-hidden', 'true')
    canvas.width = wide * ratio
    canvas.height = HIGH * ratio
    canvas.style.width = `${wide}px`
    canvas.style.height = `${HIGH}px`
    link.parentElement.append(canvas)
    settle(canvas, link)
    // Only a turned page is written: the first one, and a resized one, is there.
    const playing = play(canvas, stroke(word, seed), {width: wide, ...(!turned || !placed) && {instantly: true}})
    placed = true
    shown = {link, word, seed, canvas, playing}
  }
}
