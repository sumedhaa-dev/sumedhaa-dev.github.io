import { loaded, clamp, smooth } from './math.js'

export function createFerry(ferry, root, crossingSeconds) {
  // Tint the original artwork once per light change, preserving transparent
  // areas and the six lower-deck windows in the 540 × 180 source.
  const hull = document.createElement('canvas')
  hull.width = 540
  hull.height = 180
  const windows = [232, 268, 302, 334, 367, 401]
  function ferryLight(h) {
    return {
      cool: 1 - smooth((h-6)/4),
      gold: smooth((h-14)/2.8),
      dusk: smooth((h-16.7)/1.4)
    }
  }
  let lastTint
  function tintHull(cool, gold, dusk) {
    const key = [cool,gold,dusk].map(v => Math.round(v*100)).join('/')
    if (key === lastTint) return
    lastTint = key
    const c = hull.getContext('2d')
    c.clearRect(0,0,540,180)
    c.drawImage(ferry,0,0)
    c.save()
    c.globalCompositeOperation = 'multiply'
    const wash = c.createLinearGradient(190,145,275,25)
    wash.addColorStop(0, 'rgb(' + (255-72*cool-88*gold-49*dusk) + ',' +
      (255-34*cool-114*gold-55*dusk) + ',' + (255-104*gold-35*dusk) + ')')
    wash.addColorStop(1, 'rgb(' + (255-24*cool-49*dusk) + ',' +
      (255-51*gold-68*dusk) + ',' + (255-108*gold-30*dusk) + ')')
    c.fillStyle = wash
    c.fillRect(0,0,540,180)
    c.globalCompositeOperation = 'screen'
    c.fillStyle = 'rgba(255,160,50,' + .86*dusk + ')'
    for (const x of windows) {
      c.fillRect(x-12,104,24,8)
    }
    c.globalCompositeOperation = 'destination-in'
    c.drawImage(ferry,0,0)
    c.restore()
  }

  function drawFerry(ctx, t, { sky, width, height, displayedHour }) {
    // The night artwork has its own moored boat and cabin reflections.
    const underway = clamp(1-2*sky)
    if (!underway || !loaded(ferry)) return
    const {cool, gold, dusk} = ferryLight(displayedHour)
    tintHull(cool, gold, dusk)
    const narrow = width > root.clientWidth
    const progress = (t/crossingSeconds + .38) % 1
    const start = narrow ? .12 : -.18
    const position = start + progress*(.78-start)
    const scale = width*(narrow ? .23 : .18)/540
    ctx.save()
    ctx.translate(position*width, height*.88 - 180*scale + Math.sin(t*1.4)*1.1)
    ctx.scale(scale,scale)
    const opacity = underway * clamp((.76-position)*11)
    ctx.globalAlpha = opacity
    // Stop at the waterline. Render broken highlights instead of a solid wake.
    ctx.drawImage(hull,0,0,540,140,0,0,540,140)
    ctx.fillStyle = 'rgb(255,' + (242-56*gold) + ',' + (218-137*gold) + ')'
    for (const x of windows) {
      for (let i=0;i<12;i++) {
        const ripple = Math.sin(i*4.7+x*.31+t*1.7)
        const glint = .5 + .5*Math.cos(x*1.8+i*8.6+t*2)
        ctx.globalAlpha = opacity*(.24+.28*gold+.37*dusk)*(1-i/12)*glint
        ctx.fillRect(x-6+ripple*(3+i*.6),142+i*(2.6+dusk),8+10*glint,1.6)
      }
    }
    ctx.restore()
  }

  return drawFerry
}
