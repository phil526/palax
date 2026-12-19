import * as T from 'three';
import { Batch } from './koranModels';
import { routeAt } from './terrain';
import type { World } from '../game/world';
import { airMaterial } from './koranAir';
import { voxMaterial } from '../render/materials';
import { reliefTexture } from '../render/relief';

const { sin, cos } = Math;
const pose = new T.Object3D();
type Place = (
  o: T.Object3D,
  z: number,
  tick: ((time: number, z: number, dt: number) => void) | undefined,
  range: number,
) => void;
type Scatter = (x: number, z: number, size: number) => void;

function randomStream(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Each crown has an opaque shaded core and small sprays around its outline.
// Vertex colours bake the light lost under the neighbouring layers of leaves.
function willow(far = false) {
  const r = randomStream(582);
  const wood = new Batch();
  const stem = new T.CylinderGeometry(0.52, 1, 1, 7);
  wood.shape(stem, 0, 6, 0, 1.46, 15, 1.46, 0x553624, 0, 0, 0, -0.14);
  const twig = new T.CylinderGeometry(0.18, 1, 1, 5);
  const clump = new T.IcosahedronGeometry(1, 0);
  for (let j = 0; j < 6; j++) {
    const a = j * 2.39;
    const h = j === 5 ? 20 : 11 + 6 * r(),
      l = j === 5 ? 1 : 5 + 4 * r();
    const x = l * cos(a),
      z = l * sin(a);
    const v = new T.Vector3(x - 0.65, h - 7, z);
    const axis = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().normalize());
    const angles = new T.Euler().setFromQuaternion(axis);
    wood.shape(
      twig,
      (x + 0.65) * 0.5,
      (h + 7) * 0.5,
      z * 0.5,
      0.8,
      v.length(),
      0.8,
      0x633a22,
      0,
      angles.x,
      angles.y,
      angles.z,
    );
    for (let k = 0; k < (far ? 3 : 5); k++) {
      const b = 2.4 * k;
      const dx = x + cos(b) * 3.15,
        dz = z + sin(b) * 3.15,
        dy = h + 2 * r();
      wood.shape(
        clump,
        dx,
        dy,
        dz,
        far ? 6 : 4.9,
        far ? 4.8 : 3.7,
        far ? 6 : 4.7,
        far ? 0x29512c : 0x154531,
        0,
        r(),
        r(),
        r(),
      );
      for (let q = 0; q < (far ? 2 : 5); q++) {
        const u = q * 2.4,
          t = r() * 1.35;
        const px = dx + 3.76 * cos(u) * sin(t),
          pz = dz + 3.76 * sin(u) * sin(t);
        const shade = cos(t) + 0.08 * (h - 16) + r() * 0.34;
        const col = shade > 0.95 ? 0x8eac38 : shade > 0.62 ? 0x52872f : shade > 0.26 ? 0x296934 : 0x11533a;
        // Folded four-point leaf sprays, with bright tips.
        wood.spray(px, dy + cos(t) * 3.36, pz, u, 2.7 + r(), col);
      }
    }
  }
  return wood.geo();
}

