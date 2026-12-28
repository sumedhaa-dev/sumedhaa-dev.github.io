import { clamp, smooth } from './math.js'

export function createDolphins(timing) {
  // Start the independent jump timer once the sunset transition settles.
  let nextLeap = 0, leapStart = null, lastLeap = -Infinity
  function dolphinPair(t, scene, transition) {
    if (transition || scene !== 'sunset') {
      nextLeap = 0
      leapStart = null
      return null
    }
    if (!nextLeap) nextLeap = t + timing.firstDelay + Math.random()
    if (t >= nextLeap) {
      leapStart = lastLeap = t
      nextLeap = t + timing.interval + Math.random()*timing.variation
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

  return { dolphinPair, leap, active: t => t - lastLeap < 3.2 }
}
