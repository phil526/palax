import * as T from 'three';
import { shared } from '../render/materials';
import { reliefTexture } from '../render/relief';

// Transparent geometry uses the depth buffer, but leaves Palax's packed outline/depth
// channel intact. Motion is continuous in world time, including when a sector is culled.
export function airMaterial(effect: 'cascade' | 'front' | 'vortex' | 'wash') {
  const shaders = {
    cascade: `
   float fall=uv.y;
   float grain=noise(vec2(uv.x*1.8,fall*.49-t*.32));
   float strand=noise(vec2(uv.x*6.,fall*.7-t*.42));
   float edge=abs(uv.x-.5)*2.+.25*grain;
   float mist=smoothstep(.66,1.,fall);
   alpha=(1.-smoothstep(.69,.97,edge))*(.66+.32*strand)*smoothstep(.0,.035,fall);
   col=mix(vec3(.075,.53,.61),vec3(.96,1.,.95),clamp(.63*grain+.46*strand+.58*mist+.14*sin(78.*uv.x+grain),0.,1.));
   col+=vec3(.28,.22,.13)*smoothstep(.62,.8,strand);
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
