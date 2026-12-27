import * as T from 'three'
import type { Simulation, RideFrame } from '../engine/Simulation'
import type { Spot } from '../locations/cloud9'
import type { Wipeout } from '../engine/Wipeout'
import { at, Body, rest as shape, sides, type Vec } from '../engine/Body'
import { smooth } from '../ocean/wave'
import { looks } from './look'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
const V = T.Vector3
type V3 = T.Vector3
type Motion = Pick<
  RideFrame,
  | 'time'
  | 'duration'
  | 'stroke'
  | 'paddling'
  | 'pitch'
  | 'bank'
  | 'compression'
  | 'coil'
  | 'extension'
  | 'carve'
  | 'bottomLoad'
  | 'twist'
  | 'trim'
  | 'tuck'
  | 'rebound'
  | 'glide'
  | 'leanX'
  | 'leanY'
  | 'leanZ'
  | 'swingX'
  | 'swingY'
  | 'swingZ'
>
type Ring = [number, number, number, number?, number?]

function loft(parent: T.Object3D, color: number, rings: Ring[], sides = 18) {
  const pos = [],
    idx = [],
    uv = []
  for (const [i, [y, w, d, x = 0, z = 0]] of rings.entries()) {
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * 2 * Math.PI
      uv.push(j / sides, y)
      pos.push(x + w * Math.sin(a), y, z + d * Math.cos(a))
      if (!i) continue
      const k = i * sides + j,
        l = i * sides + ((j + 1) % sides)
      idx.push(k - sides, l - sides, k, l - sides, l, k)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ color, roughness: 0.72, side: T.DoubleSide }))
  m.castShadow = true
  parent.add(m)
  return m
}
function board() {
  const root = new T.Group()
  const rings: Ring[] = []
  for (let i = 0; i <= 60; i++) {
    const t = i / 60,
      z = 2 * t - 1
    rings.push([
      z,
      0.253 * Math.pow(Math.sin(Math.PI * (0.1 + 0.9 * t)), 0.72) * (1 - 0.12 * z),
      0.038 * (1 - 0.77 * z ** 4),
      0,
      -(0.033 * z ** 2 + 0.09 * t ** 9),
    ])
  }
  const deck = loft(root, 0xfff9df, rings, 36)
  deck.rotation.x = Math.PI / 2
  deck.receiveShadow = true
  for (const side of [-1, 1]) {
    const rail = loft(
      root,
      0x03b8af,
      rings.map(([y, w, , x, z]) => [y, 0.009, 0.009, side * w, z]),
    )
    rail.rotation.x = Math.PI / 2
  }
  for (const [z, r] of [
    [0.68, 0.063],
    [0.55, 0.03],
    [-0.65, 0.145],
  ]) {
    const mark = new T.Mesh(
      new T.CircleGeometry(r, 24),
      new T.MeshStandardMaterial({ color: 0x11323b }),
    )
    mark.rotation.x = -Math.PI / 2
    mark.position.set(0, 0.052, z)
    root.add(mark)
  }
  // Three fins under the tail, toed in like a thruster.
  const outline = new T.Shape()
  outline.moveTo(0.062, 0)
  outline.quadraticCurveTo(0.03, -0.085, -0.055, -0.115)
  outline.quadraticCurveTo(-0.02, -0.055, -0.05, 0)
  const fin = new T.ShapeGeometry(outline, 8)
  const glass = new T.MeshStandardMaterial({
    color: 0x0b8f96,
    roughness: 0.28,
    side: T.DoubleSide,
  })
  for (const [x, z] of [
    [0, -0.84],
    [0.135, -0.68],
    [-0.135, -0.68],
  ]) {
    const m = new T.Mesh(fin, glass)
    m.position.set(x, -0.025, z)
    m.rotation.set(0, -Math.PI / 2 + x * 0.6, x * 0.9)
    m.castShadow = true
    root.add(m)
  }
  return root
}
// A thin cord through a handful of moving points.
function leash() {
  const rows = 28,
    sides = 5
  const g = new T.BufferGeometry()
  const pos = new T.Float32BufferAttribute(new Float32Array((rows + 1) * sides * 3), 3)
  pos.setUsage(T.DynamicDrawUsage)
  const index = []
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides)
      index.push(a, b, a + sides, b, b + sides, a + sides)
    }
  g.setIndex(index)
  g.setAttribute('position', pos)
  const mesh = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x14282f }))
  mesh.frustumCulled = false
  const p = new V(),
    next = new V(),
    u = new V(),
    v = new V(),
    up = new V(0.31, 0.95, 0.08)
  const curve = new T.CatmullRomCurve3()
  return {
    mesh,
    draw(points: T.Vector3[]) {
      curve.points = points
      for (let i = 0; i <= rows; i++) {
        curve.getPoint(i / rows, p)
        curve.getPoint(Math.min(1, (i + 0.5) / rows), next)
        if (i < rows) {
          next.sub(p)
          u.crossVectors(next, up).normalize()
          v.crossVectors(next, u).normalize()
        }
        for (let j = 0; j < sides; j++) {
          const a = (j / sides) * 2 * Math.PI
          const c = 0.0065 * Math.cos(a),
            s = 0.0065 * Math.sin(a)
          pos.setXYZ(
            i * sides + j,
            p.x + u.x * c + v.x * s,
            p.y + u.y * c + v.y * s,
            p.z + u.z * c + v.z * s,
          )
        }
      }
      pos.needsUpdate = true
    },
  }
}
// Independent bind-space pivots let the feet stay planted as the rider compresses.
function rider(joints: T.Bone[], difficulty: Spot['difficulty']) {
  const longboard = difficulty === 'Beginner'
  const beach = difficulty === 'Intermediate'
  const reef = difficulty === 'Advanced' || difficulty === 'Expert'
  const rest = joints.map((b) => b.position.clone())
  const offset = (from: number, to: number) => rest[to].clone().sub(rest[from])
  function attach(from: number, to: number) {
    const parent = joints[from]
    joints[to].position.copy(offset(from, to).applyQuaternion(parent.quaternion)).add(parent.position)
  }
  function aim(i: number, end: T.Vector3, base: T.Quaternion) {
    const axis = offset(i, i + 1)
      .normalize()
      .applyQuaternion(base)
    const dir = end.clone().sub(joints[i].position).normalize()
    joints[i].quaternion.setFromUnitVectors(axis, dir).multiply(base)
    joints[i + 1].position.copy(end)
  }

  // Solve either limb in board space. The pole chooses where the elbow
  // or knee points while the hand or foot is in contact with the deck.
  function reach(i: number, end: T.Vector3, pole: T.Vector3, base: T.Quaternion) {
    const start = joints[i].position
    const upper = offset(i, i + 1).length(),
      lower = offset(i + 1, i + 2).length()
    const span = end.clone().sub(start)
    const length = T.MathUtils.clamp(
      span.length(),
      Math.abs(upper - lower) + 0.0001,
      upper + lower - 0.0001,
    )
    span.normalize()
    pole.addScaledVector(span, -pole.dot(span)).normalize()
    const along = (upper * upper - lower * lower + length * length) / (2 * length)
    const mid = start
      .clone()
      .addScaledVector(span, along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, upper * upper - along * along)))
    aim(i, mid, base)
    aim(i + 1, end.copy(start).addScaledVector(span, length), base)
  }
  return (m: Motion, hand: number) => {
    const { time: t, duration: d } = m
    const press = smooth(0, 0.23, d)
    const stand = smooth(0.12, 0.5, d)
    const rise = smooth(0.38, 0.81, d)
    const cheer = smooth(0.11, 0.74, m.glide) - 0.4 * smooth(1.93, 2.7, m.glide)
    const punch = longboard ? 0 : smooth(0.8, 1.11, m.glide) - smooth(1.11, 1.41, m.glide)
    const wave = longboard ? cheer * Math.sin(10 * m.glide) : 0
    const second = beach ? smooth(1.35, 1.57, m.glide) - smooth(1.57, 1.84, m.glide) : 0
    const bend =
      0.94 +
      (m.compression - 0.94) * rise +
      0.024 * Math.sin(3.1 * t) -
      0.14 * cheer +
      0.13 * (punch + second)
    // Board space: +Z nose, +X toes. Let the shoulders unwind before
    // the loaded rail releases. The spine compensates for the slope.
    const active = stand
    const pressure = m.bottomLoad * active
    const edge = hand * m.carve * active
    const look = hand * m.twist * active
    const trim = m.trim * active
    const tuck = m.tuck * active * (1 - Math.abs(edge))
    const snap = m.rebound * active
    // Hips settle over the fins, then move through the front knee.
    // Keep the upper body quiet under a low roof.
    const coil = m.coil * active
    const drive = m.extension * active * (1 - 0.46 * tuck)
    const balance = m.bank * 0.64 * active + edge * 0.39 + 0.14 * look + hand * 0.34 * pressure
    const strokeRoll = 0.115 * m.paddling * Math.sin(m.stroke) * (1 - press)
    const hip = joints[0]
    hip.position.set(
      (-0.052 - 0.09 * bend + 0.29 * balance - 0.047 * tuck) * stand,
      0.152 +
        0.105 * press * (1 - stand) +
        stand * (0.74 - 0.343 * bend - 0.063 * coil + 0.034 * drive - 0.1 * pressure),
      -0.17 +
        0.11 * press +
        stand * (0.133 * trim + 0.043 * drive - 0.035 * coil + 0.09 * m.pitch + 0.046 * tuck),
    )
    // The board moves first and the weight above it follows.
    hip.position.x += m.leanX
    hip.position.y += m.leanY
    hip.position.z += m.leanZ
    // Let the knees absorb the extra reach on a steep, upright ride-out.
    if (m.glide > 0) hip.position.y -= cheer * (0.028 + 0.074 * Math.abs(m.pitch))
    hip.rotation.set(
      1.55 * (1 - stand) + 0.18 * stand,
      (1.24 - 0.12 * drive + 0.08 * coil + 0.19 * edge - 0.12 * tuck) * stand,
      strokeRoll * 0.4,
      'YXZ',
    )
    // Lower the pelvis before either planted leg would have to stretch.
    if (stand === 1) {
      for (const side of [1, -1]) {
        const leg = side === 1 ? 3 : 9
        const socket = offset(0, leg).applyQuaternion(hip.quaternion)
        const dx = hip.position.x + socket.x + side * 0.028
        const dz = hip.position.z + socket.z + side * 0.344 + 0.067
        const span = offset(leg, leg + 1).length() + offset(leg + 1, leg + 2).length() - 0.006
        hip.position.y = Math.min(
          hip.position.y,
          0.11 - socket.y + Math.sqrt(Math.max(0, span * span - dx * dx - dz * dz)),
        )
      }
    }
    attach(0, 1)
    joints[1].rotation.set(
      (1.2 - 0.49 * press) * (1 - stand) +
        (0.18 +
          0.6 * bend +
          0.12 * coil -
          0.085 * drive +
          0.16 * trim +
          0.19 * m.pitch +
          0.13 * tuck +
          0.24 * pressure) *
          stand -
        0.9 * m.leanY,
      (0.85 + 0.48 * look - 0.17 * edge - 0.21 * cheer - 0.27 * tuck) * stand,
      strokeRoll - balance * stand + 0.08 * wave - 0.1 * second - 1.1 * m.leanX,
      'ZYX',
    )
    attach(1, 2)
    joints[2].rotation.set(
      0.37 * (1 - stand) + (0.08 + 0.35 * m.pitch + 0.11 * bend - 0.31 * cheer + 0.13 * punch) * stand,
      (0.09 + 0.73 * look - 0.12 * edge + 0.15 * wave + hand * 0.14 * tuck) * stand,
      -0.68 * m.bank * stand + 0.5 * m.leanX,
      'ZXY',
    )

    for (const s of [1, -1]) {
      const leg = s === 1 ? 3 : 9,
        arm = leg + 3
      attach(0, leg)
      const plant = s > 0 ? smooth(0.14, 0.39, d) : smooth(0.18, 0.51, d)
      const ankle = new V(s * 0.13, 0.14, -1.02).lerp(
        new V(-s * 0.028, 0.11, -s * 0.344 - 0.067),
        plant,
      )
      const kneeDir = new V(0.18, -1, 0).lerp(
        new V(
          0.94,
          0,
          0.71 + (s > 0 ? 0.42 * coil : 0.28 * drive) - s * 0.46 + 0.24 * edge + 0.19 * trim,
        ),
        press,
      )
      const stance = new T.Quaternion().setFromEuler(
        new T.Euler(1.56 * (1 - stand), (1.08 + s * 0.45) * stand, 0, 'YXZ'),
      )
      reach(leg, ankle, kneeDir, stance)
      joints[leg + 2].rotation.set(-1.19 * (1 - plant), (1.1 + s * 0.42) * plant, 0, 'YXZ')

      attach(1, arm)
      const stroke = m.stroke + (s > 0 ? Math.PI : 0)
      const shoulder = joints[arm].position
      // Long alternating pull, palms under the chest, then release as
      // the back foot plants. The leading hand points through the turn.
      const wrist = new V(0.32 * s, 0.085, 0.18)
        .lerp(
          new V(0.41 * s, 0.12 + 0.27 * Math.sin(stroke), 0.23 + 0.46 * Math.cos(stroke)),
          m.paddling,
        )
        .lerp(new V(0.205 * s, 0.075, 0.19), smooth(0, 0.145, d))
      const front = s < 0
      const low = Math.max(0, s * edge)
      const high = Math.max(0, -s * look)
      // Lead with the forward arm and let the trailing hand drop into
      // the turn. At the lip the arms separate to counter the tail slide.
      const armReach = new V(
        front ? -0.2 + 0.39 * look : 0.19 + 0.23 * edge - 0.28 * look,
        -0.29 + (front ? 0.12 : 0) - 0.22 * low + 0.29 * high + 0.13 * snap,
        front ? 0.35 + 0.1 * trim + 0.09 * snap : -0.26 + 0.16 * trim - 0.12 * snap,
      )
      // The arm nearest the wall skims it while the other balances
      // over the deck. Swap hands on opposite-breaking waves.
      if (hand === s) armReach.lerp(new V(s * 0.39, -0.24, front ? 0.19 : -0.21), tuck * 0.92)
      else armReach.lerp(new V(s * 0.2, -0.32, front ? 0.28 : -0.23), tuck * 0.74)
      // The lead hand reaches down the line first. The trailing arm
      // swings back for balance as the rear leg straightens.
      armReach.y += (front ? 0.14 : 0.07) * drive - (front ? 0.13 : 0.18) * coil
      armReach.z += front ? 0.11 * drive + 0.055 * coil : 0.105 * coil - 0.14 * drive
      armReach.add(shoulder)
      if (low > 0) armReach.lerp(new V(s * 0.55, 0.08, front ? 0.37 : -0.22), low * low)
      if (s === hand && pressure > 0)
        armReach.lerp(new V(s * 0.75, 0.06, front ? 0.47 : -0.23), pressure)
      if (m.glide > 0) {
        // The leading arm goes up first. Pull the other elbow back and
        // punch it skyward, then open both arms for the ride past camera.
        const raise = smooth(s < 0 ? 0.13 : 0.28, s < 0 ? 0.66 : 0.82, m.glide)
        // Longboarders wave, beach riders pump both arms twice, and
        // reef riders sweep their arms wide after coming out of the tube.
        const spread = reef ? smooth(1.36, 2.23, m.glide) : smooth(1.82, 2.53, m.glide)
        const pump = beach ? punch + second : s > 0 ? punch : 0
        const reachUp = new V(
          s * (0.22 + 0.17 * spread),
          0.44 - 0.33 * pump - 0.26 * spread,
          -s * (0.14 + 0.18 * spread) + 0.05,
        )
        if (longboard) {
          if (s < 0) reachUp.set(-0.14 + 0.21 * wave, 0.44 - 0.11 * spread, 0.16 + 0.07 * wave)
          else reachUp.set(0.32, 0.04 + 0.11 * cheer, -0.36)
        } else if (reef) {
          reachUp.y -= 0.22 * spread
          reachUp.z -= 0.09 * s * spread
        }
        armReach.lerp(reachUp.add(shoulder), raise)
      }
      // Arms are loose. They trail behind whatever the hips just did.
      armReach.add(new V(m.swingX, m.swingY, m.swingZ))
      wrist.lerp(armReach, smooth(0.22, 0.56, d))
      const pole = new V(0.68 * s, 0.42, -0.82).lerp(
        new V(s * 0.65, -0.75, front ? -0.78 : -0.94),
        stand,
      )
      if (m.glide > 0) pole.lerp(new V(s * 0.65, -0.38, -s * 0.82), smooth(0.1, 0.58, m.glide))
      reach(arm, wrist, pole, joints[1].quaternion)
      joints[arm + 2].quaternion.copy(joints[arm + 1].quaternion)
    }
  }
}

