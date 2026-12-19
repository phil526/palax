import {reliefTexture} from './relief';
import * as THREE from 'three';
import { VOX } from '../config';
import { C, hexToRgb } from '../palette';

// Uniforms shared by every material so fog, light and shadows stay in step.
// Screen-space sky light is sampled by direction so rolls and arena turns remain continuous.
const skies = ['koran','velta','draxis','nexus','lyria'].map(name => {
  const sky = new THREE.TextureLoader().load('./assets/palax/hd/' + name + '.webp');
  sky.wrapS = THREE.MirroredRepeatWrapping;
  return sky;
});
export const shared = {
  uHorizon: { value: skies[0] },
  uLight: { value: new THREE.Vector3(0.78, 0.6, -0.2).normalize() }, // a low sun over the pilot's left shoulder: long shadows across the canyon, and what faces the ship is lit
  uFogCol: { value: new THREE.Color(C.sandHi) },
  uFogNear: { value: 260 },
  uFogFar: { value: 1500 },
  uTime: { value: 0 },
  uHM: { value: null as THREE.Texture | null },
  uHMo: { value: new THREE.Vector4(0, 0, 1, 1) },
  uShip: { value: new THREE.Vector3(0, -9999, 0) },
  uStorm: { value: 0 },
  uRush: { value: 0 },
  // up to four moving lights (explosions, bolts, the bomb): xyz + radius, and colour
  uLP: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
  uLC: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
  uBolt: { value: 0 }, // lightning: lifts the fog and the sky for a frame or two
  // the look of the world being flown: rock colours and how they are laid, and the sky
  uRamp: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3()) },
  uStyle: { value: 0 },
  uSky: { value: [0, 1, 2].map(() => new THREE.Vector3()) },
  uSkyStyle: { value: 0 },
  uSun: { value: new THREE.Vector3() }, uHalo: { value: new THREE.Vector3() }, uCloud: { value: new THREE.Vector3() },
  uFar: { value: [0, 1].map(() => new THREE.Vector3()) },
  // 0.23 (G2): a depth picture of the ship, enemies and bosses as the sun sees them, for the shadows they cast
  uSM: { value: null as THREE.Texture | null }, uSMm: { value: new THREE.Matrix4() }, uSMon: { value: 0 },
  // 0.23 (G4): the mirror picture (the world seen from under the lake or the deck), and where the mirror lies
  uRefl: { value: null as THREE.Texture | null }, uReflOn: { value: 0 }, uReflY: { value: 0 }, uReflTer: { value: 0 },
  uClipY: { value: -1e9 }, // while the mirror picture is drawn, nothing below the mirror is
  uRes: { value: new THREE.Vector2(456, 248) },
  uSkyFar: { value: 0 }, // 0.23 (G5): how far down the route the ship is, so the far layers of the sky slide past
};

// Point every material at one world's colours.
export function setTheme(t: { ramp: number[]; style: number; sky: number[]; skyStyle: number; sun: number; halo: number; cloud: number; far: number[]; light: number[] }): void {
  const put = (v: THREE.Vector3, h: number) => { const c = hexToRgb(h); v.set(c[0], c[1], c[2]); };
  t.ramp.forEach((h, i) => put(shared.uRamp.value[i], h));
  t.sky.forEach((h, i) => put(shared.uSky.value[i], h));
  t.far.forEach((h, i) => put(shared.uFar.value[i], h));
  put(shared.uSun.value, t.sun); put(shared.uHalo.value, t.halo); put(shared.uCloud.value, t.cloud);
  shared.uHorizon.value = skies[t.skyStyle]; shared.uStyle.value = t.style; shared.uSkyStyle.value = t.skyStyle;
  shared.uLight.value.set(t.light[0], t.light[1], t.light[2]).normalize();
}

