// ?intro=dorr: two door leaves swing open and the view travels through the
// doorway to the form. Kept apart from the default intro for comparison.
const find = selector => document.querySelector(selector)

export function setUp() {
  const style = document.createElement('link')
  style.rel = 'stylesheet'
  style.href = 'css/doors.css'
  document.head.append(style)
  find('.painting').innerHTML = `
    <div class="room">
      <div class="inside"></div>
      <span class="door left"></span>
      <span class="door right"></span>
    </div>`
}

export async function walkThrough(sheet, form, receipt) {
  const opening = find('.room').getBoundingClientRect()
  const main = find('main')
  const dx = innerWidth / 2 - opening.left - opening.width / 2
  const dy = innerHeight / 2 - opening.top - opening.height / 2
  sheet.inert = true
  receipt.hidden = true
  sheet.hidden = form.hidden = false
  const width = sheet.getBoundingClientRect().width
  const initial = Math.min(opening.width / width, opening.height / innerHeight) * .93

  // Both layers track the same center, with the closer facade moving faster.
  main.style.setProperty('--dx', dx + 'px')
  main.style.setProperty('--dy', dy + 'px')
  main.style.setProperty('--initial', initial)
  main.style.setProperty('--start-y', (innerHeight * (1 - initial) / 2 - dy) + 'px')
  main.style.setProperty('--zoom', 1.3 / initial)
  main.classList.add('entering')
  await Promise.allSettled(sheet.getAnimations().map(animation => animation.finished))
  main.classList.remove('entering')
  sheet.inert = false
}
