import * as T from 'three'
import { ambient } from './daylight'
import { trackPixels } from './pointSize'
import { smooth } from '../ocean/wave'
import type { HoldDown } from '../engine/Wipeout'

// View from beneath the broken wave. Sample a moving ceiling in the direction
// of each camera ray so it recedes during the dive and rolls with the lens.
const ceiling = `
uniform sampler2D detail;
uniform vec3 ambient;
uniform float clock,depth,force,seed;
varying vec3 ray;
void main(){
  vec3 d=normalize(ray);
  vec2 uv=d.xz*(.18+.048*depth)/max(.13,d.y+.31)+seed*vec2(7.3,3.1);
  vec2 travel=clock*vec2(.093,.31);
  vec4 a=texture2D(detail,uv+travel);
  vec4 b=texture2D(detail,uv*2.37-travel*.71+a.rg*.17);
  float sheet=texture2D(detail,uv*5.3+travel+b.gr*.084).b;
  float foam=.43*a.b+.35*b.a+.22*sheet;
  float light=pow(max(0.,dot(d,normalize(vec3(.34,.77,-.67)))),6.);
  float angle=(d.x-.46*d.y)/max(.23,1.15-d.y);
  float rays=texture2D(detail,vec2(angle*.49+clock*.08+seed*5.,d.y*.056+clock*.06)).b;
  float water=smoothstep(-.8,.65,d.y+.18*(a.g-.5));
  float sun=exp(-.166*depth);
  vec3 color=mix(vec3(.008,.04,.072),vec3(.025,.39,.46),water)*(.37+sun);
  color+=vec3(.19,.52,.57)*(.27+light)*smoothstep(.3,.74,rays)*sun;
  float foamLayer=smoothstep(-.13,.53,d.y+.13*(b.g-.5));
  color+=vec3(.69,.93,.95)*foamLayer*(.49+light)*sun*(.36+foam);
  vec2 curl=vec2(d.x+.14*sin(clock*3.+d.y*5.),d.y);
  vec4 drift=texture2D(detail,curl*.43+travel*.71);
  float boil=texture2D(detail,curl*.78+drift.rg*.22-clock*.18).b;
  color+=vec3(.24,.48,.53)*force*smoothstep(.39,.73,.53*boil+.47*drift.a);
  gl_FragColor=vec4(color*ambient,1.);
}`

// Annular plumes turn over with the body. Faster bubbles separate from the
// plumes and rise through the current, including between the rider and lens.
const churn = `
uniform float clock,spin,side,force,pixels,depth,seed;
varying float opacity,mist,grain;
void main(){
  grain=fract(position.z+seed);
  mist=step(.85,grain);
  float speed=fract(grain*453.);
  float radius=.54+position.x*position.x*3.45;
  float angle=position.y*6.283+side*spin*(.34+.14*speed);
  float layer=(fract(grain*41.)-.5)*6.;
  float life=fract(position.y+clock*(.23+speed*.31));
  float rise=life*6.-3.;
  float winding=angle+layer*.6+.31*sin(angle*4.+clock);
  vec3 ring=vec3(radius*cos(winding),radius*sin(winding),layer);
  vec3 column=vec3(sin(angle)*radius,rise,layer+.41*sin(rise*2.+angle));
  vec3 p=mix(column,ring,force*step(.38,speed));
  p.y+=.23*sin(clock*3.+grain*16.);
  p.x+=.38*sin(p.y*1.87+clock*2.);
  vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_Position=clip;
  float size=mix(.004+.034*pow(speed,5.),.27+.64*speed,mist);
  gl_PointSize=clamp(size*pixels/max(.1,clip.w),1.,.195*pixels);
  opacity=smoothstep(.38,1.35,clip.w)*(.35+.65*force)*mix(.73,.10,mist);
  opacity*=1.-smoothstep(depth-.16,depth+.56,p.y);
  if(mist>.5&&layer>0.)opacity*=.47;
}`
const bubbles = `
uniform sampler2D detail;
uniform vec3 ambient;
varying float opacity,mist,grain;
void main(){
  vec2 uv=gl_PointCoord-.5;
  float r=length(uv);
  if(mist>.5){
    float lace=texture2D(detail,uv*.49+grain).b;
    float cloud=1.-smoothstep(.04,.49,r+.49*(.5-lace));
    gl_FragColor=vec4(vec3(.67,.88,.92)*ambient,opacity*cloud*lace);
  }else{
    float edge=smoothstep(.23,.4,r);
    float glint=1.-smoothstep(.015,.165,length(uv-vec2(-.17,-.24)));
    gl_FragColor=vec4(vec3(.67+glint,.94,1.)*ambient,opacity*(.17+edge+glint)*(1.-smoothstep(.38,.5,r)));
  }
}`

