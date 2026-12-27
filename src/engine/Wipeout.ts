import type { Simulation } from './Simulation.ts'
import { Body, add, at, dot, parts, rest, sides, sub, unit, type Part, type Vec } from './Body.ts'
import { Flow } from './Flow.ts'
import { Cord, LooseBoard, rotate, turnOf, type Quat } from './LooseBoard.ts'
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

const substeps = 3
// The lens goes under with the hips, a little below the surface.
const lens = 0.5

// What the water is doing to a held-down surfer. Every number is measured from
// the body in the wave. Nothing here decides how deep or how long it goes.
export class HoldDown {
  readonly big: boolean
  readonly side: number
  readonly luck: number[]
  readonly stay: number
  time = 0
  // Hips below the surface, in metres.
  depth = 0
  maxDepth = 0
  // Radians the body has turned over so far.
  spin = 0
  // Strength of the churn around the body, from 0 to 1.
  force = 1
  // How far the surfer has come back under control.
  recovery = 0
  // When the lens went under and came back up, or -1.
  sank = -1
  rose = -1
  dives = 1
  urge = 0
  private climb = 0
  constructor(big: boolean, side: number, luck: number[], stay = 0) {
    this.big = big
    this.side = side
    this.luck = luck
    this.stay = stay
  }
  get submerged() {
    return this.sank >= 0 && this.rose < 0
  }
  // Time under water, once it is over.
  get duration() {
    return this.rose < 0 ? this.time : this.rose
  }
  get surfaceTime() {
    if (this.rose >= 0) return this.time - this.rose
    // Only a surfer on the way up is about to come out.
    const up = this.climb > 0.4 && this.depth > 0.15 && this.recovery > 0.3
    return up ? -Math.max(0.03, this.depth - 0.3) / this.climb : -1
  }
  // Seconds from the nearer of the two waterline crossings, above zero under
  // water. Bobbing around close to the surface is not a crossing.
  get lensDepthTime() {
    if (this.rose >= 0) return this.rose > this.sank ? -this.surfaceTime : -1
    if (this.sank >= 0) return Math.min(this.time - this.sank, -this.surfaceTime)
    return this.climb < -0.5 ? Math.max(0.02, lens - this.depth) / this.climb : -1
  }
  // Seen is whether the fall has been on screen for long enough. Coming is
  // whether the foam has yet to reach the surfer.
  advance(body: Body, depth: number, dt: number, seen: boolean, coming: boolean) {
    this.time += dt
    this.climb += ((this.depth - depth) / dt - this.climb) * Math.min(1, 9 * dt)
    this.depth = depth
    this.maxDepth = Math.max(this.maxDepth, depth)
    this.force += (clamp(1.5 * body.churn) - this.force) * Math.min(1, 7 * dt)
    this.spin += Math.min(7, Math.hypot(...body.whirl())) * dt
    // A surfer goes limp in the wash and swims once it lets go. Whoever is
    // still under after a few seconds fights harder for air.
    const calm = 1 - smooth(0.12, 0.5, this.force)
    const urge = (this.urge = smooth(this.big ? 3 : 1.3, this.big ? 4.6 : 2.4, this.time))
    const wait = coming && this.time < 3.2
    const free =
      this.time > this.stay && !wait ? Math.max(calm * smooth(0.35, 0.8, this.time), urge) : 0
    this.recovery = clamp(this.recovery + dt * (free > 0.3 ? 2.1 * free : -0.8))
    // Treading water at the same depth does not count.
    if (this.sank < 0 && depth > lens && seen && this.recovery < 0.4) this.sank = this.time
    // The wave can suck a surfer back under who had already come up.
    if (this.rose >= 0 && depth > 1) {
      this.sank = this.time
      this.rose = -1
      this.dives++
    }
    const above = body.part('head')[1] - body.part('hipL')[1] > 0.25 && depth < 0.72
    // Heavy foam throws a surfer about near the top without letting go.
    const tossed = !this.big || this.recovery > 0.6
    const out = this.time - this.sank > 0.5 && this.recovery > 0.6 && (above || depth < 0.3)
    if (this.submerged && this.time > this.stay && (out || (tossed && depth < 0.14)))
      this.rose = this.time
    // Shallow falls can end without the lens ever going under.
    if (this.sank < 0 && this.time > 1.4 && this.recovery === 1) this.sank = this.rose = this.time
  }
}

