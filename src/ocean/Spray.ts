import * as T from 'three'
import { sectionGLSL, waveInputs } from './shaders'
// Reuse the displacement program so airborne foam starts at the moving lip.
export function makeSpray(uniforms: Record<string, T.IUniform>) {
  const g = new T.BufferGeometry(),
    pos = []
  for (let i = 0; i < 36000; i++) pos.push(Math.random(), Math.random(), Math.random())
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  const shader =
    waveInputs +
    `
 uniform float pixels,wind,quality,session;
 varying float alpha;
 varying vec2 cloud;
 // Move each particle to a new spot every time it is thrown.
 vec3 reroll(float n){return fract(position+n*vec3(.7548777,.5698403,.4385)+session*vec3(.37,.71,.13));}
 float swell(float t){
   float i=floor(t),f=fract(t);
   vec2 v=fract(sin((vec2(i,i+1.)+floor(session*97.))*127.1)*43758.547);
   return mix(v.x,v.y,f*f*(3.-2.*f));
 }
 void main(){
 cloud=vec2(0.);
 float life,x;
 vec3 seed3=position;
 // Sample relative to the distance traveled by the breaking point in
 // one fall. Keep the particle sources on the moving sheet at every size.
 float span=peel*sqrt(1.6*height/9.81);
 float born=age;
 float seconds=0.;
 float scatter=fract(position.y*547.28);
 if(height>6.){
   // Sample the crest at emission time. Airborne water keeps its launch
   // position while the breaking point travels away along the wave.
   float duration=sqrt(height/9.81)*mix(.64,1.29,scatter);
   if(position.z>=.24 && position.z<.49)duration*=.37;
   life=fract(position.y+time/duration);
   seed3=reroll(floor(position.y+time/duration));
   seconds=life*duration;
   born-=seconds;
   float band=position.z<.24 ? mix(-1.48,.58,seed3.x) :
     position.z<.49 ? mix(-.6,1.05,seed3.x) :
     position.z<.66 ? mix(.11,1.19,seed3.x) :
     position.z<.83 ? mix(.37,1.24,seed3.x) : mix(.7,3.1,seed3.x);
   x=wavePocket(born)-hand*band*span;
 }else{
   float duration=sqrt(height/9.81)*mix(.5,1.34,scatter);
   if(position.z<.36)duration*=.57;
   life=fract(position.y+time/duration);
   seed3=reroll(floor(position.y+time/duration));
   seconds=duration*life;
   born-=seconds;
   float band=position.z<.36 ? mix(.12,.95,seed3.x) :
     position.z<.64 ? mix(-.72,1.,seed3.x) : mix(.63,2.,seed3.x);
   x=wavePocket(born)
      -hand*(band-.68)*max(5.6,span*breakShape.x);
 }
 float t=born+offset*spacing/speed;
 ${sectionGLSL}
 // Gusts and heavier sections make some parts of the wave throw more.
 float gust=.72+.56*swell(born*.83+x*.045);
 float noise=fract(sin(seed3.x*872.)*968.);
 float q=fract(seed3.y*235.);
 float drop=fract(seed3.z*376.);
 float y,z,radius;
 alpha=1.-smoothstep(.25,1.,life);
 if(height>6.){
   float f=fract(seed3.x*497.134);
   float pulse=gust*(.84+.14*sin(x*.63-born*3.2)+.09*cos(x*1.84+born*2.3));
   float jets=.65+.35*sin(x*.93+born*2.2)*cos(x*.32-born*3.);
   float sprayScale=height*.081;
   float loft=4.*life*(1.-life);
   float billow=smoothstep(.50,.62,drop);
   cloud=vec2(f,.59+.22*noise);
   if(position.z<.24){
     // Backlit veil of spindrift peeling away from the top of the wall.
     y=h*(.80+.17*roll)+height*(loft*(.045+.22*q*q)*pulse*jets-.08*life*life);
     z=crest+width*(mix(-.07,-.77+1.13*roll,smoothstep(.17,.62,roll))
       -life*(.04+.38*q+.064*wind)+.09*(f-.5));
     x+=height*life*(f-.5)*.48;
     radius=sprayScale*(.012+billow*(1.32+life*2.6));
     alpha=zone*smoothstep(-1.3,-.4,plunge)*(1.-smoothstep(.3,.87,plunge))
         *mix(.72,.21,billow)*pulse;
   }else if(position.z<.49){
     // The falling fringe inherits both components of the lip velocity.
     float vy=(.26-2.22*flight)*h/fallTime;
     y=h*(.785-fall+.07*(q-.42))+(vy+noise*2.)*seconds-4.905*seconds*seconds;
     z=crest+width*(-.21+1.05*roll+.045*(f-.35)+seconds/fallTime*(.72+.39*noise));
     x+=height*.14*(q-.5)*life;
     radius=sprayScale*(.018+billow*(.48+life*1.2));
     alpha=zone*smoothstep(-.04,.29,plunge)*(1.-smoothstep(.72,.95,plunge))
        *mix(.86,.11,billow)*pulse;
   }else if(position.z<.66){
     // Fragments torn off the high shoulder stream over the lip. The
     // leading fingers land before the solid mass strikes the trough.
     float pour=smoothstep(.38,.93,plunge);
     x+=hand*width*life*(.21+.6*noise);
     z=crest+width*(mix(.02,.49,roll)+.16*(f-.42)+life*(.1+.63*q));
     y=h*(.86-.23*pour)+width*(loft*(.04+.19*q)*jets-.74*life*life);
     radius=sprayScale*(.025+billow*(1.11+1.53*life));
     alpha=zone*smoothstep(.28,.72,plunge)*(1.-smoothstep(.94,1.29,plunge))*
         mix(.92,.27,billow)*pulse;
     cloud.y+=.25*jets;
   }else if(position.z>.83){
     // Mist tumbling over the whole broken wall, from the crest to the
     // rolling front. It hides the solid edge of the sheet underneath.
     float reachOut=mix(-.42,front+.3,seed3.y)+life*.24;
     float bore=(reachOut-front)/.48;
     y=h*.8*exp(-1.55*reachOut*reachOut)+width*foamHeight*exp(-bore*bore);
     float puff=.35+.65*noise;
     y+=width*(.012+.075*loft*puff*gust-.03*life);
     z=crest+width*(reachOut+.05*(q-.5));
     x+=width*.07*(f-.5)*life;
     // Before it lands, the same mist streams down the outside of the lip.
     float curtain=1.-smoothstep(.8,1.06,plunge);
     y=mix(y,h*mix(.93,.785-fall,min(1.,seed3.y+.3*life)),curtain);
     z=mix(z,crest+width*(-.21+1.05*roll+.05+.06*q),curtain);
     radius=sprayScale*(.03+billow*(.95+1.5*noise+.9*life));
     alpha=zone*smoothstep(.3,.62,plunge)*(1.-smoothstep(2.6,3.6,plunge))*mix(.8,.5,billow);
     cloud.y+=.3*(noise-.35)+.2*loft;
   }else{
     // Impact fans upward, forward and along the shoulder. Lower, wider
     // boils continue outrunning the collapsing curtain on the flats.
     float blast=1.-smoothstep(.97,1.66,plunge);
     float outflow=mix(.85,1.36,q);
     float sideways=hand*(q-.31)*width*(.24+.94*life)*blast;
     float lift=(.18+.59*blast)*pulse*(.53+.62*jets);
     x+=sideways+width*(f-.5)*.23;
     y=width*(.08+foamHeight*.71+loft*lift*noise+.14*(f-.36)-.11*life);
     z=crest+width*(front+.55*(f-.41)+life*(outflow-.27));
     radius=sprayScale*(.029+billow*(1.72+life*2.13));
     alpha=zone*smoothstep(.82,.99,plunge)*(1.-smoothstep(2.,2.9,plunge))
         *mix(.93,.53,billow);
     cloud.y+=.34*loft*noise-.25*(1.-jets);
   }
   z+=speed*seconds;
   alpha*=smoothstep(0.,.09,life)*(1.-smoothstep(.46,1.,life));
   radius*=mix(1.42,1.,smoothstep(0.,2.,quality));
 }else{
   float jet=fract(seed3.y*93.9);
   float fog=smoothstep(.58,.68,drop);
   float arc=4.*life*(1.-life);
   float fan=gust*(.67+.33*sin(2.37*x+4.1*born));
   float energy=.35+.65*hollow+breakShape.z;
   cloud=vec2(q,.68+.32*noise);
   if(position.z<.36){
     // Split off the lip with its downward velocity, then fall freely.
     float v=clamp((plunge-.05)/.86,0.,1.);
     float vy=-6.35*roll*v*(1.-v)*h/max(5.6/peel,fallTime*breakShape.x);
     y=h*(.785-fall+.05*(q-.3))+(vy+jet)*seconds-4.905*seconds*seconds;
     z=crest+width*(-.21+1.05*roll+reach+.065*(jet-.5)+life*(.03+.12*scatter));
     radius=height*(.005+noise*.009+fog*(.046+.094*life));
     alpha=zone*smoothstep(.28,.75,roll)*(1.-smoothstep(.76,.98,plunge))*mix(.89,.21,fog);
   }else if(position.z<.64){
     // Wind draws the crown back, away from the advancing jet.
     y=h*(.8+.18*roll+.93*crown)+height*energy*(arc*(.035+.2*jet*jet)*fan-.085*life*life);
     z=crest+width*mix(.01,-.77+1.13*roll,smoothstep(.33,.88,roll))
         -life*(.3+q*1.7)*wind;
     radius=height*(.006+fog*(.11+.26*life));
     alpha=zone*smoothstep(-.39,.41,plunge)*(1.-smoothstep(.81,1.17,plunge))*mix(.5,.16,fog)*energy;
   }else{
     // A short pressure pulse at touchdown ejects mist through the tube.
     // On spilling waves a lower crest of foam rolls down the shoulder.
     float spit=hollow*fan*(1.-smoothstep(.98,1.48,plunge));
     float speedAlong=peel*life*(.22+.61*jet)*spit;
     x+=hand*(speedAlong+height*.23*(jet-.5));
     z=crest+width*(front+.28*(scatter-.45)+life*(.48*q-.18)-.18*spit*life);
     float spill=mix(.72,.07,smoothstep(.14,1.53,front+.58*life));
     y=width*(mix(spill,.02,hollow)+foamHeight*.68+arc*noise*(.12+.42*spit)+.094*(q-.23)-.12*life);
     z+=width*(1.-hollow)*.44*life;
     radius=height*(.008+fog*(.12+.32*life))*energy;
     alpha=zone*smoothstep(.75,.94,plunge)*(1.-smoothstep(1.29,2.14,plunge))*mix(.78,.36,fog);
   }
   z+=speed*seconds;
   alpha*=smoothstep(0.,.09,life)*(1.-smoothstep(.48,1.,life));
   radius*=mix(1.35,1.,smoothstep(0.,2.,quality));
 }
 vec4 clip=projectionMatrix*viewMatrix*vec4(x,y,z,1.);
 if(chase.y<2.) alpha*=smoothstep(1.7,3.4,clip.w);
 alpha*=height>6. ? smoothstep(1.9,6.5,clip.w) : smoothstep(.32,1.6,clip.w);
 gl_Position=clip;
 if(alpha<.002)gl_Position=vec4(2.,2.,2.,1.);
 gl_PointSize=clamp(radius*pixels/clip.w,1.,.145*pixels);
 }`
  const m = new T.ShaderMaterial({
    uniforms: { ...uniforms, offset: { value: 0 } },
    vertexShader: shader,
    fragmentShader: `
 uniform sampler2D detail;
 uniform vec3 ambient;
 varying float alpha;
 varying vec2 cloud;
 void main(){
 vec2 uv=gl_PointCoord;
 float f=texture2D(detail,uv*.37).b*.58+texture2D(detail,uv*.84).b*.42;
 float a=1.-smoothstep(.08,.52,length(gl_PointCoord-.5));
 if(cloud.y>0.){
   vec2 grain=texture2D(detail,uv*.42+cloud.x).ba;
   float density=grain.x*.56+grain.y*.23+f*.21;
   float rim=length((uv-.5)*vec2(1.28,1.))+1.06*(.44-density);
   a=1.-smoothstep(.06,.49,rim);
   vec3 tint=mix(vec3(.35,.49,.61),vec3(1.,1.,.99),clamp(cloud.y+1.34*(density-.46)-.43*uv.y,0.,1.));
   gl_FragColor=vec4(tint*ambient,a*alpha*smoothstep(.23,.66,density));
 }else gl_FragColor=vec4(vec3(.83+f*.31,.939+f*.14,.97+f*.096)*ambient,a*alpha*(.27+.82*f));
 }`,
    transparent: true,
    depthWrite: false,
  })
  const cloud = new T.Points(g, m)
  cloud.frustumCulled = false
  return cloud
}
