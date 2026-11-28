// 0.20 checks: the other twelve boss arena and boss fight ideas. Arenas: a hazard on a rhythm (A4),
// two heights (A6), things to fly through (A7), supply drops (A8), a visible edge (A9), light and
// weather that follow the fight (A10). Bosses: shots sent back (B4), weak points on a rhythm (B6),
// the boss breaking cover (B7), a job for each weapon (B8), a last stand (B9), scored fights (B10).
// Needs a server (npm run dev or preview).
//   node scripts/e2e-fight.mjs [url] [world ...]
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

const WORLDS = {
  koran: { hazard: 'DUST DEVILS', span: 'ROCK ARCH' },
  velta: { hazard: 'SPORE CLOUDS', span: 'ROOT ARCH' },
  draxis: { hazard: 'LAVA GEYSERS', span: 'GANTRY' },
  nexus: { hazard: 'LASER GRID', span: 'TRENCH ROOF', fence: true },
  lyria: { hazard: 'ICE FALL', span: 'ICE ARCH' },
};
const hazards = new Set();

for (const [id, W] of Object.entries(WORLDS)) {
  if (only.length && !only.includes(id)) continue;
  const p = await open('?test&level=' + id);
  const ev = (f, a) => p.evaluate(f, a);
  await ev(() => {
    const P = window.__palax, T = window.T = {
      // into the arena with the fight begun. The boss's everyday fire, the arena's hazard and the cover smash are held off until a check wants them.
      start() { const w = P.world; w.god = true; w.skipIntro = true; w.warp(5); P.sim(1.5, {}); w.boss.quiet = true; w.boss.stag.cd = 1e9; w.boss.tSig = 1e9; w.arena.hzT = 1e9; w.arena.smT = 1e9; T.hurt = []; if (!w.damagePlayer0) { w.damagePlayer0 = w.damagePlayer.bind(w); } w.damagePlayer = (d, from) => { T.hurt.push(d); return w.damagePlayer0(d, from); }; },
      y0() { const w = P.world, o = w.boss.origin; return Math.max(o.y + 120, w.ground(0, o.z - 330) + 100); },
      hold(dx = 0, dy = 0) { const w = P.world; w.debugFree(dx, T.y0() + dy, w.boss.origin.z - 330); },
      at(x, y, z) { P.world.debugFree(x, y, z); },
      clear() { for (const e of P.world.enemies) if (e.alive) e.escape(); },
      step(sec, fn) { let t = 0; while (t < sec) { if (fn) fn(t); T.clear(); P.sim(1 / 30, {}); t += 1 / 30; } },
      openCore(stopAt = 'core') { const bs = P.world.boss; for (let s = 0; s < 8 && bs.state !== stopAt; s++) { for (const q of bs.nodes.filter((n) => n.alive && n.targetable)) q.hit(9999, q.pos); T.step(2.6, () => T.hold()); } bs.pat.clear(); },
    };
  });
  const fresh = () => ev((id) => { const P = window.__palax; P.game.level = id; P.game.startMission(false); P.game.frozen = true; P.world.god = false; P.world.boss.quiet = false; P.world.boss.mk.off = false; }, id);

  // ---- A6 and A7: two heights and things to fly through; and nothing new stands in the way of what was there ----
  await fresh();
  const lay = await ev(() => { const P = window.__palax, T = window.T, w = P.world, a = w.arena, bs = w.boss, f = w.flight, cz = a.cz, def = a.def; T.start();
    const o = { spans: a.spans.length, gates: a.gates.length, wrecks: a.wrecks.length, name: def.spanName, bad: [] };
    // where everything stands: nothing new within reach of what was already there
    const turrets = [[172, -325], [-172, -325], [172, 281], [-172, 281], [302, -22], [-302, -22]].map(([x, z]) => [x * 1.3, z * 1.3]); /* 0.26: the arena is 30% larger */
    const near = (x, z, list, d) => list.some(([px, pz, r = 0]) => Math.hypot(px - x, pz - z) < d + r);
    const cover = a.cover.map((c) => [c.x, c.z - cz, c.r]), devs = a.devices.map((d) => [d.x, d.z - cz]);
    for (const s of a.spans) for (const fx of [-1, 0, 1]) for (const fz of [-1, 0, 1]) { const x = s.x + fx * (s.half + s.legW), z = s.z - cz + fz * s.depth / 2;
      if (near(x, z, cover, 28) || near(x, z, devs, 36) || near(x, z, turrets, 34) || Math.hypot(x, z) < 225 || (Math.abs(x) < 90 && z < 0)) o.bad.push(['span', Math.round(x), Math.round(z)]); }
    // the way through a span is clear: no cover in line with it within 175 of its mouth, no gun turret within 115
    for (const s of a.spans) { const sz = s.z - cz;
      for (const [x, z, r] of cover) if (Math.abs(x - s.x) < s.half + r && Math.abs(z - sz) - s.depth / 2 < 175) o.bad.push(['lane', s.x, sz, x, z]);
      for (const [x, z] of turrets) if (Math.abs(x - s.x) < s.half + 10 && Math.abs(z - sz) - s.depth / 2 < 115) o.bad.push(['lane-turret', s.x, sz, x, z]); }
    const sites = def.hazard.fence ? def.hazard.sites.flatMap(([x0, z0, x1, z1]) => [0, 0.25, 0.5, 0.75, 1].map((k) => [x0 + (x1 - x0) * k, z0 + (z1 - z0) * k])) : def.hazard.sites;
    for (const [x, z] of sites) if (near(x, z, cover, 34) || near(x, z, devs, 30) || near(x, z, turrets, 30) || Math.hypot(x, z) < 215 || a.solidAt(x, w.ground(x, cz + z) + 20, cz + z, 4)) o.bad.push(['site', x, z]);
    for (const m of a.wrecks) { const x = m.position.x, z = m.position.z - cz; if (near(x, z, cover, 40) || near(x, z, devs, 40) || near(x, z, turrets, 40) || Math.abs(m.position.y - w.ground(x, m.position.z)) > 3 || a.solidAt(x, m.position.y + 6, m.position.z, 4)) o.bad.push(['wreck', x, z]); }
    for (const g of a.gates) if (a.solidAt(g.x, g.y, g.z, 5) || g.y - g.r < w.ground(g.x, g.z) - 1 || near(g.x, g.z - cz, cover, g.r + 14)) o.bad.push(['gate', g.x, Math.round(g.y), g.z - cz]);
    // the way in is still open
    let blocked = 0; for (let dz = -744; dz <= -150; dz += 8) for (const dx of [-60, 0, 60]) for (const y of [40, 120]) if (a.solidAt(dx, bs.origin.y + y, bs.origin.z + dz, 6)) blocked++;
    o.blocked = blocked;
    // each span: solid on top and at its legs, open underneath and above; it stops a shot
    o.span = a.spans.map((s) => { const g = a.gates[a.spans.indexOf(s)], mid = (s.y0 + s.y1) / 2;
      return { room: Math.round(s.y0 - w.ground(s.x, s.z)), slab: !!a.solidAt(s.x, mid, s.z, 3), leg: !!a.solidAt(s.x + s.half + s.legW / 2, s.y0 - 6, s.z, 3) && !!a.solidAt(s.x - s.half - s.legW / 2, s.y0 - 6, s.z, 3),
        under: !a.solidAt(g.x, g.y, g.z, 6) && !w.level.solidAt(g.x, g.y, g.z, 6), over: !a.solidAt(s.x, s.y1 + 20, s.z, 6), stops: a.stop(s.x, mid, s.z, 9) && !a.stop(g.x, g.y, g.z, 9) }; });
    // fly the way through under each span, and over it: no collision either way
    o.fly = a.spans.map((s, i) => { const g = a.gates[i], r = []; for (const y of [g.y, s.y1 + 22]) { T.hurt.length = 0; w.god = false; w.hp = 100; T.at(s.x, y, s.z - s.depth / 2 - 70); const z1 = s.z + s.depth / 2 + 40; let n = 0; while (f.pos.z < z1 && n++ < 240) { T.clear(); P.sim(1 / 60, {}); } r.push(T.hurt.length + (f.pos.z < z1 ? 100 : 0)); } w.god = true; return r.join('/'); });
    // a ring: fly through it and the boost tank is filled and it scores; then it rests
    for (const g of a.gates) g.cd = 0; a.flown = 0;
    const g = a.gates[a.gates.length - 1], sc0 = w.stats.score; T.at(g.x, g.y, g.z - 50); f.boost = 0; T.step(0.9);
    o.ring = { flown: a.flown, boost: f.boost > 1, score: w.stats.score - sc0, note: w.notice, rest: g.cd > 10 };
    T.at(g.x, g.y, g.z - 50); f.boost = 0; T.step(0.9); o.ring.again = a.flown; g.cd = 0; T.at(g.x + g.r + 30, g.y, g.z - 50); T.step(0.9); o.ring.wide = a.flown;
    // what the fake renderer is asked to draw for the rings
    let lines = 0; T.at(g.x, g.y, g.z - 120); a.draw({ add() { lines++; } }); o.ring.lines = lines;
    return o; });
  check(`${id}: A6 two ${lay.name}S stand in the arena, clear of the cover, the devices, the turret spots, the boss and the way in, with nothing standing in line with the way through; each is solid above and at its legs, open under and over, and stops a shot`,
    lay.spans === 2 && lay.bad.filter((q) => q[0] === 'span' || q[0].startsWith('lane')).length === 0 && lay.blocked === 0 && lay.span.every((s) => s.room >= 12 && s.slab && s.leg && s.under && s.over && s.stops), JSON.stringify({ span: lay.span, bad: lay.bad, blocked: lay.blocked }));
  check(`${id}: A6 the ship can be flown under each of them and over each of them without touching anything`, lay.fly.every((q) => q === '0/0'), JSON.stringify(lay.fly));
  check(`${id}: A7 four rings to fly through (one under each span): through one fills the boost tank and scores, it then rests, and a pass beside it counts for nothing`,
    lay.gates === 4 && lay.bad.filter((q) => q[0] === 'gate').length === 0 && lay.ring.flown === 1 && lay.ring.boost && lay.ring.score === 150 && /RING/.test(lay.ring.note) && lay.ring.rest && lay.ring.again === 1 && lay.ring.wide === 1 && lay.ring.lines >= 4, JSON.stringify({ ring: lay.ring, bad: lay.bad }));

  // ---- A4: the arena's own hazard, on a rhythm --------------------------------------------------------------
  await fresh();
  const hz = await ev(() => { const P = window.__palax, T = window.T, w = P.world, a = w.arena, bs = w.boss, cz = a.cz, H = a.def.hazard; T.start();
    const live = () => H.fence ? a.fences.filter((q) => q.on) : a.haz.hazards.filter((q) => q.on);
    const r1 = (v) => Math.round(v * 10) / 10, where = (q) => H.fence ? [q.x0, q.z0 - cz, q.x1, q.z1 - cz].map(r1).join() : [q.x, q.z - cz].map(r1).join();
    const o = { name: H.name, sitesOk: lay0(), quietBefore: live().length };
    function lay0() { return H.sites.length >= 4; }
    // the first beat: the first two places, a warning, and nothing that hurts until the warning is over
    T.step(3.5, () => T.hold()); a.hzT = 0; T.step(0.1, () => T.hold()); o.first = live().map(where); o.note = w.notice; o.beats = a.beats;
    o.want = H.sites.slice(0, 2).map((s) => s.map(r1).join());
    const s0 = live()[0], sx = H.fence ? (s0.x0 + s0.x1) / 2 : s0.x, sz = H.fence ? (s0.z0 + s0.z1) / 2 : s0.z, gy = w.ground(sx, sz);
    w.god = false; T.hurt.length = 0; T.step(1.2, () => T.at(sx, gy + 30, sz)); o.warned = T.hurt.length;
    // sit in it when it comes: hurt. Then a pilot above it (or out of it) is not.
    T.step(1.6, () => { w.hp = 100; T.at(sx, gy + 30, sz); }); o.hit = T.hurt.length; o.dmg = T.hurt[0] ?? 0;
    T.step(6, () => T.hold()); o.over = live().length;
    a.hzT = 0; T.step(0.1, () => T.hold()); const s1 = live()[0], hx = H.fence ? (s1.x0 + s1.x1) / 2 : s1.x, hz = H.fence ? (s1.z0 + s1.z1) / 2 : s1.z;
    o.second = live().map(where); o.want2 = H.sites.slice(2, 4).map((s) => s.map(r1).join());
    T.hurt.length = 0; T.step(4, () => { w.hp = 100; if (H.fence) T.at(hx, w.ground(hx, hz) + 100, hz); else { const l = Math.hypot(hx, hz - cz) || 1, ox = hx + (hx / l) * 90, oz = hz + ((hz - cz) / l) * 90; T.at(ox, w.ground(ox, oz) + 30, oz); } }); o.clear = T.hurt.length; w.god = true;
    // it never comes up under the ship: with the ship on the next place, that place is passed over
    T.step(4, () => T.hold()); const nx = H.sites[4], px = H.fence ? (nx[0] + nx[2]) / 2 : nx[0], pz = cz + (H.fence ? (nx[1] + nx[3]) / 2 : nx[1]);
    T.at(px, w.ground(px, pz) + 25, pz); a.hzT = 0; P.sim(1 / 30, {}); o.skipped = !live().map(where).includes(nx.map(r1).join()) && live().length === 2;
    // it waits for the boss's set piece, and it keeps its rhythm
    T.step(7, () => T.hold()); bs.tSig = 0; let busy = false; for (let i = 0; i < 150 && !busy; i++) { T.hold(); T.clear(); P.sim(1 / 30, {}); busy = bs.pat.busy; }
    const b0 = a.beats; a.hzT = 0; T.step(0.3, () => T.hold()); o.waits = busy && a.beats === b0; bs.pat.clear(); bs.tSig = 1e9; T.step(0.2, () => T.hold()); o.then = a.beats === b0 + 1; o.every = Math.round(a.hzT);
    // and the boss holds its set piece while the hazard is marked or going off
    bs.pat.clear(); T.step(6, () => T.hold()); a.hzT = 0; T.step(0.2, () => T.hold()); const n0 = Object.values(bs.pat.launched).reduce((p, q) => p + q, 0), ch = () => bs.pat.charges.some((q) => q.on);
    bs.tSig = 0; let early = false; T.step(1.2, () => { T.hold(); if (ch()) early = true; }); o.held = a.live && !early;
    let came = false; T.step(9, () => { T.hold(); if (ch() || Object.values(bs.pat.launched).reduce((p, q) => p + q, 0) > n0) came = true; }); o.after = came; bs.pat.clear(); bs.tSig = 1e9;
    // a new attempt clears it
    P.game.startMission(false); P.game.frozen = true; o.reset = P.world.arena.beats === 0 && (H.fence ? P.world.arena.fences.every((q) => !q.on) : P.world.arena.haz.hazards.every((q) => !q.on));
    return o; });
  hazards.add(hz.name);
  check(`${id}: A4 ${W.hazard}: it goes off at the same places in the same order, warns before it hurts, hurts a pilot who stays in it and not one who ${W.fence ? 'climbs above it' : 'keeps out'}, never comes up under the ship, waits for the boss's set piece (and the boss for it), and returns every 11 seconds`,
    hz.name === W.hazard && hz.quietBefore === 0 && hz.first.join(';') === hz.want.join(';') && hz.note.startsWith(W.hazard) && hz.beats === 1 && hz.warned === 0 && hz.hit >= 1 && hz.dmg >= 7 && hz.over === 0 && hz.second.join(';') === hz.want2.join(';') && hz.clear === 0 && hz.skipped && hz.waits && hz.then && hz.every === 11 && hz.held && hz.after && hz.reset && lay.bad.filter((q) => q[0] === 'site').length === 0, JSON.stringify({ ...hz, bad: lay.bad }));

  // ---- A8 and B7: supply drops, and the boss breaking cover ----------------------------------------------------
  await fresh();
  const sup = await ev(() => { const P = window.__palax, T = window.T, w = P.world, a = w.arena, bs = w.boss, cz = a.cz; T.start(); T.step(0.2, () => T.hold());
    const inArena = () => w.pickups.filter((q) => q.active && q.pos.z > cz - 760);
    const o = { before: inArena().length, drops: [], notes: [] };
    // B7 does not begin until the first guard stage has fallen
    const c = a.cover[0]; T.at(c.x, c.y + c.h + 60, c.z - 120); a.smT = 0; P.sim(1 / 30, {}); o.early = !!a.sm; a.smT = 1e9;
    for (let k = 1; k <= 3; k++) { if (k === 2) { w.stats.ally = 1; w.wing.state = 'wing'; } w.arenaWave(k); o.notes.push(w.notice); T.step(0.3, () => T.hold()); o.drops.push(inArena().length); }
    o.n = w.supplyN; const pk = inArena(), s0 = a.supplySpot(0), s1 = a.supplySpot(1);
    o.under = pk.some((q) => Math.hypot(q.pos.x - s0[0], q.pos.z - s0[2]) < 4 && q.pos.y < a.spans[0].y0); o.onTop = pk.some((q) => Math.hypot(q.pos.x - s1[0], q.pos.z - s1[2]) < 4 && q.pos.y > a.spans[1].y1);
    o.kinds = pk.map((q) => q.kind).sort().join();
    // B7: the boss warns, then breaks the cover nearest the ship; the ship is not touched. Two goes bring a piece down.
    T.step(5, () => T.hold()); const near = a.cover.filter((q) => q.state < 2).sort((p, q) => Math.hypot(p.x, p.z - cz + 330) - Math.hypot(q.x, q.z - cz + 330))[0];
    const hp0 = near.hp; w.god = false; T.hurt.length = 0; const hold = () => { w.hp = 100; T.at(near.x, near.y + near.h + 50, near.z - 110); };
    hold(); a.smT = 0; P.sim(1 / 30, {}); o.picked = a.sm && a.sm.c === near; o.note = w.notice; T.step(1.0, hold); o.warning = near.hp === hp0; let lines = 0; a.draw({ add() { lines++; } }); o.lines = lines;
    T.step(1.0, hold); o.took = hp0 - near.hp; o.state = near.state; o.smashed = a.smashed; o.shipHurt = T.hurt.length;
    a.smT = 0; T.step(2.2, hold); o.state2 = near.state; o.next = Math.round(a.smT); w.god = true;
    // a stunned boss breaks nothing
    bs.stag.cd = 0; bs.stag.trip(); a.smT = 0; T.at(a.cover[1].x, a.cover[1].y + 200, a.cover[1].z - 100); P.sim(1 / 30, {}); o.stunned = !!a.sm; bs.stag.reset(); bs.stag.cd = 1e9;
    return o; });
  check(`${id}: A8 nothing lies in the arena at the start; a supply drop comes at each part of the fight (one under a span, one on top of the other), and a saved wingman brings a repair when the core opens`,
    sup.before === 0 && sup.drops.join() === '1,3,4' && sup.n === 4 && sup.under && sup.onTop && /SUPPLY DROP/.test(sup.notes[0]) && /DROPS A REPAIR/.test(sup.notes[1]) && /repair/.test(sup.kinds), JSON.stringify(sup));
  check(`${id}: B7 once a guard stage has fallen the boss breaks the cover nearest the ship: a warning first, 130 off the cover, nothing off the ship, and a second go brings it down; not while it is stunned`,
    !sup.early && sup.picked && sup.warning && sup.lines >= 3 && sup.took === 130 && sup.state === 1 && sup.smashed === 1 && sup.shipHurt === 0 && sup.state2 === 2 && sup.next >= 14 && !sup.stunned && sup.note.length > 8, JSON.stringify(sup));

  // ---- A9 and A10: the edge that can be seen, and light and weather that follow the fight --------------------------
  await fresh();
  const env = await ev(() => { const P = window.__palax, T = window.T, w = P.world, a = w.arena, bs = w.boss, f = w.flight, cz = a.cz; T.start();
    /* 0.26: only the lines of the edge itself are counted (its sides and its ceiling). The count used to be of everything the arena draws, and in the larger arena the rings come and go from that as the ship crosses it. */
    const lines = () => { let n = 0; const cx = w.route(f.pos.z).cx; a.draw({ add(x, y) { if (Math.abs(Math.abs(x - cx) - 561) < 2 || Math.abs(y - 384) < 1) n++; } }); return n; };
    const o = {};
    // in the middle of the arena nothing of the edge is drawn; near a side it is, more as the ship closes on it
    const z = bs.origin.z - 330, y = w.ground(0, z) + 90;
    f.reset(0, y, z, 0); w.noBounds = false; P.sim(1 / 30, {}); o.mid = lines(); o.midWarn = w.warn; o.midEdge = a.edge > 200;
    const zs = bs.origin.z - 60, LIM = 561, TOP = 384; /* 0.26: the arena's side was 431 off the middle and its ceiling 300 */ f.reset(LIM - 131, y, zs, -90); w.noBounds = false; P.sim(1 / 60, {}); const h1 = f.heading.x; f.reset(h1 > 0 ? LIM - 171 : 171 - LIM, y, zs, -90); w.noBounds = false; P.sim(1 / 60, {}); o.far = lines();
    let warned = false, turned = false, seen = 0, t = 0; while (t < 6 && !turned) { T.clear(); P.sim(1 / 30, {}); t += 1 / 30; if (w.warn === 'ARENA EDGE') warned = true; seen = Math.max(seen, lines()); if (f.autoT > 0) turned = true; }
    Object.assign(o, { warned, turned, near: seen, hurt: T.hurt.length });
    // the ceiling too
    f.reset(0, TOP - 30, z, 0); w.noBounds = false; P.sim(1 / 60, {}); o.top = lines();
    // the light: a step at each part of the fight, and the storm when the boss rages
    T.hold(); T.step(3, () => T.hold()); const g0 = [...w.fx.grade.mul], steps = [w.fx.fightLight];
    for (let k = 1; k <= 3; k++) { w.arenaWave(k); T.step(2.5, () => T.hold()); steps.push(w.fx.fightLight); }
    o.steps = steps.join(); o.dimmer = w.fx.grade.mul[2] < g0[2] - 0.02; o.storm0 = +w.storm.toFixed(2);
    bs.rage = true; T.step(7, () => { bs.rage = true; T.hold(); }); o.storm = +w.storm.toFixed(2);
    o.wrecks = a.wrecks.length;
    // a new attempt: the light is as it was
    P.game.startMission(false); P.game.frozen = true; T.start(); T.step(3, () => T.hold()); o.back = P.world.fx.fightLight === 0 && P.world.storm < 0.05;
    return o; });
  check(`${id}: A9 the arena's edge can be seen: nothing is drawn from the middle, a fence of light shows as the ship nears a side or the ceiling, a warning comes before the turn back, and it does no harm`,
    env.mid < env.far && env.far < env.near && env.near - env.mid >= 14 && env.top - env.mid >= 8 && env.midWarn === '' && env.midEdge && env.warned && env.turned && env.hurt === 0, JSON.stringify(env));
  check(`${id}: A10 the light takes a step at each part of the fight and the storm comes in when the boss rages; two wrecks of the lost squadron lie in the arena, clear of everything and not solid; a new attempt puts the light back`,
    env.steps === '0,1,2,3' && env.dimmer && env.storm0 < 0.05 && env.storm > 0.2 && env.wrecks === 2 && lay.bad.filter((q) => q[0] === 'wreck').length === 0 && env.back, JSON.stringify(env));

  // ---- B4, B6 and B8: shots sent back, weak points on a rhythm, a job for each weapon --------------------------------
  await fresh();
  const wk = await ev(() => { const P = window.__palax, T = window.T, w = P.world, bs = w.boss, f = w.flight, V = f.pos.constructor; T.start(); T.step(0.3, () => T.hold());
    const o = {}, live = () => bs.nodes.filter((n) => n.alive && n.targetable);
    // B6: one guard part at a time is marked; it takes 1.75 times as much; the mark moves on
    const m0 = bs.weak; o.marked = !!m0 && live().includes(m0); o.parts = live().length;
    const other = live().find((n) => n !== m0); let h = m0.hp; m0.hit(8, m0.pos); o.open = +(h - m0.hp).toFixed(1); h = other.hp; other.hit(8, other.pos); o.shut = +(h - other.hp).toFixed(1);
    const seen = new Set([m0.name + live().indexOf(m0)]); T.step(11, () => { T.hold(); if (bs.weak) seen.add(bs.weak.name + live().indexOf(bs.weak)); }); o.moved = seen.size;
    // B8: what each weapon is for
    o.jobs = [...new Set([...bs.nodes, ...bs.more.filter((q) => q.role === 'weapon'), bs.core].map((q) => w.weakTo(q)))].sort().join();
    o.core = w.weakTo(bs.core); o.vs = [w.vs('blast', bs.core), w.vs('missile', bs.core), w.vs('bomb', bs.core)].join();
    // a ground turret takes double from a missile and plain damage from anything else
    w.spawnArenaTurrets(1); for (let i = 0; i < 90; i++) { T.hold(); P.sim(1 / 30, {}); } const tu = w.enemies.find((e) => e.alive && e.kind === 'turret' && e.rose);
    if (tu) { o.turret = w.weakTo(tu); const d = new V(0, -1, 0), hp = tu.hp; w.spawnMissile(new V(tu.pos.x, tu.pos.y + 14, tu.pos.z), d, 0, tu, 200, 90, 10, 2); let n = 0; while (tu.hp === hp && tu.alive && n++ < 40) P.sim(1 / 60, {}); o.missile = hp - tu.hp; }
    // B4: a shot rolled through in a boss fight flies back at the boss, three times as hard
    for (const q of w.bolts) q.active = false; const all = () => [...bs.nodes, ...bs.more, bs.core].reduce((n, q) => n + Math.max(0, q.hp), 0); T.clear(); const tot0 = all(), ret0 = w.fight.returned, sc0 = w.stats.score;
    T.hold(); P.sim(1 / 60, {}); const d2 = new V(0, 0, -1); w.spawnBolt(f.pos.x, f.pos.y, f.pos.z + 30, d2, 120, 6, 1, 0xffffff, 5, 3);
    let back = null; for (let i = 0; i < 40 && !back; i++) { f.barrel = 0.5; P.sim(1 / 60, {}); back = w.bolts.find((q) => q.active && q.owner === 4) ?? null; }
    o.back = !!back; if (back) { o.dmg = back.dmg; o.away = back.vz > 0; } o.note = w.notice; o.returned = w.fight.returned - ret0; o.score = w.stats.score - sc0;
    T.step(3, () => T.hold()); o.landed = +(tot0 - all()).toFixed(1); o.gone = !w.bolts.some((q) => q.active && q.owner === 4);
    // with one guard part left there is no mark
    for (const q of live().slice(1)) q.hit(9999, q.pos); T.step(0.2, () => T.hold()); o.left = live().length; o.lone = bs.weak === null || live().length !== 1;
    return o; });
  check(`${id}: B6 one guard part at a time stands open and takes 1.75 times as much; the mark moves round the parts, and there is none when one is left`,
    wk.marked && wk.parts >= 2 && wk.open === 14 && wk.shut === 8 && wk.moved >= 2 && wk.lone, JSON.stringify(wk));
  check(`${id}: B8 every part of the boss has a weapon that does double against it (the charged shot against the core), and a missile does double against a ground turret`,
    wk.core === 'blast' && wk.vs === '2,1,1' && !wk.jobs.split(',').includes('') && wk.turret === 'missile' && wk.missile === 20, JSON.stringify({ jobs: wk.jobs, core: wk.core, vs: wk.vs, turret: wk.turret, missile: wk.missile }));
  check(`${id}: B4 a shot rolled through in a boss fight is sent back at the boss three times as hard, and lands`,
    wk.back && wk.dmg === 18 && wk.away && wk.returned === 1 && wk.score >= 25 && wk.landed >= 18 && wk.gone, JSON.stringify({ back: wk.back, dmg: wk.dmg, away: wk.away, returned: wk.returned, score: wk.score, landed: wk.landed, note: wk.note }));

  // ---- B9 and B10: the last stand, and the fight's score ----------------------------------------------------------
  await fresh();
  const end = await ev(() => { const P = window.__palax, T = window.T, w = P.world, bs = w.boss; T.start(); T.step(0.3, () => T.hold());
    const o = { on: w.fight.on };
    // one phase with damage taken, the rest clean
    w.fight.hurt = 5; T.openCore(); o.state = bs.state; o.parts = w.fight.parts; o.phases = w.fight.phases; o.clean = w.fight.clean;
    const m = bs.core.maxHp, wp = bs.more.filter((q) => q.role === 'weapon' && q.alive).length;
    bs.core.hp = m * 0.2; T.step(0.3, () => T.hold()); o.early = bs.last;
    bs.core.hit(m * 0.06, bs.core.pos); T.step(0.1, () => T.hold());
    Object.assign(o, { last: bs.last, banner: w.bannerTitle, weapons: wp, left: bs.more.filter((q) => q.role === 'weapon' && q.alive).length, parts2: w.fight.parts, need: bs.stag.need });
    const h = bs.core.hp; bs.core.hit(30, bs.core.pos); o.shed = bs.core.hp === h; T.step(1.6, () => T.hold()); bs.core.hit(m * 0.02, bs.core.pos); o.open = bs.core.hp < h; o.light = w.fx.fightLight;
    // its set piece comes round faster
    bs.tSig = 1e9; T.step(0.1, () => T.hold()); bs.tSig = 0; T.step(0.4, () => T.hold()); o.tSig = Math.round(bs.tSig); bs.pat.clear(); bs.tSig = 1e9;
    // the kill, and what the fight was worth
    const sc0 = w.stats.score, t = w.fight.t; bs.core.hit(9999, bs.core.pos); T.step(0.5, () => T.hold()); let n = 0; while (!w.fight.bonus && n++ < 400) { T.clear(); P.sim(1 / 30, {}); }
    const f = w.fight; Object.assign(o, { dead: bs.state, bonus: f.bonus, want: f.parts * 100 + f.clean * 400 + Math.round(Math.max(0, 170 - f.t)) * 6, cleanEnd: f.clean, phasesEnd: f.phases, grade: +w.stats.fight.toFixed(2), scored: w.stats.score - sc0 >= f.bonus + 2000, off: !f.on, t: Math.round(t) });
    // a new attempt starts the count again
    P.game.startMission(false); P.game.frozen = true; const w2 = P.world; o.reset = !w2.boss.last && w2.fight.bonus === 0 && w2.fight.parts === 0 && w2.boss.stag.need === 150;
    return o; });
  check(`${id}: B9 below 15% the boss makes a last stand: its remaining weapons fall away (unscored), nothing gets through for a moment, then it is easier to stagger and its set piece comes round twice as fast`,
    !end.early && end.last && end.banner === 'LAST STAND' && end.left === 0 && end.parts2 === end.parts && end.need === 110 && end.shed && end.open && end.light === 4 && end.tSig <= 6 && end.reset, JSON.stringify(end));
  check(`${id}: B10 the fight is scored: every part shot away, every phase flown clean (not the one with damage taken) and a quick kill, paid into the score and the grade`,
    end.on && end.parts >= 2 && end.phases >= 1 && end.clean === end.phases - 1 && end.bonus === end.want && end.bonus > 0 && end.cleanEnd === end.phasesEnd - 1 && end.grade > 0 && end.grade <= 1 && end.scored && end.off, JSON.stringify(end));
  await p.close();
}
if (!only.length) check('A4 each world has a hazard of its own', hazards.size === 5, [...hazards].join(', '));
check('no errors in the console', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
