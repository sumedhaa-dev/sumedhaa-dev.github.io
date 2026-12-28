(() => {
  const atlas = document.querySelector('.travel-atlas');
  if (!atlas) return;
  const visitedDots = [...atlas.querySelectorAll('.travel-atlas-visited-dot')];
  const points = atlas.querySelector('.travel-atlas-map');
  const mapWrap = atlas.querySelector('.travel-atlas-map-wrap');
  const tooltip = atlas.querySelector('.travel-atlas-tooltip');
  const toggle = atlas.querySelector('.travel-atlas-toggle');
  const directory = atlas.querySelector('.travel-atlas-directory');
  if (toggle && directory) {
    const showLabel = toggle.querySelector('span:first-child').textContent;
    toggle.addEventListener('click', () => {
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!expanded));
      directory.hidden = expanded;
      toggle.querySelector('span:first-child').textContent = expanded ? showLabel : toggle.dataset.hide;
      toggle.querySelector('.travel-atlas-toggle-mark').textContent = expanded ? '＋' : '−';
    });
  }
  const position = () => {
    const { width, height } = points.viewBox.baseVal;
    const placed = [];
    visitedDots.forEach(dot => {
      const longitude = Number(dot.dataset.longitude);
      const latitude = Number(dot.dataset.latitude);
      const actualX = ((longitude + 180) / 360) * width;
      const actualY = ((85 - latitude) / 145) * height;
      const gridX = Math.round((actualX - 1.5) / 6);
      const gridY = Math.round((actualY - 1.5) / 6);
      const candidates = [];
      for (let dx = -5; dx <= 5; dx += 1) {
        for (let dy = -5; dy <= 5; dy += 1) {
          const x = 1.5 + (gridX + dx) * 6;
          const y = 1.5 + (gridY + dy) * 6;
          if (x < 0 || x > width || y < 0 || y > height) continue;
          candidates.push({ x, y, distance: Math.hypot(x - actualX, y - actualY) });
        }
      }
      candidates.sort((a, b) => a.distance - b.distance);
      const pixel = candidates.find(candidate => placed.every(point => Math.hypot(point.x - candidate.x, point.y - candidate.y) >= 6)) || candidates[0];
      if (!pixel) return;
      dot.setAttribute('cx', pixel.x);
      dot.setAttribute('cy', pixel.y);
      placed.push(pixel);
    });
  };
  const hideTooltip = () => {
    tooltip.classList.remove('is-visible');
    tooltip.setAttribute('aria-hidden', 'true');
  };
  const showTooltip = (dot, clientX, clientY) => {
    tooltip.textContent = dot.dataset.label;
    tooltip.classList.add('is-visible');
    tooltip.setAttribute('aria-hidden', 'false');
    const bounds = mapWrap.getBoundingClientRect();
    const left = Math.max(6, Math.min(clientX - bounds.left + 12, bounds.width - tooltip.offsetWidth - 6));
    let top = clientY - bounds.top - tooltip.offsetHeight - 12;
    if (top < 6) top = clientY - bounds.top + 14;
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  };
  visitedDots.forEach(dot => {
    dot.addEventListener('mouseenter', event => showTooltip(dot, event.clientX, event.clientY));
    dot.addEventListener('mousemove', event => showTooltip(dot, event.clientX, event.clientY));
    dot.addEventListener('mouseleave', hideTooltip);
    dot.addEventListener('focus', () => {
      const bounds = dot.getBoundingClientRect();
      showTooltip(dot, bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
    });
    dot.addEventListener('blur', hideTooltip);
    dot.closest('a')?.addEventListener('focus', () => {
      const bounds = dot.getBoundingClientRect();
      showTooltip(dot, bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
    });
    dot.closest('a')?.addEventListener('blur', hideTooltip);
  });
  const pairWith = element => atlas.querySelectorAll(`[data-place-index="${element.dataset.placeIndex}"]`).forEach(peer => peer.classList.toggle('is-linked', element.matches(':hover,:focus-visible')));
  atlas.querySelectorAll('[data-place-index]').forEach(place => {
    place.addEventListener('mouseenter', () => pairWith(place));
    place.addEventListener('mouseleave', () => pairWith(place));
    place.addEventListener('focus', () => pairWith(place));
    place.addEventListener('blur', () => pairWith(place));
  });
  position();
  addEventListener('resize', position, { passive:true });
})();
