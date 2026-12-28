export function getScene(hour, settings) {
  if (hour <= settings.dawn || hour >= settings.dusk) {
    return 'night'
  }

  return hour >= settings.goldenHour ? 'sunset' : 'sunrise'
}

// Match the halfway point of each one-hour fade to the theme switch.
export function twilight(hour, settings) {
  const distance = Math.max(settings.dawn - hour, hour - settings.dusk)
  return Math.min(1, Math.max(0, distance + 0.5))
}

// Skip the fully dark hours so night never travels through midday.
export function transitionTo(from, to, settings) {
  const dawn = settings.dawn - 0.5
  const dusk = settings.dusk + 0.5

  if (twilight(from, settings) === 1) from = to < 12 ? dawn : dusk
  if (twilight(to, settings) === 1) to = from < 12 ? dawn : dusk

  const { short, long } = settings.transitionMs
  return { from, to, duration: Math.abs(to - from) > 5 ? long : short }
}

export function daylight(hour, settings) {
  const t = Math.min(1, Math.max(0, (hour - 13) / 4.5))
  return { sky: twilight(hour, settings), warmth: t * t * (3 - 2 * t) }
}

// Blend only visible daylight so a hidden sunset never reappears at dawn.
export function blendLighting(from, to, progress) {
  const outgoing = (1 - from.sky) * (1 - progress)
  const incoming = (1 - to.sky) * progress
  const light = outgoing + incoming
  return {
    sky: 1 - light,
    warmth: light ? (from.warmth * outgoing + to.warmth * incoming) / light : to.warmth
  }
}
