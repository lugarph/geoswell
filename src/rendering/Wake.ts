import * as T from 'three'
import type { Surfer } from '../surfer/Surfer'
import { trackPixels } from './pointSize'

// Sample the moving tail for both spray and foam. Droplets keep their launch direction
// through a cutback instead of rotating with the board as it turns.
const samples = 40
export class Wake extends T.Points<T.BufferGeometry, T.ShaderMaterial> {
  private trail = Array.from({ length: samples }, () => new T.Vector4())
  private launch = Array.from({ length: samples }, () => new T.Vector4())
  private last = -1
  private tail = new T.Vector3()
  constructor() {
    const g = new T.BufferGeometry()
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        Array.from({ length: 9600 }, () => Math.random()),
        3,
      ),
    )
    super(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          clock: { value: 0 },
          rate: { value: 60 },
          size: { value: 700 },
          trail: { value: null },
          launch: { value: null },
          current: { value: 0 },
        },
        vertexShader: `
      uniform float clock,size,current,rate;
      uniform vec4 trail[${samples}],launch[${samples}];
      varying float a;
      void main(){
        float life=.31+.29*position.z;
        float t=fract(position.x+clock/life)*life;
        float sampleTime=(clock-t)*rate;
        // Don't read an unrecorded future sample.
        float k=min(sampleTime,floor(clock*rate));
        int i=int(mod(floor(k),${samples}.));
        int j=(i+1)%${samples};
        vec4 start=mix(trail[i],trail[j],fract(k));
        vec4 throwDir=mix(launch[i],launch[j],fract(k));
        float side=sign(position.y-.5);
        float spray=fract(position.y*317.);
        float power=start.w;
        float fan=1.-side*throwDir.z*.73;
        float splash=power*fan;
        vec2 lateral=vec2(throwDir.y,-throwDir.x);
        vec3 p=start.xyz;
        p.xz+=side*lateral*(.14+t*(.32+spray*1.95*splash));
        p.xz-=throwDir.xy*t*(.55+position.z*1.65);
        p.z+=current*t;
        p.y+=t*(.45+abs(position.y-.5)*3.3*splash-5.8*t)+side*.13*throwDir.w;
        vec4 q=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_Position=q;
        gl_PointSize=clamp((.006+.044*position.z*position.z)*size/max(.1,q.w),1.,.045*size);
        a=(1.-smoothstep(.16,1.,t/life))*.51*fan*smoothstep(.02,.48,power);
      }`,
        fragmentShader: `varying float a;void main(){gl_FragColor=vec4(.86,.99,1.,a*(1.-smoothstep(.015,.5,length(gl_PointCoord-.5))));}`,
      }),
    )
    this.material.uniforms.trail.value = this.trail
    this.material.uniforms.launch.value = this.launch
    trackPixels(this, this.material.uniforms.size as T.IUniform<number>)
    this.frustumCulled = false
  }
  reset() {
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
    const u = this.material.uniforms
    u.clock.value = time
    u.current.value = current
    // Keep a full second of history on a big face, where a single
    // second of travel can leave a twenty metre streak.
    const hz = track ? 36 : 60
    u.rate.value = hz
    const tick = Math.floor(time * hz)
    if (tick === this.last) return
    if (tick < this.last || tick - this.last >= samples) this.reset()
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
