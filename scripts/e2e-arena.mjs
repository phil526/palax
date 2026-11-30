// 0.19 checks: the five boss arenas (their own layout, cover that breaks, ground that changes with
// the fight, devices to turn on the boss) and the boss fights (weapons shot off, stagger, attacks
// broken while they charge, a set piece for each phase). Needs a server (npm run dev or preview).
//   node scripts/e2e-arena.mjs [url] [world ...]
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

// what each world should have: its arena, its cover and devices, the weapons that can be shot off,
// what stops when they are gone, and the set pieces of its fight
const WORLDS = {
  koran: { arena: 'THE SCRAP PIT', cover: 6, weapons: ['LEFT GRINDER ARM', 'RIGHT GRINDER ARM', 'MISSILE RACK'], sigs: ['GROUND STOMP', 'MORTAR RAIN', 'BARRAGE WALL'] },
  velta: { arena: 'THE ROOT RING', cover: 4, weapons: ['VENOM GLAND', 'SPORE SAC'], stops: ['sweep', 'spores'], sigs: ['THORN LASH', 'ROOT QUAKE', 'SPORE WALL'] },
  draxis: { arena: 'THE FOUNDRY PLATFORM', cover: 5, weapons: ['ARM CANNON', 'LEFT SHIN VENT', 'RIGHT SHIN VENT'], stops: ['fissure'], sigs: ['ROCKET RAIN', 'GROUND SLAM', 'REACTOR SCYTHE'] },
  nexus: { arena: 'THE GUN DECK', cover: 4, weapons: ['MAIN GUN', 'BOW BATTERY', 'BRIDGE GUN'], stops: ['fireBeam', 'sweep'], sigs: ['BROADSIDE', 'LANCE SWEEP', 'DEPTH CHARGES'] },
  lyria: { arena: 'THE CRATER', cover: 5, weapons: ['TIP LENS', 'RING ANCHOR'], stops: ['sweep', 'shards'], sigs: ['RESONANCE RING', 'PRISM SWEEP', 'STATIC WALL'] },
};
const profiles = {};

