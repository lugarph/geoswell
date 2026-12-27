import * as T from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

import village from './unstad.json'

type Field = (x: number, z: number) => number
const wood = 0x925938,
  dark = 0x53372a,
  white = 0xfff8df,
  glass = 0x255263,
  red = 0xcb3526
const hues = [0xe75b30, 0xe33364, 0x22babc, 0xffca31, 0x8d47a3, 0x70ac46, 0x2862b5]
const v = T.Vector3
// Beside the road from Unstad's beach up through the village.
export const streetLamps = [
  [150, 288],
  [215, 322],
  [262, 372],
  [330, 412],
  [395, 445],
  [452, 470],
  [505, 392],
  [548, 330],
  [588, 238],
  [604, 120],
  [455, 560],
  [458, 640],
  [462, 730],
]
// Batch the static scenery. Each location supplies only its own shoreline objects.
export function landmarks(
  id: string,
  coast: Field,
  ground: Field,
  random: () => number,
  stone: T.Material,
  walls: T.Material,
) {
  const rocks: T.BufferGeometry[] = []
  const pieces: T.BufferGeometry[] = []
  // Windows and lamps that shine by themselves after dark.
  const lamps: T.BufferGeometry[] = []
  const tint = () => hues[Math.floor(random() * hues.length)]
  function add(shape: T.BufferGeometry, x: number, y: number, z: number, color: number) {
    const g = shape.index ? shape.toNonIndexed() : shape
    g.deleteAttribute('uv')
    const pos = g.attributes.position,
      n = g.attributes.normal
    const colors = new Float32Array(pos.count * 3),
      c = new T.Color(color)
    for (let i = 0; i < pos.count; i++) {
      const shade = 0.85 + 0.15 * n.getY(i)
      colors[i * 3] = c.r * shade
      colors[i * 3 + 1] = c.g * shade
      colors[i * 3 + 2] = c.b * shade
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    pieces.push(g.translate(x, y, z))
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    yaw = 0,
  ) {
    add(new T.BoxGeometry(w, h, d).rotateY(yaw), x, y, z, color)
  }
  function beam(
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    r: number,
    color: number,
  ) {
    const span = new v(a - x, b - y, c - z)
    const g = new T.CylinderGeometry(r, r, span.length(), 6)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new v(0, 1, 0), span.normalize()))
    add(g, (x + a) / 2, (y + b) / 2, (z + c) / 2, color)
  }
  function oval(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    yaw = 0,
  ) {
    add(new T.SphereGeometry(1, 14, 9).scale(w, h, d).rotateY(yaw), x, y, z, color)
  }
  function rock(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    detail = 5,
  ) {
    const g = new T.IcosahedronGeometry(1, detail)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i),
        b = p.getY(i),
        c = p.getZ(i)
      // Square off the ball, then split it along joints and worn ledges.
      const square = (a ** 6 + b ** 6 + c ** 6) ** (-1 / 6)
      const joint =
        Math.abs(Math.sin(2.3 * a + 1.1 * c + z)) * Math.abs(Math.cos(2.1 * c - 0.9 * a + x))
      const r =
        square * (0.8 + 0.3 * Math.sqrt(joint)) +
        0.07 * Math.sin(4 * a + 6 * b + z) +
        0.05 * Math.cos(9 * c + 5 * b + x)
      const ledge = 0.05 * Math.abs(Math.sin(8 * b + 1.4 * a + z)) + 0.02 * Math.sin(23 * b + 9 * c + x)
      p.setXYZ(i, a * (r + ledge), b * r, c * (r + ledge))
    }
    // Shade the real surface, with no seams between its faces.
    g.deleteAttribute('normal')
    g.deleteAttribute('uv')
    const stone = mergeVertices(g, 1e-3)
    stone.computeVertexNormals()
    const lean = (random() - 0.5) * 0.24
    const solid = stone
      .toNonIndexed()
      .scale(w, h, d)
      .rotateZ(lean)
      .rotateY(random() * 0.9 - 0.2)
    add(solid, x, y, z, color)
    rocks.push(pieces.pop()!)
  }
  function shore(x: number, from = 0) {
    let z = from
    while (z < 920 && coast(x, z) < 128) z++
    return z
  }
  function roof(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    add(
      new T.ConeGeometry(1, h, 4).rotateY(Math.PI / 4).scale(w * 0.75, 1, d * 0.75),
      x,
      y + h / 2,
      z,
      color,
    )
    box(x, y, z, w, 0.22, d, dark)
  }
  function cabana(x: number, z: number, w: number, top: number, body: number) {
    const y = ground(x, z)
    box(x, y + 0.55, z, w, 1.3, w * 0.8, dark)
    box(x, y + 2.5, z + 1, w * 0.84, 3.5, w * 0.51, body)
    box(x, y + 2.5, z - w * 0.255 + 0.92, w * 0.46, 2.6, 0.21, glass)
    for (const i of [-1, 1]) box(x + i * w * 0.44, y + 2.55, z - w * 0.34, 0.23, 4.3, 0.23, wood)
    roof(x, y + 4.22, z, w * 1.15, 2.4, w, top)
    for (let i = 0; i < 5; i++)
      box(x, y + 0.2 * i, z - w * 0.4 - 1.4 + i * 0.34, w * 0.42, 0.2, 0.45, wood)
  }
  function parasol(x: number, z: number, r: number, color: number, trim = false) {
    const y = ground(x, z)
    box(x, y + 1, z, 0.09, 2.65, 0.09, wood)
    const canopy = new T.ConeGeometry(r, 0.72, 48, 5, true)
    const cloth = canopy.attributes.position
    for (let j = 0; j < cloth.count; j++) {
      const angle = Math.atan2(cloth.getX(j), cloth.getZ(j))
      const radius = Math.hypot(cloth.getX(j), cloth.getZ(j)) / r
      const sag = (1 - Math.cos(angle * 12)) * 0.046 * radius
      cloth.setY(j, cloth.getY(j) - sag + 0.11 * Math.sin(radius * Math.PI))
    }
    canopy.computeVertexNormals()
    add(canopy, x, y + 2.55, z, color)
    oval(x, y + 2.93, z, 0.083, 0.094, 0.083, wood)
    if (trim) {
      add(new T.CylinderGeometry(r, r, 0.19, 14), x, y + 2.16, z, color)
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * i * 0.2
        box(x + Math.cos(a) * r, y + 2.02, z + Math.sin(a) * r, 0.065, 0.29, 0.065, white)
      }
    }
    for (const sign of [-1, 1]) {
      const u = x + sign * 0.72
      oval(u, ground(u, z - 1) + 0.36, z - 1, 0.65, 0.47, 1.02, trim ? tint() : white, sign * 0.33)
    }
  }
  function boards(x: number, z: number, count: number) {
    const y = ground(x, z)
    for (const i of [-1, 1]) box(x + i * count * 0.33, y + 0.6, z, 0.12, 1.45, 0.14, wood)
    box(x, y + 1.2, z, count * 0.67, 0.14, 0.16, wood)
    for (let i = 0; i < count; i++) {
      const height = 1.05 + random() * 0.46
      add(
        new T.SphereGeometry(1, 9, 14).scale(0.3, height, 0.095).rotateX(0.26).rotateZ(-0.12),
        x + (i - count * 0.5) * 0.65,
        y + height - 0.03,
        z - 0.25,
        tint(),
      )
    }
  }
  function flag(x: number, y: number, z: number, h: number, color: number) {
    beam(x, y, z, x + 0.2, y + h, z, 0.056, wood)
    add(new T.PlaneGeometry(0.62, h * 0.62, 3, 8).rotateZ(-0.1), x + 0.54, y + h * 0.66, z, color)
  }
  function canoe(x: number, y: number, z: number, color: number, rig = false) {
    oval(x, y, z, 4.5, 0.56, 0.74, color)
    oval(x, y + 0.29, z, 4.15, 0.32, 0.61, white)
    oval(x, y + 0.42, z, 3.8, 0.19, 0.47, dark)
    for (const s of [-1, 1]) {
      beam(x + s * 2, y + 0.55, z - 2, x + s * 2, y + 0.55, z + 2, 0.08, wood)
      beam(x - 3, y, z + s * 2, x + 3, y, z + s * 2, 0.13, white)
      for (const k of [-1, 1])
        beam(x + s * 2, y + 0.55, z + k * 2, x + s * 2, y, z + k * 2, 0.065, wood)
    }
    if (rig) {
      beam(x - 1, y + 0.4, z, x - 1, y + 10, z, 0.085, white)
      for (const s of [-1, 1]) {
        const g = new T.BufferGeometry()
        g.setAttribute(
          'position',
          new T.Float32BufferAttribute([-0.9, 9.8, 0, -0.9, 0.9, 0, s * 4, 0.9, 0], 3),
        )
        g.computeVertexNormals()
        add(g, x, y, z, s === 1 ? color : white)
      }
    }
  }
  function surfTower(x: number, z: number, y: number, levels: number, timber: boolean) {
    const frame = timber ? dark : 0xcad6d8
    for (let tier = -1; tier < levels; tier++) {
      const b = y + tier * 3.2
      for (let s of [-1, 1]) {
        for (let k of [-1, 1])
          beam(x + s * 5, b - 1, z + k * 3.8, x + s * 5, b + 3.2, z + k * 3.8, 0.18, frame)
        for (let j = -2; j < 2; j++) {
          const u = x + j * 2.5
          const h = tier < 0 ? 3.1 : 1.1
          for (const d of [0, 1])
            beam(u, b + d * h, z + s * 3.8, u + 2.5, b + (1 - d) * h, z + s * 3.8, 0.078, frame)
          const w = z + j * 1.9
          for (const d of [0, 1])
            beam(x + s * 5, b + d * h, w, x + s * 5, b + (1 - d) * h, w + 1.9, 0.08, frame)
        }
      }
      if (tier < 0) continue
      box(x, b, z, 10.8, 0.32, 8.1, timber ? wood : white)
      for (const s of [-1, 1]) {
        box(x, b + 1.15, z + s * 3.8, 10.2, 0.14, 0.16, frame)
        box(x + s * 5, b + 1.15, z, 0.18, 0.15, 7.7, frame)
      }
      if (!timber) {
        box(x, b + 1.62, z + 0.6, 8.9, 2.85, 5.3, white)
        box(x, b + 1.9, z - 2.07, 8.4, 1.42, 0.12, glass)
        for (let i = -3; i <= 3; i++) box(x + i, b + 1.9, z - 2.16, 0.08, 1.52, 0.12, frame)
        box(x, b + 0.67, z - 3.98, 10, 0.96, 0.12, tier === 1 ? 0x128796 : 0x14325d)
      }
    }
    roof(x, y + levels * 3.2, z, 12.6, 2.2, 10, timber ? 0x7b513a : 0xd9c385)
  }
  if (id === 'cloud9') {
    surfTower(-15.46, 201.56, 2, 3, true)
    for (let i = 0; i < 3; i++) {
      const x = -18.3 + i * 2.9
      flag(x, 11.6, 202, 2.8, [0xf5f0dc, 0xee5641, 0x43b5ab][i])
    }
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 13; j++) {
        const t = j / 12
        box(-12, 2.25 + i * 3.2 + t * 3.12, 199 + t * 5, 1.45, 0.13, 0.45, wood)
      }
    for (let i = 0; i < 7; i++) {
      const x = -20.46 + 1.65 * i
      box(x, 5.25, 197.7, 0.13, 6.2, 0.13, wood)
    }
    for (let i = 0; i < 23; i++) {
      const x = -21.2 + i * 0.52
      beam(x, 11.68, 196.62, -15.46 + (x + 15.46) * 0.05, 13.84, 201.38, 0.046, 0xb78961)
    }
    canoe(12, 0.15, 224, 0x4ed6db)
    canoe(-33, 0.12, 253, 0xe8a84f)
  }
  if (id === 'seminyak') {
    for (let x = -607; x < -432; x += 4.7) {
      const z = shore(x)
      for (let row = 0; row < 3; row++) {
        if (random() < 0.13) continue
        parasol(x + random(), z + 9 + row * 4.3 + random(), 1.87, tint(), true)
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = -562 + i * 12,
        z = shore(x) + 41
      cabana(x, z, 11, 0x8b4f38, tint())
      flag(x + 4, ground(x, z - 6), z - 6, 6, tint())
    }
    for (let i = 0; i < 11; i++) {
      const x = -594 + 14 * i,
        z = shore(x) + 5,
        y = ground(x, z)
      beam(x, y, z, x, y + 4.2, z, 0.068, wood)
      const next = shore(x + 14) + 5
      if (i === 10) continue
      for (let j = 0; j < 9; j++) {
        const t = j / 9
        const u = x + 14 * t,
          f = z + (next - z) * t,
          h = y + 4.2 - 0.84 * Math.sin(Math.PI * t)
        oval(u, h - 0.2, f, 0.13, 0.19, 0.13, 0xffc251)
        beam(
          u,
          h,
          f,
          u + 14 / 9,
          y + 4.2 - 0.84 * Math.sin(Math.PI * (t + 1 / 9)),
          f + (next - z) / 9,
          0.018,
          dark,
        )
      }
    }
  }
  if (id === 'uluwatu') {
    // The cliff-side terraces face the reef above Suluban's narrow cleft.
    for (let x = -76; x < 248; x += 6 + random() * 7) {
      const z = shore(x)
      if (x > 14 && x < 46) continue
      for (let i = 0; i < 4; i++)
        rock(
          x,
          2 + i * 6,
          z + 5 + i * 4,
          9 + random() * 6,
          5.4 + random() * 1.8,
          9 + random() * 5,
          [0x6a6259, 0xa69c8a, 0xc9bda5, 0xbdb49d][i],
        )
    }
    for (const x of [13, 48, 76, 155]) {
      const z = shore(x) - 12
      rock(x, 3, z, 8, 8, 10, 0xbdaa82)
      rock(x, 10, z, 7, 3, 6, 0x668147)
    }
    for (let i = 0; i < 27; i++) {
      const u = 25 + i * 0.4
      box(u, 1.1 + i * 0.58, 240 + i * 1.33, 3, 0.66, 1.41, 0xebcca5)
    }
    for (let i = 0; i < 6; i++) {
      const x = 63 + i * 17,
        z = shore(x) + 27
      const y = ground(x, z + 4)
      for (let j = 0; j < 2; j++) {
        const b = y - j * 4.7,
          p = z - j * 8
        box(x, b - 4, p, 17, 8, 13, 0x886348)
        box(x, b, p, 18, 0.53, 14, 0xefe2c2)
        for (let k = -7; k <= 7; k += 2) box(x + k, b + 0.65, p - 6.9, 0.09, 1.4, 0.09, dark)
        box(x, b + 1.31, p - 6.9, 17, 0.11, 0.09, wood)
        for (let k = -6; k <= 6; k += 6) {
          box(x + k, b + 1.52, p, 0.12, 3, 0.12, wood)
          add(new T.ConeGeometry(2.65, 0.86, 10), x + k, b + 3, p, white)
        }
      }
      roof(x, y + 5, z + 10, 16, 4, 11, 0x704230)
      box(x, y + 2, z + 10, 15, 5, 10, 0xf3ddbe)
      for (let u = -5; u <= 5; u += 2.5) box(x + u, y + 2.2, z + 4.95, 2.21, 3.55, 0.18, glass)
      box(x, y + 4.15, z + 4.5, 15.2, 0.2, 1.4, wood)
    }
  }
  if (id === 'waikiki') {
    // The historic pink wing faces the beach in front of the newer towers.
    const pink = 0xf99d92,
      tile = 0x526f64
    for (const [x, z, w, h] of [
      [256, 338, 59, 22],
      [212, 328, 28, 24],
      [301, 322, 32, 23],
      [256, 317, 26, 13],
    ]) {
      const y = ground(x, z)
      box(x, y + h / 2 - 3, z, w, h + 6, 24, pink)
      roof(x, y + h, z, w + 1, 3.6, 25, tile)
      for (let j = -w / 2 + 2; j < w / 2 - 1; j += 3.4) {
        for (let k = 2; k < h - 1; k += 3.3) {
          box(x + j, y + k, z - 12.06, 1.48, 2, 0.18, glass)
          box(x + j, y + k - 1, z - 12.23, 1.93, 0.21, 0.48, white)
        }
      }
      box(x, y + h - 0.35, z - 12, w + 1, 0.65, 1, 0xffd3b8)
      for (const side of [-1, 1]) {
        const a = x + side * (w / 2 - 2)
        box(a, y + h, z - 8, 5, 7, 6, pink)
        add(new T.SphereGeometry(2.64, 12, 7), a, y + h + 3.2, z - 8, 0xed976e)
        box(a, y + h + 1, z - 11.2, 1.7, 2.7, 0.3, dark)
      }
    }
    for (let i = 0; i < 16; i++) {
      const x = 22 + i * 31,
        z = 438 + random() * 145,
        h = 48 + random() * 74
      box(x, h * 0.5, z, 25, h, 22, i % 2 ? white : 0xaac6ce)
      for (let j = 9; j < h; j += 4) {
        box(x, j, z, 23, 2.3, 22.34, 0x587589)
        box(x, j, z, 25.35, 2.3, 19, 0x526e80)
        box(x, j - 1.2, z, 26, 0.25, 23, white)
      }
    }
    for (let x = 187; x < 345; x += 5) {
      const z = shore(x)
      if (z < 185) continue
      parasol(x, z + 12 + random() * 4, 2, 0xf4879b)
    }
    canoe(175, 0.21, 238, 0xf34549, true)
    canoe(335, 0.19, 170, 0xf0b443, true)
  }
  if (id === 'pipeline') {
    const x = 175,
      z = 190,
      y = ground(x, z)
    for (const side of [-1, 1]) {
      for (const k of [-1, 1])
        beam(x + side * 1.8, y - 0.4, z + k * 1.65, x + side * 1.5, y + 3.55, z + k * 1.5, 0.13, white)
      beam(x - 1.7, y, z + side * 1.6, x + 1.7, y + 3, z + side * 1.6, 0.09, white)
    }
    box(x, y + 2.62, z, 5.3, 0.32, 5, white)
    box(x, y + 3.56, z, 3.52, 1.62, 3.6, white)
    box(x, y + 5, z, 3.72, 1.58, 3.8, glass)
    for (const k of [-1, 1])
      for (const side of [-1, 1]) box(x + 1.86 * side, y + 5, z + 1.87 * k, 0.14, 1.75, 0.14, white)
    roof(x, y + 5.82, z, 5.8, 0.68, 5.8, white)
    for (let i = 0; i < 11; i++) box(x - 2.12, y + 0.24 * i, z - 6 + i * 0.38, 1.05, 0.19, 0.42, white)
    for (const s of [-1, 1])
      beam(x - 2.12 + s * 0.47, y - 0.5, z - 6, x - 2.12 + s * 0.47, y + 2.49, z - 1.9, 0.089, white)
    for (let i = 0; i < 6; i++) box(x - 2.6, y + 0.29 * i, z - 6 + i * 0.6, 0.08, 1.74, 0.08, white)
    for (const k of [-1, 1])
      beam(x - 2.13 + 0.55 * k, y + 0.86, z - 6, x - 2.13 + 0.55 * k, y + 3.67, z - 1.9, 0.061, white)
    box(x, y + 3.7, z - 1.83, 2, 0.74, 0.1, 0xffc824)
    for (const a of [x + 4, x - 8]) flag(a, ground(a, z - 6), z - 6, 4.6, red)
    for (const a of [x + 2.5, x + 2.95]) oval(a, y + 2.1, z - 0.5, 0.19, 1.97, 0.44, 0xff3939)
    boards(181, z - 2, 6)
    for (let j = 0; j < 10; j++) {
      const a = 42 + j * 24
      if (Math.abs(a - x) > 22) cabana(a, shore(a) + 78, 11 + random() * 5, 0x655553, white)
    }
  }
  if (id === 'teahupoo') {
    surfTower(-53, 111, 3.8, 3, false)
    for (const s of [-1, 1])
      for (const k of [-1, 1])
        beam(-53 + s * 5, -3, 111 + 3.8 * k, -53 + s * 5, 4, 111 + 3.8 * k, 0.29, white)
    for (let i = 0; i < 7; i++) {
      const x = -102 + random() * 128,
        z = 141 + random() * 45
      oval(x, 0.27, z, 4.4, 0.79, 1.64, white)
      box(x, 0.92, z, 7, 0.38, 2.66, 0x184556)
      for (const side of [-1, 1])
        for (const k of [-1, 1]) box(x + side * 2, 1.8, z + k, 0.07, 2, 0.07, white)
      box(x, 2.8, z, 5.3, 0.15, 2.7, i % 2 ? white : 0x1c6689)
    }
  }
  if (id === 'mavericks') {
    // Weathered outcrops below the marine terrace, with smaller stacks offshore.
    for (let i = 0; i < 117; i++) {
      const x = 322 + random() * 396,
        z = shore(x, 220) + random() * 34 - 15
      const r = 3 + random() * 10
      rock(x, 0, z, r, r * (0.42 + random() * 0.84), r * 0.86, i % 3 ? 0x736252 : 0x9d826c)
    }
    for (const [x, z] of [
      [133, 148],
      [192, 195],
      [267, 209],
      [336, 233],
      [508, 181],
      [627, 207],
    ]) {
      for (let i = 0; i < 9; i++) {
        const r = (1 - i / 10) * (6 + random() * 6)
        rock(x + random() * 38, 0, z + random() * 23, r, r * 0.68, r * 0.8, 0x524e47)
      }
    }
    // Low station buildings and the radome on the skyline.
    const base = 35
    for (const [x, z, w, d] of [
      [472, 370, 26, 22],
      [504, 387, 32, 16],
      [521, 365, 12, 18],
      [483, 407, 24, 12],
    ]) {
      box(x, base, z, w, 11, d, 0xd3caba)
      box(x, base + 5.6, z, w + 0.7, 0.56, d + 0.7, 0x82786b)
      box(x, base + 3.5, z - d / 2, w * 0.84, 1.25, 0.2, glass)
    }
    add(new T.CylinderGeometry(9, 10, 7, 32), 472, 43, 370, 0xc4c2bd)
    oval(472, 52, 370, 11.4, 11.4, 11.4, 0xf5f5ed)
    for (const x of [453, 537]) {
      beam(x, 34, 385, x, 62, 385, 0.29, 0x8b8275)
      for (const k of [-1, 1]) beam(x, 59, 385, x + k * 8, 34, 385, 0.063, dark)
    }
  }
  if (id === 'nazare') {
    // Irregular seaward parapet around the beacon on the point.
    const outline = [
      [-191, 335],
      [-207, 319],
      [-205, 315],
      [-217, 303],
      [-223, 310],
      [-232, 314],
      [-226, 329],
      [-219, 338],
      [-214, 349],
      [-211, 350],
      [-208, 340],
      [-207, 336],
    ]
    const base = 35,
      deck = 41
    const shape = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z)))
    add(
      new T.ExtrudeGeometry(shape, { depth: 16, bevelEnabled: false }).rotateX(-Math.PI / 2),
      0,
      deck - 16,
      0,
      0x926f50,
    )
    add(new T.ShapeGeometry(shape).rotateX(-Math.PI / 2), 0, deck + 0.04, 0, 0xdccbae)
    for (let i = 0; i < outline.length; i++) {
      const [x, z] = outline[i],
        [a, b] = outline[(i + 1) % outline.length]
      const yaw = -Math.atan2(b - z, a - x),
        len = Math.hypot(x - a, z - b)
      box((x + a) / 2, deck + 0.65, (z + b) / 2, len + 1, 1.35, 0.91, 0xc3ac87, yaw)
      box((x + a) / 2, deck + 1.36, (z + b) / 2, len + 1, 0.23, 1.1, 0xe6ca9c, yaw)
      if (i < 8)
        for (let j = 1; j < len - 1; j += 2.4)
          box(x + ((a - x) * j) / len, base + 4, z + ((b - z) * j) / len, 0.39, 1.28, 1.1, dark, yaw)
    }
    const x = -222,
      z = 311
    add(new T.CylinderGeometry(1.25, 1.74, 5.1, 18), x, deck + 2.52, z, 0xb32416)
    for (const [y, r, h, c] of [
      [5.1, 2.4, 0.43, red],
      [6.25, 1.37, 2, 0x7da9ae],
      [7.39, 1.63, 0.31, red],
    ]) {
      add(new T.CylinderGeometry(r, r, h, 18), x, deck + y, z, c)
    }
    add(new T.ConeGeometry(1.76, 1, 16), x, deck + 8, z, red)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      box(x + 1.37 * Math.sin(a), deck + 6.2, z + 1.37 * Math.cos(a), 0.11, 2.1, 0.11, red)
      box(x + 2.24 * Math.sin(a), deck + 5.78, z + 2.24 * Math.cos(a), 0.063, 1.18, 0.063, white)
    }
    add(new T.TorusGeometry(2.24, 0.07, 5, 30).rotateX(1.57), x, deck + 6.37, z, white)
    for (const [x, z] of [
      [-243, 298],
      [-246, 325],
      [-234, 346],
      [-235, 281],
      [-261, 317],
    ]) {
      for (let i = 0; i < 5; i++)
        rock(
          x + random() * 4,
          2 + i * 2.1,
          z,
          8 + random() * 4,
          3.6,
          9 + random() * 4,
          [0x514233, 0x836447, 0x514637, 0x95795c, 0xb69c7d][i],
        )
    }
    for (let i = 0; i < 80; i++) {
      const a = -252 + random() * 87,
        b = shore(a, 235)
      if (b > 400) continue
      rock(a, 0.2, b - random() * 8, 2 + random() * 6, 2 + random() * 6, 4 + random() * 6, 0x6f5741)
    }
    for (let i = 0; i < 52; i++) {
      const a = -75 + random() * 310,
        b = shore(a) + 95 + random() * 94
      cabana(a, b, 11, 0xb45b37, white)
    }
  }
  if (id === 'guiuan') {
    for (let i = 0; i < 88; i++) {
      const x = random() * 320 - 157,
        z = shore(x) - random() ** 2 * 50
      const r = 0.5 + random() ** 2 * 3
      rock(x, -0.25, z, r, 0.35 * r, r * 1.36, random() < 0.5 ? 0x694c3e : 0x897668)
    }
    for (let x = -330; x < 326; x += 8) {
      const z = shore(x) + 26,
        y = ground(x, z)
      box(x, y - 0.35, z, 8.2, 0.84, 6.2, 0x8c887d)
      box(x, y + 0.09, z, 4, 0.04, 0.12, white)
    }
    for (const x of [-78, -68, -27, 8, 17, 26, 61]) {
      const z = shore(x) + 17,
        y = ground(x, z)
      for (const a of [-2.4, 2.4])
        for (const b of [-2, 2]) box(x + a, y + 1.4, z + b, 0.091, 3, 0.091, white)
      roof(x, y + 2.8, z, 5.6, 1.3, 4.8, random() < 0.5 ? 0x1875c6 : white)
      boards(x, z - 2, 5)
      flag(x + 3, y, z - 1, 5, tint())
    }
    cabana(43, shore(43) + 31, 17, 0x633d34, wood)
  }
  if (id === 'sanjuan') {
    // Charlie's Hangar, a twin-engine propeller plane on the beachfront.
    const x = 80,
      z = 193,
      y = ground(x, z) + 3.25,
      blue = 0x173e81,
      silver = 0xe4e7da
    box(x, y - 3.62, z, 36, 1.18, 24, 0xd1c6aa)
    box(x, y + 1, z + 14, 38, 11, 10, 0xebe4d7)
    for (let i = -16; i <= 16; i += 4)
      for (let j = 0; j < 2; j++) box(x + i, y + j * 3.8, z + 8.9, 2.8, 2.7, 0.27, glass)
    oval(x, y, z, 1.83, 1.84, 10.4, silver)
    oval(x, y + 0.1, z - 1, 1.86, 0.95, 9.74, blue)
    oval(x, y + 1, z - 7, 1.35, 0.68, 1.86, glass)
    oval(x, y + 0.2, z - 1, 14.5, 0.28, 2.38, silver)
    oval(x, y + 1.1, z + 8.8, 5.6, 0.15, 1.4, blue)
    oval(x, y + 2.23, z + 8.9, 0.23, 2.96, 1.34, blue)
    for (const s of [-1, 1]) {
      const a = x + s * 4.7
      oval(a, y, z - 2, 0.84, 0.84, 2.02, silver)
      oval(a, y, z - 3.88, 0.69, 0.69, 0.23, dark)
      for (let i = 0; i < 3; i++) {
        const angle = i * 2.094 + s * 0.31
        const b = Math.sin(angle),
          c = Math.cos(angle)
        beam(a, y, z - 4.18, a + b * 1.53, y + c * 1.53, z - 4.18, 0.107, 0x242c36)
        beam(a + b * 1.53, y + c * 1.53, z - 4.18, a + b * 1.72, y + c * 1.72, z - 4.18, 0.109, white)
      }
      oval(a, y, z - 4.29, 0.22, 0.22, 0.32, silver)
      beam(a, y, z - 1, a, y - 2.7, z - 1, 0.141, silver)
      add(new T.CylinderGeometry(0.62, 0.62, 0.45, 16).rotateZ(1.571), a, y - 2.64, z - 1, 0x26272a)
      for (let i = 0; i < 10; i++) box(x + s * 1.79, y + 0.45, z - 5 + i, 0.19, 0.45, 0.51, glass)
    }
    for (let j = 0; j < 3; j++) {
      box(x, y - 2.6 + 3.8 * j, z + 8, 38, 0.27, 3.4, white)
      box(x, y - 1.4 + 3.8 * j, z + 6.42, 38, 0.095, 0.095, 0x354143)
      for (let k = -18; k <= 18; k += 3)
        box(x + k, y - 2 + 3.8 * j, z + 6.42, 0.09, 1.27, 0.09, 0x354143)
    }
    for (let i = 0; i < 9; i++) {
      const a = x - 16 + i * 4
      add(new T.CylinderGeometry(0.49, 0.49, 0.84, 10), a, y - 2.7, z - 10, white)
      add(new T.CylinderGeometry(0.5, 0.5, 0.17, 10), a, y - 2.59, z - 10, red)
    }
    for (const a of [58, 62, 99, 103]) parasol(a, 179, 1.8, 0xff9c2f)
    boards(65, 177, 9)
    for (let i = 0; i < 29; i++) {
      const a = 125 + random() * 44
      rock(a, -0.32, shore(a) - random() * 13, 4, 1 + random() * 1.5, 5, 0x534e4b)
    }
  }
  if (id === 'sabang') {
    for (let x = -460; x < 426; x += 8) {
      const z = shore(x) + 38,
        y = ground(x, z)
      box(x, y, z, 8.55, 2.45, 7, 0x716e64, -0.23)
      box(x, y + 1.3, z, 8.65, 0.26, 7.4, 0xc1af92, -0.23)
      box(x, y + 2.41, z - 3.38, 8.35, 0.084, 0.09, white, -0.23)
      box(x, y + 1.78, z - 3.38, 0.12, 1.35, 0.12, white)
      if (x % 24 === 4 || x % 24 === -20) {
        box(x, y + 3.2, z + 2, 0.14, 5.1, 0.14, 0x515962)
        oval(x, y + 5.92, z + 2, 0.42, 0.42, 0.42, white)
      }
      if (random() < 0.6) parasol(x, z - 8, 1.84, tint())
    }
    for (let i = 0; i < 12; i++) {
      const x = 46 + i * 18,
        z = shore(x) + 74,
        y = ground(x, z),
        h = 11 + (i % 3) * 3
      box(x, y + h * 0.5, z, 16, h + 1, 14, i % 2 ? 0xf8d391 : 0xe2e5ea)
      for (let j = 1; j < h / 3; j++) {
        box(x, y + j * 3, z - 7.2, 17, 0.3, 2.6, white)
        for (let k = -6; k <= 6; k += 3) box(x + k, y + j * 3 + 1.5, z - 7.1, 1.9, 2, 0.36, glass)
      }
    }
    for (let x = 98; x < 198; x += 18) {
      const z = shore(x) + 53
      cabana(x, z, 16, x < 145 ? 0xa73923 : 0xa87d49, 0xf2bd7e)
      boards(x, z - 24, 9)
    }
  }
  if (id === 'elnido') {
    for (let x = -810; x < -711; x += 14) {
      const z = shore(x, 82) + 23
      cabana(x, z, 10, 0xedeee7, 0xc69b68)
    }
    for (let i = 0; i < 52; i++) {
      const x = -756 + random() * 58,
        z = shore(x, -70) - random() * 14
      rock(x, 0.5, z, 2 + random() * 6, 1 + random() * 5, 3 + random() * 6, 0x685143)
    }
    for (let x = -524; x < -443; x += 18) cabana(x, shore(x) + 18, 10, 0xaa824d, wood)
    boards(-490, shore(-490) + 12, 8)
  }
  if (id === 'longbeach') {
    for (let i = 0; i < 60; i++) {
      const a = random() * 6.28,
        r = random() * 17,
        x = -400 + r * Math.sin(a),
        z = 32 + r * 1.32 * Math.cos(a)
      const h = 2 + 12 * (1 - r / 18) + random() * 3
      rock(
        x,
        h * 0.25,
        z,
        5 + random() * 4,
        h * 0.78,
        5 + random() * 5,
        random() > 0.45 ? 0x6e6456 : 0x94816d,
      )
      if (r < 11) rock(x, h, z, 4, 2, 5, 0x4b692f)
    }
    for (let i = 0; i < 9; i++) {
      const x = -472 + i * 19
      canoe(x, 0.19, shore(x, 105) - 8 - random() * 29, i % 2 ? tint() : white)
    }
    for (let x = -617; x < -245; x += 23) cabana(x, shore(x, 109) + 42, 9, 0x816d56, 0xc8a46d)
  }
  if (id === 'unstad') {
    const paint = [0x9c2f22, 0x9c2f22, 0x8a2a20, 0xd9d4c4, 0xd9d4c4, 0xb98a35, 0x4d6a78, 0xe5e2da]
    const lit = (x: number, y: number, z: number, w: number, h: number, d: number, yaw: number) => {
      box(x, y, z, w, h, d, random() < 0.8 ? 0xffbe62 : 0xffe0ac, yaw)
      lamps.push(pieces.pop()!)
    }
    // The mapped houses, with their real footprints and directions.
    for (const [x, z, long, wide, yaw] of village) {
      if (coast(x, z) < 134) continue
      const barn = long > 25,
        y = ground(x, z),
        h = barn ? 5 : wide > 6 ? 4.6 : 2.8,
        color = barn ? 0x9c2f22 : paint[Math.floor(random() * paint.length)],
        rise = wide * 0.42
      const c = Math.cos(yaw),
        s = Math.sin(yaw)
      const at = (a: number, b: number) => [x + a * c + b * s, z - a * s + b * c]
      box(x, y - 0.4, z, long, 1.6, wide, 0x6d6a66, yaw)
      box(x, y + 0.4 + h / 2, z, long, h, wide, color, yaw)
      // A gabled end wall under a roof thick with snow.
      const gable = (w: number, l: number, up: number) =>
        new T.ExtrudeGeometry(
          new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, up)]),
          { depth: l, bevelEnabled: false },
        )
          .translate(0, 0, -l / 2)
          .rotateY(Math.PI / 2 + yaw)
      add(gable(wide, long, rise), x, y + h + 0.4, z, color)
      add(gable(wide + 1.1, long - 0.5, rise + 0.42), x, y + h + 0.42, z, 0xe6eef6)
      if (!barn && wide > 6) {
        const [a, b] = at(long * 0.18, 0)
        box(a, y + h + rise + 0.5, b, 0.8, 1.9, 0.8, 0x6b4a40, yaw)
      }
      const floors = h > 4 && !barn ? 2 : 1
      for (const side of [-1, 1])
        for (let f = 0; f < floors; f++)
          for (let k = -long / 2 + 1.5; k < long / 2 - 0.8; k += barn ? 6 : 2.6) {
            const [a, b] = at(k, side * (wide / 2 + 0.03))
            const wy = y + 1.75 + f * 2.25
            box(a, wy, b, 1.35, 1.35, 0.1, white, yaw)
            if (random() < (barn ? 0.25 : 0.62)) lit(a, wy, b, 1.05, 1.05, 0.16, yaw)
            else box(a, wy, b, 1.05, 1.05, 0.16, 0x18262e, yaw)
          }
    }
    // Lamps along the road from the beach up through the village.
    for (const [x, z] of streetLamps) {
      if (coast(x, z) < 140) continue
      const y = ground(x, z)
      box(x, y + 3, z, 0.14, 6.4, 0.14, 0x3c4347)
      box(x + 0.5, y + 6.1, z, 1.1, 0.1, 0.12, 0x3c4347)
      oval(x + 0.95, y + 5.98, z, 0.62, 0.36, 0.5, 0xffd08c)
      lamps.push(pieces.pop()!)
    }
    // Wooden racks where the winter cod is hung to dry.
    for (const [x, z] of [
      [40, 292],
      [66, 306],
      [-120, 268],
    ]) {
      const y = ground(x, z)
      for (let i = 0; i < 6; i++) {
        const a = x + i * 3.6
        beam(a, y - 0.4, z - 3.4, a, y + 5.4, z + 0.3, 0.08, 0x7b6a58)
        beam(a, y - 0.4, z + 3.4, a, y + 5.4, z - 0.3, 0.08, 0x7b6a58)
      }
      for (const [u, k] of [
        [2, 2.15],
        [3.6, 1.12],
        [5.1, 0.1],
      ])
        for (const side of [-1, 1]) {
          beam(x - 0.6, y + u, z + side * k, x + 18.6, y + u, z + side * k, 0.06, 0x7b6a58)
          for (let i = 0; i < 34; i++)
            box(x + i * 0.54, y + u - 0.45, z + side * k, 0.2, 0.8, 0.1, 0xb7ab93, random())
        }
    }
    // Rounded boulders along the point, thinning out at the sandy corner.
    for (let i = 0; i < 170; i++) {
      const x = -560 + random() * 700,
        z = shore(x, -120) + random() * 26 - 9,
        r = 0.9 + random() ** 3 * 5.2
      if (z < 900)
        rock(
          x,
          0.1 + r * 0.1,
          z,
          r,
          r * (0.5 + random() * 0.3),
          r * 0.9,
          random() < 0.5 ? 0x4c4f52 : 0x65625e,
          r < 3 ? 2 : 4,
        )
    }
    for (let i = 0; i < 80; i++) {
      const z = -420 + random() * 640
      let x = 420
      while (x < 1000 && coast(x, z) < 128) x += 2
      const r = 1 + random() ** 3 * 6
      rock(
        x + random() * 22 - 6,
        0.2,
        z,
        r,
        r * 0.6,
        r * 0.9,
        random() < 0.5 ? 0x4c4f52 : 0x65625e,
        r < 3 ? 2 : 4,
      )
    }
  }
  const group = new T.Group()
  if (lamps.length)
    group.add(new T.Mesh(mergeGeometries(lamps), new T.MeshBasicMaterial({ vertexColors: true })))
  if (pieces.length) group.add(new T.Mesh(mergeGeometries(pieces), walls))
  if (rocks.length) group.add(new T.Mesh(mergeGeometries(rocks), stone))
  return group
}
