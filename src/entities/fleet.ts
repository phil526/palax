import * as T from 'three';
import fleet from './fleet.bin?base64';
import { reliefTexture } from '../render/relief';
import { shared, voxMaterial } from '../render/materials';
import type { LevelId } from '../level/level';

// The exporter in art/fleet.py emits indexed, closed parts in game coordinates.
// Keep the compressed attribute layout until a particular variant is seen.
function unpack(encoded: string) {
  const text = atob(encoded);
  const output = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) output[i] = text.charCodeAt(i);
  return output;
}
const bytes = unpack(fleet);
const data = new DataView(bytes.buffer);
const records = new Map<string, number>();
const cache = new Map<string, T.BufferGeometry>();
const stride = 11;
for (let i = 0; i < bytes.length;) {
  const name = new TextDecoder().decode(bytes.subarray(i, i + 16)).split('\0')[0];
  records.set(name, i + 16);
  i += 22 + stride * data.getUint16(i + 16, true) + 2 * data.getUint32(i + 18, true);
}
const jackal = [
  0x141c29, 0x495366, 0xabb9c6, 0x872321, 0xe54025, 0xffa429, 0xffeed0, 0x194555, 0x060d19, 0xff5026, 0x45eeff,
  0xffdf74, 0xb76737, 0x283243,
];
const colours = {
  koran: jackal,
  velta: [
    0x151434, 0x296554, 0xbfdc82, 0x213748, 0x79bd35, 0xab68eb, 0xdeffa6, 0x381747, 0x080a16, 0xf063ff, 0x8aff93,
    0xeaff92, 0xbd9446, 0x1a3b39,
  ],
  legion: [
    0x140e20, 0x493953, 0x958794, 0x5e1529, 0xa72a24, 0x45506c, 0xffdbab, 0x5b1019, 0x090512, 0xff3c0d, 0xff701c,
    0xffd64b, 0xb65323, 0x211f32,
  ],
  lyria: [
    0x151730, 0x6b79bd, 0xd8f5ff, 0x433080, 0x8bb5eb, 0xf3faff, 0xdbfaff, 0x482470, 0x070c2f, 0xd758ff, 0x41ffed,
    0xffbcff, 0x877aec, 0x233968,
  ],
};
const faction = (id: LevelId) => (id === 'nexus' || id === 'draxis' ? 'legion' : id);
export function fragments(id: LevelId) {
  return colours[faction(id)].slice(0, 7);
}
export function fleetMaterial() {
  const mat = voxMaterial({ ink: true, rim: 0.8, glow: 1.12 });
  mat.defines.FLEET = 1;
  mat.uniforms.uWear = { value: reliefTexture() };
  return mat;
}
export function hull(name: string, world: LevelId = 'koran', stage = 0, far = false) {
  const id = faction(world);
  if (id === 'velta') name = name === 'sandsting' ? 'thorn' : name === 'drone' ? 'spore' : name;
  const key = name + (far ? '_lod' : '');
  const tag = [key, id, stage].join('/');
  const cached = cache.get(tag);
  if (cached) return cached;
  const src = records.get(key);
  if (src === undefined) throw Error('Missing hull ' + key);
  const count = data.getUint16(src, true),
    end = src + 6 + count * stride;
  const paint = colours[id].map((c) => new T.Color(c));
  const pos: number[] = [],
    norm: number[] = [],
    rgb: number[] = [],
    lights: number[] = [],
    uv: number[] = [],
    tri: number[] = [];
  const index = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    const p = src + 6 + i * stride;
    const finish = bytes[p + 9],
      loss = bytes[p + 10];
    if (loss > 0 && loss <= stage) {
      index[i] = -1;
      continue;
    }
    index[i] = lights.length;
    for (let j = 0; j < 3; j++) {
      pos.push(data.getInt16(p + 2 * j, true) / 1024);
      norm.push(data.getInt8(p + 6 + j) / 127);
    }
    const color = paint[finish],
      lit = finish >= 9 && finish <= 11;
    const k = lit ? 1 : 1 - 0.15 * stage;
    rgb.push(color.r * k, color.g * k, color.b * k);
    lights.push(lit ? 1 : 0);
    uv.push(finish === 7 ? 1 : 0, finish === 1 || finish === 2 || finish === 12 ? 0.86 : 0.24);
  }
  for (let p = end; p < end + data.getUint32(src + 2, true) * 2; p += 6) {
    const a = index[data.getUint16(p, true)];
    if (a !== -1) tri.push(a, index[data.getUint16(p + 2, true)], index[data.getUint16(p + 4, true)]);
  }
  const geo = new T.BufferGeometry();
  geo.name = tag;
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  geo.setAttribute('aEmi', new T.Float32BufferAttribute(lights, 1));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(tri);
  geo.computeBoundingSphere();
  cache.set(tag, geo);
  return geo;
}

// The archive disposes its own copies. The shared flight meshes stay cached.
export function displayHull(name: string, world: LevelId) {
  if (!records.has(name)) return null;
  const mat = fleetMaterial();
  const mesh = new T.Mesh(hull(name, world).clone(), mat);
  if (name !== 'turret') return mesh;
  const root = new T.Group();
  mesh.position.y = 6;
  root.add(new T.Mesh(hull('foot', world).clone(), mat), mesh);
  return root;
}

// Shared shells rotate with their wards. Damage pulses use a second shared
// material, so the shield on a neighbouring fighter stays at normal brightness.
const bubble = new T.SphereGeometry(1, 28, 18);
function field(strength: number) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    uniforms: { ...shared, strength: { value: strength } },
    vertexShader: `varying vec3 n,p;
 void main(){vec4 world=modelMatrix*vec4(position,1.);p=world.xyz;
 n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader: `varying vec3 n,p; uniform float strength,uTime;
 layout(location=1) out highp vec4 gGlow;
 void main(){
 float edge=1.-abs(dot(normalize(cameraPosition-p),normalize(n)));
 float wave=pow(.5+.5*cos(.71*p.y-4.*uTime),14.);
 vec3 col=vec3(.05,.81,.96)*(.022+.086*wave+1.42*pow(edge,2.8))*strength;
 gl_FragColor=vec4(col,1.);gGlow=vec4(col*.47,1.);}`,
  });
}
export const shields = [field(1), field(3.5)];
export function barrier(r: number) {
  const mesh = new T.Mesh(bubble, shields[0]);
  mesh.scale.setScalar(r);
  return mesh;
}