// Hang the skin on the points of a loose body. Hips and chest take their turn
// from three points each, and every limb from the way its joint folds.
function limp(joints: T.Bone[]) {
  const rest = joints.map((b) => b.position.clone())
  const v = (p: Vec) => new V(...p)
  const between = (a: Vec, b: Vec) => v(b).sub(v(a))
  const basis = (axes: [Vec, Vec, Vec]) =>
    new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().makeBasis(...(axes.map(v) as [V3, V3, V3])),
    )
  const still = new Body()
  const settled = {
    pelvis: basis(still.frame('pelvis')).invert(),
    chest: basis(still.frame('chest')).invert(),
  }
  const middle = v(shape[at.hipL]).add(v(shape[at.hipR])).multiplyScalar(0.5)
  const toHips = middle.sub(rest[0])
  // Swing a bone from where its parent holds it onto a new direction.
  const swing = (base: T.Quaternion, axis: T.Vector3, dir: T.Vector3) =>
    new T.Quaternion()
      .setFromUnitVectors(axis.clone().normalize().applyQuaternion(base), dir.clone().normalize())
      .multiply(base)
  return (body: Body, p: Vec[], origin: T.Vector3) => {
    const set = (i: number, point: Vec, q: T.Quaternion) => {
      joints[i].position.copy(v(point)).sub(origin)
      joints[i].quaternion.copy(q)
    }
    const pelvis = basis(body.frame('pelvis', p)).multiply(settled.pelvis)
    const chest = basis(body.frame('chest', p)).multiply(settled.chest)
    const hips = v(p[at.hipL]).add(v(p[at.hipR])).multiplyScalar(0.5)
    hips.sub(toHips.clone().applyQuaternion(pelvis))
    set(0, [hips.x, hips.y, hips.z], pelvis)
    set(1, p[at.spine], chest)
    set(
      2,
      p[at.neck],
      swing(chest, between(shape[at.neck], shape[at.head]), between(p[at.neck], p[at.head])),
    )
    for (const s of sides) {
      const leg = [`hip${s}`, `knee${s}`, `ankle${s}`, `toe${s}`] as const
      const arm = [`shoulder${s}`, `elbow${s}`, `hand${s}`] as const
      for (const [chain, first, base] of [
        [leg, s === 'L' ? 3 : 9, pelvis],
        [arm, s === 'L' ? 6 : 12, chest],
      ] as const) {
        const a = at[chain[0]],
          b = at[chain[1]],
          c = at[chain[2]]
        const upper = between(p[a], p[b]),
          lower = between(p[b], p[c])
        const top = between(shape[a], shape[b]),
          bottom = between(shape[b], shape[c])
        const q = swing(base, top, upper)
        // Roll the limb so that it folds about its own hinge.
        const dir = upper.clone().normalize()
        const fold = new V().crossVectors(upper, lower).divideScalar(upper.length() * lower.length())
        const hinge = chain === leg ? new V(1, 0, 0) : new V().crossVectors(top, bottom)
        hinge.applyQuaternion(q)
        hinge.addScaledVector(dir, -hinge.dot(dir)).normalize()
        const roll = Math.atan2(new V().crossVectors(hinge, fold).dot(dir), hinge.dot(fold))
        const sure = smooth(0.12, 0.45, fold.length())
        q.premultiply(
          new T.Quaternion().setFromAxisAngle(dir, T.MathUtils.clamp(roll, -1.5, 1.5) * sure),
        )
        const end = swing(q, bottom, lower)
        set(first, p[a], q)
        set(first + 1, p[b], end)
        if (chain === arm) set(first + 2, p[c], end)
        else {
          const toe = at[leg[3]]
          set(first + 2, p[c], swing(end, between(shape[c], shape[toe]), between(p[c], p[toe])))
        }
      }
    }
  }
}

