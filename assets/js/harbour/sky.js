import { loaded, smooth } from './math.js'

export function createSky(night) {
  // Cover isolated bright points in the painted sky with nearby sky colour.
  // Sample opposite sides so a continuous cloud edge stays intact.
  // Repair the night layer before fading it, so patches never darken the dawn.
  let nightLayer
  function drawNightSky(ctx, { sky, width, height }) {
    if (!sky) return
    // Keep moonlight and pale type on a dark sky even on a slow or failed request.
    if (!loaded(night)) {
      const dusk = ctx.createLinearGradient(0, 0, 0, height)
      dusk.addColorStop(0, '#031431')
      dusk.addColorStop(.74, '#213e58')
      dusk.addColorStop(1, '#0b223a')
      ctx.save()
      ctx.globalAlpha = sky
      ctx.fillStyle = dusk
      ctx.fillRect(0, 0, width, height)
      ctx.restore()
      return
    }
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

  return drawNightSky
}
