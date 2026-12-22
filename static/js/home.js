// The count on the home page: days, on the wedding day hours and minutes to
// the ceremony, then "Idag" and from the next day "Tack". The same rules as
// countdown() in views.py.
import {weddingTime} from './wedding-clock.js'

export function home(page) {
  const count = page.querySelector('.count')
  const texts = count.dataset
  const preview = texts.previewMinutes
  let shown

  function draw() {
    const minutes = preview ? Number(preview) : weddingTime(texts).minutes
    const left = Number(texts.starts) - minutes
    let big, small, clock = false
    if (minutes < 0) {
      const days = -Math.floor(minutes / 1440)
      big = [days]
      small = days === 1 ? texts.one : texts.many
    } else if (left > 0) {
      const hours = Math.floor(left / 60)
      big = hours ? [`${hours} tim`, `${left % 60} min`] : [`${left} min`]
      small = texts.left
      clock = true
    } else {
      big = [minutes < 1440 ? texts.today : texts.after]
      small = ''
    }
    if (shown === big.join() + small) return
    shown = big.join() + small
    count.classList.toggle('is-clock', clock)
    count.querySelector('.days').replaceChildren(...big.length === 1 ? [String(big[0])] : big.flatMap((part, i) => {
      const line = document.createElement('span')
      line.textContent = part
      return i ? [' ', line] : [line]
    }))
    count.querySelector('.until').textContent = small
  }
  draw()
  setInterval(draw, 1000)   // so a minute never turns noticeably late
}
