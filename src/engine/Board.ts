import type { Spot } from '../locations/cloud9.ts'
import { clamp, smooth } from '../ocean/wave.ts'

// Half the wetted length relative to a shortboard.
export function boardScale(spot: Spot) {
  if (spot.id === 'waikiki') return 1.55
  if (spot.difficulty === 'Extreme') return 1.31
  return spot.difficulty === 'Beginner' ? 1.26 : 1
}

// Lift the centre until the hull spans a concave face instead of cutting
// through it. Nose and tail are the heights of the water above either end of
// the hull. Weight on an end still sinks it a little.
export function bridge(nose: number, tail: number) {
  // The end can pass behind the folded lip, where the surface is the roof.
  const end = (gap: number) => Math.max(0, gap - 0.015) * (1 - smooth(0.4, 0.65, gap))
  return 0.92 * Math.min(0.3, Math.max(end(nose), end(tail)))
}

// A board can skip over a trough. The water only supports it from below.
// Velocities here are vertical, in metres per second in the world frame.
export class Board {
  y = 0
  vy = 0
  contact = 1
  flight = 0
  impact = 0
  slip = 0
  private lastWater = 0
  private heave = 0

  float(surface: number, dt = 0) {
    const rate = dt ? (surface + 0.045 - this.lastWater) / dt : 0
    this.lastWater = this.y = surface + 0.045
    this.vy = this.heave = dt ? this.heave + (clamp(rate, -8, 8) - this.heave) * dt * 18 : 0
    this.contact = 1
    this.flight = this.impact = this.slip = 0
  }

  // Hold is how firmly a set rail keeps the board on a steep face.
  advance(surface: number, compression: number, dt: number, hold = 0) {
    const water = surface + 0.045
    // Filter sub-board ripples and the discretisation of the folded surface.
    this.heave += (clamp((water - this.lastWater) / dt, -12, 12) - this.heave) * dt * 18
    this.lastWater = water
    this.impact *= Math.exp(-dt * 8)
    const loose = this.y - water
    this.vy -= (9.81 + 34 * hold * smooth(0, 0.05, loose) * (1 - smooth(0.2, 0.45, loose))) * dt
    this.y += this.vy * dt
    const gap = this.y - water
    const closing = this.heave - this.vy
    this.contact = 1 - smooth(0.025, 0.09, gap)
    if (this.contact === 0) {
      this.flight += dt
      return
    }
    if (this.flight > 0.045 && closing > 0) {
      this.impact = smooth(0.7, 5, closing) * (1 - 0.46 * compression)
    }
    this.flight = 0
    // Compliant planing support. A flexed stance absorbs more of the impact.
    const lift = Math.max(0, 9.81 - 850 * gap + (24 + 10 * compression) * closing)
    this.vy += Math.min(
      this.contact * Math.min(160, lift) * dt,
      Math.max(0, Math.min(this.heave + 0.7, 2.1) - this.vy),
    )
    if (gap < -0.069) {
      this.y = water - 0.069
      this.vy = Math.max(this.vy, Math.min(2.1, this.heave - 0.6))
    }
  }

  // Spring off the lip at the end of a pump.
  launch(rise: number) {
    this.vy = Math.max(this.vy, this.heave, 0) + rise
    this.y += 0.1
    this.contact = 0
  }

  // Fin authority grows as water flows over the fins. Overloading a rail
  // sheds speed and grip until the rider unloads it.
  grip(speed: number, rail: number, trim: number, foam: number, assist: number, dt: number) {
    const flow = smooth(0.6, 5.5, speed)
    const load = Math.abs(rail) * (0.71 + 0.042 * speed + 0.18 * trim)
    const limit = 1.04 + 0.28 * assist - 0.4 * foam - 0.18 * this.impact
    const skid = smooth(limit, limit + 0.44, load)
    this.slip += (skid - this.slip) * dt * (skid > this.slip ? 5 : 3.5)
    return this.contact * (0.48 + 0.52 * flow) * (1 - 0.52 * this.slip) * (1 - 0.45 * foam)
  }
}
