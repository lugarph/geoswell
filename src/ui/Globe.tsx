import { useLayoutEffect, useRef } from 'react'
import * as T from 'three'
import { radius, rad, type Size, type View } from './geo'
const fragmentShader = `
uniform sampler2D earth,detailMap;
uniform float detailReady;
uniform vec2 centre,viewport;
uniform float scale;
varying vec2 point;
void main(){
 vec2 p=point*viewport/(2.*scale);
 float r=length(p);
 vec3 sky=vec3(.007,.022,.062)+vec3(.008,.04,.093)*(1.-point.y)*.45;
 vec2 pixel=point*viewport*.5;
 vec2 star=floor(pixel/22.);
 float noise=fract(sin(dot(star,vec2(73.16,98.72)))*431.241);
 float glow=1.-smoothstep(.0,.047,length(fract(pixel/22.)-.5-vec2(.3*sin(noise*435.),.3*cos(noise*713.))));
 sky+=glow*pow(noise,5.)*vec3(.68,.87,1.);
 vec3 sun=normalize(vec3(.73,.62,.85));
 // A low sun peeking over the upper limb, with a tight core and wider haze.
 vec2 dawn=p-normalize(sun.xy)*1.005;
 float halo=length(dawn);
 vec3 flare=vec3(1.,.77,.51)*(exp(-halo*5.)*.48+exp(-halo*27.)*.78+exp(-halo*115.)*1.86);
 float light=max(0.,dot(vec3(p,0.),sun));
 float distanceToEdge=abs(r-1.);
 sky+=(vec3(.15,.46,1.)+.43*light)*(.37*exp(-distanceToEdge*27.)+.55*exp(-distanceToEdge*115.));
 if(r>1.){gl_FragColor=vec4(sky+flare,1.);return;}
 vec3 n=vec3(p,sqrt(max(0.,1.-r*r)));
 float c=cos(centre.y),s=sin(centre.y);
 float lat=asin(clamp(n.y*c+n.z*s,-1.,1.));
 float lon=atan(n.x,n.z*c-n.y*s)+centre.x;
 vec2 uv=vec2(.5+lon*.159154943,.5+lat*.318309886);
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 dx.x-=round(dx.x);dy.x-=round(dy.x);
 vec3 photo=textureGrad(earth,uv,dx,dy).rgb;
 // Higher resolution NASA tile covers 110–134 E, 1–25 N.
 vec2 local=(degrees(vec2(lon,lat))-vec2(110.,1.))/24.;
 local.x=mod(local.x,15.);
 vec2 border=min(local,1.-local);
 float weight=detailReady*smoothstep(0.,.045,min(border.x,border.y))*smoothstep(600.,1450.,scale);
 photo=mix(photo,texture2D(detailMap,local).rgb,weight);
 float ocean=smoothstep(.005,.065,photo.b-photo.r);
 vec3 land=photo*vec3(1.10,1.21,1.11)+vec3(.014,.056,.044);
 vec3 water=vec3(.009,.073,.174)+photo*vec3(.43,.84,.88);
 vec3 base=mix(land,water,ocean);
 float intensity=clamp(dot(n,sun),0.,1.);
 base*=.46+.78*intensity;
 base+=vec3(.065,.125,.15)*ocean*pow(max(0.,dot(n,normalize(vec3(.42,.51,1.)))),20.);
 float fresnel=pow(1.-n.z,2.25);
 vec3 air=mix(vec3(.08,.38,.79),vec3(.65,.91,1.04),light);
 base=mix(base,air,fresnel*.97);
 base+=vec3(.51,.81,1.)*exp(-distanceToEdge*156.)*(.52+light);
 base+=flare*(.22+.78*fresnel);
 gl_FragColor=vec4(mix(sky,base,smoothstep(0.,1.5/scale,1.-r)),1.);
}`
function globe(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'low-power' })
  const camera = new T.Camera()
  const map = new T.TextureLoader().load('/earth.webp', () => {
    if (!disposed) render()
  })
  map.wrapS = T.RepeatWrapping
  const uniforms = {
    earth: { value: map },
    detailMap: { value: map },
    detailReady: { value: 0 },
    viewport: { value: new T.Vector2() },
    centre: { value: new T.Vector2() },
    scale: { value: 1 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader:
      'varying vec2 point;void main(){point=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  mesh.frustumCulled = false
  const scene = new T.Scene()
  scene.add(mesh)
  let disposed = false
  let detail: T.Texture | undefined
  const render = () => renderer.render(scene, camera)
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  return {
    draw(view: View, size: Size) {
      if (!size.width || !size.height) return
      if (uniforms.viewport.value.x !== size.width || uniforms.viewport.value.y !== size.height) {
        uniforms.viewport.value.set(size.width, size.height)
        renderer.setSize(size.width, size.height, false)
      }
      uniforms.scale.value = radius(size, view.zoom)
      if (!detail && view.zoom > 2)
        detail = new T.TextureLoader().load('/philippines.webp', (texture) => {
          if (disposed) return
          uniforms.detailMap.value = texture
          uniforms.detailReady.value = 1
          render()
        })
      uniforms.centre.value.set(view.lon * rad, view.lat * rad)
      render()
    },
    dispose() {
      disposed = true
      detail?.dispose()
      map.dispose()
      mesh.geometry.dispose()
      material.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
type Props = {
  tap: (x: number, y: number) => void
  size: Size
  view: View
  move: (v: View) => void
  zoom: (factor: number) => void
}
export function Globe({ size, view, move, zoom, tap }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const display = useRef<ReturnType<typeof globe> | null>(null)
  const start = useRef<{ x: number; y: number } | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>()).current
  useLayoutEffect(() => {
    const g = globe(canvas.current!)
    display.current = g
    return () => g.dispose()
  }, [])
  useLayoutEffect(() => display.current?.draw(view, size), [view, size])
  const distance = () => {
    const [a, b] = [...pointers.values()]
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }
  return (
    <canvas
      aria-label="Interactive Earth"
      ref={canvas}
      onWheel={(e) => zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.002))}
      onPointerDown={(e) => {
        start.current = pointers.size ? null : { x: e.clientX, y: e.clientY }
        e.currentTarget.setPointerCapture(e.pointerId)
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      }}
      onPointerUp={(e) => {
        if (!start.current || Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 6)
          return
        const rect = e.currentTarget.getBoundingClientRect()
        tap(e.clientX - rect.left, e.clientY - rect.top)
        start.current = null
      }}
      onLostPointerCapture={(e) => pointers.delete(e.pointerId)}
      onPointerMove={(e) => {
        const previous = pointers.get(e.pointerId)
        if (!previous) return
        if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 6)
          start.current = null
        const d = distance()
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (d) {
          zoom(Math.max(1, distance()) / d)
          return
        }
        const delta = 1 / (radius(size, view.zoom) * rad)
        move({
          ...view,
          lon: view.lon - (e.clientX - previous.x) * delta,
          lat: Math.max(-85, Math.min(85, view.lat + (e.clientY - previous.y) * delta)),
        })
      }}
    />
  )
}
