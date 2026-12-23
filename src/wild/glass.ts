import * as T from 'three'
import type { Surfaces } from './terrain'

// Backlit hand-blown glass. The veil of soot along its collars, pinch near
// each spar and sheen from the convex body are local to each lantern.
export function lampGlass(t: Surfaces) {
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true })
  material.onBeforeCompile = (s) => {
    s.uniforms.tick = t.time
    s.uniforms.film = { value: t.weather }
    s.vertexShader =
      'varying vec2 glassCoord;varying vec3 glassNormal,glassEye;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
     glassCoord=uv;
     glassNormal=normalize(normalMatrix*normal);
     glassEye=-mvPosition.xyz;
   `,
      )
    s.fragmentShader =
      'varying vec2 glassCoord;varying vec3 glassNormal,glassEye;uniform float tick;uniform sampler2D film;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
     float h=glassCoord.y;
     vec2 pane=vec2(fract(glassCoord.x*6.),h);
     vec3 flecks=texture2D(film,vec2(glassCoord.x*2.,h*.61)).rgb;
     vec3 n=normalize(glassNormal+vec3(flecks.rg-.5,0.)*.13);
     vec3 ray=normalize(glassEye);
     float rim=pow(1.-min(1.,abs(dot(n,ray))),1.78);
     float flame=.96+.064*sin(6.4*tick)+.031*cos(8.93*tick+glassCoord.x*6.283);
     float soot=smoothstep(.21,.53,abs(h-.49)+.051*flecks.g);
     float rib=1.-smoothstep(.03,.12,min(pane.x,1.-pane.x));
     float glint=exp(-900.*pow(abs(pane.x-.154-.043*flecks.b),2.))*(1.-smoothstep(.18,.47,abs(h-.58)));
     float hot=1.-smoothstep(.0,.46,abs(h-.37-.043*sin(6.*tick))+.1*flecks.r);
     vec3 ember=mix(vec3(1.26,.227,.026),vec3(3.95,2.18,.57),hot);
     ember*=flame*(.82+.38*flecks.g)*(1.-.67*soot)*(1.-.33*rib);
     outgoingLight=mix(ember,vec3(.24,.097,.028),.83*rim);
     outgoingLight+=vec3(.87,1.,1.19)*(glint*.53+.11*rim);
     #include <opaque_fragment>
   `,
      )
  }
  return material
}

export function cloth(t: Surfaces) {
  const cloth = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.87 })
  cloth.onBeforeCompile = (s) => {
    s.uniforms.wind = t.time
    s.uniforms.flex = t.wind
    s.uniforms.weft = { value: t.weather }
    s.vertexShader =
      'varying vec2 textile;uniform float wind,flex;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    textile=uv;
    float f=uv.y*uv.y*min(1.22,flex);
    transformed.x+=f*sin(wind*1.61+position.x*.45+uv.y*5.)*.32;
    transformed.z+=f*cos(wind*1.24+uv.y*4.21+position.z*.61)*.26;
    transformed.y+=.037*f*sin(wind*3.053+uv.x*4.17+uv.y);
   `,
      )
    s.fragmentShader =
      'varying vec2 textile;uniform sampler2D weft;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
     vec3 dye=texture2D(weft,textile*.63).rgb;
     float stitch=sin(textile.x*357.)*cos(textile.y*639.);
     float detail=1.-smoothstep(.004,.018,fwidth(textile.x));
     float hem=abs(textile.x-.5);
     float aa=min(.02,fwidth(textile.x));
     float embroidery=1.-smoothstep(.006,.014+aa,abs(hem-.39));
     embroidery+=.69*(1.-smoothstep(.002,.005+aa,abs(hem-.436)));
     vec2 emblem=vec2(textile.x-.5,1.534*(textile.y-.415));
     float diamond=abs(emblem.x)+abs(emblem.y)*.75;
     float angle=atan(emblem.y+1e-6,emblem.x);
     float rays=length(emblem)-.044-.056*pow(abs(cos(4.*angle)),3.);
     float line=min(abs(diamond-.264),abs(diamond-.214)*1.6);
     embroidery+=1.-smoothstep(.005,.014+aa,line);
     embroidery+=1.-smoothstep(.0,.017+aa,rays);
     float studs=length(vec2(hem-.292,(fract(textile.y*11.)-.5)*.18));
     embroidery+=.74*(1.-smoothstep(.006,.017+aa,studs));
     float grime=smoothstep(.66,.91,textile.y)*dye.g;
     diffuseColor.rgb*=.74+detail*.124*stitch+dye.b*.26-.23*grime;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.438,.129)*(.74+.46*dye.g+.29*stitch*detail),min(1.,embroidery));
   `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          'normal=normalize(normal+vec3(.18*cos(textile.x*14.+textile.y*5.),.088*stitch*detail,.0));',
        )
  }
  return cloth
}

export function climber(t: Surfaces) {
  const m = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
  m.onBeforeCompile = (s) => {
    s.uniforms.hide = { value: t.weather }
    s.vertexShader =
      'varying vec2 blade;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nblade=uv;')
    s.fragmentShader =
      'uniform sampler2D hide;varying vec2 blade;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
     float across=abs(.5-blade.x);
     float width=max(.012,fwidth(blade.x));
     float line=1.-smoothstep(.002,.009+width,across);
     float veins=abs(fract(blade.y*5.-across*(1.35-.75*blade.y))-.5);
     line+=.42*(1.-smoothstep(.013,.069+width,veins));
     vec3 grain=texture2D(hide,blade*.32).rgb;
     diffuseColor.rgb*=.64+.69*grain.g;
     diffuseColor.rgb+=vec3(.124,.128,.031)*line*(1.-smoothstep(.06,.21,width));
   `,
      )
  }
  return m
}
