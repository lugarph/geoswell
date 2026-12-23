import type { Ocean } from './wave.ts'

// Offset of a mesh column from the focus, for u from -1 to 1. Columns are
// closest together at the focus and stretch out to the horizon.
export function column(u: number) {
  const a = Math.abs(u)
  return u * 58 + u ** 3 * 79 + Math.sign(u) * (a ** 12 * 123 + a ** 48 * 3100)
}
// Follow the surfer along the wave, biased toward the breaking section behind.
// Move in whole columns so the nearest ones do not swim through the ripples.
export function meshFocus(ocean: Ocean, x: number, columns: number) {
  const behind = ocean.big ? 0.9 * ocean.c.height : 5
  const spacing = column(1 / columns)
  return Math.round((x - ocean.spot.hand * behind) / spacing) * spacing
}
