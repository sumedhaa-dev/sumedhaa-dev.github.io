(() => {
  const timeline = document.querySelector('[data-resume-timeline]');
  const bloom = timeline?.querySelector('.resume-traveling-bloom');
  if (!timeline || !bloom) return;
  const manualRoles = new WeakSet();
  let arrival = 0;
  const toggles = timeline.querySelectorAll('.role-toggle');
  function expand(button, open) {
    button.setAttribute('aria-expanded', String(open));
    document.getElementById(button.getAttribute('aria-controls')).inert = !open;
  }
  for (const button of toggles) {
    expand(button, false);
    button.addEventListener('click', () => {
      manualRoles.add(button);
      expand(button, button.getAttribute('aria-expanded') !== 'true');
    });
  }
  timeline.classList.add('interactive');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let previousEntry;


  const entries = [...timeline.querySelectorAll('.resume-timeline-item')];
  const canopyOrigin = document.querySelector('.resume-canopy-origin');
  let pointerX = innerWidth / 2;
  let frame = 0;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const updateBloom = () => {
    frame = 0;
    if (!entries.length) return;
    const focusLine = Math.min(innerHeight * 0.46, innerWidth <= 720 ? 332 : 300);
    const scrollY = window.scrollY;
    const timelineBounds = timeline.getBoundingClientRect();
    const originBounds = canopyOrigin?.getBoundingClientRect();
    const firstMarker = entries[0].querySelector('.resume-timeline-marker').getBoundingClientRect();
    const originY = originBounds ? originBounds.top + originBounds.height / 2 + scrollY : 0;
    const landingY = firstMarker.top + firstMarker.height / 2 + scrollY;
    const fallDistance = Math.max(1, landingY - focusLine);
    const fallProgress = originBounds ? clamp(scrollY / fallDistance, 0, 1) : 1;
    const atCanopy = Boolean(originBounds && scrollY <= 1);
    const isFalling = Boolean(originBounds && scrollY > 1 && fallProgress < 1);
    const timelineActive = !atCanopy && !isFalling;
    let activeEntry = entries[0];
    const markerCenter = entry => {
      const markerBounds = entry.querySelector('.resume-timeline-marker').getBoundingClientRect();
      return markerBounds.top + markerBounds.height / 2;
    };
    let activeCenter = markerCenter(activeEntry);
    for (const entry of (timelineActive ? entries.slice(1) : [])) {
      const center = markerCenter(entry);
      if (center > focusLine) break;
      activeEntry = entry;
      activeCenter = center;
    }

    const finalEntry = entries[entries.length - 1];
    const finalCenter = markerCenter(finalEntry);
    const timelineComplete = timelineActive && finalCenter <= focusLine;
    if (timelineComplete) {
      activeEntry = finalEntry;
      activeCenter = finalCenter;
    }
    const current = timelineActive ? activeEntry : null;
    entries.forEach(entry => entry.classList.toggle('is-current', timelineActive && entry === activeEntry));
    bloom.classList.toggle('is-falling', isFalling);
    bloom.classList.toggle('is-on-timeline', timelineActive && !timelineComplete);
    bloom.classList.toggle('is-burst', timelineComplete);
    let swayX = 0;
    let swayRotation = 0;

    if (atCanopy) {
      bloom.style.left = `${originBounds.left + originBounds.width / 2 - timelineBounds.left - bloom.offsetWidth / 2}px`;
      bloom.style.transform = `translateY(${originBounds.top + originBounds.height / 2 - timelineBounds.top - bloom.offsetHeight / 2}px)`;
    } else if (isFalling) {
      const progress = fallProgress;
      const originX = originBounds.left + originBounds.width / 2 + window.scrollX;
      const landingX = firstMarker.left + firstMarker.width / 2 + window.scrollX;
      const envelope = Math.sin(progress * Math.PI);
      const wind = Math.sin(progress * Math.PI * 2.4) * 11 * envelope;
      const cursor = clamp((pointerX - (originX + (landingX - originX) * progress - window.scrollX)) * .015, -5, 5) * envelope;
      swayX = wind + cursor;
      swayRotation = Math.sin(progress * Math.PI * 2.4 - .35) * 10 * envelope;
      const desiredX = originX + (landingX - originX) * progress - window.scrollX;
      const desiredY = originY + (landingY - originY) * progress - scrollY;
      bloom.style.left = `${desiredX - timelineBounds.left - bloom.offsetWidth / 2}px`;
      bloom.style.transform = `translateY(${desiredY - timelineBounds.top - bloom.offsetHeight / 2}px)`;
    } else {
      const marker = activeEntry.querySelector('.resume-timeline-marker').getBoundingClientRect();
      bloom.style.left = `${marker.left + marker.width / 2 - timelineBounds.left - bloom.offsetWidth / 2}px`;
      bloom.style.transform = `translateY(${activeCenter - timelineBounds.top - bloom.offsetHeight / 2}px)`;
    }
    if (current !== previousEntry) {
      previousEntry = current;
      const token = ++arrival;
      const toggle = current?.querySelector('.role-toggle');
      if (toggle) {
        const flight = bloom.getAnimations().filter(a => a.transitionProperty === 'transform');
        Promise.allSettled(flight.map(a => a.finished)).then(() => {
          if (token === arrival && !manualRoles.has(toggle)) expand(toggle, true);
        });
      }
    }
    bloom.style.setProperty('--bloom-sway-x', `${swayX}px`);
    bloom.style.setProperty('--bloom-sway-rotation', `${swayRotation}deg`);
  };
  const scheduleUpdate = () => {
    if (!frame) frame = requestAnimationFrame(updateBloom);
  };

  new ResizeObserver(scheduleUpdate).observe(timeline);
  addEventListener('scroll', scheduleUpdate, { passive: true });
  addEventListener('resize', scheduleUpdate, { passive: true });
  addEventListener('pointermove', event => {
    pointerX = event.clientX;
    scheduleUpdate();
  }, { passive: true });
  scheduleUpdate();
})();