function groveMaterial() {
  const mat = voxMaterial({ rim: 0.06 });
  mat.side = T.DoubleSide;
  mat.uniforms.uLeaves = { value: reliefTexture() };
  mat.vertexShader =
    'uniform float uTime;\n' +
    mat.vertexShader.replace(
      'wp = modelMatrix * wp;',
      `
 wp = modelMatrix * wp;
 float gust=sin(uTime*1.62+.102*wp.z+.061*wp.x);
 float breeze=.23*sin(3.4*uTime+.91*wp.z);
 wp.x+=smoothstep(3.,22.,position.y)*(gust*1.3+breeze);
 wp.y+=.34*gust*sin(wp.x*.8+wp.z); `,
    );
  mat.fragmentShader =
    'uniform sampler2D uLeaves;\n' +
    mat.fragmentShader
      .replace('if (vW.y < uClipY)', 'if (distance(vW,cameraPosition)<29. || distance(vW,uShip)<17. || vW.y < uClipY)')
      .replace(
        'vec3 paint=vCol;',
        `
 vec3 paint=vCol;
 vec2 plane=vW.xz+vW.y*vec2(.46,-.63);
 vec4 leaf=texture2D(uLeaves,plane*.124);
 vec4 bough=texture2D(uLeaves,plane*.026);
 paint*=.33+leaf.r*.9+bough.r*.43;
 n=normalize(n+(leaf.gba-.5)*.98);
 `,
      )
      .replace(
        '  col += (1.-emi)*(.13*gloss+vec3(.05,.07,.11)*sky);',
        `
 col*=.83;
 col+=pow(max(0.,dot(vd,-uLight)),3.)*paint*.38;
 col+=vec3(.08,.11,.016)*smoothstep(.52,.79,leaf.r)*max(n.y,0.);
 `,
      );
  return mat;
}

