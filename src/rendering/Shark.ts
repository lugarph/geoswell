import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { smooth } from '../ocean/wave'

// All parts share the same rest coordinates, so the fins and markings follow
// the traveling bend of the spine. The animal swims along its positive X axis.
function whiteShark() {
  const parts: T.BufferGeometry[] = []
  const V = T.Vector3
  function add(g: T.BufferGeometry, kind = 0) {
    if (g.index) g = g.toNonIndexed()
    g.deleteAttribute('uv')
    g.setAttribute(
      'kind',
      new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(kind), 1),
    )
    parts.push(g)
  }
  // Tail to nose. Each station sets the height, breadth and centre of the body.
  const stations = [
    [-1.68, 0.03, 0.027, 0.05],
    [-1.53, 0.093, 0.072, 0.036],
    [-1.35, 0.108, 0.097, 0.014],
    [-1.16, 0.135, 0.129, 0.012],
    [-0.89, 0.213, 0.194, 0.013],
    [-0.55, 0.318, 0.262, 0.017],
    [-0.11, 0.413, 0.344, 0.008],
    [0.29, 0.453, 0.372, -0.008],
    [0.67, 0.411, 0.352, -0.026],
    [1.01, 0.336, 0.317, -0.042],
    [1.34, 0.241, 0.251, -0.061],
    [1.57, 0.145, 0.171, -0.064],
    [1.72, 0.078, 0.09, -0.062],
    [1.8, 0.003, 0.003, -0.065],
  ]
  const shape = new T.CatmullRomCurve3(stations.map(([x, y, z]) => new V(x, y, z)))
  const centre = new T.CatmullRomCurve3(stations.map(([x, , , y]) => new V(x, y, 0)))
  const torso = new T.PlaneGeometry(1, 1, 128, 64)
  for (let i = 0; i <= 128; i++) {
    const p = shape.getPoint(i / 128),
      mid = centre.getPoint(i / 128).y
    for (let j = 0; j <= 64; j++) {
      const a = (j * Math.PI) / 32
      torso.attributes.position.setXYZ(j * 129 + i, p.x, mid + p.y * Math.cos(a), p.z * Math.sin(a))
    }
  }
  torso.computeVertexNormals()
  add(torso)
  // Elliptic fin sections taper in both thickness and chord.
  function fin(rows: number[][], side = 0) {
    const g = new T.PlaneGeometry(1, 1, 24, rows.length - 1)
    rows.forEach(([x, y, z, chord, thick], j) => {
      for (let i = 0; i <= 24; i++) {
        const a = (i * Math.PI) / 12
        g.attributes.position.setXYZ(
          j * 25 + i,
          x + chord * Math.cos(a),
          y + (side ? thick * Math.sin(a) : 0),
          side ? side * z : thick * Math.sin(a),
        )
      }
    })
    g.computeVertexNormals()
    add(g, 1)
  }
  fin([
    [0.04, 0.3, 0, 0.34, 0.071],
    [-0.02, 0.47, 0, 0.218, 0.046],
    [-0.073, 0.61, 0, 0.153, 0.035],
    [-0.146, 0.767, 0, 0.096, 0.021],
    [-0.225, 0.874, 0, 0.044, 0.01],
    [-0.268, 0.89, 0, 0.004, 0.003],
  ])
  fin([
    [-1.08, 0.136, 0, 0.12, 0.024],
    [-1.11, 0.21, 0, 0.059, 0.016],
    [-1.16, 0.267, 0, 0.006, 0.005],
  ])
  fin([
    [-2.09, -0.545, 0, 0.006, 0.003],
    [-1.95, -0.442, 0, 0.064, 0.014],
    [-1.772, -0.257, 0, 0.122, 0.024],
    [-1.625, -0.038, 0, 0.179, 0.058],
    [-1.64, 0.112, 0, 0.192, 0.054],
    [-1.77, 0.34, 0, 0.153, 0.035],
    [-1.947, 0.561, 0, 0.088, 0.017],
    [-2.07, 0.684, 0, 0.039, 0.01],
    [-2.14, 0.714, 0, 0.002, 0.002],
  ])
  function line(path: number[][], r: number) {
    add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(path.map(([x, y, z]) => new V(x, y, z))),
        14,
        r,
        5,
        false,
      ),
      2,
    )
  }
  for (const side of [-1, 1]) {
    fin(
      [
        [0.43, -0.16, 0.2, 0.37, 0.08],
        [0.301, -0.197, 0.414, 0.254, 0.058],
        [0.138, -0.245, 0.636, 0.174, 0.037],
        [-0.027, -0.29, 0.832, 0.117, 0.024],
        [-0.195, -0.344, 1.016, 0.055, 0.01],
        [-0.265, -0.366, 1.054, 0.006, 0.003],
      ],
      side,
    )
    fin(
      [
        [-0.6, -0.181, 0.101, 0.145, 0.046],
        [-0.689, -0.243, 0.218, 0.091, 0.023],
        [-0.81, -0.281, 0.27, 0.006, 0.003],
      ],
      side,
    )
    add(new T.SphereGeometry(0.04, 20, 12).translate(1.365, -0.032, 0.236 * side), 2)
    add(new T.SphereGeometry(0.009, 8, 6).translate(1.378, -0.017, 0.269 * side), 3)
    line(
      [
        [1.13, -0.207, 0.269 * side],
        [1.26, -0.21, 0.235 * side],
        [1.47, -0.185, 0.176 * side],
        [1.594, -0.164, 0.102 * side],
        [1.659, -0.156, 0],
      ],
      0.005,
    )
    for (let i = 0; i < 5; i++) {
      const x = 0.712 + i * 0.066,
        w = 0.351 - i * 0.007
      line(
        [
          [x, 0.144, (w - 0.033) * side],
          [x - 0.035, 0.042, (w - 0.002) * side],
          [x - 0.022, -0.093, (w + 0.001) * side],
          [x, -0.169, (w - 0.02) * side],
        ],
        0.005,
      )
    }
  }
  return mergeGeometries(parts)
}

