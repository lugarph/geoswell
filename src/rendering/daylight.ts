import { Vector3 } from 'three'
import { smooth } from '../ocean/wave'

// The color of the light on foam, spray and bubbles. Those are painted white
// for the day, so a night break shares one dimmer light between them.
export const ambient = { value: new Vector3(1, 1, 1) }

// One low sun for the sky, water, land and surfer. It never climbs far, so
// everything keeps a lit side and a long blue shadow at any time of day.
export function daylight(hour: number, night = false) {
  // After dark the same light is the moon.
  if (night) return { height: 0.36, warmth: 0.2 }
  const arc = Math.max(0, Math.sin((Math.PI * (hour - 5.4)) / 13.8))
  return {
    height: 0.12 + 0.4 * arc ** 1.3,
    // How golden the light is, from late morning to the last hour of the day.
    warmth: Math.max(0.2, 0.6 * (1 - smooth(7.5, 11, hour)), smooth(11.8, 18.2, hour)),
  }
}
// Horizontal bearing of the sun, out at sea and off to one side.
export const sunBearing = [0.7, -0.54] as const
export const sunsetBearing = [0.68, -0.72] as const
