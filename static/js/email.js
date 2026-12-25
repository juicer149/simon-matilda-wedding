// A likely slip in the part of an address after the @, such as "gmaul.com".
// Only ever a question to the guest: nothing is changed without a press.
const PROVIDERS = {
  gmail: ['com'], googlemail: ['com'], icloud: ['com'], me: ['com'], mac: ['com'],
  hotmail: ['com', 'se'], outlook: ['com', 'se'], live: ['se', 'com'], msn: ['com'], yahoo: ['com', 'se'],
  proton: ['me'], protonmail: ['com', 'ch'],
  telia: ['com'], comhem: ['se'], bredband: ['net'], spray: ['se'], tele2: ['se'], bahnhof: ['se'], glocalnet: ['net'],
}
// Real addresses that only look like a slip.
const REAL = ['mail.com', 'ymail.com', 'gmx.com', 'gmx.net']
// What is too far from the name to be found by its letters: a Swedish keyboard
// corrects "gmail" to "gamla".
const NAMES = {gamla: 'gmail', gamal: 'gmail', hotmil: 'hotmail', homail: 'hotmail'}
const ENDS = {
  com: ['con', 'cmo', 'ocm', 'comm', 'vom', 'xom', 'cim', 'om', 'co', 'cm'], se: ['sr', 'sw', 'ze', 'sde', 's'],
  net: ['ner', 'nte', 'met'], me: ['mr', 'ne', 'm'], ch: [],
}

// One letter wrong, missing, extra, or two that have changed places.
function near(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (a[i] === b[i]) i++
  const rest = (x, y) => a.slice(i + x) === b.slice(i + y)
  return rest(1, 1) || rest(1, 0) || rest(0, 1) || a[i] === b[i + 1] && a[i + 1] === b[i] && rest(2, 2)
}

// The whole address as it was probably meant, or nothing.
export function meant(address) {
  const at = address.lastIndexOf('@'), domain = address.slice(at + 1).toLowerCase()
  const dot = domain.lastIndexOf('.')
  if (at < 1 || dot < 1 || REAL.includes(domain)) return
  const name = domain.slice(0, dot), end = domain.slice(dot + 1)
  // Short names are too close to others to be guessed at.
  const provider = PROVIDERS[name] ? name : NAMES[name] ?? Object.keys(PROVIDERS).find(known => known.length > 4 && near(name, known))
  if (!provider) return
  const ends = PROVIDERS[provider]
  const right = ends.includes(end) ? end
    : ends.find(known => ENDS[known].includes(end)) ?? (ends.length === 1 ? ends[0] : provider === name ? end : ends[0])
  const better = `${provider}.${right}`
  return better === domain ? undefined : address.slice(0, at + 1) + better
}
