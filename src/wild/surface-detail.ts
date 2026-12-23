import type { Region } from './palette'

// Optional lobes of the terrain shader. Use only the program for the active
// region, and reuse existing texture units to fit the WebGL 2 minimum.
const dune = `
 vec2 rippleUV=mat2(.82,.572,-.572,.82)*at;
 float pattern=sin(rippleUV.x*22.+sin(rippleUV.y*4.)*.32+breakup*3.9+variance.b*21.);
 float ridge=pattern*abs(pattern);
 float windward=smoothstep(.66,.99,n.y)*(1.-smoothstep(4.,22.,distance(vLand,cameraPosition)));
 float drySand=windward*(1.-track);
 diffuseColor.rgb*=1.+.085*ridge*drySand;
 bump+=vec3(.18,0.,-.112)*pattern*drySand;
`
const marsh = `
 vec3 pooling=texture2D(weatherMap,at*.0131+breakup*.014).rgb;
 float puddle=smoothstep(.48,.69,pooling.g+.14*pooling.r)*smoothstep(.846,.998,n.y);
 puddle*=max(.28,wetness)*(1.-bank)*(1.-snow);
 diffuseColor.rgb*=1.-.53*puddle;
 gloss=mix(gloss,.1,puddle);
 float waterWave=sin(32.*length(at-floor(at)-.5)-9.*seconds+13.*pooling.b);
 bump=mix(bump,vec3(.031*waterWave,.0,.016),puddle);
`
const basalt = `
 vec3 fault=texture2D(weatherMap,at*.0032+breakup*.0012+variance.r*.018).rgb;
 float fissure=abs(fault.r+.24*fault.b-.572);
 float under=1.-smoothstep(.03,.15,fissure);
 float core=1.-smoothstep(.0015,.022,fissure);
 float filament=1.-smoothstep(.001,.009,abs(fault.g+.31*breakup-.604));
 float hot=core*core+.41*filament*under;
 float magma=smoothstep(.29,.61,variance.g+fault.b*.24)*(1.-.81*track)*(1.-bank)*(1.-snow);
 diffuseColor.rgb*=1.-.47*under*magma;
 float pulse=.88+.12*sin(.9*seconds+vLand.x*.34+vLand.z*.21);
 totalEmissiveRadiance+=vec3(1.8,.196,.011)*magma*(.14*under+2.3*hot)*pulse;
`
const frost = `
 // A few tiny facets sparkle when the viewing direction lines up with the key.
 float snowDistance=distance(vLand,cameraPosition);
 vec3 micro=texture2D(weatherMap,at*.184).rgb;
 vec3 eye=normalize(cameraPosition-vLand);
 vec3 iceHalf=normalize(eye+vec3(.31,sin(sunAngle),-.88));
 float sparkle=smoothstep(.32,.86,dot(iceHalf,normalize(n+vec3(micro.r-.5,.0,micro.b-.5)*2.3)));
 float noiseGrain=texture2D(weatherMap,at*2.84).r;
 float facet=smoothstep(.54,.71,micro.g)*sparkle*(1.-smoothstep(2.,8.,snowDistance));
 float crystal=smoothstep(.61,.79,noiseGrain)*(1.-smoothstep(.004,.084,fwidth(noiseGrain)));
 totalEmissiveRadiance+=vec3(.67,.94,1.12)*snow*facet*(.012+crystal);
 gloss=mix(gloss,.48+micro.r*.21,snow);
`
const carpet = `
 vec3 floorVariation=texture2D(weatherMap,at*.038).rgb;
 float carpet=smoothstep(.13,.79,1.-shade)*smoothstep(.43,.78,floorVariation.b+.34*breakup);
 float spores=carpet*smoothstep(.59,.74,floorVariation.r)*(1.-snow);
 totalEmissiveRadiance+=vec3(.046,.64,.62)*spores;
`
const coastal = `
 float seaGrass=smoothstep(.53,.77,variance.r+breakup*.28);
 diffuseColor.rgb*=mix(vec3(1.),vec3(.86,1.21,.98),seaGrass*(1.-track));
`
export function weathering(biome: Region) {
  switch (biome) {
    case 'Desert':
      return dune
    case 'Ocean':
      return dune + coastal
    case 'Swamp':
    case 'Jungle':
      return marsh
    case 'Volcano':
      return basalt
    case 'Mushroom':
      return carpet
    case 'Sky':
      return frost + coastal
    case 'Snow':
      return frost
    default:
      return ''
  }
}
