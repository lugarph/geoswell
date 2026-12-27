import { coasts } from '../locations/coasts'
import * as T from 'three'
import { clamp, smooth } from '../ocean/wave'
import type { Spot } from '../locations/cloud9'
import type { Wipeout } from '../engine/Wipeout'
import type { Simulation, Start, Actions, RideFrame } from '../engine/Simulation'
const V = T.Vector3
export class Rig {
  cam = new T.PerspectiveCamera(48, 1, 0.045, 13000)
  target = new V()
  focus = new V()
  yaw = 0
  tilt = 0.54
  radius = 115
  orbit = 0
  pitch = 0
  zoom = 1
  private follow?: T.Vector3
  private roll = 0
  // Extra height to see over a wave during a fall, and when it was last set.
  private clear = 0
  private watched = 0
  view = 'Chase'
  scenic = false
  lookout(spot: Spot) {
    const [x, y, z, distance, yaw, tilt, portrait] = coasts[spot.id].camera
    this.scenic = true
    this.focus.set(x, y, z)
    this.radius = distance * (this.cam.aspect < 0.85 ? portrait : 1)
    this.yaw = yaw
    this.tilt = tilt
  }
  pan(x: number, z: number) {
    this.focus.x = clamp(this.focus.x + x, this.scenic ? -1150 : -420, this.scenic ? 1150 : 430)
    this.focus.z = clamp(this.focus.z + z, this.scenic ? -750 : -350, this.scenic ? 1100 : 410)
  }
  reset() {
    this.follow = undefined
    this.roll = 0
    this.scenic = false
    this.orbit = this.pitch = 0
    this.zoom = 1
    this.focus.set(0, 0, 0)
    this.yaw = -0.27
    this.tilt = 0.55
    this.radius = 115
  }
  pick(x: number, y: number, spot: Spot): Start | null {
    const ray = new T.Raycaster()
    ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (2 * y) / innerHeight), this.cam)
    const p = ray.ray.intersectPlane(new T.Plane(new V(0, 1, 0), 0), new V())
    const l = spot.limits
    return p && p.x >= l.xmin && p.x <= l.xmax && p.z >= l.zmin && p.z <= l.zmax
      ? { x: p.x, z: p.z }
      : null
  }
  move(dt: number, pos: T.Vector3, aim: T.Vector3, fov: number) {
    const k = dt === 0 ? 1 : 1 - Math.exp(-dt * 7)
    this.cam.position.lerp(pos, k)
    this.target.lerp(aim, k)
    this.cam.lookAt(this.target)
    this.cam.fov += (fov - this.cam.fov) * k
    this.cam.updateProjectionMatrix()
  }
  explore(dt: number, a: Actions) {
    const d = dt * Math.max(20, this.radius * 0.55),
      c = Math.cos(this.yaw),
      s = Math.sin(this.yaw)
    this.pan(d * (s * a.drive - c * a.turn), d * (c * a.drive + s * a.turn))
    const r = this.radius * Math.cos(this.tilt)
    const pos = this.focus.clone().add(new V(-s * r, this.radius * Math.sin(this.tilt), -c * r))
    pos.y = Math.max(pos.y, pos.z > 110 && !this.scenic ? 24 : 5.6)
    this.move(dt, pos, this.focus, 58)
  }
  celebrate(s: Simulation, f: RideFrame) {
    // The surfer races up to a low tracking camera and overtakes it.
    const { x, y, z, age, glide: t } = f
    const pass = smooth(0.06, 2.55, t)
    const close = Math.sin(Math.PI * pass)
    const portrait = this.cam.aspect < 0.85
    const side = s.ocean.spot.hand
    const longboard = s.ocean.spot.difficulty === 'Beginner'
    const sweep = longboard ? 6.8 : 8.6
    const eye = new V(x + side * (5.1 - sweep * pass), y + 1.41 - 0.49 * close, z + 4.8 - 1.16 * close)
    // Stay inside a hollow section until the surfer clears the curtain.
    if (!s.ocean.big && t < 0.95) {
      const section = s.ocean.section(eye.x, age)
      const tube = smooth(0.62, 0.95, s.ocean.section(x, age).curl) * (1 - smooth(0.16, 0.95, t))
      eye.z = T.MathUtils.lerp(eye.z, section.crest + section.h * 0.46, tube)
      eye.y -= tube * 0.47
    }
    if (longboard && portrait) eye.z += 0.82
    // Swing around behind the surfer to show the beach they have reached.
    const ashore = s.landed ? smooth(0.55, 2.2, t) : 0
    if (ashore) {
      const from = Math.atan2(eye.x - x, eye.z - z)
      const turn = Math.atan2(-side * 2.4, -5.4) - from
      const angle = from + Math.atan2(Math.sin(turn), Math.cos(turn)) * ashore
      const radius = T.MathUtils.lerp(Math.hypot(eye.x - x, eye.z - z), 5.9, ashore)
      eye.set(x + radius * Math.sin(angle), eye.y + 1.3 * ashore, z + radius * Math.cos(angle))
    }
    eye.y = Math.max(eye.y, s.ocean.surface(eye.x, eye.z, age) + 0.47)
    const aim = new V(x + side * (0.36 - 0.6 * pass), y + 0.86 + 0.14 * close, z)
    this.move(0, eye, aim, (portrait ? 67 : 50) + 5 * close)
  }
  wipeout(s: Simulation, crash: Wipeout, surface: number) {
    const { rider, board, elapsed: t, sinceImpact: hit } = crash
    const { hold } = crash
    if (hold?.submerged) {
      const { spin, force, recovery } = hold
      const aim = new V(
        rider.x + 0.17 * Math.sin(spin * 0.73),
        rider.y + 0.1 + 0.13 * force * Math.cos(spin),
        rider.z,
      )
      const d = this.cam.aspect < 0.82 ? 3.75 : 2.67
      const eye = new V(
        0.84 * Math.sin(spin * 0.35) + 1.7 * (crash.seed - 0.5),
        -0.42 - 0.44 * recovery + 0.22 * Math.sin(spin * 0.93),
        d * (0.9 + 0.24 * crash.seed) + 0.25 * Math.cos(spin * 0.67),
      ).add(aim)
      this.move(0, eye, aim, this.cam.aspect < 0.82 ? 72 : 58)
      this.cam.rotateZ(
        hold.side * force * (0.22 * Math.sin(spin * 0.61) + 0.095 * Math.sin(spin * 1.41)),
      )
      return
    }
    // Come in close once the wave has gone through, not while it folds over.
    if (hold && hold.recovery > 0 && s.ocean.section(rider.x, s.age).roll < 0.2) {
      const breathe = smooth(-0.22, 1.2, hold.surfaceTime)
      const aim = new V(rider.x, surface + 0.21, rider.z)
      const eye = aim.clone().add(new V(0.63, 0.41 + 0.72 * breathe, 2.24 + 0.94 * breathe))
      eye.y = Math.max(eye.y, s.ocean.surface(eye.x, eye.z, s.age) + 0.34)
      this.move(0, eye, aim, this.cam.aspect < 0.82 ? 69 : 53)
      return
    }
    const pull = smooth(0, 1.45, t)
    const side = s.ocean.spot.hand
    const shake = hit < 0 ? 0 : Math.exp(-hit * 6) * crash.strength
    const aim = new V(rider.x, Math.max(rider.y, surface) + 0.3, rider.z)
    aim.x += (board.x - rider.x) * 0.23 * (1 - pull)
    // Look down the line from the shoulder during launch. A view straight
    // through the breaking curtain can hide the entire fall in a barrel.
    const wave = s.ocean.section(rider.x, s.age)
    const hollow = smooth(0.38, 0.88, wave.curl) * (1 - pull)
    const eye = aim
      .clone()
      .add(
        new V(
          side * (2.9 + hollow * 1.6 - (2.6 + 2.8 * crash.seed) * pull),
          1.21 + pull * (2.1 + 1.2 * crash.seed),
          3.1 + pull * 5.8 - hollow * 3,
        ),
      )
    eye.z += hollow * (s.ocean.section(eye.x, s.age).crest - wave.crest)
    eye.y += smooth(0.16, 0.78, t) * smooth(0.45, 0.88, s.ocean.curl) * Math.min(4, s.ocean.c.height)
    eye.y = Math.max(
      eye.y,
      s.ocean.surface(eye.x, eye.z, s.age) + 0.48 + (s.ocean.big ? 0.16 * s.ocean.c.height : 0),
    )
    // Look over a wall of water that comes between the lens and the surfer.
    let rise = 0
    for (const k of [0.3, 0.55, 0.8]) {
      const p = eye.clone().lerp(aim, k)
      rise = Math.max(rise, (s.ocean.surface(p.x, p.z, s.age) + 0.4 - p.y) / (1 - k))
    }
    const since = t - this.watched
    this.watched = t
    if (since < 0) this.clear = 0
    else
      this.clear += (Math.min(rise, 1.4 * s.ocean.c.height) - this.clear) * (1 - Math.exp(-5 * since))
    eye.y += this.clear
    aim.y += shake * 0.16 * Math.sin(hit * 53)
    this.move(0, eye, aim, (this.cam.aspect < 1 ? 76 : 57) + shake * 3)
    this.cam.rotateZ(side * 0.075 * (1 - pull) + 0.035 * shake * Math.sin(hit * 36))
  }
  surf(dt: number, s: Simulation, f: RideFrame, lesson = false) {
    const { x, y, z, yaw, rail, age, duration, compression } = f
    const hand = s.ocean.spot.hand
    const wave = s.ocean.section(x, age)
    const rise = smooth(0, 0.65, duration)
    const hollow = smooth(0.69, 0.8, s.ocean.curl) * smooth(1.18, 2.18, wave.h)
    const edge = hand * f.carve * rise
    const pace = smooth(4, 21, f.speed)
    const gapToCrest = z - wave.crest
    const board = this.view === 'Board'
    const ride = s.phase !== 'paddle'
    const rear = this.view === 'Chase'
    const approach = ride ? s.entryYaw : yaw
    const paddleEye = s.ocean.big
      ? new V(x + hand * 4.5, y + 3.4, z + 2)
      : new V(x - Math.sin(approach) * 4.7, y + 2.15, z - Math.cos(approach) * 4.7)
    const paddleHeight = s.ocean.big ? 0.6 : rear && !lesson ? 0.98 : 0.21
    const paddleAim = new V(x, y + paddleHeight, z)
    const aim = paddleAim.clone(),
      p = paddleEye.clone()
    if (board) {
      const look = yaw + hand * f.twist * 0.18
      const eye = 0.52 + rise * (0.87 - 0.38 * compression)
      p.set(x, y + eye, z)
      aim.set(x + Math.sin(look) * 4, p.y - 0.23 + f.pitch * 1.8, z + Math.cos(look) * 4)
    } else if (ride && rear) {
      const h = wave.h
      const dir = -s.ocean.spot.hand
      // Pull back on open faces. In a tube, stay ahead of the collapsing
      // section and below the roof while widening the field of view.
      const reef = s.ocean.closeoutDistance > 0
      const tube = reef ? hollow * smooth(-0.08, 0.32, wave.plunge) : hollow
      // On the inside the curtain can land between the lens and the
      // board. Track closer to the rider as the open section shrinks.
      const since = s.ocean.sinceClose(age)
      const closing = smooth(-3.6, -1.4, since) * (1 - smooth(1.5, 4, since))
      const depth = smooth(0.21, 0.83, wave.plunge)
      const distance = reef
        ? 3.6 - 0.84 * depth - closing * (0.54 - 0.25 * depth)
        : T.MathUtils.lerp(5.6, clamp(3.55 - wave.trail * 0.47, 2.15, 4.3), tube)
      const tail = x + dir * distance
      const section = s.ocean.section(tail, age)
      const gap = T.MathUtils.lerp(
        reef ? Math.max(gapToCrest + 1.4, h * 0.93) : Math.max(gapToCrest + 3.35, h * 1.64),
        section.h * 0.44,
        tube,
      )
      const lensHeight = T.MathUtils.lerp(2.21, Math.min(1.24, section.h * 0.42), tube)
      p.set(tail, y + lensHeight, section.crest + gap)
      if (reef) p.y = T.MathUtils.lerp(p.y, Math.min(p.y, h * 0.46), smooth(0.03, 0.23, wave.plunge))
      aim.set(x, y + (reef ? 1.02 : T.MathUtils.lerp(1.17, 1.28, tube)), z)
      aim.z -= f.twist * (0.36 - 0.19 * tube)
      aim.y -= compression * 0.16
      p.z += rail * 0.42 * (1 - tube)
      if (s.ocean.big) {
        // Stay beside the board on the ledge, then sweep out over the
        // trough and lower the lens as the rider sets the rail.
        const open = smooth(0.31, 1, gapToCrest / h)
        const scale = s.ocean.c.height
        const load = f.bottomLoad
        // Track from the unbroken shoulder so the lip passes behind
        // the surfer without sweeping through the camera.
        const clear = smooth(-0.15, 0.58, wave.release)
        // When caught in the hollow, look back from over the trough
        // before the shoulder rises between the camera and the rider.
        const closing = smooth(0.67, 0.91, wave.release)
        p.set(
          x - dir * (5.5 + 0.12 * scale * clear - 4.8 * open) * (1 - closing),
          y +
            1.85 +
            open * (0.9 + scale * 0.057) -
            load * 2.2 -
            1.25 * clear * (1 - open) +
            closing * 0.15 * scale,
          z + 3.7 + scale * (clear * (1 - open) * 0.15 + open * (0.42 - load * 0.22)),
        )
        aim.set(
          x + dir * open * scale * (this.cam.aspect < 1 ? 0.045 : 0.11) * (1 - closing),
          y + 1.15 + scale * (0.045 * (1 - open) + open * (0.09 - load * 0.067)),
          z,
        )
      }
    } else if (ride) {
      const h = wave.h
      const dir = rear ? -s.ocean.spot.hand : s.ocean.spot.hand
      const d = rear
        ? 2.86 - 0.8 * smooth(0, 3, wave.trail)
        : clamp(2.5 * h, 5.8, Math.max(8.4, h * 1.55))
      const cx = x + d * dir
      const crest = s.ocean.section(cx, age).crest
      const deep = smooth(-0.5, 3, wave.trail)
      let cz =
        lesson && !rear
          ? crest + h * 0.68
          : crest +
            Math.max(rear ? h * 0.39 : h * (0.81 - deep * 0.3), gapToCrest - (rear ? 0.31 : 0.07))
      // On steep left-hand waves the shoulder between the camera and board
      // rises above the sightline as the rider drops. Keep the lens over the trough.
      if (!rear && !lesson && dir === 1 && s.ocean.spot.code !== 'AU') {
        const clearance = smooth(0.48, 0.88, s.ocean.curl)
        cz += clearance * (Math.max(cz, crest + h * 1.75, z + h * 1.2) - cz)
      }
      const cy = s.ocean.surface(cx, cz, age)
      p.set(cx, Math.max(cy + 0.52, y + (rear ? 0.94 : 1.41 - deep * 0.35) + 0.2 * rail), cz)
      aim.set(x, y + (lesson && rear ? 0.32 : 0.77), z - 0.15)
      if (!lesson && s.ocean.big) {
        const scale = s.ocean.c.height
        p.set(x + dir * 0.32 * scale, y + 0.28 * scale, z + 1.32 * scale)
        aim.x = x - dir * scale * (this.cam.aspect < 1 ? 0.065 : 0.28)
        aim.y = y + scale * 0.15
      }
    }
    // Get under a hollow lip before it folds across the lens.
    const barrelEntry = rear && !lesson && !s.ocean.big && ride ? hollow : 0
    if (!board && ride && rise < 1) {
      const launch = smooth(0, 0.48 - 0.105 * barrelEntry, duration)
      // Swing around the board. A straight path can pass through the rider
      // when the player paddles at an angle to the incoming set.
      const from = Math.atan2(paddleEye.x - x, paddleEye.z - z)
      const delta = Math.atan2(p.x - x, p.z - z) - from
      const theta = from + Math.atan2(Math.sin(delta), Math.cos(delta)) * launch
      const radius = T.MathUtils.lerp(
        Math.hypot(paddleEye.x - x, paddleEye.z - z),
        Math.hypot(p.x - x, p.z - z),
        launch,
      )
      p.set(
        x + radius * Math.sin(theta),
        T.MathUtils.lerp(paddleEye.y, p.y, launch),
        z + radius * Math.cos(theta),
      )
      aim.lerp(paddleAim, 1 - launch)
      aim.y -= (0.28 + 0.15 * barrelEntry) * Math.sin(launch * Math.PI)
    }
    p.sub(aim)
      .applyAxisAngle(new V(0, 1, 0), this.orbit)
      .multiplyScalar(this.zoom)
    p.y += this.pitch
    p.add(aim)
    // Track actual board displacement across display frames, including
    // frames spanning multiple steps. Leave some vertical chop to the damper.
    if (dt && this.follow) {
      const shift = new V(x, y, z).sub(this.follow)
      shift.y *= board ? 0.85 : 0.55
      this.cam.position.add(shift)
      this.target.add(shift)
    }
    this.follow ??= new V()
    this.follow.set(x, y, z)
    const wide = (this.cam.aspect < 1 ? 83 : 72) + (lesson ? 8 : 0)
    const fov = board ? 85 + 4 * pace : T.MathUtils.lerp(60, (rear ? wide : 55) + 4 * pace, rise)
    const response = 1 + barrelEntry * (1 - rise) * 1.15
    this.move(dt * response, p, aim, fov)
    const pos = this.cam.position
    if (!board) {
      const floor = s.ocean.surface(pos.x, pos.z, age)
      pos.y = Math.max(pos.y, floor + 0.36)
      this.cam.lookAt(this.target)
    }
    const lean = board ? f.bank * 0.18 - edge * 0.08 : rear && !lesson ? -edge * 0.042 : 0
    this.roll += (lean - this.roll) * (dt ? 1 - Math.exp(-dt * 5) : 1)
    this.cam.rotateZ(this.roll)
  }
}
