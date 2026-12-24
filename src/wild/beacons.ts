export const spill = `
uniform vec4 lantern[3];
vec3 lanternLight(vec3 rgb,vec3 point,vec3 normal){
 vec3 fire=vec3(.0);
 for(int j=0;j<3;j++){
   vec4 src=lantern[j];
   vec3 toLamp=src.xyz-point;
   float d2=dot(toLamp,toLamp);
   float light=src.w*(1.-smoothstep(1.,17.,d2))/(d2+.21);
   float ndl=dot(toLamp,normal)*inversesqrt(.001+d2);
   fire+=vec3(1.16,.49,.118)*light*(.12+.88*max(ndl,0.));
 }
 return rgb+fire*(.18+night*.55)*(.51+.81*sqrt(max(rgb,vec3(.0))));
}`
