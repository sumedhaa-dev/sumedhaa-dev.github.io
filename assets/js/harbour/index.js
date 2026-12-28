import settings from '@params'
import { clamp, smooth } from './math.js'
import { lunarPhase } from './astronomy.js'
import { daylight, blendLighting, transitionTo } from '../lighting.js'
import { createMoon } from './moon.js'
import { createFerry } from './ferry.js'
import { createSky } from './sky.js'
import { createLights } from './lights.js'
import { createWater } from './water.js'
import { createDolphins } from './dolphins.js'

function startHarbour() {
  if (location.hash === '#newsletter') {
    location.replace('newsletter/')
    return
  }
  if (location.hash === '#life') {
    location.replace('story/#a-life-outside-the-screen')
    return
  }
  const root = document.querySelector('.harbour')
  const button = root.querySelector('.harbour-cycle')
  const canvas = root.querySelector('canvas')
  const context = canvas.getContext('2d')
  const ferry = root.querySelector('.harbour-ferry')
  const sunset = root.querySelector('.harbour-sunset')
  const night = root.querySelector('.harbour-night')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const morning = root.querySelector('.harbour-sunrise')
  const drawMoon = createMoon(canvas.dataset.moon, paint)
  const drawFerry = createFerry(ferry, root, settings.ferrySeconds)
  const drawNightSky = createSky(night)
  const drawLights = createLights(night)
  const drawWater = createWater(morning, sunset, night)
  const dolphins = createDolphins(settings.dolphins)
  let width, height
  let phase, transition, hour, displayedHour
  let lighting, targetLighting
  let frame, last = -100

  button.addEventListener('scenechange', () => {
    transition = null
    updateLighting(displayedHour)
  })

  function updateLighting(from) {
    const now = new Date()
    phase = lunarPhase(now)
    const clock = button.updateScene(now, phase.lit)
    hour = clock.manual ? settings.presets[clock.manual] : clock.hour
    targetLighting = daylight(hour, settings)
    if (from !== undefined && !reduced.matches) {
      transition = { ...transitionTo(from, hour, settings), lighting, start: performance.now() }
    }

    paint(performance.now())
  }

  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    const ratio = Math.min(devicePixelRatio, 2)
    canvas.width = width * ratio
    canvas.height = height * ratio
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    updateLighting()
  }

  function paint(time) {
    const t = reduced.matches ? 0 : time / 1000
    const ctx = context
    ctx.clearRect(0, 0, width, height)
    displayedHour = hour
    let next = targetLighting
    if (transition) {
      const progress = smooth((time - transition.start) / transition.duration)
      displayedHour = transition.from + (transition.to - transition.from) * progress
      next = blendLighting(transition.lighting, targetLighting, progress)
      if (progress === 1) transition = null
    }

    const { sky, warmth } = next
    if (sky !== lighting?.sky || warmth !== lighting?.warmth) {
      root.style.setProperty('--night-mix', sky * 100 + '%')
      root.style.setProperty('--sunset-mix', warmth * 100 + '%')
      sunset.style.opacity = warmth
      root.classList.toggle('harbour-dark-ink', sky < 0.5)
    }
    lighting = next
    const view = { sky, width, height, phase, warmth, displayedHour }
    drawNightSky(ctx, view)
    drawLights(ctx, view)
    const day = clamp((displayedHour - 5.8)/12.4)
    const altitude = Math.sin(Math.PI * day)
    // The silver water in the night painting is centred just left of the jetty.
    const moonX = width * .697
    const sunX = width * (.57 + .135 * altitude)
    const sunHeight = .682 - .45 * altitude
    const y = height * (sunHeight + (.72-sunHeight)*sky)
    const radius = Math.max(10, Math.min(width, height) * .021)
    // Rise into position at dusk. On leaving night the moon lifts and fades.
    const moonY = .17 + (displayedHour < 12 ? -.055 : .16)*(1-sky)
    drawMoon(ctx, moonX, height*moonY, radius*1.32, sky, phase)
    // Fade the disc as its lower edge reaches the buildings.
    const sunlight = (1-sky) * smooth((.694 - y/height)/.037)
    if (sunlight > 0) {
      ctx.globalAlpha = sunlight
      const glow = ctx.createRadialGradient(sunX,y,radius,sunX,y,radius*7)
      glow.addColorStop(0, '#ffdf8299')
      glow.addColorStop(1, '#ffdf8200')
      ctx.fillStyle = glow
      ctx.fillRect(sunX-radius*7,y-radius*7,radius*14,radius*14)
      const high = smooth(altitude/.8)
      ctx.fillStyle = 'rgb(255,' + (235-15*warmth+high*14) + ',' + (145-60*warmth+high*75) + ')'
      ctx.beginPath()
      ctx.arc(sunX,y,radius,0,2*Math.PI)
      ctx.fill()
    }
    drawWater(ctx, t, view, sunX, moonX, sunlight)
    ctx.globalAlpha = .76 * (1-sky)
    ctx.strokeStyle = sky > .5 ? '#ede7cf' : '#344254'
    for (let i=0; i<2; i++) {
      const bx = width*(.76+.055*Math.sin(t*.07)+i*.026)
      const by = height*(.38+.012*Math.cos(t*.25)+i*.014)
      const wing = width*.006
      const lift = wing*(.36+.27*Math.sin(t*3+i))
      ctx.beginPath()
      ctx.moveTo(bx-wing,by-lift)
      ctx.quadraticCurveTo(bx-wing*.4,by-lift,bx,by)
      ctx.quadraticCurveTo(bx+wing*.4,by-lift,bx+wing,by-lift)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    const age = reduced.matches ? null : dolphins.dolphinPair(t, root.dataset.scene, transition)
    if (age !== null) {
      const size = Math.min(width*.021, height*.029, 21)
      // Anchor in the visible foreground, below the ferry and its wake.
      // The artwork extends past the left edge on portrait screens.
      const x = root.clientWidth*.13 - canvas.parentElement.offsetLeft
      const y = height*.955
      dolphins.leap(ctx, x, y, size, age, 1.04, sky)
      dolphins.leap(ctx, x-size*1.18, y+size*.17, size*.9, age-.14, 1, sky)
    }
    drawFerry(ctx, t, view)
  }
  function animate(time) {
    if (transition || dolphins.active(time/1000) || time - last > 48) { paint(time); last = time }
    frame = requestAnimationFrame(animate)
  }
  function sync() {
    if (reduced.matches) transition = null
    cancelAnimationFrame(frame)
    resize()
    if (!document.hidden && !reduced.matches) frame = requestAnimationFrame(animate)
  }
  reduced.addEventListener('change', sync)
  document.addEventListener('visibilitychange', sync)
  new ResizeObserver(resize).observe(canvas)
  setInterval(() => { if (!document.hidden) updateLighting() }, settings.refreshMs)
  for (const asset of [morning, sunset, night, ferry]) {
    asset.onload = () => paint(performance.now())
  }
  sync()
  root.classList.add('harbour-ready')
}

startHarbour()
