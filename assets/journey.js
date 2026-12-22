(() => {
  if (!window.gsap || !window.ScrollTrigger) return
  gsap.registerPlugin(ScrollTrigger)
  const wrapper = document.querySelector('.journey-scroll')
  if (wrapper) {
    const panels = [...wrapper.querySelectorAll('.journey-panel')]
    const stops = [...wrapper.querySelectorAll('.journey-stop')]
    const cue = wrapper.querySelector('.journey-cue')
    wrapper.classList.add('is-ready')
    let active = -1
    function update({ progress }) {
      const index = Math.round(progress * stops.length)
      if (index === active) return
      wrapper.style.setProperty('--enter', index > active ? '20px' : '-20px')
      active = index
      panels.forEach((panel, i) => {
        panel.inert = i !== index
        panel.classList.toggle('is-current', i === index)
      })
      const next = stops[index]
      cue.href = next ? '#' + next.id : '#welcome'
      cue.textContent = next ? '↓' : '↑'
      cue.setAttribute('aria-label', next ? panels[index + 1].querySelector('h2').textContent : 'Back to top')
    }
    ScrollTrigger.create({
      trigger:wrapper, start:'top top', end:'bottom bottom',
      onUpdate:update, onRefresh:update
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