// How a surfer stands just before falling: board space, +z nose, +x toes.
function crouch(bend: number): Vec[] {
  const p = rest.map((): Vec => [0, 0, 0])
  const place = (centre: Vec, turn: Quat, from: Vec, names: Part[]) => {
    for (const n of names) p[at[n]] = add(centre, rotate(turn, sub(rest[at[n]], from)))
  }
  const hips: Vec = [-0.05 - 0.09 * bend, 0.89 - 0.34 * bend, -0.1]
  const pelvis = turnOf(0.18, 1.24, 0)
  place(hips, pelvis, [0, 0.115, -0.004], ['hipL', 'hipR', 'belly', 'spine'])
  const trunk: Part[] = ['chest', 'shoulderL', 'shoulderR', 'neck', 'head']
  place(p[at.spine], turnOf(0.18 + 0.6 * bend, 0.9, 0), rest[at.spine], trunk)
  // The left foot is over the fins, the right one leads.
  p[at.ankleL] = [-0.028, 0.11, -0.411]
  p[at.ankleR] = [0.028, 0.11, 0.277]
  p[at.toeL] = [0.1, 0.05, -0.38]
  p[at.toeR] = [0.15, 0.05, 0.32]
  p[at.handL] = add(p[at.shoulderL], [0.19, -0.29, -0.26])
  p[at.handR] = add(p[at.shoulderR], [-0.05, -0.17, 0.37])
  for (const s of sides) {
    const middle = (a: Part, b: Part) => add(add([0, 0, 0], p[at[a]], 0.5), p[at[b]], 0.5)
    p[at[`knee${s}`]] = add(middle(`hip${s}`, `ankle${s}`), [0.24, 0.05, 0])
    p[at[`elbow${s}`]] = add(middle(`shoulder${s}`, `hand${s}`), [0, -0.1, -0.05])
  }
  return p
}

