import {weddingTime} from './wedding-clock.js'

export function home(page) {
  const count = page.querySelector('.count')
  function draw() {
    const days = Math.max(0, -weddingTime(count.dataset).days)
    count.querySelector('.days').textContent = days || count.dataset.today
    count.querySelector('.until').textContent = days === 1 ? count.dataset.one : days ? count.dataset.many : ''
  }
  draw()
  setInterval(draw, 60000)
}
