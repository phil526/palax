import * as THREE from 'three';
import { VOX } from '../config';
import { C, hexToRgb } from '../palette';

// Uniforms shared by every material so fog, light and shadows stay in step.
export const shared = {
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
};

const COMMON = /* glsl */ `
uniform vec3 uLight; uniform vec3 uFogCol; uniform float uFogNear; uniform float uFogFar;
uniform float uTime; uniform float uStorm;
uniform sampler2D uHM; uniform vec4 uHMo; uniform vec3 uShip;
uniform vec4 uLP[4]; uniform vec3 uLC[4]; uniform float uBolt;
float bayer4(vec2 p){
  int x = int(mod(p.x, 4.0)); int y = int(mod(p.y, 4.0));
  const float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
  return (m[x + y * 4] + 0.5) / 16.0;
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
vec3 shadeVox(vec3 col, vec3 n, vec3 wp, float emi, float recvShip){
  float ndl = dot(n, uLight);
  float lit = ndl > 0.02 ? 1.0 : 0.0;
  if (lit > 0.5) { float s = terrainShadow(wp + n * 0.7); if (recvShip > 0.5) s = max(s, shipShadow(wp)); lit = 1.0 - s; }
  float lv = lit > 0.5 ? (ndl > 0.55 ? 1.0 : 0.84) : (n.y < -0.5 ? 0.46 : 0.6);
  vec3 c = col * lv;
  if (lit < 0.5) c *= vec3(0.9, 0.9, 1.1);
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
  float f = clamp((d - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  if (uStorm > 0.01) {
    float n = vnoise(wp.xz * 0.012 + vec2(uTime * 0.35, uTime * 0.12)) + 0.5 * vnoise(wp.xy * 0.03 - vec2(uTime * 0.6, 0.0));
    f = clamp(f + uStorm * (n - 0.7) * 0.45 * smoothstep(20.0, 160.0, d), 0.0, 1.0);
  }
  f = floor(f * 7.0 + bayer4(gl_FragCoord.xy)) / 7.0;
  return mix(c, mix(uFogCol, vec3(0.95, 0.94, 0.87), uBolt), clamp(f * amount, 0.0, 1.0));
}
`;

const VOX_VERT = /* glsl */ `
attribute float aEmi;
varying vec3 vCol; varying vec3 vN; varying vec3 vW; varying float vEmi;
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
  vW = wp.xyz; vCol = c; vEmi = aEmi;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const VOX_FRAG = /* glsl */ `
${COMMON}
uniform float uFlash; uniform vec3 uFlashCol; uniform float uUnlit; uniform float uDither; uniform float uFogAmt; uniform float uRim;
varying vec3 vCol; varying vec3 vN; varying vec3 vW; varying float vEmi;
void main(){
  if (uDither < 0.999 && bayer4(gl_FragCoord.xy) > uDither) discard;
  vec3 n = normalize(vN);
  float emi = max(vEmi, uUnlit);
  vec3 col = shadeVox(vCol, n, vW, emi, 0.0);
  // rim light: faces seen edge-on catch the low sun
  vec3 vd = normalize(cameraPosition - vW);
  float rim = 1.0 - abs(dot(n, vd)); rim = rim * rim * rim * uRim * (1.0 - emi) * (0.4 + 0.6 * max(dot(n, uLight), 0.0));
  col += vec3(1.0, 0.86, 0.6) * rim * 0.5;
  col += vCol * glow(vW, n) * (1.0 - emi) + glow(vW, n) * 0.12 * (1.0 - emi);
  col = mix(col, uFlashCol, uFlash);
  col = applyFog(col, vW, mix(uFogAmt, uFogAmt * 0.55, emi));
  gl_FragColor = vec4(col, 1.0);
}`;

export interface VoxMatOpts { unlit?: boolean; fogAmt?: number; rim?: number }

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
    },
    vertexShader: VOX_VERT,
    fragmentShader: VOX_FRAG,
    vertexColors: true,
  });
}

// Instanced cubes with per-instance colour and ordered-dither alpha.
export function particleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      attribute float aAlpha;
      varying vec3 vCol; varying vec3 vW; varying float vA;
      void main(){
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vW = wp.xyz; vCol = instanceColor.rgb; vA = aAlpha;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec3 vCol; varying vec3 vW; varying float vA;
      void main(){
        if (vA < 0.999 && bayer4(gl_FragCoord.xy) > vA) discard;
        gl_FragColor = vec4(applyFog(vCol, vW, 0.5), 1.0);
      }`,
  });
}

