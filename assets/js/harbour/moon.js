import { clamp } from './math.js'

export function createMoon(source, repaint) {
  // Cache a shaded lunar disc once per calendar date. Keep the surface
  // orientation fixed as the direction of sunlight changes.
  const texture = new Image()
  const disc = document.createElement('canvas')
  const size = 192
  disc.width = disc.height = size
  let renderedPhase, lunarPixels
  function loadMoon() {
    // Read once on a separate surface so a blocked texture cannot spoil the disc.
    const sample = document.createElement('canvas')
    sample.width = sample.height = size
    const ctx = sample.getContext('2d')
    try {
      ctx.drawImage(texture, 7, 7, 234, 234, 0, 0, size, size)
      lunarPixels = ctx.getImageData(0,0,size,size).data
    } catch {
      lunarPixels = null
    }
    renderedPhase = null
    repaint(performance.now())
  }

  function shadeMoon(phase) {
    if (renderedPhase === phase.lit) return
    const surface = disc.getContext('2d')
    const mask = surface.createImageData(size, size)
    const sunZ = 2 * phase.lit - 1
    const sunSide = Math.sqrt(1 - sunZ*sunZ)
    const sunX = (phase.waxing ? 1 : -1) * sunSide * Math.cos(.45)
    const sunY = sunSide * Math.sin(.45)
    for (let row=0; row<size; row++) {
      const y = 2*(row+.5)/size - 1
      for (let col=0; col<size; col++) {
        const x = 2*(col+.5)/size - 1
        const z2 = 1 - x*x - y*y
        if (z2 <= 0) continue
        const z = Math.sqrt(z2)
        const light = Math.max(0, x*sunX + y*sunY + z*sunZ)
        const i = 4*(row*size+col)
        const albedo = lunarPixels ? lunarPixels[i]*.3 + lunarPixels[i+1]*.6 + lunarPixels[i+2]*.1 : 170
        // Keep the illuminated side bright even when a browser returns black pixels.
        const tone = Math.min(255, 125 + .63*albedo)
        const illumination = Math.pow(clamp(2*light/(light+z)), .38)
        mask.data[i] = tone
        mask.data[i+1] = tone*.98
        mask.data[i+2] = tone*.91
        mask.data[i+3] = 255*illumination
      }
    }
    surface.putImageData(mask, 0, 0)
    renderedPhase = phase.lit
  }

  function drawMoon(ctx, x, y, r, opacity, phase) {
    if (opacity <= 0 || phase.lit === 0) return
    shadeMoon(phase)
    ctx.save()
    ctx.globalAlpha = opacity
    const glow = ctx.createRadialGradient(x,y,r*.5,x,y,r*3.5)
    glow.addColorStop(0, 'rgba(240,242,255,' + (.035+.18*phase.lit) + ')')
    glow.addColorStop(1, 'rgba(240,242,255,0)')
    ctx.fillStyle = glow
    ctx.fillRect(x-4*r,y-4*r,8*r,8*r)
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI*2)
    ctx.fillStyle = 'rgba(16,38,69,.52)'
    ctx.fill()
    ctx.drawImage(disc, x-r, y-r, 2*r, 2*r)
    ctx.restore()
  }

  texture.onload = loadMoon
  texture.src = source

  return drawMoon
}
