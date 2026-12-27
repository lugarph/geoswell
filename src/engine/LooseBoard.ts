import type { Current, Flow } from './Flow.ts'
import { add, cross, dot, type Body, type Vec, at, parts } from './Body.ts'
import { clamp } from '../ocean/wave.ts'

export type Quat = [number, number, number, number]
// Same order as the renderer: yaw, then pitch, then bank.
export function turnOf(pitch: number, yaw: number, bank: number): Quat {
  const [a, b, c] = [pitch / 2, yaw / 2, bank / 2]
  const [sx, sy, sz] = [Math.sin(a), Math.sin(b), Math.sin(c)]
  const [cx, cy, cz] = [Math.cos(a), Math.cos(b), Math.cos(c)]
  return [
    sx * cy * cz + cx * sy * sz,
    cx * sy * cz - sx * cy * sz,
    cx * cy * sz - sx * sy * cz,
    cx * cy * cz + sx * sy * sz,
  ]
}
export function rotate([x, y, z, w]: Quat, v: Vec): Vec {
  const t = cross([x, y, z], v)
  t[0] *= 2
  t[1] *= 2
  t[2] *= 2
  return add(add(v, t, w), cross([x, y, z], t))
}
const back = ([x, y, z, w]: Quat): Quat => [-x, -y, -z, w]
const wash: Current = { x: 0, y: 0, z: 0, depth: 0, churn: 0, air: 0 }

// A surfboard on its own: a stiff, light, very buoyant plank.
export class LooseBoard {
  p: Vec
  v: Vec
  turn: Quat
  spin: Vec
  readonly mass = 3.6
  readonly half: number
  wet = 0
  // Closing speed when it last slapped the water.
  slap = 0
  private spots: Vec[]
  private inertia: Vec
  constructor(p: Vec, v: Vec, turn: Quat, spin: Vec, length: number) {
    this.p = p
    this.v = v
    this.turn = turn
    this.spin = spin
    const l = (this.half = 0.92 * length)
    this.spots = [
      [0, 0.03, l],
      [0, 0, -l],
      [0.2, 0, 0.45 * l],
      [-0.2, 0, 0.45 * l],
      [0.2, 0, -0.5 * l],
      [-0.2, 0, -0.5 * l],
    ]
    this.inertia = [0.42 * l * l, 0.42 * l * l + 0.03, 0.045]
  }
  get plug(): Vec {
    return add(this.p, rotate(this.turn, [0, 0.05, -0.945 * this.half]))
  }
  // Push at a point on the board with a change of momentum.
  push(point: Vec, impulse: Vec) {
    this.v = add(this.v, impulse, 1 / this.mass)
    const r = add(point, this.p, -1)
    const t = rotate(back(this.turn), cross(r, impulse))
    for (let i = 0; i < 3; i++) t[i] /= this.mass * this.inertia[i]
    this.spin = add(this.spin, rotate(this.turn, t))
  }
  speedAt(point: Vec): Vec {
    return add(this.v, cross(this.spin, add(point, this.p, -1)))
  }
  move(flow: Flow, age: number, dt: number) {
    this.v[1] -= 9.81 * dt
    const deck = rotate(this.turn, [0, 1, 0])
    const share = this.mass / this.spots.length
    let wet = 0,
      slap = 0
    for (const spot of this.spots) {
      const at = add(this.p, rotate(this.turn, spot))
      flow.at(at[0], at[1], at[2], age, wash)
      const under = clamp(wash.depth / 0.1 + 0.4)
      if (!under) continue
      wet += under / this.spots.length
      const rel: Vec = add([wash.x, wash.y, wash.z], this.speedAt(at), -1)
      // It slides along its length and width but slaps down flat.
      const flat = dot(rel, deck)
      slap = Math.max(slap, Math.abs(flat) * under)
      const grip = 1 - Math.exp(-26 * under * dt)
      const slide = 1 - Math.exp(-(0.5 + 1.6 * wash.churn) * under * dt)
      const force = add([0, 0, 0], rel, slide)
      const lift = 9.81 * 6.5 * under * (1 - wash.air) * dt
      force[1] += Math.min(lift, Math.max(0, 9.81 * dt + 3 - this.v[1] + wash.y))
      this.push(at, add([0, 0, 0], add(force, deck, flat * (grip - slide)), share))
    }
    this.slap = this.wet ? 0 : slap
    this.wet = wet
    for (let i = 0; i < 3; i++) this.spin[i] = clamp(this.spin[i] * (1 - 0.35 * dt), -14, 14)
    this.p = add(this.p, this.v, dt)
    const [x, y, z, w] = this.turn
    const [a, b, c] = this.spin
    const h = dt / 2
    const q: Quat = [
      x + h * (a * w + b * z - c * y),
      y + h * (b * w + c * x - a * z),
      z + h * (c * w + a * y - b * x),
      w - h * (a * x + b * y + c * z),
    ]
    const l = Math.hypot(...q)
    this.turn = [q[0] / l, q[1] / l, q[2] / l, q[3] / l]
  }
  // Keep arms, legs and head out of the board. The lighter board gives way.
  meet(body: Body) {
    let hit = 0
    for (let i = 0; i < parts.length; i++) {
      const p = body.p[i]
      const r = add(p, this.p, -1)
      if (Math.abs(r[0]) + Math.abs(r[1]) + Math.abs(r[2]) > 2.4 * this.half) continue
      const q = rotate(back(this.turn), r)
      const width = 0.24 * Math.sqrt(Math.max(0, 1 - (q[2] / this.half) ** 2))
      const size = i === at.head ? 0.13 : 0.075
      const gap = size + 0.035 - Math.abs(q[1])
      if (Math.abs(q[0]) > width || gap <= 0) continue
      const normal = rotate(this.turn, [0, q[1] < 0 ? -1 : 1, 0])
      const closing = dot(add(body.v[i], this.speedAt(p), -1), normal)
      const j = this.mass * 0.5 * (Math.max(0, -closing) + Math.min(2, 12 * gap))
      this.push(p, add([0, 0, 0], normal, -j))
      body.v[i] = add(body.v[i], normal, j / 12)
      hit = Math.max(hit, -closing)
    }
    return hit
  }
}

