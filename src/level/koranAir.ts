import * as T from 'three';
import { shared } from '../render/materials';
import { reliefTexture } from '../render/relief';

// Transparent geometry uses the depth buffer, but leaves Palax's packed outline/depth
// channel intact. Motion is continuous in world time, including when a sector is culled.
export function airMaterial(effect: 'mist' | 'sun' | 'sand' | 'cascade' | 'front' | 'vortex' | 'wash') {
  const shaders = {
    sun: `
   vec2 q=vec2(uv.x+.0015*wp.z,uv.y);
   float stripe=noise(vec2(q.x*.74-t*.012,.32+q.y*.014));
   float fine=noise(vec2(q.x*3.6+t*.016,.36+q.y*.018));
   float cloud=noise(q*.65+vec2(.044*t,.02*t));
   float fade=smoothstep(0.,.38,uv.y)*(1.-smoothstep(.75,1.,uv.y));
   fade*=smoothstep(0.,.22,uv.x)*(1.-smoothstep(.78,1.,uv.x));
   alpha=fade*smoothstep(34.,160.,dist)*(.07+.30*smoothstep(.34,.74,stripe)*fine)*cloud;
   col=vec3(1.,.81,.47);
   bloom=vec3(.42,.28,.15);
   `,
   mist: `
   vec2 v=uv*vec2(1.,.42);
   float curl=noise(v+vec2(wp.z*.001-.036*t,-t*.024));
   float grain=noise(v*2.65+curl*.13+vec2(-.11*t,.03*t));
   float r=length((uv-.5)*vec2(1.93,2.4));
   alpha=(1.-smoothstep(.12,1.,r+.45*(.5-grain)))*smoothstep(.14,.83,curl)*.56*smoothstep(12.,71.,dist);
   col=mix(vec3(.3,.63,.66),vec3(.94,1.,.96),grain);
   `,
   sand: `
   float billow=noise(uv*vec2(.87,.62)-vec2(t*.095,.038*t));
   float gust=noise(uv*vec2(2.,1.32)+billow*.21-vec2(.23*t,.016*t));
   float r=length((uv-.5)*vec2(2.,2.14));
   alpha=(1.-smoothstep(.17,1.,r+.48*(.5-gust)))*smoothstep(.17,.8,billow)*.62*smoothstep(24.,120.,dist);
   col=mix(vec3(.4,.14,.052),vec3(1.,.69,.38),gust);
   `,
    cascade: `
   float fall=uv.y;
   float threads=noise(vec2(uv.x*4.3,fall*.34-t*.38));
   float grain=noise(vec2(uv.x*1.8,fall*.49-t*.32));
   float strand=noise(vec2(uv.x*6.,fall*.7-t*.42));
   float edge=abs(uv.x-.5)*2.+.25*grain;
   float mist=smoothstep(.66,1.,fall);
   alpha=(1.-smoothstep(.69,.97,edge))*(.66+.32*strand)*smoothstep(.0,.035,fall);
   col=mix(vec3(.075,.53,.61),vec3(.96,1.,.95),clamp(.63*grain+.46*strand+.58*mist+.14*sin(78.*uv.x+grain),0.,1.));
   col*=.69+.46*threads;
   col+=vec3(.28,.22,.13)*smoothstep(.62,.8,strand);
   col=mix(col,vec3(.9,1.,1.),mist*.55);
   alpha*=.7+.3*smoothstep(.09,.62,threads);
   bloom=col*.15;
 `,
    front: `
   vec2 p=uv*vec2(4.8,1.45);
   float billow=noise(p+vec2(.026,-.094)*t);
   float curl=noise(p*2.3+vec2(billow*.28-t*.061,-.12*t));
   float sun=noise(p*6.+curl*.5+vec2(.091,-.2)*t);
   float h=uv.y-.31*billow-.18*curl-.04*sun;
   float rim=smoothstep(.47,.59,h);
   alpha=(1.-smoothstep(.54,.63,h))*smoothstep(18.,210.,abs(wp.z-cameraPosition.z));
   col=mix(vec3(.38,.16,.13),vec3(.91,.54,.27),.54*curl+.24*sun+.22*billow);
   col+=vec3(.34,.32,.22)*rim;
   col=mix(col,vec3(1.,.91,.74),uBolt);
 `,
    vortex: `
   float y=uv.y;
   float spin=noise(vec2(uv.x*2.-t*.57,y*3.+t*.24));
   float band=noise(vec2(uv.x-t*.41,y*8.-t*.34+spin*.19));
   float edge=abs(dot(normalize(cross(dFdx(wp),dFdy(wp))),normalize(cameraPosition-wp)));
   alpha=smoothstep(.0,.62,edge)*(.23+.48*spin+.16*band)*smoothstep(.0,.09,y)*(1.-smoothstep(.58,1.,y));
   col=mix(vec3(.27,.11,.09),vec3(.95,.58,.26),.54*band+.39*spin);
 `,
    wash: `
   float r=length(uv-.5)*2.;
   float grain=noise(uv*3.+t*.13);
   float d=r-.76+.12*(grain-.5);
   alpha=(1.-smoothstep(.01,.26,abs(d)))*(.34+.63*grain)*opacity;
   col=mix(vec3(.86,.46,.24),vec3(1.,.92,.72),grain);
   bloom=vec3(.9,.48,.2)*opacity*.33;
 `,
  };
  return new T.ShaderMaterial({
    uniforms: { ...shared, mapNoise: { value: reliefTexture() }, opacity: { value: 1 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    blending: T.CustomBlending,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    vertexShader: `varying vec2 tex;varying vec3 wp;uniform float uTime;
   void main(){tex=uv;vec3 p=position;
    ${effect === 'vortex' ? 'p.x+=sin(uv.y*7.+uTime)*uv.y*.14; p.z+=cos(uv.y*5.+uTime)*uv.y*.14;' : ''}
    wp=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader: `varying vec2 tex; varying vec3 wp;
    uniform sampler2D mapNoise;uniform float uTime,uBolt,uFogNear,uFogFar,opacity;uniform vec3 uFogCol;
    layout(location=1) out highp vec4 gGlow;
    float noise(vec2 p){return texture2D(mapNoise,p).r;}
    void main(){
      float dist=length(wp-cameraPosition);
      float fog=smoothstep(uFogNear,uFogFar,dist);
      float t=uTime,alpha;vec3 col,bloom=vec3(0.);vec2 uv=tex;
      ${shaders[effect]}
      gl_FragColor=vec4(mix(col,uFogCol,fog*.8),alpha*(1.-fog));
      gGlow=vec4(bloom,alpha*(1.-fog));
    }`,
  });
}
