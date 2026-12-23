import * as T from 'three'
import { range as R } from '../../shared/config'
import type { Daylight } from './air'
import type { Surfaces } from './terrain'
import { spill } from './beacons'
import { places } from './land'

// Reconstruct the viewing ray once per pixel. The same path length governs
// haze and inscattering on terrain, foliage, fur and reflecting water.
const fullscreen = `
varying vec2 vUv;
void main(){
 vUv=position.xy*.5+.5;
 gl_Position=vec4(position.xy,0.,1.);
}`
const extract = `
uniform sampler2D image,depth;
uniform vec2 pixel;
varying vec2 vUv;
void main(){
 vec3 total=vec3(.0);
 float opening=0.;
 for(int i=0;i<4;i++){
  vec2 pt=vec2(i%2,i/2)*2.-1.;
  vec2 uv=vUv+pt*pixel*1.25;
  vec3 c=texture2D(image,uv).rgb;
  opening+=step(.999992,texture2D(depth,uv).x);
  float brightness=dot(c,vec3(.299,.587,.114));
  total+=min(c,vec3(6.))*smoothstep(.54,1.95,brightness);
 }
 gl_FragColor=vec4(total*.25,.25*opening);
}`
// Accumulate angular visibility from the sky mask at low resolution.
// Opaque leaves, mountains and roofs interrupt the solar in-scattering.
const scatter = `
uniform sampler2D glow;
uniform vec3 sunScreen;
uniform vec2 pixel;
varying vec2 vUv;
void main(){
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
 vec2 dir=sunScreen.xy-vUv;
 float aspect=pixel.y/pixel.x;
 float d=length(dir*vec2(aspect,1.));
 float density=0.;
 if(d<1.03){
  float dist=min(1.,.43/max(.001,d));
  for(int j=0;j<STEPS;j++){
   float t=(float(j)+jitter)/float(STEPS);
   vec2 uv=vUv+dir*t*dist;
   vec2 edge=min(uv,1.-uv);
   float visible=smoothstep(.0,.037,min(edge.x,edge.y));
   density+=texture2D(glow,uv).a*visible*(.58+.84*t);
  }
 }
 float phase=exp(-6.9*d)+.13*exp(-2.9*d);
 gl_FragColor=vec4(density*phase*sunScreen.z/float(STEPS),.0,.0,1.);
}`
// Store four depth intervals of optical thickness in one small RGBA target.
// Any depth in a pixel (including a frond in front of distant snow) can then
// integrate its own path. There is no silhouette to blur during upsampling.
const volumes = `
uniform mat4 inverseProjection,world;
uniform sampler2D weatherMap,relief;
uniform vec2 mistvale;
uniform vec3 solar;
uniform float seconds,extent;
varying vec2 vUv;
float sampleFog(vec3 pos){
 vec3 land=texture2D(relief,vec2(.5+pos.x/extent,.5-pos.z/extent)).rgb;
 float floorY=max(0.,land.b*512.-16.);
 float height=max(0.,pos.y-.45*floorY);
 vec2 coord=vec2(pos.x+.76*pos.y,pos.z-.63*pos.y);
 vec2 density=texture2D(weatherMap,coord*.00061+vec2(.0012,.0003)*seconds).rg;
 float local=exp(-height*.024)*smoothstep(.42,.83,density.r*.8+density.g*.38);
 float inversion=pos.y-43.-18.*(density.g+1.52*density.r-.97);
 local+=1.71*exp(-inversion*inversion*.0028)*smoothstep(.5,.75,density.r);
 local+=.84*exp(-abs(pos.y-171.-density.g*23.)*.087)*smoothstep(.54,.73,density.g);
 vec2 pass=pos.xz-mistvale;
 float collection=exp(-dot(pass,pass)*.000127-max(0.,pos.y-floorY)*.049);
 local+=collection*(1.16+2.56*density.g);
 float lit=smoothstep(-.25,.06,solar.y-land.r*1.57+(pos.y-floorY)*.006);
 return local*(.77+.32*lit)*smoothstep(-25.,.0,pos.y-floorY);
}
void main(){
 vec4 viewPoint=inverseProjection*vec4(vUv*2.-1.,1.,1.);
 vec3 ray=normalize(mat3(world)*viewPoint.xyz);
 vec3 origin=world[3].xyz;
 vec4 integral=vec4(0.);
 for(int i=0;i<SLICES;i++){
  float u=(float(i)+.5)/float(SLICES);
  integral.x+=sampleFog(origin+ray*(u*68.));
  integral.y+=sampleFog(origin+ray*(68.+u*120.));
  integral.z+=sampleFog(origin+ray*(188.+u*232.));
  integral.w+=sampleFog(origin+ray*(420.+u*430.));
 }
 gl_FragColor=integral/(3.5*float(SLICES));
}`
const finish = `
uniform sampler2D image,depth,glow,columns,radiance;
uniform vec3 sunScreen;
uniform mat4 inverseProjection,world;
uniform vec2 pixel,radius;
uniform vec3 solar,sunTint,horizon;
uniform float nearClip,farClip,haze,humidity,storm,night;
${spill}
varying vec2 vUv;
float eyeDepth(vec2 uv){
 float z=texture2D(depth,uv).x;
 return nearClip*farClip/(farClip-(farClip-nearClip)*z);
}
float hash(vec2 p){
 return fract(52.982*fract(dot(p,vec2(.06711,.005837))));
}
vec3 aerial(vec3 rgb,vec3 ray,float len){
 vec3 start=world[3].xyz;
 // A height-exponential atmosphere integrated along the camera ray.
 float falloff=ray.y*len/440.;
 float column=abs(falloff)<.001?1.:(1.-exp(-falloff))/falloff;
 float optical=len*.00039*haze*exp(-max(start.y,0.)/440.)*column;
 float align=max(0.,dot(ray,solar));
 float mie=.12*pow(align,11.)+.83*pow(align,120.);
 // Cool skylight dominates in the earth's shadow. Directly lit crests
 // pick up more of the warm forward lobe.
 vec3 mist=horizon*mix(vec3(.32,.465,.67),vec3(.74,.91,1.),smoothstep(400.,1560.,len));
 vec3 scatter=sunTint*mie*(1.-night*.89)*(1.-.57*storm);
 vec4 path=clamp(len-vec4(0.,68.,188.,420.),vec4(.0),vec4(68.,120.,232.,430.));
 float fog=dot(path,texture2D(columns,vUv))*.00427*humidity*(1.+storm);
 float Tair=exp(-optical*(1.+storm*.55)-fog);
 vec3 airColour=mix(mist,mist*vec3(1.16,1.22,1.19),min(1.,fog));
 airColour+=scatter*(.29+.36*smoothstep(.0,.3,ray.y+.06));
 vec3 attenuation=pow(vec3(Tair),vec3(1.14,1.0,.87));
 return mix(airColour,rgb,attenuation);
}
float occlusion(float z, float jitter){
 if(z>48.)return 1.;
 // Symmetric depth pairs reject slopes even with a steep chase camera.
 float total=0.;
 float stride=clamp(108./z,3.,17.);
 for(int i=0;i<3;i++){
  float phi=1.0472*float(i)+jitter;
  vec2 off=vec2(cos(phi),sin(phi))*pixel*stride;
  vec2 diff=z-vec2(eyeDepth(vUv+off),eyeDepth(vUv-off));
  float valley=clamp((diff.x+diff.y)*4.1-.047,.0,1.);
  total+=valley*(1.-smoothstep(.24,1.1,max(abs(diff.x),abs(diff.y))));
 }
 return 1.-total*.088*(1.-smoothstep(15.,48.,z));
}
vec3 tone(vec3 x){
 // Separate luminance shoulder and channel shoulder to retain leaf colour.
 x=max(x,vec3(.0));
 float l=dot(x,vec3(.2126,.7152,.0722));
 vec3 channel=x*(1.+x*.063)/(1.+x);
 vec3 soft=x*(1.+l*.06)/(1.+l);
 vec3 c=mix(soft,channel,.72);
 // Keep the sky's shoulder soft while deepening forest midtones.
 float weight=1.-smoothstep(.08,.95,l);
 c*=mix(vec3(1.),vec3(.78,.838,.918),weight*(1.-.8*night));
 return mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.16);
}
void main(){
 vec3 color=texture2D(image,vUv).rgb;
 float z=eyeDepth(vUv);
 float jitter=hash(gl_FragCoord.xy);
 vec4 viewPoint=inverseProjection*vec4(vUv*2.-1.,1.,1.);
 vec3 ray=mat3(world)*viewPoint.xyz;
 float len=z*length(ray)/max(.00001,-viewPoint.z);
 if(lantern[0].w>.0){
  vec3 point=world[3].xyz+normalize(ray)*len;
  vec3 n=cross(dFdx(point),dFdy(point));
  vec3 normal=n*inversesqrt(max(1e-10,dot(n,n)));
  color=lanternLight(color,point,normal);
 }
 if(z<farClip*.996){
  color*=occlusion(z,jitter);
  color=aerial(color,normalize(ray),len);
 }
 vec3 halo=.18*texture2D(glow,vUv).rgb;
 for(int i=0;i<8;i++){
   float a=float(i)*2.3999632;
   vec2 stepUV=vec2(cos(a),sin(a))*radius*(1.+float(i)*.56);
   halo+=texture2D(glow,vUv+stepUV).rgb*.1025;
 }
 color+=halo*.135;
 if(sunScreen.z>.001){
  float light=texture2D(radiance,vUv).r;
  color+=light*sunTint*(.20+humidity*.081)*(.47+.53*smoothstep(.3,22.,z));
 }
 color*=mix(vec3(1.06,1.04,1.015),vec3(1.16,1.42,1.68),night);
 color=tone(color*1.39);
 float border=dot(vUv-.5,vUv-.5);
 color*=1.-.54*border*border;
 gl_FragColor=vec4(color+(jitter-.5)*.0024,1.);
 #include <colorspace_fragment>
}`
export function composer(
  r: T.WebGLRenderer,
  sky: Daylight,
  t: Surfaces,
  camera: T.PerspectiveCamera,
  compact: boolean,
) {
  const hdr = r.extensions.has('EXT_color_buffer_float')
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType
  const depthTexture = new T.DepthTexture(8, 8, T.UnsignedIntType)
  const image = new T.WebGLRenderTarget(8, 8, {
    type,
    depthTexture,
    samples: compact ? 0 : Math.min(r.capabilities.maxSamples, 4),
  })
  const halo = new T.WebGLRenderTarget(4, 4, { type, depthBuffer: false })
  const rays = new T.WebGLRenderTarget(4, 4, { type, depthBuffer: false })
  const columns = new T.WebGLRenderTarget(4, 4, { type, depthBuffer: false })
  const sunScreen = { value: new T.Vector3() }
  const light = new T.Vector4()
  const pixel = { value: new T.Vector2() },
    radius = { value: new T.Vector2() }
  const uniforms = {
    ...sky.uniforms,
    lantern: t.lantern,
    radiance: { value: rays.texture },
    columns: { value: columns.texture },
    sunScreen,
    mistvale: { value: new T.Vector2(places[6].x, places[6].z) },
    radius,
    pixel,
    image: { value: image.texture },
    depth: { value: depthTexture },
    glow: { value: halo.texture },
    relief: { value: t.relief },
    extent: { value: R.edge * 2 },
    haze: { value: t.palette.haze },
    humidity: { value: t.palette.fog },
    world: { value: camera.matrixWorld },
    inverseProjection: { value: camera.projectionMatrixInverse },
    nearClip: { value: camera.near },
    farClip: { value: camera.far },
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  function pass(fragmentShader: string) {
    const material = new T.ShaderMaterial({
      vertexShader: fullscreen,
      fragmentShader,
      uniforms,
      defines: { SLICES: compact ? 5 : 8, STEPS: compact ? 14 : 24 },
      depthTest: false,
      depthWrite: false,
    })
    const mesh = new T.Mesh(geom, material)
    mesh.frustumCulled = false
    return mesh
  }
  const final = pass(finish),
    bright = pass(extract),
    shafts = pass(scatter),
    volume = pass(volumes)
  const size = new T.Vector2(),
    screenCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  function render(scene: T.Scene) {
    r.getDrawingBufferSize(size)
    if (image.width !== size.x || image.height !== size.y) {
      image.setSize(size.x, size.y)
      halo.setSize(Math.ceil(size.x * 0.2), Math.ceil(size.y * 0.2))
      rays.setSize(halo.width, halo.height)
      columns.setSize(Math.ceil(size.x / 4), Math.ceil(size.y / 4))
      pixel.value.set(1 / size.x, 1 / size.y)
      radius.value.copy(pixel.value).multiplyScalar(Math.max(3, size.y * 0.006))
    }
    r.setRenderTarget(image)
    r.render(scene, camera)
    r.setRenderTarget(halo)
    r.render(bright, screenCamera)
    const sun = sky.vector
    light
      .set(sun.x, sun.y, sun.z, 0)
      .applyMatrix4(camera.matrixWorldInverse)
      .applyMatrix4(camera.projectionMatrix)
    const uv = sunScreen.value
    uv.z = 0
    if (light.w > 0.1) {
      uv.set(0.5 + (0.5 * light.x) / light.w, 0.5 + (0.5 * light.y) / light.w, 0)
      const outer = Math.max(Math.abs(uv.x - 0.5), Math.abs(uv.y - 0.5))
      uv.z =
        (1 - T.MathUtils.smoothstep(outer, 0.53, 0.89)) *
        (1 - 0.82 * sky.night.value) *
        (1 - sky.uniforms.storm.value)
      if (uv.z > 0.001) {
        r.setRenderTarget(rays)
        r.render(shafts, screenCamera)
      }
    }
    r.setRenderTarget(columns)
    r.render(volume, screenCamera)
    r.setRenderTarget(null)
    r.render(final, screenCamera)
  }
  return { render, image, uniforms }
}