export class Surfer extends T.Group {
  body = new T.Group()
  deck = board()
  private cord = leash()
  private ankle = new V()
  private plug = new V()
  private animate?: ReturnType<typeof rider>
  private bones?: T.Bone[]
  private loose?: ReturnType<typeof limp>
  // How the riding pose differed from the loose body when the fall began.
  private falling?: { crash: Wipeout; gap: { p: T.Vector3; q: T.Quaternion }[] }
  readonly ready: Promise<void>
  constructor(signal: AbortSignal, difficulty: Spot['difficulty']) {
    super()
    this.add(this.body, this.deck, this.cord.mesh)
    this.ready = new GLTFLoader().loadAsync('/rider.glb').then(({ scene }) => {
      type Part = T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>
      const parts: Part[] = []
      scene.traverse((o) => {
        if (o instanceof T.SkinnedMesh) parts.push(o as Part)
      })
      if (signal.aborted) {
        for (const { geometry, material } of parts) {
          geometry.dispose()
          material.map?.dispose()
          material.dispose()
        }
        return
      }
      for (const part of parts) {
        looks[part.material.name](part.material)
        part.castShadow = part.receiveShadow = true
        part.frustumCulled = false
      }
      const { bones } = parts[0].skeleton
      this.body.add(scene)
      this.animate = rider(bones, difficulty)
      this.bones = bones
      this.loose = limp(bones)
    })
  }
  pose(m: Motion, hand: number) {
    this.deck.position.set(0, 0, 0)
    this.deck.rotation.set(0, 0, 0)
    this.falling = undefined
    this.animate?.(m, hand)
    this.trailLeash(m.time)
  }
  // Both ends of the leash in the space of this group.
  private leashEnds() {
    this.body.updateMatrix()
    this.deck.updateMatrix()
    // Bones sit side by side under the skin, so each position is in body space.
    if (this.bones) this.ankle.copy(this.bones[5].position).applyMatrix4(this.body.matrix)
    this.plug.set(0, 0.05, -0.87).applyMatrix4(this.deck.matrix)
    this.cord.mesh.visible = !!this.bones
  }
  // Drag the slack in a loop behind the tail.
  private trailLeash(time: number) {
    this.leashEnds()
    const { ankle: a, plug: b } = this
    const end = b.z
    const sway = 0.05 * Math.sin(time * 5.3)
    this.cord.draw([
      a,
      new V(a.x * 0.6 + 0.12, 0.075, (a.z + end) / 2),
      new V(0.13 + sway, 0.03, end - 0.18),
      new V(0.05 + 1.6 * sway, 0, end - 0.55 - 0.06 * Math.sin(time * 7.1)),
      new V(-0.05 + sway, 0.02, end - 0.2),
      b,
    ])
  }
  // Follow the loose body, board and leash wherever the water takes them.
  tumble(s: Simulation, crash: Wipeout) {
    const { rider, plank, body } = crash
    if (this.falling?.crash !== crash) this.letGo(s, crash)
    this.position.set(rider.x, rider.y, rider.z)
    this.rotation.set(0, 0, 0)
    this.deck.position.set(...plank.p).sub(this.position)
    this.deck.quaternion.set(...plank.turn)
    this.cord.mesh.visible = !!this.bones
    this.cord.draw(crash.cord.p.map((p) => new V(...p).sub(this.position)))
    if (!this.bones || !this.loose) return
    this.loose(body, body.p, this.position)
    // Ease out of the riding pose instead of snapping to the loose one.
    const keep = 1 - smooth(0, 0.26, crash.elapsed)
    if (!keep || !this.falling) return
    const hips = this.bones[0].quaternion.clone()
    for (const [i, { p, q }] of this.falling.gap.entries()) {
      const b = this.bones[i]
      b.position.add(p.clone().multiplyScalar(keep).applyQuaternion(hips))
      b.quaternion.multiply(new T.Quaternion().slerp(q, keep))
    }
  }
  private letGo(s: Simulation, crash: Wipeout) {
    if (!this.bones || !this.loose) return
    this.pose(s, s.ocean.spot.hand)
    const turn = new T.Quaternion().setFromEuler(new T.Euler(-s.pitch, s.yaw, s.bank, 'YXZ'))
    const riding = this.bones.map((b) => ({
      p: b.position.clone().applyQuaternion(turn),
      q: turn.clone().multiply(b.quaternion),
    }))
    this.loose(crash.body, crash.start, new V(s.x, s.y, s.z))
    const hips = this.bones[0].quaternion.clone().invert()
    const gap = this.bones.map((b, i) => ({
      p: riding[i].p.sub(b.position).applyQuaternion(hips),
      q: b.quaternion.clone().invert().multiply(riding[i].q),
    }))
    this.falling = { crash, gap }
  }
}
