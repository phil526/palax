// 0.21 checks: the ten boss model ideas (all suggestions), on all five bosses.
//   M1 moving parts everywhere        M2 damage you can see            M3 a change of shape at each phase
//   M4 redrawn from the paintings     M5 finer detail                  M6 a face that reacts
//   M7 glow that tells the story      M8 signs of size                 M9 faction and story marks
//   M10 a death of its own for each boss
// Needs a server (npm run dev or preview).
//   node scripts/e2e-models.mjs [url] [world ...]
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:5173/';
const only = process.argv.slice(3);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let pass = 0, fail = 0;
const check = (name, ok, info = '') => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const errors = [];
const ctx = await b.newContext({ viewport: { width: 912, height: 496 } });
const open = async (query) => {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|AudioContext/.test(m.text())) errors.push(m.text()); });
  await p.goto(BASE + query);
  await p.waitForFunction('window.__palax', null, { timeout: 60000 });
  await p.waitForTimeout(500);
  return p;
};

// the palette's colours the marks are drawn in
const COL = { white: 0xdde5e8, pale: 0xf3f0de, orange: 0xff8a24, red: 0xe54739 };
// tris: what the boss was drawn with in 0.20. face: the part that turns or slides to follow the ship.
// end: how this boss, and no other, is left when it dies.
const WORLDS = {
  koran: { boss: 'Scrap-Hauler', tris: 8604, marks: [['white', 3000], ['red', 300]], face: null, // 0.28: white slab armour and red unit stripes
    end: (q) => !q.pennant && q.jaw && q.lean === 0, endText: 'its pennant is gone and its jaw lies on the ground, and it has not toppled' },
  velta: { boss: 'Thorn Spine', tris: 4020, marks: [], face: 'head',
    end: (q) => !q.seed && q.tint > 0.3 && q.spine > 1.5 && !q.smoke, endText: 'it withers: the spine sags bone by bone and browns, the seed is gone, and no smoke rises from it' },
  draxis: { boss: 'Magma Titan', tris: 3384, marks: [['red', 150]], face: 'helm',
    end: (q) => q.lean < -0.2 && !q.cap && q.blown && q.armDown, endText: 'it dies on its feet: bowed forward, the reactor blown out of its back, the cannon arm on the ground' },
  nexus: { boss: 'Dreadnought', tris: 1872, marks: [['red', 100], ['pale', 400]], face: 'eye',
    end: (q) => q.broke && q.bow > 0.15 && q.stern < -0.1 && q.sunk > 40, endText: 'its back breaks: the bow and the stern fold apart and it settles' },
  lyria: { boss: 'Signal Core', tris: 2676, marks: [], face: 'pupil',
    end: (q) => q.crown === 0 && q.topOff && q.spin < 0.05 && q.quietBlast === true, endText: 'it falls silent: the rings stop, the crown drops, the top slides off, and there is no blast' },
};

