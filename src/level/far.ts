// Every route was first laid out 5,800 units long. Three new stretches have since been let into it,
// one before each of the third, fourth and fifth areas, which makes the areas before them longer.
// The level tables and most of the scenery code still give places on the first layout ("old"
// places); far() says where an old place lies on the route as it is flown now.
export const CUTS = [2340, 3340, 4440]; // old places where the new stretches begin
export const LEN = 1500;                 // how long each one is
export const ADDED = CUTS.length * LEN;
// 0.26: every stage has this much more room than it was laid out with. The canyon and the lane the
// ship flies in are this much wider, the window it can move in this much taller, and the boss arena
// this much longer and wider again. The missions are no longer: only the room to fly in grew.
export const ROOM = 1.3;
// The boss arena at the end of every route was already a quarter larger than it was first laid
// out, in length and in width (0.19 drew its plans at that size: src/level/arenas.ts). It grows
// from its mouth, so the rails still end where they did.
export const ARENA_PLAN = 1.25;
export const ARENA_K = ARENA_PLAN * ROOM;
export const ARENA_OLD: [number, number] = [5835, 6990]; // old places of the arena's mouth and far end
export const ARENA_ADD = (ARENA_OLD[1] - ARENA_OLD[0]) * (ARENA_K - 1);
// How far across an old place in the arena lies now (anything before the mouth is where it was).
export const ax = (x: number, zOld: number): number => (zOld > ARENA_OLD[0] ? x * ARENA_K : x);

// Where an old place is now.
export function far(z: number): number {
  let n = 0;
  for (const c of CUTS) if (z > c) n++;
  if (z > ARENA_OLD[0]) z = z <= ARENA_OLD[1] ? ARENA_OLD[0] + (z - ARENA_OLD[0]) * ARENA_K : z + ARENA_ADD;
  return z + n * LEN;
}
// The other way: the old place for a place on the route now (anywhere inside a new stretch gives its cut).
export function old(z: number): number {
  for (let i = CUTS.length - 1; i >= 0; i--) {
    const a = CUTS[i] + i * LEN;
    if (z > a) {
      if (z < a + LEN) return CUTS[i];
      z -= (i + 1) * LEN;
      if (z > ARENA_OLD[0]) z = z <= ARENA_OLD[1] + ARENA_ADD ? ARENA_OLD[0] + (z - ARENA_OLD[0]) / ARENA_K : z - ARENA_ADD;
      return z;
    }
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
