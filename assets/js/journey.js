(() => {
  const origin = document.querySelector('.name-origin')
  function showMeaning(open) {
    origin.querySelector('button').setAttribute('aria-expanded', String(open))
  }
  if (origin) {
    const button = origin.querySelector('button')
    button.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') showMeaning(true)
    })
    origin.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && !button.matches(':focus-visible')) showMeaning(false)
    })
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) showMeaning(true)
    })
    button.addEventListener('blur', () => showMeaning(false))
    button.addEventListener('click', () => showMeaning(button.getAttribute('aria-expanded') !== 'true'))
    document.addEventListener('pointerdown', event => {
      if (!origin.contains(event.target)) showMeaning(false)
    })
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') showMeaning(false)
    })
  }

  if (!window.gsap || !window.ScrollTrigger) return
  gsap.registerPlugin(ScrollTrigger)
  const wrapper = document.querySelector('.journey-scroll')
  if (wrapper) {
    const panels = [...wrapper.querySelectorAll('.journey-panel')]
    const stops = [...wrapper.querySelectorAll('.journey-stop')]
    const cue = wrapper.querySelector('.journey-cue')
    wrapper.classList.add('is-ready')
    let active = -1
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let movement = []
    function transition(from, to) {
      const outgoing = panels[from]
      const incoming = panels[to]
      const start = outgoing && getComputedStyle(outgoing)
      const opacity = start?.opacity
      const transform = start?.transform
      movement.forEach(animation => animation.cancel())
      movement = []
      if (!outgoing || reduced.matches) return
      const offset = Math.sign(to - from) * Math.min(innerHeight * .12, 110)
      const shift = y => 'translateY(' + y + 'px)'
      movement = [
        outgoing.animate([
          {visibility:'visible', opacity, transform},
          {visibility:'visible', opacity:0, transform:shift(-offset * .7)}
        ], {duration:240, easing:'cubic-bezier(.4,0,.8,.5)'}),
        incoming.animate([
          {opacity:0, transform:shift(offset)},
          {opacity:1, transform:'none'}
        ], {delay:185 * Number(opacity), fill:'backwards', duration:490, easing:'cubic-bezier(.18,.75,.24,1)'})
      ]
    }
    function update({ progress }) {
      const index = Math.round(progress * stops.length)
      if (index === active) return
      transition(active, index)
      if (index && origin) showMeaning(false)
      active = index
      panels.forEach((panel, i) => {
        panel.inert = i !== index
        panel.classList.toggle('is-current', i === index)
      })
      const next = stops[index]
      cue.href = next ? '#' + next.id : '#welcome'
      cue.textContent = next ? '↓' : '↑'
      cue.setAttribute('aria-label', next ? panels[index + 1].querySelector('h2').textContent : cue.dataset.back)
    }
    ScrollTrigger.create({
      trigger:wrapper, start:'top top', end:'bottom bottom',
      onUpdate:update, onRefresh:update
    })
    // Land on an exact chapter. The panel supplies the motion, not page inertia.
    function step(direction) {
      const index = Math.max(0, Math.min(stops.length, active + direction))
      const target = index ? stops[index - 1] : wrapper
      window.scrollTo({top:scrollY + target.getBoundingClientRect().top, behavior:'instant'})
      ScrollTrigger.update()
    }
    let lastWheel = -Infinity
    let wheelDirection = 0
    let previousDelta = 0
    let peak = 0
    let gestureStart = -Infinity
    window.addEventListener('wheel', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || !event.deltaY ||
          Math.abs(event.deltaX) > Math.abs(event.deltaY) || window.visualViewport?.scale > 1) return
      event.preventDefault()
      const direction = Math.sign(event.deltaY)
      // Accept renewed acceleration even while the previous flick is coasting.
      const delta = Math.abs(event.deltaY)
      const gap = event.timeStamp - lastWheel
      const renewed = event.timeStamp - gestureStart > 120 &&
        previousDelta < peak * .55 && delta >= previousDelta * 1.6 && delta >= previousDelta + 3
      const fresh = gap > 95 || direction !== wheelDirection || renewed
      lastWheel = event.timeStamp
      wheelDirection = direction
      previousDelta = delta
      peak = fresh ? delta : Math.max(peak, delta)
      if (fresh) {
        gestureStart = event.timeStamp
        step(direction)
      }
    }, {passive:false})

    let startTouch, swiped
    wrapper.addEventListener('touchstart', event => {
      swiped = false
      startTouch = event.touches.length === 1 && !(window.visualViewport?.scale > 1) ? event.touches[0] : null
    }, {passive:true})
    wrapper.addEventListener('touchmove', event => {
      if (!startTouch || event.touches.length !== 1) return
      if (swiped) return event.preventDefault()
      const touch = event.touches[0]
      const dy = startTouch.clientY - touch.clientY
      if (Math.abs(dy) < Math.abs(startTouch.clientX - touch.clientX)) return
      event.preventDefault()
      if (Math.abs(dy) >= 8) {
        step(Math.sign(dy))
        swiped = true
      }
    }, {passive:false})

    window.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
          event.target.closest('input,textarea,select,[contenteditable]')) return
      const keys = {ArrowDown:1, PageDown:1, ArrowUp:-1, PageUp:-1}
      if (!event.target.closest('button')) keys[' '] = event.shiftKey ? -1 : 1
      if (!Object.hasOwn(keys, event.key)) return
      event.preventDefault()
      if (!event.repeat) step(keys[event.key])
    })
  }

  const resume = document.querySelector('.resume-page')
  if (resume) {
    const motion = gsap.matchMedia()
    let refreshTimer
    new ResizeObserver(() => {
      clearTimeout(refreshTimer)
      refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 120)
    }).observe(resume.querySelector(".resume-timeline"))
    motion.add('screen and (prefers-reduced-motion: no-preference)', () => {
      const canopy = resume.querySelector('.resume-canopy-slot')
      const header = resume.querySelector('.resume-header')
      const opening = gsap.timeline({
        scrollTrigger:{trigger:resume, start:'top top', endTrigger:header, end:'top top', scrub:true, invalidateOnRefresh:true}
      })
      opening.to(canopy, {y:()=>Math.min(56, canopy.offsetHeight * .25), ease:'none'}, 0)
        .to('.resume-canopy-petals', {y:36, x:14, ease:'none'}, 0)
        .to('.resume-header h1', {y:-18, ease:'none'}, 0)

      // Resolve the layers before the reader reaches each entry.
      for (const item of resume.querySelectorAll('.resume-timeline-item')) {
        const layers = gsap.timeline({
          scrollTrigger:{trigger:item, start:'top bottom', end:'top 52%', scrub:true}
        })
        layers.from(item.querySelector('.resume-timeline-date'), {y:-18, ease:'none'}, 0)
          .from(item.querySelector('.resume-role-card'), {y:34, opacity:.88, ease:'power1.out'}, 0)
      }
      for (const heading of resume.querySelectorAll('.resume-section-heading, .resume-timeline-chapter')) {
        gsap.from(heading, {y:32, ease:'none',
          scrollTrigger:{trigger:heading,
            start:'top bottom', end:'top 60%', scrub:true}})
      }
      for (const award of resume.querySelectorAll('.resume-recognition-row')) {
        gsap.timeline({
          defaults:{ease:'power2.out', duration:.55, clearProps:'transform,opacity'},
          scrollTrigger:{trigger:award, start:'top 92%', toggleActions:'play none none reset'}
        })
          .from(award.querySelector('time'), {x:-10, opacity:.25})
          .from(award.querySelectorAll('h3, p'), {y:14, opacity:0, stagger:.09}, .08)
      }
      for (const section of resume.querySelectorAll('.resume-section:not(#experience, #recognition)')) {
        const rows = section.querySelectorAll('.resume-skill-row, .resume-cert-list li, .resume-volunteer-card')
        gsap.from(rows, {y:16, opacity:.85, duration:.55, stagger:.065, ease:'power2.out',
          scrollTrigger:{trigger:section, start:'top 85%', once:true}})
      }
    })
  }

  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    const story = document.querySelector('.story-editorial')
    if (!story) return
    const entrance = {y:28, opacity:0, duration:.85, ease:'power2.out', clearProps:'transform,opacity'}
    gsap.from(story.querySelectorAll('.story-opening-copy > *'), {
      ...entrance, stagger:.16
    })
    function reveal(trigger, targets, stagger) {
      gsap.from(targets, {
        ...entrance, stagger,
        scrollTrigger:{trigger, start:'top 88%', toggleActions:'play none none reset'}
      })
    }
    for (const chapter of story.querySelectorAll('.story-chapter')) {
      reveal(chapter, chapter.querySelectorAll(':scope > .story-number, :scope > header, .story-chapter-body > p'), .12)
    }
    const journey = story.querySelector('.story-journey')
    if (journey) reveal(journey, journey.children, .14)
    for (const card of story.querySelectorAll('.story-life-card')) {
      reveal(card, card, 0)
    }
  })
})()
