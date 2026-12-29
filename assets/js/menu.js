const menu = document.querySelector('#mobile-menu')
const nav = document.querySelector('.portfolio-nav')
const links = nav.querySelector('.nav-links')
const theme = nav.querySelector('.harbour-cycle')
const toggle = nav.querySelector('.menu-toggle')
const mobile = matchMedia('(max-width:680px)')

if (menu.showModal) {
  toggle.hidden = false

  toggle.addEventListener('click', () => {
    if (menu.open) return closeMenu()
    nav.append(links)
    menu.prepend(nav)
    toggle.setAttribute('aria-expanded', 'true')
    menu.showModal()
    toggle.focus()
  })

  function closeMenu() {
    if (!menu.open) return
    menu.close()
    theme.before(links)
    menu.before(nav)
    toggle.setAttribute('aria-expanded', 'false')
    if (mobile.matches) toggle.focus({ preventScroll: true })
  }

  menu.addEventListener('cancel', closeMenu)
  mobile.addEventListener('change', closeMenu)
  window.addEventListener('pagehide', closeMenu)

  // Keep gestures inside the menu from advancing the harbour chapters.
  for (const type of ['wheel', 'touchstart', 'keydown']) {
    menu.addEventListener(type, event => event.stopPropagation())
  }
}
