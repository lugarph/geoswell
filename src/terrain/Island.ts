import type { CoastMaterials } from './Materials'
import { coasts } from '../locations/coasts'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Spot } from '../locations/cloud9'
import { landmarks, streetLamps } from './Landmarks'
import village from './unstad.json'
import pier from './pier.json'
import { coastalFeatures, bondiLevel, sandstone } from './Australia'
import { clamp, smooth } from '../ocean/wave'
async function raster(path: string, scale: number, soften = false) {
  const image = new Image()
  image.src = path
  await image.decode()
  const s = image.width,
    canvas = document.createElement('canvas')
  canvas.width = canvas.height = s
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  const data = new Float32Array(ctx.getImageData(0, 0, s, s).data)
  // Average neighbors on tall, coarsely stored slopes, or the squares show.
  if (soften)
    for (const step of [4, s * 4])
      for (let round = 0; round < 2; round++) {
        const from = data.slice()
        for (let k = step; k < data.length - step; k += 4)
          data[k] = (from[k - step] + 2 * from[k] + from[k + step]) / 4
      }
  return (x: number, z: number) => {
    const i = clamp(x / scale + s / 2, 0, s - 2),
      j = clamp(z / scale + s / 2, 0, s - 2)
    const n = Math.floor(i),
      m = Math.floor(j),
      f = i - n,
      h = j - m,
      k = (m * s + n) * 4
    return (
      (1 - h) * (data[k] * (1 - f) + data[k + 4] * f) +
      h * (data[k + s * 4] * (1 - f) + data[k + s * 4 + 4] * f)
    )
  }
}
let state = 8447
function rand() {
  state = (state * 16807) % 2147483647
  return state / 2147483647
}
// Smooth random patches with no repeating pattern, from 0 to 1.
function patches(x: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = smooth(0, 1, x - i),
    v = smooth(0, 1, z - j)
  const at = (a: number, b: number) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
    return s - Math.floor(s)
  }
  return (
    (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) +
    (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
  )
}
function palm() {
  const pos = [],
    idx = []
  for (let i = 0; i < 14; i++) {
    const angle = i * 2.4,
      r = 2.6 + rand() * 1.6
    for (let j = 0; j < 14; j++) {
      const t = j / 14
      for (const sign of [-1, 1]) {
        const k = pos.length / 3
        for (const [a, w] of [
          [t, 0],
          [t + 0.065, 0],
          [t + 0.097, 1],
          [t + 0.056, 1],
        ]) {
          const width = sign * w * Math.sin(0.22 + t * 2.77) * (0.44 + rand() * 0.32)
          const y = 1.1 * Math.sin(a * 3.14) + a * (2 - i * 0.305) - w * 0.36
          pos.push(
            a * r * Math.sin(angle) + width * Math.cos(angle),
            y,
            a * r * Math.cos(angle) - width * Math.sin(angle),
          )
        }
        idx.push(k, k + 1, k + 2, k, k + 2, k + 3)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
function boardwalk(material: T.Material) {
  const pieces: T.BufferGeometry[] = []
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    yaw = 0,
    tilt = 0,
  ) {
    const g = new T.BoxGeometry(w, h, d).rotateX(tilt).rotateY(yaw).translate(x, y, z)
    const color = new T.Color(c),
      colors = []
    for (let i = 0; i < 24; i++) colors.push(...color.toArray())
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    pieces.push(g)
  }
  const wood = 0x764632
  for (let i = 1; i < pier.length; i++) {
    const [x, z] = pier[i - 1],
      [a, b] = pier[i],
      d = Math.hypot(a - x, b - z),
      yaw = Math.atan2(a - x, b - z)
    box((a + x) / 2, 2, (b + z) / 2, 2.55, 0.27, d + 0.2, 0xb3835d, yaw)
    for (const s of [-1, 1]) {
      box(
        (a + x) / 2 + s * Math.cos(yaw),
        3.1,
        (b + z) / 2 - s * Math.sin(yaw),
        0.11,
        0.1,
        d,
        wood,
        yaw,
      )
      for (let u = 0; u < d; u += 3)
        box(
          x + ((a - x) * u) / d + s * Math.cos(yaw),
          1,
          z + ((b - z) * u) / d - s * Math.sin(yaw),
          0.18,
          4.28,
          0.18,
          wood,
        )
    }
  }
  return new T.Mesh(mergeGeometries(pieces), material)
}
// Indicative beach parasols and low, tiled roofs set back from the mapped waterline.
function beachfront(
  material: T.Material,
  spot: Spot,
  coast: (x: number, z: number) => number,
  elevation: (x: number, z: number) => number,
) {
  const elements: T.BufferGeometry[] = []
  const add = (shape: T.BufferGeometry, color: number, x: number, y: number, z: number) => {
    const g = shape.index ? shape.toNonIndexed() : shape
    const colors = new Float32Array(g.attributes.position.count * 3)
    const tint = new T.Color(color)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    elements.push(g.translate(x, y, z))
  }
  // Continuous recessed balcony bands, with solid piers at the corners.
  function balconies(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    floors: number,
    step: number,
  ) {
    for (let i = 0; i < floors; i++) {
      const bottom = y + i * step
      add(new T.BoxGeometry(w - 2, step * 0.6, d + 0.36), 0x405a6d, x, bottom + step * 0.46, z)
      add(new T.BoxGeometry(w + 0.32, step * 0.59, d - 3), 0x476276, x, bottom + step * 0.46, z)
      add(new T.BoxGeometry(w + 1.16, 0.23, d + 1.35), 0xe1dfd3, x, bottom + 0.11, z)
    }
    for (let j = -w / 2 + 2; j < w / 2; j += 4.5)
      add(new T.BoxGeometry(0.24, floors * step, d + 0.52), 0xe7dac7, x + j, y + floors * step * 0.5, z)
  }
  const shades = [0xf55047, 0xf5cf54, 0xfb7346, 0xb53775, 0x59cdd3, 0xf6eac7]
  for (let x = -840; x < 840; x += 7 + rand() * 3) {
    if (
      (spot.id === 'pipeline' && Math.abs(x - 175) < 52) ||
      (spot.id === 'seminyak' && x < -416 && x > -622) ||
      (spot.id === 'sanjuan' && x > 50 && x < 126) ||
      (spot.id === 'waikiki' && x > 167 && x < 350)
    )
      continue
    if (spot.id === 'sabang' && x > 20 && x < 285) continue
    if (spot.id === 'bondi' && (x < -325 || x > 306)) continue
    let z = 0
    while (z < 500 && coast(x, z) < 128) z++
    if (z >= 500) continue
    if (['seminyak', 'waikiki', 'sanjuan', 'bondi'].includes(spot.id) && Math.sin(0.043 * x) > -0.67) {
      const p = z + 20 + rand() * 6,
        y = elevation(x, p)
      add(new T.CylinderGeometry(0.07, 0.09, 2.6, 6), 0x704128, x, y + 1.15, p)
      add(
        new T.ConeGeometry(1.85, 0.72, 14),
        shades[Math.floor(rand() * shades.length)],
        x,
        y + 2.47,
        p,
      )
      for (const d of [-1, 1])
        add(new T.BoxGeometry(0.86, 0.32, 1.94), 0xf0debc, x + d * 0.78, y + 0.18, p - 0.54)
    }
    if (spot.id === 'bondi' && Math.abs(x) < 680) {
      const p = z + 142 + rand() * 55,
        w = 18 + rand() * 15,
        y = elevation(x, p),
        floors = 3 + Math.floor(rand() * 6)
      const h = floors * 3.2
      add(new T.BoxGeometry(w, h + 9, 16), rand() < 0.4 ? 0xe0b899 : 0xfff4e1, x, y + h / 2 - 4.5, p)
      balconies(x, y, p, w, 16, floors, 3.2)
      x += w * 0.78
    } else if (spot.id === 'waikiki') {
      // Alternate towers and lower beachfront hotels with bands of shaded balconies.
      const p = z + 98 + rand() * 144,
        w = 23 + rand() * 18,
        y = elevation(x, p)
      const floors = 5 + Math.floor(rand() * 24)
      const h = floors * 3.4
      add(new T.BoxGeometry(w, h + 9, 21), rand() < 0.3 ? 0xf7bd9e : 0xeae4d8, x, y + h / 2 - 4.5, p)
      balconies(x, y, p, w, 21, floors, 3.4)
      add(new T.BoxGeometry(w * 0.36, 3, 13), 0xc9c7be, x, y + h + 1.5, p)
      x += w * 0.72
    } else if (rand() < (spot.id === 'sabang' ? 0.62 : spot.id === 'elnido' ? 0.07 : 0.38)) {
      const p = z + 82 + rand() * 60,
        y = elevation(x, p),
        w = 12 + rand() * 12,
        h = spot.id === 'sabang' ? 10 + rand() * 13 : 4 + rand() * 6
      add(new T.BoxGeometry(w, h + 5, 13), 0xe2c69f, x, y + h / 2 - 2.5, p)
      add(new T.BoxGeometry(w * 0.92, 1.5, 0.24), 0x503e39, x, y + h - 1.5, p - 6.52)
      add(
        new T.ConeGeometry(1, 5, 4).rotateY(0.7854).scale(w * 0.81, 1, 11),
        rand() < 0.5 ? 0xa65434 : 0x694136,
        x,
        y + h + 2.4,
        p,
      )
    }
  }
  return new T.Mesh(mergeGeometries(elements), material)
}

export async function island(spot: Spot, materials: CoastMaterials, field?: T.DataTexture) {
  const [coast, dem, groundMaterial, stone, walls, canopy] = await Promise.all([
    raster('/' + spot.terrain + 'coast.png', 2),
    raster('/' + spot.terrain + 'land.png', spot.id === 'teahupoo' ? 20 : 40, spot.id === 'unstad'),
    materials.surface('terrain', spot.id === 'unstad'),
    materials.surface('cliff'),
    materials.surface(spot.id === 'cloud9' ? 'wood' : 'plaster'),
    new T.TextureLoader().loadAsync('/canopy.webp'),
  ])
  const root = new T.Group()
  const art = coasts[spot.id].water
  const beach = spot.type === 'Beach'
  state = beach ? 51892 : 8447
  const cliffs = spot.id === 'uluwatu',
    pillar = spot.id === 'mavericks',
    north = spot.id === 'nazare',
    tahiti = spot.id === 'teahupoo',
    snowy = spot.id === 'unstad'
  // Tall mountains are stored in steps of several metres.
  const relief = tahiti ? 6 : snowy ? 4 : 1
  const bluff = (x: number, z: number) =>
    north ? (1 - smooth(-170, -70, x)) * (1 - smooth(420, 650, z)) : 0
  const bondi = spot.id === 'bondi'
  if (field) root.add(coastalFeatures(bondi, coast, rand, field, stone, walls))
  if (art) root.add(landmarks(spot.id, coast, elevation, rand, stone, walls))
  if (spot.id === 'cloud9') root.add(boardwalk(walls))
  else if (['bondi', 'waikiki', 'sabang', 'seminyak', 'sanjuan', 'pipeline'].includes(spot.id))
    root.add(beachfront(walls, spot, coast, elevation))
  root.traverse((obj) => {
    if (obj instanceof T.Mesh && obj.material instanceof T.MeshLambertMaterial)
      obj.castShadow = obj.receiveShadow = true
  })
  function elevation(x: number, z: number) {
    const d = coast(x, z) - 128
    const noise = Math.sin(x * 0.3 + z * 0.13) * 0.62 + Math.cos(z * 0.23) * 0.36
    const height = dem(x, z) * relief
    if (pillar && d > 0 && x > 270 && x < 840 && z < 696) {
      const plateau = smooth(280, 390, x) * (1 - smooth(679, 835, x)) * (1 - smooth(474, 643, z))
      return 0.25 + smooth(3, 47, d) * (plateau * 32 + 1.7 + noise * 1.36)
    }
    if (north && d > 0 && x < -156 && z < 470) return 0.3 + smooth(0, 15, d) * (34 + noise * 2.3)
    if (spot.id === 'guiuan' && d > 0 && d < 100) return 0.24 + d * 0.048
    if (snowy && d > 0) {
      const bank = 0.25 + Math.min(d * 0.085, 2.6)
      return (
        bank +
        smooth(16, 95, d) *
          (Math.max(0, height - 2) + 1.7 * (patches(x / 41 + z / 67, z / 37 - x / 71) - 0.5))
      )
    }
    const near =
      d < 0
        ? Math.max(-5, d * 0.16)
        : bondi
          ? bondiLevel(x, z, d, height, noise)
          : cliffs || bluff(x, z)
            ? 0.32 +
              (cliffs ? 1 : bluff(x, z)) *
                (smooth(2, 30, d) * (Math.max(cliffs ? 29 : 34, height) + noise * 3.2) +
                  smooth(32, 123, d) * 6)
            : beach
              ? 0.22 + Math.min(d * 0.044, 2.5) + smooth(50, 122, d) * (dem(x, z) * 0.4 + noise)
              : 0.26 + Math.min(d * 0.095, 2.3) + smooth(13, 80, d) * (height * 0.66 + noise * 2)
    return T.MathUtils.lerp(near, height * (tahiti ? 1 : 1.32) - 3, smooth(900, 1490, Math.hypot(x, z)))
  }
  const glow = new T.Color(),
    crag = new T.Color(0x565d63),
    shingle = new T.Color(0x8f8b84),
    cobble = new T.Color(0x4d4f50)
  const lights = snowy
    ? [
        ...village.map(([x, z, long]) => [x, z, 9 + long * 0.6]),
        ...streetLamps.map(([x, z]) => [x, z, 17]),
      ]
    : []
  function ground(radius: number, n: number, skip: number) {
    const g = new T.PlaneGeometry(radius * 2, radius * 2, n, n).rotateX(-Math.PI / 2)
    const p = g.attributes.position,
      colors = [],
      c = new T.Color()
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        y = elevation(x, z)
      p.setY(i, Math.max(Math.abs(x), Math.abs(z)) < skip ? -14 : y)
      c.set(
        bondi && sandstone(x, z) > 0.32 && y < 17
          ? 0xc4a684
          : (cliffs || bluff(x, z)) && y < 29
            ? 0xb5a78d
            : north && y > 4
              ? 0x88824f
              : y < (beach ? 2.53 : 1.85)
                ? art
                  ? art.sand
                  : beach
                    ? spot.id === 'esperance'
                      ? 0xfffbed
                      : spot.id === 'sabang'
                        ? 0x887e73
                        : spot.id === 'longbeach'
                          ? 0xffedbf
                          : 0xe8c598
                    : 0xffdeab
                : 0x356132,
      ).multiplyScalar(0.78 + rand() * 0.48)
      if (pillar) {
        c.set(y < 3 ? 0x706354 : y < 30 ? 0xb19575 : 0x80804a).multiplyScalar(0.78 + rand() * 0.42)
      } else if (art && !north && !cliffs && y < 24) {
        const d = coast(x, z) - 128
        const width =
          spot.id === 'pipeline'
            ? 68
            : spot.id === 'waikiki'
              ? 33
              : beach
                ? 45
                : spot.id === 'guiuan'
                  ? 18
                  : 15
        const greenery = smooth(width - 7, width + 12, d)
        c.set(art.sand)
          .lerp(new T.Color(spot.id === 'guiuan' ? 0x72903b : 0x426830), greenery)
          .multiplyScalar(
            (0.77 + 0.24 * smooth(0, 8, d)) *
              (0.95 + 0.14 * Math.sin(x * 0.13 + z * 0.29) * Math.cos(z * 0.3)),
          )
      }
      if (snowy) {
        // Snow lies on everything but the shore stones and the steepest rock.
        const d = coast(x, z) - 128,
          e = skip ? 45 : 32
        const steep =
          (Math.hypot(dem(x + e, z) - dem(x - e, z), dem(x, z + e) - dem(x, z - e)) * relief) / (2 * e)
        const patchy =
          0.5 * patches(x / 47 + z / 130, z / 61) +
          0.3 * patches(x / 17, z / 19) +
          0.2 * patches(x / 7, z / 7) -
          0.5
        c.set(0xd9e4f2)
          .lerp(crag, smooth(0.7, 1.05, steep + 1.1 * patchy))
          .lerp(x > 60 && x < 520 ? shingle : cobble, 1 - smooth(15, 34, d + 22 * patchy))
          .multiplyScalar(0.9 + rand() * 0.14)
        // Warm light from the windows and street lamps on the snow around them.
        if (!skip && x > 60 && x < 700 && z > 60 && z < 1100)
          for (const [a, b, reach] of lights) {
            const r = Math.hypot(x - a, z - b) / reach
            if (r < 1) c.add(glow.setRGB(2.6, 0.72, 0.1).multiplyScalar((1 - r) ** 2))
          }
      } else if (skip && y > 22) {
        // Curvature at two scales darkens ravines and exposes steep rock.
        const grade =
          (Math.hypot(dem(x + 40, z) - dem(x - 40, z), dem(x, z + 40) - dem(x, z - 40)) * relief) / 80
        const hollow =
          (dem(x + 120, z) + dem(x - 120, z) + dem(x, z + 120) + dem(x, z - 120) - 4 * dem(x, z)) *
          relief
        c.lerp(new T.Color(0x555b50), smooth(0.56, 1.27, grade)).multiplyScalar(
          clamp(0.88 - hollow * 0.005, 0.37, 1.4),
        )
      }
      colors.push(...c.toArray())
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.computeVertexNormals()
    const surface = new T.Mesh(g, groundMaterial)
    surface.receiveShadow = true
    root.add(surface)
  }
  ground(1260, 560, 0)
  if (tahiti) {
    ground(6000, 600, 1240)
    ground(10500, 272, 5880)
  } else ground(10500, 334, 1200)
  const palmCount =
      spot.code === 'AU' || north || pillar || snowy
        ? 0
        : spot.id === 'guiuan'
          ? 62
          : spot.id === 'elnido'
            ? 990
            : cliffs
              ? 185
              : spot.id === 'longbeach'
                ? 1350
                : beach
                  ? 740
                  : 1100,
    trees = snowy ? 0 : 6200
  const crowns = new T.InstancedMesh(
    palm(),
    new T.MeshLambertMaterial({ side: T.DoubleSide }),
    palmCount,
  )
  const trunks = new T.InstancedMesh(
    new T.CylinderGeometry(0.105, 0.235, 1, 6),
    new T.MeshLambertMaterial({ color: 0x745537 }),
    palmCount,
  )
  // Crossed, alpha-tested views preserve a leafy silhouette from the water
  // and the flyover without pushing a full branching mesh for every tree.
  canopy.colorSpace = T.SRGBColorSpace
  const leaves = new T.MeshLambertMaterial({
    map: canopy,
    alphaTest: 0.26,
    alphaToCoverage: true,
    side: T.DoubleSide,
  })
  const cards = mergeGeometries(
    [0, 1, 2].map((i) => new T.PlaneGeometry(1.88, 2).translate(0, 0.86, 0).rotateY((i * Math.PI) / 3)),
  )
  const bush = new T.InstancedMesh(cards, leaves, trees)
  const m = new T.Object3D(),
    c = new T.Color()
  let a = 0,
    b = 0
  for (let i = 0; i < 50000 && (a < palmCount || b < trees); i++) {
    const x = art ? rand() * 2020 - 1010 : rand() * 1310 - 570,
      z = tahiti ? 520 + rand() * 1000 : rand() * 970 - 148,
      d = coast(x, z) - 128 - (beach ? 43 : cliffs ? 30 : spot.id === 'pipeline' ? 65 : 0)
    if (
      (pillar && (d < 50 || (x > 433 && x < 550 && z < 420))) ||
      (north && (x < -105 || d < 57)) ||
      (spot.id === 'waikiki' && x > 180 && x < 340 && z < 401) ||
      (cliffs && x > 47 && x < 176 && z < 300) ||
      (spot.id === 'sanjuan' && Math.abs(x - 80) < 25 && z < 225) ||
      (spot.id === 'guiuan' && coast(x, z) < 171) ||
      (spot.id === 'pipeline' && Math.abs(x - 175) < 32 && z < 211)
    )
      continue
    if (d < 11 || (bondi && (d < 27 || (x > 310 && x < 420 && z < 45)))) continue
    const y = elevation(x, z)
    if (y < 0.4) continue
    if (d < 62 && a < palmCount) {
      const h = 7 + rand() * 10,
        lean = (rand() - 0.5) * 0.58
      m.rotation.set(lean, 0, 0)
      m.position.set(x, y + h / 2 - 1, z)
      m.scale.set(1, h + 3, 1)
      m.updateMatrix()
      trunks.setMatrixAt(a, m.matrix)
      m.position.set(x, y + h - 0.5, z + h * Math.sin(lean) * 0.5)
      m.rotation.set(lean, rand() * 6, 0)
      m.scale.setScalar(0.74 + rand() * 0.69)
      m.updateMatrix()
      crowns.setMatrixAt(a, m.matrix)
      crowns.setColorAt(a++, c.setHSL(0.195 + rand() * 0.095, 0.57, 0.115 + rand() * 0.115))
    } else if (d > 20 && b < trees) {
      const h =
        (['guiuan', 'esperance', 'nazare', 'mavericks'].includes(spot.id)
          ? 1 + rand() * 2.6
          : 2 + rand() * 6) * smooth(12, 60, d)
      m.position.set(x, y - 0.32, z)
      m.rotation.set((rand() - 0.5) * 0.2, rand() * 6.28, (rand() - 0.5) * 0.2)
      m.scale.set(h * 1.35, h * 1.23, h * 1.35)
      m.updateMatrix()
      bush.setMatrixAt(b, m.matrix)
      bush.setColorAt(b++, c.setRGB(0.72 + rand() * 0.54, 1.08 + rand() * 0.95, 0.69 + rand() * 0.33))
    }
  }
  crowns.count = trunks.count = a
  bush.count = b
  crowns.castShadow = trunks.castShadow = bush.castShadow = true
  root.add(crowns, trunks, bush)
  return root
}
