(() => {
  const legacy = ['#story', '#chapters', '#life', '#newsletter']
  if (legacy.includes(location.hash)) {
    location.replace('story/' + (location.hash === '#life' ? '#a-life-outside-the-screen' : location.hash))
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
  const scenes = ['sunrise', 'sunset', 'night']
  const presets = { sunrise: 6.6, sunset: 17.8, night: 22 }
  const clamp = n => Math.max(0, Math.min(1, n))
  let phase, transition, manual, width, height, hour, displayedHour, warmth, frame, last = -100
  try { manual = sessionStorage.getItem('harbour-scene') } catch {}

  // Approximate lunar elongation at local noon so each calendar day has
  // a stable phase, independent of the selected harbour lighting.
  function lunarPhase(date) {
    const noon = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12)
    const days = (noon.getTime() - Date.UTC(2000, 0, 1, 12)) / 86400000
    const rad = Math.PI / 180
    const D = (297.8502 + 12.19074912 * days) * rad
    const M = (357.5291 + .98560028 * days) * rad
    const P = (134.9634 + 13.06499295 * days) * rad
    const angle = D + rad * (6.289*Math.sin(P) - 2.1*Math.sin(M)
      + 1.274*Math.sin(2*D-P) + .658*Math.sin(2*D)
      + .214*Math.sin(2*P) + .11*Math.sin(D))
    // Below 1% the crescent is narrower than a pixel at homepage scale.
    const lit = (1-Math.cos(angle))/2
    return { lit: lit < .01 ? 0 : lit, waxing: Math.sin(angle) >= 0 }
  }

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
    paint(performance.now())
  }

  function shadeMoon() {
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

  function drawMoon(ctx, x, y, r, opacity) {
    if (opacity <= 0 || phase.lit === 0) return
    shadeMoon()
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

  // A manual selection stays fixed until the visitor resets it or closes the tab.
  function select(scene) {
    manual = scene
    try {
      if (scene) sessionStorage.setItem('harbour-scene', scene)
      else sessionStorage.removeItem('harbour-scene')
    } catch {}
    // Resume from the last rendered position if the button is pressed again.
    const from = displayedHour
    transition = null
    light(from)
  }

  function light(from) {
    const now = new Date()
    phase = lunarPhase(now)
    hour = scenes.includes(manual) ? presets[manual] :
      now.getHours() + now.getMinutes()/60 + now.getSeconds()/3600
    const scene = twilight(hour) >= .5 ? 'night' : hour >= 15.75 ? 'sunset' : 'sunrise'
    root.dataset.scene = scene
    if (from !== undefined && !reduced.matches) {
      // Skip the invisible hours of full darkness at either end of the trip.
      const startHour = twilight(from) === 1 ? (hour < 12 ? 5.1 : 18.9) : from
      const endHour = twilight(hour) === 1 ? (startHour < 12 ? 5.1 : 18.9) : hour
      transition = { start: performance.now(), from: startHour, to: endHour,
        duration: Math.abs(endHour-startHour) > 5 ? 2200 : 1800 }
    }

    const next = scenes[(scenes.indexOf(scene) + 1) % scenes.length]
    button.title = 'Kochi · ' + scene + ' — switch to ' + next
    if (scene === 'night') button.title += ' · Moon ' + Math.round(phase.lit*100) + '% illuminated'
    if (manual) button.title += ' (Escape for automatic lighting)'
    button.setAttribute('aria-label', button.title)
    button.hidden = false
    paint(performance.now())
  }
  button.addEventListener('click', () => {
    select(scenes[(scenes.indexOf(root.dataset.scene) + 1) % scenes.length])
  })
  button.addEventListener('keydown', event => {
    if (event.key === 'Escape') select(null)
  })

  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    const ratio = Math.min(devicePixelRatio, 2)
    canvas.width = width * ratio
    canvas.height = height * ratio
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    light()
  }

  // Tint the original artwork once per light change, preserving transparent
  // areas and the six lower-deck windows in the 540 × 180 source.
  const hull = document.createElement('canvas')
  hull.width = 540
  hull.height = 180
  const windows = [232, 268, 302, 334, 367, 401]
  const smooth = n => clamp(n)**2 * (3 - 2*clamp(n))
  const twilight = h => clamp(Math.max(6.1 - h, h - 17.9))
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

  function drawFerry(ctx, t, sky) {
    // The night artwork has its own moored boat and cabin reflections.
    const underway = clamp(1-2*sky)
    if (!underway || !ferry.naturalWidth) return
    const {cool, gold, dusk} = ferryLight(displayedHour)
    tintHull(cool, gold, dusk)
    const narrow = width > root.clientWidth
    const progress = (t/160 + .38) % 1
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

  // Cover isolated bright points in the painted sky with nearby sky colour.
  // Sample opposite sides so a continuous cloud edge stays intact.
  // Repair the night layer before fading it, so patches never darken the dawn.
  let nightLayer
  function drawNightSky(ctx, sky) {
    if (!sky || !night.naturalWidth) return
    if (!nightLayer) {
      const w = night.naturalWidth, h = Math.floor(night.naturalHeight*.41)
      nightLayer = document.createElement('canvas')
      nightLayer.width = w
      nightLayer.height = night.naturalHeight
      const c = nightLayer.getContext('2d')
      c.drawImage(night,0,0)
      const src = c.getImageData(0,0,w,h).data
      const cover = c.getImageData(0,0,w,h)
      for (let y=4; y<h-4; y++) {
        for (let x=4; x<w-4; x++) {
          const i = 4*(y*w+x)
          const side = Math.max(src[i-16],src[i+16],src[i-16*w],src[i+16*w])
          if (src[i]-side < 14) continue
          for (let k=0; k<3; k++) {
            cover.data[i+k] = (src[i+k-16]+src[i+k+16]+src[i+k-16*w]+src[i+k+16*w])/4
          }
          // Pad the patch to avoid bright fringes when the artwork scales down.
          for (const offset of [-w-1,-w,-w+1,-1,0,1,w-1,w,w+1]) {
            const j = i+4*offset
            cover.data[j] = cover.data[i]
            cover.data[j+1] = cover.data[i+1]
            cover.data[j+2] = cover.data[i+2]
            cover.data[j+3] = 255
          }
        }
      }
      c.putImageData(cover,0,0)
    }
    ctx.save()
    ctx.globalAlpha = sky
    ctx.drawImage(nightLayer,0,0,width,height)
    const unit = Math.min(width*.095,height*.14)
    function constellation(x,y,stars) {
      for (const [dx,dy,brightness] of stars) {
        ctx.globalAlpha = smooth((sky-.24)/.76)*brightness
        ctx.fillStyle = '#fff2da'
        ctx.shadowBlur = 3
        ctx.shadowColor = '#b5d7ff'
        ctx.beginPath()
        ctx.arc(width*x+unit*dx,height*y+unit*dy,.48+brightness*.68,0,2*Math.PI)
        ctx.fill()
      }
    }
    // A few dim stars leave open sky around the moon and the two patterns.
    for (const [x,y,b] of [[.07,.15,.36],[.14,.25,.46],[.21,.11,.39],
      [.3,.19,.52],[.33,.08,.32],[.39,.27,.35],[.56,.09,.44],
      [.59,.22,.34],[.76,.06,.4],[.91,.12,.32],[.96,.23,.43]]) {
      constellation(x,y,[[0,0,b]])
    }
    // Orion's belt and shoulders, and the five-star W of Cassiopeia.
    constellation(.48,.17,[[-.32,-.45,.92],[.23,-.34,.7],[-.11,.07,.68],
      [0,.01,.76],[.11,-.05,.64],[-.18,.52,.65],[.36,.42,1]])
    constellation(.84,.195,[[-.49,-.14,.68],[-.23,.15,.84],[0,-.07,.76],
      [.18,.2,.7],[.46,-.12,.88]])
    ctx.restore()
  }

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
    if (circuits.length || !night.naturalWidth) return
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
  function drawLights(ctx, sky) {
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

  // Use the painting's existing highlights as a map of the water surface.
  // Keep the shoreline and docked boat outside the moving water.
  const water = document.createElement('canvas')
  const waterCtx = water.getContext('2d', {willReadFrequently:true})
  const cols = water.width = 512
  const rows = water.height = 112
  const pixels = waterCtx.createImageData(cols, rows)
  const highlights = new WeakMap()
  const morning = root.querySelector('.harbour-sunrise')

  // Sample the original night colours so each reflection keeps its own hue.
  let nightWater
  const rippleFrame = waterCtx.createImageData(cols, rows)

  function highlightMap(image) {
    if (highlights.has(image)) return highlights.get(image)
    if (!image.naturalWidth) return null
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
  function drawWater(ctx, t, sky, sunX, moonX, sunlight) {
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

  // Start the independent jump timer once the sunset transition settles.
  let nextLeap = 0, leapStart = null, lastLeap = -Infinity
  function dolphinPair(t, scene) {
    if (transition || scene !== 'sunset') {
      nextLeap = 0
      leapStart = null
      return null
    }
    if (!nextLeap) nextLeap = t + 2 + Math.random()
    if (t >= nextLeap) {
      leapStart = lastLeap = t
      nextLeap = t + 45 + Math.random()*45
    }
    if (leapStart === null || t-leapStart > 3.2) return null
    return t-leapStart
  }

  function splash(ctx, x, y, size, age, landing = false) {
    if (age < 0 || age > 1.4) return
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(size,size)
    ctx.strokeStyle = ctx.fillStyle = '#ffbc95'
    ctx.lineWidth = .033
    const strength = landing ? .62 : .38
    for (const delay of [0, .18]) {
      const t = age-delay
      if (t < 0 || t > 1.2) continue
      ctx.globalAlpha = strength*.7*(1-t/1.2)
      ctx.beginPath()
      const radius = .08+.56*t
      ctx.ellipse(0,0,radius,.014+.06*t,0,.14,2.8)
      ctx.moveTo(-radius,0)
      ctx.ellipse(0,0,radius,.014+.06*t,0,Math.PI,5.94)
      ctx.stroke()
    }
    // A low crest covers the waterline until the tail slips through.
    const foam = Math.sin(Math.PI*Math.min(1,age/.58))
    ctx.fillStyle = '#ffd1b3'
    for (let i=0; i<7; i++) {
      ctx.globalAlpha = strength*foam*(.52+.3*Math.cos(i*4))
      ctx.beginPath()
      ctx.ellipse((i-3)*.067, .028*Math.sin(i*4+age*9), .104, .012+.016*foam, 0,0,Math.PI*2)
      ctx.fill()
    }
    ctx.shadowColor = 'rgba(235,131,47,.42)'
    ctx.shadowBlur = .09*ctx.getTransform().a
    // Stagger the spray as the body passes through the surface.
    for (let i=0; i<(landing ? 17 : 10); i++) {
      const t = age - (i%5)*.045
      if (t < 0) continue
      const vx = (i%2 ? 1 : -1)*(.2+.68*Math.sin(i*4.1)**2)
      const speed = (landing ? 2.35 : 1.65)*(.64+.36*Math.cos(i*2.7)**2)
      const dy = t*(3.5*t-speed)
      if (dy > 0) continue
      ctx.globalAlpha = strength*(1-t)
      ctx.beginPath()
      ctx.ellipse(vx*t,dy,.017,.024+.021*Math.abs(7*t-speed),
        Math.atan2(-vx,7*t-speed),0,Math.PI*2)
      ctx.fill()
    }
    ctx.restore()
  }

  function leap(ctx, x, y, length, age, duration, sky) {
    if (age < 0) return
    const u = age/duration
    const run = length*2.35, rise = length*.98
    if (u < 1.48) {
      ctx.save()
      ctx.beginPath()
      // Break the reflection into short horizontal streaks on the near waves.
      const p = clamp(u-.19)
      const lift = 4*p*(1-p)
      for (let i=0; i<5; i++) {
        const wobble = Math.sin(i*4.3+age*9)
        ctx.globalAlpha = .22*lift*(1-i/6)
        ctx.fillStyle = i%2 ? '#f6bcac' : '#241e42'
        ctx.fillRect(x+run*p+length*(.1*wobble-.32),
          y+length*(.05+.26*lift+i*.07), length*(.58+.18*wobble), .85)
      }
      ctx.moveTo(x-length,y-length*2)
      ctx.lineTo(x+run+length,y-length*2)
      for (let i=40; i>=0; i--) {
        ctx.lineTo(x-length+(run+2*length)*i/40, y+length*.034*Math.sin(i*1.7+age*8))
      }
      ctx.closePath()
      ctx.clip()
      // Each point along the spine follows the head through the same arc.
      // The tail clears the water last and flexes on re-entry.
      const point = (back, offset) => {
        const p = u - back*length/run
        const angle = Math.atan2(4*rise*(2*p-1),run)
        const flex = back**4 * .065 * Math.sin(8*u)
        return [x + run*p - Math.sin(angle)*offset*length,
                y - 4*rise*p*(1-p) + length*(offset*Math.cos(angle)+flex)]
      }
      const curve = (a,b,c,d,e,f) => ctx.bezierCurveTo(...point(a,b),...point(c,d),...point(e,f))
      // Rotate the shading with the torso so the pale underside follows the dive.
      const skin = ctx.createLinearGradient(...point(.32,-.13), ...point(.32,.105))
      skin.addColorStop(0, sky > .5 ? '#526778' : '#688393')
      skin.addColorStop(.34, '#344f63')
      skin.addColorStop(.62, '#79939e')
      skin.addColorStop(.84, '#c8c2c6')
      skin.addColorStop(1, '#f1d8c9')
      ctx.globalAlpha = .65 + .07*lift
      ctx.fillStyle = skin
      ctx.beginPath()
      ctx.moveTo(...point(0,0))
      curve(.015,-.025,.06,-.015,.087,-.033)
      curve(.13,-.14,.23,-.142,.35,-.116)
      curve(.39,-.132,.43,-.203,.51,-.19)
      curve(.46,-.14,.47,-.105,.5,-.09)
      curve(.68,-.061,.77,-.018,.86,-.016)
      curve(.91,-.055,.94,-.103,1,-.092)
      curve(.96,-.045,.94,.006,.99,.075)
      curve(.94,.07,.89,.037,.855,.016)
      curve(.62,.045,.53,.094,.36,.105)
      curve(.39,.13,.43,.16,.46,.18)
      curve(.38,.18,.32,.15,.27,.106)
      curve(.15,.102,.025,.055,0,0)
      ctx.closePath()
      ctx.fill()
      // A diffuse glint stays inside the silhouette and fades as the back turns away.
      const [gx, gy] = point(.27,-.135)
      const facing = smooth((u-.12)/.74)
      const sheen = ctx.createRadialGradient(gx,gy,0,gx,gy,length*.19)
      sheen.addColorStop(0, '#f5ae52')
      sheen.addColorStop(.48, 'rgba(230,126,47,.56)')
      sheen.addColorStop(1, 'rgba(230,126,47,0)')
      ctx.globalAlpha = (.12+.38*facing)*(1-sky)
      ctx.fillStyle = sheen
      ctx.fill()
      ctx.restore()
    }
    splash(ctx,x,y,length,age)
    splash(ctx,x+run,y,length,age-duration,true)
  }

  function paint(time) {
    const t = reduced.matches ? 0 : time / 1000
    const ctx = context
    ctx.clearRect(0, 0, width, height)
    // Use one clock for the sky, solar arc, reflections, lamps and ferry.
    displayedHour = hour
    if (transition) {
      const progress = clamp((time-transition.start)/transition.duration)
      displayedHour = transition.from + (transition.to-transition.from)*smooth(progress)
      if (progress === 1) transition = null
    }
    const sky = twilight(displayedHour)
    warmth = smooth((displayedHour - 13)/4.5)
    sunset.style.opacity = warmth
    // Keep text legible while the button is transitioning to the next scene.
    root.classList.toggle('harbour-dark-ink', sky < .45)
    drawNightSky(ctx, sky)
    drawLights(ctx, sky)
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
    drawMoon(ctx, moonX, height*moonY, radius*1.32, sky)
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
    drawWater(ctx, t, sky, sunX, moonX, sunlight)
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
    const age = reduced.matches ? null : dolphinPair(t, root.dataset.scene)
    if (age !== null) {
      const size = Math.min(width*.021, height*.029, 21)
      // Anchor in the visible foreground, below the ferry and its wake.
      // The artwork extends past the left edge on portrait screens.
      const x = root.clientWidth*.13 - canvas.parentElement.offsetLeft
      const y = height*.955
      leap(ctx, x, y, size, age, 1.04, sky)
      leap(ctx, x-size*1.18, y+size*.17, size*.9, age-.14, 1, sky)
    }
    drawFerry(ctx, t, sky)
  }
  function animate(time) {
    if (transition || time/1000-lastLeap < 3.2 || time - last > 48) { paint(time); last = time }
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
  setInterval(() => { if (!document.hidden) light() }, 10000)
  for (const asset of [morning, sunset, night, ferry]) {
    asset.onload = () => paint(performance.now())
  }
  texture.onload = loadMoon
  texture.src = canvas.dataset.moon
  sync()
})()
