import * as T from 'three'
import type { Surfer } from '../surfer/Surfer'
import { ambient } from './daylight'
import { trackPixels } from './pointSize'

// Sample the moving tail for both spray and foam. Water keeps its launch direction
// through a cutback instead of rotating with the board as it turns.
const samples = 40
const thrown = `
uniform float clock,current,rate,session;
uniform vec4 trail[${samples}],launch[${samples}];
float hash(float n){return fract(sin(n*127.1+session*31.7)*43758.547);}
float pulse(float t){
  float i=floor(t),f=fract(t);
  return mix(hash(i),hash(i+1.),f*f*(3.-2.*f));
}
// Follow water leaving one rail t seconds ago. Speed and lift are 0 to 1.
vec3 throwWater(float t,float side,float speed,float lift,float back,out float power,out float fan){
  float at=(clock-t)*rate;
  // Don't read an unrecorded future sample.
  float k=min(at,floor(clock*rate));
  int i=int(mod(floor(k),${samples}.));
  int j=(i+1)%${samples};
  vec4 start=mix(trail[i],trail[j],fract(k));
  vec4 dir=mix(launch[i],launch[j],fract(k));
  power=start.w;
  fan=1.-side*dir.z*.73;
  // The rail bites unevenly, so water leaves it in bursts.
  float splash=power*fan*(.62+.76*pulse((clock-t)*11.+side*7.));
  vec3 p=start.xyz;
  p.xz+=side*vec2(dir.y,-dir.x)*(.14+t*(.32+speed*1.95*splash));
  p.xz-=dir.xy*t*(.55+back*1.65);
  p.z+=current*t;
  p.y+=t*(.45+lift*1.65*splash-5.8*t)+side*.13*dir.w;
  return p;
}`
const drops = `
${thrown}
uniform float size;
varying float a,slender;
varying vec2 along;
void main(){
  float life=.29+.33*position.z;
  float phase=position.x+clock/life;
  float t=fract(phase)*life;
  // Draw new droplets each time one lands instead of replaying the last.
  float again=floor(phase)+position.z*91.;
  float speed=hash(again+position.y*317.);
  float lift=pow(hash(again*1.7+position.y*53.),1.4);
  float grain=hash(again*2.3+position.y*19.);
  float power,fan;
  vec3 p=throwWater(t,sign(position.y-.5),speed,lift,position.z,power,fan);
  float unused;
  vec3 last=throwWater(max(0.,t-.021),sign(position.y-.5),speed,lift,position.z,unused,unused);
  vec4 q=projectionMatrix*viewMatrix*vec4(p,1.);
  vec4 old=projectionMatrix*viewMatrix*vec4(last,1.);
  gl_Position=q;
  // Stretch a droplet over the distance it covers while a shutter is open.
  vec2 path=(q.xy/max(.1,q.w)-old.xy/max(.1,old.w))*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.)*size*.5;
  float width=clamp((.0055+.019*pow(grain,5.))*size/max(.1,q.w),1.5,.012*size);
  float span=clamp(length(path)*.62,0.,min(width*(2.+3.5*speed),.045*size));
  gl_PointSize=width+span;
  slender=width/(width+span);
  along=span>.01 ? normalize(path) : vec2(1.,0.);
  a=(1.-smoothstep(.3,1.,t/life))*.8*fan*smoothstep(.02,.48,power)*mix(.42,1.,slender)*mix(1.,.55,grain);
}`
const streak = `
varying float a,slender;
varying vec2 along;
uniform vec3 ambient;
void main(){
  vec2 q=vec2(gl_PointCoord.x-.5,.5-gl_PointCoord.y);
  // Taper toward the trailing end.
  float u=dot(q,along);
  float r=slender*.5*(.72+.56*u);
  float d=length(vec2(max(0.,abs(u)-.5+r),dot(q,vec2(-along.y,along.x))))/r;
  gl_FragColor=vec4(vec3(.88,.97,1.)*ambient,a*(1.-smoothstep(0.,1.,d))*(.72+.56*u));
}`