// The fall itself. Whatever ended the ride pushes on the feet, the hips or the
// head. After that the body, the board and the leash follow their own weight
// and the water. Keep the last scored position intact for retries.
export class Wipeout {
  readonly body = new Body()
  readonly plank: LooseBoard
  readonly flow: Flow
  readonly cord: Cord
  // The body as it left the board, to blend from the riding pose.
  readonly start: Vec[]
  rider = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }
  elapsed = 0
  impact = -1
  skip = -1
  strength
  readonly sharkDirection: number
  hold?: HoldDown
  // Side the body falls to, across the board.
  readonly side: number
  // Offsets the splash and the camera.
  readonly seed: number
  readonly leash: number
  snapped = false
  // Whether the head is above water.
  breathing = true
  // Pull on the leash, in newtons.
  tension = 0
  private grip: number
  private luck: number[]
  constructor(s: Simulation) {
    const { ocean: o } = s
    // Roll once per wipeout at Esperance. The sighting is purely visual.
    const draw = o.spot.id === 'esperance' ? Math.random() : 1
    this.sharkDirection = draw < 0.125 ? -1 : draw < 0.25 ? 1 : 0
    this.strength = clamp(s.speed / 20, 0.42, 1.3)

    // No two waves or bodies are quite alike. A nudge at the start is enough
    // for the same mistake to end somewhere else.
    const roll = dice(s.x, s.z, s.age, s.vx, s.rail)
    const spread = (low: number, high: number) => low + (high - low) * roll()
    const natural = Math.sign(s.rail) || o.spot.hand
    this.side = roll() < 0.72 ? natural : -natural
    this.seed = roll()
    this.luck = [roll(), roll(), roll()]
    this.flow = new Flow(o, this.luck)
    this.leash = 2.1 + 0.9 * Number(o.big) + 0.5 * (s.length - 1)
    // Old cords and worn plugs give way sooner.
    this.grip = spread(260, 1500)

    const turn = turnOf(-s.pitch, s.yaw, s.bank)
    const origin: Vec = [s.x, s.y, s.z]
    const velocity: Vec = [s.vx, clamp(s.vy, -18, 5), s.vz]
    const { body } = this
    crouch(clamp(s.compression, 0.3, 1)).forEach((p, i) => {
      body.p[i] = add(origin, rotate(turn, p))
      body.v[i] = [...velocity]
    })
    const water = this.flow.at(s.x, s.y - 0.1, s.z, s.age, {
      x: 0,
      y: 0,
      z: 0,
      depth: 0,
      churn: 0,
      air: 0,
    })
    const flowing: Vec = [water.x, water.y, water.z]
    const nose = rotate(turn, [0, 0, 1]),
      across = rotate(turn, [1, 0, 0])
    const spin = add([0, spread(-1.4, 1.4), 0], nose, spread(-1.2, 1.2))
    // How much of each cause reaches the board, the feet and the head.
    // A tall face falls away underneath, so there is little to jump off.
    const ease = o.big ? 0.4 : 1
    let stop = 0.1,
      slide = 0,
      kick = 1.5,
      blow = 0
    if (s.fall === 'Buried the nose') [stop, kick] = [spread(0.62, 0.85), 0.9]
    else if (s.fall === 'Clipped the lip') [stop, blow, kick] = [0.15, spread(0.5, 0.8), 0.7]
    else if (s.fall === 'Lost your rail') [stop, slide, kick] = [0.18, spread(2.6, 4.2), 1.3]
    else if (s.fall === 'Hard landing') [stop, slide, kick] = [0.45, spread(0, 1.6), 0.2]
    else if (s.fall === 'Caught in whitewater') [stop, slide, kick] = [0.1, spread(0.6, 2), 1.1]
    else [stop, slide] = [spread(0.35, 0.6), spread(0, 1.4)]
    const drag = add([0, 0, 0], sub(flowing, velocity), stop)
    const skid = add([0, 0, 0], across, -this.side * slide)
    // The falling lip lands on the head and shoulders.
    const lip = o.point(s.x, s.age, 15),
      last = o.point(s.x, s.age - 0.03, 15)
    const blowing: Vec = [
      spread(-1, 1),
      Math.min(-3.4, 0.5 * ((lip.y - last.y) / 0.03 - velocity[1])),
      Math.max(3.4, (lip.z - last.z) / 0.03 - velocity[2]),
    ]
    // Nobody jumps off a moving board quite straight.
    const stray = spread(-1.3, 1.3)
    const jump = ease * kick * spread(1.05, 1.5)
    for (let i = 0; i < parts.length; i++) {
      const high = clamp((dot(sub(body.p[i], origin), rotate(turn, [0, 1, 0])) - 0.1) / 1.15)
      const v = add(add(body.v[i], drag, 1 - high), skid, 1 - 1.35 * high)
      body.v[i] = add(add(v, blowing, blow * high * high), across, stray)
      body.v[i][1] += jump * (0.6 + 0.4 * high)
    }
    // Falling on the toe side or the heel side carries some of the turn.
    const c = body.centre()
    for (let i = 0; i < parts.length; i++) {
      const r = sub(body.p[i], c)
      body.v[i] = add(body.v[i], [
        spin[1] * r[2] - spin[2] * r[1],
        spin[2] * r[0] - spin[0] * r[2],
        spin[0] * r[1] - spin[1] * r[0],
      ])
    }
    const push = add(add(velocity, drag, 1.1), skid, 1.3)
    push[1] += spread(0.6, 2)
    const flip = add(add([0, 0, 0], across, stop * spread(5, 9)), nose, this.side * spread(1.5, 5))
    this.plank = new LooseBoard(origin, push, turn, flip, s.length)
    this.start = body.p.map((p): Vec => [...p])
    this.cord = new Cord(body.part('ankleL'), this.plank.plug, this.leash)
    this.track(0)
  }
  get board() {
    const [x, y, z] = this.plank.p
    const [vx, vy, vz] = this.plank.v
    return { x, y, z, vx, vy, vz }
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
    if (!this.hold || this.hold.recovery < 1) return false
    if (!this.breathing && this.hold.surfaceTime < 2.4) return false
    return this.hold.surfaceTime > (this.hold.big ? 1.22 : 0.72)
  }
  // The hips stand for the whole surfer.
  private track(dt: number) {
    const { p, v } = this.body
    const r = this.rider
    const l = at.hipL,
      k = at.hipR
    r.x = (p[l][0] + p[k][0]) / 2
    r.y = (p[l][1] + p[k][1]) / 2
    r.z = (p[l][2] + p[k][2]) / 2
    if (dt || !this.elapsed) {
      r.vx = (v[l][0] + v[k][0]) / 2
      r.vy = (v[l][1] + v[k][1]) / 2
      r.vz = (v[l][2] + v[k][2]) / 2
    }
  }
  // A stretchy cord from the back ankle to the tail. It gives way for good
  // when the wave pulls harder than it can hold.
  private tether(dt: number) {
    if (this.snapped) return
    const { body, plank } = this
    const i = at.ankleL
    const end = plank.plug
    const line = sub(end, body.p[i])
    const length = Math.hypot(...line)
    this.tension = 0
    if (length <= this.leash) return
    const dir = unit(line)
    const parting = dot(sub(plank.speedAt(end), body.v[i]), dir)
    this.tension = clamp(520 * (length - this.leash) + 26 * parting, 0, 2600)
    if (this.tension > this.grip) {
      this.snapped = true
      return
    }
    const pull = this.tension * dt
    plank.push(end, add([0, 0, 0], dir, -Math.min(pull, 3.6 * (Math.max(0, parting) + 2))))
    // The leg passes the pull on to the rest of the body.
    for (const [n, share] of [
      ['ankleL', 0.4],
      ['kneeL', 0.3],
      ['hipL', 0.3],
    ] as const) {
      body.v[at[n]] = add(body.v[at[n]], dir, (pull * share) / (3 + 5 * Number(n !== 'ankleL')))
    }
  }
  advance(s: Simulation, dt: number) {
    this.elapsed += dt
    const { ocean: o, age } = s
    const { body, plank, hold, rider } = this
    // Arms out while falling, curled up in the wash, then swim.
    const calm = hold?.recovery ?? 0
    body.brace = hold ? 0 : smooth(0.05, 0.3, this.elapsed)
    body.curl = hold ? (1 - calm) * smooth(0, 0.3, hold.time) : 0
    body.swim = calm
    body.rise = calm * (1 + 2.4 * (hold?.urge ?? 0)) * smooth(0.35, 0.8, hold?.depth ?? 0)
    body.stroke += dt * 5.6 * calm
    body.feel(this.flow, age)
    const h = dt / substeps
    const sink = hold && hold.time < hold.stay ? 0.09 : 0
    for (let n = 0; n < substeps; n++) {
      const t = age - dt + (n + 1) * h
      this.tether(h)
      body.move(h, this.flow.bed, sink)
      plank.move(this.flow, t, h)
      // Bodies and boards part for a moment before they can collide.
      if (this.elapsed > 0.12) plank.meet(body)
      if (this.skip < 0 && this.elapsed > 0.2 && plank.slap > 1.2) this.skip = this.elapsed
    }
    if (this.skip < 0 && this.elapsed > 1.5) this.skip = this.elapsed
    this.cord.move(this.flow, age, dt, body.part('ankleL'), this.snapped ? undefined : plank.plug)
    this.track(dt)
    const depth = o.surface(rider.x, rider.z, age) - rider.y
    if (hold && !this.showingShark) this.clearLens(dt)
    const head = body.part('head')
    this.breathing = head[1] > o.surface(head[0], head[2], age) + 0.03
    if (hold) {
      const ahead = o.big ? 1.6 : 0.9
      const coming =
        hold.force < 0.35 &&
        [0.35, 0.7, 1].some(
          (t) => o.whitewater(o.section(rider.x, age + t * ahead), rider.z + t * 2) > 0.4,
        ) &&
        o.whitewater(o.section(rider.x, age), rider.z) < 0.4
      hold.advance(body, depth, dt, this.elapsed > 0.62, coming)
    } else if ((depth > -0.12 && this.elapsed > 0.16) || this.elapsed > 4) {
      this.impact = this.elapsed
      // Hit speed relative to the moving water makes the splash.
      const f = this.flow.at(rider.x, rider.y - 0.2, rider.z, age, {
        x: 0,
        y: 0,
        z: 0,
        depth: 0,
        churn: 0,
        air: 0,
      })
      const hit = Math.hypot(rider.vx - f.x, rider.vy - f.y, rider.vz - f.z)
      this.strength = clamp(0.4 + 0.085 * hit, 0.55, 1.45)
      const stay = this.sharkDirection ? sharkPassDuration + 0.5 : 0
      this.hold = new HoldDown(o.big, this.side, this.luck, stay)
      this.hold.depth = depth
    }
  }
  // The board ends up beside the surfer, not between them and the lens.
  private clearLens(dt: number) {
    const { plank, rider } = this
    const far = this.snapped ? 2.6 : 1
    const x = rider.x - this.side * far * (0.9 + 0.7 * this.seed)
    const z = rider.z - far * (0.95 + 0.4 * this.luck[0])
    const pull = smooth(0.4, 1, this.hold!.time) * dt
    plank.v[0] += pull * clamp(9 * (x - plank.p[0]) + 5 * (rider.vx - plank.v[0]), -40, 40)
    plank.v[2] += pull * clamp(9 * (z - plank.p[2]) + 5 * (rider.vz - plank.v[2]), -40, 40)
  }
}
