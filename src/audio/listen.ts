import type { Simulation } from '../engine/Simulation.ts'
import { clamp, smooth } from '../ocean/wave.ts'

// Loudness of each layer from 0 to 1, with filter positions in hertz.
export type Mix = {
  ocean: number
  roar: number
  roarTone: number
  hiss: number
  hissTone: number
  spray: number
  tube: number
  wind: number
  under: number
  // Closing this filter puts the listener's head below the surface.
  muffle: number
}
export type Burst = {
  kind: 'pop' | 'pump' | 'launch' | 'land' | 'splash' | 'slap' | 'surface'
  strength: number
}
export const silence: Mix = {
  ocean: 0,
  roar: 0,
  roarTone: 300,
  hiss: 0,
  hissTone: 2400,
  spray: 0,
  tube: 0,
  wind: 0,
  under: 0,
  muffle: 18000,
}

// Heard from the shore or from above, before anyone paddles out.
export function shoreline(height: number, wind: number, distance: number): Mix {
  const near = 1 / (1 + distance / 90)
  const size = smooth(0.5, 14, height)
  return {
    ...silence,
    ocean: 0.24 + 0.2 * near,
    roar: (0.12 + 0.5 * size) * (0.3 + 0.7 * near),
    roarTone: 260 + 260 * near,
    wind: 0.05 + 0.3 * smooth(8, 45, wind) * (1.2 - near),
  }
}

// Follows one ride and turns what the board is doing into sound.
export class Ears {
  private phase: Simulation['phase'] = 'paddle'
  private driving = false
  private air = -1
  private impact = -1
  private skip = -1
  private submerged = false

  hear(s: Simulation): { mix: Mix; bursts: Burst[] } {
    const o = s.ocean
    const { height, wind } = o.c
    const w = s.wave
    const bursts: Burst[] = []
    const add = (kind: Burst['kind'], strength: number) =>
      bursts.push({ kind, strength: clamp(strength, 0.1, 1) })

    const pace = smooth(1.5, 17, s.speed)
    const size = smooth(0.5, 14, height)
    // Whitewater is loudest beside the pocket and falls away on the shoulder.
    const near = smooth(-15, 2, w.trail)
    const breaking = smooth(0.35, 1.05, w.plunge)
    const touch = s.airTime >= 0 ? 0 : clamp(s.contact, 0, 1)
    const riding = s.phase === 'ride'
    const mix: Mix = {
      ocean: 0.26 + 0.12 * size,
      roar: (0.16 + 0.62 * size) * (0.34 + 0.36 * near + 0.3 * breaking),
      roarTone: 210 + 380 * near + 520 * breaking,
      hiss: riding ? touch * (0.05 + 0.5 * pace) : 0.05 * s.paddling,
      hissTone: 1500 + 3300 * pace,
      spray: riding ? touch * pace * clamp(0.75 * Math.abs(s.rail) ** 1.6 + 0.7 * s.slip, 0, 1) : 0,
      tube: riding && s.inTube ? 0.45 + 0.4 * size : 0,
      wind: 0.04 + 0.2 * smooth(8, 45, wind) + 0.42 * pace ** 2 * (s.inTube ? 0.4 : 1),
      under: 0,
      muffle: s.inTube ? 6500 : 18000,
    }

    if (this.phase === 'paddle' && riding) add('pop', 0.35 + 0.3 * size)
    this.phase = s.phase

    const driving = riding && s.pump.drive > 0.2
    if (driving && !this.driving) add('pump', 0.3 + 0.7 * pace)
    this.driving = driving

    if (riding && s.airTime >= 0 && this.air < 0) add('launch', 0.5)
    // The board skips off chop all the time. Only a real drop makes a thump.
    if (riding && s.airTime < 0 && this.air > 0.2) add('land', 0.35 + 0.6 * s.impact)
    this.air = s.airTime

    const crash = s.crash
    if (crash) {
      if (crash.impact >= 0 && this.impact < 0) add('splash', 0.45 * crash.strength + 0.4 * size)
      if (crash.skip >= 0 && this.skip < 0) add('slap', 0.3 + 0.35 * crash.strength)
      this.impact = crash.impact
      this.skip = crash.skip
      const hold = crash.hold
      if (hold?.submerged) {
        const deep = smooth(0, 3, hold.depth)
        mix.muffle = 520 - 270 * deep
        mix.under = 0.34 + 0.4 * hold.force + 0.2 * size
        mix.wind = 0
        mix.roar = Math.min(1, mix.roar * 1.25)
      } else if (this.submerged) add('surface', 0.6)
      this.submerged = !!hold?.submerged
      mix.hiss = mix.spray = mix.tube = 0
    }
    return { mix, bursts }
  }
}
