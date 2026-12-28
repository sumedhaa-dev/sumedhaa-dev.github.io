import { loaded, smooth } from './math.js'

export function createLights(night) {
  // Separate the warm lamps from the blue harbour once. Shoreline lights
  // and the ripples below them share a circuit, even on narrow screens.
  // The painted rigging catches sunset gold even in the night artwork.
  // Keep it out of the lamp groups and let it fall into cool shadow at dusk.
  const rigging = document.createElement('canvas')
  function riggingWeight(x,y) {
    if (x < .625 || x > .925 || y < .47 || y > .74) return 0
    const bottom = .727 - .49*Math.max(0,.75-x) + .014*smooth((x-.819)/.017)
    const right = .925 - .047*smooth((y-.57)/.1)
    const pole = smooth((.022-Math.abs(x-(.792+.41*(y-.5))))/.009)
    const edge = Math.max(smooth((right-x)/.015),pole)
    return smooth((bottom-y)/.012)*edge
  }

  function prepareRigging(w,h) {
    rigging.width = Math.ceil(w*.30)
    rigging.height = Math.ceil(h*.27)
    const c = rigging.getContext('2d')
    const left = Math.floor(w*.625), top = Math.floor(h*.47)
    c.drawImage(night,-left,-top)
    const pixels = c.getImageData(0,0,rigging.width,rigging.height)
    const data = pixels.data
    for (let i=0; i<data.length; i+=4) {
      const x = (left+i/4%rigging.width)/w
      const y = (top+Math.floor(i/4/rigging.width))/h
      const weight = riggingWeight(x,y)*smooth((data[i]-22)/62)
      data[i] = 13
      data[i+1] = 29
      data[i+2] = 49
      data[i+3] = 255*.81*weight
    }
    c.putImageData(pixels,0,0)
  }

  const circuits = []
  const nightGlow = document.createElement('canvas')
  function prepareLights() {
    if (circuits.length || !loaded(night)) return
    const w = night.naturalWidth
    const h = night.naturalHeight
    prepareRigging(w,h)
    const top = Math.floor(h * .63)
    const strip = document.createElement('canvas')
    strip.width = w
    strip.height = h-top
    const c = strip.getContext('2d')
    c.drawImage(night, 0, -top)
    const pixels = c.getImageData(0, 0, w, strip.height)
    const groups = [3,0,5,2,6,1,4,0,3,5,1,6,2,4,0,5,3,6,1,4,2]
    const masks = Array.from({length:7}, () => c.createImageData(w, strip.height))
    for (let i=0; i<pixels.data.length; i+=4) {
      const x = (i/4 % w)/w
      const y = (top + Math.floor(i/4/w))/h
      const red = pixels.data[i], blue = pixels.data[i+2]
      const strength = smooth((red-blue-3)/62) * smooth((red-38)/85) * (1-riggingWeight(x,y))
      if (!strength) continue
      // Keep the entire docked ferry on one circuit, including its cabin lights.
      const boat = x > .758 && x < .81 && y > .745
      const group = boat ? 5 : groups[Math.floor(x*groups.length)]
      const mask = masks[group].data
      mask[i] = 10
      mask[i+1] = 23
      mask[i+2] = 42
      mask[i+3] = 255*strength
    }
    nightGlow.width = Math.ceil(w/4)
    nightGlow.height = Math.ceil(strip.height/4)
    const combined = nightGlow.getContext('2d')
    for (const mask of masks) {
      const layer = strip.cloneNode()
      layer.getContext('2d').putImageData(mask,0,0)
      // Cache a soft amber spill at quarter resolution for the brightest lamps.
      const glow = document.createElement('canvas')
      glow.width = nightGlow.width
      glow.height = nightGlow.height
      const g = glow.getContext('2d')
      g.imageSmoothingQuality = 'high'
      g.drawImage(layer,0,0,glow.width,glow.height)
      g.globalCompositeOperation = 'source-in'
      const spill = g.createLinearGradient(0,0,0,glow.height)
      spill.addColorStop(0, '#ffb566')
      spill.addColorStop(.31, '#ffb566')
      spill.addColorStop(.48, 'rgba(255,181,102,.25)')
      spill.addColorStop(1, 'rgba(255,181,102,0)')
      g.fillStyle = spill
      g.fillRect(0,0,glow.width,glow.height)
      combined.drawImage(glow,0,0)
      circuits.push({layer, glow})
    }
  }

  // Overlap the fades so the waterfront gradually warms as the moon rises.
  const lampFades = [[.05,.38],[.16,.53],[.29,.61],[.35,.74],[.49,.82],[.58,.93],[.71,1]]
  function drawLights(ctx, { sky, width, height }) {
    if (sky <= 0) return
    prepareLights()
    if (!circuits.length) return
    const h = height*circuits[0].layer.height/night.naturalHeight
    ctx.save()
    ctx.globalAlpha = smooth(sky)
    ctx.drawImage(rigging, Math.floor(night.naturalWidth*.625)*width/night.naturalWidth,
      Math.floor(night.naturalHeight*.47)*height/night.naturalHeight,
      rigging.width*width/night.naturalWidth,rigging.height*height/night.naturalHeight)
    if (sky === 1) {
      ctx.globalAlpha = .22
      ctx.drawImage(nightGlow,0,height-h,width,h)
      ctx.restore()
      return
    }
    for (const [i,{layer,glow}] of circuits.entries()) {
      const [start,end] = lampFades[i]
      const on = smooth((sky-start)/(end-start))
      if (on < 1) {
        ctx.globalAlpha = sky*(1-on)
        ctx.drawImage(layer,0,height-h,width,h)
      }
      if (on > 0) {
        ctx.globalAlpha = .22*sky*on
        ctx.drawImage(glow,0,height-h,width,h)
      }
    }
    ctx.restore()
  }

  return drawLights
}