export class Whitewater extends T.Group {
  private uniforms
  private wash: T.Mesh
  private below: T.Group
  readonly fog = new T.FogExp2(0x125262, 0.189)
  constructor(detail: T.Texture) {
    super()
    this.visible = false
    // Darker water after dark.
    this.fog.color.multiply(new T.Color(...ambient.value.toArray()))
    const uniforms = (this.uniforms = {
      ambient,
      detail: { value: detail },
      clock: { value: 0 },
      depth: { value: 0 },
      force: { value: 0 },
      spin: { value: 0 },
      side: { value: 1 },
      seed: { value: 0 },
      pixels: { value: 720 },
      veil: { value: 0 },
    })
    const dome = new T.Mesh(
      new T.SphereGeometry(42, 28, 18),
      new T.ShaderMaterial({
        uniforms,
        side: T.BackSide,
        depthWrite: false,
        vertexShader:
          'varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);}',
        fragmentShader: ceiling,
      }),
    )
    dome.renderOrder = -1
    const seeds = new T.BufferGeometry()
    seeds.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        Array.from({ length: 14200 * 3 }, () => Math.random()),
        3,
      ),
    )
    const particles = new T.Points(
      seeds,
      new T.ShaderMaterial({
        uniforms,
        vertexShader: churn,
        fragmentShader: bubbles,
        transparent: true,
        depthWrite: false,
      }),
    )
    trackPixels(particles, uniforms.pixels)
    particles.frustumCulled = false
    this.below = new T.Group()
    this.below.add(dome, particles)
    // Carry foam across both changes of camera as the lens crosses the surface.
    this.wash = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms,
        depthWrite: false,
        depthTest: false,
        transparent: true,
        vertexShader: 'varying vec2 film; void main(){film=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `
        varying vec2 film;
        uniform sampler2D detail;
uniform vec3 ambient;
        uniform float veil,clock;
        void main(){
          vec2 uv=film*.61+vec2(clock*.15,-clock*.61);
          vec4 a=texture2D(detail,uv);
          float foam=.54*a.b+.46*texture2D(detail,uv*2.36+a.rg*.12+clock*.29).a;
          float opacity=smoothstep(.13,.9,veil+.78*(foam-.46));
          gl_FragColor=vec4(mix(vec3(.25,.56,.61),vec3(.94,1.,1.),foam)*ambient,opacity);
        }`,
      }),
    )
    this.wash.frustumCulled = false
    this.wash.renderOrder = 100
    this.add(this.below, this.wash)
  }
  update(hold: HoldDown, at: T.Vector3) {
    this.position.copy(at)
    const u = this.uniforms
    u.clock.value = hold.time
    u.depth.value = hold.depth
    u.force.value = hold.force
    u.spin.value = hold.spin
    u.side.value = hold.side
    u.seed.value = hold.luck[2]
    const crossing = Math.abs(hold.lensDepthTime)
    u.veil.value = 1.24 * (1 - smooth(0.01, 0.2, crossing))
    this.wash.visible = crossing < 0.2
    this.below.visible = hold.submerged
    this.visible = this.wash.visible || this.below.visible
    this.fog.density = 0.124 + hold.force * 0.051
  }
}
