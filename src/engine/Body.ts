import type { Current, Flow } from './Flow.ts'
import { clamp } from '../ocean/wave.ts'

export type Vec = [number, number, number]
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]]
export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const unit = (a: Vec): Vec => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

// Points of the body, in the rest pose of public/rider.glb. The left side is
// +x. Each has a mass in kg and floats when its last number is above 1.
const points = {
  hipL: [0.1098, 0.1152, -0.0038, 8, 1.03],
  hipR: [-0.1098, 0.1152, -0.0038, 8, 1.03],
  belly: [0, 0.16, 0.12, 6, 1.03],
  spine: [0, 0.2085, -0.0253, 9, 1.05],
  chest: [0, 0.46, 0.13, 8, 1.24],
  shoulderL: [0.1882, 0.5815, 0.0214, 5.5, 1.12],
  shoulderR: [-0.1882, 0.5815, 0.0214, 5.5, 1.12],
  neck: [0, 0.6864, 0.015, 3, 1.05],
  head: [0, 0.9, 0.05, 4.5, 1.03],
  kneeL: [0.1525, -0.3109, 0.0308, 5, 1.0],
  kneeR: [-0.1525, -0.3109, 0.0308, 5, 1.0],
  ankleL: [0.1964, -0.7458, 0.0189, 2.4, 0.97],
  ankleR: [-0.1964, -0.7458, 0.0189, 2.4, 0.97],
  toeL: [0.215, -0.805, 0.14, 0.8, 0.97],
  toeR: [-0.215, -0.805, 0.14, 0.8, 0.97],
  elbowL: [0.3553, 0.3899, 0.0192, 1.8, 0.97],
  elbowR: [-0.3553, 0.3899, 0.0192, 1.8, 0.97],
  handL: [0.4882, 0.2634, 0.2068, 1.2, 0.97],
  handR: [-0.4882, 0.2634, 0.2068, 1.2, 0.97],
} as const
export type Part = keyof typeof points
export const parts = Object.keys(points) as Part[]
export const at = Object.fromEntries(parts.map((p, i) => [p, i])) as Record<Part, number>
const data = parts.map((p) => points[p])
export const rest = data.map(([x, y, z]): Vec => [x, y, z])
const inverse = data.map((d) => 1 / d[3])
const mass = data.reduce((sum, d) => sum + d[3], 0)
const pairs: [number, number, number][] = []
const span = (a: Part, b: Part) => Math.hypot(...sub(rest[at[a]], rest[at[b]]))
function bones(...list: string[]) {
  for (const s of list) {
    const [a, b] = s.split(' ') as [Part, Part]
    pairs.push([at[a], at[b], span(a, b)])
  }
}
export const sides = ['L', 'R'] as const
bones('hipL hipR', 'hipL spine', 'hipR spine', 'hipL belly', 'hipR belly', 'spine belly')
bones('shoulderL shoulderR', 'shoulderL spine', 'shoulderR spine', 'shoulderL neck', 'shoulderR neck')
bones('spine neck', 'chest spine', 'chest neck', 'chest shoulderL', 'chest shoulderR', 'neck head')
for (const s of sides)
  bones(
    `hip${s} knee${s}`,
    `knee${s} ankle${s}`,
    `ankle${s} toe${s}`,
    `shoulder${s} elbow${s}`,
    `elbow${s} hand${s}`,
  )
// How close and how far apart two points may get. Joints stop at these.
const limits: [number, number, number, number][] = []
function limit(a: string, b: string, low: number, high: number) {
  limits.push([at[a as Part], at[b as Part], low, high])
}
limit('belly', 'chest', 0.17, 0.37)
limit('head', 'chest', 0.33, 0.55)
limit('head', 'shoulderL', 0.27, 0.45)
limit('head', 'shoulderR', 0.27, 0.45)
limit('kneeL', 'kneeR', 0.12, 1.1)
limit('ankleL', 'ankleR', 0.1, 1.5)
for (const [s, other] of [
  ['L', 'R'],
  ['R', 'L'],
]) {
  limit(`hip${s}`, `shoulder${s}`, 0.3, 0.54)
  limit(`hip${s}`, `shoulder${other}`, 0.35, 0.64)
  limit(`hip${s}`, `ankle${s}`, 0.3, 0.862)
  limit(`shoulder${s}`, `hand${s}`, 0.16, 0.47)
  limit(`knee${s}`, `toe${s}`, 0.38, 0.55)
  limit(`knee${s}`, 'chest', 0.2, 2)
  for (const p of ['chest', 'spine', 'belly', 'head', `hip${s}`]) {
    limit(`hand${s}`, p, 0.17, 2)
    limit(`elbow${s}`, p, 0.13, 2)
  }
}

const current: Current = { x: 0, y: 0, z: 0, depth: 0, churn: 0, air: 0 }

