// 0.22 checks: the four combat ideas Philip picked (all suggestions, none of them in the brief).
// C1 the kill chain, C2 flight leaders, C3 multi-lock missiles, C5 scenery you can use.
// Needs a server (npm run dev or preview).
//   node scripts/e2e-combat.mjs [url] [world ...]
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
const J = (o) => JSON.stringify(o);
const WORLDS = ['koran', 'velta', 'draxis', 'nexus', 'lyria'];
const FIGHTERS = ['razorwing', 'sandsting', 'drone'];

for (const id of WORLDS) {
  if (only.length && !only.includes(id)) continue;
  const p = await open('?test&unlock&level=' + id);
  const ev = (f, a) => p.evaluate(f, a);
  await ev(() => {
    const P = window.__palax, T = window.T = {
      FIGHTERS: ['razorwing', 'sandsting', 'drone'],
      clear() { for (const e of [...P.world.enemies]) if (e.alive) e.escape(); },
      // the next wave of an area that has a flight of three or more in it, settled in front of the ship
      flight(zone) { const w = P.world; for (let i = 0; i < 12; i++) { const es = w.debugWave(zone); if (!es.length) return null; const L = es.find((e) => e.leader); if (L) { P.sim(2.2, {}); return { es, L }; } for (const e of es) e.escape(); } return null; },
      shots() { return P.world.bolts.filter((q) => q.active && q.owner === 1).length + P.world.missiles.filter((q) => q.active && q.owner === 1).length; },
      // point the nose at something (rails: the nose follows the stick, so the ship is slid under it instead)
      // one step with the nose pushed toward something: the stick both moves the ship and swings the nose (ship space: +x left, +y up, +z forward)
      to(t, c = {}) { const f = P.world.flight, l = t.pos.clone().sub(f.pos).applyQuaternion(f.q.clone().invert()).normalize(), cl = (v) => Math.max(-1, Math.min(1, v)); P.sim(1 / 60, { yaw: cl(-l.x * 9), pitch: cl(l.y * 9), ...c }); return l.z; },
      // one step with the ship slid toward a point of the flight window (its nose swings back to straight when it is there)
      slide(x, y, c = {}) { const f = P.world.flight, cl = (v) => Math.max(-1, Math.min(1, v)); P.sim(1 / 60, { yaw: cl(-(x - f.pos.x) / 10), pitch: cl((y - f.pos.y) / 10), ...c }); },
      stopWaves() { for (const e of P.world.encounters) { e.wave0 = e.wave; e.wave = 99; } }, goWaves() { for (const e of P.world.encounters) if (e.wave0 !== undefined) e.wave = e.wave0; },
      fighter() { const w = P.world; let e = null; for (let k = 0; k < 20 && !e; k++) { e = w.enemies.find((q) => q.alive && !q.leader && !q.shielded && T.FIGHTERS.includes(q.kind)); if (!e) w.debugWave(1 + (k % 3)); } return e; },
    };
  });
  const fresh = (god = true) => ev(([id, god]) => { const P = window.__palax; P.game.level = id; P.game.startMission(false); P.game.frozen = true; P.world.god = god; P.world.skipIntro = true; P.sim(0.4, {}); window.T.lock = false; }, [id, god]);

  // ---- C5: scenery you can use ----------------------------------------------------------
  await fresh();
  const lay = await ev(() => { const P = window.__palax, w = P.world, ps = w.props.list;
    const o = { n: ps.length, kinds: [...new Set(ps.map((q) => q.kind))].sort().join(','), names: [...new Set(ps.map((q) => q.name))].length, zones: [...new Set(ps.map((q) => q.zone))].sort().join(''), bad: [], solid: 0, far: 0, sides: new Set(ps.map((q) => Math.sign(w.railAt(q.z).x - q.x))).size };
    for (const q of ps) { const g = w.ground(q.x, q.z), r = w.railAt(q.z);
      if (g > q.y - 12) o.bad.push(['ground', q.kind, Math.round(q.z)]);
      if (w.level.solidAt(q.x, q.y, q.z, 14)) o.bad.push(['inside', q.kind, Math.round(q.z)]);
      if (Math.abs(q.x - r.x) > r.hw + 2) o.far++;
      if (q.solid || (w.solids && w.solids.includes(q))) o.solid++; }
    // none of them is in the last stretch before the arena
    o.last = Math.max(...ps.map((q) => q.z)); o.first = Math.min(...ps.map((q) => q.z));
    return o; });
  check(id + ' C5: a dozen pieces of scenery along the run, of three kinds, on both sides, in every area', lay.n >= 10 && lay.n <= 20 && lay.kinds === 'cargo,rock,tank' && lay.names === 3 && lay.zones === '01234' && lay.sides === 2, J(lay));
  check(id + ' C5: every one stands clear of the ground, rock and buildings, inside the flight window', lay.bad.length === 0 && lay.far === 0, J(lay.bad) + ' outside ' + lay.far);

  // flying straight through each one costs nothing: they are not solid
  await fresh(false);
  const thru = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; let hurt = 0, flown = 0, cur = null; const d0 = w.damagePlayer.bind(w); w.damagePlayer = (d, from) => { if (cur && Math.abs(f.pos.z - cur.z) < 50) hurt++; return d0(d, from); };
    for (const q of w.props.list) { cur = q; T.clear(); w.hp = 100; if (q.z - f.pos.z > 900 || q.z < f.pos.z) w.warp(q.zone); P.sim(0.2, {}); T.clear(); let n = 0;
      // slide onto its line as it comes up and stay there until it is behind
      while (f.pos.z < q.z + 40 && n++ < 4000) { T.clear(); if (q.z - f.pos.z < 280) T.slide(q.x, q.y); else P.sim(1 / 60, {}); if (Math.abs(f.pos.z - q.z) < 3 && Math.hypot(f.pos.x - q.x, f.pos.y - q.y) < 12) flown++; }
    }
    return { hurt, flown, hp: w.hp }; });
  check(id + ' C5: the ship can fly straight through one and is not hurt', thru.hurt === 0 && thru.flown >= 8, J(thru));

  // set one off with enemies beside it: they go with it, it scores, the ship is untouched
  await fresh(false);
  const boom = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; const q = w.props.list.find((x) => x.zone === 1) ?? w.props.list[0];
    w.warp(q.zone); P.sim(0.1, {}); T.clear();
    // fly up to it with nothing about: it cannot be shot until it is in range, and it is never plainly locked
    let n = 0; while (q.z - f.pos.z > 700 && n++ < 3000) { T.clear(); P.sim(1 / 60, {}); }
    const o = { ahead: Math.round(q.z - f.pos.z), targetable: q.targetable, inTargets: w.targets.includes(q), near0: q.near };
    const es = w.debugWave(q.zone); P.sim(0.05, {});
    const small = es.filter((e) => e.alive && !['gunship', 'phase', 'scythe', 'shielder'].includes(e.kind)).slice(0, 3);
    for (const [i, e] of small.entries()) { e.pos.set(q.x + (i - 1) * 30, q.y - (q.kind === 'rock' ? 24 : 0), q.z + 10); }
    w.props.update(0); o.near = q.near; o.n = small.length;
    const hp = w.hp, sc = w.stats.score, k0 = w.stats.kills, sn0 = w.stats.scenery ?? 0;
    q.hit(999, q.pos); P.sim(0.05, {});
    o.dead = small.filter((e) => !e.alive).length; o.alive = q.alive; o.shown = q.root.visible; o.hp = w.hp - hp; o.score = w.stats.score - sc; o.kills = w.stats.kills - k0; o.scenery = (w.stats.scenery ?? 0) - sn0; o.used = w.props.used; o.note = w.notice;
    o.still = w.targets.includes(q);
    return o; });
  check(id + ' C5: one is a target once it is in range, with nothing near it it says so', boom.targetable && boom.inTargets && boom.near0 === 0 && boom.ahead <= 760, J(boom));
  check(id + ' C5: shot with enemies beside it, it takes them with it and scores for each', boom.n >= 2 && boom.near === boom.n && boom.dead === boom.n && !boom.alive && !boom.shown && boom.kills === boom.n && boom.scenery === boom.n && boom.score >= 100 * boom.n && boom.used === 1 && /DOWN/.test(boom.note ?? ''), J(boom));
  check(id + ' C5: it never hurts the ship, even right beside it', boom.hp === 0 && !boom.still, J(boom));

  if (id === 'koran') {
    // wasted when nothing is near; a heavy is hurt, not killed; a new attempt puts them back
    await fresh(false);
    const waste = await ev(() => { const P = window.__palax, w = P.world, f = w.flight, q = w.props.list[0]; let n = 0; while (q.z - f.pos.z > 300 && n++ < 3000) { T.clear(); P.sim(1 / 60, {}); }
      T.clear(); P.sim(0.05, {}); const sc = w.stats.score, hp = w.hp; f.pos.z = q.z - 20; q.hit(999, q.pos); P.sim(0.05, {});
      const o = { note: w.notice, score: w.stats.score - sc, hp: w.hp - hp, alive: q.alive, ahead: Math.round(q.z - f.pos.z) };
      // gun fire sets one off: aim at the next and hold the trigger
      const q2 = w.props.list[1]; n = 0; while (q2.z - f.pos.z > 420 && n++ < 3000) { T.clear(); P.sim(1 / 60, {}); }
      n = 0; while (q2.alive && q2.z - f.pos.z > 20 && n++ < 600) { T.clear(); T.to(q2, { fire: true }); }
      o.gun = !q2.alive; o.gunAhead = Math.round(q2.z - f.pos.z);
      return o; });
    check('koran C5: with nothing near, shooting one is a waste and the game says so', /WASTED/.test(waste.note ?? '') && waste.score === 0 && waste.hp === 0 && !waste.alive, J(waste));
    check('koran C5: the guns set one off', waste.gun, J(waste));
    await fresh();
    const heavy = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.warp(3); P.sim(0.1, {}); T.clear(); const q = w.props.list.find((x) => x.zone === 3 && x.z > f.pos.z + 100); let n = 0; while (q.z - f.pos.z > 600 && n++ < 3000) { T.clear(); P.sim(1 / 60, {}); }
      let g = null; for (let i = 0; i < 10 && !g; i++) { const es = w.debugWave(3); g = es.find((e) => e.kind === 'gunship'); for (const e of es) if (e !== g) e.escape(); }
      if (!g) return { none: true }; P.sim(0.05, {}); if (g.shieldedBy) g.shieldedBy = null; g.shielded = false;
      g.pos.set(q.x, q.y - (q.kind === 'rock' ? 24 : 0), q.z + 10); const hp = g.hp; q.hit(999, q.pos);
      return { alive: g.alive, lost: Math.round(hp - g.hp), of: Math.round(g.stats.hp ?? hp) }; });
    check('koran C5: a heavy beside one is badly hurt, not wiped out', heavy.alive && heavy.lost >= 40 && heavy.lost <= 90, J(heavy));
    const again = await ev(() => { const P = window.__palax, w = P.world; const gone = w.props.list.filter((q) => !q.alive).length; P.game.startMission(false); P.game.frozen = true; P.sim(0.2, {}); return { gone, back: w.props.list.every((q) => q.alive && q.hp === q.maxHp), used: w.props.used }; });
    check('koran C5: a new attempt puts them all back', again.gone > 0 && again.back && again.used === 0, J(again));
    const lockProp = await ev(() => { const P = window.__palax, w = P.world, f = w.flight, q = w.props.list[0]; w.god = true; let n = 0; while (q.z - f.pos.z > 500 && n++ < 3000) { T.clear(); P.sim(1 / 60, {}); }
      // nose on it with LOCK not held: no lock. With LOCK held: it is marked.
      let locked = false, on = 0; n = 0; while (q.z - f.pos.z > 220 && n++ < 90) { T.clear(); if (T.to(q) > 0.995) on++; if (w.lockTarget === q) locked = true; }
      let marked = false; n = 0; while (q.z - f.pos.z > 60 && n++ < 60) { T.clear(); T.to(q, { lock: true }); if (w.marks.includes(q)) marked = true; }
      w.marks.length = 0; P.sim(1 / 60, {});
      return { locked, marked, on, ahead: Math.round(q.z - f.pos.z) }; });
    check('koran C5: scenery is never locked on its own, but it can be marked for a volley', !lockProp.locked && lockProp.on > 20 && lockProp.marked, J(lockProp));
  }

  // ---- C2: flight leaders -----------------------------------------------------------------
  await fresh();
  const lead = await ev(() => { const P = window.__palax, w = P.world; const o = { waves: 0, flights: 0, led: 0, bad: [] };
    for (let z = 0; z < 5; z++) { w.warp(z); P.sim(0.1, {}); T.clear();
      for (let i = 0; i < 14; i++) { const es = w.debugWave(z); if (!es.length) break; o.waves++;
        const line = es.filter((e) => T.FIGHTERS.includes(e.kind)), L = es.filter((e) => e.leader);
        const shielded = es.filter((e) => e.shieldedBy || e.shielded);
        if (line.length - shielded.filter((e) => T.FIGHTERS.includes(e.kind)).length >= 3) { o.flights++; if (L.length === 1 && T.FIGHTERS.includes(L[0].kind) && L[0].wing.length >= 2 && L[0].wing.every((q) => es.includes(q) && !q.leader) && / LEADER$/.test(L[0].name)) o.led++; else o.bad.push([z, i, L.length]); }
        else if (L.length && line.length < 3) o.bad.push([z, i, 'small', L.length]);
        if (L.length > 1) o.bad.push([z, i, 'two']);
        for (const e of es) e.escape(); } }
    return o; });
  check(id + ' C2: every flight of three or more fighters has one marked leader', lead.flights >= 4 && lead.led === lead.flights && lead.bad.length === 0, J(lead));

  await fresh();
  const brk = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; let fl = null, zone = 0; for (zone = 0; zone < 5 && !fl; zone++) { w.warp(zone); P.sim(0.1, {}); T.clear(); fl = T.flight(zone); } if (!fl) return { none: true };
    const { L } = fl, wing = L.wing.slice(), o = { zone: zone - 1, wing: wing.length, name: L.name, crest: !!(L.crest && L.crest.visible) };
    const before = wing.map((q) => ({ ahead: q.pos.z - f.pos.z, off: q.pos.x - f.pos.x }));
    // let them shoot for a while first, so there is something to compare
    const s0 = w.stats.score, l0 = w.stats.leaders ?? 0;
    L.hit(9999, L.pos); P.sim(0.02, {});
    o.dead = !L.alive; o.bonus = w.stats.score - s0 - L.stats.score * 1; o.leaders = (w.stats.leaders ?? 0) - l0; o.note = w.notice; o.shaken = wing.filter((q) => q.shaken > 0).length;
    // count what the wing fires while it is shaken: wrap each one's bolts by watching new enemy shots from near them
    const live0 = new Set(w.bolts.filter((q) => q.active && q.owner === 1)); let fired = 0, minAhead = 1e9, moved = 0, t = 0;
    for (const q of w.enemies) if (q.alive && !wing.includes(q)) q.escape();
    while (t < 4.2) { P.sim(1 / 30, {}); t += 1 / 30; for (const q of w.bolts) if (q.active && q.owner === 1 && !live0.has(q)) { live0.add(q); fired++; }
      wing.forEach((q, i) => { if (!q.alive) return; minAhead = Math.min(minAhead, q.pos.z - f.pos.z); moved = Math.max(moved, Math.abs((q.pos.x - f.pos.x) - before[i].off)); }); }
    o.fired = fired; o.minAhead = Math.round(minAhead); o.was = Math.round(Math.min(...before.map((q) => q.ahead))); o.moved = Math.round(moved);
    // and afterwards they come back and shoot again
    let after = 0; t = 0; while (t < 9) { P.sim(1 / 30, {}); t += 1 / 30; for (const q of w.bolts) if (q.active && q.owner === 1 && !live0.has(q)) { live0.add(q); after++; } }
    o.after = after; o.calm = wing.every((q) => q.shaken === 0); o.back = Math.round(Math.max(...wing.filter((q) => q.alive).map((q, i) => Math.abs(q.pos.z - f.pos.z - 200))));
    return o; });
  check(id + ' C2: the leader carries a mark and its name says so', !brk.none && brk.crest && / LEADER$/.test(brk.name), J(brk));
  check(id + ' C2: leader shot first: the rest break formation and hold their fire, and it pays', brk.dead && brk.shaken === brk.wing && brk.fired === 0 && brk.moved > 12 && brk.leaders === 1 && brk.bonus >= 150 && /LEADER DOWN/.test(brk.note ?? ''), J(brk));
  check(id + ' C2: the broken flight never comes closer to the ship, and gathers itself again afterwards', brk.minAhead >= brk.was - 6 && brk.minAhead > 150 && brk.calm && brk.after > 0, J(brk));

  if (id === 'koran') {
    await fresh();
    const late = await ev(() => { const P = window.__palax, w = P.world; w.warp(1); P.sim(0.1, {}); T.clear(); const fl = T.flight(1); if (!fl) return { none: true }; const { L } = fl, wing = L.wing.slice();
      wing[0].hit(9999, wing[0].pos); P.sim(0.02, {}); const s0 = w.stats.score, l0 = w.stats.leaders ?? 0, m = w.chain.mult; L.hit(9999, L.pos); P.sim(0.02, {});
      return { shaken: wing.filter((q) => q.alive && q.shaken > 0).length, leaders: (w.stats.leaders ?? 0) - l0, paid: w.stats.score - s0, worth: L.stats.score * m, crest: !!(L.crest && L.crest.visible) }; });
    check('koran C2: a leader shot after a wingman earns a double kill but no leader bonus', !late.none && late.shaken === 0 && late.leaders === 0 && late.paid === late.worth + 125 && !late.crest, J(late));
    const worth = await ev(() => { const P = window.__palax, w = P.world; w.warp(2); P.sim(0.1, {}); T.clear(); const fl = T.flight(2); if (!fl) return { none: true }; const same = fl.L.wing.find((q) => q.kind === fl.L.kind); return { L: fl.L.stats.score, wing: same ? same.stats.score : 0 }; });
    check('koran C2: a leader is worth half as much again as its wing', !worth.none && worth.wing > 0 && Math.abs(worth.L - worth.wing * 1.5) <= 1, J(worth));
  }

  // ---- C1: the kill chain --------------------------------------------------------------------
  if (id === 'koran') {
    await fresh();
    const ch = await ev(() => { const P = window.__palax, w = P.world, c = w.chain; w.warp(1); P.sim(0.1, {}); T.clear();
      const kill = () => { let e = w.enemies.find((q) => q.alive && !q.leader && !q.shielded && T.FIGHTERS.includes(q.kind)); for (let i = 0; i < 12 && !e; i++) { for (const z of [1, 2, 3, 0, 4]) { w.debugWave(z); e = w.enemies.find((q) => q.alive && !q.leader && !q.shielded && T.FIGHTERS.includes(q.kind)); if (e) break; } } const s0 = w.stats.score, bonus = w.combat.bonus, m = c.mult, v = e.stats.score; e.hit(9999, e.pos); return { paid: w.stats.score - s0 - (w.combat.bonus - bonus), m, v }; };
      const o = { steps: [], pay: [] };
      for (let i = 1; i <= 14; i++) { const k = kill(); o.pay.push(k.paid === k.v * k.m); o.steps.push(c.mult); P.sim(0.05, {}); }
      o.best = w.stats.bestChain; o.grade = w.stats.chain; o.bonus = c.bonus; o.t = c.t;
      return o; });
    check('koran C1: quick kills step the chain up at 3, 6, 9 and 12 kills, reaching X5 after twelve', ch.steps.join('') === '11222333444555'.slice(0, 14) || ch.steps.join('') === '11222333444555', J(ch.steps));
    check('koran C1: each kill is paid at the multiplier already earned', ch.pay.every(Boolean) && ch.bonus > 0 && ch.best === 5, J(ch));
    const clock = await ev(() => { const P = window.__palax, w = P.world, c = w.chain; const o = { m0: c.mult };
      // nothing to shoot: the clock stands still
      T.stopWaves(); T.clear(); P.sim(0.1, {}); const t0 = c.t; P.sim(8, {}); o.idle = c.t === t0 && c.mult === o.m0; o.left = w.targets.filter((t) => t.role === undefined).length;
      // something to shoot and nothing shot: it runs out in five seconds
      T.goWaves(); for (const z of [1, 2, 3]) { if (w.debugWave(z).length) break; } P.sim(0.1, {}); const t1 = c.t; P.sim(2, {}); o.ran = +(t1 - c.t).toFixed(2); o.mid = c.mult; P.sim(3.4, {}); o.out = c.mult; o.n = c.n; o.best = w.stats.bestChain;
      return o; });
    check('koran C1: the clock only runs while there is something to shoot', clock.idle && clock.m0 === 5, J(clock));
    check('koran C1: with targets about and no kill in five seconds, the chain ends', Math.abs(clock.ran - 2) < 0.2 && clock.mid === 5 && clock.out === 1 && clock.n === 0 && clock.best === 5, J(clock));
    await fresh(false);
    const hit = await ev(() => { const P = window.__palax, w = P.world, c = w.chain; w.warp(1); P.sim(0.1, {}); T.clear();
      for (let i = 0; i < 7; i++) { let e = null; for (let k = 0; k < 20 && !e; k++) { e = w.enemies.find((q) => q.alive && T.FIGHTERS.includes(q.kind) && !q.shielded); if (!e) w.debugWave(1 + (k % 3)); } e.hit(9999, e.pos); }
      const o = { m: c.mult }; T.clear(); w.hitCd = 0; w.damagePlayer(5, w.flight.pos); o.after = c.mult; o.n = c.n; o.note = w.notice; o.lost = c.lost > 0; o.best = w.stats.bestChain;
      // dodged or shielded hits do not break it: god mode stands in for "no damage taken"
      for (let i = 0; i < 3; i++) { let e = null; for (let k = 0; k < 20 && !e; k++) { e = w.enemies.find((q) => q.alive && T.FIGHTERS.includes(q.kind) && !q.shielded); if (!e) w.debugWave(1 + (k % 3)); } e.hit(9999, e.pos); }
      o.m2 = c.mult; w.god = true; w.hitCd = 0; w.damagePlayer(5, w.flight.pos); o.kept = c.mult; w.god = false;
      return o; });
    check('koran C1: a hit on the ship breaks the chain', hit.m === 3 && hit.after === 1 && hit.n === 0 && /CHAIN BROKEN/.test(hit.note ?? '') && hit.lost && hit.best === 3, J(hit));
    check('koran C1: a hit that does no damage does not break it', hit.m2 === 2 && hit.kept === 2, J(hit));
    // the grade: the average multiplier of the kills, full marks at three; and salvage leaves the chain's extra out
    const grade = await ev(() => { const P = window.__palax, w = P.world, g = P.game; const st = { kills: 10, sent: 10, damage: 0, objectives: 6, shots: 10, hits: 10, retries: 0, score: 1000, ally: 0 };
      return { share: w.stats.chain, sum: w.chain.sum, kills: w.chain.kills, bonus: w.chain.bonus }; });
    check('koran C1: the chain feeds the grade as the average multiplier of the kills', grade.kills > 0 && Math.abs(grade.share - Math.max(0, Math.min(1, (grade.sum / grade.kills - 1) / 2))) < 1e-6 && grade.share > 0 && grade.share < 1, J(grade));
    const sal = await ev(() => { const P = window.__palax, w = P.world, g = P.game, s = g.settings; w.god = true; const before = s.salvage; w.stats.score = 5000; w.chain.bonus = 2000; g.record(); const got = s.salvage - before, lg = g.lastGrade; const BON = { S: 800, A: 500, B: 250, C: 100, D: 0 }; s.salvage = before; return { got, rank: lg.rank, want: Math.round(3000 / 10) + BON[lg.rank] }; });
    check('koran C1: salvage is worked out without the chain bonus, so upgrades cost what they did', sal.got === sal.want, J(sal));
    await fresh();
    const hud = await ev(() => { const P = window.__palax, w = P.world, h = document.getElementById('hud'); w.warp(1); P.sim(0.1, {}); T.clear();
      const ink = () => { P.game.frozen = false; P.game.drawHud(); const d = h.getContext('2d').getImageData(0, 0, h.width, 60).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; };
      const n0 = ink(); for (let i = 0; i < 6; i++) { let e = null; for (let k = 0; k < 20 && !e; k++) { e = w.enemies.find((q) => q.alive && T.FIGHTERS.includes(q.kind) && !q.shielded); if (!e) w.debugWave(1 + (k % 3)); } e.hit(9999, e.pos); }
      const n1 = ink(); P.game.frozen = true; return { n0, n1, mult: w.chain.mult }; });
    check('koran C1: the chain is drawn on the HUD when one is running', hud.mult === 3 && hud.n1 > hud.n0 + 20, J(hud));
    // a boss part shot away keeps a chain going
    await fresh();
    const bossCh = await ev(() => { const P = window.__palax, w = P.world, c = w.chain; w.warp(5); P.sim(1.5, {}); w.boss.quiet = true; const n0 = c.n, node = w.boss.nodes.find((q) => q.alive && q.targetable); if (!node) return { none: true }; const parts0 = w.fight.parts; node.hit(9999, node.pos); P.sim(0.2, {}); return { n0, n: c.n, parts: w.fight.parts - parts0, t: c.t }; });
    check('koran C1: a boss part shot away counts toward the chain, with a longer clock', !bossCh.none && bossCh.parts >= 1 && bossCh.n >= bossCh.n0 + bossCh.parts && bossCh.t > 5, J(bossCh));
  }

  // ---- C3: multi-lock missiles ---------------------------------------------------------------
  await fresh();
  const ml = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; let fl = null; for (let z = 0; z < 5 && !fl; z++) { w.warp(z); P.sim(0.1, {}); T.clear(); fl = T.flight(z); } if (!fl) return { none: true };
    for (const e of w.enemies) if (e.alive) { e.fireT = 1e9; }
    const es = w.enemies.filter((e) => e.alive && !e.shielded).slice(0, 5), o = { n: es.length, seen: [] };
    w.missileCd = 0; const m0 = w.missiles.filter((q) => q.active && q.owner === 0).length, v0 = w.volleys;
    // hold LOCK and sweep the nose across them
    for (const e of es) { for (let i = 0; i < 150 && !w.marks.includes(e) && (w.marks.length < 4 || i < 40); i++) T.to(e, { lock: true }); o.seen.push(w.marks.length); }
    o.marks = w.marks.length; o.distinct = new Set(w.marks).size; o.live = w.marks.every((t) => t.alive);
    const fired0 = w.missiles.filter((q) => q.active && q.owner === 0).length - m0;
    const marked = w.marks.slice(); P.sim(1 / 60, {}); // let go
    const mine = w.missiles.filter((q) => q.active && q.owner === 0);
    o.held = fired0; o.fired = mine.length - m0; o.targets = new Set(mine.map((q) => q.target)).size; o.each = marked.every((t) => mine.some((q) => q.target === t)); o.volleys = w.volleys - v0; o.cd = +w.missileCd.toFixed(2); o.cool = w.missileCool; o.level = w.missileLevel; o.left = w.marks.length; o.note = w.notice;
    // they fly home
    let t = 0; while (t < 5 && marked.some((q) => q.alive)) { P.sim(1 / 30, {}); t += 1 / 30; } o.killed = marked.filter((q) => !q.alive).length; o.time = +t.toFixed(1);
    return o; });
  check(id + ' C3: holding LOCK and sweeping marks up to four different enemies, and no more', !ml.none && ml.marks === Math.min(4, ml.n) && ml.distinct === ml.marks && ml.marks >= 3, J(ml));
  check(id + ' C3: nothing is fired while LOCK is held; letting go sends one missile at each', ml.held === 0 && ml.fired >= ml.marks && ml.targets === ml.marks && ml.each && ml.volleys === 1 && ml.left === 0 && /VOLLEY/.test(ml.note ?? ''), J(ml));
  check(id + ' C3: a bigger volley takes longer to reload, and the missiles find their marks', Math.abs(ml.cd - ml.cool * (1 + 0.35 * (ml.marks - 1))) < 0.05 && ml.killed >= ml.marks - 1, J(ml));

  if (id === 'koran') {
    await fresh();
    const one = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.warp(1); P.sim(0.1, {}); T.clear(); const fl = T.flight(1); for (const e of w.enemies) if (e.alive) e.fireT = 1e9;
      const e = fl.L, o = {};
      // the old way still works: nose on it until the lock is made, then the missile button
      for (let i = 0; i < 300 && !(w.locked && w.lockTarget); i++) T.to(w.lockTarget ?? e);
      o.locked = w.locked; o.marks0 = w.marks.length; const m0 = w.missiles.filter((q) => q.active && q.owner === 0).length; w.missileCd = 0; P.sim(1 / 60, { missile: true });
      o.fired = w.missiles.filter((q) => q.active && q.owner === 0).length - m0; o.cd = +w.missileCd.toFixed(2); o.cool = w.missileCool; o.level = w.missileLevel; o.volleys = w.volleys;
      // no lock, no marks: the button says NO LOCK
      T.clear(); P.sim(1.5, {}); w.missileCd = 0; w.noticeT = 0; const m1 = w.missiles.filter((q) => q.active && q.owner === 0).length; P.sim(1 / 60, { missile: true }); o.none = w.missiles.filter((q) => q.active && q.owner === 0).length - m1; o.note = w.notice;
      return o; });
    check('koran C3: a plain lock and the missile button work as they did', one.locked && one.marks0 === 0 && one.fired === one.level && Math.abs(one.cd - one.cool) < 0.05 && one.volleys === 0, J(one));
    check('koran C3: with no lock and no marks the missile button fires nothing', one.none === 0 && /NO LOCK/.test(one.note ?? ''), J(one));
    await fresh();
    const cool = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.warp(1); P.sim(0.1, {}); T.clear(); const fl = T.flight(1); for (const e of w.enemies) if (e.alive) e.fireT = 1e9;
      const es = w.enemies.filter((e) => e.alive && !e.shielded).slice(0, 3), o = {};
      w.missileCd = 3; for (const e of es) { for (let i = 0; i < 150 && !w.marks.includes(e); i++) { w.missileCd = 3; T.to(e, { lock: true }); } }
      o.marks = w.marks.length; const m0 = w.missiles.filter((q) => q.active && q.owner === 0).length; w.noticeT = 0; P.sim(1 / 60, {}); o.fired = w.missiles.filter((q) => q.active && q.owner === 0).length - m0; o.left = w.marks.length; o.note = w.notice;
      // marks on something that dies are dropped
      w.missileCd = 0; for (const e of es) { for (let i = 0; i < 150 && !w.marks.includes(e); i++) T.to(e, { lock: true }); }
      o.again = w.marks.length; const dead = w.marks[0]; dead.hit(9999, dead.pos); P.sim(1 / 60, { lock: true }); o.dropped = !w.marks.includes(dead);
      // the missile button fires the marks while LOCK is still held
      const m1 = w.missiles.filter((q) => q.active && q.owner === 0).length, n = w.marks.length; P.sim(1 / 60, { lock: true, missile: true }); o.pressed = w.missiles.filter((q) => q.active && q.owner === 0).length - m1; o.n = n;
      return o; });
    check('koran C3: letting go while the racks are still reloading fires nothing and says so', cool.marks >= 2 && cool.fired === 0 && cool.left === 0 && /NOT READY/.test(cool.note ?? ''), J(cool));
    check('koran C3: a mark on something destroyed is dropped; the missile button fires the marks too', cool.again >= 3 && cool.dropped && cool.n >= 2 && cool.pressed >= cool.n, J(cool));
  }

  // ---- the hard rule: nothing closes in, and the run still works ---------------------------
  await fresh();
  const rule = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; let minAhead = 1e9, behind = 0, t = 0; w.warp(2); P.sim(0.1, {});
    while (t < 40) { P.sim(1 / 20, { fire: true }); t += 1 / 20;
      // kill each leader as soon as it is there, so flights are always breaking
      for (const e of w.enemies) { if (!e.alive || e.enc >= 5) continue; if (e.leader && e.wing.every((q) => q.alive) && e.pos.z - f.pos.z < 260) e.hit(9999, e.pos); const a = e.pos.z - f.pos.z; if (e.state === 'swarm' && e.shaken > 0) minAhead = Math.min(minAhead, a); if (e.shaken > 0 && a < 40) behind++; } }
    return { minAhead: Math.round(minAhead), behind, leaders: w.stats.leaders ?? 0, mode: f.mode, hp: w.hp }; });
  check(id + ' hard rule: a broken flight stays in front of the ship and never closes in', rule.leaders >= 1 && rule.behind === 0 && rule.minAhead > 140, J(rule));

  await p.close();
}

check('no page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
