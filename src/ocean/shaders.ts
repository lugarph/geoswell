export const skyFn = `
uniform sampler2D sky;
uniform float sunsetBeach;
uniform float sunHeight,golden,night;
uniform vec3 ambient;
vec3 sunlight(){return normalize(mix(vec3(.7,sunHeight,-.54),vec3(.68,sunHeight*.82,-.72),sunsetBeach));}
// Roll bright light off gently so the sun and foam keep their color.
vec3 shoulder(vec3 c){
 float m=max(c.r,max(c.g,c.b));
 if(m<.82)return c;
 float k=.82+.18*(1.-exp((.82-m)/.18));
 return mix(c*k/m,vec3(k),.34*smoothstep(1.,2.2,m));
}
float warmth(){return golden;}
// The air glows gold toward the sun and stays blue on the far side.
vec3 haze(vec3 dir){
 if(night>.5)return textureLod(sky,vec2(atan(dir.z,dir.x)*.159155+.495,.05),4.).rgb;
 vec2 to=normalize(dir.xz+vec2(1e-5,0.)),sun=normalize(sunlight().xz);
 float toward=pow(.5+.5*dot(to,sun),6.);
 return mix(mix(vec3(.85,.945,1.),vec3(.80,.86,.94),warmth()),
            mix(vec3(.94,.965,.97),vec3(1.,.85,.68),warmth()),toward);
}
vec3 atmosphere(vec3 dir){
 float altitude=asin(clamp(dir.y,0.,1.));
 vec2 uv=vec2(atan(dir.z,dir.x)*.159155+.495,altitude*.63662);
 vec2 du=dFdx(uv),dv=dFdy(uv);
 du.x-=round(du.x);dv.x-=round(dv.x);
 vec3 s=textureGrad(sky,uv,du,dv).rgb;
 if(night>.5)return s;
 s=mix(s,vec3(.34,.73,.97),.35*(1.-smoothstep(.49,.9,s.r)));
 s=mix(haze(dir),s,smoothstep(-.03,.30,altitude));
 float sun=clamp(dot(dir,sunlight()),0.,1.);
 vec3 dusk=mix(vec3(1.,.83,.68),vec3(.40,.60,.86),smoothstep(.02,.42,altitude))*(s.g+.33)+vec3(.42,.21,.10)*pow(sun,16.);
 dusk=mix(haze(dir),dusk,smoothstep(0.,.15,altitude));
 // Warm low banks of cloud and soft glare as the lens turns into the light.
 s+=vec3(.06,.045,.024)*exp(-altitude*5.)*(.48+.52*sun);
 s+=vec3(.35,.28,.21)*pow(sun,14.);
 vec3 glow=vec3(1.,.93,.76)*1.3*smoothstep(.99962,.99988,sun)+vec3(1.,.82,.55)*(.42*pow(sun,900.)+.2*pow(sun,120.));
 return sunsetBeach*warmth()*vec3(1.,.78,.41)*smoothstep(.99973,.99993,sun)+mix(s,dusk,smoothstep(.1,.9,warmth()))+glow;
}
`
// Small waves around the surfer: slope in xy, height in z, foam in w.
const patchGLSL = `
uniform sampler2D ripples;
uniform vec4 stirBox;
vec4 stirred(vec3 p,float level){
 vec2 q=(p.xz-stirBox.xy)/stirBox.z;
 vec2 rim=min(q,1.-q);
 float inside=stirBox.w*smoothstep(.02,.14,min(rim.x,rim.y));
 // Only the sheet of water the surfer is on, not the lip above it.
 inside*=1.-smoothstep(1.1,2.1,abs(p.y-level)/max(1.,.27*height));
 if(inside<=0.)return vec4(0.);
 vec4 s=texture2D(ripples,q+.5/128.);
 return vec4((s.xy-.50196)*2.4,(s.z-.50196)*.9,s.w)*inside;
}
`
export const waveInputs = `
uniform vec4 breakShape;
uniform float closeoutDistance;
uniform vec2 chase;
uniform float hand,anchor,peak,shelf,insideLimit,closes,ease,beached,bank; uniform float age, speed, height, peel, drift, chop, power, seed, spacing, offset, time;
float wavePocket(float t){
 float closing=closeoutDistance*smoothstep(-4.3,-.55,t-closes/speed);
 return anchor+peak+hand*(peel*(t+6.)+closing)+(closeoutDistance>0. ? .55 : 1.2)*sin(t+seed);
}
attribute vec2 rest;
attribute float mist,arc;attribute vec4 profileSlope;
varying vec3 pos;varying vec2 slope;
varying vec4 info;
varying vec3 local;
varying float lipEdge;
`
export const sectionGLSL = `
 float center=t*speed;
 float crest=center+drift*x+.38*sin(x*.118+t*.47);
 float pocket=wavePocket(t);
 float trail=hand*(pocket-x);
 float zone=(1.-smoothstep(70.,155.,abs(x-bank)))*smoothstep(shelf-36.,shelf,center)*(1.-smoothstep(insideLimit+.3*ease,insideLimit+.3*ease+32.,center));
 float big=smoothstep(6.,8.,height);
 // Mirror Ocean.section: the pitch travels across the standing wall,
 // then the impact propagates shoreward as a separate rolling front.
 float fallTime=sqrt(1.6*height/9.81);
 float phase=height>6. ? trail/(peel*fallTime) : 0.;
 float advance=(.65-.12*smoothstep(17.,24.,height))*smoothstep(.18,2.42-.43*smoothstep(.13,.2,power),t/fallTime);
 float release=phase+advance*(1.-.5*smoothstep(0.,.58,phase));
 if(height<=6.) release=.68+trail/max(5.6,peel*fallTime*breakShape.x)
    +breakShape.w*(sin(x*.31+seed)+.4*sin(x*.71-t*.44));
 float plunge=release+big*smoothstep(.18,.83,release)*(.046*sin(x*.39-t*1.24)+.021*cos(x*.92+t*1.9));
 if(closeoutDistance>0.){
   float since=t-closes/speed;
   plunge+=.98*smoothstep(-3.35,-.85,since)*(1.-smoothstep(1.5,4.,since))*smoothstep(.08,.49,release);
 }
 if(beached>.5 && ease>0.) plunge=mix(plunge,max(plunge,1.32),smoothstep(insideLimit,insideLimit+11.,center));
 // Extend the opening to the trailing lens, behind the board only.
 // The board, the exit and all other camera views retain the true profile.
 float behind=hand*(chase.x-x);
 if(chase.y<2. && offset==0. && behind>0.){
   float room=smoothstep(0.,.72,behind)*(1.-smoothstep(4.5,8.,behind));
   plunge=mix(plunge,min(plunge,chase.y+.064*behind*smoothstep(.03,.45,chase.y)),room);
 }
 float broken=(height>6. ? smoothstep(.8,1.46,plunge) : smoothstep(.99,1.91,plunge))*zone;
 float pitch=(.76+power*.47)*smoothstep(-.24,.93,phase);
 float baseRoll=smoothstep(-8.,-1.,trail)*power;
 float wall=mix(baseRoll,pitch,smoothstep(0.,.7,phase));
 float collapse=height>6. ? smoothstep(.97,1.43,plunge) : smoothstep(1.,1.64,plunge);
 float hollow=smoothstep(.48,.94,power);
 float curl=zone*(height>6. ? mix(wall,.89,smoothstep(.66,.94,plunge))*(1.-collapse) : power*smoothstep(closeoutDistance>0. ? -.17 : -.51,.41,plunge)*(1.-collapse));
 float flight=clamp(plunge,0.,1.);
 float roll=height>6. ? zone*(1.-collapse)*clamp(.2+(.88+power*.64)*plunge,0.,.99) : curl+(1.-curl)*hollow*smoothstep(0.,.59,plunge)*(1.-collapse)*zone*.42;
 float fall=flight*(1.11*flight-.26)*(1.-collapse)*zone;
 float front=.61+.83*clamp(plunge-.84,0.,1.8);
 float foamHeight=zone*smoothstep(.82,1.13,plunge)*(.39-.23*smoothstep(1.35,3.,plunge));
 float reach=0.,crown=0.;
 if(height<=6.){
   fall=roll*.91*smoothstep(.05,.91,flight);
   reach=breakShape.y*roll;
   crown=breakShape.z*roll;
   front=.08+(.68+breakShape.y)*hollow+.76*clamp(plunge-.95,0.,2.);
   foamHeight=zone*smoothstep(.92,1.28,plunge)*(.105+.156*hollow+breakShape.z*.54)*(1.-.67*smoothstep(1.42,3.4,plunge));
 }
 float along=x/(1.+3.*big);
 float scale=height*(.92+.29*big+.055*sin(along*.31+seed)+.03*sin(along*.71-t))*(.46+.54*zone)*(1.-(ease>0. ? .4*smoothstep(insideLimit-ease,insideLimit,center) : 0.))*(1.-smoothstep(insideLimit+.3*ease,insideLimit+.3*ease+42.,center));
 float h=scale*(1.-.7*broken);
 float width=scale;
`
export const vertex =
  waveInputs +
  patchGLSL +
  `
#include <shadowmap_pars_vertex>
uniform float coastType,focus;uniform vec3 board;
void main(){
 // Sheets are flat where they meet, so each can slide along the coast.
 float x=position.x+(offset==0. ? focus : bank);
 float t=age+offset*spacing/speed;
 ${sectionGLSL}
 float fold=mix(roll,curl,smoothstep(-.11,.2,rest.x));
 vec2 section=mix(rest,position.zy,fold);
 section.x+=reach*mist;
 vec2 p=section*vec2(width,h);
 float back=crown*(1.-smoothstep(-.42,-.22,rest.x))*smoothstep(-1.32,-.74,rest.x);
 p.y+=((.48*roll-fall)*mist+back)*h;
 float dx=(section.x-front)/.48;
 float bore=smoothstep(.12,.56,rest.x)*exp(-dx*dx)*foamHeight;
 p.y+=bore*width;
 float extent=spacing*.5;
 // Keep the mesh spread over the shallow lagoon even after a wave dies.
 float breadth=coastType>.5 ? max(.65,width) : width;
 if(width<breadth)p.x=rest.x*breadth;
 if(abs(rest.x)>6.)p.x=sign(rest.x)*mix(min(extent,breadth*6.),extent,abs(rest.x)-6.);
 p.x=clamp(p.x,-extent,extent);
 p.y*=1.-smoothstep(extent*.75,extent,abs(p.x));
 // Each adjacent sheet ends on the same undisturbed seam.
 float seam=smoothstep(extent*.74,extent,abs(p.x));
 float z=mix(crest,center+drift*x,seam)+p.x;
 if(abs(rest.x)>6.99){
 if(coastType>.5)z=age*speed+(offset+.5*sign(rest.x))*spacing+drift*x;
 else z+=sign(rest.x)*.034;
 if((offset==12. && rest.x>0.) || (offset==-24. && rest.x<0.)) z+=sign(rest.x)*2850.;
 }
 float wave=(1.-seam)*(.043*sin(x*.72+z*.62-time*1.36)+.024*sin(z*1.53-x*.51-time*2.1)+.013*sin(x*2.42+z*1.83+time*2.73))*chop;
 float froth=(1.-seam)*broken*(1.-smoothstep(1.,6.,abs(p.x-1.)));
 // A traveling blanket of entrained air follows the plunging front.
 float churn=sin(.76*x+time*2.5)+.57*cos(x*1.8+rest.x*8.-time*3.3);
 float wash=big*zone*smoothstep(.79,1.,plunge+.038*churn)*
   smoothstep(-1.33,-.28,rest.x)*(1.-smoothstep(front+.19,front+.62,section.x+.08*churn));
 // Shallow fingers run ahead of the dense bore. Break them up along
 // the crest and let them stream down the slope between the bigger boils.
 float tongue=sin(1.22*x+.63*time+section.x*5.)+.65*sin(x*2.3+time*2.6-section.x*9.);
 float runout=.53+.38*smoothstep(.63,.92,plunge)+.1*tongue;
 float fringe=big*zone*smoothstep(.64,.86,plunge+.05*tongue)*
   smoothstep(.11,.46,rest.x)*(1.-smoothstep(runout-.12,runout+.11,section.x));
 if(height<=6.){
   // The white edge on a spilling breaker moves down the uncurled face.
   // A pitching reef stays clear until the jet actually meets the trough.
   float pour=clamp(plunge+.06*churn,0.,1.);
   float run=.04+pour*pour*.86+max(0.,plunge-1.)*.64;
   float spillFront=(1.-hollow)*smoothstep(.11,.56,plunge)*
     (1.-smoothstep(run-.19,run+.08,section.x+.064*churn));
   float impact=smoothstep(.78,1.09,plunge+.035*churn)*
     (1.-smoothstep(front+.08,front+.58,section.x+.073*churn));
   wash=zone*max(spillFront,impact)*smoothstep(-.97,-.13,rest.x);
   froth=0.;
 }
 froth=max(froth,max(wash,fringe*.65))*(1.-seam);
 float edge=mist*smoothstep(.21,.77,fold)*(1.-seam);
 // Aerated crest spilling down the collapsing shoulder on big-wave sets.
 float spill=big*smoothstep(.74-.67*broken,.88-.43*broken,p.y/max(.1,h))*smoothstep(-.17,.44,plunge)*zone;
 edge+=spill*(1.-seam);
 if(height<=6.){
   float feather=smoothstep(.04,.59,plunge)*(1.-smoothstep(.91,1.42,plunge));
   edge=zone*(1.-seam)*feather*(mist*(.78+.2*churn)+
      .56*smoothstep(.72,.91,p.y/max(.1,h))*smoothstep(-1.2,-.52,rest.x));
 }
 edge=max(edge,big*zone*smoothstep(.06,.62,plunge)*smoothstep(.24,.86,mist+.09*churn));
 // Coarse rolling boils under a finer, wind-torn crest.
 float boil=sin(x*.7+time*2.6+section.x*13.)*cos(section.x*27.-time*4.5+x*.46)
            +.43*sin(x*2.4+section.x*58.+time*5.7);
 // Rounded heaps with narrow creases roll down the broken wall.
 float fallen=section.x*15.-time*2.6;
 vec2 lump=vec2(sin(x*.93+.9*sin(fallen*.41)+time*.33)*cos(fallen*.62+.7*sin(x*.57)),
                sin(x*2.03-time*.81+fallen*.31)*cos(fallen*1.43-x*.37));
 lump*=lump;
 float heaped=big*max(wash,.45*edge)*(1.3*lump.x+.7*lump.y-.45);
 p.y+=width*.034*heaped;
 z+=width*.03*heaped;
 p.y+=width*(bore*.17*boil+big*.016*edge*churn+.011*fringe*boil);
 z+=width*big*(.021*edge*boil+.018*wash*churn);
 float turbulence=sin(x*5.+time*3.+rest.x*9.)*.08+sin(x*14.7+time*4.+rest.x*19.)*.04+sin(x*31.-time*5.)*.024;
 // The falling sheet thins to a ragged, wind-torn edge.
 lipEdge=(1.-smoothstep(0.,.092,abs(rest.x+.21)))*smoothstep(.55,.91,fold);
 if(height<=6.)turbulence*=.36+.21*hollow;
 p.y+=froth*.12+(froth*1.5+edge*.68)*turbulence;
 p.y-=lipEdge*(.043+.035*sin(x*14.+time*5.));
 if(height<=6.){
   // Fingers of water tear off the free edge, leaving the smooth roof intact.
   float tendrils=mist*mist*roll;
   p.y+=h*(.029*tendrils*sin(6.1*x+3.4*time)+.012*wash*boil);
   z+=width*(.018*tendrils*churn+.014*wash*boil);
 }

 z+=edge*turbulence*.57;
 if(coastType>.5){
   float activeWave=smoothstep(.1,1.,h)*(1.-.87*smoothstep(160.,310.,abs(x-bank)));
   p.y*=activeWave;
   wave*=activeWave;
 }
 pos=vec3(x,p.y+wave,z);
 if(offset==0.)pos.y+=stirred(pos,board.y).z;
 slope=mix(profileSlope.zw,profileSlope.xy,fold);
 local=vec3(x,mix(z,arc*width+crest,(1.-seam)*fold),p.y);
 info=vec4(fold*(1.-seam),edge,froth,p.y/max(h,.1));
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
   vDirectionalShadowCoord[0]=directionalShadowMatrix[0]*vec4(pos,1.);
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}
`
export const fragment =
  skyFn +
  `
#include <common>
#include <shadowmap_pars_fragment>
uniform bool receiveShadow;
#include <shadowmask_pars_fragment>
uniform sampler2D detail,coastline,field;
uniform float bank;
uniform sampler2D reflection;
uniform mat4 reflectedView;
uniform float reflectedLevel;

uniform vec3 oceanDeep,oceanShoal,oceanLip,optics;
uniform float coastType;
uniform float height,time,age,speed,chop,quality,beach;uniform vec3 board;
uniform vec2 course,hull;
uniform vec4 track[10];
` +
  patchGLSL +
  `
uniform float impactAge,resurface;
varying float lipEdge;
varying vec3 pos,local;varying vec2 slope;
varying vec4 info;

// Refract the view into a gently shelving sand bottom. The rocks stay fixed
// in world space while surface normals and sunlight displace their image.
vec3 westBeach(vec3 V,vec3 n,float shore,float crest,float dist){
  vec3 ray=refract(-V,n,.751);
  float channel=sin(pos.x*.064+pos.z*.028)*3.5+sin(pos.x*.012-pos.z*.061)*5.2;
  float bank=smoothstep(-77.,13.,pos.z+channel*1.25);
  float depth=mix(18.,3.35,bank)*smoothstep(0.,100.,shore)+.37;
  vec2 floorPos=pos.xz+ray.xz*(depth+max(0.,pos.y))/max(.62,-ray.y);
  vec3 grain=texture2D(detail,floorPos*.014).rgb;
  float reef=texture2D(detail,floorPos*.004+grain.rg*.022).b;
  float ledge=smoothstep(.53,.65,reef+.13*(grain.b-.5)+.09*sin(floorPos.x*.12+floorPos.y*.09));
  vec4 rock=texture2D(detail,floorPos*.046+(grain.rg-.5)*.026);
  float stones=smoothstep(.37,.56,rock.b+.26*(grain.b-.5))*ledge;
  float path=max(.1,depth+pos.y*.72-stones*min(1.4,depth*.47))/max(.58,-ray.y);
  float ripples=sin(12.*floorPos.y+1.6*floorPos.x+grain.b*10.+sin(floorPos.x*1.12)*2.);
  vec3 bottom=vec3(.97,.985,.91)*(.96+.08*grain.b+.032*ripples*(1.-smoothstep(22.,66.,dist)));
  vec3 granite=mix(vec3(.045,.13,.16),vec3(.38,.49,.43),clamp(.54+rock.r-rock.g,0.,1.));
  bottom=mix(bottom,granite,stones*.95);
  // Two moving light patterns on the seabed, attenuated by depth.
  float net=texture2D(detail,floorPos*.085+time*vec2(.014,.009)+.031*grain.rg).a;
  float glints=texture2D(detail,floorPos.yx*.093-time*.012).a;
  bottom+=vec3(.38,.48,.4)*smoothstep(.58,.85,.53*net+.47*glints)*(1.-smoothstep(3.,9.,path));
  vec3 through=exp(-path*vec3(.64,.099,.068));
  vec3 lagoon=mix(vec3(.008,.15,.405),vec3(.008,.57,.74),bank);
  vec3 sea=bottom*through+lagoon*(1.-through);
  sea=mix(sea,vec3(.008,.5,.66),info.x*.60);
  sea=mix(sea,vec3(.24,.98,.97),crest*.80);
  return sea;
}
// Round heaps divided by narrow creases, at three sizes.
float solid(vec3 p){
 vec3 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 vec4 n=i.x+i.y*57.+i.z*113.+vec4(0.,57.,113.,170.);
 vec4 l=fract(sin(mod(n,6283.)*1.137)*43758.547),r=fract(sin(mod(n+1.,6283.)*1.137)*43758.547);
 vec4 m=mix(l,r,f.x);
 vec2 k=mix(m.xz,m.yw,f.y);
 return mix(k.x,k.y,f.z);
}
float heaps(vec3 p,float far){
 // Turn each size so the lattice behind the noise never lines up.
 const mat3 turn=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6);
 float h=.4*abs(2.*solid(p*.47)-1.);
 p=turn*p;h+=.32*abs(2.*solid(p*1.13+7.)-1.);
 p=turn*p;h+=.25*mix(abs(2.*solid(p*2.6+3.)-1.),.45,far);
 p=turn*p;return h+.2*mix(abs(2.*solid(p*6.1)-1.),.45,min(1.,far*1.7));
}
void main(){
 vec3 V=cameraPosition-pos;
 float dist=length(V);
 V/=dist;
 vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
 vec2 sn=normalize(vec2(-slope.x+.00001,slope.y));
 if(dot(n.yz,sn)<0.)sn=-sn;
 float wall=smoothstep(.48,.96,info.x)*(1.-smoothstep(.09,.61,info.y));
 n.yz=mix(n.yz,sn*length(n.yz),.95*wall);
 n.x*=1.-.64*wall;
 float level=n.y;
 // Advect detail up the wall, then stretch it into streams over the lip.
 float face=info.x*smoothstep(.02,.43,info.w);
 vec2 uv=vec2(pos.x,local.y);
 uv.y-=face*.21*sin(time*.85+pos.x*.4);
 uv+=vec2(sin(uv.y*.84+time*.17),sin(uv.x*.72-time*.36))*.12;
 vec2 flow=vec2(.17,-.32)*time;
 vec4 a=texture2D(detail,(uv+flow)*.058);
 vec4 b=texture2D(detail,(uv.yx-flow*.44)*vec2(.145,.103)+.012*a.rg);
 vec4 c=texture2D(detail,uv*.333+time*.038+b.rg*.014);
 vec2 perturb=(a.rg-.5)*.31+(b.gr-.5)*.20+(c.rg-.5)*.108;
 if(quality>0.)perturb+=(texture2D(detail,uv*1.12+flow*.13).rg-.5)*.067;
 vec2 threads=texture2D(detail,vec2(pos.x*.61,uv.y*.095-time*.073)+.025*a.rg).rg-.5;
 perturb+=threads*.27*face;
 n=normalize(n+vec3(perturb.x,perturb.y*abs(n.z),perturb.y)*clamp(chop,.6,1.6));
 vec4 stir=stirred(pos,board.y);
 n=normalize(n-vec3(stir.x,0.,stir.y)*.85);
 float facing=clamp(dot(n,V),0.,1.);
 vec3 r=reflect(-V,n);
 float fresnel=.042+.91*pow(1.-facing,4.1);
 vec3 sun=sunlight();
 float spec=clamp(dot(r,sun),0.,1.);
 vec3 refl=quality>.5||night>.5?atmosphere(vec3(r.x,abs(r.y),r.z)):mix(vec3(.74,.88,.95),vec3(.2,.48,.67),abs(r.y));
 refl*=mix(vec3(.15,.34,.45),vec3(.93,1.,1.),smoothstep(-.43,.25,r.y));
 vec2 reefUV=(pos.xz+refract(-V,n,.751).xz*4.)*.006;
 float reef=texture2D(detail,reefUV).b*.63+texture2D(detail,reefUV*3.82).b*.37;
 float shelf=-32.+.08*pos.x+12.*sin(pos.x*.026);
 float channel=exp(-.0012*pow(abs(pos.x+76.),2.));
 float depth=1.2+6.7*(1.-smoothstep(shelf-52.,shelf+66.,pos.z))+2.8*channel+2.6*(.5-reef);
 float sand=4.7-3.*smoothstep(-22.,166.,pos.z)+.46*sin(pos.x*.042+pos.z*.09)+.45*(.5-reef);
 depth=mix(depth,sand,beach);
 float shallow=1.-smoothstep(1.,8.,depth);
 float crest=smoothstep(-.02,.92,info.w)*mix(.49,1.,smoothstep(.2,.83,info.x));
 // Only a thin, upright crest lets light through. Flat water on top is deep.
 crest*=1.-.62*smoothstep(.55,.94,level)*(1.-info.y);
 float light=clamp(dot(n,sun)*.35+.62,0.,1.);
 if(coastType>.5)crest*=1.-.88*smoothstep(148.,276.,abs(pos.x-bank));
 float shore=128.;
 if(coastType>.5)shore=128.-255.*texture2D(coastline,(pos.xz+1601.)/3200.).r;
 vec3 sea;
 if(coastType>2.5){
   // Reef flats and sand bars stay fixed to the mapped shore. The pass at
   // Tahiti cuts a channel through the seaward side of the reef.
   vec2 bed=pos.xz+refract(-V,n,.751).xz*max(1.,depth+pos.y);
   float ledge=texture2D(detail,bed*.0037).b;
   vec4 shelfDetail=texture2D(detail,bed*.024);
   float edge=bed.y+15.*sin(bed.x*.018)+38.*(ledge-.5);
   float bank=mix(1.-smoothstep(5.,130.,shore),smoothstep(-55.,75.,edge),optics.y);
   if(coastType>3.5){
      float pass=abs(bed.x-95.+.25*bed.y+24.*sin(.018*bed.y));
      bank=smoothstep(-5.,65.,edge)*smoothstep(28.,112.,pass+28.*(ledge-.5));
   }
   float lightSand=smoothstep(.3,.73,ledge*.6+reef*.4);
   float coral=smoothstep(.39,.68,shelfDetail.b*.45+reef*.55)*optics.y;
   float shoal=clamp(bank*(.83+.22*lightSand)+.24*shallow,0.,1.);
   sea=mix(oceanDeep,oceanShoal,shoal);
   float glint=texture2D(detail,bed*.063+time*.012+.024*shelfDetail.rg).a;
   sea+=vec3(.28,.23,.14)*smoothstep(.59,.85,glint)*bank*optics.x;
   sea*=1.-.62*coral*bank*optics.x;
   sea*=.9+.19*reef;
   sea=mix(sea,mix(oceanDeep,oceanLip,.49),info.x*.74);
   sea=mix(sea,oceanLip,crest*.94);
   fresnel*=1.-.42*optics.x*(1.-pow(1.-facing,4.));
 }else if(coastType>1.5){
   sea=westBeach(V,n,shore,crest,dist);
   fresnel*=.48+.52*smoothstep(.65,.99,1.-facing);
 }else{
   float bay=1.-smoothstep(8.,126.,shore);
   sea=mix(vec3(.026,.235,.39),vec3(.13,.72,.76),bay*.85+.12*reef);
   sea=mix(sea,vec3(.022,.52,.64),info.x*.47);
   sea=mix(sea,vec3(.14,.83,.85),crest*.85);
   sea*=.79+.4*reef;
 }
 float rocks=0.;
 if(coastType>.5 && coastType<2.5){
   vec2 tex=(pos.xz+vec2(512.5,200.5)+.4*(a.rg-.5))/vec2(1024.,512.);
   rocks=texture2D(field,tex).r;
   sea*=1.-rocks*.8;
 }
 // Shallow sunlit crests transmit green light. Below the lip the
 // longer optical path leaves a darker, blue-green pocket.
 // Seen from high above, the same wave is only a line on open water.
 float within=1.-smoothstep(60.+5.*height,130.+9.*height,dist);
 float folded=info.x*within;
 float underLip=within*smoothstep(.39,.95,info.x)*smoothstep(.08,.69,info.w)*(1.-smoothstep(.01,.61,n.y));
 float transmission=smoothstep(.21,.95,info.w+.11*(a.b-.5)+.15*threads.x);
 sea*=mix(vec3(1.),vec3(.48,.68,.79),folded*(1.-transmission*.77));
 sea*=1.-.38*underLip;
 sea+=vec3(.054,.155,.119)*transmission*(.62+threads.y)*face;
 sea*=.57+light*.52+(a.b+b.b-1.)*.19;
 sea*=1.-.49*folded*(1.-crest);float inside=within*smoothstep(.45,.98,info.x)*smoothstep(.04,.5,-n.y)*(1.-info.y);
 sea*=1.-inside*.55;
 // Project the reflected scene onto the local water plane. Fade it out
 // on steep faces where a flat mirror would paint objects up the barrel.
 if(quality>=2. && level>.42){
   vec4 clip=reflectedView*vec4(pos.x,reflectedLevel,pos.z,1.);
   vec2 projected=clip.xy/max(.01,clip.w)*.5+.5;
   // Water beside the board is smooth. Ripples break the image up farther out.
   float ruffle=smoothstep(.6,5.,length(pos.xz-board.xz));
   vec2 mirrorUV=projected+(perturb*.115+n.xz*.019)*mix(.3,1.,ruffle);
   vec2 margin=min(mirrorUV,1.-mirrorUV);
   vec4 reflected=texture2D(reflection,mirrorUV);
   float visibility=reflected.a*step(.01,clip.w)*smoothstep(.42,.88,level)*smoothstep(0.,.03,min(margin.x,margin.y));
   refl=mix(refl,pow(reflected.rgb,vec3(.4545)),visibility);
   fresnel=mix(fresnel,max(.32,fresnel),visibility);
 }
 float gloss=fresnel*(1.-.38*folded);
 // At night the mirrored sky is added last, over the dimmed water.
 vec3 color=mix(sea,refl*(1.-night),gloss);
 color+=vec3(.085,.16,.123)*pow(crest,3.)*(a.b+.32);
 color+=vec3(.11,.32,.31)*((b.b*.5+c.b*.5)-.5)*info.x;
 color+=vec3(1.,.94,.78)*(pow(spec,410.)*(1.65-1.55*info.x)+pow(spec,44.)*.086);
 color=mix(color,vec3(.42,.86,.81),info.y*.27);
 // Turbulent sheets, lacy spindrift and the collapsing pocket
 float turbulence=a.b*.5+b.b*.31+c.b*.19;
 float lace=a.a*.47+b.a*.35+c.a*.18;
 float streaks=texture2D(detail,vec2(local.x*.45,local.y*.085-time*.18)+a.rg*.022).a;
 float white=info.z*1.09+info.y*.54+smoothstep(.72,.97,info.w)*.31;
 white+=info.y*(.43*(turbulence-.42)+.31*(streaks-.41));
 float strands=smoothstep(.46,.81,streaks+.24*(a.b-.42))*smoothstep(.25,.91,info.w)*face;
 white+=strands*.24;
 // Deep scallops of blue shadow between illuminated foam ridges.
 float film=smoothstep(.7,.97,turbulence+.44*(lace-.4)+.092*info.x);
 float foam=smoothstep(.82,1.27,white+turbulence*.63+lace*.35+streaks*.20)+film*.57;
 if(coastType>.5){
   foam+=smoothstep(.25,.74,rocks)*smoothstep(.4,.67,lace*.62+turbulence*.48)*.92;
   float wash=shore+3.*sin(time*.94+pos.x*.08+pos.z*.05)+5.*(turbulence-.5);
   float fringe=1.-smoothstep(1.,10.,wash);
   if(coastType>2.5){
     float runup=shore+6.*sin(.031*pos.x)+12.*(turbulence-.5);
     float front=fract(runup*.049+time*.104+.46*reef);
     float breakers=(1.-smoothstep(.02,.44,front))*(1.-smoothstep(12.,68.,shore));
     foam+=optics.z*breakers*(.42+.89*lace)+.36*optics.z*fringe;
   }
   foam+=fringe*smoothstep(.28,.71,lace*.68+.5*turbulence)+.5*(1.-smoothstep(.4,2.,abs(wash)));
 }
 // Whitewater left between the rails, broken up by the surface flow.
 vec2 displacement=board.xz-pos.xz;
 float aft=dot(displacement,course);
 float lateral=abs(dot(displacement,vec2(course.y,-course.x)));
 float wakeWidth=.125+.165*max(aft,0.);
 float trail=smoothstep(.37,.95,aft)*(1.-smoothstep(1.1,4.6,aft))*(1.-smoothstep(.3,1.35,abs(pos.y-board.y)));
 foam+=trail*(1.-smoothstep(wakeWidth*.46,wakeWidth*1.3,lateral))*smoothstep(.35,.67,c.b*.51+lace*.56);
 // Water piles up along the rails and tears away past the widest point.
 if(dot(course,course)>.5){
   float along=aft/hull.x;
   float edge=length(vec2(along,lateral/.262))+.24*(c.b-.5)+.12*(lace-.5);
   float line=smoothstep(.8,.97,edge)*(1.-smoothstep(1.04,1.24+.42*smoothstep(-.4,.9,along),edge));
   float pile=line*(.4+.6*smoothstep(-.75,.35,along))*hull.y*(1.-smoothstep(.2,.6,abs(pos.y-board.y)));
   foam+=pile*(.42+.85*smoothstep(.36,.62,.6*c.b+.4*lace));
 }
 // Advect the tail path with the moving water. The foam stays on the
 // folded surface as the board turns away from its old line.
 if(height>6. && dot(course,course)>.5 && dot(displacement,displacement)<1024.){
   float streak=0.;
   for(int i=0;i<9;i++){
     vec4 origin=track[i];
     vec2 path=track[i+1].xz-origin.xz;
     float t=clamp(dot(pos.xz-origin.xz,path)/max(.001,dot(path,path)),0.,1.);
     vec4 p=mix(origin,track[i+1],t);
     float age=(float(i)+t)/9.;
     float width=(.2+age*.98)*(.88+.26*p.w);
     float d=length(pos.xz-p.xz)/width+.39*(lace-.5);
     float wash=(1.-smoothstep(.22,1.,age))*(1.-smoothstep(.32,1.,d));
     streak=max(streak,wash*min(1.,p.w)*(1.-smoothstep(3.,9.,abs(p.y-pos.y))));
   }
   foam+=streak*(.35+.63*smoothstep(.25,.7,c.b*.45+lace*.55));
 }
 if(resurface>-.35){
   float radius=length(displacement);
   float rough=radius+1.45*(turbulence-.5)+.82*(lace-.46)+.5*(c.b-.45);
   float rush=1.-smoothstep(.18,1.72+.48*resurface,rough);
   float ring=1.-smoothstep(.05,.43,abs(rough-.38-resurface*1.24));
   float apron=1.-smoothstep(.68,4.8,rough);
   foam+=clamp(.68*rush+.57*ring+.61*apron,0.,1.)*smoothstep(.34,.69,.55*lace+.66*turbulence);
 }
 if(impactAge>=0.) {
   float radius=.28+2.55*sqrt(impactAge);
   float ring=length(displacement*vec2(.94,1.08))+1.32*(turbulence-.5)+.58*(lace-.5);
   float spray=1.-smoothstep(.06,.44+impactAge*.4,abs(ring-radius));
   float froth=1.-smoothstep(.3*radius,radius,ring);
   foam+=min(1.,spray*.63+froth)*smoothstep(.25,.7,lace*.62+turbulence*.67)*(1.-smoothstep(.43,1.5,impactAge));
 }
 // Foam that the board and the body beat into the water, torn up as it fades.
 foam+=smoothstep(.16,.86,stir.w+.62*(lace-.42)+.34*(turbulence-.5))*(.55+.5*smoothstep(.1,.6,stir.w));
 vec3 bubbles=mix(vec3(.29,.51,.56),vec3(1.06,1.09,1.09),.34*light+.49*turbulence+.36*lace);
 float cap=0.;
 if(height>6.) {
   float plume=clamp(.91*info.y+info.z,0.,1.);
   vec2 churnUV=vec2(pos.x*.047, pos.y*.064+pos.z*.038+time*.19);
   float cloud=texture2D(detail,churnUV+.055*b.gr).b;
   // Project the churn on the falling curtain as well as the face.
   // Stretching the flat water UVs over it makes foam look stationary.
   vec2 pour=vec2(pos.x+.41*pos.z,pos.y+time*(3.+.18*height));
   vec4 flecks=texture2D(detail,pour*vec2(.19,.072)+.095*vec2(cloud,lace));
   float billow=cloud*.36+flecks.b*.26+flecks.a*.18+turbulence*.2;
   float ribbon=texture2D(detail,vec2(pos.x*.14,pos.y*.026+time*.32)+a.rg*.061).a;
   float aeration=billow*.72+ribbon*.28+.13*(flecks.a-.45);
   foam=max(foam,smoothstep(.21,.91,plume)*(.55+.49*smoothstep(.28,.62,billow)));
   vec3 whitecap=mix(vec3(.38,.52,.62),vec3(1.,1.,.99),smoothstep(.22,.82,aeration+.17*light));
   // Light the foam as tumbling heaps. Sample them in space, because flat
   // coordinates stretch into rock strata on a wall this tall.
   if(plume>.03){
     vec3 q=(pos-vec3(0.,0.,age*speed))*vec3(.92,1.,.8)*(18./(9.+.5*height));
     q.y+=time*(1.5+.07*height);
     q+=.7*sin(q.yzx*.37+time*vec3(.5,.7,.4));
     float far=smoothstep(30.,130.,dist);
     float heap=heaps(q,far);
     float lit=heaps(q+vec3(.24,.42,.3),far);
     float relief=clamp(.5+(heap-lit)*.95+(heap-.46)*.7+.5*(billow-.45),0.,1.);
     vec3 heaped=mix(vec3(.60,.71,.79),vec3(1.03,1.035,1.03),smoothstep(.1,1.,relief));
     whitecap=mix(whitecap,heaped,.74);
     cap=smoothstep(.2,.8,plume);
     foam=mix(foam,max(foam,.9+.2*heap),smoothstep(.3,.75,plume));
   }
   bubbles=mix(bubbles,whitecap,plume*.95);
 }else{
   // Water cascades vertically down the lip, then fans across the trough.
   vec2 stream=vec2(pos.x+.32*pos.z,pos.y-.57*pos.z+time*(1.3+.42*height));
   vec4 froth=texture2D(detail,stream*vec2(.34,.18)+.09*b.gr);
   float churn=.45*froth.b+.32*froth.a+.23*lace;
   float blanket=smoothstep(.2,.91,info.z+.52*info.y);
   vec3 whitecap=mix(vec3(.31,.48,.55),vec3(1.02,1.04,1.05),smoothstep(.19,.74,churn+.08*light));
   bubbles=mix(bubbles,whitecap,blanket*.86);
   foam*=1.-blanket*.46*(1.-smoothstep(.21,.48,churn));
 }
 bubbles*=1.-underLip*.115;
 color=mix(color,bubbles,clamp(foam,0.,1.));
 float caustic=pow(max(0.,dot(r,normalize(vec3(.83,.32,.3)))),150.);
 color+=vec3(.88,.96,.99)*caustic*.32*(1.-info.x);
 color*=1.-.41*exp(-2.9*dot((pos-board)*vec3(.72,1.,1.65),(pos-board)*vec3(.72,1.,1.65)));
 float shade=(1.-getShadowMask())*(1.-smoothstep(4.,10.,dist)*smoothstep(.16,.56,1.-n.y));
 color*=mix(vec3(1.),vec3(.61,.72,.8),shade);
 // Foam scatters light from the whole sky, so it takes less of the dusk tint.
 {
  // The low sun gilds what faces it. The rest is lit by the blue sky.
  float lit=smoothstep(-.1,.7,dot(normalize(mix(n,vec3(0.,1.,0.),.45*clamp(foam,0.,1.))),sun))*(1.-.75*shade);
  vec3 gilt=mix(vec3(1.02,.985,.93),vec3(1.07,.97,.86),clamp(foam,0.,1.));
  color*=mix(vec3(1.),mix(vec3(.80,.885,1.01),gilt,lit),(.35+.65*warmth())*(1.-.4*cap));
 }
  // Fine glints in the moving capillary ripples. Keep the horizon
 // continuous with the sky even where the far mesh ends.
 float sparkle=pow(clamp(dot(r,normalize(vec3(sun.x,.28,sun.z))),0.,1.),90.);
 color+=vec3(1.,.91,.79)*sparkle*(.08+.92*smoothstep(.59,.78,c.a))*(1.-info.x);
 if(night>.5){
  float open=1.-clamp(foam,0.,1.);
  vec3 soft=normalize(mix(n,vec3(0.,1.,0.),.8*clamp(foam,0.,1.)));
  color*=ambient*(.72+.62*smoothstep(-.1,.8,dot(soft,sun))*(1.-.6*shade));
  color+=refl*gloss*1.7*open;
  // Moonlight on the ripples, and the aurora showing through the thin lip.
  color+=vec3(.78,.90,1.)*(.95*pow(spec,320.)+.10*pow(spec,34.))*open;
  color+=vec3(.02,.17,.11)*(crest+.5*transmission*face)*open;
 }
 color=mix(color,haze(-V),1.-exp(-dist*.0019));
 color+=vec3(.028,.044,.052)*face*ambient;
 // Cut a clean, torn edge one pixel wide. A soft ramp shows up as a dot
 // pattern because coverage only has a few levels.
 float torn=.69-lipEdge*(1.+.58*(.5-c.b)+.56*(.5-streaks));
 float coverage=clamp(torn/max(fwidth(torn),.0001)+.5,0.,1.);
 if(coverage<.02)discard;
 gl_FragColor=vec4(shoulder(color),coverage);
}
`
