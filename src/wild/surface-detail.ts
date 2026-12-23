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
// Iron-rich beds cut across the dry slopes. Filter strata by their
// projected width so high-frequency bands never shimmer at long range.
const sandstone = `
 float sedimentMask=smoothstep(.15,.84,crag+.24*(1.-n.y))*(1.-bank);
 vec2 foldUv=vec2(vLand.x+vLand.z*.273,vLand.y-vLand.x*.082+vLand.z*.037);
 vec3 beds=texture2D(weatherMap,foldUv*vec2(.00096,.0027)+.015*variance.gb).rgb;
 float stratum=foldUv.y*.311+.38*breakup+1.24*beds.r+1.48*variance.g;
 float strataA=sin(stratum);
 float strataB=sin(stratum*3.15+1.31*erosion.g);
 float grainFilter=1.-smoothstep(.41,2.63,fwidth(stratum));
 float striation=.42*strataA+.15*grainFilter*strataB+.37*(beds.g-.5);
 float iron=smoothstep(.24,.81,beds.b+.19*erosion.g+.11*striation);
 float caprock=smoothstep(.48,.75,.54*strataA+.27*strataB*grainFilter+.45*beds.r);
 vec3 rust=mix(vec3(.273,.058,.022),vec3(.794,.282,.072),iron);
 rust=mix(rust,vec3(1.18,.634,.344),caprock*.64);
 rust*=(.69+.35*striation+.23*breakup)*(.71+.51*flutes);
 float flood=smoothstep(.32,.71,variance.b+.17*beds.r);
 vec3 stoneColor=rust*(face.r*.93+.344+.136*flood);
 diffuseColor.rgb=mix(diffuseColor.rgb,stoneColor*landData.y*shadow,sedimentMask*.8);
 bump.y+=.21*striation*sedimentMask;
 // Pale cascades of fine grains on the sheltered face of a slope.
 float sandLip=smoothstep(.52,.93,n.y+.11*(breakup-.56));
 float looseSand=sandLip*(1.-track)*(1.-bank)*smoothstep(.38,.81,blades.b+.31*beds.g-.133*strataA);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.89,.471,.229)*(.72+green.g*.71)*shadow*landData.y,looseSand*.72);
`
const glacier = `
 // Pressure ridges, compressed seams and a cool-lit layer below the powder.
 vec2 flow=vec2(vLand.x+.56*vLand.z,vLand.y+vLand.z*.027-vLand.x*.083);
 vec3 fault=texture2D(weatherMap,flow*vec2(.0021,.00029)+.022*variance.gb).rgb;
 float crack=1.-smoothstep(.008,.097,abs(fault.g+.071*(breakup-.36)-.55));
 float cornice=smoothstep(.25,.73,fault.b+.15*flutes-.22*crack);
 float glaze=smoothstep(.24,.82,(1.-n.y)+high*.39+.15*erosion.g);
 float blueIce=glaze*(1.-snow*.72);
 vec3 sheet=mix(vec3(.075,.176,.282),vec3(.45,.734,.85),cornice);
 vec3 coldStone=mix(rock*.92,sheet*(.63+.48*erosion.g),smoothstep(.36,.76,fault.r+fault.g*.37));
 diffuseColor.rgb=mix(diffuseColor.rgb,coldStone*shadow*landData.y,blueIce*.86);
 diffuseColor.rgb*=1.-.4*crack*blueIce;
 float powder=snow*(1.-blueIce)*(.81+.19*breakup);
 vec2 wind=mat2(.901,.434,-.434,.901)*at;
 vec3 packing=texture2D(weatherMap,wind*vec2(.0047,.022)+blades.gb*.019).rgb;
 float hollow=smoothstep(.43,.725,packing.g+.16*chips.b-.04*blades.g);
 float blueShade=powder*(.43+.52*(1.-n.y)+.31*track);
 vec3 iceTint=mix(vec3(.49,.735,1.1),vec3(1.21,1.33,1.46),hollow);
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*iceTint+vec3(.063,.093,.12)*shadow,blueShade);
 bump+=vec3(.13,.064,-.23)*(packing.g-.5)*powder;
 gloss=mix(gloss,.24+.18*fault.g,blueIce);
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
 // Jagged skins of cooled lava float on top of hotter, mobile rock.
 // Follow the rock projection up steep faces instead of stretching it.
 vec2 shelf=vLand.xz+vec2(.18,.86)*vLand.y;
 vec3 plates=texture2D(paving,shelf*.157+blades.gb*.045).rgb;
 vec3 fragments=texture2D(paving,shelf*.91+chips.rg*.083).rgb;
 vec3 clinker=texture2D(weatherMap,shelf*.066+plates.rg*.011+vec2(.0,.007)*seconds).rgb;
 float crust=smoothstep(.18,.61,.58*plates.b+.49*fragments.b+.21*clinker.g-.076);
 float unbroken=smoothstep(.45,.69,plates.b+.13*clinker.g-.079);
 float channel=smoothstep(.12,.6,1.-abs(clinker.g+.41*plates.r-.74)*2.82);
 float breakage=1.-.87*near*unbroken*crust;
 float molten=near*(1.-crust)*(.24+.76*channel)*under*magma;
 float flame=magma*hot*breakage;
 float pulse=.84+.13*sin(.9*seconds+vLand.x*.34+vLand.z*.21)+.22*near*clinker.r;
 float blackGlass=near*magma*smoothstep(.14,.6,under)*crust;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.026,.013,.018)*(.4+fragments.b),blackGlass*.84);
 gloss=mix(gloss,.31+.45*fragments.b,blackGlass);
 vec2 splinter=(toSlope(plates)+.69*toSlope(fragments));
 bump+=vec3(splinter.x,.021,splinter.y)*near*magma*under*1.64;
 totalEmissiveRadiance+=vec3(1.81,.119,.007)*pulse*(magma*.13*under*breakage+1.95*flame+1.01*molten);
 totalEmissiveRadiance+=vec3(1.72,.626,.043)*pulse*(flame*flame+.74*molten*hot);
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
 float thread=abs(rockStep.b+.11*chips.g-0.37);
 spores*=.17+.83*near*(1.-smoothstep(.02,.19,thread));
 totalEmissiveRadiance+=vec3(.032,.46,.51)*spores;
`
const coastal = `
 float seaGrass=smoothstep(.53,.77,variance.r+breakup*.28);
 diffuseColor.rgb*=mix(vec3(1.),vec3(.86,1.21,.98),seaGrass*(1.-track));
`
export function weathering(biome: Region) {
  switch (biome) {
    case 'Desert':
      return dune + sandstone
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
      return frost + glacier
    default:
      return ''
  }
}
