import * as THREE from 'three';

// One seamless height/gradient map shared by all worlds. Generate once, then
// let mipmapping filter the fine grains as the terrain recedes.
let map: THREE.DataTexture | undefined;
export function reliefTexture() {
  if (map) return map;
  const size = 512,
    mask = size - 1;
  const height = new Float32Array(size * size);
  const pixels = new Uint8ClampedArray(size * size * 4);
  let seed = 1487;
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296;
  const ease = (x: number) => x * x * (3 - 2 * x);
  const blend = (a: number, b: number, k: number) => a + (b - a) * k;
  for (let cells = 4; cells <= size; cells *= 2) {
    const values = Float32Array.from({ length: cells * cells }, random);
    const value = (i: number, j: number) => values[(i & (cells - 1)) + (j & (cells - 1)) * cells];
    for (let y = 0; y < size; y++) {
      const v = (y * cells) / size,
        j = Math.floor(v),
        fy = ease(v - j);
      for (let x = 0; x < size; x++) {
        const u = (x * cells) / size,
          i = Math.floor(u),
          fx = ease(u - i);
        const a = blend(value(i, j), value(i + 1, j), fx),
          b = blend(value(i, j + 1), value(i + 1, j + 1), fx);
        const h = blend(a, b, fy) - 0.5;
        height[x + y * size] += (h + 0.35 * (Math.abs(h) - 0.2)) * Math.pow(4 / cells, 0.43);
      }
    }
  }
  const sample = (i: number, j: number) => height[(i & mask) + (j & mask) * size];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (x + size * y) * 4;
      pixels[i] = 128 + sample(x, y) * 177;
      pixels[i + 1] = 128 + (sample(x - 1, y) - sample(x + 1, y)) * 537;
      pixels[i + 2] = 128 + (sample(x, y - 1) - sample(x, y + 1)) * 537;
      pixels[i + 3] = 255 * random();
    }
  map = new THREE.DataTexture(new Uint8Array(pixels.buffer), size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
