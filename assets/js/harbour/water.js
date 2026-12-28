import { loaded, clamp, smooth } from './math.js'

export function createWater(morning, sunset, night) {

  // Use the painting's existing highlights as a map of the water surface.
  // Keep the shoreline and docked boat outside the moving water.
  const water = document.createElement('canvas')
  const waterCtx = water.getContext('2d', {willReadFrequently:true})
  const cols = water.width = 512
  const rows = water.height = 112
  const pixels = waterCtx.createImageData(cols, rows)
  const highlights = new WeakMap()

  // Sample the original night colours so each reflection keeps its own hue.
  let nightWater
  const rippleFrame = waterCtx.createImageData(cols, rows)

  function highlightMap(image) {
    if (highlights.has(image)) return highlights.get(image)
    if (!loaded(image)) return null
    const w = image.naturalWidth, h = image.naturalHeight
    waterCtx.drawImage(image, 0, h*.747, w, h*.253, 0, 0, cols, rows)
    const rgba = waterCtx.getImageData(0,0,cols,rows).data
    if (image === night) nightWater = rgba
    const luma = new Float32Array(cols*rows)
    const map = new Float32Array(luma.length)
    for (let i=0; i<luma.length; i++) {
      luma[i] = .3*rgba[i*4] + .6*rgba[i*4+1] + .1*rgba[i*4+2]
    }
    for (let i=cols; i<map.length-cols; i++) {
      const contrast = luma[i] - (luma[i-cols]+luma[i+cols])*.5
      map[i] = clamp(.22 + contrast/52)
    }
    highlights.set(image,map)
    return map
  }

  // Swells cross at different speeds. Their apparent spacing increases
  // towards the viewer, with reflections strongest on existing crests.
  function drawWater(ctx, t, { sky, width, height, phase, warmth }, sunX, moonX, sunlight) {
    const a = highlightMap(morning)
    const b = highlightMap(sunset)
    const c = highlightMap(night)
    if (!a || !b || !c) return
    const data = pixels.data
    const sun = sunX/width, moon = moonX/width
    for (let row=0; row<rows; row++) {
      const depth = row/rows
      const distance = Math.log1p(depth*3)
      const spread = .014 + depth*.026
      const fade = smooth(depth*22) * (1-.75*depth)
      const nearPier = smooth((depth-.245)*15)
      const motion = smooth((sky-.35)/.65)*smooth((depth-.055)*8)
      const swell = distance*23 - t*1.12
      const cross = distance*37 - t*1.51
      for (let col=0; col<cols; col++) {
        const i = row*cols+col
        const u = col/cols
        const shore = u > .706 ? nearPier : 1
        const day = a[i] + (b[i]-a[i])*warmth
        const crest = day + (c[i]-day)*sky
        const slope = .55*Math.sin(swell+u*14) + .3*Math.sin(cross-u*31)
          + .15*Math.sin(swell*1.82+u*56)
        // Refract the painted wavelets, fading in below the hull and pilings.
        if (sky > .35) {
          const edge = 1-smooth((u-.69)*50)*(1-nearPier)
          const drift = Math.sin(cross*1.43+u*43+t*.64)
          const sx = Math.max(0,Math.min(cols-1.01,col+(slope+.38*drift)*(.55+depth*1.8)))
          const sy = Math.max(0,Math.min(rows-1.01,row+slope*(.65+depth*1.25)))
          const left = Math.floor(sx), top = Math.floor(sy)
          const fx = sx-left, fy = sy-top
          const base = 4*(top*cols+left)
          for (let channel=0; channel<3; channel++) {
            const j = base+channel, k = j+4*cols
            const upper = nightWater[j]*(1-fx)+nightWater[j+4]*fx
            const lower = nightWater[k]*(1-fx)+nightWater[k+4]*fx
            rippleFrame.data[i*4+channel] = upper+(lower-upper)*fy
          }
          rippleFrame.data[i*4+3] = 165*motion*edge
        }
        const glint = crest * (.76 + .24*slope)
        const dx = (u-sun)/spread, mx = (u-moon)/spread
        const gold = sunlight*(.36+.64*warmth)/(1+dx*dx)
        const silver = sky*phase.lit/(1+mx*mx)
        const shimmer = slope*crest*(.04+.095*depth)
        const light = fade*(.13+glint)*(gold+.34*silver)
        const shade = light+shimmer
        const p = i*4
        data[p] = shade < 0 ? 9 : 255-58*sky
        data[p+1] = shade < 0 ? 27 : 231-35*warmth*(1-sky)
        data[p+2] = shade < 0 ? 42 : 163-75*warmth+sky*155
        data[p+3] = 255*shore*Math.abs(shade)
      }
    }
    if (sky > .35) {
      waterCtx.putImageData(rippleFrame,0,0)
      ctx.drawImage(water,0,height*.747,width,height*.253)
    }
    waterCtx.putImageData(pixels,0,0)
    ctx.drawImage(water,0,height*.747,width,height*.253)
  }

  return drawWater
}