for (const [id, W] of Object.entries(WORLDS)) {
  if (only.length && !only.includes(id)) continue;
  const p = await open('?test&level=' + id);
  const ev = (f, a) => p.evaluate(f, a);
  await ev(() => {
    const P = window.__palax, T = window.T = {
      start() { const w = P.world; w.god = true; w.skipIntro = true; w.warp(5); P.sim(1.5, {}); const bs = w.boss; bs.quiet = true; bs.stag.cd = 1e9; bs.tSig = 1e9; bs.mk.off = true; w.arena.hzT = 1e9; w.arena.smT = 1e9; },
      y0() { const w = P.world, o = w.boss.origin; return Math.max(o.y + 120, w.ground(0, o.z - 330) + 100); },
      hold(dx = 0, dy = 0) { const w = P.world; w.debugFree(dx, T.y0() + dy, w.boss.origin.z - 330); },
      clear() { for (const e of P.world.enemies) if (e.alive && e.kind !== 'turret') e.escape(); },
      step(sec, fn) { let t = 0; while (t < sec) { T.hold(T.dx || 0); if (fn) fn(t); T.clear(); P.sim(1 / 30, {}); t += 1 / 30; } },
      // every drawn part of the boss, with the plates and cracks that come and go with damage named apart
      parts() { const bs = P.world.boss, out = [], skip = new Set(); for (const q of bs.plates) { const m = q.mesh || q; skip.add(m); if (q.scar) skip.add(q.scar); } for (const q of bs.cracks || []) skip.add(q.mesh || q);
        for (const q of bs.motes) skip.add(q.mesh);
        bs.group.traverse((o) => { if (o !== bs.group && !skip.has(o)) out.push(o); }); return out; },
      // how many parts move while the ship sits still, over `sec` seconds
      moving(sec = 1.2) { const parts = T.parts(), a = parts.map((o) => [o.position.clone(), o.quaternion.clone(), o.scale.clone()]), moved = new Set();
        T.step(sec, () => { parts.forEach((o, i) => { if (!o.visible) return; const [p0, q0, s0] = a[i]; if (o.position.distanceTo(p0) > 0.05 || Math.abs(o.quaternion.dot(q0)) < 0.99995 || o.scale.distanceTo(s0) > 0.01) moved.add(i); }); });
        return moved.size; },
      // the pose the boss holds: each part's place and turn, averaged over two seconds so that the idle motion washes out
      pose(sec = 2) { const parts = T.parts(), acc = parts.map(() => ({ p: [0, 0, 0], r: [0, 0, 0], s: 0, lo: [9, 9, 9], hi: [-9, -9, -9], vis: 0 })); let n = 0;
        T.step(sec, () => { n++; parts.forEach((o, i) => { const q = acc[i]; q.p[0] += o.position.x; q.p[1] += o.position.y; q.p[2] += o.position.z; const r = [o.rotation.x, o.rotation.y, o.rotation.z]; for (let k = 0; k < 3; k++) { q.r[k] += r[k]; q.lo[k] = Math.min(q.lo[k], r[k]); q.hi[k] = Math.max(q.hi[k], r[k]); } q.s += o.scale.x; if (o.visible) q.vis++; }); });
        return acc.map((q) => ({ p: q.p.map((v) => v / n), r: q.r.map((v) => v / n), s: q.s / n, swing: Math.max(q.hi[0] - q.lo[0], q.hi[1] - q.lo[1], q.hi[2] - q.lo[2]), vis: q.vis > n / 2 })); },
      // how many parts stand or sit differently in pose b than in pose a (parts that came or went are not counted)
      changed(a, b) { let n = 0; for (let i = 0; i < a.length; i++) { const x = a[i], y = b[i]; if (!x.vis || !y.vis) continue; const dp = Math.hypot(x.p[0] - y.p[0], x.p[1] - y.p[1], x.p[2] - y.p[2]);
        const dr = x.swing < 0.6 && y.swing < 0.6 ? Math.max(Math.abs(x.r[0] - y.r[0]), Math.abs(x.r[1] - y.r[1]), Math.abs(x.r[2] - y.r[2])) : 0; if (dp > 1.2 || dr > 0.07 || Math.abs(x.s - y.s) > 0.08) n++; } return n; },
      tris() { const bs = P.world.boss; let tris = 0, meshes = 0; bs.group.traverse((m) => { if (m.geometry) { meshes++; tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; } }); return { tris, meshes }; },
      // how many corners of the model are painted this colour
      painted(hex) { const lin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)), want = [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255], wl = want.map(lin); let n = 0;
        P.world.boss.group.traverse((m) => { const c = m.geometry?.attributes?.color; if (!c) return; const a = c.array; for (let i = 0; i < a.length; i += 3) { if ((Math.abs(a[i] - wl[0]) < 0.012 && Math.abs(a[i + 1] - wl[1]) < 0.012 && Math.abs(a[i + 2] - wl[2]) < 0.012) || (Math.abs(a[i] - want[0]) < 0.004 && Math.abs(a[i + 1] - want[1]) < 0.004 && Math.abs(a[i + 2] - want[2]) < 0.004)) n++; } }); return n; },
      wear() { const bs = P.world.boss; return { wear: bs.wear, health: +bs.health.toFixed(3), off: bs.plateOn ? bs.plateOn.filter((q) => !q).length : bs.plates.filter((q) => q.gone).length, plates: bs.plates.length,
        scars: bs.plateOn ? -1 : bs.plates.filter((q) => q.scar && q.scar.visible).length, cracks: (bs.cracks || []).filter((q) => (q.mesh || q).visible).length }; },
      ks() { const bs = P.world.boss; return [bs.k1 ?? bs.kst[0], bs.k2, bs.k3].map((v) => +v.toFixed(2)); },
      // thumps of the heartbeat in `sec` seconds, and how high and low the glow goes
      beats(sec = 6) { const bs = P.world.boss; let n = 0, was = false, lo = 9, hi = -9; T.step(sec, () => { const v = bs.beat; lo = Math.min(lo, v); hi = Math.max(hi, v); const up = v > 0.5; if (up && !was) n++; if (v < 0.25) was = false; else if (up) was = true; }); return { n, lo: +lo.toFixed(2), hi: +hi.toFixed(2) }; },
      // a light on the floor by the boss, this frame
      floor() { const w = P.world, o = w.boss.origin; return w.fx.lights.filter((l) => l.life > 0 && Math.hypot(l.x - o.x, l.z - o.z) < 260 && l.rad >= 140).length; },
      // take the fight to the core, noting the shape the boss takes at each step
      hitCore(to) { const bs = P.world.boss; let n = 0; while (bs.health > to && bs.state === 'core' && n++ < 4000) { bs.core.hit(6, bs.core.pos); if (n % 12 === 0) T.step(0.1); } },
      face(what) { const bs = P.world.boss; return what === 'head' ? bs.head.rotation.y : what === 'helm' ? bs.helm.rotation.y : what === 'eye' ? bs.eyeA.position.x : what === 'pupil' ? bs.pupil.position.x : 0; },
      end(id) { const bs = P.world.boss, g = bs.group;
        if (id === 'koran') return { pennant: bs.pennant.visible, jaw: bs.jawFall.landed, lean: g.rotation.x, birds: bs.motes.filter((q) => q.mesh.visible).length };
        if (id === 'velta') return { seed: bs.coreMesh.visible, tint: bs.hullMat.uniforms.uFlash.value, smoke: bs.wreckSmoke, spine: +bs.verts.reduce((s, v) => s + Math.abs(v.rotation.x) + Math.abs(v.rotation.z), 0).toFixed(2), moths: bs.motes.filter((q) => q.mesh.visible).length };
        if (id === 'draxis') return { lean: +g.rotation.x.toFixed(2), cap: bs.cap.visible, blown: bs.blown, armDown: !bs.arms[1].mesh.visible };
        if (id === 'nexus') return { broke: bs.broke, bow: +bs.bowG.rotation.z.toFixed(2), stern: +bs.sternG.rotation.z.toFixed(2), sunk: +(bs.baseY - g.position.y + (bs.sink || 0)).toFixed(0), y: +g.position.y.toFixed(0), baseY: bs.baseY, sink: bs.sink };
        if (id === 'lyria') return { crown: bs.crownBits.filter((q) => q.visible).length, topOff: !bs.top.visible || Math.abs(bs.top.position.x) + Math.abs(bs.top.position.z) > 8 || Math.abs(bs.top.rotation.z) + Math.abs(bs.top.rotation.x) > 0.2, top: [bs.top.visible, ...bs.top.position.toArray().map((v) => +v.toFixed(0)), +bs.top.rotation.z.toFixed(2)], spin: Math.abs(bs.spin), quietBlast: !bs.deathBlast };
        return {}; },
    };
  });
  const fresh = () => ev((id) => { const P = window.__palax; P.game.level = id; P.game.startMission(false); P.game.frozen = true; P.world.god = false; P.world.boss.quiet = false; P.world.boss.mk.off = false; }, id);

  await fresh();
  // ---- awake and whole ----
  const a = await ev(({ W, COL }) => { const P = window.__palax, T = window.T, w = P.world, bs = w.boss; T.start(); T.step(1.5);
    const o = { ...T.tris(), wear: T.wear(), ks: T.ks(), motes: bs.motes.length, marks: W.marks.map(([c]) => T.painted(COL[c])) };
    o.moving = T.moving(1.5);
    // the things that circle it: each keeps going round, and keeps clear of the ship's side of the arena floor
    const m0 = bs.motes.map((q) => q.mesh.position.clone()); T.step(1.5); o.orbit = bs.motes.filter((q, i) => q.mesh.visible && q.mesh.position.distanceTo(m0[i]) > 2).length;
    // the face: the ship goes left, then right, and it is followed; and it blinks
    T.dx = 170; T.step(2.2); o.yawL = +bs.gaze.yaw.toFixed(2); o.faceL = +T.face(W.face).toFixed(2);
    T.dx = -170; T.step(2.2); o.yawR = +bs.gaze.yaw.toFixed(2); o.faceR = +T.face(W.face).toFixed(2); T.dx = 0;
    T.hold(0, 60); let up = 0; for (let i = 0; i < 40; i++) { w.debugFree(0, T.y0() + 90, bs.origin.z - 330); T.clear(); P.sim(1 / 30, {}); } o.pitchUp = +bs.gaze.pitch.toFixed(2);
    for (let i = 0; i < 40; i++) { w.debugFree(0, T.y0() - 80, bs.origin.z - 330); T.clear(); P.sim(1 / 30, {}); } o.pitchDn = +bs.gaze.pitch.toFixed(2);
    let lo = 9, hi = -9, shut = 0; T.step(9, () => { const v = bs.gaze.lid; lo = Math.min(lo, v); hi = Math.max(hi, v); if (v > 0.6) shut++; }); o.lid = [+lo.toFixed(2), +hi.toFixed(2), shut];
    o.koranLid = bs.lids && bs.lids[0].position ? +bs.lids[0].position.y.toFixed(1) : null;
    // the glow: a heartbeat, and a light on the floor
    o.beat = T.beats(6); let fl = 0; T.step(1, () => { if (T.floor()) fl++; }); o.floor = fl;
    o.pose0 = T.pose();
    window.POSE = [o.pose0]; delete o.pose0; return o; }, { W: { marks: W.marks, face: W.face }, COL });
  check(`${id}: M5 the ${W.boss} is drawn with at least half as many faces again as in 0.20`, a.tris >= W.tris * 1.4, `${a.tris} triangles in ${a.meshes} parts (0.20: ${W.tris})`);
  check(`${id}: M1 with the ship holding still, at least a dozen of its parts are moving`, a.moving >= 12, `${a.moving} moving`);
  check(`${id}: M8 at least three small things circle it to show its size, and they keep circling`, a.motes >= 3 && a.orbit === a.motes, JSON.stringify({ motes: a.motes, circling: a.orbit }));
  check(`${id}: M2 whole at the start: no armour off, no cracks, no wounds showing`, a.wear.wear === 0 && a.wear.off === 0 && a.wear.cracks === 0 && a.wear.scars <= 0 && a.wear.plates >= 4, JSON.stringify(a.wear));
  check(`${id}: M6 its eyes follow the ship from side to side and up and down${W.face ? ', and the face turns with them' : ''}`, a.yawL * a.yawR < 0 && Math.abs(a.yawL - a.yawR) > 0.3 && Math.abs(a.pitchUp - a.pitchDn) > 0.1 && (!W.face || Math.abs(a.faceL - a.faceR) > 0.08), JSON.stringify({ yaw: [a.yawL, a.yawR], pitch: [a.pitchUp, a.pitchDn], face: [a.faceL, a.faceR] }));
  check(`${id}: M6 its eyes are open in the fight and it blinks now and then`, a.lid[0] < 0.15 && a.lid[1] > 0.6 && a.lid[2] < 60, JSON.stringify(a.lid));
  check(`${id}: M7 its glow beats like a heart, and throws light on the floor around it`, a.beat.n >= 3 && a.beat.hi > 0.7 && a.beat.lo < 0.1 && a.floor >= 20, JSON.stringify({ beat: a.beat, floorFrames: a.floor }));
  if (W.marks.length) check(`${id}: M4 and M9 its paint and marks are on the model (${W.marks.map(([c]) => c).join(', ')})`, a.marks.every((n, i) => n >= W.marks[i][1]), JSON.stringify(a.marks));
  check(`${id}: M3 in its first shape at the start of the fight`, a.ks.every((k) => k < 0.05), JSON.stringify(a.ks));

  // ---- a new shape at each part of the fight ----
  const s = await ev(() => { const P = window.__palax, T = window.T, w = P.world, bs = w.boss, o = { steps: [] };
    for (let i = 0; i < 8 && bs.state !== 'core'; i++) { for (const q of bs.nodes.filter((n) => n.alive && n.targetable)) q.hit(9999, q.pos); T.step(3.2); bs.pat.clear();
      const ks = T.ks(); if (!o.steps.length || o.steps[o.steps.length - 1].ks.join() !== ks.join()) { const pose = T.pose(); o.steps.push({ state: bs.state, ks, changed: T.changed(window.POSE[window.POSE.length - 1], pose) }); window.POSE.push(pose); } }
    o.core = bs.state === 'core'; o.wear1 = T.wear(); o.moving = T.moving(1.5);
    return o; });
  const shapes = s.steps.filter((q) => q.changed >= 2).length;
  check(`${id}: M3 it takes a new shape as its guards fall and again when the core opens`, s.core && s.steps.length >= 2 && shapes === s.steps.length && s.steps[s.steps.length - 1].ks[0] > 0.95 && s.steps[s.steps.length - 1].ks[1] > 0.95 && s.steps[s.steps.length - 1].ks[2] < 0.05, JSON.stringify(s.steps));

  // ---- damage that shows, a faster heart, and the rage ----
  const d = await ev(() => { const P = window.__palax, T = window.T, w = P.world, bs = w.boss, o = {};
    T.hitCore(0.5); T.step(2); o.half = T.wear();
    T.hitCore(0.36); T.step(2); o.low = T.wear(); o.early = bs.rage; window.POSE.push(T.pose());
    T.hitCore(0.2); T.step(2); o.worse = T.wear(); o.beat = T.beats(6);
    // the rage comes with the last third of the core
    let n = 0; while (!bs.rage && bs.state === 'core' && n++ < 4000) { bs.core.hit(4, bs.core.pos); if (n % 8 === 0) T.step(0.1); }
    T.step(3.5); bs.pat.clear(); o.rage = bs.rage; o.ks = T.ks(); const pose = T.pose(); o.changed = T.changed(window.POSE[window.POSE.length - 1], pose); window.POSE.push(pose);
    let lids = []; T.step(4, () => lids.push(bs.gaze.lid)); lids.sort((x, y) => x - y); o.lid = +lids[lids.length >> 1].toFixed(2);
    o.moving = T.moving(1.5);
    return o; });
  check(`${id}: M2 the damage shows as it is done: armour comes off piece by piece with the wound left showing, then cracks open and glow`,
    d.half.off >= 1 && d.half.wear >= 1 && d.low.off >= d.half.off && d.worse.off >= d.low.off && d.worse.off >= 3 && d.half.cracks >= 1 && d.worse.cracks > d.half.cracks && d.worse.wear === 2 && (d.worse.scars < 0 || d.worse.scars >= 2), JSON.stringify({ half: d.half, low: d.low, worse: d.worse }));
  check(`${id}: M3 it takes its last shape when it rages`, !d.early && d.rage && d.ks[2] > 0.95 && d.changed >= 2, JSON.stringify({ rage: d.rage, ks: d.ks, changed: d.changed }));
  check(`${id}: M6 its eyes narrow when it rages`, d.lid > 0.35 && d.lid < 0.7, 'lid ' + d.lid);
  check(`${id}: M7 the heartbeat quickens as its armour runs out`, d.beat.n > a.beat.n + 2, `${a.beat.n} thumps in six seconds whole, ${d.beat.n} near the end`);
  check(`${id}: M1 it is still all in motion when it rages`, d.moving >= 12, `${d.moving} moving`);

  // ---- a death of its own ----
  const k = await ev((id) => { const P = window.__palax, T = window.T, w = P.world, bs = w.boss, o = { kd: [] };
    for (let i = 0; i < 400 && bs.state === 'core'; i++) bs.core.hit(40, bs.core.pos);
    o.dying = bs.state; let n = 0; while (bs.state === 'dying' && n++ < 400) { T.step(0.1); if (n % 10 === 0) o.kd.push(+bs.kd.toFixed(2)); if (n === 20) o.lidDying = +bs.gaze.lid.toFixed(2); }
    T.step(2.5); o.state = bs.state; o.wear = T.wear(); o.lid = +bs.gaze.lid.toFixed(2); o.beat = T.beats(3); o.end = T.end(id); o.motes = bs.motes.filter((q) => q.mesh.visible).length; o.moving = T.moving(1.5);
    return o; }, id);
  check(`${id}: M10 the ${W.boss} dies its own death: ${W.endText}`, k.dying === 'dying' && k.state === 'dead' && W.end(k.end), JSON.stringify(k.end));
  check(`${id}: M2 and M6 what is left is a wreck: every plate off, its eyes dark, its heart stopped, and whatever circled it gone`, k.wear.wear === 3 && k.lid > 0.95 && k.beat.n === 0 && k.motes === 0, JSON.stringify({ wear: k.wear, lid: k.lid, beat: k.beat, motes: k.motes, movingStill: k.moving }));

  // ---- a new attempt puts it all back ----
  await fresh();
  const r = await ev((id) => { const P = window.__palax, T = window.T, bs = P.world.boss; T.start(); T.step(1.5); return { wear: T.wear(), ks: T.ks(), end: T.end(id), motes: bs.motes.filter((q) => q.mesh.visible).length, lid: +bs.gaze.lid.toFixed(2), rot: [bs.group.rotation.x, bs.group.rotation.z] }; }, id);
  check(`${id}: a new attempt puts the ${W.boss} back whole, in its first shape, eyes open`, r.wear.wear === 0 && r.wear.off === 0 && r.wear.cracks === 0 && r.ks.every((q) => q < 0.05) && !W.end(r.end) && r.motes >= 3 && r.lid < 0.9 && r.rot.every((q) => Math.abs(q) < 0.01), JSON.stringify(r));
  await p.close();
}

check('no page errors', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
