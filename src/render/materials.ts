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
uniform vec3 uLight; uniform vec3 uFogCol; uniform float uFogNear; uniform float uFogFar;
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
  vec3 q = p + uLight * 5.0;
  for (int i = 0; i < 24; i++) { q += uLight * 14.0; if (hAt(q.xz) > q.y + 1.0) return 1.0; }
  return 0.0;
}
float shipShadow(vec3 p){
  vec3 d = uShip - p; float t = dot(d, uLight); if (t < 3.0 || t > 260.0) return 0.0;
  vec3 c = d - uLight * t; return dot(c, c) < 26.0 ? 1.0 : 0.0;
}
// 0.23 (G2): is this point in the shadow of a ship, an enemy or a boss?
float castShadow(vec3 p){
  vec4 q = uSMm * vec4(p, 1.0);
  if (q.x < 0.002 || q.x > 0.998 || q.y < 0.002 || q.y > 0.998 || q.z > 1.0 || q.z < 0.0) return 0.0;
  return q.z - 0.0016 > texture2D(uSM, q.xy).r ? 1.0 : 0.0;
}
// 0.23 (G4): the mirror picture at this pixel, in blocks of two pixels so it stays chunky
vec3 mirrorAt(vec2 wobble){
  vec2 uv = (floor(gl_FragCoord.xy * 0.5) * 2.0 + 1.0) / uRes + wobble;
  return texture2D(uRefl, vec2(1.0 - uv.x, uv.y)).rgb;
}
// how much of the glow of something this far away is left
float glowFar(vec3 wp){ return 1.0 - 0.85 * clamp((distance(wp, cameraPosition) - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0); }
vec3 shadeVox(vec3 col, vec3 n, vec3 wp, float emi, float recvShip){
  float ndl = dot(n, uLight);
  float lit = ndl > 0.02 ? 1.0 : 0.0;
  if (lit > 0.5) {
    float s = terrainShadow(wp + n * 0.7);
    if (uSMon > 0.5) s = max(s, castShadow(wp + n * 0.9));
    else if (recvShip > 0.5) s = max(s, shipShadow(wp));
    lit = 1.0 - s;
  }
  float lv = .47 + .16 * n.y + lit * (.11 + .48 * max(ndl,0.));
  vec3 c = col * lv;
  c *= mix(vec3(.77,.89,1.14),vec3(1.08,1.0,.92),lit);
  vec3 eye = normalize(cameraPosition-wp);
  float spec = pow(max(dot(n, normalize(eye+uLight)),0.),28.);
  c += vec3(1.,.91,.77)*spec*lit*mix(.32,.065,recvShip);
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
  float f = clamp((d - .57*uFogNear) / (uFogFar - .57*uFogNear), 0.0, 1.0);
  if (uStorm > 0.01) {
    float n = vnoise(wp.xz * 0.012 + vec2(uTime * 0.35, uTime * 0.12)) + 0.5 * vnoise(wp.xy * 0.03 - vec2(uTime * 0.6, 0.0));
    f = clamp(f + uStorm * (n - 0.7) * 0.45 * smoothstep(20.0, 160.0, d), 0.0, 1.0);
  }
  f = mix(f,smoothstep(0.0,1.0,f),.55);
  return mix(c, mix(uFogCol, vec3(0.95, 0.94, 0.87), uBolt), clamp(f * amount, 0.0, 1.0));
}
`;

const VOX_VERT = /* glsl */ `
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
  vW = wp.xyz; vCol = c; vEmi = aEmi; vEdge = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const VOX_FRAG = /* glsl */ `
${COMMON}
uniform float uFlash; uniform vec3 uFlashCol; uniform float uUnlit; uniform float uDither; uniform float uFogAmt; uniform float uRim; uniform float uInk; uniform float uGlowAmt; uniform float uHeat; uniform vec4 uUnder;
varying vec3 vCol; varying vec3 vN; varying vec3 vW; varying float vEmi; varying vec2 vEdge;
void main(){
  if (uDither < 0.999 && bayer4(gl_FragCoord.xy) > uDither) discard;
  if (vW.y < uClipY) discard;
  vec3 n = normalize(vN);
  if(!gl_FrontFacing)n=-n;
  float emi = max(vEmi, uUnlit);
  vec3 col = shadeVox(vCol, n, vW, emi, 0.0);
  // rim light: faces seen edge-on catch the low sun
  vec3 vd = normalize(cameraPosition - vW);
  float rim = 1.0 - abs(dot(n, vd)); rim = rim * rim * rim * uRim * (1.0 - emi) * (0.4 + 0.6 * max(dot(n, uLight), 0.0));
  col += vec3(1.0, 0.86, 0.6) * rim * 0.5;
  col += vCol * glow(vW, n) * (1.0 - emi) + glow(vW, n) * 0.12 * (1.0 - emi);
  // 0.24 (S5): faces turned to the ground pick up its light (lava, ice, a lit deck)
  col += uUnder.rgb * uUnder.a * (max(-n.y, 0.0) + (1.0 - abs(n.y)) * 0.22) * (1.0 - emi);
  vec2 seam = min(vEdge,1.-vEdge);
  vec2 fw = max(fwidth(vEdge),vec2(.00001));
  float bevel = 1.-smoothstep(.0,1.15,min(seam.x/fw.x,seam.y/fw.y));
  float gloss = pow(1.-abs(dot(n,vd)),3.);
  col += (1.-emi)*(.14*gloss + .13*bevel*(1.-smoothstep(.04,.22,max(fw.x,fw.y))));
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

// Terrain colours come from world position: strata plus per-voxel jitter, so big quads still
// read as stacked blocks. Each world lays its six rock colours in its own way (uStyle).
export function terrainMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vW;
      uniform float uStyle;
      void main(){ vN = normal;
        vec3 pt = position;
        if(uStyle<2.5 || uStyle>3.5){
          pt.x += 1.95*sin(pt.y*.16+pt.z*.077)+.91*sin(pt.z*.45);
          pt.z += 2.15*cos(pt.x*.052-pt.y*.19);
          pt.y += 1.04*cos(pt.x*.22+pt.z*.21);
        }
        vec4 wp = modelMatrix * vec4(pt, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform vec3 uRamp[6]; uniform float uStyle;
      varying vec3 vN; varying vec3 vW;
      vec3 rampCol(int i){
        if (i <= 0) return uRamp[0]; if (i == 1) return uRamp[1]; if (i == 2) return uRamp[2];
        if (i == 3) return uRamp[3]; if (i == 4) return uRamp[4]; return uRamp[5];
      }
      void main(){
        if (vW.y < uClipY) discard;
        vec3 n = normalize(cross(dFdx(vW),dFdy(vW)));
        vec3 v = floor((vW - n * 0.2) / ${VOX.toFixed(1)});
        float h = hash3(v);
        float emi = 0.0;
        int idx;
        bool top = n.y > 0.5;
        // how far below the top of its own column this face is (hanging moss, snow caps)
        float under = hAt(vW.xz - n.xz * ${(VOX * 0.5).toFixed(1)}) - vW.y;
        if (uStyle < 0.5) {
          // Koran: sandstone
          if (top) {
            float pch = vnoise(v.xz * 0.11) + 0.35 * vnoise(v.xz * 0.47);
            idx = pch > 0.78 ? 5 : (pch > 0.5 ? 4 : 3);
            if (h > 0.9) idx -= 1;
          } else {
            float warp = floor(vnoise(v.xz * 0.06) * 3.0);
            float band = hash1(floor((v.y + warp) / 2.0) + 3.0);
            idx = int(floor(band * 3.99));
            if (h > 0.86) idx += 1; else if (h < 0.1) idx -= 1;
            // broad beds laid down over ages: dark iron-rich layers and pale ones, with a thin salt line now and then
            float bed = vnoise(vec2((v.y + warp) * 0.055, 7.0));
            if (bed > 0.7) idx -= 1; else if (bed < 0.27) idx += 1;
            idx = idx < 0 ? 0 : (idx > 4 ? 4 : idx);
            if (mod(v.y + warp, 9.0) < 1.0) idx = 0;
            if (mod(v.y + warp + 5.0, 31.0) < 1.0) idx = 5;
          }
        } else if (uStyle < 1.5) {
          // Velta: moss and fern on top, dark root-bound earth below, moss hanging over every edge
          if (top) {
            float pch = vnoise(v.xz * 0.09) + 0.4 * vnoise(v.xz * 0.41);
            idx = pch > 0.86 ? 5 : (pch > 0.52 ? 4 : 3);
            if (h > 0.93) idx = 5; else if (h < 0.08) idx = 2;
          } else {
            float col = hash3(vec3(v.x, 3.0, v.z));
            float band = hash1(floor(v.y / 3.0) + 11.0);
            idx = band > 0.6 ? 1 : 0;
            if (col > 0.7) idx += 1;                       // roots running down the face
            if (h > 0.9) idx += 1;
            if (under < 6.0 + col * 30.0) idx = col > 0.5 ? 3 : 4; // the moss curtain
            idx = idx > 4 ? 4 : idx;
          }
        } else if (uStyle < 2.5) {
          // Draxis: black basalt columns, ash on the flats, and cracks that glow
          if (top) {
            float pch = vnoise(v.xz * 0.1) + 0.3 * vnoise(v.xz * 0.5);
            idx = pch > 0.8 ? 3 : (pch > 0.45 ? 2 : 1);
            if (h > 0.92 && idx < 3) idx += 1;
            float cr = abs(vnoise(v.xz * 0.17 + 9.0) - 0.5);
            if (cr < 0.018) { idx = 5; emi = 1.0; }
          } else {
            float col = hash3(vec3(floor(v.x / 2.0), 5.0, floor(v.z / 2.0)));
            idx = col > 0.66 ? 2 : (col > 0.3 ? 1 : 0);
            if (mod(v.y + floor(col * 7.0), 11.0) < 1.0) idx = 0;
            if (h > 0.94) idx += 1;
            float cr = abs(vnoise(vec2(v.x + v.z, v.y) * 0.13 + 4.0) - 0.5);
            if (cr < 0.014 && col > 0.25) { idx = h > 0.5 ? 5 : 4; emi = 1.0; }
          }
        } else if (uStyle < 3.5) {
          // Nexus: hull plate in panels, seams between them, lit ports in the walls
          vec2 pn = floor(v.xz / 4.0);
          float ph = hash3(vec3(pn, 2.0));
          if (top) {
            idx = ph > 0.72 ? 3 : (ph > 0.3 ? 2 : 1);
            if (mod(v.x, 4.0) < 1.0 || mod(v.z, 4.0) < 1.0) idx = 0;
            if (ph > 0.965 && mod(v.x, 4.0) > 1.5 && mod(v.z, 4.0) > 1.5) { idx = 5; emi = 1.0; }
          } else {
            float storey = floor(v.y / 3.0);
            float wh = hash3(vec3(floor((v.x + v.z) / 2.0), storey, 7.0));
            idx = mod(v.y, 3.0) < 1.0 ? 0 : (hash1(storey + 2.0) > 0.5 ? 2 : 1);
            if (mod(v.x + v.z, 8.0) < 1.0) idx = 0;
            if (mod(v.y, 3.0) >= 1.0 && mod(v.y, 3.0) < 2.0 && wh > 0.8) { idx = wh > 0.94 ? 4 : 5; emi = 1.0; }
          }
        } else {
          // Lyria: snow lying on blue ice, with dark rock showing through low down
          if (top) {
            float pch = vnoise(v.xz * 0.08) + 0.3 * vnoise(v.xz * 0.37);
            idx = pch > 0.62 ? 5 : 4;
            if (pch < 0.3) idx = 3;
            if (h > 0.95) idx = 3;
          } else {
            float warp = floor(vnoise(v.xz * 0.05) * 4.0);
            float band = hash1(floor((v.y + warp) / 3.0) + 5.0);
            idx = band > 0.7 ? 3 : (band > 0.3 ? 2 : 1);
            if (vnoise(vec2(v.x + v.z, v.y) * 0.08) > 0.74) idx = 0;
            if (h > 0.9) idx += 1;
            if (under < 7.0) idx = 5;
            idx = idx > 5 ? 5 : idx;
          }
        }
        vec3 base = rampCol(idx);
        vec2 bedUV = vec2(vW.x + .61*vW.z,vW.y);
        float strata = bedUV.y + 5.0*vnoise(bedUV*.025) + .38*sin(bedUV.x*.45);
        float grain = vnoise(bedUV*vec2(.48,1.32))-.5;
        float sand = vnoise(vW.xz*.028)*.6+vnoise(vW.xz*.18)*.3+vnoise(vW.xz*.94)*.1;
        if(uStyle<.5){
          float ridge = .48+.25*sin(strata*.37)+.15*sin(strata*1.79)+grain*.26;
          base=mix(vec3(.42,.16,.12),vec3(.99,.57,.31),ridge);
          base*=.84+.19*vnoise(bedUV*vec2(.37,.043))+.1*sin(strata*4.);
          if(top) base=mix(vec3(.62,.31,.19),vec3(1.,.71,.41),sand);
        } else if(uStyle<1.5) base=mix(base,mix(uRamp[1],uRamp[5],sand),.5);
        else if(uStyle>3.5) base=mix(base,mix(uRamp[1],uRamp[5],sand),.52);
        if(uStyle<2.5||uStyle>3.5) base*=.84+.27*sand+.12*grain;
        vec3 col = shadeVox(base, n, vW, emi, 1.0);
        vec3 gl = glow(vW, n); col += base * gl + gl * 0.1;
        // 0.23 (G4): flat ground at the mirror's height shows the mirror picture (the Nexus deck, the frozen lake of the Lyria crater)
        if (uReflOn > 0.5 && uReflTer > 0.5 && top && emi < 0.5 && abs(vW.y - uReflY) < (uStyle > 3.5 ? 3.2 : 7.0)) {
          float fade = 1.0 - smoothstep(260.0, 520.0, distance(vW, cameraPosition));
          vec3 m = mirrorAt(vec2(0.0));
          if (uStyle > 3.5) col = mix(col, m, 0.5 * fade);                             // ice: the whole picture, half strength
          else col += max(m - 0.1, 0.0) * (idx == 0 ? 0.2 : 0.55) * fade;               // polished deck plate: the lights above it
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

// Sky: banded and dithered gradient, the star Solaris, and whatever stands on the horizon of the
// world being flown: mesas, giant trees, volcanoes, the curve of Palax from orbit, ice peaks.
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
        float b = bayer4(gl_FragCoord.xy);
        vec3 zen = uSky[0]; vec3 mid = uSky[1]; vec3 low = uSky[2];
        float t = clamp(d.y * 1.5 + 0.02, 0.0, 1.0);
        t = floor(t * 6.0 + b) / 6.0;
        vec3 col = t < 0.34 ? mix(uFogCol, low, t / 0.34) : (t < 0.67 ? mix(low, mid, (t - 0.34) / 0.33) : mix(mid, zen, (t - 0.67) / 0.33));
        float az0 = atan(d.x, d.z);
        bool space = uSkyStyle > 2.5 && uSkyStyle < 3.5;
        if (space) {
          // orbit: black sky, stars, and the lit curve of Palax below
          col = zen;
          vec2 sg = floor(vec2(az0 * 90.0, d.y * 140.0));
          float st = hash3(vec3(sg, 3.0));
          if (st > 0.985) col = st > 0.996 ? uSun : mid;
          float limb = -0.02 - 0.12 * (1.0 - cos(az0 * 0.5 + 0.6));
          if (d.y < limb + 0.012) col = low;
          if (d.y < limb) { float band = vnoise(vec2(az0 * 9.0, d.y * 60.0)); col = band > 0.6 + b * 0.2 ? uFar[0] : uFar[1]; }
        } else {
          // high cloud: thin dithered streaks drifting on the wind
          float cl = vnoise(vec2(az0 * 2.6 + uTime * 0.004, d.y * 34.0)) * 0.7 + vnoise(vec2(az0 * 7.0 - uTime * 0.007, d.y * 70.0 + 3.0)) * 0.3;
          float cband = smoothstep(0.07, 0.16, d.y) * (1.0 - smoothstep(0.34, 0.5, d.y));
          float thick = uSkyStyle > 1.5 && uSkyStyle < 2.5 ? 0.36 : 0.5; // ash hangs heavy over Draxis
          if (cl * cband > thick + b * 0.22) col = mix(col, uCloud, 0.55);
        }
        // Solaris, with a stepped halo and four rays
        float s = dot(d, uLight);
        vec3 sr = d - uLight * s; float sx = dot(sr, normalize(cross(uLight, vec3(0.0, 1.0, 0.0)))); float sy = dot(sr, normalize(cross(normalize(cross(uLight, vec3(0.0, 1.0, 0.0))), uLight)));
        float ray = max(1.0 - abs(sx) * 160.0, 1.0 - abs(sy) * 160.0) * (1.0 - clamp(length(sr) / 0.16, 0.0, 1.0));
        if (s > 0.9972) col = uSun;
        else if (s > 0.99 && b < (s - 0.99) / 0.0072) col = uHalo;
        else if (ray > 0.3 + b * 0.5) col = uHalo;
        else if (!space && s > 0.965 && b < (s - 0.965) / 0.04) col = mix(uHalo, low, 0.5);
        // Nexus and its ring, pale in the sky (from its own orbit it is what the ship is flying over)
        if (!space) {
          vec3 pd = normalize(vec3(-0.5, 0.42, 0.76));
          float pc = dot(d, pd);
          vec3 pr = d - pd * pc; vec3 ax = normalize(vec3(0.9, 0.35, 0.3));
          float ringX = dot(pr, ax); float ringY = dot(pr, normalize(cross(pd, ax)));
          if (pc > 0.9972) { col = (b < 0.5 + ringY * 9.0) ? low : mid; }
          else if (abs(ringY) < 0.006 && abs(ringX) < 0.13 && abs(ringX) > 0.085) col = low;
        } else {
          // the orbital ring itself, a bright band arching overhead
          float rb = abs(d.y - 0.42 - 0.2 * sin(az0 + 1.0));
          if (rb < 0.012) col = (mod(floor(az0 * 60.0), 3.0) < 1.0) ? uCloud : mid;
          else if (rb < 0.02 && b > 0.5) col = mid;
          // 0.23 (G5, G6): two lanes of far traffic, strings of lights crawling round the ring, and a second, thinner arc behind it
          float lane = abs(d.y - 0.2 - 0.09 * sin(az0 * 1.3 + 2.0));
          if (lane < 0.0035 && fract(az0 * 16.0 - uTime * 0.03) < 0.1) col = uHalo;
          float lane2 = abs(d.y - 0.31 - 0.07 * sin(az0 * 0.9 - 1.0));
          if (lane2 < 0.003 && fract(az0 * 11.0 + uTime * 0.022) < 0.08) col = uCloud;
          float rb2 = abs(d.y - 0.6 - 0.14 * sin(az0 * 0.7 + 2.6));
          if (rb2 < 0.005 && b > 0.35) col = mix(mid, zen, 0.5);
        }
        // two more worlds of Palax, small and far
        vec3 vd2 = normalize(vec3(0.62, 0.5, 0.6)); float vc = dot(d, vd2);
        if (vc > 0.99965) { vec3 q = d - vd2 * vc; col = (dot(q, normalize(vec3(0.5, 0.6, -0.5))) > -0.004 + b * 0.008) ? uCloud : mid; }
        vec3 dd = normalize(vec3(-0.8, 0.44, 0.45)); float dc = dot(d, dd);
        if (dc > 0.99955) { vec3 q = d - dd * dc; col = (dot(q, normalize(vec3(0.7, 0.6, 0.2))) > -0.006 + b * 0.012) ? uHalo : uFar[1]; }
        if (!space) {
          // 0.23 (G5): the horizon slides round a little as the ship goes down the route: the near range faster than the far one
          float az = atan(d.x, d.z) + uSkyFar * 0.00011;
          float mh; float mh2;
          if (uSkyStyle < 0.5) {
            // distant mesas
            mh = 0.012 + 0.05 * floor(vnoise(vec2(az * 7.0, 2.0)) * 4.0) / 4.0;
            mh2 = 0.006 + 0.03 * floor(vnoise(vec2(az * 15.0, 9.0)) * 3.0) / 3.0;
          } else if (uSkyStyle < 1.5) {
            // the great trees of Velta: round crowns on tall trunks, a lower canopy in front
            float cell = az * 5.0; float ci = floor(cell); float cf = fract(cell) - 0.5;
            float ht = 0.1 + 0.16 * hash1(ci + 4.0);
            float crown = ht - 0.9 * cf * cf * (0.6 + hash1(ci) * 1.4);
            float trunk = abs(cf) < 0.05 ? ht - 0.03 : 0.0;
            mh = max(max(crown > ht - 0.07 ? crown : 0.0, trunk), 0.02);
            mh2 = 0.03 + 0.035 * vnoise(vec2(az * 26.0, 5.0)) + 0.015 * vnoise(vec2(az * 70.0, 1.0));
          } else if (uSkyStyle < 2.5) {
            // Draxis: broken cones, one of them alight
            float cell = az * 3.0; float ci = floor(cell); float cf = abs(fract(cell) - 0.5);
            float ht = 0.07 + 0.11 * hash1(ci + 9.0);
            mh = max(ht * (1.0 - cf * 2.6) + 0.01 * vnoise(vec2(az * 60.0, 3.0)), 0.015);
            if (cf < 0.03 && d.y > mh && d.y < mh + 0.07 * hash1(ci + 2.0) && hash1(ci + 1.0) > 0.5 && b < 0.7) col = uHalo;
            mh2 = 0.012 + 0.04 * abs(vnoise(vec2(az * 22.0, 9.0)) - 0.5);
          } else {
            // Lyria: ice peaks, sharp and pale, and a low white range in front
            float cell = az * 6.0; float ci = floor(cell); float cf = abs(fract(cell) - 0.5);
            float ht = 0.05 + 0.13 * hash1(ci + 6.0);
            mh = max(ht * (1.0 - cf * 2.0), 0.02);
            mh2 = 0.014 + 0.03 * abs(vnoise(vec2(az * 30.0, 2.0)) - 0.4);
            // aurora: curtains high in the sky
            float au = vnoise(vec2(az * 3.0 + uTime * 0.02, 1.0));
            float ay = 0.3 + 0.12 * sin(az * 2.0 + uTime * 0.05);
            if (abs(d.y - ay) < 0.05 * au && fract(az * 40.0 + uTime * 0.1) > 0.45 + b * 0.4) col = mix(col, uCloud, 0.6);
          }
          // 0.23 (G5): a third range far behind the other two, and a deck of low cloud lying in front of it
          float az3 = atan(d.x, d.z) + uSkyFar * 0.00004;
          float mh3 = 0.035 + 0.1 * vnoise(vec2(az3 * 3.2, 5.0)) + 0.035 * floor(vnoise(vec2(az3 * 11.0, 1.0)) * 3.0) / 3.0;
          if (d.y < mh3 && (d.y < mh3 - 0.012 || b > 0.4)) col = mix(uFar[0], uFogCol, 0.8);
          float cz = az3 * 6.0 + uTime * 0.006 + uSkyFar * 0.00003;
          float puff = vnoise(vec2(cz, 3.0)) * 0.6 + vnoise(vec2(cz * 3.1, 8.0)) * 0.4;
          float ctop = 0.045 + 0.075 * puff;
          if (d.y < ctop && puff > 0.44 + b * 0.06) col = mix(uCloud, uFogCol, d.y < ctop - 0.022 ? 0.62 : 0.4);
          if (d.y < mh) col = mix(uFar[0], uFogCol, 0.55);
          if (d.y < mh2) col = mix(uFar[1], uFogCol, 0.35);
          if (d.y < 0.0) col = uFogCol;
        }
        vec2 skyUV = vec2(.5 - az0 / 3.141593, .355 + asin(clamp(d.y,-1.,1.)) * .93);
        vec3 panorama = texture2D(uHorizon, skyUV).rgb;
        panorama = mix(panorama,zen,smoothstep(.88,1.1,skyUV.y));
        col = mix(uFogCol, panorama, smoothstep(-.19,.048,d.y));
        col = mix(col, uFogCol, clamp(uStorm * .9, 0.0, 1.0));
        col = mix(col, vec3(0.95, 0.94, 0.87), uBolt * (0.5 + 0.5 * b));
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
      uniform sampler2D tGlow; uniform float uGlowOn; uniform float uGlowK; uniform float uTime; uniform float uAspect; uniform vec4 uWave[4]; uniform vec4 uImp;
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
            float rows = floor(uv.y / uPx.y);
            uv.x += sin(rows * 1.3 + uTime * 13.0) * uPx.x * 1.15 * heat;
            uv.y += sin(rows * 0.7 + uTime * 9.0) * uPx.y * 0.5 * heat;
          }
        }
        uvS = uv;
        vec4 s = texture2D(tScene, uv); vec3 c = s.rgb;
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
        // colour grade for the zone, before the picture is snapped to the palette
        float lum = dot(c, vec3(0.3, 0.5, 0.2));
        c = mix(vec3(lum), c, uSat) * uMul + uAdd;
        float by = bayer4(gl_FragCoord.xy);
        if (uInk > 0.5) {
          float dP = floor(floor(s.a * 255.0 + 0.5) * 0.5);
          float k = max(max(inkFrom(vec2(1.0, 0.0), dP), inkFrom(vec2(-1.0, 0.0), dP)), max(inkFrom(vec2(0.0, 1.0), dP), inkFrom(vec2(0.0, -1.0), dP)));
          c = mix(c,uInkCol,.32*k);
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
