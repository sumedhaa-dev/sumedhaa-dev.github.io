// Approximate lunar elongation at local noon so each calendar day has
// a stable phase, independent of the selected harbour lighting.
export function lunarPhase(date) {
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
