import * as T from 'three'
import type { Wipeout } from '../engine/Wipeout'
import { ambient } from './daylight'
import { trackPixels } from './pointSize'

// A hollow crown of thrown water, fine fast droplets and a slower mist core.
export class Impact extends T.Points<T.BufferGeometry, T.ShaderMaterial> {
  constructor(detail: T.Texture) {
    const g = new T.BufferGeometry()
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        Array.from({ length: 4500 * 3 }, () => Math.random()),
        3,
      ),
    )
    super(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          ambient,
          detail: { value: detail },
          clock: { value: 0 },
          power: { value: 1 },
          seed: { value: 0 },
          lean: { value: new T.Vector2() },
          pixels: { value: 700 },
        },
        vertexShader: `
        uniform float clock,power,pixels,seed;
        uniform vec2 lean;
        varying float opacity,grain;
        void main(){
          float angle=position.x*6.283185;
          float spray=position.y;
          grain=position.z;
          float mist=step(.75,grain);
          float life=clock-.16*fract(spray*37.);
          float t=max(0.,life);
          // Taller jets around the crown leave gaps between streaks of spray.
          float spikes=floor(6.+6.*seed);
          float around=angle+seed*29.;
          float jet=.5+.28*sin(around*spikes+.38*sin(around*(spikes*2.+5.)))+.22*cos(around*(spikes+4.)+seed*17.);
          // The crown leans away from the direction the body came in.
          jet*=1.+.75*dot(vec2(cos(angle),sin(angle)),lean);
          float rise=power*(1.2+spray*(2.1+jet*6.4));
          float width=.15+power*(t*(1.4+jet*2.5+fract(grain*37.)*1.6)+grain*.32);
          vec3 p=vec3(cos(angle)*width,t*(rise-5.9*t),sin(angle)*width);
          p.xz+=t*(.5+spray)*2.1*lean;
          p.y*=1.-mist*.14;
          float size=mix(.014+.093*grain*grain,.16+t*.48,mist);
          vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.);
          gl_Position=clip;
          gl_PointSize=clamp(size*pixels/clip.w,1.,.165*pixels);
          opacity=step(0.,life)*(1.-smoothstep(.32,1.14,t))*mix(.85,.115,mist);
        }`,
        fragmentShader: `
        uniform sampler2D detail;
        uniform vec3 ambient;
        varying float opacity,grain;
        void main(){
          vec2 q=gl_PointCoord;
          float a=1.-smoothstep(.025,.51,length(q-.5));
          float froth=texture2D(detail,q*.33+grain).b;
          gl_FragColor=vec4((vec3(.66,.79,.84)+froth*.36)*ambient,opacity*a*(.14+froth*1.33));
        }`,
      }),
    )
    trackPixels(this, this.material.uniforms.pixels as T.IUniform<number>)
    this.frustumCulled = false
    this.visible = false
  }
  update(crash: Wipeout, surface: number, current: number) {
    const { rider, sinceImpact } = crash
    this.visible = sinceImpact >= 0 && sinceImpact < 1.28
    this.position.set(rider.x, surface, rider.z)
    const u = this.material.uniforms
    u.clock.value = sinceImpact
    u.power.value = crash.strength * (0.82 + 0.36 * crash.seed)
    u.seed.value = crash.seed
    if (sinceImpact < 0.03) {
      // Horizontal entry relative to the moving water, at most unit length.
      const across = rider.vx,
        shoreward = rider.vz - current
      const length = Math.max(5, Math.hypot(across, shoreward))
      u.lean.value.set(across / length, shoreward / length)
    }
  }
}
