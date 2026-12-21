// The menu is a preview. Its buttons never write to the guest's radio group.
const dishes = {
  meat: '<path fill="currentColor" opacity=".8" d="M21 19Q9 18 7 6Q4 19 16 24Q8 18 1 22Q5 34 18 31L23 47Q32 55 41 47L46 31Q59 34 63 22Q53 18 48 24Q60 18 57 6Q55 18 43 19Q32 11 21 19Z"/><path d="M16 24Q10 19 3 22Q8 31 16 29M48 24Q54 19 61 22Q56 31 48 29M20 19Q8 18 7 7Q5 19 16 24M44 19Q56 18 57 7Q59 19 48 24M16 24Q19 11 32 16Q46 12 48 24L42 44Q32 54 22 44Z"/><path fill="var(--meal-paper)" stroke="none" d="M26 17Q31 20 38 17L34 28L36 42H28L30 28Z"/><path fill="var(--meal-paper)" d="M21 44Q22 38 32 39Q43 38 43 45Q43 52 32 52Q20 52 21 44Z"/><path stroke-width="3" d="M22 28l2 1m16 0 2-1M27 44l1 1m8 0 1-1"/>',
  fish: '<path fill="currentColor" opacity=".74" d="M4 31Q20 9 46 27L61 17Q56 32 61 44L46 35Q20 54 4 31Z"/><path d="M3 31Q19 9 46 27L61 17Q56 32 61 44L46 35Q19 53 3 31ZM20 21Q26 32 19 41M22 20L30 13L38 22M26 42L35 48L37 40M30 30L36 27L33 34Z"/><path stroke="var(--meal-paper)" d="M27 24q4 3 0 6m12-3q4 3 0 6m-12 1q4 3 0 6"/><circle cx="13" cy="29" r="2" fill="var(--meal-paper)"/>',
  veg: '<path fill="var(--leaf)" stroke="var(--leaf)" d="M40 23Q35 13 41 5Q46 10 43 18Q47 5 57 6Q56 15 46 19Q54 15 61 21Q54 27 40 23Z"/><path d="M7 56Q13 39 29 20C36 12 52 24 43 34Q25 51 7 56Z" fill="currentColor" opacity=".85"/><path d="M7 56Q13 39 29 20C36 12 52 24 43 34Q25 51 7 56Z"/><path stroke="var(--meal-paper)" d="M27 23l7 6m-14 3 5 4m9 6-5-5m-13 6 3 2"/>'
}
const mealKeys = Object.keys(dishes)
function mealIcon(key) {
  return '<svg viewBox="0 0 64 60" aria-hidden="true" fill="none" stroke="var(--outline)" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7">'+dishes[key]+'</svg>'
}

export function mealPicker(host, translateMeal) {
  const menu = document.createElement('dialog')
  menu.className = 'meal-menu'
  host.append(menu)
  function browse(key) {
    menu.querySelectorAll('[data-dish]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.dish === key))
    })
    menu.querySelector('p').textContent = translateMeal('pendingMenu', translateMeal(key))
  }
  function preview(key) {
    menu.innerHTML = '<h2>'+translateMeal('menuTitle')+'</h2><div class="meal-options"></div><p aria-live="polite"></p><button type="button" class="menu-close">'+translateMeal('closeMenu')+'</button>'
    menu.setAttribute('aria-label', translateMeal('menuTitle'))
    for (const dish of mealKeys) {
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.dish = dish
      button.innerHTML = mealIcon(dish)+'<span>'+translateMeal(dish)+'</span>'
      button.onclick = () => browse(dish)
      menu.querySelector('.meal-options').append(button)
    }
    menu.querySelector('.menu-close').onclick = () => menu.close()
    menu.onclick = event => {
      const box = menu.getBoundingClientRect()
      if (event.target === menu && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) menu.close()
    }
    browse(key)
    menu.showModal()
    menu.querySelector('[aria-pressed=true]').focus({preventScroll:true})
  }
  let serial = 0
  return guest => {
    const group = document.createElement('div')
    group.className = 'meal-picker'
    group.setAttribute('role','radiogroup')
    group.setAttribute('data-label','meal')
    group.setAttribute('aria-label',translateMeal('meal'))
    group.innerHTML = '<div class="meal-caption"><span data-t="meal">'+translateMeal('meal')+'</span><button type="button" data-t="menuLink">'+translateMeal('menuLink')+'</button></div><div class="meal-options"></div>'
    const name = 'meal-'+(++serial)
    for (const key of mealKeys) {
      const label = document.createElement('label')
      label.dataset.dish = key
      label.innerHTML = '<input type="radio" name="'+name+'" value="'+key+'" required>'+mealIcon(key)+'<span data-t="'+key+'">'+translateMeal(key)+'</span>'
      group.querySelector('.meal-options').append(label)
    }
    group.querySelector('button').onclick = () => preview(group.querySelector(':checked')?.value || 'meat')
    guest.querySelector('.bus').after(group)
  }
}
