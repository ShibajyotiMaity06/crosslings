import * as T from 'three'
import type { Surfaces } from './terrain'
import type { Daylight } from './air'
import type { Region } from './palette'

// Elevation in A is sampled by the vertex stage. The fragments use the much
// finer polar derivatives and sky exposure from the same erosion simulation.
const displacement = `
uniform sampler2D reliefRing;
uniform float rotationY,peakScale;
varying vec2 ringUV,bearing;
varying vec3 positionOnRidge;
void main(){
 ringUV=position.xy;
 float azimuth=(ringUV.x-.5)*6.283185307+rotationY;
 bearing=vec2(sin(azimuth),-cos(azimuth));
 float radius=1080.+1540.*ringUV.y;
 float height=textureLod(reliefRing,ringUV,0.).a*850.-54.;
 positionOnRidge=vec3(bearing.x*radius,height*peakScale,bearing.y*radius);
 gl_Position=projectionMatrix*viewMatrix*vec4(positionOnRidge,1.);
}`
const rock = `
uniform sampler2D reliefRing,weatherMap;
uniform vec3 horizon,solar,sunTint,rockTint,tundra;
uniform float night,storm,seconds,snowline,peakScale;
varying vec2 ringUV,bearing;
varying vec3 positionOnRidge;
void main(){
 vec4 info=texture2D(reliefRing,ringUV);
 vec2 gradient=tan((clamp(info.rg,vec2(.062),vec2(.938))-.5)*3.1415926);
 float radius=1080.+1540.*ringUV.y;
 vec2 slope=(bearing*gradient.y+vec2(-bearing.y,bearing.x)*gradient.x*1782.5/radius)*peakScale;
 vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
 vec3 p=positionOnRidge;
 vec3 detail=texture2D(weatherMap,p.xz*.0014+p.y*.00024).rgb;
 vec3 grain=texture2D(weatherMap,(p.xy+p.zy*vec2(.62,-.3))*.007).rgb;
 float y=p.y+113.*(detail.r-.5)+65.*(grain.b-.5);
 float dust=smoothstep(.45,.84,n.y+.29*(detail.g-.5)+.24*(grain.b-.5));
 float snow=dust*smoothstep(snowline-59.,snowline+91.,y);
 float meadow=smoothstep(.61,.96,n.y)*(1.-smoothstep(43.,229.,y));
 float scatter=.56+detail.b*.61+grain.g*.33;
 float ao=info.b*info.b*.92+.41;
 vec3 albedo=mix(rockTint*vec3(.225,.238,.259),tundra*.34,meadow);
 albedo=mix(albedo*scatter,vec3(.93,1.05,1.16),snow);
 float key=max(.0,dot(solar,n));
 float cover=texture2D(weatherMap,p.xz*.00034+vec2(.00057,.00024)*seconds).r;
 float lit=1.-.54*smoothstep(.46,.77,cover);
 float crest=smoothstep(-.04,.35,dot(solar,n))*smoothstep(.31,.83,info.b);
 vec3 ambient=(horizon*vec3(.34,.41,.58)+vec3(.045,.056,.07))*(.71+n.y*.36);
 vec3 sun=sunTint*key*(.55+.95*crest)*lit*(1.-.76*storm)*(1.-.79*night);
 vec3 outColor=(ambient+sun)*albedo*ao;
 outColor=mix(outColor,horizon*.49,.54*exp(-max(.0,p.y)/93.));
 gl_FragColor=vec4(outColor,1.);
 #include <colorspace_fragment>
}`
// The headlands, open water and glaciated peaks face different directions
// in each habitat. The inside shoreline and playable area never change.
const bearing: Record<Region, [number, number]> = {
  Range: [-0.029, 1.04],
  Sky: [-0.42, 1.21],
  Volcano: [0.58, 1.12],
  Mushroom: [2.84, 0.85],
  Jungle: [1.24, 0.77],
  Desert: [-0.87, 0.83],
  Swamp: [-1.77, 0.62],
  Snow: [-1.12, 1.13],
  Ocean: [-2.06, 0.56],
}
export function headlands(scene: T.Scene, maps: Surfaces, sky: Daylight, compact: boolean) {
  const [rotationY, peakScale] = bearing[maps.region]
  const material = new T.ShaderMaterial({
    uniforms: {
      ...sky.uniforms,
      reliefRing: { value: maps.outer },
      rotationY: { value: rotationY },
      peakScale: { value: peakScale },
      snowline: { value: maps.palette.snow * 1.34 },
      tundra: { value: new T.Color(maps.palette.grass) },
      rockTint: { value: new T.Color(maps.palette.rockTint) },
    },
    vertexShader: displacement,
    fragmentShader: rock,
  })
  // Divide the belt into sectors so that frustum culling still works with
  // texture displacement. Bounds include the highest glacier at full scale.
  const count = 12
  for (let i = 0; i < count; i++) {
    const g = new T.PlaneGeometry(1, 1, compact ? 68 : 120, compact ? 42 : 76)
    const uv = g.getAttribute('uv'),
      p = g.getAttribute('position')
    for (let j = 0; j < p.count; j++) p.setXYZ(j, (i + uv.getX(j)) / count, uv.getY(j), 0)
    const theta = ((i + 0.5) / count - 0.5) * 2 * Math.PI + rotationY
    g.boundingSphere = new T.Sphere(
      new T.Vector3(Math.sin(theta) * 1870, 380, -Math.cos(theta) * 1870),
      1140,
    )
    const mesh = new T.Mesh(g, material)
    mesh.renderOrder = 310
    mesh.name = 'Outer headlands'
    scene.add(mesh)
  }
}
