// 0.26 checks: more room, enemies that come in from every side, and guns in the floor (all three are
// Philip's asks of 28 November; how each was read is in the README, and all of it is a suggestion).
//   R  every stage and arena has 30% more room: canyon, lane, flight window, boss arena
//   E  flying enemies come in from different directions, circle in, turn to face the ship and fire;
//      nothing closes in on the ship or comes in beside or behind it; fighters change places
//   F  groups of guns in the floor of every stage, each called by a teammate before it comes up
// Needs a server (npm run dev or preview).
//   node scripts/e2e-stage.mjs [url]
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:5173/';
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let pass = 0, fail = 0;
const check = (name, ok, info = '') => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const errors = [];
const ctx = await b.newContext({ viewport: { width: 912, height: 496 } });
const open = async (query) => {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if ((m.type() === 'error' && !/404|AudioContext/.test(m.text())) || /GL_INVALID|shader|Feedback loop/i.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.goto(BASE + query);
  await p.waitForFunction('window.__palax', null, { timeout: 60000 });
  await p.waitForTimeout(500);
  return p;
};
const J = (o) => JSON.stringify(o);
const near = (a, b, e = 0.02) => Math.abs(a - b) <= e;
const LEVELS = ['koran', 'velta', 'draxis', 'lyria', 'nexus'];
const GROUPS = { koran: 4, velta: 5, draxis: 6, lyria: 6, nexus: 7 };
const ROOM = 1.3, LANE = 182, HH = 73, MID = 93;

// helpers that live in the page
const helpers = () => {
  const P = window.__palax, G = P.game;
  window.T = {
    begin() { const w = P.world; G.frozen = true; w.skipIntro = true; w.reset(false); w.god = true; w.fx.impactOn = false; return w; },
    stopWaves() { for (const e of P.world.encounters) e.wave = 99; },
    clear() { for (const e of [...P.world.enemies]) if (e.alive) e.escape(); },
    quiet() { const w = P.world; w.radioT = 0; w.radioBusy = 0; w.noticeT = 0; w.notice = ''; },
  };
};

// ---------------------------------------------------------------------------------------------------
// R: room. One page for each world.
const room = {};
for (const lv of LEVELS) {
  const p = await open('?test&autostart&unlock&level=' + lv);
  await p.evaluate(helpers);
  room[lv] = await p.evaluate(() => {
    const P = window.__palax, w = T.begin(), o = { wide: 1e9, lane: [1e9, 0], hh: [1e9, 0], mid: [1e9, 0], wall: 1e9, only: [], both: 0 };
    for (let z = 950; z < 10760; z += 10) {
      const q = w.railAt(z), r = w.route(z);
      o.lane[0] = Math.min(o.lane[0], q.hw); o.lane[1] = Math.max(o.lane[1], q.hw); o.hh[0] = Math.min(o.hh[0], q.hh); o.hh[1] = Math.max(o.hh[1], q.hh);
      o.wall = Math.min(o.wall, r.hw - q.hw); o.wide = Math.min(o.wide, r.hw);
      const m = q.y - Math.max(r.floor, (w.route(z - 110).floor + 2 * r.floor + w.route(z + 110).floor) / 4); o.mid[0] = Math.min(o.mid[0], m); o.mid[1] = Math.max(o.mid[1], m);
    }
    /* what stands in the new part of the window that did not stand in the old one */
    const hit = (a, x0, x1, y0, y1) => a.x1 > x0 && a.x0 < x1 && a.y1 > y0 && a.y0 < y1;
    for (const a of w.level.solids) { const z = (a.z0 + a.z1) / 2; if (z < 650 || z > 10760) continue; const q = w.railAt(z); if (q.hw < 100) continue;
      const old = hit(a, q.x - q.hw / 1.3, q.x + q.hw / 1.3, q.y - 73, q.y + 39), neu = hit(a, q.x - q.hw, q.x + q.hw, q.y - 73, q.y + 73);
      if (old) o.both++; else if (neu) o.only.push(Math.round(z)); }
    /* fly to the edges of the window */
    w.flight.resetRail(3000); T.stopWaves(); P.sim(0.5, {}); T.clear();
    P.sim(5, { yaw: 1 }); const a = w.flight.offX; P.sim(9, { yaw: -1 }); const b2 = w.flight.offX;
    P.sim(4, { pitch: 1 }); const c = w.flight.offY; P.sim(6, { pitch: -1 }); const d = w.flight.offY;
    o.reach = [a, b2, c, d].map((v) => Math.round(v));
    /* the rails end where they did, and the arena beyond them is bigger */
    w.reset(false); w.god = true; w.skipIntro = true; w.flight.resetRail(10200); T.stopWaves(); let n = 0; while (w.rails && n++ < 600) P.sim(1 / 30, {});
    o.railEnd = Math.round(w.flight.pos.z); P.sim(0.3, {});
    const B = w.boss.origin; o.boss = Math.round(B.z);
    const out = (x, y, z) => { w.debugFree(x, y, z); w.noBounds = false; w.arenaArmed = false; P.sim(1 / 60, {}); return w.outside; };
    o.inX = out(545, 120, B.z); o.outX = out(575, 120, B.z); o.inY = out(0, 375, B.z - 300); o.outY = out(0, 392, B.z - 300);
    o.inZ0 = out(0, 120, B.z - 950); o.outZ0 = out(0, 120, B.z - 985); o.inZ1 = out(0, 120, B.z + 895); o.outZ1 = out(0, 120, B.z + 925);
    const A = w.arena, far2 = (x, z) => Math.hypot(x - B.x, z - B.z);
    o.cover = A.cover.map((c2) => [Math.round(c2.x), Math.round(c2.z - B.z), Math.round(far2(c2.x, c2.z))]);
    o.devices = A.devices.map((q) => Math.round(far2(q.pos.x, q.pos.z)));
    o.gates = A.gates.map((g) => [Math.round(g.x), Math.round(g.z - B.z)]);
    o.name = A.def.name; o.plan = [A.def.cover.length, A.def.devices.length, A.def.gates.length, A.def.spans.length, A.def.hazard.sites.length];
    /* the ground of the arena: its floor reaches 30% further out than the plan was drawn */
    const fl = w.route(B.z).floor; let wideAt = 0; for (let x = 0; x < 880; x += 6) if (w.ground(x, B.z) < fl + 40) wideAt = x;
    o.floorOut = wideAt; o.routeHw = Math.round(w.route(B.z).hw);
    return o;
  });
  await p.close();
}
for (const lv of LEVELS) {
  const r = room[lv];
  check(`R ${lv}: the lane the ship flies in is ${LANE} wide each side everywhere (it was 140), with at least 40 of floor between it and the canyon wall`, near(r.lane[0], LANE, 0.01) && near(r.lane[1], LANE, 0.01) && r.wall >= 40 - 0.01, J([r.lane, Math.round(r.wall), Math.round(r.wide)]));
  check(`R ${lv}: the window is 73 tall each way about a middle 93 above the floor (it was 56 about 76): the ship flies 20 to 166 above the floor`, r.hh[0] === HH && r.hh[1] === HH && near(r.mid[0], MID, 0.01) && near(r.mid[1], MID, 0.01), J([r.hh, r.mid]));
  check(`R ${lv}: the ship can fly to every edge of the bigger window`, r.reach[0] === LANE && r.reach[1] === -LANE && r.reach[2] === HH && r.reach[3] === -HH, J(r.reach));
  check(`R ${lv}: the mission is no longer: the rails end where they did (10,300 along the route), just short of the arena's mouth`, r.railEnd >= 10300 && r.railEnd <= 10335, J(r.railEnd));
  check(`R ${lv}: the arena is 30% longer and wider (561 each side, 1877 long, ceiling 384), and the boss stands 967 past its mouth (it was 744)`, r.inX === false && r.outX === true && r.inY === false && r.outY === true && r.inZ0 === false && r.outZ0 === true && r.inZ1 === false && r.outZ1 === true && near(r.boss, 11302, 6), J([r.inX, r.outX, r.inY, r.outY, r.inZ0, r.outZ0, r.inZ1, r.outZ1, r.boss]));
  check(`R ${lv}: the arena's own layout grew with it: all its cover, devices and gates are there, inside it, and clear of the boss`, r.cover.length === r.plan[0] && r.devices.length === r.plan[1] && r.gates.length >= r.plan[2] && r.cover.every((c) => Math.abs(c[0]) < 540 && c[1] > -940 && c[1] < 890 && c[2] > 200) && r.devices.every((d) => d > 150 && d < 560), J([r.name, r.cover, r.devices]));
  check(`R ${lv}: the arena floor is cut as wide as the arena is`, r.floorOut >= 520 && r.routeHw >= 600, J([r.floorOut, r.routeHw]));
}
check('R: only Koran has anything standing in the new part of the window that was not in the old one (masts and huts at the edges of its outpost); the other four have nothing', room.koran.only.length <= 16 && LEVELS.slice(1).every((l) => room[l].only.length === 0), J(LEVELS.map((l) => [l, room[l].both, room[l].only.length])));

// ---------------------------------------------------------------------------------------------------
// E: entries. Velta and Draxis between them have every kind that flies.
const ent = {};
for (const lv of ['velta', 'draxis']) {
  const p = await open('?test&autostart&unlock&level=' + lv);
  await p.evaluate(helpers);
  ent[lv] = await p.evaluate(() => {
    const P = window.__palax, w = T.begin();
    w.floorGuns.length = 0; /* this part is about what flies */
    w.warp(1); T.stopWaves(); P.sim(0.6, {}); T.clear(); P.sim(0.2, {});
    const o = { ways: {}, from: { left: 0, right: 0, above: 0, below: 0 }, rate: 0, least: 1e9, beside: 0, early: 0, facing: 0, backing: 0, settled: 0, flown: 0, start: [], out: 1e9, shieldWith: 0, shields: 0, sameWaves: 0, mixedWaves: 0, slots: new Set(), kinds: {} };
    const F = w.flight;
    for (let n = 0; n < 44; n++) {
      if (F.pos.z > 7000) { T.clear(); F.resetRail(1600); P.sim(0.2, {}); } /* stay on the rails */
      const zone = 1 + (n % 4), enc = w.encounters[zone]; enc.wave = n % 3;
      for (const q of w.bolts) q.active = false;
      const got = w.debugWave(zone); if (!got.length) continue;
      const fly = got.filter((e) => e.kind !== 'skiff');
      if (fly.length > 2) { if (new Set(fly.filter((e) => e.kind !== 'shielder' && e.kind !== 'gunship' && e.kind !== 'phase').map((e) => e.entry)).size === 1) o.sameWaves++; else o.mixedWaves++; }
      for (const e of fly) {
        o.kinds[e.kind] = (o.kinds[e.kind] || 0) + 1; o.ways[e.entry] = (o.ways[e.entry] || 0) + 1; if (e.slotI >= 0) o.slots.add(e.slotI);
        if (e.entry === 'arc') { const c = Math.cos(e.inA + e.inSweep), s = Math.sin(e.inA + e.inSweep); /* where it starts: it sweeps round from there to arrive along inA */ if (Math.abs(c) > Math.abs(s)) o.from[c > 0 ? 'right' : 'left']++; else o.from[s > 0 ? 'above' : 'below']++; o.start.push(+e.inNear.toFixed(2)); }
        if (e.kind === 'shielder' && e.ward) { o.shields++; if (e.entry === e.ward.entry && e.inA === e.ward.inA) o.shieldWith++; }
      }
      const prev = new Map(fly.map((e) => [e, e.ahead])), first = new Map(fly.map((e) => [e, e.pos.clone()])), took = new Map();
      let shotEarly = 0;
      for (let i = 0; i < 60 * 6; i++) {
        P.sim(1 / 60, {});
        for (const e of fly) { if (!e.alive) continue;
          const r = (e.ahead - prev.get(e)) * 60; if (r < o.rate) o.rate = r; prev.set(e, e.ahead);
          o.least = Math.min(o.least, e.pos.z - F.pos.z); if (e.pos.z < F.pos.z + 60) o.beside++;
          if (e.state === 'swarm' && !took.has(e)) took.set(e, e.pos.clone()); }
        if (i < 60 && w.bolts.some((q) => q.active && q.owner === 1)) shotEarly++;
      }
      if (shotEarly) o.early++;
      for (const e of fly) { if (!e.alive || e.kind === 'shielder') continue; o.flown++;
        if (e.state === 'swarm') o.settled++;
        const to = F.pos.clone().sub(e.pos).normalize(); if (e.fwd.dot(to) > 0.8) o.facing++;
        if (e.vel.z > 60 && e.fwd.z < -0.5) o.backing++; /* its nose is back at the ship and it is carried along the route away from it. 0.27: measured along the route; the old measure (speed along its own nose) also dropped while a Scythe slid across the sky after its beam, which it now does oftener */
        const tk = took.get(e); if (tk && e.entry === 'arc' && Math.sin(e.inA + e.inSweep) > -0.2) o.out = Math.min(o.out, Math.hypot(first.get(e).x - (tk.x - (w.railAt(tk.z).x - w.railAt(first.get(e).z).x)), first.get(e).y - tk.y)); }
      T.clear(); P.sim(0.3, {});
    }
    o.slots = o.slots.size; o.rate = Math.round(o.rate * 10) / 10; o.least = Math.round(o.least); o.out = Math.round(o.out); o.nearMin = Math.min(...o.start); o.nearMax = Math.max(...o.start); delete o.start;
    /* fighters change places */
    T.clear(); F.resetRail(1600); P.sim(0.3, {}); let fs = [];
    for (let k = 0; k < 8 && fs.length < 4; k++) { const enc = w.encounters[1 + (k % 3)]; enc.wave = k % 2; for (const e of w.debugWave(1 + (k % 3))) { if (fs.length < 4 && ['razorwing', 'sandsting', 'drone'].includes(e.kind)) fs.push(e); else e.escape(); } }
    T.stopWaves(); for (const e of fs) e.hp = e.maxHp = 5000;
    let close = 1e9, wide = 0, rate2 = 0; const pv = new Map(fs.map((e) => [e, e.ahead]));
    for (let i = 0; i < 60 * 30; i++) { P.sim(1 / 60, {}); for (const e of fs) { const r = (e.ahead - pv.get(e)) * 60; if (r < rate2) rate2 = r; pv.set(e, e.ahead); }
      if (i > 60 * 5 && i % 6 === 0) for (const e of fs) { wide = Math.max(wide, Math.abs(e.pos.x - w.railAt(e.pos.z).x)); for (const q of fs) if (q !== e) close = Math.min(close, e.pos.distanceTo(q.pos)); } }
    o.moves = fs.map((e) => e.moves);
    /* a razorwing that is hit and lives keeps its attack posture (before 0.26 it could be left in a free-flight state, and never fired again) */
    o.rz = 0; o.stuck = 0; for (const e of fs) if (e.kind === 'razorwing' && e.alive) { o.rz++; for (let i = 0; i < 40; i++) e.hit(1, e.pos); if (e.state !== 'swarm') o.stuck++; } o.close = Math.round(close); o.wideAt = Math.round(wide); o.rate2 = Math.round(rate2 * 10) / 10; o.fs = fs.length;
    /* the old way, for tests that need every wave the same */
    T.clear(); P.sim(0.3, {}); w.entryFixed = true; const oldWays = {};
    for (let n = 0; n < 9; n++) { const zone = 1 + (n % 3), enc = w.encounters[zone]; enc.wave = n % 3; for (const e of w.debugWave(zone)) oldWays[e.kind + ':' + e.entry] = 1; T.clear(); P.sim(0.2, {}); }
    w.entryFixed = false; o.old = Object.keys(oldWays).sort();
    return o;
  });
  await p.close();
}
for (const lv of ['velta', 'draxis']) {
  const e = ent[lv];
  check(`E ${lv}: waves come in every way: circling in from the left, the right, above and below, straight down, straight up, and a few the old way`, e.from.left > 0 && e.from.right > 0 && e.from.above > 0 && e.from.below > 0 && e.ways.top > 0 && e.ways.rise > 0 && e.ways.arc > e.flown * 0.3, J([e.ways, e.from, e.kinds]));
  check(`E ${lv}: some waves come in together the same way and some each their own, and the places they take vary`, e.sameWaves > 2 && e.mixedWaves > 2 && e.slots >= 6, J([e.sameWaves, e.mixedWaves, e.slots]));
  check(`E ${lv}: nothing closes in: no enemy's distance ahead ever shrinks faster than a crawl (10 a second), on the way in or after`, e.rate >= -10.6 && e.rate2 >= -10.6, J([e.rate, e.rate2]));
  check(`E ${lv}: nothing comes in beside or behind the ship: the nearest any enemy ever is, is 100 ahead`, e.beside === 0 && e.least >= 100, J([e.least, e.beside]));
  check(`E ${lv}: one that circles in starts at range (82% to 100% of the distance it will hold) and far out from its place (those from the sides and above are measured)`, e.nearMin >= 0.82 && e.nearMax <= 1 && e.out > 100, J([e.nearMin, e.nearMax, e.out]));
  check(`E ${lv}: every one of them ends turned to face the ship, flying backwards ahead of it, in its attack posture`, e.settled >= e.flown - 1 && e.facing >= e.flown - 1 && e.backing >= e.flown - 1, J([e.flown, e.settled, e.facing, e.backing]));
  check(`E ${lv}: none of them fires on the way in`, e.early === 0, J(e.early));
  check(`E ${lv}: a shield drone comes in the same way as the enemy it guards`, e.shields === 0 || e.shieldWith === e.shields, J([e.shields, e.shieldWith]));
  check(`E ${lv}: fighters do not stay put: each changes places every few seconds, inside the lane`, e.fs >= 3 && e.moves.every((m) => m >= 2) && e.wideAt <= 182 + 40, J([e.moves, e.close, e.wideAt]));
  check(`E ${lv}: a razorwing that is hit and lives stays in its attack posture on the rails`, e.rz >= 1 && e.stuck === 0, J([e.rz, e.stuck]));
  check(`E ${lv}: with the old way switched on (tests) each kind comes in as it used to`, e.old.every((k) => /:(side|top|rise|ground)$/.test(k)) && !e.old.some((k) => /^drone:(side|top)|^(razorwing|sandsting):(top|rise)/.test(k)), J(e.old));
}

// ---------------------------------------------------------------------------------------------------
// F: guns in the floor.
const flo = {};
for (const lv of LEVELS) {
  const p = await open('?test&autostart&unlock&level=' + lv);
  await p.evaluate(helpers);
  flo[lv] = await p.evaluate(() => {
    const P = window.__palax, w = T.begin(), F = w.flight, o = {};
    o.groups = w.floorGuns.length; o.guns = w.floorGuns.reduce((n, g) => n + g.spots.length, 0);
    o.calls = w.floorGuns.map((g) => g.call);
    o.zs = w.floorGuns.map((g) => Math.round(g.z));
    let bad = 0, wide = 0;
    for (const g of w.floorGuns) for (const [x, z] of g.spots) { const r = w.route(z), q = w.railAt(z), gy = w.ground(x, z);
      if (gy < r.floor - 3 || gy > r.floor + 18 || w.level.solidAt(x, gy + 10, z, 24) || w.level.turrets.some((t) => Math.hypot(t.pos.x - x, t.pos.z - z) < 90)) bad++;
      wide = Math.max(wide, Math.abs(x - q.x) / q.hw); }
    o.bad = bad; o.wide = +wide.toFixed(2);
    /* side named in the call against where the guns are (+x is the left of the picture) */
    o.sides = w.floorGuns.every((g) => { const m = w.railAt(g.z).x, l = g.spots.some((q) => q[0] > m + 30), r = g.spots.some((q) => q[0] < m - 30); return g.call === (l && r ? (g.spots.length > 2 ? 'ahead' : 'both') : l ? 'left' : r ? 'right' : 'ahead'); });
    /* fly up to the first group */
    const g = w.floorGuns[0]; T.stopWaves(); w.flight.resetRail(g.z - 1150); P.sim(0.3, {}); T.clear(); T.quiet(); P.game.audio.said.length = 0;
    const sent0 = w.stats.sent, t = { warnAt: -1, upAt: -1, firstShot: -1, shotWhileRising: 0, lockWhileRising: 0 };
    let n = 0;
    while (F.pos.z < g.z - 300 && n++ < 3000) {
      if (!g.warned) T.quiet(); /* nothing else on the radio, so the call is heard at once */
      P.sim(1 / 60, {});
      const d = g.z - F.pos.z, guns = w.enemies.filter((e) => e.floor);
      if (g.warned && t.warnAt < 0) { t.warnAt = Math.round(d); t.notice = w.notice; t.who = w.radioWho; t.wing = w.wing.who; t.lines = w.radioLines.join(' / '); t.said = P.game.audio.said.slice(-1)[0]; t.voiced = !!t.said && !P.game.audio.unvoiced.has(t.said) && !!P.sound.REC.voice.lines[t.said]; t.gunsAtCall = guns.length; }
      if (g.up && t.upAt < 0) { t.upAt = Math.round(d); t.n = guns.length; t.hp = guns.map((e) => e.hp); t.names = guns.map((e) => e.name); }
      const fired = w.bolts.some((q) => q.active && q.owner === 1);
      if (guns.some((e) => !e.targetable)) { if (fired) t.shotWhileRising++; if (guns.some((e) => !e.targetable && w.lockTarget === e)) t.lockWhileRising++; }
      if (fired && t.firstShot < 0) { t.firstShot = Math.round(d); t.upThen = guns.every((e) => e.targetable); }
    }
    const guns = w.enemies.filter((e) => e.floor);
    o.t = t; o.sent = w.stats.sent - sent0; o.inEnc = guns.some((e) => w.encounters.some((c) => c.enemies.includes(e))); o.up = w.floorUp; o.callsMade = w.floorCalls;
    o.onGround = guns.map((e) => Math.round(e.group.position.y - w.ground(e.pos.x, e.pos.z)));
    /* shoot one, pass the other */
    const k0 = w.stats.kills, s0 = w.stats.score; guns[0].hit(999, guns[0].pos); P.sim(0.1, {});
    o.kill = [guns[0].alive, w.stats.kills - k0, w.stats.score > s0];
    let behind = 0; n = 0; while (F.pos.z < g.z + 260 && n++ < 3000) { P.sim(1 / 60, {}); for (const q of w.bolts) if (q.active && q.owner === 1 && q.life0 - q.life < 0.02 && q.z < F.pos.z + 12) behind++; }
    o.passed = guns.slice(1).map((e) => [e.alive, e.escaped]); o.behind = behind;
    /* a jump along the route that lands on top of a group leaves it down */
    const g2 = w.floorGuns[1], up0 = w.floorUp; w.flight.resetRail(g2.z - 150); P.sim(0.5, {}); o.jump = [g2.up, w.floorUp - up0];
    /* a second go from the checkpoint lays only the groups still ahead */
    w.checkpoint = true; w.reset(true); o.again = [w.floorGuns.length, w.floorGuns.every((q) => q.z > F.pos.z + 800), Math.round(F.pos.z)];
    return o;
  });
  await p.close();
}
for (const lv of LEVELS) {
  const f = flo[lv], t = f.t;
  check(`F ${lv}: ${GROUPS[lv]} groups of floor guns, two or three guns in each, spread along the route`, f.groups === GROUPS[lv] && f.guns >= f.groups * 2 && f.guns <= f.groups * 3 && f.zs.every((z, i) => z > 1500 && z < 9900 && (i === 0 || z - f.zs[i - 1] > 900)), J([f.groups, f.guns, f.zs]));
  check(`F ${lv}: every gun stands on the canyon floor inside the lane, not in a river, on a rock, or against a building or another gun`, f.bad === 0 && f.wide <= 0.81, J([f.bad, f.wide]));
  check(`F ${lv}: each call names the side the guns are on`, f.sides && f.calls.every((c) => ['left', 'right', 'both', 'ahead'].includes(c)), J(f.calls));
  check(`F ${lv}: a teammate calls the group on the radio 900 before it, the screen says FLOOR GUNS AHEAD, and no gun is up yet`, near(t.warnAt, 900, 4) && /^FLOOR GUNS AHEAD/.test(t.notice) && t.who === t.wing && /FLOOR|TURRETS/.test(t.lines) && t.gunsAtCall === 0 && new RegExp('^' + t.wing + ':').test(t.said || ''), J(t));
  check(`F ${lv}: the call is spoken in the recorded voice of the wingman who flies this world (0.27)`, t.voiced === true && t.wing === ({ koran: 'ember', velta: 'anvil', draxis: 'ember', lyria: 'ember', nexus: 'anvil' })[lv] && new RegExp('^' + t.wing + ':(GUNS IN THE FLOOR|TURRETS COMING UP|FLOOR TURRETS)').test(t.said || ''), J({ said: t.said, voiced: t.voiced }));
  check(`F ${lv}: the guns come up out of the floor 660 before the group and hold their fire, and cannot be locked, until they are up`, near(t.upAt, 660, 4) && t.n >= 2 && t.shotWhileRising === 0 && t.lockWhileRising === 0 && t.firstShot > 300 && t.firstShot < 560 && t.upThen, J([t.upAt, t.n, t.firstShot, t.shotWhileRising]));
  check(`F ${lv}: a floor gun has 50 armour, is counted among the enemies sent, and is no part of the area's own fight`, t.hp.every((h) => h === 50) && f.sent === t.n && f.up === t.n && f.callsMade === 1 && !f.inEnc && f.onGround.every((y) => Math.abs(y) < 3), J([t.hp, f.sent, f.inEnc, f.onGround, t.names]));
  check(`F ${lv}: shot, it is a kill and scores; passed, it is out of the fight, and nothing fires from beside or behind the ship`, f.kill[0] === false && f.kill[1] === 1 && f.kill[2] && f.passed.every((q) => q[1] || !q[0]) && f.behind === 0, J([f.kill, f.passed, f.behind]));
  check(`F ${lv}: a jump that lands on top of a group leaves it down, and a second go from the checkpoint lays only the groups still ahead`, f.jump[0] === true && f.jump[1] === 0 && f.again[0] < f.groups && f.again[1], J([f.jump, f.again]));
}

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