for (const [id, W] of Object.entries(WORLDS)) {
  if (only.length && !only.includes(id)) continue;
  const p = await open('?test&level=' + id);
  const ev = (f, a) => p.evaluate(f, a);
  // helpers that live in the page
  await ev(() => {
    const P = window.__palax, T = window.T = {
      get w() { return P.world; },
      // (the arena's own hazard and the boss breaking cover, both 0.20, are held off: scripts/e2e-fight.mjs checks those)
      start() { const w = P.world; w.god = true; w.skipIntro = true; w.warp(5); P.sim(1.5, {}); w.arena.hzT = 1e9; w.arena.smT = 1e9; },
      // the place the ship is held: in front of the boss, clear of the ground, facing it
      y0() { const w = P.world, o = w.boss.origin; return Math.max(o.y + 120, w.ground(0, o.z - 330) + 100); },
      hold(dx = 0, dy = 0) { const w = P.world; w.debugFree(dx, T.y0() + dy, w.boss.origin.z - 330); },
      clear() { for (const e of P.world.enemies) if (e.alive) e.escape(); },
      step(sec, fn) { let t = 0; while (t < sec) { if (fn) fn(t); T.clear(); P.sim(1 / 30, {}); t += 1 / 30; } },
      // break the guards stage by stage; returns the states it went through
      openCore(stopAt = 'core') { const bs = P.world.boss; for (let s = 0; s < 8 && bs.state !== stopAt; s++) { for (const q of bs.nodes.filter((n) => n.alive && n.targetable)) q.hit(9999, q.pos); T.step(2.6, () => T.hold()); } bs.stag.reset(); bs.pat.clear(); },
      weapons() { return P.world.boss.more.filter((m) => m.role === 'weapon'); },
      // set off this phase's set piece and wait for it to start charging; the charge point, or null
      charge() { const bs = P.world.boss; bs.stag.reset(); bs.tSig = 0; let c = null; for (let i = 0; i < 120 && !c; i++) { T.hold(); T.clear(); P.sim(1 / 30, {}); c = bs.pat.charges.find((q) => q.on && !/BEAM|MAIN GUN$/.test(q.name)) ?? null; } return c; },
    };
  });
  const fresh = () => ev((id) => { const P = window.__palax; P.game.level = id; P.game.startMission(false); P.game.frozen = true; P.world.god = false; P.world.boss.quiet = false; }, id);

  // ---- A1 and A2: the arena's own layout, and cover that breaks ---------------------------------
  await fresh();
  const lay = await ev(() => { const P = window.__palax, T = window.T, w = P.world, a = w.arena, bs = w.boss, f = w.flight, V = f.pos.constructor;
    const o = { early: a.devices.some((d) => d.targetable) }; T.start();
    Object.assign(o, { name: a.def.name, cover: a.cover.length, devices: a.devices.length, coverName: a.def.coverName, deviceName: a.def.deviceName });
    o.off = a.cover.filter((c) => Math.abs(c.y - w.ground(c.x, c.z)) > 1).length;
    // the way in, and the air in front of the boss, are open
    let blocked = 0; for (let dz = -744; dz <= -150; dz += 8) for (const dx of [-60, 0, 60]) for (const y of [40, 120]) if (a.solidAt(dx, bs.origin.y + y, bs.origin.z + dz, 6)) blocked++;
    o.blocked = blocked;
    // the shape of the ground, to compare one world with another
    const base = w.ground(0, bs.origin.z - 660), prof = []; let lo = 1e9, hi = -1e9;
    for (let dz = -600; dz <= 600; dz += 60) for (let dx = -400; dx <= 400; dx += 50) { const h = Math.round(w.ground(dx, bs.origin.z + dz) - base); prof.push(h); if (Math.abs(dx) < 380) { lo = Math.min(lo, h); hi = Math.max(hi, h); } }
    o.prof = prof; o.relief = hi - lo;
    // cover is solid, and stops a shot from the boss
    const c = a.cover[0], mid = c.y + c.h * 0.5;
    o.solid = !!a.solidAt(c.x, mid, c.z, 4) && !a.solidAt(c.x, c.y + c.h + 30, c.z, 4);
    const d = new V(c.x - bs.core.pos.x, 0, c.z - bs.core.pos.z).normalize(), sx = c.x - d.x * 90, sz = c.z - d.z * 90;
    T.hold(); bs.quiet = true; T.step(0.5, () => T.hold()); for (const q of w.bolts) q.active = false;
    w.spawnBolt(sx, mid, sz, d, 150, 9, 1, 0xffffff, 5, 3);
    const mine = w.bolts.find((q) => q.active && q.owner === 1); let past = 0; const hp0 = c.hp;
    T.step(1.6, () => { T.hold(); if (mine && mine.active && (mine.x - c.x) * d.x + (mine.z - c.z) * d.z > c.r) past++; });
    o.stopped = !!mine && !mine.active && past === 0 && c.hp === hp0 - 9;
    // and one from the ship: its guns chew through it
    const c2 = a.cover[1], hp2 = c2.hp, m2 = c2.y + c2.h * 0.5;
    for (let i = 0; i < 90; i++) { T.clear(); f.pos.set(c2.x, m2, c2.z - 170); f.q.setFromUnitVectors(new V(0, 0, 1), new V(0, 0, 1)); f.vel.set(0, 0, 0); w.step(1 / 60, { pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false, fire: true, lock: false, missile: false, bomb: false, dodge: 0 }); }
    o.shot = Math.round(hp2 - c2.hp);
    // it cracks at half and comes down at nothing; what is left is low enough to fly over
    const states = [c.state]; for (let i = 0; i < 12 && c.state < 2; i++) { a.stop(c.x, mid, c.z, 40); if (states[states.length - 1] !== c.state) states.push(c.state); }
    o.states = states.join(); o.gone = !a.solidAt(c.x, mid, c.z, 4) && !a.stop(c.x, mid, c.z, 40) && c.meshes.map((m) => +m.visible).join('') === '001';
    // a blast damages every piece near it
    const c3 = a.cover[2], hp3 = c3.hp; a.blast(new V(c3.x + 10, c3.y + 10, c3.z), 60, 80); o.blast = hp3 - c3.hp;
    return o; });
  profiles[id] = lay.prof;
  check(`${id}: A1 the fight is in ${W.arena}: its own ground, with relief, and the way in left open`, lay.name === W.arena && lay.relief >= 18 && lay.blocked === 0, JSON.stringify({ name: lay.name, relief: lay.relief, blocked: lay.blocked }));
  check(`${id}: A2 ${W.cover} pieces of cover stand on the ground; they stop the boss's shots, are worn down by the ship's, crack at half and fall`, lay.cover === W.cover && lay.off === 0 && lay.solid && lay.stopped && lay.shot > 20 && lay.states === '0,1,2' && lay.gone && lay.blast === 80, JSON.stringify({ cover: lay.cover, off: lay.off, solid: lay.solid, stopped: lay.stopped, shot: lay.shot, states: lay.states, gone: lay.gone, blast: lay.blast, kind: lay.coverName }));

  // ---- A3: the ground changes as the fight moves on ------------------------------------------------
  await fresh();
  const chg = await ev(() => { const P = window.__palax, T = window.T, w = P.world, a = w.arena, bs = w.boss; T.start();
    const oz = bs.origin.z, grid = () => { const g = []; for (let dz = -936; dz <= 897; dz += 13) for (let dx = -546; dx <= 546; dx += 13) g.push(w.ground(dx, oz + dz)); return g; }; /* 0.26: the arena is 30% larger, and so is the patch looked at */
    const diff = (A, B) => { let n = 0; for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) n++; return n; };
    const under = () => { const g = []; for (let dz = -130; dz <= 130; dz += 12) for (let dx = -70; dx <= 70; dx += 12) g.push(w.ground(dx, oz + dz)); return g; };
    const g0 = grid(), u0 = under(), o = { titles: a.def.edits.map((e) => e.title), n: [], done: [], slow: 0 }, spots = new Map();
    let prev = g0;
    for (let k = 1; k <= 3; k++) {
      w.arenaWave(k);
      let t = 0; while (t < 4.2) { T.hold(); T.clear(); const t0 = performance.now(); P.sim(1 / 30, {}); o.slow = Math.max(o.slow, performance.now() - t0); t += 1 / 30;
        for (const e of w.enemies) if (e.rose && !spots.has(e)) spots.set(e, w.ground(e.pos.x, e.pos.z)); }
      const g = grid(); o.n.push(diff(prev, g)); o.done.push(a.done); prev = g;
    }
    o.total = diff(g0, prev); o.under = diff(u0, under());
    // the ground turrets that rose during the fight still stand on what they rose from, and cover that lost its footing has fallen
    o.turrets = spots.size; o.moved = [...spots].filter(([e, y]) => w.ground(e.pos.x, e.pos.z) !== y).length;
    o.float = a.cover.filter((c) => c.state < 2 && Math.abs(c.y - w.ground(c.x, c.z)) > 1).length;
    o.devOff = a.devices.filter((d) => Math.abs(d.pos.y - d.lift - w.ground(d.x, d.z)) > 1).length;
    o.sea = a.def.sea !== undefined ? Math.round(a.seaY - w.ground(0, oz)) : null;
    o.slow = Math.round(o.slow);
    // a new attempt puts everything back
    P.game.startMission(false); P.game.frozen = true; const w2 = P.world; T.start();
    o.back = diff(g0, (() => { const g = []; for (let dz = -936; dz <= 897; dz += 13) for (let dx = -546; dx <= 546; dx += 13) g.push(w2.ground(dx, w2.boss.origin.z + dz)); return g; })());
    o.done0 = w2.arena.done;
    return o; });
  check(`${id}: A3 the arena changes three times as the fight moves on (${chg.titles.join(' / ')}), never under the boss or the ground turrets, and a new attempt puts it back`, chg.done.join() === '1,2,3' && chg.n.every((n) => n > 12) && chg.under === 0 && chg.turrets === 4 && chg.moved === 0 && chg.float === 0 && chg.devOff === 0 && chg.back === 0 && chg.done0 === 0 && chg.slow < 120, JSON.stringify({ n: chg.n, done: chg.done, under: chg.under, turrets: chg.turrets, moved: chg.moved, float: chg.float, devOff: chg.devOff, sea: chg.sea, back: chg.back, slowestStepMs: chg.slow }));

  // ---- A5: something in the arena to turn on the boss ------------------------------------------------
  await fresh();
  const dev = await ev(() => { const P = window.__palax, T = window.T, w = P.world, a = w.arena, bs = w.boss; T.start(); T.step(0.3, () => T.hold());
    const o = { n: a.devices.length, live: a.devices.filter((d) => d.targetable && w.targets.includes(d)).length, name: a.def.deviceName };
    const hp0 = bs.totalHp, sc0 = w.stats.score, d = a.devices[0];
    d.hit(20, d.pos); o.dented = d.alive && d.hp < d.maxHp; d.hit(60, d.pos);
    Object.assign(o, { gone: !d.alive && !d.targetable, used: a.used, hurt: Math.round(hp0 - bs.totalHp), stunned: bs.stunned, score: w.stats.score - sc0, note: w.notice, banner: w.bannerTitle, state: bs.state });
    T.step(0.2, () => T.hold()); o.listed = w.targets.includes(d); o.coreOpen = bs.core.targetable;
    return o; });
  check(`${id}: A5 three ${dev.name}S can be shot: one going up hurts the boss, staggers it and scores`, dev.n === 3 && dev.live === 3 && dev.dented && dev.gone && dev.used === 1 && dev.hurt >= 60 && dev.stunned && dev.score >= 300 && !dev.listed && dev.coreOpen && dev.banner === 'STAGGERED', JSON.stringify(dev));
  check(`${id}: A5 nothing in the arena can be shot before the fight begins`, !lay.early);

  // ---- B1: weapons that can be shot off --------------------------------------------------------------
  await fresh();
  const wpn = await ev((W) => { const P = window.__palax, T = window.T, w = P.world, bs = w.boss; T.start(); T.step(0.3, () => T.hold());
    const ws = T.weapons(), o = { names: ws.map((q) => q.name), live: ws.filter((q) => q.targetable && w.targets.includes(q)).length, max0: bs.totalMax, hp0: bs.totalHp };
    // what the boss does over half a minute with the core open: with its weapons, and with them shot off
    T.openCore(); o.state = bs.state;
    const watch = (W.stops ?? []), n = {}, missiles = { n: 0 }, swings = { n: 0 };
    for (const k of watch) { const f0 = bs[k].bind(bs); n[k] = 0; bs[k] = (...q) => { n[k]++; return f0(...q); }; }
    const sm = w.spawnEnemyMissile.bind(w); w.spawnEnemyMissile = (...q) => { missiles.n++; return sm(...q); };
    const run = (sec) => { for (const k of watch) n[k] = 0; missiles.n = 0; swings.n = 0; let fired = 0;
      const sb = w.spawnBolt.bind(w); w.spawnBolt = (...q) => { if (q[6] === 1) fired++; return sb(...q); };
      T.step(sec, () => { T.hold(); bs.stag.reset(); bs.tSig = 99; bs.core.hp = bs.core.maxHp * 0.6; if (bs.arms) for (const a of bs.arms) if (a.phase && a.phase !== 0 && a.tgt && !a.tgt.alive) swings.n++; });
      delete w.spawnBolt; return { ...n, missiles: missiles.n, fired, deadArmSwings: swings.n }; };
    o.with = run(32);
    const sc0 = w.stats.score; for (const q of T.weapons()) { q.hit(q.maxHp - 1, q.pos); q.hit(9999, q.pos); }
    T.step(0.2, () => T.hold());
    Object.assign(o, { left: T.weapons().filter((q) => q.alive).length, shown: T.weapons().filter((q) => w.targets.includes(q)).length, score: w.stats.score - sc0, bar: bs.totalMax === o.max0 });
    o.without = run(32);
    delete w.spawnEnemyMissile; for (const k of watch) delete bs[k];
    return o; }, W);
  const stopsOk = (W.stops ?? ['missiles']).every((k) => wpn.with[k] > 0 && wpn.without[k] === 0);
  check(`${id}: B1 its weapons (${W.weapons.join(', ')}) can each be shot off, and what they fired stops (${(W.stops ?? ['missiles']).join(', ')}) while the rest of the fight goes on`, wpn.names.join() === W.weapons.join() && wpn.live === W.weapons.length && wpn.state === 'core' && wpn.left === 0 && wpn.shown === 0 && stopsOk && wpn.without.fired > 20 && wpn.without.deadArmSwings === 0 && wpn.bar, JSON.stringify(wpn));

  // ---- B2: stagger -------------------------------------------------------------------------------------
  await fresh();
  const stg = await ev(() => { const P = window.__palax, T = window.T, w = P.world, bs = w.boss; T.start(); T.step(0.3, () => T.hold());
    const o = {}, burst = (n) => { const ts = [...bs.nodes.filter((q) => q.alive && q.targetable), ...T.weapons()]; for (let i = 0; i < n && !bs.stunned; i++) { const q = ts[i % ts.length]; q.hit(30, q.pos); } };
    // a few hits spread out do nothing: the meter drains
    burst(2); o.part = +bs.stagger.toFixed(2); T.step(6, () => T.hold()); o.drained = +bs.stagger.toFixed(2); o.calm = !bs.stunned;
    // a burst fills it
    burst(8); o.stunned = bs.stunned; o.banner = w.bannerTitle; o.state = bs.state;
    let fired = 0; const sb = w.spawnBolt.bind(w); w.spawnBolt = (...q) => { if (q[6] === 1) fired++; return sb(...q); };
    T.step(0.5, () => T.hold()); o.open = bs.core.targetable && w.targets.includes(bs.core);
    // the open core can be brought to half and no lower
    const m = bs.core.maxHp; bs.core.hit(m * 0.2, bs.core.pos); o.took = +(1 - bs.core.hp / m).toFixed(2); bs.core.hit(9999, bs.core.pos); o.floor = +(bs.core.hp / m).toFixed(2); o.alive = bs.state === 'turrets';
    T.step(3.5, () => T.hold()); o.quiet = fired; delete w.spawnBolt;
    T.step(1, () => T.hold()); o.over = !bs.stunned; o.shut = !bs.core.targetable; const hp = bs.core.hp; bs.core.hit(50, bs.core.pos); o.armoured = bs.core.hp === hp;
    // it cannot be staggered again straight away, but can later
    burst(8); o.again = bs.stunned; T.step(7.5, () => T.hold()); burst(8); o.later = bs.stunned; o.count = bs.stag.count;
    // with the core open, a staggered boss takes half as much again
    T.openCore(); bs.core.hp = m; bs.core.hit(40, bs.core.pos); o.plain = Math.round(m - bs.core.hp); bs.stag.reset(); bs.stag.trip(); const h1 = bs.core.hp; bs.core.hit(40, bs.core.pos); o.boosted = Math.round(h1 - bs.core.hp);
    return o; });
  check(`${id}: B2 a burst of hits staggers the boss: it stops firing, its core lies open (to half, no lower), then it recovers and cannot be staggered again at once`, stg.part > 0.3 && stg.drained === 0 && stg.calm && stg.stunned && stg.banner === 'STAGGERED' && stg.open && stg.took === 0.2 && stg.floor === 0.5 && stg.alive && stg.quiet === 0 && stg.over && stg.shut && stg.armoured && !stg.again && stg.later && stg.count === 2 && stg.plain === 40 && stg.boosted === 60, JSON.stringify(stg));

  // ---- B3 and B5: the set piece of each phase, its warning, its way out, and breaking it ------------------
  await fresh();
  const sig = await ev(() => { const P = window.__palax, T = window.T, w = P.world, bs = w.boss, f = w.flight; T.start(); bs.quiet = true;
    const hurt = []; const dp = w.damagePlayer.bind(w); w.damagePlayer = (d, from) => { hurt.push(d); return dp(d, from); };
    const total = () => Object.entries(bs.pat.launched).filter(([k]) => k !== 'broken').reduce((s, [, v]) => s + v, 0);
    const kindNow = (before) => Object.keys(bs.pat.launched).find((k) => k !== 'broken' && (bs.pat.launched[k] ?? 0) > (before[k] ?? 0));
    const out = { phases: [], rear: 0 };
    // one go at this phase's set piece. `dodge`: do what the warning says.
    const go = (dodge) => {
      for (const q of w.bolts) q.active = false;
      const c = T.charge(); if (!c) return { name: null };
      const r = { name: c.name, note: w.notice, listed: w.targets.includes(c) && c.role === 'charge', ahead: (c.pos.z - f.pos.z) > 0 };
      const before = { ...bs.pat.launched }; hurt.length = 0;
      const wallX = []; const sb = w.spawnBolt.bind(w); w.spawnBolt = (...q) => { if (q[6] === 1) { wallX.push(q[0]); if ((q[0] - f.pos.x) * f.heading.x + (q[1] - f.pos.y) * f.heading.y + (q[2] - f.pos.z) * f.heading.z < 0) out.rear++; } return sb(...q); };
      let kind = null, dx = 0, dy = 0, spot = null;
      T.step(9, () => {
        if (!kind) { kind = kindNow(before) ?? null;
          if (kind === 'wall') { const col = (s) => wallX.filter((x) => Math.abs(x - s * 52) < 10).length, side = col(-1) < col(1) ? -1 : 1; r.cols = [col(-1), col(1)]; if (dodge) dx = side * 52; }
          if (kind === 'scythe' && dodge) dy = 75;
          if (kind === 'ring') dy = dodge ? 0 : 22 - 100; // stay high, or sit just above the ground in its way
          if (kind === 'mortar') { // fly into one of the marked places, or through the gap
            const hz = bs.pat.hazards.filter((h) => h.on), xs = hz.map((h) => h.x), z = hz[0].z, x0 = f.pos.x;
            const gap = [-2, -1, 0, 1, 2].map((i) => x0 + i * 60).find((x) => !xs.some((q) => Math.abs(q - x) < 8));
            spot = { x: dodge ? gap : xs[0], z }; } }
        if (spot) { w.debugFree(spot.x, w.ground(spot.x, spot.z) + 40, spot.z); return; }
        if (kind === 'ring' && !dodge) { const z = bs.origin.z - 330; w.debugFree(0, w.ground(0, z) + 22, z); return; }
        T.hold(dx, dy); });
      delete w.spawnBolt;
      r.kind = kind; r.hurt = hurt.length; return r; };
    const phase = () => { const a = go(false), b2 = go(true); out.phases.push({ state: bs.state, stage: bs.stage, name: a.name, kind: a.kind, note: a.note, listed: a.listed, ahead: a.ahead, stay: a.hurt, dodge: b2.hurt, same: a.name === b2.name }); };
    phase();
    for (let s = 0; s < 8 && bs.state !== 'core'; s++) { const st = bs.state + bs.stage; for (const q of bs.nodes.filter((n) => n.alive && n.targetable)) q.hit(9999, q.pos); T.step(2.6, () => T.hold()); bs.stag.reset(); bs.pat.clear(); if (bs.state + bs.stage !== st && bs.state !== 'opening') phase(); }
    // B3: shoot the charge point out and the attack never comes; the boss is staggered instead
    for (const q of w.bolts) q.active = false;
    const c = T.charge(), n0 = total(), sc0 = w.stats.score; hurt.length = 0;
    c.hit(10, c.pos); const dented = c.on && c.hp < c.maxHp; c.hit(99, c.pos);
    out.broken = { name: c ? c.name : null, dented, off: !c.on && !c.targetable, stunned: bs.stunned, banner: w.bannerTitle, score: w.stats.score - sc0 };
    T.step(6, () => T.hold()); out.broken.came = total() - n0; out.broken.hurt = hurt.length; out.broken.count = bs.pat.launched.broken ?? 0;
    // a second one broken straight after still stops the attack, but the boss keeps its footing
    bs.tSig = 0; let c3 = null; for (let i = 0; i < 120 && !c3; i++) { T.hold(); T.clear(); P.sim(1 / 30, {}); c3 = bs.pat.charges.find((q) => q.on && !/BEAM|MAIN GUN$/.test(q.name)) ?? null; }
    const n2 = total(); if (c3) c3.hit(99, c3.pos); out.again = { had: !!c3, stunned: bs.stunned, banner: w.bannerTitle }; T.step(3, () => T.hold()); out.again.came = total() - n2;
    // turn away while one is charging and it is called off
    const c2 = T.charge(), n1 = total(); const o = bs.origin;
    for (let i = 0; i < 90; i++) { f.reset(0, T.y0(), o.z - 420, 180); w.noBounds = true; T.clear(); P.sim(1 / 30, {}); }
    out.away = { had: !!c2, off: c2 ? !c2.on : false, came: total() - n1 };
    delete w.damagePlayer; bs.quiet = false;
    return out; });
  const names = [...new Set(sig.phases.map((q) => q.name))];
  check(`${id}: B5 each phase of the fight has its own set piece (${W.sigs.join(', ')}), named on the HUD with the way out, and charged where it can be seen`, W.sigs.every((s) => names.includes(s)) && sig.phases.every((q) => q.name && q.kind && q.note.startsWith(q.name) && q.listed && q.ahead && q.same) && sig.rear === 0, JSON.stringify(sig.phases.map((q) => [q.state + q.stage, q.name, q.kind, q.note])));
  check(`${id}: B5 every set piece hits a pilot who does nothing and misses one who does what the warning says`, sig.phases.every((q) => q.stay >= 1 && q.dodge === 0), JSON.stringify(sig.phases.map((q) => [q.name, 'stay ' + q.stay, 'dodge ' + q.dodge])));
  check(`${id}: B3 shooting the glowing point out while it charges stops the attack and staggers the boss (once: not again straight after); turning away calls it off`, sig.broken.dented && sig.broken.off && sig.broken.stunned && sig.broken.banner === 'ATTACK BROKEN' && sig.broken.came === 0 && sig.broken.hurt === 0 && sig.broken.count === 1 && sig.broken.score >= 150 && sig.again.had && !sig.again.stunned && sig.again.banner === 'ATTACK BROKEN' && sig.again.came === 0 && sig.away.had && sig.away.off && sig.away.came === 0, JSON.stringify({ broken: sig.broken, again: sig.again, away: sig.away }));

  // ---- B3: the everyday big attack can be broken too (the beam, or the Scrap-Hauler's fire breath) -----
  await fresh();
  const big = await ev(() => { const P = window.__palax, T = window.T, w = P.world, bs = w.boss; T.start(); T.openCore();
    const hurt = []; const dp = w.damagePlayer.bind(w); w.damagePlayer = (d, from) => { hurt.push(d); return dp(d, from); };
    const find = () => bs.pat.charges.find((q) => q.on && /BEAM|MAIN GUN$/.test(q.name)) ?? null;
    let c = null; const wait = () => { c = null; let t = 0; while (t < 40 && !c) { T.hold(); T.clear(); bs.stag.reset(); bs.tSig = 99; if (bs.breathT !== undefined && bs.breathT > 0.5 && bs.breathing <= 0) bs.breathT = 0.5; P.sim(1 / 30, {}); t += 1 / 30; c = find(); } return c; };
    const o = { has: !!wait() }; if (!o.has) return o;
    o.name = c.name; o.note = w.notice; hurt.length = 0; c.hit(99, c.pos); o.stunned = bs.stunned; o.banner = w.bannerTitle;
    let lit = 0; T.step(3, () => { T.hold(); if (bs.breathing > 0 || (bs.beams && bs.beams.some((q) => q.on))) lit++; }); o.lit = lit;
    return o; });
  if (big.has) check(`${id}: B3 its ${big.name === 'MAIN GUN' ? 'main gun' : 'beam'} shows a point to shoot while it charges, and breaking it stops the attack`, big.stunned && big.banner === 'ATTACK BROKEN' && big.lit === 0, JSON.stringify(big));
  else check(`${id}: B3 (this boss has no beam or breath of its own in the core phase)`, id === 'velta', JSON.stringify(big));
  await p.close();
}

// the five arenas are five different places
const ids = Object.keys(profiles);
if (ids.length > 1) {
  const pairs = []; let least = 1e9;
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const A = profiles[ids[i]], B = profiles[ids[j]]; let d = 0; for (let k = 0; k < A.length; k++) if (Math.abs(A[k] - B[k]) >= 12) d++; least = Math.min(least, d); pairs.push(ids[i] + '/' + ids[j] + ' ' + d); }
  check('A1 no two arenas have the same ground', least >= 20, pairs.join(', '));
}
check('no errors in the console', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
