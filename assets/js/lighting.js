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
