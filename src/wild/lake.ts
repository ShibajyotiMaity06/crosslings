import * as T from 'three'
import { clamp, smooth } from './land'

// A radial mesh gives a few centimetres per vertex at the shoreline, and
// reaches the far clip without a second water plane or a visible tile seam.
export function lakeMesh() {
  const vertices: number[] = [0, 0, 0],
    indices: number[] = []
  const rings = 107,
    sectors = 156
  for (let j = 0; j < rings; j++) {
    const q = j / (rings - 1)
    const radius = 0.082 + j * 0.025 + Math.expm1(q * 8.1)
    for (let i = 0; i < sectors; i++) {
      const a = (i * 2 * Math.PI) / sectors
      const k = j * sectors + i + 1,
        n = j * sectors + ((i + 1) % sectors) + 1
      vertices.push(radius * Math.cos(a), 0, radius * Math.sin(a))
      if (j) indices.push(k - sectors, n - sectors, k, n - sectors, n, k)
      else indices.push(0, n, k)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  return geometry
}

const waves = `
uniform float time,breeze,wetness,extent;
uniform vec4 wakes[8];
uniform sampler2D depthField,weatherMap;
float lakeDepth(vec2 at){
 return max(0.,20.-32.*texture2D(depthField,vec2(.5+at.x/extent,.5-at.y/extent)).r);
}
vec3 swell(vec2 p,vec2 axis,float k,float amp,float speed){
 float theta=k*dot(p,axis)-speed*time;
 float height=amp*sin(theta);
 vec2 gradient=k*amp*axis*cos(theta);
 return vec3(gradient,height);
}
vec4 motion(vec2 p,float dist,float depth){
 vec3 a=swell(p,vec2(.828,.561),1.42,.037,3.73);
 a+=swell(p,vec2(.525,-.851),2.13,.021,4.57);
 a+=swell(p,vec2(-.942,-.335),4.68,.012,6.78);
 a+=swell(p,vec2(.981,.194),8.13,.005,8.93);
 a*=(.63+.24*breeze+.42*wetness)*(.38+.62*smoothstep(.0,2.8,depth))*(1.-smoothstep(43.,233.,dist));
 float froth=0.;
 if(dist<18.){
  for(int i=0;i<8;i++){
   vec4 q=wakes[i];
   float age=time-q.z;
   if(age>2.45||q.w<.001)continue;
   vec2 diff=p-q.xy;
   float d=length(diff);
   float front=d-.172-age*(.73+q.w*.36);
   float angle=front*15.;
   float weight=exp(-front*front*22.)*q.w*(1.-smoothstep(.2,2.45,age));
   a.z+=sin(angle)*.019*weight;
   a.xy+=cos(angle)*.209*weight*(diff/max(.06,d));
   froth+=weight*(.34+.36*sin(angle))*(1.-smoothstep(.19,1.28,age));
  }
 }
 return vec4(a,froth);
}`
export const lakeVertex =
  waves +
  `
uniform mat4 proj;
varying vec4 uvw;
varying vec3 p,normalFoam;
void main(){
  p=position+vec3(cameraPosition.x,0.,cameraPosition.z);
  float radius=length(position.xz);
  vec4 wave=radius>234.?vec4(0.):motion(p.xz,radius,lakeDepth(p.xz));
  p.y=wave.z;
  normalFoam=vec3(wave.xy,wave.w);
  uvw=proj*vec4(p,1.);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
export const lakeFragment =
  waves +
  `
uniform sampler2D reflectMap,shore;
uniform float night;
uniform vec3 solar,mist,shallow,deepColor;
varying vec4 uvw;
varying vec3 p,normalFoam;
float rate(vec2 q){
 return fract(73.41*fract(dot(floor(q),vec2(.1984,.6251))));
}
vec2 rainRosettes(vec2 p){
 vec2 at=fract(p)-.5;
 float f=fract(time*2.6+rate(p));
 float d=length(at);
 float front=34.*(d-.41*f);
 float wave=sin(front)*exp(-front*front*.032)*(1.-f)*smoothstep(.03,.15,f);
 return at/max(.01,d)*wave;
}
void main(){
 vec3 v=normalize(cameraPosition-p);
 float dist=distance(cameraPosition,p);
 vec2 a=p.xz;
 float depth=lakeDepth(a);
 vec3 one=texture2D(weatherMap,a*.0061+time*vec2(.0011,.0019)).rgb-.5;
 vec3 two=texture2D(weatherMap,a*.019*vec2(.65,1.65)+time*vec2(-.0031,.0027)).rgb-.5;
 vec3 detail=texture2D(weatherMap,a*.071+one.rg*.031-time*.0094).rgb-.5;
 vec2 waves=(one.rg*.17+two.gb*.24)*mix(1.,.54,smoothstep(20.,280.,dist));
 waves+=normalFoam.xy+detail.gb*.17*(1.-smoothstep(7.,41.,dist));
 if(wetness>.1&&dist<32.){
    vec2 rain=rainRosettes(a*2.2)+rainRosettes(a*2.5+11.7);
    waves+=rain*.181*wetness*(1.-smoothstep(12.,32.,dist));
 }
 vec3 n=normalize(vec3(-waves.x,1.,-waves.y));
 float nv=clamp(dot(v,n),0.,1.);
 float fres=.032+.78*pow(1.-nv,4.7);
 vec2 base=uvw.xy/uvw.w*.5+.5;
 vec2 uv=base+vec2(n.x*.119,n.z*.295)/(1.+dist*.0037);
 float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
 vec3 refl=texture2D(reflectMap,clamp(uv,.002,.998)).rgb;
 refl=mix(mist*vec3(.47,.61,.78),refl,smoothstep(-.07,.056,edge));
 refl=mix(refl,mist*.52,.19+.26*wetness);
 vec3 halfVector=normalize(solar+v);
 float shine=clamp(dot(halfVector,n),0.,1.);
 float glint=.43*pow(shine,164.)+4.2*pow(shine,2571.);
 vec2 refractUV=a+waves*.83+v.xz*min(1.,depth)*.14;
 vec3 bed=texture2D(shore,refractUV*.22).rgb;
 float caustic=pow(max(.0,1.-abs(one.r*1.3-two.g*1.7+detail.b*.34)),9.);
 vec3 underwater=mix(shallow,shallow*(bed*1.35+.42),.78);
 underwater*=.72+.26*one.b+.21*two.r+.57*caustic;
 vec3 sea=mix(deepColor*(.65+.5*one.b+.18*two.g),underwater,exp(-depth*.472));
 float wash=1.-smoothstep(.02,.67,depth+waves.x*.44+.11*sin(time*1.8));
 vec3 col=mix(sea*(1.-night*.83),refl,fres);
 col+=glint*mix(vec3(1.26,.95,.66),vec3(.35,.46,.78),night)*(1.-wetness*.84);
 float bubbles=0.;
 if(dist<15.){
    vec2 frothy=texture2D(weatherMap,a*.21+waves*.052-vec2(.003,.014)*time).gb;
    bubbles=normalFoam.z*(.08+.68*smoothstep(.48,.81,frothy.x+.34*frothy.y+detail.b*.12));
 }
 float foam=bubbles+wash*smoothstep(.14,.62,two.b+one.g+.29);
 col=mix(col,vec3(.79,.94,.96)*(1.-.73*night),clamp(.64*foam,.0,.94));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`

export function wake() {
  const wakes = Array.from({ length: 8 }, () => new T.Vector4(0, 0, -70, 0))
  let last = -3,
    index = 0,
    strength = 0
  const origin = new T.Vector2()
  function update(player: T.Vector3, t: number, speed: number) {
    const active = 1 - smooth(-0.37, 0.18, player.y)
    const moving = clamp(speed * 0.23)
    const interval = 0.61 - 0.452 * moving
    const distance = (origin.x - player.x) ** 2 + (origin.y - player.z) ** 2
    origin.set(player.x, player.z)
    if (distance > 20 ** 2) for (const w of wakes) w.w = 0
    if (active > 0.03 && (t - last > interval || strength < 0.03)) {
      const weight = strength < 0.03 ? 1.38 : 0.24 + moving * 0.69
      wakes[index].set(player.x, player.z, t, weight * active)
      last = t
      index = (index + 1) % wakes.length
    }
    strength = active
  }
  return { wakes, update }
}