const swim = `
uniform float clock;
attribute float kind;
varying vec3 rest,world,n;
varying float part;
void main(){
  rest=position;
  part=kind;
  vec3 p=position;
  float tail=max(0.,.63-p.x);
  float phase=clock*6.2+1.83*p.x;
  p.z+=.079*tail*tail*sin(phase);
  p.x+=.019*tail*tail*sin(phase)*sin(phase);
  p.y+=.038*p.z*sin(clock*2.7);
  world=(modelMatrix*vec4(p,1.)).xyz;
  n=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`

const skin = `
uniform float clock;
uniform sampler2D detail;
varying vec3 rest,world,n;
varying float part;
void main(){
  vec3 V=normalize(cameraPosition-world);
  vec3 N=normalize(n);
  if(dot(N,V)<0.)N=-N;
  vec2 uv=rest.xy+rest.z*vec2(.13,.43);
  vec3 grain=texture2D(detail,uv*1.3).rgb;
  vec3 dark=vec3(.065,.145,.205);
  float boundary=rest.y+.147-.082*smoothstep(.8,1.75,rest.x)+.078*(grain.b-.48);
  float belly=(1.-smoothstep(-.017,.01,boundary))*(1.-smoothstep(.1,.6,part));
  vec3 color=mix(dark,vec3(.63,.79,.8),belly);
  color+=.12*(grain.b-.43)+.053*(grain.r-.5);
  vec2 ripples=world.xz*.126+clock*vec2(.029,.063)+world.y*.092;
  vec4 r=texture2D(detail,ripples);
  float net=texture2D(detail,ripples.yx*1.45+.06*r.rg-clock*.042).a;
  float sun=max(0.,dot(N,normalize(vec3(.26,1.,.52))));
  color*=.36+sun*.82;
  color+=vec3(.15,.31,.32)*smoothstep(.38,.8,r.a*.49+net*.51)*sun;
  color+=vec3(.074,.21,.23)*pow(1.-abs(dot(V,N)),3.);
  if(part>1.5) {
    vec3 line=vec3(.005,.019,.026);
    if(rest.x<1.12)line=mix(line,vec3(.074,.16,.19),smoothstep(.065,.17,abs(rest.y)));
    color=part>2.5?vec3(.78,.97,1.):line;
  }
  gl_FragColor=vec4(mix(color,vec3(.012,.32,.4),1.-exp(-.073*length(world))),1.);
}`

