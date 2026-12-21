import {createPaintDab} from './paint-dab.js'

const mealArtwork = {
  meat: new URL('./assets/generated/meals/meat.png', import.meta.url).href,
  fish: new URL('./assets/generated/meals/fish.png', import.meta.url).href,
  veg: new URL('./assets/generated/meals/veg.png', import.meta.url).href,
}
const mealKeys = Object.keys(mealArtwork)

function mealIcon(key) {
  return '<img class="meal-painting" width="68" height="68" alt="" decoding="sync" src="'+mealArtwork[key]+'">'
}

// The menu is a preview. Its buttons never write to the guest's radio group.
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
      button.innerHTML = mealIcon(dish)+'<span class="dish-name">'+translateMeal(dish)+'</span>'
      button.style.setProperty('--meal-dab', createPaintDab())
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
      label.innerHTML = '<input type="radio" name="'+name+'" value="'+key+'" required>'+mealIcon(key)+'<span class="dish-name" data-t="'+key+'">'+translateMeal(key)+'</span>'
      label.style.setProperty('--meal-dab', createPaintDab())
      group.querySelector('.meal-options').append(label)
    }
    group.querySelector('button').onclick = () => preview(group.querySelector(':checked')?.value || 'meat')
    guest.querySelector('.bus').after(group)
  }
}
