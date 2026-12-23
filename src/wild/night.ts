// Stereographic star chart, lit lunar sphere, and a translucent high-altitude
// curtain. All three are evaluated in world space, including the mirror view.
export const nightGLSL = `
uniform sampler2D moonRock,galaxy;
uniform float atlasStrength;
float star(vec2 p){
 vec2 cell=floor(p);
 vec3 s=fract(cell.xyx*vec3(.1031,.11369,.13787));
 s+=dot(s,s.yzx+19.19);
 vec3 scatter=fract((s.xxy+s.yzz)*s.zyx);
 vec2 q=fract(p)-.5+(scatter.yz-.5)*.63;
 float mask=smoothstep(.923,1.,scatter.x);
 float pulse=.91+.09*cos(2.2*seconds+25.*scatter.z);
 float radius=.096+.091*pow(scatter.y,8.);
 float blur=max(.03,fwidth(p.x)+fwidth(p.y));
 float w=radius+blur*.42;
 return mask*pulse*(1.-smoothstep(0.,w,length(q)))*radius/w;
}
vec3 moonSurface(vec3 d,float mu){
 vec3 axis=normalize(cross(vec3(0.,1.,0.),solar));
 vec3 top=cross(solar,axis);
 vec2 q=vec2(dot(d,axis),dot(d,top))/.032;
 float r=dot(q,q);
 float disk=(1.-smoothstep(.935,1.,r))*step(.99,mu);
 float z=sqrt(max(.0,1.-r));
 vec3 surface=texture2D(moonRock,q*.48+.5).rgb;
 vec3 normal=normalize(vec3(q+(surface.rg-.5)*atlasStrength*(1.-.12*z),z));
 float facing=max(.0,dot(normal,normalize(vec3(.74,.38,.93))));
 float mineral=mix(.66,surface.b,atlasStrength);
 float light=(.18+mineral*mineral*2.47)*(.2+facing*1.69);
 return disk*vec3(.81,.895,1.)*light+sunTint*(.14*pow(max(0.,mu),107.)+.59*pow(max(0.,mu),1250.));
}
vec3 starlight(vec3 d,float mu){
 float height=max(d.y,.0);
 vec2 chart=d.xz/(height+1.);
 vec3 sky=vec3(.006,.012,.043)+.048*vec3(.14,.54,1.)*(1.-height);
 // Project a galactic equator through the pass. Sample in longitude
 // and latitude so that the belt has the same width up to the zenith.
 vec3 pole=normalize(vec3(-.466,.78,.462));
 vec3 axis=normalize(vec3(.0,.462,-.78));
 vec3 right=cross(pole,axis);
 float latitude=asin(clamp(dot(d,pole),-1.,1.));
 float longitude=atan(dot(d,right),dot(d,axis));
 vec2 strip=vec2(longitude*.159155,latitude*.63661977)+.5;
 // Wrap derivatives at the meridian so only the continuous highlight
 // crosses the texture seam, even in mirror cameras.
 vec2 dx=dFdx(strip),dy=dFdy(strip);
 dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
 vec3 atlas=textureGrad(galaxy,strip,dx,dy).rgb;
 vec3 dust=atlas*atlas*atlasStrength;
 float veil=dot(dust,vec3(.48,.74,.21));
 vec3 fire=vec3(.86,.88,1.)*star(chart*153.)+.31*vec3(.57,.71,1.)*star(chart*337.+2.03);
 sky+=((.91+1.36*veil)*fire+dust*vec3(.316,.245,.34))*smoothstep(.04,.33,height);
 #ifdef AURORA
 // Integrate several translucent ribbons at different altitudes. Fine
 // striations drift along the folds independently of the broad waves.
 vec3 light=vec3(0.);
 for(int j=0;j<7;j++){
    float f=float(j)/7.;
    vec2 at=d.xz*(.55+.52*f)/(.17+height);
    vec2 v=at*vec2(.36,.174)+vec2(seconds*.0028,seconds*.0011);
    float sweep=.52*sin(at.x*2.6+seconds*.064)+.18*sin(at.x*7.1-seconds*.1);
    vec3 wisps=texture2D(weatherMap,v).rgb;
    float edge=abs(at.y+.89+sweep+wisps.r*.42);
    float filament=texture2D(weatherMap,vec2(chart.x*2.64+seconds*.0084,.34*chart.y+f*.016)).g;
    float column=exp(-edge*7.6)*(.26+wisps.g*.93)*(.36+.23*wisps.b+filament*1.13);
    vec3 pigment=mix(vec3(.051,.74,.45),vec3(.39,.106,.76),f);
    light+=pigment*column*(1.-f)*.265;
 }
 sky+=light*smoothstep(.061,.29,height);
 #endif
 return sky+moonSurface(d,mu);
}
`
