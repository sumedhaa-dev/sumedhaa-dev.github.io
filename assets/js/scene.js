import params from '@params'
import { getScene } from './lighting.js'

const { settings, labels } = params
const scenes = ['sunrise', 'sunset', 'night']
const storageKey = 'harbour-scene'
const button = document.querySelector('.harbour-cycle')
const harbour = button.closest('.harbour')
const root = harbour || document.body
let manual = savedScene()

function savedScene() {
  try {
    const scene = sessionStorage.getItem(storageKey)
    return scenes.includes(scene) ? scene : null
  } catch {
    return null
  }
}

function nextScene(scene) {
  return scenes[(scenes.indexOf(scene) + 1) % scenes.length]
}

function update(now = new Date(), moon) {
  const hour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600
  const scene = manual || getScene(hour, settings)
  root.dataset.scene = scene
  if (!harbour) root.classList.toggle('dark', scene === 'night')

  let label = labels.scene.replace('{scene}', scene).replace('{next}', nextScene(scene))
  if (scene === 'night' && moon != null) {
    label += labels.moon.replace('{percent}', Math.round(moon * 100))
  }
  if (manual) label += labels.automatic
  button.title = label
  button.setAttribute('aria-label', label)
  button.hidden = false
  return { manual, hour }
}

function refresh() {
  if (harbour) button.dispatchEvent(new Event('scenechange'))
  else update()
}

function select(scene) {
  manual = scene
  try {
    if (scene) sessionStorage.setItem(storageKey, scene)
    else sessionStorage.removeItem(storageKey)
  } catch {
    // Keep the selection for this page when storage is blocked.
  }
  refresh()
}

button.updateScene = update
update()
button.addEventListener('click', () => select(nextScene(root.dataset.scene)))
button.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !button.closest('dialog')) select(null)
})
window.addEventListener('pageshow', event => {
  if (!event.persisted) return
  manual = savedScene()
  refresh()
})

if (!harbour) {
  setInterval(() => {
    if (!document.hidden && !manual) update()
  }, settings.refreshMs)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) update()
  })
}
