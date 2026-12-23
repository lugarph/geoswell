import { Pump } from './Pump.ts'
import { Wipeout } from './Wipeout.ts'
import { clamp, Ocean, smooth } from '../ocean/wave.ts'
export type Actions = { turn: number; drive: number; action: boolean }
export type Start = { x: number; z: number }
export const step = 1 / 90
const angleDelta = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const frameKeys = [
  'x',
  'y',
  'z',
  'age',
  'time',
  'duration',
  'glide',
  'yaw',
  'pitch',
  'bank',
  'rail',
  'compression',
  'coil',
  'extension',
  'trim',
  'twist',
  'carve',
  'tuck',
  'rebound',
  'bottomLoad',
  'stroke',
  'paddling',
  'speed',
] as const
export type RideFrame = Record<(typeof frameKeys)[number], number>

export class Simulation {
  ocean: Ocean
  age = 0
  time = 0
  x = 0
  z = 0
  y = 0
  vx = 0
  vz = 0
  heading = 0
  rail = 0
  lead = 0
  drive = 0
  compression = 0
  trim = 0
  twist = 0
  carve = 0
  tuck = 0
  rebound = 0
  bottomLoad = 0
  private highLine = 0
  private snapTime = 0
  coil = 0
  extension = 0
  private pickupDuration = 0
  private pickupX = 0
  private pickupZ = 0
  paddling = 0
  stroke = 0
  yaw = 0
  entryYaw = 0
  private yawRate = 0
  private previous = {} as RideFrame
  private frame = {} as RideFrame
  pitch = 0
  bank = 0
  phase: 'paddle' | 'ride' | 'wipeout' | 'complete' = 'paddle'
  distance = 0
  barrel = 0
  deepBarrel = 0
  barrelBonus = 0
  private clearTime = 0
  get barrelExit() {
    return this.barrelBonus > 0
  }
  duration = 0
  maxSpeed = 0
  turns = 0
  danger = 0
  inTube = false
  readonly pump = new Pump()
  cutbacks = 0
  reversed = false
  cutting = false
  lastTurn = 0
  edgeTime = 0
  glide = 0
  endPosition?: Start
  fall = ''
  crash?: Wipeout
  get resultsReady() {
    return this.crash ? this.crash.finished : this.glide >= 2.6
  }
  constructor(ocean: Ocean, start: Start = ocean.spot.start) {
    this.ocean = ocean
    this.x = start.x
    this.z = start.z
    const lead = ocean.big ? ocean.c.height * ocean.spot.catchWindow * 1.21 + ocean.speed * 1.15 : 11
    this.age = (start.z - ocean.drift * start.x - lead) / ocean.speed
    let headStart = ocean.big ? 1.5 * ocean.peel + 8 : 1.25 * ocean.peel + 0.3
    if (ocean.closeoutDistance) {
      // Allow for the paddle and pop-up so takeoff is on the shoulder.
      const paddle = (lead - ocean.c.height * ocean.spot.catchWindow) / (ocean.speed + 1.35)
      headStart = ocean.peel * (paddle + 0.24) + 0.52 * ocean.pitchSpan
    }
    ocean.anchor =
      start.x - ocean.spot.peak - ocean.spot.hand * (ocean.peel * (this.age + 6) + headStart)
    if (ocean.big) this.heading = Math.PI + ocean.spot.hand * 0.28
    this.pose()
    this.snapshot()
  }
  private snapshot() {
    for (const k of frameKeys) this.previous[k] = this[k]
  }
  // Render one fixed step behind the simulation so the board, wave and
  // camera travel the same distance per second on any display.
  sample(alpha: number): Readonly<RideFrame> {
    const f = this.frame,
      last = this.previous
    for (const k of frameKeys) f[k] = last[k] + (this[k] - last[k]) * alpha
    if (last.age > this.age) f.age = this.age - step * (1 - alpha)
    return f
  }
  get speed() {
    if (this.crash) return Math.hypot(this.crash.rider.vx, this.crash.rider.vz)
    return Math.hypot(this.vx, this.vz)
  }
  get score() {
    return Math.floor(
      this.distance * 4 +
        this.duration * 12 +
        this.maxSpeed * 4 +
        this.barrel * (this.ocean.closeoutDistance ? 60 : 120) +
        this.barrelBonus +
        this.turns * 75 +
        this.cutbacks * 160,
    )
  }
  get wave() {
    return this.ocean.section(this.x, this.age)
  }
  get gap() {
    return this.z - this.wave.crest
  }
  get ready() {
    return (
      this.gap < this.wave.h * this.ocean.spot.catchWindow + 0.23 &&
      this.gap > this.wave.h * 0.13 &&
      this.wave.trail > -15 &&
      this.wave.broken < 0.58
    )
  }
  get ended() {
    return this.phase === 'wipeout' || this.phase === 'complete'
  }
  finish(reason: string) {
    this.phase = reason ? 'wipeout' : 'complete'
    this.fall = reason
    this.endPosition = { x: this.x, z: this.z }
    if (reason) this.crash = new Wipeout(this)
  }
  tick(a: Actions) {
    const dt = step,
      o = this.ocean
    this.snapshot()
    this.time += dt
    this.age += dt
    if (this.ended) {
      if (this.crash) this.crash.advance(this, dt)
      else this.rideOut()
      return
    }
    // Eyes and shoulders initiate a turn before weight reaches the rail.
    this.lead += (a.turn - this.lead) * dt * 21
    this.drive += (a.drive - this.drive) * dt * 11
    const quickTurn = this.pump.active && (!o.big || this.duration > 2.4)
    const railRate = o.big ? (quickTurn ? 16 : 4.25) : quickTurn ? 17 : 8
    this.rail += (this.lead - this.rail) * dt * railRate
    if (this.phase === 'paddle') {
      if (this.gap < -o.spacing * 0.5) this.age -= o.cycle
      this.heading -= this.rail * dt * 1.86
      const startPull = o.big ? -Math.max(21, 2 * o.peel) : -12
      const paddling = a.action && this.wave.trail >= startPull && (!o.big || this.gap > 0)
      const effort = paddling ? 1 : Math.abs(a.drive)
      this.paddling += (effort - this.paddling) * dt * 12
      this.stroke += dt * 6.4 * this.paddling
      // The rising wall starts carrying the board shoreward before the pop-up.
      const pickup =
        o.big && paddling ? o.speed * 0.97 * smooth(startPull, startPull + 11, this.wave.trail) : 0
      const stroke = (paddling ? 3.6 + pickup : 0) + a.drive * 2.7
      const thrust = o.big ? Math.min(stroke, 1.1 * o.speed) : stroke
      this.vx += (-Math.sin(this.heading) * thrust - this.vx * 1.45) * dt
      this.vz += (-Math.cos(this.heading) * thrust - this.vz * 1.45) * dt
      this.x = clamp(this.x + this.vx * dt, -75, 65)
      this.z = clamp(this.z + this.vz * dt, -46, 53)
      if (a.action && this.ready) {
        this.entryYaw = this.yaw
        this.phase = 'ride'
        if (o.big) {
          // Assisted running entry high on the face. Aim toward the trough.
          this.heading = Math.atan2(this.vx, Math.max(1, this.vz))
        } else {
          this.pickupDuration = clamp(0.073 * this.wave.h, 0.08, 0.27)
          this.pickupX = o.spot.hand * o.peel * 0.71 - this.vx
          this.pickupZ = o.speed - 2 - this.vz
          this.heading = (o.spot.hand * Math.PI) / 2
        }
        this.heading = this.entryYaw + angleDelta(this.heading - this.entryYaw)
      }
    } else {
      this.duration += dt
      const { h, trail, plunge } = this.wave
      const hollow = o.closeoutDistance > 0
      const line = this.gap / h
      const along = o.spot.hand * this.vx
      // Brake on the inside rail to redirect the board back toward the foam.
      const cutback = a.drive < -0.55 && this.rail > 0.37 && trail < (o.big && this.cutting ? 5 : 2)
      this.cutting = cutback
      const down = this.vz - o.speed - this.vx * o.drift
      this.pump.update(
        a.action,
        this.duration > 0.45 && a.drive >= -0.2 && !cutback,
        along,
        o.big,
        dt,
        {
          down,
          rail: this.rail,
          line,
          height: h,
        },
      )
      const pace = smooth(2, 8, along)
      // Switch from the climbing rail to the downhill one near the lip.
      // Merely holding a direction cannot trigger a rebound.
      if (
        this.snapTime === 0 &&
        !this.pump.active &&
        !cutback &&
        this.duration > 0.85 &&
        line < 0.48 &&
        down < -1.05 &&
        this.lead < -0.32 &&
        this.rail > 0.04 &&
        along > 3
      )
        this.snapTime = 0.58
      this.snapTime = Math.max(0, this.snapTime - dt)
      this.rebound = smooth(0, 0.15, 0.58 - this.snapTime) * smooth(0, 0.43, this.snapTime)
      if (o.big) this.drop(line, trail, cutback)
      else {
        // Spread wave pickup over the push-up instead of replacing the
        // paddle velocity in a single tick. Smaller faces have less runway.
        const ramp = this.pickupDuration
        const pickup = smooth(0, ramp, this.duration) - smooth(0, ramp, this.duration - dt)
        this.vx += this.pickupX * pickup
        this.vz += this.pickupZ * pickup
        const slope = clamp(1 - line * 1.4)
        const assist = 2 - o.c.difficulty * 0.52
        // Free trim on hollow waves. A stall sinks the tail, while a
        // pump gains the most speed on the steep, unbroken part of the wall.
        const stall = hollow ? Math.max(0, -this.drive) ** 2 : 0
        const pumpDrive = this.pump.drive * (1 - stall)
        const adjust = clamp((trail + 0.8) * 0.16, -1.3, 1.2) * assist
        const desired = hollow ? o.peel - 0.18 + this.drive * 0.43 : o.peel + adjust + 0.95 * this.drive
        const thrust =
          pumpDrive *
          (hollow
            ? 9 + (18 + 10 * smooth(3.5, 5.1, o.c.height)) * smooth(-0.18, 0.39, plunge)
            : 6 + 6 * smooth(1.4, 2.6, h))
        const drag = -(0.106 + 0.38 * stall) * along * Math.abs(along)
        const acceleration = cutback
          ? (-3.6 - along) * 3.6
          : drag +
            0.106 * desired * desired +
            thrust +
            2.1 * slope -
            1.15 * this.rail ** 2 -
            0.44 * this.pump.load +
            (this.pump.active ? 0.24 : 0.95) * this.rail * down -
            3.1 * this.rebound
        this.vx += o.spot.hand * acceleration * dt
        // Across face: carry wave velocity plus damped trim and steering.
        const carry = o.speed + this.vx * o.drift
        const trim = 0.475 - 0.085 * stall
        // During a pump the rail responds more quickly to short changes
        // of direction. Without steering there is no commanded excursion.
        const carving = this.pump.active && !cutback
        // Bank redirects some of the drop across the face; a loaded tail
        // tightens the arc, while a slow board has less flow over the fins.
        const steering = (o.spot.difficulty === 'Beginner' ? 4.55 : 11.8) * (0.74 + 0.35 * pace)
        const lift = (trim - line) * h * (4 + assist) + slope * 0.84
        const redirect = this.rail * (cutback ? 3.2 : carving ? clamp(h * 6.7, 10, 25) : steering)
        this.vz +=
          ((carry - this.vz) * (carving ? 10 : 3.85) +
            lift * (carving ? 2.15 : 1) -
            redirect +
            this.rebound * 8.4) *
          dt
        const target = Math.atan2(
          this.vx,
          (this.vz - carry) * smooth(0, 0.36, this.duration) + (cutback ? 1.5 : 0.35),
        )
        this.turnToward(target + o.spot.hand * (0.14 * this.rail * pace - 0.46 * this.rebound), 16, 6.8)
      }
      if (along < -1 && (cutback || !o.big)) this.reversed = true
      if (this.reversed && along > 2) {
        this.cutbacks++
        this.reversed = false
      }
      this.x += this.vx * dt
      this.z += this.vz * dt
      const section = this.wave
      const lip = o.point(this.x, this.age, 15)
      const clearance = lip.y - this.y
      this.inTube =
        section.roll > 0.73 &&
        (!hollow || section.release > 0.39) &&
        line > 0.11 &&
        line < 0.75 &&
        h > 1.7 &&
        lip.z > this.z &&
        // The curtain can touch down with an open roof behind it.
        (o.big ? clearance > 1.1 : o.point(this.x, this.age, 11).y - this.y > 0.8)
      if (this.inTube) {
        this.barrel += dt
        // Measure depth from the peeling edge, not the last sheet of
        // foam rushing over the board as the wave closes.
        if (hollow && section.release > 0.58) this.deepBarrel += dt
      }
      if (this.deepBarrel > 0.15 && !this.barrelExit) {
        // Require a sustained exit down the line. Ducking out the bottom
        // or flickering between two scallops of the lip earns no bonus.
        const clear = section.release < 0.27 && section.plunge < 0.48 && along > o.peel
        this.clearTime = clear ? this.clearTime + dt : 0
        if (this.clearTime > 0.14) this.barrelBonus = 250 + Math.round(this.deepBarrel * 80)
      }
      this.distance += this.speed * dt
      this.maxSpeed = Math.max(this.speed, this.maxSpeed)
      this.edgeTime += dt
      if (
        Math.abs(this.rail) > 0.54 &&
        Math.sign(this.rail) !== this.lastTurn &&
        this.edgeTime > 0.42
      ) {
        if (this.lastTurn) this.turns++
        this.lastTurn = Math.sign(this.rail)
        this.edgeTime = 0
      }
      // A rider can redirect the initial drop without switching rails.
      // Credit that first manual turn only after a clean exit down the line.
      if (
        o.big &&
        this.turns === 0 &&
        this.lastTurn === 1 &&
        this.highLine > 0.2 &&
        Math.abs(this.rail) < 0.3 &&
        down < 1 &&
        along > o.peel * 0.9 &&
        line > 0.5
      )
        this.turns++
      const hit = o.big
        ? section.roll > 0.54 && Math.abs(lip.z - this.z) < h * 0.08 && clearance < 1.25
        : this.duration > 0.42 && // still low over the board during the pop-up
          section.curl > 0.84 &&
          Math.abs(lip.z - this.z) < 0.17 &&
          clearance < 0.41 + 0.56 * smooth(0.18, 0.7, this.duration)
      const swallowed = o.whitewater(section, this.z) > 0.64
      const pearl = o.big && line > 1.01 && this.vz - o.speed > 0.35 && this.rail < -0.6
      const risk = line < 0.105 || swallowed || hit || pearl
      this.danger = clamp(this.danger + dt * (risk ? 2.6 + o.c.difficulty : -2.4))
      if (this.danger >= 1)
        this.finish(
          pearl
            ? 'Buried the nose'
            : swallowed
              ? 'Caught in whitewater'
              : hit
                ? 'Clipped the lip'
                : 'Lost your rail',
        )
      else if (
        this.z > o.inside ||
        o.spot.hand * this.x > 98 ||
        ((o.big ? (this.z - section.crest) / section.width : line) > 1.32 && this.duration > 1) ||
        trail < (o.big ? -32 : -20)
      )
        this.finish(hollow && (swallowed || this.inTube) ? 'Caught in whitewater' : '')
    }
    this.pose()
  }
  // Freeze the scored run, but carry its momentum onto the flats. Release
  // the rail and let the outgoing slope accelerate the board past the lip.
  private rideOut() {
    const o = this.ocean
    this.glide += step
    const release = smooth(0, 0.65, this.glide)
    const coast = smooth(1.2, 3, this.glide)
    this.lead *= 0.88
    this.rail *= 0.92
    this.drive *= 0.92
    this.rebound = this.bottomLoad = 0
    this.inTube = false
    this.vx += (o.spot.hand * o.peel * (1.07 - 0.19 * coast) - this.vx) * step * 1.6
    const carry = o.speed + this.vx * o.drift
    const run = Math.min(6, 1.95 + 0.18 * o.c.height)
    this.vz += (carry + run * (1 - 0.76 * coast) - this.vz) * step * 3.4
    this.turnToward(Math.atan2(this.vx, this.vz - carry * (1 - 0.36 * release)), 10, 4)
    this.x += this.vx * step
    this.z += this.vz * step
    this.pose()
  }
  // Integrate in the moving wave frame. Filter the chop over a board length
  // so small ripples change the pose but do not catapult the rider.
  private drop(line: number, trail: number, cutback: boolean) {
    const o = this.ocean
    const slope = clamp(
      (o.surface(this.x, this.z - 1.2, this.age) - o.surface(this.x, this.z + 1.2, this.age)) / 2.4,
      0,
      1.5,
    )
    const reef = o.spot.id === 'mavericks'
    const gravity = (9.81 * slope) / (1 + slope * slope)
    const along = this.vx * o.spot.hand
    const down = this.vz - o.speed - o.drift * this.vx
    const speed = Math.hypot(along, down)
    // Look a board reaction time ahead. An early inside rail cuts across
    // the wall, an outside rail lets the board run farther into the flats.
    // Carry an early rail set through the arc. Releasing the key should
    // let the board hold that higher line until it unloads.
    const setting = smooth(1, 5, down) * smooth(0.28, 0.58, line)
    this.highLine = clamp(
      this.highLine +
        step *
          (this.rail * (this.rail < 0 ? 2 : setting * 1.7) - this.highLine * smooth(0, 2, -down) * 1.5),
    )
    const approach =
      line + (Math.max(0, down) * (reef ? 0.19 : 0.32)) / this.wave.h + 0.23 * this.highLine
    const engage = smooth(reef ? 0.71 : 0.62, reef ? 0.98 : 1.07, approach)
    const grip = smooth(0, 0.64, this.duration)
    // Steer with a lateral acceleration budget. At speed the same pressure
    // requires a wider arc. Release as the nose starts climbing the face.
    const maxForce = reef ? 13.8 : 11.4
    const trim = (line - 0.77 + 0.18 * this.highLine) * 17
    const redirect = engage * clamp(gravity + down * 1.38 + trim, -4, maxForce)
    const manual = this.rail * grip * Math.min(speed * 1.07, maxForce)
    const force = clamp(redirect + manual, -maxForce, maxForce * 1.22)
    const pressure = smooth(0.6, 4.8, down) * clamp(force / maxForce)
    this.bottomLoad += (pressure - this.bottomLoad) * step * (reef ? 9 : 5.6)
    const turn = force / Math.max(speed, 3)
    // Sinking the tail in a prolonged stall lets the breaking section
    // overtake the board. A short brake to start a cutback stays recoverable.
    const stall = cutback ? 0 : Math.max(0, -this.drive) ** 2 * smooth(0.5, 1.2, this.duration)
    const drag = speed * (0.014 + 0.016 * this.rail ** 2 + 0.046 * stall)
    const drive =
      clamp((o.peel - along) * 0.9 + trail * 0.18, -3, 4 + 5 * smooth(2, 8, trail)) +
      1.45 * this.drive +
      this.pump.drive * 8 * (1 - pressure)
    const entry = 1 - smooth(0.18, 0.85, this.duration)
    // Resolve the rail force perpendicular to motion so it turns the
    // downhill run into down-the-line speed without adding power.
    const ax = cutback
      ? clamp((-4 - along) * 2.8, -11, 0)
      : turn * down -
        drag * along +
        drive +
        engage * 0.014 * along * along +
        entry * clamp(o.peel * 0.48 - along, 0, 4)
    const az =
      gravity +
      clamp(-down * 3.1, 0, 13) * entry -
      turn * along * (cutback ? 0.48 : 1) +
      this.rebound * 4.1 -
      drag * down
    this.vx += o.spot.hand * ax * step
    this.vz += (az + o.drift * o.spot.hand * ax) * step
    // Stay pointed down the fall line through the ledge. Blend into
    // wave-relative trim as the board rounds the trough, even on a late takeoff.
    const across = smooth(0.38, 1, approach + 0.14 * this.rail)
    const angle = Math.atan2(this.vx, down + o.speed * (1 - across))
    this.turnToward(angle, reef ? 9 : 7, 3.6)
  }
  private turnToward(target: number, response: number, limit: number) {
    const error = angleDelta(target - this.heading)
    const accel = response * (response * error - 1.8 * this.yawRate)
    this.yawRate = clamp(this.yawRate + accel * step, -limit, limit)
    this.heading += this.yawRate * step
  }
  private pose() {
    const { ocean: o, x, z, age: t } = this
    this.y = o.surface(x, z, t) + 0.045
    const riding = this.phase !== 'paddle'
    const entry = smooth(0, 0.56, this.duration)
    const target = riding
      ? this.entryYaw + (this.heading - this.entryYaw) * entry
      : this.heading + Math.PI
    this.yaw += angleDelta(target - this.yaw)
    const dx = Math.sin(this.yaw),
      dz = Math.cos(this.yaw)
    const along =
      o.surface(x + dx * 0.74, z + dz * 0.74, t) - o.surface(x - dx * 0.74, z - dz * 0.74, t)
    const across =
      o.surface(x + dz * 0.26, z - dx * 0.26, t) - o.surface(x - dz * 0.26, z + dx * 0.26, t)
    const limit = o.big ? 0.91 : 0.59
    const drive = riding ? entry * (1 - smooth(0, 0.4, this.glide)) : 0
    const down = this.vz - o.speed - this.vx * o.drift
    const hand = o.spot.hand
    // Follow the actual change of heading as well as the steering input:
    // the rail still carries load after the surfer starts to unwind.
    const yawLoad = clamp((this.yawRate * hand * this.speed) / 19, -1, 1)
    const load = clamp(
      0.7 * this.rail + 0.42 * yawLoad + 0.58 * this.bottomLoad - 0.54 * this.rebound,
      -1,
      1,
    )
    this.carve += (load * drive - this.carve) * step * 13
    const edge = this.carve * hand
    const pitch = clamp(
      Math.atan(along / 1.48) - 0.068 * this.trim + 0.105 * this.rebound,
      -limit,
      limit,
    )
    const bank = clamp(Math.atan(across / 0.52) - edge * 0.46, -0.94, 0.94)
    this.pitch += (pitch - this.pitch) * (this.time ? (o.big ? 0.16 : 0.24) : 1)
    this.bank += (bank - this.bank) * (this.time ? 0.18 : 1)
    if (!riding) return

    const uphill = smooth(0.35, o.big ? 4.3 : 2.4, -down)
    const drop = smooth(0.08, 0.64, -this.pitch)
    const brake = Math.max(0, -this.drive)
    const change = Math.abs(this.lead - this.rail)
    const force = Math.abs(this.carve)
    const pocket = this.inTube ? 1 - smooth(0.49, 0.85, this.gap / Math.max(this.wave.h, 0.1)) : 0
    this.tuck += (pocket - this.tuck) * step * 9
    // Hold a quiet stance on a fast drop. Sight the exit while the legs
    // absorb the turn, then let the hips drive forward off the rail.
    const pressure = this.bottomLoad
    const pump = o.big ? 1 - 0.9 * Math.max(drop, pressure, smooth(1, 5, down)) : 1
    const ridingPump = this.phase === 'ride' ? pump * drive : 0
    this.coil += (this.pump.load * ridingPump - this.coil) * step * 21
    this.extension += (this.pump.extension * ridingPump - this.extension) * step * 23
    const twist =
      0.72 * this.lead +
      0.38 * (this.lead - this.rail) +
      0.34 * yawLoad +
      0.52 * pressure -
      0.48 * this.rebound
    this.twist += (clamp(twist, -1, 1) * drive - this.twist) * step * 15
    // Weight over the fins to pivot, then forward through extension.
    const fore =
      0.4 * this.drive +
      0.76 * this.extension -
      0.26 * this.coil -
      0.6 * force -
      0.48 * brake -
      0.44 * this.rebound +
      0.24 * drop -
      0.25 * pressure
    this.trim += (clamp(fore, -1, 1) * drive - this.trim) * step * 10
    const bottom = smooth(0.28, 2.4, down) * Math.max(0, this.lead)
    const coil =
      0.35 * force + 0.23 * change + 0.24 * bottom + 0.16 * brake + 0.24 * drop + 0.45 * pressure
    const extend = 0.23 * uphill * Math.max(0, this.rail) + (0.22 - 0.08 * this.tuck) * this.extension
    const bend =
      0.25 + 0.34 * this.tuck + drive * (coil + (0.58 - 0.19 * this.tuck) * this.coil - extend)
    const response = bend > this.compression ? 17 : 12 + this.extension * 8
    this.compression += clamp((clamp(bend, 0.12, 1) - this.compression) * response, -3.5, 3.5) * step
  }
}
