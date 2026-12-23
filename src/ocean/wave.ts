import { spot as cloud9, type Spot, type Conditions } from '../locations/cloud9.ts'
import { shallows } from '../locations/shallows.ts'
import { breaks, type BreakShape } from './breaks.ts'
export const clamp = (x: number, l = 0, h = 1) => Math.min(h, Math.max(l, x))
export function smooth(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
// Cross-section from shoreward trough through the inner wall, lip and outer back.
// Columns are horizontal & vertical positions in face heights at full curl,
// then corresponding points before pitching, and fractional lip aeration.
const knots = [
  [4, 0, 4, 0, 0],
  [2.4, -0.04, 2.4, 0.015, 0],
  [1.4, -0.085, 1.4, 0.11, 0],
  [0.86, -0.08, 0.95, 0.26, 0],
  [0.5, -0.04, 0.63, 0.43, 0],
  [0.22, 0.06, 0.43, 0.57, 0],
  [0.07, 0.205, 0.3, 0.666, 0],
  [0.022, 0.38, 0.21, 0.723, 0],
  [0.052, 0.58, 0.135, 0.765, 0],
  [0.155, 0.735, 0.07, 0.792, 0],
  [0.31, 0.817, 0.02, 0.8, 0.08],
  [0.49, 0.823, -0.02, 0.8, 0.18],
  [0.667, 0.743, -0.06, 0.799, 0.48],
  [0.78, 0.595, -0.11, 0.795, 0.76],
  [0.827, 0.395, -0.16, 0.79, 1],
  [0.84, 0.305, -0.21, 0.785, 1],
  [0.88, 0.394, -0.27, 0.775, 1],
  [0.865, 0.61, -0.35, 0.762, 0.9],
  [0.78, 0.79, -0.46, 0.74, 0.72],
  [0.61, 0.923, -0.58, 0.715, 0.49],
  [0.36, 0.98, -0.77, 0.68, 0.22],
  [0.07, 0.956, -1, 0.617, 0],
  [-0.36, 0.81, -1.32, 0.54, 0],
  [-1.16, 0.48, -1.85, 0.41, 0],
  [-2.5, 0.19, -2.65, 0.205, 0],
  [-4, 0.058, -4, 0.058, 0],
  [-6, 0, -6, 0, 0],
]
export function profile(u: number) {
  const i = Math.floor(u),
    f = u - i
  const at = (j: number) => knots[clamp(j, 0, knots.length - 1)]
  return at(i).map((b, k) => {
    const a = at(i - 1)[k],
      c = at(i + 1)[k],
      d = at(i + 2)[k]
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
  })
}
export class Ocean {
  anchor = 0
  c: Conditions
  spot: Spot
  readonly shape: BreakShape
  // Where this ride runs out of wave, and whether that is at the beach.
  private end = 0
  beached = false
  // Middle of the breaking stretch of coast. It keeps up with a long ride.
  bank = 0
  constructor(c: Conditions, spot: Spot = cloud9, shape = breaks[spot.id] ?? breaks.cloud9) {
    this.shape = shape
    this.spot = spot
    this.c = c
  }
  get big() {
    return this.c.height > 6
  }
  get speed() {
    if (this.big) {
      // Approximate breaking depth using H/d = 0.78. A short swell cannot
      // propagate faster than its deep-water phase velocity.
      return Math.min(Math.sqrt((9.81 * this.c.height) / 0.78), (9.81 * this.c.period) / (2 * Math.PI))
    }
    return 4.1 + 0.21 * this.c.period
  }
  // Where the wave starts to run out of water.
  get inside() {
    return Math.max(this.closes, this.end)
  }
  // Metres over which the wave loses its height on the way to the inside.
  get ease() {
    return Math.min(45, (this.inside - this.closes) / 2)
  }
  // First shallow section on the way in. A hollow wave pinches shut there.
  get closes() {
    // Give the largest faces enough room for the full drop and bottom turn.
    return (
      this.spot.inside + (this.big ? 1.35 * this.c.height : 0) + Math.max(0, this.c.height - 18) * 4.8
    )
  }
  get cycle() {
    // Leave room for the face and trough even at short custom periods.
    return Math.max(this.c.period, (7 * this.c.height) / this.speed)
  }
  get spacing() {
    return this.cycle * this.speed
  }
  get drift() {
    return clamp((((this.c.direction - this.spot.bearing + 540) % 360) - 180) * 0.003, -0.23, 0.23)
  }
  get peel() {
    if (this.big) {
      // A short swell moves in slowly, so it also peels more slowly.
      const pace = this.speed / Math.sqrt((9.81 * this.c.height) / 0.78)
      return this.spot.peel * Math.sqrt(this.c.height / 13) * pace ** 0.25 + this.drift * 1.5
    }
    // Shoaling water makes a reef break run faster. Sand bars even it out.
    const shoal = this.spot.type === 'Beach' ? 0.13 : 0.3
    return (
      this.spot.peel +
      0.32 * (this.c.height - 3) +
      this.drift * 2 -
      shoal * (this.c.tide - this.spot.conditions.tide)
    )
  }
  get curl() {
    if (this.big) return clamp(this.spot.power - this.c.tide * 0.025, 0.06, 0.26)
    // Offshore wind holds the lip up. An onshore wind crumbles it early.
    const crumble = 0.0085 * Math.max(0, this.onshore())
    return clamp(
      this.spot.power - this.c.tide * 0.09 + 0.04 - crumble,
      Math.min(0.72, this.spot.power) * (1 - Math.min(0.45, crumble)),
      1,
    )
  }
  get pitchSpan() {
    return Math.max(5.6, this.peel * Math.sqrt((1.6 * this.c.height) / 9.81) * this.shape.span)
  }
  get closeoutDistance() {
    return this.big || !this.shape.closeout ? 0 : this.pitchSpan * this.shape.closeout
  }
  // Seconds since the shallow section closed, negative on the way there.
  sinceClose(age: number) {
    return age - this.closes / this.speed
  }
  // Follow the peel from a takeoff to the beach, or to the end of the reef.
  run(start: { x: number; z: number }) {
    const { hand, reach } = this.spot
    this.beached = false
    const from = start.z - this.drift * start.x
    // A giant wave carries the board much farther after it breaks.
    const runup = this.big ? 26 : 7
    this.end = from
    // A short swell carries less energy and backs off sooner on a tall face.
    const limit = this.big
      ? Math.min(reach, from + this.speed * Math.min(16, 2.5 + 1.25 * this.c.period))
      : reach
    while (this.end < limit && !this.beached) {
      this.end += 1
      const x = start.x + (hand * this.peel * (this.end - from)) / this.speed
      this.beached = this.end + this.drift * x >= shallows(this.spot.id, x) - runup
    }
  }
  follow(x: number) {
    const past = this.spot.hand * x - 30
    if (past > 0)
      this.bank = this.spot.hand * Math.max(this.spot.hand * this.bank, (past * past) / (past + 20))
  }
  // Wind blowing toward the beach, in km/h.
  private onshore(c = this.c) {
    return c.wind * Math.cos(((c.windFrom - this.spot.bearing) * Math.PI) / 180)
  }
  // Extra roughness compared to a normal day at this break.
  get bump() {
    return Math.max(0, this.chop - this.chopFor(this.spot.conditions))
  }
  get chop() {
    return this.chopFor(this.c)
  }
  private chopFor(c: Conditions) {
    return 0.55 + 0.043 * (c.wind + 0.5 * this.onshore(c))
  }
  private breakAdvance(time: number) {
    const fast = smooth(0.13, 0.2, this.curl)
    return (0.65 - 0.12 * smooth(17, 24, this.c.height)) * smooth(0.18, 2.42 - 0.43 * fast, time)
  }
  section(x: number, age: number) {
    const center = age * this.speed
    const crest = center + this.drift * x + 0.38 * Math.sin(x * 0.118 + age * 0.47)
    // The inside reef bends the breaking line across the shoulder. Use
    // wave age, so the lip outruns a slow board even on a replay.
    const since = this.sinceClose(age)
    const closeout = this.closeoutDistance
    const closing = closeout * smooth(-4.3, -0.55, since)
    const pocket =
      this.anchor +
      this.spot.peak +
      this.spot.hand * (this.peel * (age + 6) + closing) +
      (closeout ? 0.55 : 1.2) * Math.sin(age + this.c.seed)
    const trail = (pocket - x) * this.spot.hand
    const { inside, ease } = this
    const life =
      smooth(this.spot.shelf - 36, this.spot.shelf, center) *
      (1 - smooth(inside + 0.3 * ease, inside + 0.3 * ease + 32, center))
    const zone = (1 - smooth(70, 155, Math.abs(x - this.bank))) * life
    // As a set hits the shelf, adjacent sections start breaking farther
    // along the crest. The phase depends on the wave, never on rider position.
    const fallTime = Math.sqrt((1.6 * this.c.height) / 9.81)
    const phase = trail / (this.peel * fallTime)
    const shape = this.shape
    const advance = this.big ? this.breakAdvance(age / fallTime) : 0
    // Each section feathers, pitches and lands on its own clock. The
    // irregularity is anchored to the bottom so gaps open as the peak peels.
    const release = this.big
      ? phase + advance * (1 - 0.5 * smooth(0, 0.58, phase))
      : 0.68 +
        trail / this.pitchSpan +
        shape.variation * (Math.sin(x * 0.31 + this.c.seed) + 0.4 * Math.sin(x * 0.71 - age * 0.44))
    // As the water shallows the lip still pitches, but the roof
    // pinches shut progressively closer to the opening.
    const pinch = closeout ? smooth(-3.35, -0.85, since) * (1 - smooth(1.5, 4, since)) : 0
    const breaking = !this.big
      ? release + pinch * smooth(0.08, 0.49, release) * 0.98
      : release +
        smooth(0.18, 0.83, release) *
          (0.046 * Math.sin(x * 0.39 - age * 1.24) + 0.021 * Math.cos(x * 0.92 + age * 1.9))
    // Next to the beach the whole line stands up and folds into foam.
    const dump = this.beached && ease > 0 ? smooth(inside, inside + 11, center) : 0
    const plunge = breaking + (Math.max(breaking, 1.32) - breaking) * dump
    const broken = (this.big ? smooth(0.8, 1.46, plunge) : smooth(0.99, 1.91, plunge)) * zone
    const base = smooth(-8, -1, trail) * this.curl
    // The face stays open beneath a faster, separately overturning lip.
    const pitch = (0.76 + this.curl * 0.47) * smooth(-0.24, 0.93, phase)
    const wall = base + (pitch - base) * smooth(0, 0.7, phase)
    const collapse = this.big ? smooth(0.97, 1.43, plunge) : smooth(1, 1.64, plunge)
    const hollow = smooth(0.48, 0.94, this.curl)
    const curl =
      zone *
      (this.big
        ? (wall + (0.89 - wall) * smooth(0.66, 0.94, plunge)) * (1 - collapse)
        : this.curl * smooth(closeout ? -0.17 : -0.51, 0.41, plunge) * (1 - collapse))
    const flight = clamp(plunge)
    const roll = this.big
      ? zone * (1 - collapse) * clamp(0.2 + (0.88 + this.curl * 0.64) * plunge, 0, 0.99)
      : curl + (1 - curl) * hollow * smooth(0, 0.59, plunge) * (1 - collapse) * zone * 0.42
    const fall = this.big
      ? flight * (1.11 * flight - 0.26) * (1 - collapse) * zone
      : roll * 0.91 * smooth(0.05, 0.91, flight)
    const reach = this.big ? 0 : shape.reach * roll
    const crown = this.big ? 0 : shape.thickness * roll
    const front = this.big
      ? 0.61 + 0.83 * clamp(plunge - 0.84, 0, 1.8)
      : 0.08 + (0.68 + shape.reach) * hollow + 0.76 * clamp(plunge - 0.95, 0, 2)
    const foamHeight = this.big
      ? zone * smooth(0.82, 1.13, plunge) * (0.39 - 0.23 * smooth(1.35, 3, plunge))
      : zone *
        smooth(0.92, 1.28, plunge) *
        (0.105 + 0.156 * hollow + shape.thickness * 0.54) *
        (1 - 0.67 * smooth(1.42, 3.4, plunge))
    // Broaden the crest undulations on tall faces. Keep in sync with sectionGLSL.
    const big = smooth(6, 8, this.c.height)
    const along = x / (1 + 3 * big)
    const scale =
      this.c.height *
      (0.92 +
        0.29 * big +
        0.055 * Math.sin(along * 0.31 + this.c.seed) +
        0.03 * Math.sin(along * 0.71 - age)) *
      (0.46 + 0.54 * zone) *
      (1 - (ease > 0 ? 0.4 * smooth(inside - ease, inside, center) : 0)) *
      (1 - smooth(inside + 0.3 * ease, inside + 0.3 * ease + 42, center))
    const h = scale * (1 - 0.7 * broken)
    return {
      crest,
      pocket,
      trail,
      curl,
      broken,
      h,
      width: scale,
      reach,
      crown,
      release,
      plunge,
      fall,
      zone,
      roll,
      front,
      foamHeight,
    }
  }
  point(x: number, age: number, u: number) {
    const { crest, h, width, curl, broken, fall, roll, front, foamHeight, reach, crown } = this.section(
      x,
      age,
    )
    const [z, y, b, a, foam] = profile(u)
    const fold = curl + (roll - curl) * (1 - smooth(-0.11, 0.2, b))
    const local = b + (z - b) * fold + reach * foam
    const p = crest + local * width
    const lip = 0.48 * roll - fall
    const back = crown * (1 - smooth(-0.42, -0.22, b)) * smooth(-1.32, -0.74, b)
    const roller =
      foamHeight * smooth(0.12, 0.56, b) * Math.exp(-(((local - front) / 0.48) ** 2)) * width
    return {
      z: p,
      y: (a + (y - a) * fold + lip * foam + back) * h + this.ripple(x, p, age) + roller + broken * 0.12,
      foam,
    }
  }
  // Match the dense part of the advancing wash in the water shader.
  // Spray can reach past this line without knocking the rider down.
  whitewater(section: ReturnType<Ocean['section']>, z: number) {
    const { crest, plunge, front, width, zone } = section
    const distance = (z - crest) / Math.max(width, 0.01) - front
    // A compact barrel remains rideable until the roof collapses behind the lip.
    const impact = this.big ? smooth(0.79, 1, plunge) : smooth(1.04, 1.32, plunge)
    return zone * impact * (1 - smooth(0.19, 0.62, distance))
  }
  ripple(x: number, z: number, t: number) {
    return (
      (0.043 * Math.sin(x * 0.72 + z * 0.62 - t * 1.36) +
        0.024 * Math.sin(z * 1.53 - x * 0.51 - t * 2.1) +
        0.013 * Math.sin(x * 2.42 + z * 1.83 + t * 2.73)) *
      this.chop
    )
  }
  // Intersect only the lower branch when the lip has folded back over the face.
  surface(x: number, z: number, age: number) {
    let a = 0,
      b = 26
    const s = this.section(x, age)
    if (Math.max(s.curl, s.roll) > 0.3 && z >= this.point(x, age, 7).z) b = 7
    else if (Math.max(s.curl, s.roll) > 0.3) a = 20
    for (let i = 0; i < 11; i++) {
      const u = (a + b) / 2
      const [folded, , rest, , foam] = profile(u)
      const fold = s.curl + (s.roll - s.curl) * (1 - smooth(-0.11, 0.2, rest))
      if (s.crest + (rest + (folded - rest) * fold + s.reach * foam) * s.width > z) a = u
      else b = u
    }
    return this.point(x, age, (a + b) / 2).y
  }
}
