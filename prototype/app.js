const find = selector => document.querySelector(selector)
const invite = find('#invite')
const sheet = find('.sheet')
const form = find('form')
const receipt = find('article')
const fields = form.elements
const people = find('#people')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const params = new URLSearchParams(location.search)
const scene = params.get('bild')
document.documentElement.dataset.scene = ['p20', 'p27', '29b'].includes(scene) ? scene : 'c'
if (document.documentElement.dataset.scene === 'c') {
  const frames = params.get('fonster')
  const defaultFrames = scene === 'c' ? 'c' : 'f'
  document.documentElement.dataset.windows = ['c', 'd', 'e', 'f'].includes(frames) ? frames : defaultFrames
  const door = params.get('port') ?? (!frames && scene !== 'c' ? 'h' : null)
  if (door === 'g' || door === 'h') document.documentElement.dataset.door = door
}
const logo = params.get('logga')
document.documentElement.dataset.logo = ['bakom', 'original', 'slinga', 'p08', 'p09', 'p10', 'murgrona', 'ranka', 'ljus', 'guld', 'dis'].includes(logo) ? logo : 'ljus'
let entering = false
let editing = false
let timer

function showSheet(confirm = false) {
  invite.hidden = true
  sheet.hidden = false
  receipt.hidden = !confirm
  form.hidden = confirm
  window.scrollTo(0, 0)
  ;(confirm ? receipt : form).querySelector('h2').focus({preventScroll:true})
}

async function walkThrough() {
  const opening = find('.room').getBoundingClientRect()
  const main = invite.parentElement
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
async function enter() {
  if (entering || invite.hidden) return
  entering = true
  clearTimeout(timer)
  if (!reduced.matches) await walkThrough()
  showSheet()
  entering = false
}
function replay() {
  sheet.hidden = true
  invite.hidden = false
  window.scrollTo(0, 0)
}

function renumber() {
  Array.from(people.children).forEach((guest, index) => {
    guest.querySelector('legend').textContent = 'Gäst ' + (index + 1)
  })
}

function addGuest() {
  const guest = find('template').content.firstElementChild.cloneNode(true)
  guest.querySelector('button').onclick = () => {
    guest.remove()
    renumber()
    find('#add').focus()
  }
  people.append(guest)
  renumber()
  return guest.querySelector('input')
}

const firstGuest = addGuest()
function updateParty() {
  const attending = fields.answer.value === 'Ja'
  find('#party').hidden = !attending
  for (const guest of people.children) guest.disabled = !attending
  if (attending && !firstGuest.value) firstGuest.value = fields.contact.value
}
updateParty()
form.onchange = event => {
  if (event.target.name === 'answer') updateParty()
}
find('#add').onclick = () => addGuest().focus()
form.onsubmit = event => {
  event.preventDefault()
  const attending = fields.answer.value === 'Ja'
  const lines = [attending ? 'Kommer på bröllopet' : fields.contact.value + ' kan tyvärr inte komma']
  if (attending) {
    for (const guest of people.children) {
      const row = guest.elements
      lines.push([row.guest.value, row.bus.checked ? 'Partybuss' : 'Ingen buss', row.diet.value].filter(Boolean).join(' · '))
    }
  }
  if (fields.message.value) lines.push(fields.message.value)
  find('#summary').textContent = lines.join('\n')
  find('#mail').textContent = 'En länk till Mitt OSA skickas till ' + fields.email.value + '. Där kan du ändra ditt svar.'
  find('article h2').textContent = editing ? 'Svaret är uppdaterat' : 'Tack för ditt svar!'
  showSheet(true)
}
find('#edit').onclick = () => {
  editing = true
  find('form h2').textContent = 'Mitt OSA'
  find('#submit').textContent = 'Spara ändringar'
  showSheet()
}
find('.portal').onclick = enter
find('#back').onclick = find('.brand').onclick = replay
if (params.has('auto')) timer = setTimeout(enter, 1650)
if (params.has('osa')) showSheet()
