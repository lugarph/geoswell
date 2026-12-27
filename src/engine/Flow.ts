import { clamp, smooth, type Ocean } from '../ocean/wave.ts'

// How the water moves at one point, in metres per second in the world frame.
export type Current = {
  x: number
  y: number
  z: number
  // Height of the water above this point. Negative in the air.
  depth: number
  // How churned up it is, and how much of it is air, from 0 to 1.
  churn: number
  air: number
}

// Water velocity under a breaking wave. The body and the loose board only ever
// feel this field, their weight and each other.
export class Flow {
  readonly ocean: Ocean
  private phase: number[]
  // Still water depth where the wave is breaking.
  readonly bed: number
  constructor(ocean: Ocean, luck: number[]) {
    this.ocean = ocean
    this.phase = luck.map((n) => n * 2 * Math.PI)
    const h = ocean.c.height
    this.bed = ocean.big ? h / 0.78 : Math.max(1.75, 1.05 * h)
  }
  at(x: number, y: number, z: number, age: number, out: Current) {
    const o = this.ocean
    const e = 0.03
    const s = o.section(x, age)
    const top = o.surface(x, z, age)
    const depth = top - y
    out.depth = depth
    // A wave passes its shape along at speed c while the water itself mostly
    // moves up its front, forward at the crest and down its back.
    const c = o.speed
    const lift = clamp((o.surface(x, z, age + e) - o.surface(x, z, age - e)) / (2 * e), -9, 9)
    const below = Math.max(0, depth)
    const fade = Math.exp((-1.5 * below) / Math.max(1.2, s.width))
    out.x = o.spot.hand * 0.4 * Math.max(0, lift) * s.curl
    out.y = lift * fade
    out.z = ((c * Math.max(0, top)) / (Math.max(0, top) + this.bed)) * (0.4 + 0.6 * fade)
    out.churn = out.air = 0

    // The lip is a sheet of falling water. It hits before it lands.
    if (s.roll > 0.45 && s.broken < 0.9) {
      const lip = o.point(x, age, 15)
      const r = Math.hypot(z - lip.z, (y - lip.y) * 0.8) / (0.16 * s.width + 0.2)
      if (r < 1.6) {
        const last = o.point(x, age - e, 15)
        const jet = Math.exp(-r * r) * smooth(0.45, 0.7, s.roll)
        out.x *= 1 - jet
        out.y += ((lip.y - last.y) / e - out.y) * jet
        out.z += ((lip.z - last.z) / e - out.z) * jet
        out.depth = Math.max(depth, 0.5 * jet)
        out.churn = 0.6 * jet
        out.air = 0.3 * jet
      }
    }

    // Behind the falling lip a bore rolls toward the beach. Its front draws
    // water down, its back throws it up, and the foam takes time to settle.
    const foam = o.whitewater(s, z)
    if (foam < 0.01) return out
    const size = Math.max(0.35 * o.c.height, s.h * 0.5 + s.foamHeight * s.width) + 0.35
    const front = s.crest + s.front * s.width
    const behind = Math.max(0, front - z)
    const settle = (o.big ? 1.25 : 0.62) + 0.04 * o.c.height
    const churn = foam * Math.exp(-behind / (c * settle)) * Math.exp(-((below / (1.5 * size)) ** 2))
    const dz = z - (front - 0.75 * size)
    const dy = y - (top - 0.75 * size)
    const spin = ((0.8 * c) / size) * Math.exp(-(dz * dz + dy * dy) / (2.6 * size * size))
    // Eddies about half as wide as the roller tear at each limb differently.
    const k = 2.1 / size,
      w = (0.7 * c) / size
    const [a, b, d] = this.phase
    const gust = 0.34 * c * churn
    const near = Math.exp(-below / size)
    // The roller also drags water along the crest, one way or the other.
    out.x +=
      gust *
      (1.1 * Math.sin(a + 2 * d) +
        Math.sin(k * y + w * age + a) +
        0.7 * Math.sin(1.7 * k * z - 1.3 * w * age + b))
    out.y +=
      foam * -spin * dz +
      gust * (Math.sin(k * z - w * age + d) + 0.6 * Math.cos(1.9 * k * x + w * age + a))
    out.z +=
      foam * spin * dy +
      gust * (Math.sin(k * x + 1.2 * w * age + b) + 0.6 * Math.cos(1.6 * k * y - w * age + d)) +
      (0.78 * c - out.z) * churn * near
    // Water at the surface has to stay there, so nothing is thrown out of it.
    const skin = Math.exp(-below / (0.45 * size))
    out.y += (lift * clamp(1 - out.z / c, -1, 1) - out.y) * skin
    out.churn = Math.max(out.churn, churn)
    out.air = Math.max(out.air, 0.46 * churn * (0.4 + 0.6 * near))
    return out
  }
}
