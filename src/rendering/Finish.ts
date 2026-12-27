import * as T from 'three'

const screen = 'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}'

// The last step of every frame: a soft glow around bright light, then the
// color of the light. It works on a copy of the finished picture, so the
// scene keeps its antialiasing and needs no second set of shaders.
export class Finish {
  private picture = new T.FramebufferTexture(4, 4)
  private glow = [0, 1].map(
    () => new T.WebGLRenderTarget(4, 4, { depthBuffer: false, type: T.UnsignedByteType }),
  )
  private size = new T.Vector2()
  private scene = new T.Scene()
  private camera = new T.Camera()
  private quad = new T.Mesh<T.BufferGeometry, T.ShaderMaterial>(new T.PlaneGeometry(2, 2))
  private gather = this.pass(
    `
    uniform vec2 texel;
    uniform float bright;
    void main(){
      vec3 sum=vec3(0.);
      for(int i=0;i<4;i++)for(int j=0;j<4;j++){
        vec3 c=texture2D(map,at+(vec2(i,j)-1.5)*texel).rgb;
        sum+=c*smoothstep(bright,bright+.38,dot(c,vec3(.3,.55,.15)));
      }
      gl_FragColor=vec4(sum/16.,1.);
    }`,
    { texel: { value: new T.Vector2() }, bright: { value: 0.62 } },
  )
  private blur = this.pass(
    `
    uniform vec2 texel;
    void main(){
      vec3 sum=texture2D(map,at).rgb*.16;
      float total=.16;
      for(int i=1;i<9;i++){
        float k=float(i)*1.5,w=exp(-k*k*.018)*.16;
        sum+=(texture2D(map,at+texel*k).rgb+texture2D(map,at-texel*k).rgb)*w;
        total+=2.*w;
      }
      gl_FragColor=vec4(sum/total,1.);
    }`,
    { texel: { value: new T.Vector2() } },
  )
  private grade = this.pass(
    `
    uniform sampler2D halo;
    uniform float shine,warmth,under;
    void main(){
      vec3 c=texture2D(map,at).rgb;
      vec3 light=texture2D(halo,at).rgb*shine;
      c=1.-(1.-c)*(1.-light*mix(vec3(.40,.38,.36),vec3(.52,.42,.30),warmth));
      float y=dot(c,vec3(.27,.60,.13));
      // Real sea light is quieter than pure paint, strongest colors first.
      float vivid=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
      c=mix(vec3(y),c,1.-(.04+.24*smoothstep(.3,.8,vivid))*(1.-under));
      // Blue in the shade and gold in the sun.
      vec3 shade=mix(vec3(.94,.99,1.05),vec3(.91,.975,1.085),warmth);
      vec3 sun=mix(vec3(1.),vec3(1.045,1.,.935),warmth);
      c*=mix(vec3(1.),mix(shade,sun,smoothstep(.12,.74,y)),1.-.7*under);
      // A gentle film curve. Lift the blacks a touch and keep the whites soft.
      c=clamp(c,0.,1.);
      c=mix(c,c*c*(3.-2.*c),.22);
      c=c*.985+vec3(.008,.012,.018);
      vec2 q=(at-.5)*vec2(1.,.86);
      c*=1.-.28*dot(q,q);
      // Hide the steps between shades in the open sky.
      float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
      gl_FragColor=vec4(c+(grain-.5)/170.,1.);
    }`,
    {
      halo: { value: this.glow[0].texture },
      shine: { value: 1 },
      warmth: { value: 0.3 },
      under: { value: 0 },
    },
  )
  constructor() {
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
    this.picture.minFilter = this.picture.magFilter = T.LinearFilter
  }
  private pass(fragmentShader: string, uniforms: Record<string, T.IUniform>) {
    return new T.ShaderMaterial({
      uniforms: { map: { value: null }, ...uniforms },
      vertexShader: screen,
      fragmentShader: 'uniform sampler2D map;varying vec2 at;' + fragmentShader,
      depthTest: false,
      depthWrite: false,
    })
  }
  private draw(
    renderer: T.WebGLRenderer,
    material: T.ShaderMaterial,
    map: T.Texture,
    to: T.WebGLRenderTarget | null,
  ) {
    material.uniforms.map.value = map
    this.quad.material = material
    renderer.setRenderTarget(to)
    renderer.render(this.scene, this.camera)
  }
  apply(
    renderer: T.WebGLRenderer,
    look: { warmth: number; under: boolean; glow: boolean; night: boolean },
  ) {
    const { width, height } = renderer.getDrawingBufferSize(this.size)
    if (this.picture.image.width !== width || this.picture.image.height !== height) {
      this.picture.dispose()
      this.picture.image.width = width
      this.picture.image.height = height
      this.picture.needsUpdate = true
      // The glow is wide and soft, so a small picture is enough.
      const h = Math.min(180, height),
        w = Math.round((h * width) / height)
      for (const target of this.glow) target.setSize(w, h)
      this.gather.uniforms.texel.value.set(0.25 / w, 0.25 / h)
    }
    renderer.copyFramebufferToTexture(this.picture)
    const [a, b] = this.glow
    if (look.glow) {
      // After dark even the northern lights are dim enough to need the help.
      this.gather.uniforms.bright.value = look.night && !look.under ? 0.3 : 0.62
      const texel = this.blur.uniforms.texel.value
      this.draw(renderer, this.gather, this.picture, a)
      texel.set(1 / a.width, 0)
      this.draw(renderer, this.blur, a.texture, b)
      texel.set(0, 1 / a.height)
      this.draw(renderer, this.blur, b.texture, a)
    }
    const { shine, warmth, under } = this.grade.uniforms
    shine.value = look.glow ? 1 : 0
    warmth.value = look.warmth
    under.value = look.under ? 1 : 0
    this.draw(renderer, this.grade, this.picture, null)
  }
  dispose() {
    this.picture.dispose()
    for (const target of this.glow) target.dispose()
    for (const pass of [this.gather, this.blur, this.grade]) pass.dispose()
    this.quad.geometry.dispose()
  }
}