const ramp = [C.rust, C.rust2, C.desert, C.desert2, C.sand, C.sandHi].map(hexToRgb);
const v3 = (c: number[]) => `vec3(${c.map((x) => x.toFixed(4)).join(',')})`;

// Terrain colours come from world position: sandstone strata plus per-voxel
// jitter, so big quads still read as stacked blocks.
export function terrainMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vW;
      void main(){ vN = normal; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec3 vN; varying vec3 vW;
      vec3 rampCol(int i){
        if (i <= 0) return ${v3(ramp[0])}; if (i == 1) return ${v3(ramp[1])}; if (i == 2) return ${v3(ramp[2])};
        if (i == 3) return ${v3(ramp[3])}; if (i == 4) return ${v3(ramp[4])}; return ${v3(ramp[5])};
      }
      void main(){
        vec3 n = normalize(vN);
        vec3 v = floor((vW - n * 0.2) / ${VOX.toFixed(1)});
        float h = hash3(v);
        int idx;
        if (n.y > 0.5) {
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
        vec3 base = rampCol(idx);
        vec3 col = shadeVox(base, n, vW, 0.0, 1.0);
        vec3 gl = glow(vW, n); col += base * gl + gl * 0.1;
        col = applyFog(col, vW, 1.0);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

// Sky: banded and dithered gradient, the star Solaris, a pale ringed Nexus and
// flat-topped mesas on the horizon.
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
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float b = bayer4(gl_FragCoord.xy);
        vec3 zen = ${v3(hexToRgb(C.sky1))}; vec3 mid = ${v3(hexToRgb(C.sky2))}; vec3 low = ${v3(hexToRgb(C.sky3))};
        float t = clamp(d.y * 1.5 + 0.02, 0.0, 1.0);
        t = floor(t * 6.0 + b) / 6.0;
        vec3 col = t < 0.34 ? mix(uFogCol, low, t / 0.34) : (t < 0.67 ? mix(low, mid, (t - 0.34) / 0.33) : mix(mid, zen, (t - 0.67) / 0.33));
        // high cloud: thin dithered streaks drifting on the wind
        float az0 = atan(d.x, d.z);
        float cl = vnoise(vec2(az0 * 2.6 + uTime * 0.004, d.y * 34.0)) * 0.7 + vnoise(vec2(az0 * 7.0 - uTime * 0.007, d.y * 70.0 + 3.0)) * 0.3;
        float cband = smoothstep(0.07, 0.16, d.y) * (1.0 - smoothstep(0.34, 0.5, d.y));
        if (cl * cband > 0.5 + b * 0.22) col = mix(col, ${v3(hexToRgb(C.pale))}, 0.55);
        // Solaris, low over the canyon, with a stepped halo and four rays
        float s = dot(d, uLight);
        vec3 sr = d - uLight * s; float sx = dot(sr, normalize(cross(uLight, vec3(0.0, 1.0, 0.0)))); float sy = dot(sr, normalize(cross(normalize(cross(uLight, vec3(0.0, 1.0, 0.0))), uLight)));
        float ray = max(1.0 - abs(sx) * 160.0, 1.0 - abs(sy) * 160.0) * (1.0 - clamp(length(sr) / 0.16, 0.0, 1.0));
        if (s > 0.9972) col = ${v3(hexToRgb(C.pale))};
        else if (s > 0.99 && b < (s - 0.99) / 0.0072) col = ${v3(hexToRgb(C.yellow))};
        else if (ray > 0.3 + b * 0.5) col = ${v3(hexToRgb(C.yellow))};
        else if (s > 0.965 && b < (s - 0.965) / 0.04) col = ${v3(hexToRgb(C.sandHi))};
        // Nexus, pale in the daytime sky
        vec3 pd = normalize(vec3(-0.5, 0.42, 0.76));
        float pc = dot(d, pd);
        vec3 pr = d - pd * pc; vec3 ax = normalize(vec3(0.9, 0.35, 0.3));
        float ringX = dot(pr, ax); float ringY = dot(pr, normalize(cross(pd, ax)));
        if (pc > 0.9972) { col = (b < 0.5 + ringY * 9.0) ? ${v3(hexToRgb(C.sky3))} : mid; }
        else if (abs(ringY) < 0.006 && abs(ringX) < 0.13 && abs(ringX) > 0.085) col = ${v3(hexToRgb(C.sky3))};
        // Velta, small and green, and red Draxis lower down: the other worlds of Palax
        vec3 vd2 = normalize(vec3(0.62, 0.5, 0.6)); float vc = dot(d, vd2);
        if (vc > 0.99965) { vec3 q = d - vd2 * vc; col = (dot(q, normalize(vec3(0.5, 0.6, -0.5))) > -0.004 + b * 0.008) ? ${v3(hexToRgb(C.teal))} : ${v3(hexToRgb(C.sky2))}; }
        vec3 dd = normalize(vec3(-0.8, 0.44, 0.45)); float dc = dot(d, dd);
        if (dc > 0.99955) { vec3 q = d - dd * dc; col = (dot(q, normalize(vec3(0.7, 0.6, 0.2))) > -0.006 + b * 0.012) ? ${v3(hexToRgb(C.orange))} : ${v3(hexToRgb(C.rust2))}; }
        // distant mesas
        float az = atan(d.x, d.z);
        float mh = 0.012 + 0.05 * floor(vnoise(vec2(az * 7.0, 2.0)) * 4.0) / 4.0;
        float mh2 = 0.006 + 0.03 * floor(vnoise(vec2(az * 15.0, 9.0)) * 3.0) / 3.0;
        if (d.y < mh) col = mix(${v3(hexToRgb(C.desert2))}, uFogCol, 0.55);
        if (d.y < mh2) col = mix(${v3(hexToRgb(C.desert))}, uFogCol, 0.35);
        if (d.y < 0.0) col = uFogCol;
        col = mix(col, uFogCol, clamp(uStorm * 1.1 - b * 0.25, 0.0, 1.0));
        col = mix(col, vec3(0.95, 0.94, 0.87), uBolt * (0.5 + 0.5 * b));
        gl_FragColor = vec4(col, 1.0);
      }`,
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
      uSpread: { value: 0.06 },
      uTint: { value: new THREE.Vector4(0, 0, 0, 0) },
      uMul: { value: new THREE.Vector3(1, 1, 1) },
      uAdd: { value: new THREE.Vector3(0, 0, 0) },
      uSat: { value: 1 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tScene; uniform vec3 uPal[${n}]; uniform float uSpread; uniform vec4 uTint; uniform vec3 uMul; uniform vec3 uAdd; uniform float uSat; varying vec2 vUv;
      float bayer4(vec2 p){
        int x = int(mod(p.x, 4.0)); int y = int(mod(p.y, 4.0));
        const float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
        return (m[x + y * 4] + 0.5) / 16.0;
      }
      void main(){
        vec3 c = texture2D(tScene, vUv).rgb;
        // colour grade for the zone, before the picture is snapped to the palette
        float lum = dot(c, vec3(0.3, 0.5, 0.2));
        c = mix(vec3(lum), c, uSat) * uMul + uAdd;
        c = mix(c, uTint.rgb, uTint.a);
        c += (bayer4(gl_FragCoord.xy) - 0.5) * uSpread;
        float best = 1e9; vec3 o = c;
        for (int i = 0; i < ${n}; i++) {
          vec3 d = c - uPal[i]; float e = dot(d * d, vec3(0.3, 0.5, 0.2));
          if (e < best) { best = e; o = uPal[i]; }
        }
        gl_FragColor = vec4(o, 1.0);
      }`,
  });
}