const COMMON = /* glsl */ `
uniform float uStyle; uniform vec3 uLight; uniform vec3 uFogCol; uniform float uFogNear; uniform float uFogFar;
uniform float uTime; uniform float uStorm;
uniform sampler2D uHM; uniform vec4 uHMo; uniform vec3 uShip;
uniform vec4 uLP[4]; uniform vec3 uLC[4]; uniform float uBolt;
uniform sampler2D uSM; uniform mat4 uSMm; uniform float uSMon;
uniform sampler2D uRefl; uniform float uReflOn; uniform float uReflY; uniform float uReflTer; uniform float uClipY; uniform vec2 uRes;
// 0.23 (G1, G3): a second picture drawn beside the first: what glows (rgb) and where the air is hot (a)
layout(location = 1) out highp vec4 gGlow;
float bayer4(vec2 p){
  int x = int(mod(p.x, 4.0)); int y = int(mod(p.y, 4.0));
  const float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
  return (m[x + y * 4] + 0.5) / 16.0;
}
// What the last pass needs to draw ink lines: how far away this surface is (in 126 steps on a log
// scale) and whether it belongs to something that is outlined, packed into the alpha channel.
float inkA(vec3 wp, float ink){
  float d = clamp(log2(1.0 + distance(wp, cameraPosition)) / 11.6, 0.0, 1.0);
  return (floor(d * 126.0 + 0.5) * 2.0 + ink) / 255.0;
}
float hash3(vec3 p){ p = fract(p * 0.3183099 + vec3(0.11, 0.23, 0.37)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float hash1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = hash3(vec3(i, 1.0)); float b = hash3(vec3(i + vec2(1., 0.), 1.0));
  float c = hash3(vec3(i + vec2(0., 1.), 1.0)); float d = hash3(vec3(i + vec2(1., 1.), 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float hAt(vec2 xz){ vec2 uv = (xz - uHMo.xy) / uHMo.zw; return texture2D(uHM, uv).r * 255.0 * ${VOX.toFixed(1)}; }
float terrainShadow(vec3 p){
  float occ=0.;
  for(int i=1;i<=12;i++){
    float t=float(i)*(9.+float(i)*1.5);
    vec3 q=p+uLight*t;
    float softness=2.+t*.046;
    occ=max(occ,smoothstep(-softness,softness,hAt(q.xz)-q.y-2.));
  }
  return occ;
}
float shipShadow(vec3 p){
  vec3 d = uShip - p; float t = dot(d, uLight); if (t < 3.0 || t > 260.0) return 0.0;
  vec3 c = d - uLight * t; return dot(c, c) < 26.0 ? 1.0 : 0.0;
}
// 0.23 (G2): is this point in the shadow of a ship, an enemy or a boss?
float castShadow(vec3 p){
  vec4 q = uSMm * vec4(p, 1.0);
  if (q.x < 0.002 || q.x > 0.998 || q.y < 0.002 || q.y > 0.998 || q.z > 1.0 || q.z < 0.0) return 0.0;
  float sum=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)
    sum+=step(texture2D(uSM,q.xy+vec2(float(x),float(y))/1024.).r,q.z-.002);
  return sum/9.;
}
// 0.23 (G4): the mirror picture at this pixel
vec3 mirrorAt(vec2 wobble){
  vec2 uv = gl_FragCoord.xy / uRes + wobble;
  return texture2D(uRefl, vec2(1.0 - uv.x, uv.y)).rgb;
}
// how much of the glow of something this far away is left
float glowFar(vec3 wp){ return 1.0 - 0.85 * clamp((distance(wp, cameraPosition) - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0); }
vec3 shadeVox(vec3 col, vec3 n, vec3 wp, float emi, float recvShip){
  float ndl = dot(n, uLight);
  float lit = ndl > 0.02 ? 1.0 : 0.0;
  if (lit > 0.5) {
    float s = terrainShadow(wp + n * 0.7);
    if (uSMon > 0.5 && (recvShip>.5 || distance(wp,uShip)>14.)) s = max(s, castShadow(wp + n * 0.9));
    else if (recvShip > 0.5) s = max(s, shipShadow(wp));
    lit = (1.0 - s)*smoothstep(.02,.35,ndl);
  }
  float lv = .54 + .19 * n.y + lit * (.08 + .38 * max(ndl,0.));
  vec3 c = col * lv;
  c *= mix(vec3(.77,.89,1.14),vec3(1.08,1.0,.92),lit);
  vec3 eye = normalize(cameraPosition-wp);
  float spec = pow(max(dot(n, normalize(eye+uLight)),0.),28.);
  c += vec3(1.,.91,.77)*spec*lit*mix(.32,.065,recvShip);
  if(uStyle<.5){
    // Project the passing clouds onto the ground and the aircraft together.
    vec2 p = wp.xz + wp.y * vec2(1.23,-.33) + uTime * vec2(9.,3.);
    float canopy = smoothstep(.38,.71,vnoise(p*.004));
    c *= mix(vec3(.67,.77,.92),vec3(1.09,1.04,.99),canopy);
    c += col * uBolt * .56;
  }
  return mix(c, col, emi);
}
// Light thrown on a surface by explosions, bolts and the bomb.
vec3 glow(vec3 wp, vec3 n){
  vec3 a = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    float r = uLP[i].w; if (r <= 0.0) continue;
    vec3 d = uLP[i].xyz - wp; float l2 = dot(d, d); if (l2 > r * r) continue;
    float l = sqrt(l2), k = 1.0 - l / r;
    a += uLC[i] * k * k * (0.35 + 0.65 * max(dot(n, d / max(l, 0.001)), 0.0));
  }
  return a;
}
vec3 applyFog(vec3 c, vec3 wp, float amount){
  float d = distance(wp, cameraPosition);
  float f=clamp((d-.29*uFogNear)/(uFogFar-.29*uFogNear),0.,1.);
  if (uStorm > 0.01) {
    float n = vnoise(wp.xz * 0.012 + vec2(uTime * 0.35, uTime * 0.12)) + 0.5 * vnoise(wp.xy * 0.03 - vec2(uTime * 0.6, 0.0));
    f = clamp(f + uStorm * (n - 0.7) * 0.45 * smoothstep(20.0, 160.0, d), 0.0, 1.0);
  }
  if(uStyle<.5 && d>48. && wp.z<8900.){
    // Integrate the lit gaps along the eye ray. The end of each ray is the visible surface.
    float light=0.;
    for(int i=0;i<5;i++){
      vec3 p=mix(cameraPosition,wp,(float(i)+.5)*.2);
      float k=p.x+p.y*1.24+p.z*.29+uTime*3.;
      float beam=sin(k*.041)+.35*sin(k*.129)+.23*sin(k*.204);
      light+=smoothstep(.78,1.46,beam);
    }
    c+=vec3(1.,.77,.43)*light*.055*smoothstep(48.,370.,d)*(1.-uStorm);
  }
  f=mix(f,smoothstep(.06,1.,f),.42);
  return mix(c, mix(uFogCol, vec3(0.95, 0.94, 0.87), uBolt), clamp(f * amount, 0.0, 1.0));
}
`;

const VOX_VERT = /* glsl */ `
#if defined(SALVAGE) || defined(FLEET)
varying vec3 vPlate;
#endif
attribute float aEmi;
varying vec3 vCol; varying vec3 vN; varying vec3 vW; varying float vEmi; varying vec2 vEdge;
void main(){
  vec3 c = vec3(1.0);
  #ifdef USE_COLOR
  c *= color.rgb;
  #endif
  #ifdef USE_INSTANCING_COLOR
  c *= instanceColor.rgb;
  #endif
  vec4 wp = vec4(position, 1.0);
  vec3 n = normal;
  #ifdef USE_INSTANCING
  wp = instanceMatrix * wp; n = mat3(instanceMatrix) * n;
  #endif
  wp = modelMatrix * wp;
  vN = normalize(mat3(modelMatrix) * n);
  #if defined(SALVAGE) || defined(FLEET)
  vPlate=position;
  #endif
  vW = wp.xyz; vCol = c; vEmi = aEmi; vEdge = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const VOX_FRAG = /* glsl */ `