// A submerged view during the hold-down. Sun shafts and the ceiling share
// the water detail map with the surface renderer.
const submerged = `
uniform float clock,aspect;
uniform sampler2D detail;
varying vec2 film;
void main(){
  vec2 p=(film-.5)*vec2(aspect,1.);
  p.y+=.045*sin(clock*2.8)+.06;
  vec2 ceiling=vec2(p.x,1.)/(max(.048,p.y+.09)*8.);
  vec4 a=texture2D(detail,ceiling+vec2(.04,.055)*clock);
  vec4 b=texture2D(detail,ceiling*1.87+a.rg*.1-vec2(.05,.021)*clock);
  float light=exp(-length((p-vec2(.17,.64))*vec2(1.44,1.))*2.43);
  float shafts=(p.x-.17)/max(.2,.88-p.y);
  vec3 rays=texture2D(detail,vec2(shafts*.57+clock*.022,clock*.054+p.y*.064)).rgb;
  float beam=smoothstep(.31,.71,rays.b+.068*sin(144.*shafts+clock*2.));
  vec3 color=mix(vec3(.003,.059,.113),vec3(.01,.43,.49),smoothstep(-.53,.64,p.y));
  color+=vec3(.16,.56,.57)*light*(.43+beam*.82);
  float sheet=smoothstep(.12,.53,p.y+.17*(b.g-.48));
  color+=sheet*vec3(.68,.94,.97)*(.44*a.a+.47*b.b+.32*a.g)*(.36+1.36*light);
  color+=vec3(.63,.86,.95)*exp(-clock*5.)*(.4+b.b);
  gl_FragColor=vec4(color,1.);
}`

export class SharkPass extends T.Scene {
  camera = new T.PerspectiveCamera(54, 1, 0.05, 40)
  private clock = { value: 0 }
  private aspect = { value: 1 }
  private shark: T.Mesh
  constructor(detail: T.Texture) {
    super()
    const uniforms = { detail: { value: detail }, clock: this.clock, aspect: this.aspect }
    const blue = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms,
        depthWrite: false,
        vertexShader: 'varying vec2 film; void main(){ film=uv; gl_Position=vec4(position.xy,1.,1.); }',
        fragmentShader: submerged,
      }),
    )
    blue.frustumCulled = false
    blue.renderOrder = -1
    this.shark = new T.Mesh(
      whiteShark(),
      new T.ShaderMaterial({ uniforms, vertexShader: swim, fragmentShader: skin, side: T.DoubleSide }),
    )
    const seeds = new T.BufferGeometry()
    seeds.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        Array.from({ length: 9600 }, () => Math.random()),
        3,
      ),
    )
    const bubbles = new T.Points(
      seeds,
      new T.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        vertexShader: `
        uniform float clock;
        varying float alpha;
        void main(){
          vec3 p=position;
          float r=fract(p.z*563.);
          float rise=clock*(.13+.35*r)+.31*(1.-exp(-clock*3.1));
          p.x=(p.x-.5)*13.+sin(p.y*27.+clock*3.)*.125;
          p.y=(fract(p.y+rise)-.5)*8.;
          p.z=-.57-8.*p.z;
          vec4 clip=projectionMatrix*viewMatrix*vec4(p,1.);
          gl_Position=clip;
          gl_PointSize=clamp((1.+pow(r,6.)*(16.+39.*exp(-clock*3.)))/clip.w,1.,72.);
          alpha=.22+.37*exp(-clock*2.);
        }`,
        fragmentShader: `
        varying float alpha;
        void main(){
          float r=length(gl_PointCoord-.5);
          float rim=smoothstep(.22,.39,r);
          gl_FragColor=vec4(.71,.96,1.,alpha*(.22+rim)*(1.-smoothstep(.39,.5,r)));
        }`,
      }),
    )
    bubbles.frustumCulled = false
    this.add(blue, this.shark, bubbles)
  }
  update(time: number, aspect: number, direction: number) {
    this.clock.value = time
    this.aspect.value = this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()
    const t = time - 1.42
    const distance = 3.35 * Math.max(1, 1.34 / aspect)
    this.shark.position.set(
      direction * t * 2.35,
      0.11 * Math.sin(2.3 * t) - 0.07,
      -distance - 0.83 * t * t,
    )
    this.shark.rotation.set(
      0.1 * Math.sin(t * 2),
      (direction < 0 ? Math.PI : 0) + direction * (0.66 * t + 0.14),
      0.072 * Math.sin(2 * t),
      'YXZ',
    )
    this.camera.rotation.z = 0.15 * Math.sin(2.1 * time) * Math.exp(-time * 1.3)
  }
}
