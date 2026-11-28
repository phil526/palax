// Every route was first laid out 5,800 units long. Three new stretches have since been let into it,
// one before each of the third, fourth and fifth areas, which makes the areas before them longer.
// The level tables and most of the scenery code still give places on the first layout ("old"
// places); far() says where an old place lies on the route as it is flown now.
export const CUTS = [2340, 3340, 4440]; // old places where the new stretches begin
export const LEN = 1500;                 // how long each one is
export const ADDED = CUTS.length * LEN;

// Where an old place is now.
export function far(z: number): number {
  let n = 0;
  for (const c of CUTS) if (z > c) n++;
  return z + n * LEN;
}
// The other way: the old place for a place on the route now (anywhere inside a new stretch gives its cut).
export function old(z: number): number {
  for (let i = CUTS.length - 1; i >= 0; i--) {
    const a = CUTS[i] + i * LEN;
    if (z > a) return z >= a + LEN ? z - (i + 1) * LEN : CUTS[i];
  }
  return z;
}
// A place d units into new stretch i (0, 1 or 2).
export const ins = (i: number, d: number): number => CUTS[i] + i * LEN + d;
// Which new stretch a place on the route is in, or -1.
export function inIns(z: number): number {
  for (let i = 0; i < CUTS.length; i++) { const a = ins(i, 0); if (z > a && z <= a + LEN) return i; }
  return -1;
}
