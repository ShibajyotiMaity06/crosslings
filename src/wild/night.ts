// Stereographic star chart, lit lunar sphere, and a translucent high-altitude
// curtain. All three are evaluated in world space, including the mirror view.
export const nightGLSL = `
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
 vec2 q=vec2(dot(d,axis),dot(d,top))/.023;
 float r=dot(q,q);
 float disk=(1.-smoothstep(.935,1.,r))*step(.99,mu);
 float z=sqrt(max(.0,1.-r));
 vec3 normal=vec3(q,z);
 float facing=max(.0,dot(normal,normalize(vec3(.51,.31,1.))));
 vec2 uv=(q+.14*z)*vec2(.163,.126)+vec2(.74,.21);
 float plains=smoothstep(.38,.69,texture2D(weatherMap,uv).r);
 float crater=texture2D(weatherMap,uv*1.71).g;
 float light=(1.73-plains*.92-.49*crater)*(.18+facing*1.92);
 return disk*vec3(.78,.88,1.)*light+sunTint*(.14*pow(max(0.,mu),107.)+.59*pow(max(0.,mu),1250.));
}
vec3 starlight(vec3 d,float mu){
 float height=max(d.y,.0);
 vec2 chart=d.xz/(height+1.);
 vec3 sky=vec3(.006,.012,.043)+.048*vec3(.14,.54,1.)*(1.-height);
 float belt=dot(normalize(vec3(.34,-.57,-.69)),d);
 vec3 flecks=texture2D(weatherMap,chart*.52+vec2(.31,.23)).rgb;
 float veil=exp(-28.*belt*belt)*smoothstep(.24,.73,flecks.r+.22*flecks.g);
 vec3 fire=vec3(.86,.88,1.)*star(chart*153.)+.29*vec3(.57,.71,1.)*star(chart*337.+2.03);
 sky+=(fire*(.82+1.49*veil)+vec3(.04,.042,.068)*veil)*smoothstep(.04,.33,height);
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
