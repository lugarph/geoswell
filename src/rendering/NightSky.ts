import * as T from 'three'

// The whole night sky, painted into one wide picture. The sky and the water
// read the same picture, so the lights move together in both. They drift slowly,
// so each frame repaints only one upright strip of it.
const paint = `
uniform float clock;
uniform vec3 moon;
varying vec2 at;
float grain(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float noise(float x){
  float i=floor(x),f=fract(x);
  return mix(fract(sin(i*127.1)*43758.547),fract(sin((i+1.)*127.1)*43758.547),f*f*(3.-2.*f));
}
// Follow the view up through thin curtains hanging along the magnetic field.
vec3 aurora(vec3 d){
  const int steps=30;
  vec3 sum=vec3(0.);
  float offset=grain(gl_FragCoord.xy);
  for(int i=0;i<steps;i++){
    float k=(float(i)+offset)/float(steps);
    vec2 p=d.xz*(1.+1.5*k)/(d.y+.13);
    float along=dot(p,vec2(.83,.56)),across=dot(p,vec2(-.56,.83));
    // Slow folds with quicker ripples running along them.
    float fold=.95*sin(along*.62+clock*.043)+.42*sin(along*1.47-clock*.071+1.7)
      +.15*sin(along*3.9+clock*.19)+.05*sin(along*9.1-clock*.33);
    float q=(across+fold)/2.7+.36;
    float cell=floor(q);
    float side=(fract(q)-.5)*2.7;
    float sheet=exp(-side*side*(side>0.?34.:5.2));
    // Rays, then long bright and quiet stretches that drift.
    float rays=.30+1.15*noise(along*8.+cell*31.+clock*.21)*(.45+1.1*noise(along*27.-clock*.37));
    float surge=smoothstep(.10,.74,noise(along*.42+cell*17.3-clock*.055));
    float body=smoothstep(0.,.07,k)*exp(-k*2.7);
    vec3 tint=mix(vec3(.16,1.,.46),vec3(.08,.66,.62),smoothstep(.06,.42,k));
    tint=mix(tint,vec3(.74,.24,.92),smoothstep(.26,.74,k));
    // A rare pink hem where the strongest curtains reach lowest.
    tint+=vec3(.5,.02,.24)*(1.-smoothstep(.02,.10,k))*surge;
    sum+=tint*sheet*rays*(.20+surge)*body*exp(-.085*length(p));
  }
  return sum*(12./float(steps));
}
void main(){
  float turn=(at.x-.495)*6.283185,altitude=at.y*1.570796;
  vec3 d=vec3(cos(altitude)*cos(turn),sin(altitude),cos(altitude)*sin(turn));
  vec3 c=mix(vec3(.062,.135,.180),vec3(.016,.034,.084),smoothstep(0.,.62,altitude));
  float near=max(0.,dot(d,moon));
  c+=vec3(.10,.13,.16)*pow(near,18.)+vec3(.24,.27,.28)*pow(near,260.);
  vec3 lights=aurora(d)*smoothstep(-.02,.16,altitude);
  // The brightest folds wash out toward white, as they do to the eye.
  c+=1.-exp(-lights*1.15);
  gl_FragColor=vec4(c,1.);
}`

const strips = 8

export class NightSky {
  private strip = 0
  private painted = -Infinity
  private target = new T.WebGLRenderTarget(1024, 256, {
    type: T.HalfFloatType,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    magFilter: T.LinearFilter,
    wrapS: T.RepeatWrapping,
  })
  private material = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, moon: { value: new T.Vector3() } },
    vertexShader: 'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: paint,
    depthTest: false,
    depthWrite: false,
  })
  private scene = new T.Scene()
  private camera = new T.Camera()
  private quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.material)
  readonly texture = this.target.texture
  constructor(moon: T.Vector3) {
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
    this.material.uniforms.moon.value.copy(moon).normalize()
  }
  update(renderer: T.WebGLRenderer, time: number) {
    // Start well into the display, so the first look is already a good one.
    this.material.uniforms.clock.value = time + 40
    const { width, height } = this.target
    this.target.scissorTest = true
    // Paint it whole at the start, and after a jump in time.
    if (Math.abs(time - this.painted) > 0.5) this.target.scissor.set(0, 0, width, height)
    else this.target.scissor.set((this.strip * width) / strips, 0, width / strips, height)
    this.strip = (this.strip + 1) % strips
    this.painted = time
    renderer.setRenderTarget(this.target)
    renderer.render(this.scene, this.camera)
    renderer.setRenderTarget(null)
  }
  dispose() {
    this.target.dispose()
    this.material.dispose()
    this.quad.geometry.dispose()
  }
}