// A body made of linked points, moved by weight, water and its own muscles.
export class Body {
  readonly p = rest.map((r): Vec => [...r])
  readonly v = rest.map((): Vec => [0, 0, 0])
  private from = rest.map((): Vec => [0, 0, 0])
  private before = rest.map((): Vec => [0, 0, 0])
  private flow = rest.map(() => ({ ...current }))
  // Average churn around the body, and how much of it is under water.
  churn = 0
  wet = 0
  // Muscle effort: curled up for protection, reaching out, or swimming up.
  curl = 0
  brace = 0
  swim = 0
  rise = 0
  stroke = 0

  part(name: Part) {
    return this.p[at[name]]
  }
  centre(of: Vec[] = this.p): Vec {
    let c: Vec = [0, 0, 0]
    for (let i = 0; i < of.length; i++) c = add(c, of[i], data[i][3] / mass)
    return c
  }
  // Angular velocity of the whole body, from its angular momentum.
  whirl(): Vec {
    const c = this.centre(),
      v = this.centre(this.v)
    let l: Vec = [0, 0, 0],
      inertia = 0
    for (let i = 0; i < this.p.length; i++) {
      const r = sub(this.p[i], c)
      l = add(l, cross(r, sub(this.v[i], v)), data[i][3])
      inertia += data[i][3] * dot(r, r)
    }
    return add([0, 0, 0], l, 1.5 / inertia)
  }
  // Directions of the pelvis or the chest: left, up and forward.
  frame(part: 'pelvis' | 'chest', p = this.p): [Vec, Vec, Vec] {
    const [l, r, low, high] =
      part === 'chest'
        ? [p[at.shoulderL], p[at.shoulderR], p[at.spine], p[at.neck]]
        : [p[at.hipL], p[at.hipR], add(p[at.hipL], sub(p[at.hipR], p[at.hipL]), 0.5), p[at.spine]]
    const x = unit(sub(l, r))
    // The spine sits a little behind the hips.
    const rough = sub(high, low)
    let z = unit(cross(x, rough))
    let y = cross(z, x)
    if (part === 'pelvis') {
      const tilt = Math.atan2(0.0215, 0.0933)
      const back: Vec = add(add([0, 0, 0], y, Math.cos(tilt)), z, Math.sin(tilt))
      z = unit(cross(x, back))
      y = cross(z, x)
    }
    return [x, y, z]
  }
  private pull(a: number, b: number, length: number, stiff = 1) {
    const p = this.p[a],
      q = this.p[b]
    const dx = q[0] - p[0],
      dy = q[1] - p[1],
      dz = q[2] - p[2]
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6
    const k = (stiff * (d - length)) / (d * (inverse[a] + inverse[b]))
    const ka = k * inverse[a],
      kb = k * inverse[b]
    p[0] += dx * ka
    p[1] += dy * ka
    p[2] += dz * ka
    q[0] -= dx * kb
    q[1] -= dy * kb
    q[2] -= dz * kb
  }
  // Slide one point along a direction and the others the opposite way.
  private shift(i: number, dir: Vec, by: number, ...others: number[]) {
    const share = 1 / others.length
    let total = inverse[i]
    for (const o of others) total += inverse[o] * share * share
    const k = by / total
    this.p[i] = add(this.p[i], dir, k * inverse[i])
    for (const o of others) this.p[o] = add(this.p[o], dir, -k * inverse[o] * share)
  }
  private links() {
    for (const [a, b, l] of pairs) this.pull(a, b, l)
  }
  private joints() {
    const { p } = this
    for (const [a, b, low, high] of limits) {
      const d = Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1], p[a][2] - p[b][2])
      if (d < low) this.pull(a, b, low, 0.7)
      else if (d > high) this.pull(a, b, high, 0.7)
    }
    const [px, , pz] = this.frame('pelvis')
    const [cx, , cz] = this.frame('chest')
    for (const s of sides) {
      const out = s === 'L' ? 1 : -1
      const hip = at[`hip${s}`],
        knee = at[`knee${s}`],
        ankle = at[`ankle${s}`]
      const shoulder = at[`shoulder${s}`],
        elbow = at[`elbow${s}`],
        hand = at[`hand${s}`]
      // Knees and elbows are hinges. They only fold one way.
      const leg = unit(cross(sub(p[ankle], p[hip]), px))
      const bend = dot(sub(add(p[knee], p[hip], -0.5), add([0, 0, 0], p[ankle], 0.5)), leg)
      if (bend < 0.01) this.shift(knee, leg, 0.6 * (0.01 - bend), hip, ankle)
      const arm = unit(cross(sub(p[hand], p[shoulder]), cx))
      const fold = dot(sub(add(p[elbow], p[shoulder], -0.5), add([0, 0, 0], p[hand], 0.5)), arm)
      if (fold > 0) this.shift(elbow, arm, -0.4 * fold, shoulder, hand)
      // A thigh swings forward freely, but hardly back or across.
      const thigh = sub(p[knee], p[hip])
      const back = dot(thigh, pz) + 0.17
      if (back < 0) this.shift(knee, pz, -0.6 * back, hip)
      const wide = out * dot(thigh, px)
      if (wide > 0.3) this.shift(knee, px, -0.5 * out * (wide - 0.3), hip)
      if (wide < -0.05) this.shift(knee, px, 0.5 * out * (-0.05 - wide), hip)
      const reach = dot(sub(p[elbow], p[shoulder]), cz) + 0.15
      if (reach < 0) this.shift(elbow, cz, -0.5 * reach, shoulder)
    }
  }
  // Springs from the muscles, much weaker than the water.
  private tone(dt: number) {
    const { curl, brace, swim, p } = this
    const pull = (a: Part, b: Part, l: number, k: number) => k && this.pull(at[a], at[b], l, k * dt)
    for (const s of sides) {
      const phase = this.stroke + (s === 'L' ? 0 : Math.PI)
      const beat = Math.sin(phase)
      // Knees up and arms over the face in the wash.
      pull(`knee${s}`, 'chest', 0.36, 5 * curl)
      pull(`hip${s}`, `ankle${s}`, 0.5, 4 * curl + 1.2 * brace)
      pull(`hand${s}`, 'head', 0.24, 5 * curl)
      // In the air, arms go out for balance.
      pull(`shoulder${s}`, `hand${s}`, 0.44, 2.5 * brace)
      // Swimming: reach for the surface, pull down, kick.
      // At the surface the hands scull out to the sides instead.
      const deep = clamp(1.4 * this.rise)
      pull(`shoulder${s}`, `hand${s}`, 0.42, 6 * swim)
      pull(`hand${s}`, 'head', 0.42 + 0.22 * beat, 6 * swim * deep)
      pull(`hand${s}`, 'belly', 0.52 + 0.05 * beat, 6 * swim * (1 - deep))
      pull(`hip${s}`, `ankle${s}`, 0.79 + 0.05 * beat, 9 * swim)
      pull(`knee${s}`, 'chest', 0.76 + 0.05 * beat, 9 * swim)
    }
    pull('belly', 'chest', 0.23, 4 * curl)
    pull('belly', 'chest', 0.32, 3 * swim)
    pull('head', 'chest', 0.42, 3 * swim + 2 * brace)
    if (swim > 0) {
      // Turn the head up toward the light.
      const up = 3.4 * swim * this.wet * dt * dt
      p[at.head][1] += 9 * up
      p[at.neck][1] += 7 * up
      for (const s of sides) p[at[`ankle${s}`]][1] -= 8 * up
    }
  }
  // Read the water once a tick. It changes far more slowly than the limbs.
  feel(flow: Flow, age: number) {
    let churn = 0,
      wet = 0
    for (let i = 0; i < this.p.length; i++) {
      const [x, y, z] = this.p[i]
      const f = flow.at(x, y, z, age, this.flow[i])
      const under = clamp(f.depth / 0.2 + 0.5)
      churn += (f.churn * under * data[i][3]) / mass
      wet += (under * data[i][3]) / mass
    }
    this.churn = churn
    this.wet = wet
  }
  // Move by one small step. Hold is extra weight that keeps the body down.
  move(dt: number, bed: number, hold = 0) {
    const { p, v, from } = this
    for (let i = 0; i < p.length; i++) {
      const f = this.flow[i],
        q = v[i]
      const under = clamp(f.depth / 0.2 + 0.5)
      const wash = under * (1 - f.air)
      // Foam is part air, so it carries less weight than green water.
      q[1] += 9.81 * (wash * (data[i][4] - hold) - 1) * dt
      if (this.rise && under > 0) q[1] += 3.3 * this.rise * under * dt
      const dx = f.x - q[0],
        dy = f.y - q[1],
        dz = f.z - q[2]
      // Thin limbs feel more drag for their weight than the trunk.
      const drag = (data[i][3] > 4 ? 1.7 : 3) * wash
      const k = 1 - Math.exp(-(0.5 * wash + drag * Math.sqrt(dx * dx + dy * dy + dz * dz)) * dt)
      q[0] += dx * k
      q[1] += dy * k
      q[2] += dz * k
      for (let n = 0; n < 3; n++) {
        from[i][n] = p[i][n]
        p[i][n] += q[n] * dt
      }
      f.depth -= q[1] * dt
    }
    this.tone(dt)
    for (let n = 0; n < 3; n++) this.links()
    // A joint that reaches its limit stops. Moving the last position along
    // with it keeps the correction from flinging the limb away again.
    for (let i = 0; i < p.length; i++) for (let n = 0; n < 3; n++) this.before[i][n] = p[i][n]
    this.joints()
    for (let i = 0; i < p.length; i++)
      for (let n = 0; n < 3; n++) from[i][n] += 0.88 * (p[i][n] - this.before[i][n])
    for (let n = 0; n < 2; n++) this.links()
    for (let i = 0; i < p.length; i++) {
      // Scrape along the bottom instead of passing through it.
      if (p[i][1] < 0.1 - bed) {
        p[i][1] = 0.1 - bed
        from[i][0] += 0.12 * (p[i][0] - from[i][0])
        from[i][2] += 0.12 * (p[i][2] - from[i][2])
      }
      for (let n = 0; n < 3; n++) v[i][n] = clamp((p[i][n] - from[i][n]) / dt, -28, 28)
    }
  }
}
