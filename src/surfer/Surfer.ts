import * as T from 'three'
import type { Simulation, RideFrame } from '../engine/Simulation'
import type { Spot } from '../locations/cloud9'
import type { HoldDown, Wipeout } from '../engine/Wipeout'
import { smooth } from '../ocean/wave'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
const V = T.Vector3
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
function rider(mesh: T.SkinnedMesh, difficulty: Spot['difficulty']) {
  const longboard = difficulty === 'Beginner'
  const beach = difficulty === 'Intermediate'
  const reef = difficulty === 'Advanced' || difficulty === 'Expert'
  const joints = mesh.skeleton.bones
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

  // Short, windswept hair, in head-local coordinates.
  const hair = loft(
    joints[2],
    0x211912,
    [
      [0.084, 0.048, 0.035, 0, -0.027],
      [0.117, 0.078, 0.068, 0, -0.004],
      [0.157, 0.091, 0.098, 0, 0.016],
      [0.181, 0.093, 0.111, 0, 0.041],
      [0.212, 0.081, 0.098, -0.009, 0.038],
      [0.241, 0.051, 0.058, -0.015, 0.027],
      [0.254, 0, 0, -0.02, 0.018],
    ],
    32,
  )
  const locks = hair.geometry.attributes.position
  for (let i = 0; i < locks.count; i++) {
    const wave = Math.sin(i * 3.71) * 0.003 + Math.sin(i * 0.78) * 0.002
    locks.setY(i, locks.getY(i) + wave)
  }
  hair.geometry.computeVertexNormals()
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
  return (m: Motion, hand: number, fall: number, hold?: HoldDown, seed = 0) => {
    const { time: t, duration: d } = m
    const press = smooth(0, 0.23, d)
    const stand = hold ? 1 : smooth(0.12, 0.5, d)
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
    const active = (1 - fall) * stand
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
    const strokeTime = hold?.time ?? 0
    const swimming = hold?.recovery ?? 0
    const drift = smooth(0, 0.5, strokeTime)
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
    // Let the knees absorb the extra reach on a steep, upright ride-out.
    if (m.glide > 0) hip.position.y -= cheer * (0.028 + 0.074 * Math.abs(m.pitch))
    hip.rotation.set(
      1.55 * (1 - stand) + 0.18 * stand,
      (1.24 - 0.12 * drive + 0.08 * coil + 0.19 * edge - 0.12 * tuck) * stand,
      strokeRoll * 0.4,
      'YXZ',
    )
    // Lower the pelvis before either planted leg would have to stretch.
    if (stand === 1 && !fall) {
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
          stand,
      (0.85 + 0.48 * look - 0.17 * edge - 0.21 * cheer - 0.27 * tuck) * stand,
      strokeRoll - balance * stand + 0.08 * wave - 0.1 * second,
      'ZYX',
    )
    attach(1, 2)
    joints[2].rotation.set(
      0.37 * (1 - stand) + (0.08 + 0.35 * m.pitch + 0.11 * bend - 0.31 * cheer + 0.13 * punch) * stand,
      (0.09 + 0.73 * look - 0.12 * edge + 0.15 * wave + hand * 0.14 * tuck) * stand,
      -0.68 * m.bank * stand * (1 - fall),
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
      // Arms and legs trail the spin of the body, never the same way twice.
      const flail = (n: number) => fall * Math.sin(t * (5.1 + 2.4 * seed) + seed * 40 + s * 1.9 + n)
      if (fall)
        ankle.lerp(
          new V(
            s * 0.25 + 0.09 * flail(0),
            0.32 + s * 0.14 * (1 - 2 * seed) + 0.13 * flail(1.7),
            s * 0.41 - 0.18 + 0.15 * flail(3.1),
          ),
          fall,
        )
      const sweep = Math.sin(strokeTime * 5.3 + s * 1.6)
      if (hold) ankle.lerp(new V(0.26 * s, 0.33 + 0.19 * sweep, 0.34 * s - 0.14 + 0.12 * sweep), drift)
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
      wrist
        .lerp(armReach, smooth(0.22, 0.56, d))
        .lerp(
          new V(
            0.4 * s + 0.07 * flail(2.2),
            0.17 + 0.19 * s * (1 - 2 * seed) + 0.2 * drift * sweep + 0.15 * flail(0.6),
            -0.21 * s + 0.23 * drift * sweep + 0.17 * flail(4),
          ).add(shoulder),
          fall,
        )
        .lerp(new V(0.38 * s, -0.19 + 0.14 * sweep, 0.29 * sweep).add(shoulder), swimming)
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

export class Surfer extends T.Group {
  body = new T.Group()
  deck = board()
  private cord = leash()
  private ankle = new V()
  private plug = new V()
  private animate?: ReturnType<typeof rider>
  private bones?: T.Bone[]
  readonly ready: Promise<void>
  constructor(signal: AbortSignal, difficulty: Spot['difficulty']) {
    super()
    this.add(this.body, this.deck, this.cord.mesh)
    this.ready = new GLTFLoader().loadAsync('/rider.glb').then(({ scene }) => {
      const mesh = scene.getObjectByName('Rider') as T.SkinnedMesh
      ;(mesh.material as T.Material).dispose()
      if (signal.aborted) {
        mesh.geometry.dispose()
        return
      }
      const suit = new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.42,
        side: T.DoubleSide,
      })
      // Pattern the neoprene in the rest pose so panels flex with the skeleton.
      suit.onBeforeCompile = (shader) => {
        shader.vertexShader =
          'varying vec3 pattern;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n pattern=position;',
          )
        shader.fragmentShader =
          'varying vec3 pattern;\n' +
          shader.fragmentShader
            .replace(
              '#include <color_fragment>',
              `#include <color_fragment>
          if(diffuseColor.b>diffuseColor.r) {
            vec3 p=vec3(abs(pattern.x),pattern.yz);
            float shoulder=p.y+.63*p.x;
            vec3 fabric=mix(vec3(.004,.009,.016),vec3(.012,.083,.12),smoothstep(.605,.61,shoulder));
            if(p.x>.29 && p.y>.25){
              float band=p.y-.72*p.x;
              if(abs(band-.17)<.031 || abs(band-.116)<.006)fabric=vec3(.98,.085,.013);
            }
            if(p.z<0. && p.x<.008 && p.y>.25) fabric=vec3(.003);
            if(p.y<-.09 && p.y>-.148)fabric=vec3(.94,.08,.01);
            diffuseColor.rgb=fabric;
          }`,
            )
            .replace(
              '#include <opaque_fragment>',
              `
          float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
          outgoingLight+=vec3(.09,.14,.18)*rim+diffuseColor.rgb*.14;
          #include <opaque_fragment>`,
            )
      }
      mesh.material = suit
      mesh.castShadow = mesh.receiveShadow = true
      mesh.frustumCulled = false
      this.body.add(scene)
      this.animate = rider(mesh, difficulty)
      this.bones = mesh.skeleton.bones
    })
  }
  pose(m: Motion, hand: number, fall = 0, hold?: HoldDown, seed = 0) {
    this.body.position.set(0, 0, 0)
    this.body.rotation.set(0, 0, 0)
    this.deck.position.set(0, 0, 0)
    this.deck.rotation.set(0, 0, 0)
    this.animate?.(m, hand, fall, hold, seed)
    if (!fall) this.trailLeash(m.time)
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
  private stretchLeash(crash: Wipeout) {
    this.leashEnds()
    const { ankle: a, plug } = this
    const { elapsed: t, seed } = crash
    const b = plug
    if (crash.snapped && t > 0.45) {
      // Leave the broken end trailing from the ankle.
      b.set(Math.sin(t * 3 + seed * 9) * 0.5, -0.5 - 0.2 * Math.sin(t * 4), -0.7).add(a)
    }
    const slack = Math.max(0, crash.leash - a.distanceTo(b))
    const points = [a]
    for (const k of [0.25, 0.5, 0.75]) {
      const belly = Math.sin(Math.PI * k) * slack * 0.42
      const whip = belly * Math.sin(t * 6.2 + k * 7 + seed * 20)
      points.push(
        new V(whip, -0.55 * belly + 0.4 * whip, belly * Math.cos(t * 4.1 + k * 5)).add(
          a.clone().lerp(b, k),
        ),
      )
    }
    this.cord.draw([...points, b])
  }
  tumble(s: Simulation, crash: Wipeout) {
    const { rider, board, elapsed: t, skip, side, tumble, deck } = crash
    const { hold } = crash
    this.pose(s, s.ocean.spot.hand, Math.max(0.001, smooth(0, 0.25, t)), hold, crash.seed)
    this.position.set(rider.x, rider.y, rider.z)
    this.rotation.set(0, 0, 0)
    // Rotate about the hips instead of swinging the whole rider by the ankles.
    this.body.rotation.set(
      -s.pitch + t * tumble.pitch,
      s.yaw + side * t * tumble.yaw,
      s.bank + side * t * tumble.roll,
      'YXZ',
    )
    if (hold) {
      // Keep the entry orientation, then roll with the whitewater before
      // bringing the head upright. Use a quaternion to avoid an extra spin.
      const { spin, recovery, time } = hold
      this.body.rotation.set(
        -s.pitch + crash.impact * tumble.pitch + spin * (0.55 + 0.52 * crash.seed),
        s.yaw +
          side * (crash.impact * tumble.yaw + 0.92 * Math.sin(spin * (0.45 + 0.36 * hold.luck[0]))),
        s.bank + side * (crash.impact * tumble.roll + spin * (0.98 - 0.6 * crash.seed)),
        'YXZ',
      )
      const upright = new T.Quaternion().setFromEuler(
        new T.Euler(
          -0.19 + 0.06 * Math.cos(time * 4),
          -0.48 * side + 0.9 * (hold.luck[1] - 0.5),
          0.08 * Math.sin(time * 3),
          'YXZ',
        ),
      )
      this.body.quaternion.slerp(upright, recovery)
    }
    this.body.position.set(0, -0.8, 0).applyQuaternion(this.body.quaternion)
    this.deck.position.set(board.x, board.y, board.z).sub(this.position)
    const spin = skip < 0 ? t : skip + 0.28 * (1 - Math.exp(-4 * (t - skip)))
    const airborne = skip < 0 ? 1 : 1 - smooth(0, 0.63, t - skip)
    this.deck.rotation.set(
      (-s.pitch + deck.pitch * spin) * airborne,
      s.yaw + side * spin * deck.yaw,
      (s.bank + side * spin * deck.roll) * airborne,
      'YXZ',
    )
    this.stretchLeash(crash)
  }
}