${COMMON}
#ifdef SUNLANCE
uniform sampler2D uLivery;
#endif
#if defined(SUNLANCE) || defined(SALVAGE) || defined(FLEET)
uniform sampler2D uHorizon;
#endif
#if defined(SALVAGE) || defined(FLEET)
varying vec3 vPlate;
uniform sampler2D uWear;
#endif
#ifdef LANDSCAPE
uniform sampler2D uRelief;
#endif
uniform float uFlash; uniform vec3 uFlashCol; uniform float uUnlit; uniform float uDither; uniform float uFogAmt; uniform float uRim; uniform float uInk; uniform float uGlowAmt; uniform float uHeat; uniform vec4 uUnder;
varying vec3 vCol; varying vec3 vN; varying vec3 vW; varying float vEmi; varying vec2 vEdge;
void main(){
  if (uDither < 0.999 && bayer4(gl_FragCoord.xy) > uDither) discard;
  if (vW.y < uClipY) discard;
  vec3 n = normalize(vN);
  if(dot(n,cameraPosition-vW)<0.)n=-n;
  float emi = max(vEmi, uUnlit);
  vec3 paint=vCol;
  #ifdef FLEET
  // Lock the grain and the angled panel joints to the local fuselage.
  vec2 panel=vec2(abs(vPlate.x)+.19*vPlate.y,vPlate.z-.34*vPlate.y);
  vec4 patina=texture2D(uWear,panel*vec2(.172,.057));
  vec2 grid=vec2(panel.x*.52+.08*panel.y,(panel.y+.41*panel.x)*.35);
  vec2 gap=abs(fract(grid)-.5);
  vec2 filterWidth=max(fwidth(grid),vec2(.0001));
  vec2 joint=(1.-smoothstep(vec2(.001),.009+filterWidth,gap))*.017/(.017+filterWidth);
  float weather=(1.-step(.96,vEdge.x))*(1.-emi);
  float scuff=smoothstep(.68,.93,patina.r)*smoothstep(.3,.81,patina.a);
  float shells=max(joint.x,joint.y);
  float dotLine=length((gap-vec2(.038,.043))*vec2(1.,.67));
  float bolt=(1.-smoothstep(.008,.019+filterWidth.x,dotLine))*.017/(filterWidth.x+.017);
  paint*=1.+weather*(.31*(patina.r-.58)-.72*shells-.82*bolt);
  paint=mix(paint,vec3(.59,.54,.47),.44*weather*scuff);
  n=normalize(n+(patina.gba-.5)*weather*.049);
  #endif
  #ifdef SALVAGE
  // Lines of fasteners, windblown grit and chips, locked to each moving part.
  vec2 p = vPlate.xy + vec2(.66,.39)*vPlate.z;
  vec4 wear = texture2D(uWear,p*.038);
  float stains=texture2D(uWear,p*vec2(.008,.05)).r;
  vec2 uv = vEdge*vec2(10.,5.);
  vec2 d=abs(fract(uv)-.5);
  vec2 fw=max(fwidth(uv),vec2(.001));
  float seam=max(smoothstep(.497-fw.x,.50,d.x)*.015/fw.x,smoothstep(.497-fw.y,.50,d.y)*.014/fw.y);
  float rivet=1.-smoothstep(.012,.02+fw.y,length(d-vec2(.445)));
  paint*=clamp(.68+.34*wear.r+.28*stains,.58,1.1);
  paint*=1.-(1.-emi)*(.45*min(1.,seam)+.66*rivet);
  paint=mix(paint,vec3(.42,.34,.25),smoothstep(.77,.94,wear.r)*.46*(1.-emi));
  n=normalize(n+vec3(wear.gb-.5,wear.a-.5)*.09);
  #endif
  #ifdef SUNLANCE
  vec4 detail=texture2D(uLivery,vec2(vEdge.x-2.,vEdge.y));
  paint=mix(paint,detail.rgb,step(1.5,vEdge.x)*detail.a);
  #endif
  #ifdef LANDSCAPE
  vec3 weight=n*n;
  vec4 face=texture2D(uRelief,vW.zy*vec2(.018,.035))*weight.x+
            texture2D(uRelief,vW.xz*.028)*weight.y+
            texture2D(uRelief,vW.xy*vec2(.018,.035))*weight.z;
  vec2 plane=vec2(vW.x+.83*vW.z,vW.y+face.r*1.7+sin(vW.z*.065)*2.);
  float bedding=texture2D(uRelief,plane*vec2(.002,.028)).r;
  float weather=texture2D(uRelief,plane*vec2(.042,.006)).r;
  float fade=1.-smoothstep(300.,880.,distance(vW,cameraPosition));
  n=normalize(n+(face.gba-.5)*vec3(.49,.45,.22)*fade);
  float k=.52+.48*face.r+.27*weather;
  if(uStyle<.5)k*=.63+.59*bedding+.12*smoothstep(.33,.49,bedding);
  if(uStyle>2.5&&uStyle<3.5)k=mix(k,1.,.72);
  paint*=mix(k,1.,emi);
  vec3 col=shadeVox(paint,n,vW,emi,1.);
  #else
  vec3 col=shadeVox(paint,n,vW,emi,0.);
  #endif
  // rim light: faces seen edge-on catch the low sun
  vec3 vd = normalize(cameraPosition - vW);
  float rim = 1.0 - abs(dot(n, vd)); rim = rim * rim * rim * uRim * (1.0 - emi) * (0.4 + 0.6 * max(dot(n, uLight), 0.0));
  col += vec3(1.0, 0.86, 0.6) * rim * 0.5;
  col += vCol * glow(vW, n) * (1.0 - emi) + glow(vW, n) * 0.12 * (1.0 - emi);
  // 0.24 (S5): faces turned to the ground pick up its light (lava, ice, a lit deck)
  col += uUnder.rgb * uUnder.a * (max(-n.y, 0.0) + (1.0 - abs(n.y)) * 0.22) * (1.0 - emi);
  float gloss = pow(max(0.,1.-abs(dot(n,vd))),3.);
  vec3 reflection=reflect(-vd,n);
  float sky=smoothstep(-.25,.5,reflection.y);
  #ifndef LANDSCAPE
  col += (1.-emi)*(.13*gloss+vec3(.05,.07,.11)*sky);
  #endif
  #if defined(SUNLANCE) || defined(SALVAGE) || defined(FLEET)
  vec2 env=vec2(.5-atan(reflection.x,reflection.z)/3.14159,.355+asin(clamp(reflection.y,-1.,1.))*.93);
  vec3 skyLight=textureLod(uHorizon,env,4.).rgb;
  float metal=1.-smoothstep(.22,.8,paint.r);
  col=col*(.86-.08*metal)+(.085+.18*gloss+.13*metal)*skyLight*(1.-emi);
  #endif
  #ifdef FLEET
  // Reflections change with the canyon skyline, bank angle and paint finish.
  float glassMask=step(.96,vEdge.x);
  vec3 clearcoat=textureLod(uHorizon,env,mix(3.,.7,glassMask)).rgb;
  float hot=max(dot(reflection,uLight),0.);
  vec3 glint=vec3(1.,.87,.69)*(pow(hot,94.)*.58+pow(hot,15.)*.115);
  col=mix(col,col*.89+clearcoat*(.021+.24*vEdge.y)+glint,1.-emi);
  col=mix(col,paint*.63+clearcoat*(.45+.43*gloss)+glint*1.24,glassMask);
  col+=vCol*emi*(.28+.19*sin(9.*uTime+dot(vW,vec3(.063))));
  #endif
  #ifdef SALVAGE
  col*=mix(.78,1.,smoothstep(-.12,.65,n.y)+emi*.22);
  float spec = max(0., dot(reflection,uLight));
  col += (1.-emi)*(vec3(1.,.81,.52)*(.21*pow(spec,12.)+.78*pow(spec,82.)) + skyLight*.15*gloss);
  #endif
  col = mix(col, uFlashCol, uFlash);
  col = applyFog(col, vW, mix(uFogAmt, uFogAmt * 0.55, emi));
  gl_FragColor = vec4(col, inkA(vW, uInk));
  gGlow = vec4((vCol * emi * uGlowAmt + uFlashCol * uFlash * 0.5) * glowFar(vW), uHeat);
}`;

export interface VoxMatOpts { unlit?: boolean; fogAmt?: number; rim?: number; ink?: boolean; glow?: number; heat?: number } // glow: how much of its lit colour spills as a halo (0.23); heat: the air above it shimmers // ink: ships, enemies and bosses get a dark outline

// Material for box-built models. Each call gets its own flash/dither uniforms.
export function voxMaterial(o: VoxMatOpts = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uFlash: { value: 0 },
      uFlashCol: { value: new THREE.Color(0xffffff) },
      uUnlit: { value: o.unlit ? 1 : 0 },
      uDither: { value: 1 },
      uFogAmt: { value: o.fogAmt ?? 1 },
      uRim: { value: o.rim ?? 1 },
      uInk: { value: o.ink ? 1 : 0 },
      uGlowAmt: { value: o.glow ?? 1 },
      uHeat: { value: o.heat ?? 0 },
      uUnder: { value: new THREE.Vector4(0, 0, 0, 0) },
    },
    vertexShader: VOX_VERT,
    fragmentShader: VOX_FRAG,
    vertexColors: true,
  });
}

// Camera-facing particles keep the simulation's per-instance lifetimes and trajectories.
export function particleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared }, transparent:true, depthWrite:false,
    vertexShader: /* glsl */ `
      attribute float aAlpha; attribute float aGlow;
      varying vec3 vCol; varying vec3 vW; varying float vA; varying float vG; varying vec2 vDisk;
      void main(){
        vec4 wp = modelMatrix * instanceMatrix[3];
        vW = wp.xyz; vCol = instanceColor.rgb; vA = aAlpha; vG = aGlow;
        vDisk = position.xy*2.;
        vec4 eye = viewMatrix * wp;
        eye.xy += position.xy*length(instanceMatrix[0].xyz)*(1.68+1.2*aGlow);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec3 vCol; varying vec3 vW; varying float vA; varying float vG; varying vec2 vDisk;
      void main(){
        float r = dot(vDisk,vDisk);
        if (r>=1. || vW.y < uClipY) discard;
        float alpha=pow(1.-r,2.6)*vA;
        vec3 c=applyFog(vCol,vW,.55);
        gl_FragColor = vec4(c+vG*.39*pow(1.-r,9.),alpha);
        gGlow=vec4(c*vG*glowFar(vW),alpha*.78);
      }`,
  });
}

// Continuous material layers in world space. UV stores the distance to the
// valley centreline and floor for Koran's shallow stream.
export function terrainMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uRelief:{value:reliefTexture()} },
    vertexShader: `
      varying vec3 vN,vW;
      varying vec2 vBank;
      void main(){
        vN=mat3(modelMatrix)*normal;
        vBank=uv;
        vW=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
    fragmentShader: `
      ${COMMON}
      uniform vec3 uRamp[6]; uniform sampler2D uHorizon;
      uniform sampler2D uRelief;
      varying vec3 vN,vW;
      varying vec2 vBank;
      void main(){
        if (vW.y < uClipY) discard;
        vec3 n=normalize(vN);
        vec2 q=vW.xz;
        float broad=vnoise(q*.018), grain=vnoise(q*.15);
        vec2 wall=vec2(vW.x+vW.z*.83,vW.y+8.*broad+1.4*grain);
        float fine=vnoise(wall*vec2(.13,.42));
        float bed=vnoise(wall*vec2(.018,.105));
        float dust=.65*broad+.23*grain+.12*fine;
        float topMix=smoothstep(.46,.91,n.y+.21*(dust-.5));
        // Project into both cliff planes, blending toward the ground on ledges.
        vec3 weights=n*n; weights*=weights; weights/=dot(weights,vec3(1.));
        vec4 rockX=texture2D(uRelief,vW.zy*vec2(.009,.018));
        vec4 rockZ=texture2D(uRelief,vW.xy*vec2(.009,.018));
        vec4 flatMap=texture2D(uRelief,q*.016);
        vec4 field=rockX*weights.x+rockZ*weights.z+flatMap*weights.y;
        float chip=field.r-.5;
        vec3 bump=weights.x*vec3(0.,rockX.b-.5,rockX.g-.5)
                 +weights.z*vec3(rockZ.g-.5,rockZ.b-.5,0.)
                 +weights.y*vec3(flatMap.g-.5,0.,flatMap.b-.5);
        float emi=0.;
        vec3 base;
        if(uStyle<.5){
          float layer=.36*bed+.21*fine+.23*broad+.2*vnoise(wall*vec2(.03,.024));
          vec3 sandstone=mix(vec3(.18,.074,.063),vec3(.95,.5,.27),smoothstep(.1,.87,layer));
          sandstone*=.89+.13*smoothstep(.1,.65,bed)+.045*sin(wall.y*1.4)+.12*vnoise(wall*.92);
          vec3 sand=mix(vec3(.55,.235,.15),vec3(1.,.735,.49),dust);
          // Tapered beds and bands of dark varnish across eroded rock.
          float layerY=wall.y+chip*1.36;
          float band=texture2D(uRelief,vec2(wall.x*.0018,layerY*.019)).r;
          float seam=1.-smoothstep(.015,.085,abs(fract(layerY*.087+.18*bed)-.46));
          float cuts=texture2D(uRelief,vec2(wall.x*.043,layerY*.0032)).r;
          sandstone*=.78+.41*band+.39*chip-.18*seam+.15*cuts;
          float fissure=abs(fract(wall.x*.031+.07*cuts+.08*bed+.012*grain)-.5);
          sandstone*=1.-.43*(1.-smoothstep(.006,.028,fissure))*smoothstep(.29,.6,chip);
          sandstone+=vec3(.136,.081,.043)*smoothstep(.71,.85,band);
          float grit=texture2D(uRelief,q*.072+flatMap.gb*.036).r;
          float wind=sin(vW.z*1.7+vW.x*.46+flatMap.r*7.+grain*.9);
          sand*=.71+.27*flatMap.r+.29*grit+.047*wind*(1.-smoothstep(60.,310.,distance(vW,cameraPosition)));
          // Dark mineral stains below the rim, damp moss and sand at water level.
          float grooves=smoothstep(.23,.72,texture2D(uRelief,vec2(wall.x*.016+bed*.012,wall.y*.002)).r);
          sandstone*=mix(vec3(.55,.47,.48),vec3(1.,.92,.89),grooves);
          float damp=(1.-smoothstep(4.,89.,vBank.y+24.*chip))*smoothstep(120.,330.,vW.z)*(1.-smoothstep(7130.,7700.,vW.z));
          float scrub=smoothstep(.36,.76,field.r*.56+.35*broad+grain*.21+.12*cuts)*damp;
          sandstone=mix(sandstone,vec3(.08,.143,.044)*(1.+grain),scrub*.8);
          base=mix(sandstone,sand,topMix);
          if(vBank.y<18.){
            float bank=abs(vBank.x+6.*sin(vW.z*.027)+3.*grain)-(41.+16.*broad);
            float roots=damp*(1.-smoothstep(8.,55.,bank+chip*17.));
            vec3 earth=mix(vec3(.025,.049,.018),vec3(.22,.26,.042),smoothstep(.28,.81,grain*.5+field.r*.6));
            base=mix(base,earth,roots*(.66+.32*broad));
            base*=mix(vec3(.41,.63,.65),vec3(1.),smoothstep(-1.,8.,bank+chip*4.));
          }
        }else if(uStyle<1.5){
          float moss=smoothstep(.35,.76,n.y+.63*(broad-.5)+.35*(fine-.5));
          float canopy=texture2D(uRelief,q*.005).r;
          moss=smoothstep(.12,.85,moss+chip*.9);
          base=mix(mix(uRamp[0],uRamp[2],dust),mix(vec3(.045,.22,.154),uRamp[5],clamp(dust+chip*.31,0.,1.)),moss);
          base*=.69+.47*canopy+.21*chip;
          base+=vec3(.22,.25,.04)*smoothstep(.66,.91,field.r)*moss;
        }else if(uStyle<2.5){
          base=mix(uRamp[0],uRamp[3],dust*(.55+.45*topMix));
          base*=.7+.65*field.r;
          float crack=abs(vnoise(vec2(wall.x,vW.y+vW.z)*.047+grain*.09+chip*.074)-.5);
          base+=vec3(.28,.044,.01)*(1.-smoothstep(.01,.085,crack));
          emi=(1.-smoothstep(.004,.032,crack))*smoothstep(.27,.74,broad);
          base=mix(base,mix(uRamp[4],uRamp[5],emi),sqrt(emi));
        }else if(uStyle<3.5){
          vec2 panel=mix(vec2(wall.x,vW.y),q,topMix)/vec2(23.,12.);
          float seed=hash3(vec3(floor(panel),.3));
          vec2 edge=abs(fract(panel)-.5);
          base=mix(uRamp[1],uRamp[3],seed)*(.7+.3*topMix);
          base*=1.-.48*smoothstep(.456,.49,max(edge.x,edge.y));
          emi=step(.81,seed)*(1.-smoothstep(.03,.07,edge.y))*(1.-smoothstep(.23,.29,edge.x));
          // Machined deck edges, recessed cooling grates and runway strobes.
          float trim=1.-smoothstep(.005,.026,abs(edge.x-.383));
          float grate=(1.-smoothstep(.18,.23,edge.x))*(1.-smoothstep(.18,.25,edge.y))*step(seed,.21);
          base*=1.+.14*chip+.42*trim-grate*(.42+.26*sin(panel.x*141.));
          vec2 lane=abs(fract(q/vec2(116.,32.))-.5);
          float strobe=(1.-smoothstep(.005,.014,lane.x))*(1.-smoothstep(.27,.33,lane.y))*topMix;
          emi=max(emi,strobe);
          base=mix(base,seed>.94?uRamp[4]:uRamp[5],emi);
        }else{
          float frost=smoothstep(.23,.83,topMix+.55*chip);
          base=mix(mix(uRamp[0],uRamp[3],.6*bed+.4*dust+.48*chip),mix(uRamp[4],uRamp[5],dust),frost);
          float vein=1.-smoothstep(.003,.028,abs(texture2D(uRelief,q*.004+field.gb*.006).r-.39));
          base+=vec3(.26,.37,.51)*vein*(1.-.86*frost);
          base*=.91+.16*field.r;
        }
        float nearby=1.-smoothstep(220.,870.,distance(vW,cameraPosition));
        float relief=uStyle>2.5&&uStyle<3.5?.04:mix(.57,.24,topMix);
        n=normalize(n+bump*nearby*relief);
        vec3 col=shadeVox(base,n,vW,emi,1.);
        if(uStyle>3.5) col+=vec3(.5,.75,1.)*nearby*pow(max(0.,dot(n,normalize(uLight+normalize(cameraPosition-vW)))),48.);
        if(uStyle<2.5 || uStyle>3.5) col*=.94+.12*field.r;
        if(uStyle<.5 && vW.z>80. && vW.z<7800.){
          float bank=abs(vBank.x+6.*sin(vW.z*.027)+3.*grain)-(41.+16.*broad);
          float water=(1.-smoothstep(-.4,1.4,bank))*(1.-smoothstep(14.,24.,vBank.y))*topMix;
          water*=smoothstep(80.,230.,vW.z)*(1.-smoothstep(7550.,7800.,vW.z));
          vec3 view=normalize(cameraPosition-vW);
          vec4 eddy=texture2D(uRelief,q*vec2(.012,.048)+vec2(.003,-.062)*uTime);
          float wave=mix(eddy.r,vnoise(q*vec2(.23,.86)+vec2(.2,-.75)*uTime),.66);
          float ripple=vnoise(q*vec2(.07,.35)-vec2(.23,.65)*uTime);
          float shine=pow(max(0.,1.-abs(view.x-.15+.26*(ripple-.5))),6.);
          vec3 current=mix(vec3(.005,.072,.103),vec3(.046,.48,.41),.46*ripple+.28*wave+.26*smoothstep(-26.,0.,bank));
          current+=vec3(1.,.84,.52)*shine*(.06+.83*smoothstep(.56,.83,.6*wave+.4*ripple));
          current+=vec3(.38,.53,.49)*smoothstep(-4.,.4,bank+eddy.r*2.)*wave;
          current*=.69+.43*eddy.r+.2*flatMap.r;
          current+=vec3(.76,.92,.93)*smoothstep(.76,.93,eddy.b)*nearby*shine;
          vec3 reflected=reflect(-view,normalize(vec3((wave-.5)*.24,1.,(ripple-.5)*.27)));
          vec2 sky=vec2(.5-atan(reflected.x,reflected.z)/3.141593,.355+asin(clamp(reflected.y,-1.,1.))*.93);
          current=mix(current,texture2D(uHorizon,sky).rgb,.33*pow(1.-abs(view.y),2.));
          float rapids=smoothstep(.57,.84,broad+.18*sin(q.y*.105+.8*grain));
          float foam=smoothstep(.56,.77,eddy.r*.52+wave*.48+.16*rapids);
          vec2 wake=uShip.xz-q;
          float wakeLine=abs(abs(wake.x)-.34*wake.y-3.);
          float trail=(1.-smoothstep(4.,35.,abs(uShip.y-vW.y)))*(1.-smoothstep(5.,13.,wakeLine))*
                      smoothstep(-3.,6.,wake.y)*(1.-smoothstep(20.,82.,wake.y));
          // Reflected light is strongest along the length of the river. Tree cover
          // interrupts it near the banks. Small intersecting ripples catch the sun.
          float shadows=smoothstep(-33.,2.,bank+9.*ripple)*smoothstep(.26,.64,broad+.23*chip);
          float rippleMask=smoothstep(.54,.83,abs(eddy.b-.47)+.46*wave);
          current*=mix(vec3(1.),vec3(.32,.54,.5),shadows);
          current+=vec3(1.,.88,.49)*rippleMask*shine*nearby*(1.-shadows);
          current+=vec3(.012,.057,.044)*(1.-shadows);
          current=mix(current,vec3(.84,1.,.99),clamp(foam*(.75*rapids+smoothstep(-9.,0.,bank))+
                      trail*(.32+wave)+.52*smoothstep(-3.,1.,bank+wave*2.),0.,.98));
          col=mix(col,current,water);
        }
        vec3 gl=glow(vW,n); col+=base*gl+gl*.1;
        if(uReflOn>.5 && uReflTer>.5 && n.y>.85 && emi<.5 && abs(vW.y-uReflY)<(uStyle>3.5?3.2:7.)){
          float fade=1.-smoothstep(260.,520.,distance(vW,cameraPosition));
          vec3 m=mirrorAt(vec2(0.));
          if(uStyle>3.5) col=mix(col,m,.5*fade);
          else col+=max(m-.1,0.)*.45*fade;
        }
        col = applyFog(col, vW, 1.0 - emi * 0.35);
        gl_FragColor = vec4(col, inkA(vW, 0.0));
        gGlow = vec4(base * emi * 0.7 * glowFar(vW), 0.0);
      }`,
  });
}

