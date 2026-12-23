import type { Simulation } from './Simulation.ts'
import { clamp, smooth } from '../ocean/wave.ts'

const sharkPassDuration = 3.05

// Count falls so that even two identical rides end differently.
let falls = 0
function dice(...state: number[]) {
  let a = falls++ * 0x9e3779b1
  for (const n of state) a = Math.imul(a ^ Math.round(n * 1000), 0x85ebca6b) ^ (a >>> 13)
  // Mulberry32
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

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
  // How much longer, deeper and rougher this hold-down is than a typical one.
  private rough: number
  readonly luck: number[]
  constructor(
    height: number,
    strength: number,
    side: number,
    big: boolean,
    sighting: boolean,
    luck = [0.5, 0.5, 0.5],
  ) {
    this.luck = luck
    const [long, deep, rough] = luck
    this.rough = 1.02 + 0.26 * rough
    this.big = big
    // Smaller surf gives one short roll. Leave time for the optional
    // Esperance cutaway before following the swimmer back to daylight.
    this.duration = big
      ? (2.82 + 0.055 * height + 0.34 * strength) * (0.95 + 0.1 * long)
      : (1.34 + 0.064 * height) * (0.92 + 0.14 * long) + (sighting ? sharkPassDuration : 0)
    this.maxDepth = big
      ? (1.8 + 0.129 * height + 0.84 * strength) * (0.94 + 0.12 * deep)
      : (0.96 + 0.16 * height + 0.26 * strength) * (0.93 + 0.19 * deep)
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
    this.spin +=
      dt * this.force * this.rough * (4.4 + 0.28 * this.maxDepth) * (1 - smooth(0.57, 0.69, p))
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
  // Turns per second about each axis, as the rider and board leave the wave.
  readonly tumble: { pitch: number; yaw: number; roll: number }
  readonly deck: { pitch: number; yaw: number; roll: number }
  readonly side: number
  // Offsets the splash, the arms and legs, and the camera.
  readonly seed: number
  readonly leash: number
  snapped = false
  private luck: number[]
  constructor(s: Simulation) {
    const { x, z, vx, vz, ocean: o } = s
    const y = s.y
    // Roll once per wipeout at Esperance. The sighting is purely visual.
    const draw = o.spot.id === 'esperance' ? Math.random() : 1
    this.sharkDirection = draw < 0.125 ? -1 : draw < 0.25 ? 1 : 0
    this.strength = clamp(s.speed / 20, 0.42, 1.3)
    this.pitchOver = s.fall === 'Buried the nose'

    const roll = dice(s.x, s.z, s.age, s.vx, s.rail)
    const spread = (low: number, high: number) => low + (high - low) * roll()
    const natural = Math.sign(s.rail) || o.spot.hand
    // Most falls follow the loaded rail. Some twist the other way.
    this.side = roll() < 0.8 ? natural : -natural
    this.seed = roll()
    this.luck = [roll(), roll(), roll()]
    this.leash = 2.1 + 0.9 * Number(o.big) + 0.5 * (s.length - 1)
    this.snapped = roll() < (o.big ? 0.22 : 0.05)
    // Where the energy goes depends on what ended the ride.
    const over = this.pitchOver || s.fall === 'Clipped the lip'
    const sideways = s.fall === 'Lost your rail'
    this.tumble = {
      pitch: over ? spread(5.2, 7.8) : spread(1.6, 5.4),
      yaw: spread(0.4, 2.9),
      roll: over ? spread(0.4, 2.6) : sideways ? spread(3.8, 6.6) : spread(2.2, 5.6),
    }
    this.deck = { pitch: -spread(2.6, 7), yaw: -spread(1.6, 5.4), roll: -spread(3, 8.2) }
    const kick = (this.pitchOver ? 1.4 : 2.35 + this.strength) * spread(0.78, 1.24)
    const shove = this.side * (sideways ? spread(0.6, 2.4) : spread(-0.8, 1.3))
    this.rider = {
      x,
      y: y + 0.8,
      z,
      vx: vx * spread(0.8, 1.02) + shove,
      vy: kick + clamp(s.vy, -1, 2),
      vz: vz * 0.88 + spread(0.9, 2.3),
    }
    this.board = {
      x,
      y,
      z,
      vx: vx * spread(0.48, 0.74) - o.spot.hand * spread(0.7, 2),
      vy: (3.5 + this.strength * 1.7) * spread(0.8, 1.22),
      vz: vz * 0.78 + spread(-0.4, 1.3),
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
  // The leash stretches, then yanks the board back toward the ankle.
  private tether(dt: number) {
    const { rider, board, leash, hold } = this
    const dx = rider.x - board.x,
      dz = rider.z - board.z
    const settle = hold ? smooth(0.3, 0.7, hold.time) : 0
    if (settle) {
      // Nobody sees the board from below. Let it settle beyond the swimmer,
      // clear of the lens, before they come up.
      const far = this.snapped ? 2.6 : 1
      const reach = this.side * far * (0.7 + 0.7 * this.seed)
      const beyond = far * (0.95 + 0.4 * this.luck[0])
      board.vx += settle * dt * (34 * (dx + reach) + 9 * (rider.vx - board.vx))
      board.vz += settle * dt * (34 * (dz - beyond) + 9 * (rider.vz - board.vz))
      return
    }
    if (this.snapped) return
    // The board floats while the rider is held under. Only pull it along.
    const length = Math.hypot(dx, dz, rider.y - board.y)
    const flat = Math.hypot(dx, dz)
    if (length < leash || flat < 0.01) return
    const pull = Math.min(150, (length - leash) * 70) * dt
    board.vx += (dx / length) * pull
    board.vz += (dz / length) * pull
  }
  advance(s: Simulation, dt: number) {
    this.elapsed += dt
    const { ocean: o, age } = s
    this.hold?.advance(this.sinceImpact, dt)
    this.tether(dt)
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
      // Once it lands, the board floats and follows the passing wave.
      if (!person && wet && this.elapsed - this.skip > 0.35) {
        p.y += (water + 0.04 - p.y) * (1 - Math.exp(-11 * dt))
        p.vy = 0
        continue
      }
      if (p.y > water + (person ? 0.14 : 0.04)) continue
      if (person) {
        this.impact = this.elapsed
        p.y = water + 0.14
        this.strength = clamp(this.strength * 0.7 + Math.abs(p.vy) * 0.075, 0.55, 1.45)
        this.hold = new HoldDown(
          o.c.height,
          this.strength,
          this.side,
          o.big,
          !!this.sharkDirection,
          this.luck,
        )
      } else {
        p.y = water + 0.04
        p.vy = wet ? 0 : Math.max(1.2, -p.vy * 0.36)
        if (!wet) this.skip = this.elapsed
      }
    }
  }
}
