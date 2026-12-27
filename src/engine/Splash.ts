import { clamp, smooth, type Ocean } from '../ocean/wave.ts'
import { Ripples } from '../ocean/Ripples.ts'
import { Flow, type Current } from './Flow.ts'
import { parts } from './Body.ts'
import { rotate, type Quat } from './LooseBoard.ts'
import type { RideFrame, Simulation } from './Simulation.ts'

const still: Current = { x: 0, y: 0, z: 0, depth: 0, churn: 0, air: 0 }

// Lets the board and the body push on the water around them.
export class Splash {
  readonly ripples = new Ripples()
  private flow?: Flow
  private age = 0
  private last?: { x: number; y: number; z: number; crash: boolean }
  private water = { ...still }
  reset() {
    this.last = undefined
    this.ripples.clear()
  }
  update(o: Ocean, s: Simulation, f: Readonly<RideFrame>) {
    const { ripples } = this
    if (this.flow?.ocean !== o) this.flow = new Flow(o, [0.31, 0.62, 0.87])
    const crash = s.crash
    const at = crash ? crash.rider : f
    const dt = f.age - this.age
    this.age = f.age
    if (!dt) return
    // Start afresh after a jump in time or place.
    if (!this.last || dt < 0 || dt > 0.25 || Math.hypot(at.x - this.last.x, at.z - this.last.z) > 9) {
      ripples.clear()
      this.last = { x: at.x, y: at.y, z: at.z, crash: !!crash }
      ripples.centre(at.x, at.z)
      return
    }
    const water = this.flow.at(at.x, o.surface(at.x, at.z, f.age) - 0.05, at.z, f.age, this.water)
    if (crash) this.fall(s, o, f.age, dt)
    else this.ride(f, s.length, o.c.height, dt)
    this.last = { x: at.x, y: at.y, z: at.z, crash: !!crash }
    ripples.advance(dt, water.x, water.z)
    ripples.centre(at.x, at.z)
  }
  // The hull presses its own weight of water aside. The faster it goes and the
  // harder the rail digs in, the more it throws.
  private ride(f: Readonly<RideFrame>, length: number, height: number, dt: number) {
    const { ripples, last, water } = this
    const contact = f.contact
    if (contact < 0.05) return
    const vx = (f.x - last!.x) / dt - water.x,
      vz = (f.z - last!.z) / dt - water.z
    const pace = Math.hypot(vx, vz)
    const quick = smooth(0.6, 9, pace)
    const load = 0.55 + 0.7 * Math.abs(f.carve) + 0.5 * f.slip + 1.6 * f.impact
    const c = Math.cos(f.yaw),
      n = Math.sin(f.yaw)
    const steps = clamp(Math.ceil((pace * dt) / 0.12), 1, 6)
    for (let i = 0; i < steps; i++) {
      const back = (i / steps) * dt
      const x = f.x - vx * back,
        z = f.z - vz * back
      // The working part of the hull is behind the middle, on the loaded rail.
      const rail = -0.2 * clamp(f.bank * 1.4 + f.carve * 0.4, -1, 1)
      for (const [along, across, share] of [
        [-0.5, rail, 1],
        [0.1, 0.6 * rail, 0.5],
      ]) {
        const l = along * length
        ripples.push(
          x + n * l + c * across,
          z + c * l - n * across,
          0.21,
          (share * contact * (7 + 30 * quick * load) * dt) / steps,
          (share * contact * quick * quick * load * 7.5 * dt) / steps,
        )
      }
    }
    // Hands pull water back on every paddle stroke.
    if (f.paddling > 0.05)
      for (const side of [1, -1]) {
        const phase = f.stroke + (side > 0 ? Math.PI : 0)
        const dip = Math.max(0, -Math.sin(phase)) * f.paddling
        const l = 0.23 + 0.46 * Math.cos(phase) + 0.2
        ripples.push(
          f.x + n * l + c * 0.41 * side,
          f.z + c * l - n * 0.41 * side,
          0.13,
          16 * dip * dt,
          2.2 * dip * dt,
        )
      }
  }
  // Every limb that goes through the surface leaves its own mark on it.
  private fall(s: Simulation, o: Ocean, age: number, dt: number) {
    const { ripples, water } = this
    const { body, plank } = s.crash!
    const dip = (x: number, y: number, z: number, vy: number, size: number, slip: number) => {
      const top = o.surface(x, z, age)
      const near = Math.exp(-(((top - y) / 0.22) ** 2))
      if (near < 0.03) return
      // Speed through the surface, which is moving itself.
      const rise = (o.surface(x, z, age + 0.03) - o.surface(x, z, age - 0.03)) / 0.06
      const hit = clamp(rise - vy, -7, 9)
      ripples.push(
        x,
        z,
        size,
        near * hit * 5 * dt,
        near * (0.9 * Math.abs(hit) + 0.22 * slip) * dt * 2.6,
      )
    }
    for (let i = 0; i < parts.length; i++) {
      const [x, y, z] = body.p[i],
        [vx, vy, vz] = body.v[i]
      dip(x, y, z, vy, 0.16, Math.hypot(vx - water.x, vz - water.z))
    }
    for (const l of [-0.7, 0, 0.7]) {
      const r = rotate(plank.turn as Quat, [0, 0, l * plank.half])
      const v = plank.speedAt([plank.p[0] + r[0], plank.p[1] + r[1], plank.p[2] + r[2]])
      dip(
        plank.p[0] + r[0],
        plank.p[1] + r[1],
        plank.p[2] + r[2],
        v[1],
        0.22,
        Math.hypot(v[0] - water.x, v[2] - water.z),
      )
    }
  }
}
