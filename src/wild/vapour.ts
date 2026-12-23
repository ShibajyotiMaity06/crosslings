// The atlas integrates optical depth along three directions through each
// volume. Use these transport coefficients to shade two banks in the sky
// and their reflections with the current solar and atmospheric colours.
export const vapour = `
uniform sampler2D cumulus;
uniform float cloudBand;
const float turn=6.283185307;
vec3 cloudLayer(vec2 a,float count,float offset,float row,float base,float stretch,float drift){
 float column=(a.x+offset+seconds*drift)*count/turn+.5;
 float id=mod(floor(column),count);
 float tile=mod(id+row,8.);
 float f=fract(column);
 float height=(a.y-base)*count/(3.141593*stretch);
 vec2 p=vec2(f,height);
 vec2 index=vec2(mod(tile,4.),1.-floor(tile/4.));
 // Sample level zero or a small fixed mip to avoid an incorrect derivative at
 // the seam between neighbours, including the -pi to pi wrap of the dome.
 float cover=smoothstep(.0,.035,height)*(1.-smoothstep(.94,1.,height));
 vec2 uv=(index+clamp(p,.003,.997))*vec2(.25,.5);
 return textureLod(cumulus,uv,.35).rgb*cover;
}
vec3 clouds(vec3 d,vec3 sky,float mu){
 vec2 angle=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));
 vec2 slope=vec2(-d.z,d.x);
 vec2 travel=vec2(dot(slope,cameraPosition.xz),cameraPosition.y-d.y*dot(d.xz,cameraPosition.xz));
 vec2 drift=seconds*vec2(.00076,.00025);
 vec2 at=vec2(d.x+.27*d.z,d.y-.42*d.z);
 vec3 eddy=texture2D(weatherMap,at*.29+drift).rgb-.5;
 vec2 warp=eddy.rg*vec2(.017,.009);
 vec3 high=cloudLayer(angle+warp+.000095*travel,6.,.287+cloudBand,0.,.087,1.01,.00084);
 vec3 low=cloudLayer(angle+warp*1.7+.00015*travel,8.,.694+cloudBand,6.,.036,.96,.0016);
 float damp=1.-storm*.45;
 vec3 mass=low+high*(1.-low.r);
 float rim=pow(max(0.,mu),12.);
 vec3 cold=mix(vec3(.168,.319,.61),vec3(.018,.031,.073),night);
 vec3 top=mix(vec3(.46,.69,1.),vec3(.022,.046,.099),night);
 vec3 light=mix(sunTint*vec3(2.43,2.63,3.16),vec3(.125,.209,.38),night);
 vec3 body=mass.r*cold+mass.b*top;
 body+=mass.g*light*(.87+.9*rim)*(1.-storm*.61);
 body+=sunTint*rim*(mass.g*.93+mass.r*(1.-mass.r)*3.)*(1.-.975*night);
 float shade=dot(body,vec3(.213,.715,.072));
 body=mix(body,shade*vec3(.65,.79,.96),storm*.55);
 float visibility=smoothstep(.04,.172,d.y)*damp;
 return sky*(1.-mass.r*visibility)+body*visibility;
}`
