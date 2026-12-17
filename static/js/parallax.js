(() => {
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', () => {
    // Independent translate keeps the existing CSS branch sway intact.
    for (const [selector, distance] of [
      ['.side-bloom-left', 90],
      ['.side-bloom-right', 48],
      ['.dance-portrait', 42],
    ]) {
      const layer = document.querySelector(selector);
      if (!layer) continue;
      gsap.to(layer, {
        '--scroll-offset': distance + 'px',
        ease: 'none',
        scrollTrigger: {
          trigger: document.querySelector('.hero, .dance-intro'),
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });
    }
  });
})();