export function oasis(
  w: World,
  place: Place,
  stream: (z: number) => number,
  track: (z: number) => number,
  splash: Scatter,
) {
  const rnd = randomStream(2009);
  const canopy = willow(),
    distant = willow(true),
    foliage = groveMaterial(),
    fog = airMaterial('mist'),
    wind = airMaterial('sand'),
    sun = airMaterial('sun');
  const stone = new Batch(),
    g = new T.IcosahedronGeometry(1, 1);
  stone.shape(g, 0, 0, 0, 9, 6, 8, 0x654738);
  stone.shape(g, 0, 2.5, 0, 9.3, 5.2, 7.5, 0x48662c);
  for (let i = 0; i < 5; i++) stone.leaf(i * 1.8, 6, 1.2, 6, 12, 11, 0x7d9a24);
  const boulder = stone.geo();
  const plane = new T.PlaneGeometry();
  const dust = new Batch();
  for (let i = 0; i < 19; i++) {
    const a = 2.4 * i,
      r = 13 * rnd();
    dust.rock(
      r * cos(a),
      0,
      r * sin(a),
      1 + rnd() * 3,
      1 + rnd() * 3,
      1.4 + rnd() * 3,
      i % 2 ? 0xa5532d : 0x87402a,
      0,
      a,
    );
  }
  const stones = dust.geo();
  const stoneMat = voxMaterial({ rim: 0.12 });
  stoneMat.defines.LANDSCAPE = 1;
  stoneMat.uniforms.uRelief = { value: reliefTexture() };
  const instances = (geo: T.BufferGeometry, mat: T.Material, count: number) => new T.InstancedMesh(geo, mat, count);
  function add(mesh: T.InstancedMesh, index: number, x: number, y: number, z: number, k: number, h: number) {
    pose.position.set(x, y, z);
    pose.rotation.set(0, rnd() * 6.28, 0);
    pose.scale.set(k, h, k);
    pose.updateMatrix();
    mesh.setMatrixAt(index, pose.matrix);
  }
  for (let lo = 180; lo < 10600; lo += 470) {
    const wet = lo < 7550,
      mid = lo + 235;
    const trees = instances(canopy, foliage, 38),
      rocks = instances(wet ? boulder : stones, stoneMat, 52);
    let n = 0,
      m = 0;
    for (let j = 0; j < 52; j++) {
      const z = lo + rnd() * 470,
        bank = j % 2 === 0 ? -1 : 1;
      const x = wet ? stream(z) + bank * (45 + 19 * rnd()) : routeAt(z).cx + bank * (68 + 170 * rnd());
      const y = w.ground(x, z);
      const run = routeAt(z);
      if (Math.abs(track(z) - x) < 12 || y - run.floor > 31) continue;
      const k = 0.39 + rnd() * 1.02;
      add(rocks, m++, x, y - 1.6, z, k, k * (0.52 + rnd() * 0.77));
      if (!wet || j >= 38 || z > 7480) continue;
      // Dense shade on the wet bank, gaps on the rail side. Avoid the flight corridor.
      const tx = x + bank * (12 + rnd() * (bank === 1 ? 6 : 60)),
        ty = w.ground(tx, z);
      if (Math.abs(track(z) - tx) < 14 || ty - run.floor > 45) continue;
      const size = (0.57 + rnd() * 0.61) * (0.91 + 0.32 * sin(z * 0.023));
      add(trees, n++, tx, ty - 2, z, size, size * (1.09 + rnd() * 0.86));
    }
    if (n) {
      trees.count = n;
      trees.computeBoundingSphere();
      place(
        trees,
        mid,
        (_, z) => {
          const dist = Math.abs(z - mid);
          if (dist > 544) trees.geometry = distant;
          if (dist < 489) trees.geometry = canopy;
        },
        825,
      );
    }
    if (m) {
      rocks.count = m;
      place(rocks, mid, undefined, 606);
    }
    // Scattered shafts are depth tested against the actual rocks and aircraft.
    if (wet) {
      const fan = new T.Mesh(plane, sun);
      fan.scale.set(175, 453, 1);
      fan.position.set(stream(mid) + (lo % 3 ? 65 : -85), routeAt(mid).floor + 136, mid);
      fan.rotation.z = -0.72;
      place(fan, mid, undefined, 940);
    }
    for (let j = 0; j < 3; j++) {
      const z = lo + 40 + 152 * j;
      const x = wet ? stream(z) : routeAt(z).cx + (j % 2 === 0 ? 67 : -95);
      const cloud = new T.Mesh(plane, wet ? fog : wind);
      cloud.position.set(x, w.ground(x, z) + (wet ? 11 : 31), z);
      cloud.scale.set(wet ? 187 : 410, wet ? 46 : 105, 1);
      cloud.rotation.y = 0.34 * sin(z);
      place(
        cloud,
        z,
        (t) => {
          cloud.position.x = x + sin(t * 0.42 + j) * (wet ? 19 : 75);
        },
        640,
      );
    }
  }
  // Schools scatter across the river as the pilot approaches. The nose follows
  // the derivative of the jump and the splash lands on the moving shoreline.
  const fish = new Batch();
  fish.bulb(0, 0, 0, 0.76, 0.86, 2.85, 0x216b76);
  fish.bulb(0, 0.32, 0.5, 0.65, 0.68, 1.82, 0xf9ac31);
  for (const s of [-1, 1]) fish.rock(0, 0.58 * s, -2.83, 0.25, 0.83, 1.12, 0xff7828);
  const body = fish.geo();
  for (let z = 520; z < 7590; z += 675) {
    const fishGroup = instances(body, stoneMat, 8);
    fishGroup.frustumCulled = false;
    let prev = -1;
    place(
      fishGroup,
      z,
      (_, p) => {
        let n = 0;
        const d = p - z;
        for (let j = 0; j < 8; j++) {
          const s = j % 2 ? 1 : -1;
          const u = (d + 201 - j * 11) / 127,
            h = 14 + 7 * sin(j * 14);
          if (u >= 0 && u <= 1) {
            const fz = z + j * 4 + u * 24,
              x = stream(fz) + s * (u * 32 - 5);
            pose.position.set(x, w.ground(x, fz) + 4 * h * u * (1 - u), fz);
            pose.rotation.set(-Math.atan2(4 * h * (1 - 2 * u), 40), s * 0.92, 0.26 * sin(j), 'YXZ');
            pose.scale.setScalar(1.33);
            pose.updateMatrix();
            fishGroup.setMatrixAt(n++, pose.matrix);
          }
          if (u > 1 && prev >= 0 && (prev - z + 201 - j * 11) / 127 <= 1) {
            const fz = z + j * 4 + 24;
            splash(stream(fz) + s * 27, fz, 3.5);
          }
        }
        prev = p;
        fishGroup.count = n;
        fishGroup.instanceMatrix.needsUpdate = true;
      },
      370,
    );
  }
}
