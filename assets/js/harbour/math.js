// A WebP can report its dimensions before its pixels are ready to cache.
export const loaded = image => image.complete && image.naturalWidth > 0
export const clamp = n => Math.max(0, Math.min(1, n))
export const smooth = n => clamp(n)**2 * (3 - 2*clamp(n))