// A river down the route: two colours sliding past each other. Lava glows through the fog.
export function liquidMaterial(a: number, b: number, glow: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uGlow: { value: glow } },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform vec3 uA; uniform vec3 uB; uniform float uGlow;
      varying vec3 vW;
      void main(){
        if (vW.y < uClipY) discard;
        vec2 q = vW.xz / 3.0;
        float f = vnoise(vec2(q.x * 0.21, q.y * 0.07 - uTime * 0.5)) + 0.5 * vnoise(vec2(q.x * 0.5 + 4.0, q.y * 0.19 - uTime * 0.9));
        vec3 col = mix(uA,uB,smoothstep(.44,1.15,f));
        float ripples=vnoise(vW.xz*vec2(.44,1.72)+vec2(.15,.86)*uTime);
        col+=vec3(1.,.86,.59)*smoothstep(1.13,1.52,f+.35*ripples)*.53;
        if (uGlow < 0.5) { col = shadeVox(col, vec3(0.0, 1.0, 0.0), vW, 0.0, 1.0); vec3 gl = glow(vW, vec3(0.0, 1.0, 0.0)); col += col * gl + gl * 0.15; }
        // 0.23 (G4): still water and ice mirror what is above them, broken a little by the ripples
        if (uReflOn > 0.5 && uGlow < 0.5 && abs(vW.y - uReflY) < 14.0) {
          float k = (f > 0.86 ? 0.38 : 0.58) * (1.0 - smoothstep(300.0, 620.0, distance(vW, cameraPosition)));
          col = mix(col, mirrorAt(vec2((f - 0.8) * 0.012, 0.0)), k);
        }
        col = applyFog(col, vW, 1.0 - uGlow * 0.5);
        gl_FragColor = vec4(col, inkA(vW, 0.0));
        gGlow = vec4(col * uGlow * 0.8 * glowFar(vW), uGlow > 0.5 ? 1.0 : 0.0);
      }`,
  });
}

// The panorama tracks camera direction, including rolls and arena turns.
export function skyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uInvProj: { value: new THREE.Matrix4() },
      uCamWorld: { value: new THREE.Matrix4() },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform mat4 uInvProj; uniform mat4 uCamWorld; varying vec3 vDir;
      void main(){
        vec4 p = vec4(position.xy, 1.0, 1.0);
        vec4 v = uInvProj * p; vDir = mat3(uCamWorld) * (v.xyz / v.w);
        gl_Position = vec4(position.xy, 0.9999, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform sampler2D uHorizon; uniform vec3 uSky[3]; uniform float uSkyStyle; uniform vec3 uSun; uniform vec3 uHalo; uniform vec3 uCloud; uniform vec3 uFar[2]; uniform float uSkyFar;
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float az0=atan(d.x,d.z);
        vec3 zen=uSky[0];
        vec2 skyUV = vec2(.5 - az0 / 3.141593, .355 + asin(clamp(d.y,-1.,1.)) * .93);
        if (uStyle<.5) {
          float breeze=smoothstep(.03,.48,d.y);
          skyUV.x+=breeze*(.021*sin(uTime*.054)+.003*sin(skyUV.y*34.+uTime*.136));
        }
        vec3 panorama = texture2D(uHorizon, skyUV).rgb;
        panorama = mix(panorama,zen,smoothstep(.88,1.1,skyUV.y));
        vec3 col = mix(uFogCol, panorama, smoothstep(-.19,.048,d.y));
        col = mix(col, uFogCol, clamp(uStorm * .9, 0.0, 1.0));
        col = mix(col, vec3(0.95, 0.94, 0.87), uBolt*.78);
        gl_FragColor = vec4(col, 1.0);
        gGlow = vec4(max(col - .90, 0.), 0.0);
      }`,
  });
}

