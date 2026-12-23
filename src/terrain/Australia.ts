import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { smooth } from '../ocean/wave'
type Field = (x: number, z: number) => number
// Pool and clubhouse positions are in the Bondi shore grid. See REFERENCES.md.
export const baths = { x: 353, z: -24 }
export function sandstone(x: number, z: number) {
  return Math.max(smooth(300, 369, x), smooth(303, 403, -x)) * (1 - smooth(98, 207, z))
}
export function bondiLevel(x: number, z: number, d: number, h: number, noise: number) {
  const ledge = sandstone(x, z)
  const back = smooth(7, 45, d)
  const cliff = 0.6 + back * (Math.max(15, h * 0.93) + 1.5 * noise) + 0.18 * Math.sin(d * 1.3)
  const beach = 0.2 + Math.min(3.1, d * 0.061) + smooth(80, 126, d) * (h * 0.59 + noise)
  // Cut a bench into the south end of the headland, under the tidal pools.
  const bench =
    (1 - smooth(16, 26, Math.abs(x - baths.x + (z - baths.z) * 0.57))) *
    (1 - smooth(32, 46, Math.abs(z + 20)))
  return T.MathUtils.lerp(T.MathUtils.lerp(beach, cliff, ledge), 0.6, bench)
}

// Contact falloff around the tide line. The water shader uses the same rock
// footprints for submerged darkening and foam as the solid shoreline.
export function shoreField() {
  const map = new T.DataTexture(new Uint8Array(1024 * 512), 1024, 512, T.RedFormat)
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}
export function coastalFeatures(
  bondi: boolean,
  coast: Field,
  rand: () => number,
  field: T.DataTexture,
  mineral: T.Material,
  walls: T.Material,
) {
  const stone: T.BufferGeometry[] = []
  function stamp(x: number, z: number, w: number, d: number, angle: number) {
    const c = Math.cos(angle),
      s = Math.sin(angle),
      a = Math.max(w, d) + 6
    const data = field.image.data!
    for (let j = Math.max(0, Math.floor(z + 200 - a)); j < Math.min(512, z + 200 + a); j++) {
      for (let i = Math.max(0, Math.floor(x + 512 - a)); i < Math.min(1024, x + 512 + a); i++) {
        const u = i - 512 - x,
          v = j - 200 - z
        const r = Math.hypot((c * u - s * v) / w, (s * u + c * v) / d)
        const value = 1 - smooth(0.4, 1 + 5 / Math.max(3, d), r)
        data[j * 1024 + i] = Math.max(data[j * 1024 + i], Math.round(255 * value))
      }
    }
  }
  const group = new T.Group()
  const parts: T.BufferGeometry[] = []
  function add(g: T.BufferGeometry, color: number) {
    const shape = g.index ? g.toNonIndexed() : g
    const pos = shape.attributes.position
    const colors = new Float32Array(pos.count * 3)
    const c = new T.Color(color)
    for (let i = 0; i < pos.count; i++) c.toArray(colors, i * 3)
    shape.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(shape)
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
    add(new T.BoxGeometry(w, h, d).rotateY(yaw).translate(x, y, z), color)
  }
  function rock(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    angle: number,
  ) {
    const g = new T.IcosahedronGeometry(1, bondi ? 2 : 4)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i),
        b = p.getY(i),
        c = p.getZ(i)
      const scale =
        1 + 0.075 * Math.sin(4 * a + 3 * b + c * 4 + x) + 0.038 * Math.sin(7 * b + 3 * c + z)
      p.setXYZ(i, a * scale, b * scale, c * scale)
      g.attributes.normal.setXYZ(i, a, b, c)
    }
    if (y < 2) stamp(x, z, w, d, angle)
    add(g.scale(w, h, d).rotateY(angle).translate(x, y, z), color)
    stone.push(parts.pop()!)
  }
  if (bondi) {
    // Interleaved outcrops follow the mapped edges of both points.
    for (const side of [-1, 1]) {
      for (let z = -360; z <= 65; z += 6 + rand() * 6) {
        let x = 260
        while (x < 690 && coast(side * x, z) < 128) x += 2
        if (x >= 690 || (side === 1 && z > -68 && z < 28)) continue
        for (let i = 0; i < 4; i++) {
          const y = i * 2.35
          const width = 6 + rand() * 6
          rock(
            side * (x + i * 2.6),
            y,
            z + rand() * 4,
            width,
            2.2 + rand(),
            10 + rand() * 7,
            [0x8b6452, 0xc48a60, 0xe3b281, 0xbd8968][i],
            0.1 * rand(),
          )
        }
      }
    }
    // A low sea wall, paved strip, railing, beach access and patrol flags.
    const sweep = (x: number) => {
      let z = 0
      while (z < 245 && coast(x, z) < 181) z += 0.5
      return z
    }
    let last = sweep(-329)
    for (let x = -329; x < 315; x += 7) {
      const next = sweep(x + 7)
      const yaw = -Math.atan2(next - last, 7),
        w = Math.hypot(7, next - last) + 0.3
      const z = (last + next) / 2
      last = next
      box(x + 3.5, 3.57, z + 4, w, 0.58, 9, 0xdcd4c4, yaw)
      box(x + 3.5, 3.54, z, w, 1.2, 0.85, 0xc4ac91, yaw)
      box(x + 3.5, 4.85, z, w, 0.11, 0.11, 0xf5f6ed, yaw)
      box(x, 4.43, z - (next - z), 0.12, 0.96, 0.12, 0x688191)
      if ((x + 329) % 35 === 0) {
        box(x, 6.42, z + 7, 0.16, 5.7, 0.16, 0x647681)
        box(x, 9.3, z + 6.6, 0.67, 0.21, 1.24, 0xe7eee8)
      }
    }
    for (const x of [-235, -100, 95, 203]) {
      const z = sweep(x) - 35
      box(x, 2.6, z, 0.092, 3.7, 0.092, 0xfff6d2)
      box(x + 0.69, 4.17, z, 1.4, 0.48, 0.05, 0xf03323)
      box(x + 0.69, 3.69, z, 1.4, 0.48, 0.05, 0xffd141)
    }
    for (let i = 0; i < 45; i++) {
      const z = -67 + rand() * 98
      const x = Math.max(372 - (z + 29) * 0.22, 371 - (z + 24) * 0.57) + rand() * 5
      if (z < 0 || z > 23)
        rock(x, 1 + rand() * 1.5, z, 3 + rand() * 2, 2.5 + rand(), 3 + rand() * 3, 0xb18b6d, -0.22)
    }
    const white = 0xfff9ec,
      steel = 0x9baeb0,
      glass = 0x1b4050
    // Pool axes measured from the long side of OSM way 354264855.
    const yaw = -0.539,
      cs = Math.cos(yaw),
      sn = Math.sin(yaw)
    function pool(x: number, z: number, w: number, d: number, lanes: number) {
      const build = (u: number, y: number, v: number, a: number, b: number, c: number, color: number) =>
        box(x + cs * u + sn * v, y, z - sn * u + cs * v, a, b, c, color, yaw)
      build(0, -1, 0, w + 2.8, 5, d + 2.8, 0xb8c9c3)
      for (const side of [-1, 1]) {
        build(side * (w / 2 + 0.63), 1.53, 0, 1.26, 0.61, d + 2.6, white)
        build(0, 1.54, side * (d / 2 + 0.64), w, 0.6, 1.28, white)
        if (lanes) {
          for (let i = 0; i < 7; i++)
            build(side * (w / 2 + 0.45), 2.23, i * 8 - 24, 0.075, 0.94, 0.075, steel)
          build(side * (w / 2 + 0.45), 2.68, 0, 0.07, 0.08, 48, white)
        }
      }
      const surface = new T.Mesh(
        new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
        new T.ShaderMaterial({
          uniforms: { time: { value: 0 }, lanes: { value: lanes } },
          vertexShader:
            'varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: `
        varying vec2 coord;
        uniform float time,lanes;
        void main(){
          vec2 uv=coord;
          vec2 p=uv*vec2(15.,lanes>0.?50.:10.);
          float n=sin(p.x*3.+p.y*6.+time*1.5+sin(p.y*3.))+.6*sin(p.x*6.-p.y*3.-time*2.+sin(2.*p.x));
          n+=sin(p.x*12.+p.y*9.+time)*.42;
          uv.x+=.003*n;
          vec3 color=mix(vec3(.08,.61,.72),vec3(.31,.85,.9),.5+.095*n);
          if(lanes>0.){
            float d=abs(fract(uv.x*lanes)-.5);
            float end=min(uv.y,1.-uv.y);
            float line=1.-smoothstep(.025,.08+min(.15,.4*fwidth(uv.x*lanes)),d);
            float cap=(1.-smoothstep(.002,.005,abs(end-.045)))*(1.-smoothstep(.19,.25,d));
            color=mix(color,vec3(.016,.23,.34),.85*max(cap,line*smoothstep(.037,.045,end)));
          }
          vec2 e=min(coord,1.-coord)*vec2(15.,lanes>0.?50.:10.);
          color*=.66+.34*smoothstep(0.,1.,min(e.x,e.y));
          gl_FragColor=vec4(color,1.);
        }`,
        }),
      )
      surface.position.set(x, 1.62, z)
      surface.rotation.y = yaw
      surface.onBeforeRender = () => {
        surface.material.uniforms.time.value = performance.now() * 0.001
      }
      group.add(surface)
    }
    // Retaining wall and sun deck behind the pool apron.
    box(365, 0, -18, 14, 3.1, 53, 0xe7dac9, yaw)
    box(366, 0, -11, 11, 3.02, 32, 0xe7dac9, -0.22)
    for (let i = 0; i < 20; i++) stamp(334 + 1.31 * i, 1 - 2.18 * i, 3, 3, yaw)
    pool(baths.x, baths.z, 14.8, 49.7, 8)
    pool(358, 4, 15, 9, 0)
    // Clubhouse with stepped balconies, shaded windows and roof deck.
    const angle = -0.22
    box(381, 4, -29, 21, 16, 55, 0xa68e76, angle)
    for (let j = -19; j <= 19; j += 4) {
      box(
        370.5 + Math.sin(angle) * j,
        5.7,
        -31.4 + Math.cos(angle) * j,
        0.65,
        4.4,
        3.4,
        0x334954,
        angle,
      )
    }
    box(370, 3.4, -31.4, 2, 0.25, 45, 0xe0d6c3, angle)
    for (let i = 0; i < 3; i++) {
      const y = 11 + i * 3.95
      box(379 + i * 1.1, y, -28, 18, 4, 49, white, angle)
      box(369.9 + i * 1.1, y, -30, 1.1, 2.95, 46, glass, angle)
      box(369 + i * 1.1, y - 1.46, -30, 7, 0.45, 51, white, angle)
      box(365.8 + i * 1.1, y - 0.27, -31, 0.12, 0.14, 51, white, angle)
      for (let j = -23; j <= 23; j += 3) {
        box(
          369.1 + i * 1.1 + Math.sin(angle) * j,
          y,
          -30 + Math.cos(angle) * j,
          0.36,
          3.5,
          0.32,
          white,
          angle,
        )
        box(
          365.8 + i * 1.1 + Math.sin(angle) * j,
          y - 0.85,
          -31 + Math.cos(angle) * j,
          0.11,
          1.2,
          0.1,
          white,
          angle,
        )
      }
    }
    box(378, 21.2, -29, 24, 0.58, 52, white, angle)
    box(381, 21.9, -29, 11, 1.4, 25, 0xeae3d3, angle)
    for (let i = 0; i < 5; i++) {
      box(
        380 + Math.sin(angle) * i * 4,
        22.8,
        -37 + Math.cos(angle) * i * 4,
        3.2,
        0.65,
        2.7,
        0xc7c7bb,
        angle,
      )
    }
    for (let i = 0; i < 30; i++) {
      const x = 355 + i * 0.48,
        z = 15 - i * 0.11,
        h = 1.75 + i * 0.27
      box(x, h / 2 - 0.5, z, 0.65, h + 1, 3.5, 0xcbb49b, angle)
      box(x, h, z, 0.66, 0.12, 3.5, white, angle)
      if (i % 3 === 0) for (const k of [-1, 1]) box(x, h + 0.6, z + k * 1.64, 0.07, 1.2, 0.07, steel)
    }
    box(372, 4.15, 9.5, 10, 11, 9, 0xb7a48e, angle)
    for (const k of [-1, 1])
      add(
        new T.BoxGeometry(16.6, 0.1, 0.1)
          .rotateZ(0.5)
          .rotateY(0.22)
          .translate(362, 6.9, 13.45 + k * 1.64),
        white,
      )
    // Road following the ridge above the baths, with a retaining wall.
    box(395, 14.6, -20, 9, 1, 136, 0x747677, -0.1)
    box(390, 14, -20, 0.6, 3.3, 136, 0xe7d4b9, -0.1)
    for (let j = 0; j < 28; j++) {
      const z = j * 5 - 88
      box(395 - 0.1 * (z + 20), 15.13, z, 0.15, 0.035, 2.4, white, -0.1)
      if (j < 16 || j > 22)
        rock(391 - 0.1 * (z + 20), 15, z, 2 + rand() * 1.4, 1 + rand() * 1.2, 3.3, 0x647835, -0.1)
    }
    for (let j = 0; j < 8; j++) {
      const x = 404 + rand() * 18,
        z = -92 + j * 25
      const floors = 2 + Math.floor(rand() * 5),
        h = floors * 3.45,
        wall = [0xb88264, 0xf0e5da, 0xe1b192, 0xffecd0][j % 4]
      box(x, 7 + h / 2, z, 18, h + 17, 18, wall, angle)
      box(x, 16 + h, z, 18.6, 0.5, 18.5, 0xd9d3c9, angle)
      box(x + 3, 17 + h, z, 6, 2, 7, wall, angle)
      for (let k = 0; k < floors; k++) {
        const y = 17 + k * 3.45
        for (let p = -6; p <= 6; p += 4) {
          box(x - 9 + Math.sin(angle) * p, y, z - 2 + Math.cos(angle) * p, 0.38, 2.3, 3.2, glass, angle)
        }
        box(x - 9.25, y - 1.18, z - 2, 3, 0.22, 16, white, angle)
      }
      for (let i = 0; i < 6; i++)
        rock(x - 14 + rand() * 3, 15 + rand() * 3, z + rand() * 14, 3, 3, 3, 0x436337, 0)
    }
  } else {
    // Pale rounded granite, clustered on the margins of West Beach.
    for (const x of [-359, -303, -221, 166, 255, 309]) {
      let z = -220
      while (z < 270 && coast(x, z) < 128) z++
      for (let i = 0; i < 29; i++) {
        const r = 1.4 + rand() ** 2 * 8
        const a = rand() * Math.PI * 2,
          d = rand() * 35
        rock(
          x + d * Math.sin(a),
          -0.35,
          z + d * Math.cos(a) - 10,
          r * 1.25,
          r * 0.68,
          r,
          [0xbba68a, 0xddd0b3, 0x9f927e, 0xb9b4a4][i % 4],
          a,
        )
      }
    }
  }
  field.needsUpdate = true
  group.add(new T.Mesh(mergeGeometries(stone), mineral))
  if (parts.length) group.add(new T.Mesh(mergeGeometries(parts), walls))
  return group
}
