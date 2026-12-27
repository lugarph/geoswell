import { coasts } from '../locations/coasts'
import { shoreField } from '../terrain/Australia'
import { makeSpray } from './Spray'
import * as T from 'three'
import { ambient, daylight } from '../rendering/daylight'
import { profile, Ocean } from './wave'
import { vertex, fragment, skyFn } from './shaders'
import { column, meshFocus } from './columns'
import { trackPixels } from '../rendering/pointSize'
import type { Ripples } from './Ripples'
function sheet(n: number, steps: number) {
  const g = new T.BufferGeometry()
  const rows = [7, 6.5, 6.001]
  const data = Array.from({ length: 26 * steps + 1 }, (_, i) => profile(i / steps))
  const points = [
    ...rows.map((v) => [v, 0, v, 0, 0]),
    ...data,
    ...[6.5, 7].map((v) => [-v, 0, -v, 0, 0]),
  ]
  // Distance along the folded profile stays monotone even where the lip
  // doubles back over the face. Use it to avoid stretching the foam map.
  const arc = [0]
  for (let i = 1; i < points.length; i++) {
    const [z, y] = points[i],
      [prevZ, prevY] = points[i - 1]
    arc.push(arc[i - 1] - Math.hypot(z - prevZ, y - prevY))
  }
  // The underside is measured from the trough and the outside from the back
  // of the wave, so each one meets flat water without a twist in the foam.
  // They part at the torn edge of the lip.
  const last = points.length - 1
  const outside = arc[last] - points[last][0]
  const pos = [],
    rest = [],
    mist = [],
    distance = [],
    idx = [],
    tangent = []
  for (let i = -n; i <= n; i++) {
    const u = i / n
    const x = column(u)
    for (const [j, [z, y, b, a, f]] of points.entries()) {
      const A = points[Math.max(0, j - 1)],
        B = points[Math.min(points.length - 1, j + 1)]
      tangent.push(B[0] - A[0], B[1] - A[1], B[2] - A[2], B[3] - A[3])
      pos.push(x, y, z)
      rest.push(b, a)
      mist.push(f)
      distance.push(arc[j] - (b < -0.21 ? outside : arc[rows.length + 7 * steps]))
      if (i > -n && j > 0) {
        const k = mist.length - 1,
          l = k - points.length
        idx.push(l - 1, k - 1, k, k, l, l - 1)
      }
    }
  }
  g.setIndex(idx)
  g.setAttribute('profileSlope', new T.Float32BufferAttribute(tangent, 4))
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('rest', new T.Float32BufferAttribute(rest, 2))
  g.setAttribute('arc', new T.Float32BufferAttribute(distance, 1))
  g.setAttribute('mist', new T.Float32BufferAttribute(mist, 1))
  return g
}
export class Water extends T.Group {
  private manager = new T.LoadingManager()
  readonly ready = new Promise<void>((resolve, reject) => {
    this.manager.onLoad = () => resolve()
    this.manager.onError = (url) => reject(new Error('Missing ocean texture ' + url))
  })
  private loader = new T.TextureLoader(this.manager)
  sky?: T.Texture
  detail = this.loader.load('/water.png')
  field?: T.DataTexture
  coastline?: T.Texture
  uniforms: Record<string, T.IUniform> = {
    reflection: { value: null },
    reflectedView: { value: new T.Matrix4() },
    reflectedLevel: { value: 0 },
    peak: { value: 0 },
    chase: { value: new T.Vector2(0, 2) },
    focus: { value: 0 },
    closeoutDistance: { value: 0 },
    breakShape: { value: new T.Vector4() },
    shelf: { value: 0 },
    insideLimit: { value: 0 },
    closes: { value: 0 },
    ease: { value: 0 },
    beached: { value: 0 },
    bank: { value: 0 },
    field: { value: this.detail },
    coastline: { value: this.detail },
    coastType: { value: 0 },
    sunsetBeach: { value: 0 },
    oceanDeep: { value: new T.Color() },
    oceanShoal: { value: new T.Color() },
    oceanLip: { value: new T.Color() },
    optics: { value: new T.Vector3() },
    course: { value: new T.Vector2() },
    track: { value: Array.from({ length: 10 }, () => new T.Vector4(0, 0, 0, 0)) },
    impactAge: { value: -1 },
    ripples: { value: this.detail },
    // Corner of the disturbed square, its width, and how much of it to show.
    stirBox: { value: new T.Vector4(0, 0, 1, 0) },
    resurface: { value: -10 },
    board: { value: new T.Vector3() },
    // Length relative to a shortboard, then how much of it is on the water.
    hull: { value: new T.Vector2(1, 1) },
    session: { value: 0 },
    sky: { value: this.detail },
    night: { value: 0 },
    ambient,
    detail: { value: this.detail },
    sunHeight: { value: 0.4 },
    golden: { value: 0.3 },
    quality: { value: 1 },
  }
  private spray: T.Points
  private stirred?: T.DataTexture
  meshes: T.Mesh[] = []
  private columns = 1
  constructor() {
    super()
    this.detail.wrapS = this.detail.wrapT = T.RepeatWrapping
    this.detail.anisotropy = 4
    for (const key of 'hand beach time anchor age pixels wind speed height peel drift chop power seed spacing'.split(
      ' ',
    ))
      this.uniforms[key] = { value: 0 }
    const dome = new T.Mesh(
      new T.SphereGeometry(2500, 40, 28),
      new T.ShaderMaterial({
        uniforms: this.uniforms,
        side: T.BackSide,
        depthWrite: false,
        vertexShader:
          'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}',
        fragmentShader:
          skyFn +
          `uniform float time;
varying vec3 v;
// One star in a few of the small cells the view passes through.
vec3 stars(vec3 d){
 vec3 p=d*170.,cell=floor(p);
 vec4 h=fract(sin(vec4(dot(cell,vec3(127.1,311.7,74.7)),dot(cell,vec3(269.5,183.3,246.1)),
  dot(cell,vec3(113.5,271.9,124.6)),dot(cell,vec3(419.2,371.9,68.2))))*43758.5453);
 float big=step(.995,h.x)*.75+step(.962,h.x)*.5;
 float point=1.-smoothstep(.02,.20+.16*h.y,length(p-cell-.3-.4*h.yzw));
 float twinkle=.82+.18*sin(time*(2.+5.*h.w)+h.z*40.);
 return mix(vec3(.72,.84,1.),vec3(1.,.90,.76),h.w)*big*point*twinkle*smoothstep(.02,.3,d.y);
}
void main(){
 vec3 d=normalize(v),c=atmosphere(d);
 if(night>.5){
  c+=stars(d)*(1.-smoothstep(.08,.55,c.g));
  float disc=dot(d,sunlight());
  vec2 mottle=d.xy*90.;
  c=mix(c,vec3(.97,.98,.94)*(.90+.10*sin(mottle.x)*sin(mottle.y+1.)),smoothstep(.99985,.99990,disc));
 }
 gl_FragColor=vec4(shoulder(c),1.);
}`,
      }),
    )
    dome.renderOrder = 10
    this.spray = makeSpray(this.uniforms)
    trackPixels(this.spray, this.uniforms.pixels)
    this.add(dome, this.spray)
    this.resolution(2)
  }
  resolution(level: number) {
    for (const m of this.meshes) {
      this.remove(m)
      m.geometry.dispose()
      ;(m.material as T.Material).dispose()
    }
    this.meshes = []
    this.uniforms.quality.value = level
    this.columns = [220, 340, 590, 800][level]
    const near = sheet(this.columns, level > 1 ? 5 : 3)
    const mid = sheet(level > 1 ? 131 : 81, 1)
    const far = sheet(26, 1)
    for (let i = -24; i <= 12; i++) {
      const m = new T.Mesh(
        i === 0 ? near : Math.abs(i) < 3 ? mid : far,
        new T.ShaderMaterial({
          vertexShader: vertex,
          fragmentShader: fragment,
          lights: true,
          alphaToCoverage: true,
          uniforms: {
            ...T.UniformsUtils.clone(T.UniformsLib.lights),
            ...this.uniforms,
            offset: { value: i },
          },
          side: T.DoubleSide,
        }),
      )
      m.receiveShadow = true
      m.frustumCulled = false
      this.add(m)
      this.meshes.push(m)
    }
  }
  // Hand the disturbed water around the surfer to the shader.
  disturb(r: Ripples, show: number) {
    if (this.stirred?.image.data !== r.data) {
      this.stirred?.dispose()
      this.stirred = new T.DataTexture(r.data, r.cells, r.cells, T.RGBAFormat)
      this.stirred.magFilter = this.stirred.minFilter = T.LinearFilter
      this.uniforms.ripples.value = this.stirred
    }
    if (show) this.stirred!.needsUpdate = true
    this.uniforms.stirBox.value.set(r.x, r.z, r.size, show)
  }
  // Keep the finest part of the breaking wave around the surfer.
  follow(o: Ocean, x?: number) {
    this.uniforms.focus.value = x === undefined ? 0 : meshFocus(o, x, this.columns)
  }
  update(o: Ocean, age: number, time = age) {
    if (!this.coastline) {
      // The coast distance raster is north-to-south in the local +z direction.
      const map = this.loader.load('/' + o.spot.terrain + 'coast.png')
      map.flipY = false
      this.uniforms.night.value = o.spot.night ? 1 : 0
      ambient.value.set(1, 1, 1)
      if (o.spot.night) ambient.value.set(0.46, 0.63, 0.66)
      else {
        this.sky = this.loader.load('/sky.webp')
        this.sky.wrapS = T.RepeatWrapping
        this.uniforms.sky.value = this.sky
      }
      this.uniforms.sunsetBeach.value = o.spot.id === 'seminyak' ? 1 : 0
      const water = coasts[o.spot.id].water
      if (water) {
        this.uniforms.oceanDeep.value.set(water.deep).convertLinearToSRGB()
        this.uniforms.oceanShoal.value.set(water.shoal).convertLinearToSRGB()
        this.uniforms.oceanLip.value.set(water.lip).convertLinearToSRGB()
        this.uniforms.optics.value.set(water.clarity, water.reef, water.surf)
      } else {
        this.field = shoreField()
        this.uniforms.field.value = this.field
      }
      this.coastline = map
      this.uniforms.coastline.value = map
      this.uniforms.coastType.value = water
        ? o.spot.id === 'teahupoo'
          ? 4
          : 3
        : o.spot.id === 'esperance'
          ? 2
          : 1
    }
    const counts = o.big ? [9000, 16800, 27000, 36000] : [6600, 13200, 20800, 24000]
    this.spray.geometry.setDrawRange(0, counts[this.uniforms.quality.value])
    const { span, reach, thickness, variation } = o.shape
    this.uniforms.breakShape.value.set(span, reach, thickness, variation)
    const sun = daylight(o.c.hour, o.spot.night)
    const values = {
      closeoutDistance: o.closeoutDistance,
      peak: o.spot.peak,
      hand: o.spot.hand,
      shelf: o.spot.shelf,
      insideLimit: o.inside,
      closes: o.closes,
      ease: o.ease,
      beached: o.beached ? 1 : 0,
      bank: o.bank,
      beach: o.spot.type === 'Beach' ? 1 : 0,
      anchor: o.anchor,
      wind: Math.cos(((o.c.windFrom - o.spot.bearing) * Math.PI) / 180) * -o.c.wind * 0.08,
      age,
      time,
      speed: o.speed,
      height: o.c.height,
      peel: o.peel,
      drift: o.drift,
      chop: o.chop,
      power: o.curl,
      seed: o.c.seed,
      spacing: o.spacing,
      sunHeight: sun.height,
      golden: sun.warmth,
    }
    for (const [k, v] of Object.entries(values)) this.uniforms[k].value = v
  }
}