// A thin fan of water peeling off the loaded rail. Drops break from its edge.
function sheet(uniforms: Record<string, T.IUniform>, detail: T.Texture) {
  const g = new T.PlaneGeometry(1, 1, 26, 6)
  const both = new T.BufferGeometry()
  const { position } = g.attributes
  const data: number[] = [],
    index: number[] = []
  for (const side of [-1, 1]) {
    const first = data.length / 3
    for (let i = 0; i < position.count; i++)
      data.push(position.getX(i) + 0.5, position.getY(i) + 0.5, side)
    for (const i of g.index!.array) index.push(i + first)
  }
  g.dispose()
  both.setAttribute('position', new T.Float32BufferAttribute(data, 3))
  both.setIndex(index)
  const mesh = new T.Mesh(
    both,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { ...uniforms, detail: { value: detail } },
      vertexShader: `
      ${thrown}
      varying vec3 film;
      varying float strength;
      void main(){
        float t=position.x*.3;
        float power,fan;
        vec3 p=throwWater(t,position.z,position.y*.92,position.y*.84,.5,power,fan);
        film=vec3(position.xy,clock-t+position.z*3.7+session);
        strength=smoothstep(.72,1.75,power*fan)*(.7+.5*pulse((clock-t)*11.+position.z*7.));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      uniform sampler2D detail;
      uniform vec3 ambient;
      varying vec3 film;
      varying float strength;
      void main(){
        // Streaks run outward along the sheet and tear as it thins.
        vec4 n=texture2D(detail,vec2(film.z*1.9,film.y*.21));
        float grain=.6*n.b+.4*texture2D(detail,vec2(film.z*5.3,film.y*.5+.3)).a;
        float thin=.2+.62*film.y+.55*film.x;
        float a=smoothstep(thin-.24,thin+.3,.32+grain*.86);
        a*=smoothstep(0.,.07,film.x)*(1.-smoothstep(.5,1.,film.x))*(1.-smoothstep(.72,1.,film.y));
        gl_FragColor=vec4(mix(vec3(.62,.83,.87),vec3(1.),grain)*ambient,a*strength*.72);
      }`,
    }),
  )
  mesh.frustumCulled = false
  return mesh
}

export class Wake extends T.Group {
  private trail = Array.from({ length: samples }, () => new T.Vector4())
  private launch = Array.from({ length: samples }, () => new T.Vector4())
  private last = -1
  private tail = new T.Vector3()
  private uniforms = {
    ambient,
    clock: { value: 0 },
    rate: { value: 60 },
    size: { value: 700 },
    trail: { value: this.trail },
    launch: { value: this.launch },
    current: { value: 0 },
    session: { value: 0 },
  }
  constructor(detail: T.Texture) {
    super()
    const g = new T.BufferGeometry()
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        Array.from({ length: 3 * 6800 }, () => Math.random()),
        3,
      ),
    )
    const points = new T.Points(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: this.uniforms,
        vertexShader: drops,
        fragmentShader: streak,
      }),
    )
    trackPixels(points, this.uniforms.size)
    points.frustumCulled = false
    this.add(sheet(this.uniforms, detail), points)
  }
  reset() {
    this.restart()
    // Each ride throws its own pattern of spray.
    this.uniforms.session.value = Math.random() * 50
  }
  private restart() {
    this.last = -1
    for (const p of this.trail) p.w = 0
  }
  update(
    board: Surfer,
    time: number,
    force: number,
    edge: number,
    current: number,
    track?: T.Vector4[],
  ) {
    const u = this.uniforms
    u.clock.value = time
    u.current.value = current
    // Keep a full second of history on a big face, where a single
    // second of travel can leave a twenty metre streak.
    const hz = track ? 36 : 60
    u.rate.value = hz
    const tick = Math.floor(time * hz)
    if (tick === this.last) return
    if (tick < this.last || tick - this.last >= samples) this.restart()
    this.tail
      .set(0, 0, -0.62 * board.deck.scale.z)
      .applyQuaternion(board.quaternion)
      .add(board.position)
    const { x, y, z } = this.tail
    const { y: yaw, z: bank } = board.rotation
    if (this.last < 0) {
      for (const p of this.trail) p.set(x, y, z, 0)
    }
    const first = this.last < 0 ? tick : this.last + 1
    const source = Math.max(0, this.last) % samples
    for (let n = first; n <= tick; n++) {
      const i = n % samples
      const alpha = (n - first + 1) / (tick - first + 1)
      this.trail[i].set(x, y, z, force).lerp(this.trail[source], 1 - alpha)
      this.launch[i]
        .set(Math.sin(yaw), Math.cos(yaw), edge, Math.sin(bank))
        .lerp(this.launch[source], 1 - alpha)
    }
    this.last = tick
    if (track) {
      for (let i = 0; i < track.length; i++) {
        const age = i / (track.length - 1)
        const point = track[i].copy(this.trail[(tick + samples - Math.round(age * hz)) % samples])
        point.z += age * current
      }
    }
  }
}