// One flat colour, nothing else (backdrops): it leaves the glow picture black.
export function flatMaterial(colour: number, side: THREE.Side = THREE.FrontSide): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(colour) } }, side, depthWrite: false,
    vertexShader: `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uCol; layout(location = 1) out highp vec4 gGlow; void main(){ gl_FragColor = vec4(uCol, 0.0); gGlow = vec4(0.0); }`,
  });
}

// Final pass: ordered dither, then snap to the level palette.
export function postMaterial(palette: number[]): THREE.ShaderMaterial {
  const pal = palette.map(hexToRgb);
  const n = pal.length;
  return new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: null },
      uSunScreen: { value: new THREE.Vector3() }, uRush: shared.uRush,
      uPal: { value: pal.map((c) => new THREE.Vector3(c[0], c[1], c[2])) },
      uSpread: { value: 0.035 }, // lighter dithering now that each world has 48 colours to land on
      uTint: { value: new THREE.Vector4(0, 0, 0, 0) },
      uMul: { value: new THREE.Vector3(1, 1, 1) },
      uAdd: { value: new THREE.Vector3(0, 0, 0) },
      uSat: { value: 1 },
      uPx: { value: new THREE.Vector2(1 / 456, 1 / 248) },
      uInk: { value: 1 },
      uInkCol: { value: new THREE.Color(C.navy) },
      uRaw: { value: 0 }, // developer: show the picture before it is snapped to the palette
      // 0.23: the glow picture (G1) and its heat (G3), rings pushed through the picture by big blasts (G3), impact frames (G8)
      tGlow: { value: null as THREE.Texture | null }, uGlowOn: { value: 0 }, uGlowK: { value: 0.95 }, uTime: { value: 0 }, uAspect: { value: 456 / 248 },
      uWave: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) },
      uImp: { value: new THREE.Vector4(0, 0, 0, 0) },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tScene; uniform vec3 uPal[${n}]; uniform float uSpread; uniform vec4 uTint; uniform vec3 uMul; uniform vec3 uAdd; uniform float uSat; varying vec2 vUv;
      uniform vec2 uPx; uniform float uInk; uniform vec3 uInkCol; uniform float uRaw;
      uniform vec3 uSunScreen; uniform float uRush; uniform sampler2D tGlow; uniform float uGlowOn; uniform float uGlowK; uniform float uTime; uniform float uAspect; uniform vec4 uWave[4]; uniform vec4 uImp;
      vec2 uvS;
      // 1 where the pixel next door belongs to an outlined ship that stands clearly nearer than
      // this pixel does (fading out far away, where a line would only be noise)
      float inkFrom(vec2 o, float dP){
        float n = floor(texture2D(tScene, uvS + o * uPx).a * 255.0 + 0.5), dN = floor(n * 0.5);
        return (n - dN * 2.0 > 0.5 && dP - dN >= 2.0) ? 1.0 - smoothstep(104.0, 118.0, dN) : 0.0;
      }
      float bayer4(vec2 p){
        int x = int(mod(p.x, 4.0)); int y = int(mod(p.y, 4.0));
        const float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
        return (m[x + y * 4] + 0.5) / 16.0;
      }
      // the glow picture, read in blocks of two pixels
      vec3 glowAt(vec2 uv, vec2 o){ return texture2D(tGlow, uv + o * uPx * 1.12).rgb; }
      void main(){
        vec2 uv = vUv; float ring = 0.0;
        // G3: a ring pushed outward through the picture by a big blast bends what is behind it
        for (int i = 0; i < 4; i++) {
          if (uWave[i].w <= 0.0) continue;
          vec2 d = (vUv - uWave[i].xy) * vec2(uAspect, 1.0); float l = length(d);
          float k = (l - uWave[i].z) / (0.03 + uWave[i].z * 0.12);
          if (abs(k) < 1.0 && l > 0.001) { float e = (1.0 - k * k) * uWave[i].w; uv -= d / l / vec2(uAspect, 1.0) * e * 0.034; ring += e; }
        }
        // G3: the air over anything hot shimmers: heat is read from the pixels below this one
        if (uGlowOn > 0.5) {
          float heat = 0.0;
          for (int j = 0; j < 5; j++) heat = max(heat, texture2D(tGlow, uv - vec2(0.0, float(j) * 3.0 * uPx.y)).a * (1.0 - float(j) * 0.2));
          if (heat > 0.02) {
            float rows = uv.y*44.;
            uv.x += sin(rows * 1.3 + uTime * 13.0) * uPx.x * 1.15 * heat;
            uv.y += sin(rows * 0.7 + uTime * 9.0) * uPx.y * 0.5 * heat;
          }
        }
        uvS = uv;
        vec4 s = texture2D(tScene, uv); vec3 c = s.rgb;
        // Follow the local edge tangent when resolving fine silhouettes.
        vec2 px=1./vec2(textureSize(tScene,0));
        vec3 luma=vec3(.299,.587,.114);
        float nw=dot(texture2D(tScene,uv-px).rgb,luma);
        float ne=dot(texture2D(tScene,uv+px*vec2(1.,-1.)).rgb,luma);
        float sw=dot(texture2D(tScene,uv+px*vec2(-1.,1.)).rgb,luma);
        float se=dot(texture2D(tScene,uv+px).rgb,luma);
        vec2 grad=vec2(nw+ne-sw-se,ne+se-nw-sw);
        vec2 along=px*grad/(.12+max(abs(grad.x),abs(grad.y)));
        vec3 aa=.5*(texture2D(tScene,uv+along*.78).rgb+texture2D(tScene,uv-along*.78).rgb);
        c=mix(c,aa,.68*smoothstep(.055,.34,length(grad)));
        // G1: what glows spills a halo over what is next to it (only what reaches beyond the lit thing itself)
        if (uGlowOn > 0.5) {
          vec3 g0 = texture2D(tGlow, uv).rgb;
          vec3 g = g0 * 2.0;
          g += glowAt(uv, vec2(2.0, 0.0)) + glowAt(uv, vec2(-2.0, 0.0)) + glowAt(uv, vec2(0.0, 2.0)) + glowAt(uv, vec2(0.0, -2.0));
          g += (glowAt(uv, vec2(2.0, 2.0)) + glowAt(uv, vec2(-2.0, 2.0)) + glowAt(uv, vec2(2.0, -2.0)) + glowAt(uv, vec2(-2.0, -2.0))) * 0.8;
          g += (glowAt(uv, vec2(5.0, 0.0)) + glowAt(uv, vec2(-5.0, 0.0)) + glowAt(uv, vec2(0.0, 5.0)) + glowAt(uv, vec2(0.0, -5.0))) * 0.6;
          g += (glowAt(uv, vec2(4.0, 4.0)) + glowAt(uv, vec2(-4.0, 4.0)) + glowAt(uv, vec2(4.0, -4.0)) + glowAt(uv, vec2(-4.0, -4.0))) * 0.45;
          g += (glowAt(uv, vec2(9.0, 0.0)) + glowAt(uv, vec2(-9.0, 0.0)) + glowAt(uv, vec2(0.0, 9.0)) + glowAt(uv, vec2(0.0, -9.0))) * 0.3;
          c += max(g / 14.6 - g0 * 0.7, 0.0) * uGlowK;
        }
        c += vec3(0.07, 0.07, 0.06) * ring;
        vec2 offset=uv-.5;
        float edge=smoothstep(.30,.62,length(offset))*uRush;
        if(edge>.01){
          vec3 blur=vec3(0.);
          for(int i=1;i<=5;i++) blur+=texture2D(tScene,uv-offset*(.009*float(i)*edge)).rgb;
          c=mix(c,blur*.2,edge*.72);
        }
        if(uSunScreen.z>0.){
          // The sky has depth code 255. Fade the flare behind a rim, bridge or ship.
          float vis=smoothstep(.96,1.,texture2D(tScene,uSunScreen.xy).a)*uSunScreen.z;
          vec2 axis=vec2(uAspect,1.);
          vec2 v=(uv-uSunScreen.xy)*axis;
          vec2 ghost=(offset+(uSunScreen.xy-.5)*.65)*axis;
          c+=vis*(vec3(1.,.72,.32)*(.14*exp(-7.*length(v))+.12*exp(-110.*abs(v.y)-7.*abs(v.x)))+
                 vec3(.20,.78,1.)*(.06*exp(-420.*dot(ghost,ghost))+.04*exp(-180.*abs(length(ghost)-.061))));
        }
        // colour grade for the zone, before the picture is snapped to the palette
        float lum = dot(c, vec3(0.3, 0.5, 0.2));
        c = mix(vec3(lum), c, uSat) * uMul + uAdd;
        float by = bayer4(gl_FragCoord.xy);
        if (uInk > 0.5) {
          float dP = floor(floor(s.a * 255.0 + 0.5) * 0.5);
          float k = max(max(inkFrom(vec2(1.0, 0.0), dP), inkFrom(vec2(-1.0, 0.0), dP)), max(inkFrom(vec2(0.0, 1.0), dP), inkFrom(vec2(0.0, -1.0), dP)));
          c = mix(c,uInkCol,.065*k);
        }
        c = mix(c, uTint.rgb, uTint.a);
        // G8: an impact frame: for an instant the picture is two flat tones, light for dark, with lines bursting from the hit; then the lines alone, thinning out
        if (uImp.z > 0.0) {
          vec2 d = (vUv - uImp.xy) * vec2(uAspect, 1.0); float l = length(d);
          float a = atan(d.y, d.x) * 34.0 / 6.2832 + uImp.w * 7.0, seg = floor(a), fa = fract(a);
          float hsh = fract(sin(seg * 91.7 + uImp.w * 13.1) * 43758.5453);
          bool line = hsh > 0.42 && l > 0.1 + 0.32 * fract(hsh * 7.3) && abs(fa - 0.5) < 0.1 + 0.34 * hsh * clamp(l * 1.6, 0.0, 1.0);
          if (uImp.z > 1.5) { float lm = dot(c, vec3(0.3, 0.5, 0.2)); c = lm > 0.4 ? uInkCol : vec3(0.97, 0.96, 0.9); if (line) c = vec3(0.97, 0.96, 0.9); }
          else if (line && by < uImp.z * 1.3) c = vec3(0.97, 0.96, 0.9);
        }
        if (uRaw < 0.5) {
          vec2 edge = (vUv-.5)*2.;
          float vignette = 1.-.21*pow(dot(edge,edge)*.5,1.45);
          c = (c-.44)*1.085+.44;
          c += vec3(.008,.018,.04)*max(0.,1.-lum*2.);
          gl_FragColor = vec4(c*vignette,1.); return;
        }
        gl_FragColor = vec4(c,1.);
      }`,
  });
}
