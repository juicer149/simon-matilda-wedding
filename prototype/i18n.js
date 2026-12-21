// Swedish and English. The page starts in the guest's own language when it
// is Swedish (or a close neighbour), otherwise in English, and remembers a choice.
export const texts = {
  sv: {
    title: 'Simon & Matilda · 7 augusti 2027',
    date: '7 augusti 2027',
    rsvp: 'OSA',
    name: 'För- och efternamn',
    email: 'Mejladress',
    question: 'Kan du komma?',
    yes: 'Ja, gärna!',
    no: 'Tyvärr inte',
    add: '+ Lägg till gäst',
    message: 'Meddelande (valfritt)',
    send: 'Skicka svar',
    save: 'Spara ändringar',
    prototype: 'Prototyp · Använd fiktiva uppgifter',
    you: 'Du',
    guest: n => 'Gäst ' + n,
    coming: 'Kommer',
    maybe: 'Vet inte ännu',
    bus: 'Jag vill åka med partybussen',
    meal: 'Matval', meat: 'Kött', fish: 'Fisk', veg: 'Vegetariskt',
    menuLink: 'Visa meny', menuTitle: 'Meny', closeMenu: 'Stäng',
    pendingMenu: dish => dish + ' · Menyn kommer senare.',
    diet: 'Allergier eller specialkost (valfritt)',
    remove: 'Ta bort gäst',
    thanks: 'Tack för ditt svar!',
    updated: 'Svaret är uppdaterat',
    mine: 'Mitt OSA',
    simulated: 'Simulerad mejllänk · Inga mejl skickas',
    back: 'Till inbjudan',
    mail: email => 'En länk till Mitt OSA skickas till ' + email + '. Där kan du ändra ditt svar.',
    lostLink: 'Har du redan svarat? Få en ny länk',
    lostTitle: 'Ny länk till Mitt OSA',
    lostIntro: 'Skriv mejladressen du svarade med, så skickar vi en ny länk till Mitt OSA.',
    sendLink: 'Skicka länk',
    lostSent: email => 'Om ' + email + ' har svarat är en ny länk på väg. Titta i skräpposten om den dröjer.',
    savedAs: name => 'Sparat som ' + name + '.',
    notYou: 'Inte du? Börja om',
    emailInvalid: 'Skriv en hel mejladress, till exempel namn@exempel.se.',
    nameInvalid: 'Skriv ett namn med bokstäver.',
    didYouMean: 'Menade du',
    charsLeft: n => n + ' tecken kvar',
    guestLimit: n => 'Du kan lägga till ' + n + ' gäster. Hör av dig till oss om fler är bjudna.',
  },
  en: {
    title: 'Simon & Matilda · 7 August 2027',
    date: '7 August 2027',
    rsvp: 'RSVP',
    name: 'First and last name',
    email: 'Email address',
    question: 'Can you come?',
    yes: 'Yes, gladly!',
    no: 'Sadly not',
    add: '+ Add a guest',
    message: 'Message (optional)',
    send: 'Send reply',
    save: 'Save changes',
    prototype: 'Prototype · Use made-up details',
    you: 'You',
    guest: n => 'Guest ' + n,
    coming: 'Coming',
    maybe: 'Not sure yet',
    bus: 'I would like to take the party bus',
    meal: 'Meal choice', meat: 'Meat', fish: 'Fish', veg: 'Vegetarian',
    menuLink: 'View menu', menuTitle: 'Menu', closeMenu: 'Close',
    pendingMenu: dish => dish + ' · Menu to come.',
    diet: 'Allergies or dietary needs (optional)',
    remove: 'Remove guest',
    thanks: 'Thank you for your reply!',
    updated: 'Your reply is updated',
    mine: 'My RSVP',
    simulated: 'Simulated email link · No email is sent',
    back: 'Back to the invitation',
    mail: email => 'A link to My RSVP is sent to ' + email + '. There you can change your reply.',
    lostLink: 'Already replied? Get a new link',
    lostTitle: 'A new link to My RSVP',
    lostIntro: 'Write the email address you replied with, and we will send a new link to My RSVP.',
    sendLink: 'Send link',
    lostSent: email => 'If ' + email + ' has replied, a new link is on its way. Check your spam folder if it takes a while.',
    savedAs: name => 'Saved as ' + name + '.',
    notYou: 'Not you? Start over',
    emailInvalid: 'Please write a full email address, such as name@example.com.',
    nameInvalid: 'Please write a name with letters.',
    didYouMean: 'Did you mean',
    charsLeft: n => n + ' characters left',
    guestLimit: n => 'You can add ' + n + ' guests. Please contact us if more are invited.',
  },
}

const stored = localStorage.getItem('lang')
const asked = new URLSearchParams(location.search).get('lang')
const browser = navigator.languages.some(code => /^(sv|nb|nn|no|da)\b/.test(code)) ? 'sv' : 'en'
export let lang = texts[asked] ? asked : texts[stored] ? stored : browser
export const t = (key, ...args) => {
  const value = texts[lang][key]
  return typeof value === 'function' ? value(...args) : value
}

export function translate(root = document) {
  for (const el of root.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t)
  for (const el of root.querySelectorAll('[data-ph]')) el.placeholder = t(el.dataset.ph)
  for (const el of root.querySelectorAll('[data-alt]')) el.alt = t(el.dataset.alt)
  for (const el of root.querySelectorAll('[data-label]')) el.setAttribute('aria-label', t(el.dataset.label))
}

export function setLang(next, onChange) {
  lang = next
  localStorage.setItem('lang', next)
  apply()
  onChange?.()
}

export function apply() {
  document.documentElement.lang = lang
  document.title = t('title')
  document.querySelector('.date img').src = `assets/generated/date-${lang}.webp`
  document.querySelector('.portal img').src = `assets/generated/rsvp-${lang}.webp`
  for (const button of document.querySelectorAll('[data-lang]')) button.setAttribute('aria-pressed', button.dataset.lang === lang)
  translate()
}
