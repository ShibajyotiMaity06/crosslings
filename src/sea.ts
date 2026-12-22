import { Assets, Filter, GlProgram, Sprite, Texture } from 'pixi.js'

// Derive shoreline distance from the same polar outline used by the terrain mesh.
// Two scrolling normal samples bend the sunlight projected onto the seabed.
const vertex = `
in vec2 aPosition;
out vec2 uv;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;
void main(){
  uv=aPosition;
  vec2 pos=aPosition*uOutputFrame.zw+uOutputFrame.xy;
  gl_Position=vec4(pos*vec2(2.,2.*uOutputTexture.z)/uOutputTexture.xy-vec2(1.,uOutputTexture.z),0.,1.);
}`
const fragment = `
in vec2 uv;
out vec4 finalColor;
uniform sampler2D uWater;
uniform vec4 frame;
uniform vec4 ocean;
vec3 sampleAt(vec2 p){return texture(uWater,fract(p)).rgb;}
void main(){
  vec2 p=(uv*frame.xy-frame.zw)*ocean.x;
  float t=ocean.y;
  vec2 q=vec2(p.x,p.y*1.58);
  vec3 a=sampleAt(q*.121+vec2(.009,-.015)*t);
  vec3 b=sampleAt(q.yx*vec2(.153,-.17)-vec2(.012,.006)*t);
  vec2 flow=(a.rg+b.gr-1.);
  vec3 c=sampleAt(q*.19+flow*.042+vec2(-.007,.009)*t);
  vec3 d=sampleAt(q*.075+flow*.013);
  vec2 f=(p-vec2(0.,.395))/vec2(4.72,2.501);
  float ang=atan(-f.y,f.x);
  float shore=1.+.036*cos(3.*ang+.6)+.043*sin(5.*ang+.3)+.027*cos(8.*ang-1.3)+.012*cos(17.*ang);
  float r=(length(f)-shore)*3.66;
  float ripples=r+.06*flow.x+.08*flow.y+.035*sin(t*1.8+ang*8.);
  float deep=clamp((r+.7*d.r+.23*flow.x)*.2,0.,1.);
  vec3 shallows=vec3(.22,.88,.78);
  vec3 blue=mix(vec3(.008,.57,.71),vec3(.008,.32,.55),clamp(.28+uv.y*.78+flow.x*.09-.41*d.r,0.,1.));
  vec3 col=mix(shallows,blue,smoothstep(-.11,1.,deep));
  col+=vec3(.1,.15,.16)*(d.r-.4)+vec3(.095,.12,.14)*flow.x;
  float sun=clamp(1.02-length((uv-vec2(.27,.03))*vec2(1.29,1.62)),0.,1.);
  col+=vec3(.34,.19,.11)*sun*sun;
  col+=vec3(.24,.38,.35)*(c.b*.67+b.b*.39-.22)*(.8-deep*.69);
  col+=vec3(.15,.16,.14)*smoothstep(.62,.83,c.g*.45+b.g*.55);
  float glint=smoothstep(.77,.87,a.g*.48+c.g*.31+b.g*.21);
  col+=vec3(1.,.98,.76)*glint*(.53+sun*.94);
  float rim=1.-smoothstep(-.07,.24,ripples);
  col=mix(col,vec3(.8,1.,.91),rim*.78);
  float foam=abs(ripples-.24-.13*sin(ang*5.+t));
  col+=vec3(.51,.53,.46)*(1.-smoothstep(.0,.055,foam))*smoothstep(.28,.7,b.r)*.64;
  float strand=abs(ripples-.56-.1*cos(t*1.7-ang*4.));
  col+=vec3(.5,.48,.4)*(1.-smoothstep(.0,.035,strand))*smoothstep(.39,.72,a.r)*.43;
  float shade=smoothstep(-.15,.36,p.x)*smoothstep(-.3,.65,p.y);
  col*=1.-shade*(1.-smoothstep(-.05,.43,ripples))*.23;
  float shadePier=1.-smoothstep(.42,.79,abs(p.y-1.04));
  col*=1.-.26*shadePier*(1.-smoothstep(5.55,5.97,p.x))*smoothstep(3.5,4.8,p.x);
  col*=1.-.28*dot(uv-.5,uv-.5);
  // Depth colours and cloud cover vary with each island's native habitat.
  float k=ocean.w;
  if(k==1.)col=mix(col,vec3(.39,.61,.88)+col*vec3(.54,.44,.23),.72);
  if(k==2.)col=mix(col,col.gbr*vec3(.41,.89,1.1)+vec3(.04,.09,.48),.28);
  if(k==4.)col=mix(col,col*vec3(.55,.32,.55)+vec3(.18,.025,.08),.78);
  if(k==5.)col=mix(col,vec3(.26,.06,.42)+col*vec3(.69,.45,.68),.64);
  if(k==6.){
    vec3 sky=mix(vec3(.23,.7,.99),vec3(.78,.61,.94),uv.y);
    float cloud=smoothstep(.42,.86,d.r*.56+a.r*.26+b.g*.18);
    col=mix(sky,vec3(.98,.92,1.),cloud*.93)+vec3(.11,.15,.12)*(c.r-.29);
  }
  if(k==7.)col=mix(col,col*vec3(.62,.82,.42)+vec3(.13,.13,.08),.78);
  col=mix(col,col*vec3(.26,.39,.61)+vec3(.025,.027,.09),ocean.z);
  finalColor=vec4(col,1.);
}`
export async function makeSea() {
  const water = await Assets.load<Texture>('/art/water.png')
  const sea = new Sprite(Texture.WHITE)
  const frame = new Float32Array(4),
    ocean = new Float32Array(4)
  const effect = new Filter({
    glProgram: GlProgram.from({ vertex, fragment, name: 'lagoon' }),
    resources: {
      uWater: water.source,
      tide: { frame: { value: frame, type: 'vec4<f32>' }, ocean: { value: ocean, type: 'vec4<f32>' } },
    },
  })
  sea.filters = [effect]
  return {
    sea,
    update(
      w: number,
      h: number,
      x: number,
      y: number,
      scale: number,
      time: number,
      dark: number,
      k: number,
    ) {
      sea.width = w
      sea.height = h
      frame[0] = w
      frame[1] = h
      frame[2] = x
      frame[3] = y
      ocean[0] = 1 / scale
      ocean[1] = time
      ocean[2] = dark
      ocean[3] = k
    },
  }
}