// The leash as a chain of light points. Each one falls, drifts with the water
// and is pulled along by its neighbours.
export class Cord {
  readonly p: Vec[]
  private last: Vec[]
  private link: number
  constructor(a: Vec, b: Vec, length: number, points = 9) {
    this.link = length / (points - 1)
    this.p = Array.from({ length: points }, (_, i) => add(a, add(b, a, -1), i / (points - 1)))
    this.last = this.p.map((p): Vec => [...p])
  }
  // Leave the far end out once the leash has parted.
  move(flow: Flow, age: number, dt: number, near: Vec, far?: Vec) {
    const { p, last } = this
    const end = p.length - 1
    for (let i = 1; i <= end; i++) {
      const q = p[i],
        o = last[i]
      flow.at(q[0], q[1], q[2], age, wash)
      const wet = clamp(wash.depth / 0.1 + 0.5)
      const k = 1 - Math.exp(-(0.4 + 7 * wet) * dt)
      const water = [wash.x, wash.y, wash.z]
      for (let n = 0; n < 3; n++) {
        const v = clamp((q[n] - o[n]) / dt, -30, 30)
        o[n] = q[n]
        q[n] += (v + ((wet ? water[n] : 0) - v) * k - (n === 1 ? 9.81 * (1 - 0.92 * wet) * dt : 0)) * dt
      }
    }
    for (let pass = 0; pass < 8; pass++) {
      p[0] = [...near]
      if (far) p[end] = [...far]
      for (let i = 0; i < end; i++) {
        const line = add(p[i + 1], p[i], -1)
        const l = Math.hypot(...line)
        if (l <= this.link) continue
        const k = (l - this.link) / l
        const fixed = i === 0 ? 1 : far && i + 1 === end ? 0 : 0.5
        p[i] = add(p[i], line, k * (1 - fixed))
        p[i + 1] = add(p[i + 1], line, -k * fixed)
      }
    }
  }
}
