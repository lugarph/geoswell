import type { Simulation } from './Simulation.ts'
import { clamp, smooth } from '../ocean/wave.ts'

const sharkPassDuration = 3.05

// The breaking front first pushes shoreward, then rolls over into a return
// current. Depth is relative to the passing wave, measured at the hips.
export class HoldDown {
  readonly duration: number
  readonly maxDepth: number
  readonly side: number
  readonly big: boolean
  time = 0
  depth = -0.14
  spin = 0
  force = 0
  constructor(height: number, strength: number, side: number, big: boolean, sighting: boolean) {
    this.big = big
    // Smaller surf gives one short roll. Leave time for the optional
    // Esperance cutaway before following the swimmer back to daylight.
    this.duration = big
      ? 2.82 + 0.055 * height + 0.34 * strength
      : 1.34 + 0.064 * height + (sighting ? sharkPassDuration : 0)
    this.maxDepth = big
      ? 1.8 + 0.129 * height + 0.84 * strength
      : 0.96 + 0.16 * height + 0.26 * strength
    this.side = side
  }
  get recovery() {
    return smooth(0.69, 0.96, this.time / this.duration)
  }
  get surfaceTime() {
    return this.time - this.duration
  }
  get lensDepthTime() {
    // Signed time to the nearer of the two waterline crossings.
    return Math.min(this.time - 0.33, -this.surfaceTime - 0.22)
  }
  get submerged() {
    return this.lensDepthTime > 0
  }
  advance(time: number, dt: number) {
    this.time = time
    const p = time / this.duration
    // A secondary pulse pulls the rider back under during the first ascent.
    const dive = this.big
      ? smooth(0, 0.27, p) - 0.28 * smooth(0.27, 0.43, p) + 0.24 * smooth(0.43, 0.59, p)
      : smooth(0, 0.46, p)
    const rise = smooth(0.59, 1, p)
    const bob = 0.055 * Math.sin(6.4 * this.surfaceTime)
    this.depth = (-0.14 + (this.maxDepth + 0.14) * dive) * (1 - rise) + (0.36 + bob) * rise
    this.force = (1 - smooth(0.56, 0.9, p)) * (0.77 + 0.23 * Math.cos(4 * Math.PI * p))
    // Let angular momentum die away before the swimmer rights their body.
    this.spin += dt * this.force * (4.4 + 0.28 * this.maxDepth) * (1 - smooth(0.57, 0.69, p))
  }
}

// World-space centre of mass and board. Keep the last scored position intact
// for retries, and let the breaking wave continue under both trajectories.
export class Wipeout {
  rider
  board
  elapsed = 0
  impact = -1
  skip = -1
  strength
  pitchOver
  readonly sharkDirection: number
  hold?: HoldDown
  constructor(s: Simulation) {
    const { x, z, vx, vz, ocean: o } = s
    const y = o.surface(x, z, s.age) + 0.045
    // Roll once per wipeout at Esperance. The sighting is purely visual.
    const draw = o.spot.id === 'esperance' ? Math.random() : 1
    this.sharkDirection = draw < 0.125 ? -1 : draw < 0.25 ? 1 : 0
    this.strength = clamp(s.speed / 20, 0.42, 1.3)
    this.pitchOver = s.fall === 'Buried the nose'
    const kick = this.pitchOver ? 1.4 : 2.35 + this.strength
    this.rider = { x, y: y + 0.8, z, vx: vx * 0.94, vy: kick, vz: vz * 0.88 + 1.5 }
    this.board = {
      x,
      y,
      z,
      vx: vx * 0.61 - o.spot.hand * 1.3,
      vy: 3.5 + this.strength * 1.7,
      vz: vz * 0.78 + 0.5,
    }
  }
  get sinceImpact() {
    return this.impact < 0 ? -1 : this.elapsed - this.impact
  }
  get sharkTime() {
    return this.sharkDirection ? this.sinceImpact - 0.36 : -1
  }
  get showingShark() {
    return this.sharkTime >= 0 && this.sharkTime < sharkPassDuration
  }
  get finished() {
    return !!this.hold && this.hold.surfaceTime > (this.hold.big ? 1.22 : 0.72)
  }
  advance(s: Simulation, dt: number) {
    this.elapsed += dt
    const { ocean: o, age } = s
    this.hold?.advance(this.sinceImpact, dt)
    for (const p of [this.rider, this.board]) {
      const person = p === this.rider
      const wet = person ? this.impact >= 0 : this.skip >= 0
      if (wet) {
        const drag = person ? 4.2 : 2.4
        const hold = person ? this.hold : undefined
        let current = o.speed * 0.72
        let lateral = 0
        if (hold) {
          const { force, spin, side, recovery } = hold
          lateral = side * force * (1.3 + 2.6 * Math.sin(spin))
          current = o.speed * (0.08 + 0.54 * (1 - recovery) + 0.26 * force * Math.cos(spin))
        }
        p.vx += (lateral - p.vx) * (1 - Math.exp(-drag * dt))
        p.vz += (current - p.vz) * drag * dt
      }
      p.x += p.vx * dt
      p.z += p.vz * dt
      const water = o.surface(p.x, p.z, age)
      if (person && this.hold) {
        const y = water - this.hold.depth
        p.vy = (y - p.y) / dt
        p.y = y
        continue
      }
      p.vy -= 9.81 * dt
      p.y += p.vy * dt
      if (!wet) {
        // A rising lip carries the launch with it. Enforce the lower arc
        // relative to the moving water so a steep face cannot skip the fall.
        const t = this.elapsed
        const arc = person ? 0.845 + 2.25 * t - 5.7 * t * t : 0.045 + 3.8 * t - 5.7 * t * t
        p.y = Math.max(p.y, water + arc)
      }
      if (p.y > water + (person ? 0.14 : 0.04)) continue
      if (person) {
        this.impact = this.elapsed
        p.y = water + 0.14
        this.strength = clamp(this.strength * 0.7 + Math.abs(p.vy) * 0.075, 0.55, 1.45)
        this.hold = new HoldDown(
          o.c.height,
          this.strength,
          Math.sign(s.rail) || o.spot.hand,
          o.big,
          !!this.sharkDirection,
        )
      } else {
        p.y = water + 0.04
        p.vy = wet ? 0 : Math.max(1.2, -p.vy * 0.36)
        if (!wet) this.skip = this.elapsed
      }
    }
  }
}
