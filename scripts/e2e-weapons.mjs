// 0.25 checks: the ten weapon ideas Philip picked (all suggestions, none of them in the brief).
// W1 hits you can feel, W2 a gun for each cannon level, W3 two-stage charged blast, W4 heavy torpedo,
// W5 a bomb you can aim and the patch it leaves, W6 the cannon picked in the hangar, W7 the second
// weapon, W8 weapon mods, W9 wing drone orders, W10 weapons that grow with use.
// Needs a server (npm run dev or preview).
//   node scripts/e2e-weapons.mjs [url]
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

// helpers that live in the page
const helpers = () => {
  const P = window.__palax, G = P.game;
  const T = window.T = {
    stopWaves() { for (const e of P.world.encounters) e.wave = 99; },
    clear() { for (const e of [...P.world.enemies]) if (e.alive) e.escape(); },
    // A fresh run with nothing in the air and `n` test targets: real fighters and drones with a lot of
    // armour that stay wherever the test puts them.
    start(n = 0, real = false) {
      const w = P.world; G.frozen = true; w.skipIntro = true;
      w.fit.gun = 0; w.fit.alt = 0; w.up = {}; w.arms.base = {};
      w.reset(false); w.god = true; w.hitStop = true; w.fx.impactOn = false; w.fx.stopT = 0;
      w.warp(1); T.stopWaves(); P.sim(0.6, {}); T.clear(); P.sim(0.2, {});
      const es = [];
      for (let k = 0; k < 12 && es.length < n; k++) {
        const enc = w.encounters[1 + (k % 3)]; enc.wave = k % 2;
        for (const e of w.debugWave(1 + (k % 3))) { if (es.length < n && ['razorwing', 'sandsting', 'drone'].includes(e.kind) && !e.leader) es.push(e); else e.escape(); }
      }
      T.stopWaves();
      if (real) P.sim(2.6, {});
      for (const e of es) { e.hp = e.maxHp = 1000; if (!real) e.update = function (dt) { this.flash = Math.max(0, this.flash - dt * 6); this.group.position.copy(this.pos); }; }
      for (const q of w.bolts) q.active = false; for (const m of w.missiles) m.active = false;
      P.sim(1 / 60, {}); /* the new targets are on the list from the next step */
      w.pw.fireT = 0; w.pw.chargeCd = 0; w.pw.charge = 0;
      return es;
    },
    // put a target in front of the ship: so far ahead, to its right, above it
    put(e, ahead, right = 0, up = 0) { const f = P.world.flight; e.pos.copy(f.pos).addScaledVector(f.fwd, ahead).addScaledVector(f.right, right).addScaledVector(f.up, up); e.vel.copy(f.vel); e.group.position.copy(e.pos); },
    // fly for `sec` seconds, putting the targets back in their places before every step; one-press controls are pressed once
    run(sec, c, place) { const n = Math.max(1, Math.round(sec * 60)); for (let i = 0; i < n; i++) { if (place) place(i); P.sim(1 / 60, i === 0 ? c : { ...c, missile: false, bomb: false, alt: false, order: false, dodge: 0 }); } },
    lost(es) { return es.map((e) => Math.round((1000 - e.hp) * 100) / 100); },
    mine() { return P.world.bolts.filter((q) => q.active && q.owner === 0); },
    free(h) { const w = P.world, f = w.flight; w.debugFree(f.pos.x, w.ground(f.pos.x, f.pos.z) + h, f.pos.z); },
    hex(c) { return '#' + c.toString(16).padStart(6, '0'); },
  };
};

// ---------------------------------------------------------------------------------------------
{
  const p = await open('?test&autostart&unlock&level=koran');
  await p.evaluate(helpers);

  // ---- W1 ----
  const w1 = await p.evaluate(() => {
    const P = window.__palax, w = P.world, T = window.T, o = {};
    const es = T.start(5);
    o.n = es.length;
    es.forEach((e, i) => T.put(e, 200, (i - 2) * 60));
    o.m0 = [w.arms.mark, w.arms.marks];
    w.strike(es[0], 10, es[0].pos, 'cannon'); o.hit = [w.arms.mark, w.arms.marks, w.arms.markWeak, w.arms.markKill, 1000 - es[0].hp];
    w.strike(es[0], 10, es[0].pos, 'missile', 2); o.weak = [w.arms.markWeak, 990 - es[0].hp];
    es[1].shieldedBy = { alive: true }; const m = w.arms.marks; w.strike(es[1], 10, es[1].pos, 'cannon'); o.shield = [w.arms.marks - m, es[1].hp]; es[1].shieldedBy = null;
    P.sim(0.2, {}); o.gone = w.arms.mark;
    /* kills */
    es[1].hp = 5; o.killed = w.strike(es[1], 10, es[1].pos, 'cannon'); o.kill = [w.arms.markKill, w.fx.stopT, w.arms.stops];
    es[2].hp = 5; w.strike(es[2], 10, es[2].pos, 'cannon'); o.gap = w.arms.stops;
    P.sim(0.4, {}); w.fx.stopT = 0; es[3].hp = 5; es[3].heavy = true; w.strike(es[3], 10, es[3].pos, 'cannon'); o.big = [w.fx.stopT, w.arms.stops];
    P.sim(0.4, {}); w.fx.stopT = 0; w.hitStop = false; es[4].hp = 5; w.strike(es[4], 10, es[4].pos, 'cannon'); o.off = [w.fx.stopT, w.arms.stops, w.arms.markKill]; w.hitStop = true;
    o.kills = w.stats.kills;
    return o;
  });
  check('W1: a hit by the ship puts the marker on the crosshair for a moment', w1.n === 5 && w1.m0[0] === 0 && near(w1.hit[0], 0.14) && w1.hit[1] === 1 && w1.hit[2] === false && w1.hit[3] === 0 && w1.hit[4] === 10 && w1.gone === 0, J(w1));
  check('W1: a hit with a weapon on what it is best against is marked as a weak-spot hit, and does double', w1.weak[0] === true && w1.weak[1] === 20, J(w1.weak));
  check('W1: a shot stopped by a shield shows no marker', w1.shield[0] === 0 && w1.shield[1] === 1000, J(w1.shield));
  check('W1: a kill shows the kill marker and holds the picture for a few hundredths of a second', w1.killed === true && near(w1.kill[0], 0.3) && near(w1.kill[1], 0.045, 0.001) && w1.kill[2] === 1, J(w1.kill));
  check('W1: kills close together freeze the picture once, not every time', w1.gap === 1, J(w1));
  check('W1: a heavy enemy going down holds the picture longer', near(w1.big[0], 0.085, 0.001) && w1.big[1] === 2, J(w1.big));
  check('W1: with the freeze switched off in Settings a kill still shows its marker but nothing stops', w1.off[0] === 0 && w1.off[1] === 2 && near(w1.off[2], 0.3) && w1.kills === 4, J(w1));

  const w1b = await p.evaluate(() => {
    const P = window.__palax, w = P.world, T = window.T, o = {};
    const es = T.start(1, true), e = es[0];
    const hits = []; const h0 = w.particles.hit.bind(w.particles); w.particles.hit = (x, y, z, a, b2, c, col, n) => { hits.push(n); h0(x, y, z, a, b2, c, col, n); };
    o.rest = e.group.position.distanceTo(e.pos);
    const at = e.pos.clone();
    e.hit(2, at); o.f0 = e.flinch; const p0 = e.pos.clone();
    P.sim(3 / 60, {}); o.mid = e.group.position.distanceTo(e.pos); o.flinching = e.flinch > 0;
    P.sim(0.3, {}); o.after = e.group.position.distanceTo(e.pos); o.done = e.flinch; o.count = e.flinches;
    e.hit(60, e.pos.clone()); o.sparks = hits.slice();
    P.sim(3 / 60, {}); o.hard = e.group.position.distanceTo(e.pos);
    w.particles.hit = h0;
    return o;
  });
  check('W1: an enemy that is hit flinches: knocked back for a moment, then home again (where it can be hit does not move)', near(w1b.rest, 0, 0.01) && near(w1b.f0, 0.16) && w1b.mid > 0.2 && w1b.flinching && near(w1b.after, 0, 0.01) && w1b.done === 0 && w1b.count === 1, J(w1b));
  check('W1: a harder hit throws more sparks and knocks it further', w1b.sparks[0] === 4 && w1b.sparks[1] === 16 && w1b.hard > w1b.mid * 1.5, J(w1b));

  // ---- W2 ----
  const w2 = await p.evaluate(() => {
    const P = window.__palax, w = P.world, T = window.T, o = {};
    T.start(0);
    const said = { laser: 0, darts: 0, heavy: 0 }; const a = w.audio; const keep = {};
    for (const k of Object.keys(said)) { keep[k] = a[k].bind(a); a[k] = () => { said[k]++; keep[k](); }; }
    const shot = (lvl) => { w.pw.cannon = lvl; w.pw.fireT = 0; for (const q of w.bolts) q.active = false; const s0 = { ...said }; P.sim(1 / 60, { fire: true }); const m = T.mine(); w.pw.charge = 0; return { n: m.length, kinds: [...new Set(m.map((q) => q.kind))], cols: [...new Set(m.map((q) => T.hex(q.col)))], dmg: m.map((q) => q.dmg).sort((x, y) => y - x), wid: Math.max(...m.map((q) => q.wid)), snd: Object.keys(said).filter((k) => said[k] > s0[k]) }; };
    o.twin = shot(1); o.wide = shot(2); o.heavy = shot(3);
    for (const k of Object.keys(said)) a[k] = keep[k];
    return o;
  });
  check('W2: TWIN fires one cyan needle a shot, with the laser sound', w2.twin.n === 1 && J(w2.twin.kinds) === '[0]' && w2.twin.dmg[0] === 8 && J(w2.twin.snd) === '["laser"]', J(w2.twin));
  check('W2: WIDE fires three blue darts a shot, with a sound of its own', w2.wide.n === 3 && J(w2.wide.kinds) === '[1]' && w2.wide.cols.length === 1 && w2.wide.cols[0] !== w2.twin.cols[0] && J(w2.wide.dmg) === '[8,4,4]' && J(w2.wide.snd) === '["darts"]', J(w2.wide));
  check('W2: HEAVY fires two white slugs at once, with the heavy sound', w2.heavy.n === 2 && J(w2.heavy.kinds) === '[2]' && w2.heavy.cols.length === 1 && w2.heavy.cols[0] !== w2.wide.cols[0] && w2.heavy.cols[0] !== w2.twin.cols[0] && J(w2.heavy.dmg) === '[12,12]' && w2.heavy.wid > 2 && J(w2.heavy.snd) === '["heavy"]', J(w2.heavy));

  // ---- W3 ----
  const w3 = await p.evaluate(() => {
    const P = window.__palax, w = P.world, T = window.T, o = {};
    let es = T.start(2);
    const place = () => { T.put(es[0], 170); T.put(es[1], 170, 0, 62 + es[0].radius); };
    o.r = es.map((e) => e.radius);
    T.run(1.05, { fire: true }, place); o.one = [w.pw.charge, w.pw.charge2 > 0 && w.pw.charge2 < 0.1];
    T.run(0.6, { fire: true }, place); o.half = w.pw.charge2;
    T.run(0.7, { fire: true }, place); o.two = w.pw.charge2;
    for (const q of w.bolts) q.active = false; const h0 = es.map((e) => e.hp);
    T.run(1.2, {}, place); o.big = [w.pw.bigBlasts, w.pw.blast.big, w.pw.charge, w.pw.charge2];
    o.lost = es.map((e, i) => Math.round((h0[i] - e.hp) * 100) / 100);
    /* let go before the second stage is full: the ordinary blast */
    es = T.start(2);
    T.run(1.6, { fire: true }, place); o.part = w.pw.charge2;
    for (const q of w.bolts) q.active = false; const h1 = es.map((e) => e.hp);
    T.run(1.2, {}, place); o.small = [w.pw.bigBlasts, w.pw.blast.big]; o.lost1 = es.map((e, i) => Math.round((h1[i] - e.hp) * 100) / 100);
    /* charge coils shorten the second stage as they do the first */
    T.start(0); w.up = { coils: 3 }; w.pw.charge = 1; P.sim(0.5, { fire: true }); o.coils = w.pw.charge2; w.up = {};
    return o;
  });
  check('W3: fire held past a full charge builds a second stage, full after 1.2 seconds more', w3.one[0] === 1 && w3.one[1] && near(w3.half, 0.54, 0.05) && w3.two === 1, J(w3));
  check('W3: let go at the second stage, the blast is the big one: 85 on what it strikes and 42 on what is near, out to 82', w3.big[0] === 1 && w3.big[1] === true && w3.big[2] === 0 && w3.big[3] === 0 && w3.lost[0] === 85 && w3.lost[1] === 42, J(w3));
  check('W3: let go before the second stage is full, the blast is the ordinary one (45, and nothing at that distance)', w3.part > 0.3 && w3.part < 1 && w3.small[0] === 0 && w3.small[1] === false && w3.lost1[0] === 45 && w3.lost1[1] === 0, J(w3));
  check('W3: charge coils shorten the second stage too', near(w3.coils, 0.5 / (1.2 * 0.64), 0.03), J(w3.coils));

  // ---- W4 ----
  const w4 = await p.evaluate(() => {
    const P = window.__palax, w = P.world, T = window.T, o = {};
    let es = T.start(2);
    const place = () => { T.put(es[0], 230); T.put(es[1], 230, es[0].radius + es[1].radius + 20); };
    T.run(0.9, {}, place); o.locked = [w.locked, w.lockTarget === es[0], w.torpReady];
    T.run(1.5, {}, place); o.soon = [w.torpReady, w.torpT];
    T.run(0.7, {}, place); o.ready = w.torpReady;
    T.run(1 / 60, { missile: true }, place);
    const ms = w.missiles.filter((m) => m.active && m.owner === 0);
    o.fired = [ms.length, ms[0] && ms[0].torp, ms[0] && ms[0].dmg, w.torps, w.missileCd, w.torpReady];
    let top = 0; const h0 = es.map((e) => e.hp);
    for (let i = 0; i < 480 && w.missiles.some((m) => m.active && m.owner === 0); i++) { T.run(1 / 60, {}, place); for (const m of w.missiles) if (m.active && m.owner === 0) top = Math.max(top, m.speed - w.flight.speed); }
    o.top = top; o.lost = es.map((e, i) => Math.round((h0[i] - e.hp) * 100) / 100); o.hits = w.stats.hits;
    /* fired at once: the ordinary missile */
    es = T.start(2);
    T.run(0.9, {}, place); T.run(1 / 60, { missile: true }, place);
    const m2 = w.missiles.filter((m) => m.active && m.owner === 0); o.plain = [m2.length, m2[0] && m2[0].torp, m2[0] && m2[0].dmg, w.torps, w.missileCd];
    /* three racks: a harder torpedo, still one */
    es = T.start(2); w.missileLevel = 3;
    T.run(3.1, {}, place); T.run(1 / 60, { missile: true }, place);
    const m3 = w.missiles.filter((m) => m.active && m.owner === 0); o.three = [m3.length, m3[0] && m3[0].torp, m3[0] && m3[0].dmg];
    /* the lock lost: the count starts again */
    es = T.start(2);
    T.run(2.2, {}, place); o.before = w.torpT > 1; es[0].escape(); P.sim(0.1, {}); o.lostLock = [w.locked, w.torpT, w.torpReady];
    return o;
  });
  check('W4: a lock kept on one target for two seconds arms the torpedo', w4.locked[0] && w4.locked[1] && !w4.locked[2] && !w4.soon[0] && w4.soon[1] > 1.3 && w4.ready === true, J(w4));
  check('W4: MISSILE then fires one torpedo (95), and the racks take half as long again to reload', w4.fired[0] === 1 && w4.fired[1] === true && w4.fired[2] === 95 && w4.fired[3] === 1 && near(w4.fired[4], 3, 0.05) && w4.fired[5] === false, J(w4.fired));
  check('W4: the torpedo is slow, hits for 95, and does half that to what is close by', w4.top > 60 && w4.top <= 100.5 && w4.lost[0] === 95 && w4.lost[1] === 47.5, J(w4));
  check('W4: fired as soon as the lock is on, it is the ordinary missile', w4.plain[0] === 1 && !w4.plain[1] && w4.plain[2] === 40 && w4.plain[3] === 0 && near(w4.plain[4], 2, 0.05), J(w4.plain));
  check('W4: with three racks the torpedo is still one shot, and harder (165)', w4.three[0] === 1 && w4.three[1] === true && w4.three[2] === 165, J(w4.three));
  check('W4: when the lock is lost the count starts again', w4.before && !w4.lostLock[0] && w4.lostLock[1] === 0 && !w4.lostLock[2], J(w4.lostLock));

  // ---- W5 ----
  const w5 = await p.evaluate(() => {
    const P = window.__palax, w = P.world, T = window.T, o = {};
    const fly = (c, more, max = 400) => { const a = w.flight.pos.clone(); P.sim(1 / 60, c); let n = 1; const at = w.bomb.pos.clone(); while (w.bomb.active && n < max) { const cc = more(n); at.copy(w.bomb.pos); P.sim(1 / 60, cc); n++; } return { t: Math.round((n / 60) * 100) / 100, far: Math.round(at.distanceTo(a)) }; };
    T.start(0); T.free(600); P.sim(0.2, {});
    o.tap = fly({ bomb: true, bombHeld: true }, (n) => ({ bombHeld: n < 6 })); o.left = w.bombs;
    T.start(0); T.free(600); P.sim(0.2, {});
    o.held = fly({ bomb: true, bombHeld: true }, () => ({ bombHeld: true }));
    T.start(0); T.free(600); P.sim(0.2, {});
    o.part = fly({ bomb: true, bombHeld: true }, (n) => ({ bombHeld: n < 90 }));
    T.start(0); T.free(600); P.sim(0.2, {});
    o.again = fly({ bomb: true, bombHeld: true }, (n) => ({ bombHeld: true, bomb: n === 60 }));
    o.high = w.arms.patch.n;
    /* the mark on the ground runs ahead of the bomb */
    T.start(0); T.free(600); P.sim(0.2, {}); P.sim(0.2, { bomb: true }); o.mark = [w.bomb.mark.distanceTo(w.bomb.pos) > 100, w.bomb.mark.clone().sub(w.bomb.pos).normalize().dot(w.bomb.dir) > 0.99];
    /* set off low: the ground burns */
    const es = T.start(2); T.free(34); P.sim(0.1, {});
    P.sim(0.3, { bomb: true }); P.sim(1 / 60, { bomb: true });
    const pt = w.arms.patch; o.patch = [pt.n, pt.t, pt.r, Math.round(w.bomb.pos.y - w.ground(w.bomb.pos.x, w.bomb.pos.z))];
    const place = () => { es[0].pos.set(pt.x, pt.y + 12, pt.z); es[1].pos.set(pt.x + 20, pt.y + 150, pt.z); };
    es.forEach((e) => { e.hp = 1000; });
    w.god = false; const hp = w.hp;
    T.run(1, {}, place); o.burn = T.lost(es); o.t1 = pt.t;
    w.debugFree(pt.x, pt.y + 14, pt.z - 30); T.run(0.6, {}, place); o.ship = [hp, w.hp, w.playerAlive]; w.god = true;
    T.free(300); T.run(3.2, {}, place); o.end = [pt.t <= 0, T.lost(es)[0]];
    return o;
  });
  check('W5: a tap throws the bomb as before: it goes off after 1.05 seconds', near(w5.tap.t, 1.05, 0.05) && w5.left === 0, J(w5.tap));
  check('W5: held, the throw is stretched for up to 2.4 seconds and goes off 0.3 seconds after that, much further out', near(w5.held.t, 2.7, 0.06) && w5.held.far > w5.tap.far * 2, J([w5.tap, w5.held]));
  check('W5: let go part of the way, it goes off 0.3 seconds later', near(w5.part.t, 1.8, 0.06) && w5.part.far > w5.tap.far && w5.part.far < w5.held.far, J(w5.part));
  check('W5: a second press still sets it off at once', near(w5.again.t, 1.02, 0.05), J(w5.again));
  check('W5: a mark on the ground runs ahead of the bomb to where it will go off', w5.mark[0] && w5.mark[1], J(w5.mark));
  check('W5: set off high in the air it leaves nothing; set off low it leaves a patch burning for 4.5 seconds', w5.high === 0 && w5.patch[0] === 1 && near(w5.patch[1], 4.5, 0.05) && w5.patch[2] === 70 && w5.patch[3] < 70, J(w5));
  check('W5: the patch burns what is on or near the ground (34 a second) and not what is high above it', near(w5.burn[0], 34, 9) && w5.burn[1] === 0 && near(w5.t1, 3.5, 0.06), J(w5));
  check('W5: the patch never hurts the ship, and it burns out', w5.ship[0] === w5.ship[1] && w5.ship[2] && w5.end[0] && w5.end[1] > 100 && w5.end[1] < 175, J(w5));

  // ---- W6 ----
  const w6 = await p.evaluate(() => {
    const P = window.__palax, w = P.world, T = window.T, o = {};
    T.start(0);
    const shot = (gun, lvl) => { w.pw.gun = gun; w.pw.cannon = lvl; w.pw.fireT = 0; for (const q of w.bolts) q.active = false; const s0 = w.stats.shots; P.sim(1 / 60, { fire: true }); const m = T.mine(); w.pw.charge = 0; return { n: m.length, kinds: [...new Set(m.map((q) => q.kind))], dmg: m[0].dmg, pierce: m[0].pierce, life: Math.round(m[0].life0 * 100) / 100, speed: Math.round(Math.hypot(m[0].vx, m[0].vy, m[0].vz) - w.flight.speed), shots: w.stats.shots - s0, next: Math.round(w.pw.fireT * 1000) / 1000 }; };
    o.scatter = [1, 2, 3].map((l) => shot(1, l)); o.lance = [1, 2, 3].map((l) => shot(2, l)); o.blaster = shot(0, 1);
    /* the lance goes on through */
    let es = T.start(4); w.pw.gun = 2; w.pw.cannon = 1;
    const place = () => es.forEach((e, i) => T.put(e, 150 + i * 42)); /* close together, so that the line from either barrel passes through them all */
    let h = w.stats.hits; T.run(1 / 60, { fire: true }, place); T.run(0.42, {}, place); o.through1 = T.lost(es); o.hits1 = w.stats.hits - h;
    es = T.start(4); w.pw.gun = 2; w.pw.cannon = 3; T.run(1 / 60, { fire: true }, place); T.run(0.6, {}, place); o.through3 = T.lost(es);
    es = T.start(4); T.run(1 / 60, { fire: true }, place); T.run(0.6, {}, place); o.plain = T.lost(es);
    /* every pellet on one big target is one hit in the accuracy count */
    es = T.start(1); w.pw.gun = 1; es[0].radius = 60; const pl = () => T.put(es[0], 90);
    h = w.stats.hits; const s = w.stats.shots; T.run(1 / 60, { fire: true }, pl); T.run(0.4, {}, pl); o.pellets = [T.lost(es)[0], Math.round((w.stats.hits - h) * 1000) / 1000, w.stats.shots - s];
    /* what the hangar fitted is what the mission starts with */
    w.fit.gun = 2; w.fit.alt = 1; w.reset(false); o.fit = [w.pw.gun, w.arms.alt]; w.fit.gun = 0; w.fit.alt = 0; w.reset(false); o.unfit = [w.pw.gun, w.arms.alt];
    return o;
  });
  check('W6: the scatter gun fires a cone of 5, 7 then 9 short-lived pellets, and a pull of the trigger is one shot', J(w6.scatter.map((q) => q.n)) === '[5,7,9]' && w6.scatter.every((q) => J(q.kinds) === '[3]' && q.shots === 1 && q.life < 1 && q.dmg >= 4) && w6.scatter[0].next > w6.blaster.next * 2, J(w6.scatter));
  check('W6: the lance fires one fast bolt that hits harder at each level and goes on through 1, 2 then 3 targets', w6.lance.every((q) => q.n === 1 && J(q.kinds) === '[4]' && q.speed > 700 && q.shots === 1) && J(w6.lance.map((q) => q.dmg)) === '[26,34,42]' && J(w6.lance.map((q) => q.pierce)) === '[1,2,3]', J(w6.lance));
  check('W6: a lance bolt strikes two in a line at level one and four at level three; a blaster bolt stops on the first', J(w6.through1) === '[26,26,0,0]' && J(w6.through3) === '[42,42,42,42]' && J(w6.plain) === '[8,0,0,0]' && w6.hits1 === 1, J(w6));
  check('W6: all five pellets on one target do 20 and count as one hit', w6.pellets[0] === 20 && near(w6.pellets[1], 1, 0.001) && w6.pellets[2] === 1, J(w6.pellets));
  check('W6: the mission starts with the cannon and second weapon fitted in the hangar', J(w6.fit) === '[2,1]' && J(w6.unfit) === '[0,0]', J(w6));

  // ---- W7 ----
  const w7 = await p.evaluate(() => {
    const P = window.__palax, w = P.world, T = window.T, o = {};
    let es = T.start(4);
    let place = () => { T.put(es[0], 130); T.put(es[1], 200); T.put(es[2], 280); T.put(es[3], 200, 45 + es[3].radius); };
    const s0 = w.stats.shots, h0 = w.stats.hits;
    T.run(1 / 60, { alt: true }, place); o.rail = T.lost(es); o.railCd = w.arms.altCd; o.beams = w.arms.beams.length; o.count = [w.stats.shots - s0, w.stats.hits - h0, w.arms.altShots];
    T.run(1 / 60, { alt: true }, place); o.cooling = [T.lost(es)[0], w.arms.altShots];
    T.run(3.6, {}, place); o.cool = w.arms.altCd; T.run(1 / 60, { alt: true }, place); o.again = T.lost(es)[0];
    /* chain lightning */
    es = T.start(4); w.arms.alt = 1;
    place = () => { T.put(es[0], 220); T.put(es[1], 220, 90); T.put(es[2], 220, 90, 90); T.put(es[3], 220, -420); };
    T.run(1 / 60, { alt: true }, place); o.chain = T.lost(es); o.chainCd = w.arms.altCd; o.jag = w.arms.beams.filter((q) => q.jag > 0).length;
    T.start(0); w.arms.alt = 1; for (const t of w.props.list) t.targetable = false; P.sim(1 / 60, {});
    P.sim(1 / 60, { alt: true }); o.none = [w.arms.altCd, w.arms.altShots, w.notice];
    /* flak burst */
    es = T.start(3); w.arms.alt = 2;
    place = () => { T.put(es[0], 200); T.put(es[1], 200, es[0].radius + es[1].radius + 30); T.put(es[2], 200, -260); };
    T.run(1 / 60, { alt: true }, place); o.shell = w.arms.flak.active;
    const d = new w.flight.pos.constructor(0, 0, -1); const q0 = es[0].pos;
    w.spawnBolt(q0.x + 20, q0.y + 10, q0.z + 30, d, 1, 5, 1, 0xff0000, 3, 1); w.spawnBolt(q0.x, q0.y + 190, q0.z + 30, d, 1, 5, 1, 0xff0000, 3, 1);
    let n = 0; while (w.arms.flak.active && n++ < 120) T.run(1 / 60, {}, place);
    o.flak = T.lost(es); o.flakT = n / 60; o.shots = w.bolts.filter((q) => q.active && q.owner === 1).length; o.flakCd = w.arms.altCd;
    T.start(0); w.arms.alt = 2; T.free(500); P.sim(0.1, {}); P.sim(1 / 60, { alt: true }); P.sim(0.2, {}); o.out = [w.arms.flak.active]; P.sim(0.6, {}); o.out.push(w.arms.flak.active);
    return o;
  });
  check('W7: the rail shot goes through everything on its line (55 each) and misses what is off it', J(w7.rail) === '[55,55,55,0]' && near(w7.railCd, 3.5, 0.03) && w7.beams === 2 && J(w7.count) === '[1,1,1]', J(w7));
  check('W7: the second weapon cannot fire again until it is ready (3.5 seconds for the rail shot)', w7.cooling[0] === 55 && w7.cooling[1] === 1 && w7.cool === 0 && w7.again === 110, J(w7));
  check('W7: chain lightning strikes what is nearest the crosshair, then jumps on, weaker each time, and not to what is far off', J(w7.chain) === '[42,32,24,0]' && near(w7.chainCd, 5, 0.03) && w7.jag >= 6, J(w7));
  check('W7: with nothing in reach chain lightning does not fire and is not used up', w7.none[0] === 0 && w7.none[1] === 0 && /NO TARGET/.test(w7.none[2]), J(w7.none));
  check('W7: the flak shell bursts beside its target: 36 to everything in the ball, and enemy shots in it are cleared', w7.shell === true && J(w7.flak) === '[36,36,0]' && w7.flakT < 0.6 && w7.shots === 1 && near(w7.flakCd, 4 - w7.flakT, 0.06), J(w7));
  check('W7: with nothing ahead the flak shell bursts at the end of its reach', w7.out[0] === true && w7.out[1] === false, J(w7.out));

  // ---- W8 ----
  const w8 = await p.evaluate(() => {
    const P = window.__palax, w = P.world, T = window.T, o = {};
    let es = T.start(3);
    let place = () => es.forEach((e, i) => T.put(e, 120 + i * 70));
    o.msg = w.pw.collect('pierce'); o.held = [w.pw.mod, w.pw.modT];
    T.run(1 / 60, { fire: true }, place); o.bolt = T.mine().map((q) => [q.pierce, q.mod]); T.run(0.7, {}, place); o.pierce = T.lost(es);
    es = T.start(3); o.msg2 = w.pw.collect('ricochet');
    place = () => { T.put(es[0], 150); T.put(es[1], 150, 120); T.put(es[2], 150, -300, 200); };
    T.run(1 / 60, { fire: true }, place); T.run(0.9, {}, place); o.rico = T.lost(es);
    es = T.start(3); o.msg3 = w.pw.collect('explosive');
    place = () => { T.put(es[0], 150); T.put(es[1], 150, es[1].radius * 1.15 + 9); T.put(es[2], 150, -200); };
    o.gap = [es[0].radius, es[1].radius];
    T.run(1 / 60, { fire: true }, place); T.run(0.6, {}, place); o.boom = T.lost(es);
    /* a new mod replaces the old one; the mod runs out; the drones' own shots carry none */
    T.start(0); w.pw.collect('pierce'); w.pw.collect('explosive'); o.swap = w.pw.mod; w.pw.modT = 0.05; P.sim(0.1, {}); w.pw.fireT = 0; P.sim(1 / 60, { fire: true }); o.over = [w.pw.modT, T.mine().map((q) => [q.pierce, q.mod])];
    T.start(0); w.pw.wingT = 20; P.sim(0.2, {}); w.pw.collect('pierce'); w.pw.fireT = 0; for (const q of w.bolts) q.active = false; P.sim(1 / 60, { fire: true }); o.drones = T.mine().map((q) => q.pierce).sort();
    /* the pick-ups themselves */
    T.start(0); const f = w.flight;
    o.kinds = ['pierce', 'ricochet', 'explosive'].map((k) => { w.addPickup(k, f.pos.x, f.pos.y, f.pos.z + 400); const pk = w.pickups.find((q) => q.active && q.kind === k); const tris = pk.mesh.geometry.getAttribute('position').count; w.collect(pk); return [k, tris > 30, w.pw.mod, w.notice]; });
    return o;
  });
  check('W8: piercing rounds: for 20 seconds each cannon bolt goes on through two more targets', /PIERCING/.test(w8.msg) && J(w8.held) === '[1,20]' && J(w8.bolt) === '[[2,0]]' && J(w8.pierce) === '[8,8,8]', J(w8));
  check('W8: ricochet rounds: a bolt that strikes flies on to the nearest other target and hits it at 70%', /RICOCHET/.test(w8.msg2) && w8.rico[0] === 8 && near(w8.rico[1], 5.6, 0.01) && w8.rico[2] === 0, J(w8.rico));
  check('W8: explosive rounds: half as much again on what is struck, and half on what is beside it', /EXPLOSIVE/.test(w8.msg3) && w8.boom[0] === 12 && w8.boom[1] === 4 && w8.boom[2] === 0, J(w8));
  check('W8: a new mod replaces the one in hand, and when its time is up the bolts are plain again', w8.swap === 3 && w8.over[0] === 0 && J(w8.over[1]) === '[[0,0]]', J(w8));
  check('W8: the mod is on the ship\'s cannons only, not the wing drones\' shots', J(w8.drones) === '[0,0,2]', J(w8.drones));
  check('W8: each of the three mods has a pick-up of its own that can be collected', w8.kinds.every((k, i) => k[1] && k[2] === i + 1 && / ROUNDS$/.test(k[3])), J(w8.kinds));

  const tables = await p.evaluate(() => {
    const P = window.__palax, w = P.world, o = {};
    const MODS = ['pierce', 'ricochet', 'explosive'];
    for (const id of ['koran', 'velta', 'draxis', 'nexus', 'lyria']) { w.loadLevel(id); const all = [...w.def.railPickups, ...(w.def.farPickups || []), ...w.def.arenaPickups].map((q) => q[0]); o[id] = all.filter((k) => MODS.includes(k)); }
    w.loadLevel('koran'); w.reset(false);
    return o;
  });
  check('W8: Koran has no weapon mods (it stays plain); each of the other four worlds has two', tables.koran.length === 0 && ['velta', 'draxis', 'nexus', 'lyria'].every((id) => tables[id].length === 2) && new Set(Object.values(tables).flat()).size === 3, J(tables));

  // ---- W9 ----
  const w9 = await p.evaluate(() => {
    const P = window.__palax, w = P.world, T = window.T, o = {};
    T.start(0);
    P.sim(1 / 60, { order: true }); o.none = [w.pw.guard, w.notice];
    w.pw.wingT = 20; P.sim(0.3, {});
    const fire = () => { w.pw.fireT = 0; for (const q of w.bolts) q.active = false; P.sim(1 / 60, { fire: true }); w.pw.charge = 0; return T.mine().length; };
    o.attack = fire();
    P.sim(1 / 60, { order: true }); o.guard = [w.pw.guard, w.notice]; o.onGuard = fire();
    /* shots coming at the ship are shot down, one a drone every 0.3 seconds */
    const f = w.flight, V = f.pos.constructor, d = new V(0, 0, -1);
    for (const q of w.bolts) q.active = false;
    for (let i = 0; i < 6; i++) w.spawnBolt(f.pos.x + (i - 3) * 6, f.pos.y + 4, f.pos.z + 100, d, 1, 5, 1, 0xff0000, 3, 1);
    w.spawnBolt(f.pos.x, f.pos.y, f.pos.z + 420, d, 1, 5, 1, 0xff0000, 3, 1);
    const left = () => w.bolts.filter((q) => q.active && q.owner === 1).length;
    o.z0 = [w.arms.zaps, left()];
    P.sim(2 / 60, {}); o.z1 = [w.arms.zaps, left()];
    P.sim(0.2, {}); o.z2 = w.arms.zaps;
    P.sim(0.3, {}); o.z3 = w.arms.zaps;
    P.sim(0.6, {}); o.z4 = [w.arms.zaps, left()];
    /* a missile is taken before a bolt */
    for (const q of w.bolts) q.active = false;
    w.spawnBolt(f.pos.x, f.pos.y + 4, f.pos.z + 70, d, 1, 5, 1, 0xff0000, 3, 1);
    w.spawnEnemyMissile(new V(f.pos.x + 10, f.pos.y, f.pos.z + 95), d);
    o.m0 = w.missiles.filter((m) => m.active && m.owner === 1).length;
    P.sim(0.35, {}); o.m1 = [w.missiles.filter((m) => m.active && m.owner === 1).length, left()];
    /* back to attack; and the order ends with the drones */
    P.sim(1 / 60, { order: true }); o.back = [w.pw.guard, fire()];
    P.sim(1 / 60, { order: true }); w.pw.wingT = 0.05; P.sim(0.2, {}); o.over = w.pw.guard;
    return o;
  });
  check('W9: with no wing drones out, the order is refused', w9.none[0] === false && /NO WING DRONES/.test(w9.none[1]), J(w9.none));
  check('W9: on ATTACK the drones fire with the ship; set to GUARD they hold their fire', w9.attack === 3 && w9.guard[0] === true && /GUARD/.test(w9.guard[1]) && w9.onGuard === 1, J(w9));
  check('W9: on guard each drone shoots down one incoming shot every 0.3 seconds, and only what is close', w9.z0[0] === 0 && w9.z0[1] === 7 && w9.z1[0] === 1 && w9.z2 === 2 && w9.z3 >= 3 && w9.z3 <= 4 && w9.z4[0] === 6 && w9.z4[1] === 1, J(w9));
  check('W9: a missile close behind a bolt is taken first', w9.m0 === 1 && w9.m1[0] === 0, J(w9));
  check('W9: the order can be changed back, and it ends when the drones run out', w9.back[0] === false && w9.back[1] === 3 && w9.over === false, J(w9));

  // ---- W10 ----
  const w10 = await p.evaluate(() => {
    const P = window.__palax, w = P.world, T = window.T, o = {};
    let es = T.start(2);
    const A = w.arms;
    o.ranks = [[0, 0], [9, 0], [10, 1], [25, 2], [50, 3], [100, 4], [200, 5], [5000, 5]].map(([n, r]) => { A.base = { missile: n, cannon: n }; return [A.rank('missile') === r, A.rank('cannon')]; });
    A.base = { alt: 200 }; o.grow = [A.grow('alt'), A.grow('cannon')];
    let place = () => { T.put(es[0], 150); T.put(es[1], 220); };
    T.run(1 / 60, { alt: true }, place); o.rail = T.lost(es);
    /* a kill is credited to the weapon that made it, and the kill that reaches a rank says so */
    es = T.start(3); A.base = { alt: 9, cannon: 29 };
    place = () => { T.put(es[0], 150); T.put(es[1], 150, 200); T.put(es[2], 150, -200); };
    es[0].hp = 5; T.run(1 / 60, { alt: true }, place); o.alt = [A.got.alt, A.rank('alt'), w.notice];
    es[1].hp = 5; w.strike(es[1], 10, es[1].pos, 'cannon'); o.cannon = [A.got.cannon, A.rank('cannon'), w.notice];
    es[2].hp = 5; es[2].hit(10, es[2].pos); o.other = [w.stats.kills, JSON.stringify(A.got)];
    o.total = [A.total('alt'), A.total('cannon'), A.total('bomb')];
    return o;
  });
  check('W10: a weapon gains a rank at 10, 25, 50, 100 and 200 kills (the cannons need three times as many)', w10.ranks.every((q) => q[0]) && J(w10.ranks.map((q) => q[1])) === '[0,0,0,0,1,2,3,5]', J(w10.ranks));
  check('W10: each rank adds 3% to that weapon\'s damage and to no other', near(w10.grow[0], 1.15, 1e-9) && w10.grow[1] === 1 && near(w10.rail[0], 63.25, 0.001) && near(w10.rail[1], 63.25, 0.001), J(w10));
  check('W10: a kill is credited to the weapon that made it, and reaching a rank is announced', w10.alt[0] === 1 && w10.alt[1] === 1 && /SECOND WEAPON RANK 1: \+3% DAMAGE/.test(w10.alt[2]) && w10.cannon[0] === 1 && w10.cannon[1] === 1 && /CANNONS RANK 1/.test(w10.cannon[2]), J(w10));
  check('W10: a kill the ship\'s weapons did not make is credited to none', w10.other[0] === 3 && w10.other[1] === '{"alt":1,"cannon":1}' && J(w10.total) === '[10,30,0]', J(w10));

  // ---- controls, HUD and menus ----
  const ui = await p.evaluate(async () => {
    const P = window.__palax, w = P.world, G = P.game, T = window.T, o = {}, s = G.settings;
    T.start(0);
    const key = (code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); document.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); const c = P.input.controls(); window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); document.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); P.input.endFrame(); return c; };
    o.keys = [s.keys.alt, s.keys.order];
    o.h = key('KeyH').alt; o.n = key('KeyN').alt; o.g = key('KeyG').order; o.idle = [P.input.controls().alt, P.input.controls().order];
    const b = key('KeyB'); o.bomb = [b.bomb, b.bombHeld];
    o.touch = P.input.buttons.map((q) => q.id);
    o.controls = G.controlsMenu().o.lines().map((l) => l[0]).join(' | ');
    o.remap = G.remapMenu().items.map((i) => i.label()).filter((l) => /SECOND WEAPON|DRONE ORDERS/.test(l)).length;
    o.settings = G.settingsMenu().items.map((i) => i.label()).filter((l) => /FREEZE ON A KILL/.test(l));
    /* the hangar and the weapons bench */
    const save = JSON.stringify(s);
    s.salvage = 0; s.gun = 0; s.guns = [0]; s.alt = 0; s.arms = { missile: 12 };
    const hm = G.hangarMenu(); o.hangar = hm.items.map((i) => i.label());
    const wm = G.weaponsMenu(); o.bench = wm.items.map((i) => i.label());
    wm.items[1].act(); o.poor = [s.gun, s.guns.slice(), s.salvage];
    s.salvage = 900; wm.items[1].act(); o.bought = [s.gun, s.guns.slice(), s.salvage];
    wm.items[2].act(); o.lance = [s.gun, s.guns.slice(), s.salvage];
    wm.items[1].act(); o.refit = [s.gun, s.salvage]; wm.items[0].act(); o.blaster = [s.gun, s.salvage];
    wm.items[5].act(); o.alt = s.alt; o.bench2 = wm.items.map((i) => i.label());
    wm.sel = 1; const card = wm.o.card(); o.card = [card.heading, card.rows.length, card.rows[1], card.textHead];
    o.lines = wm.o.lines().length;
    s.gun = 2; G.fitShip(); o.fit = [w.fit.gun, w.fit.alt, w.arms.base === s.arms];
    Object.assign(s, JSON.parse(save)); G.fitShip();
    /* the gun plate's name */
    return o;
  });
  check('controls: H or N fires the second weapon, G gives the drones their order, and the bomb key is read as held', J(ui.keys) === '[["KeyH","KeyN"],["KeyG"]]' && ui.h && ui.n && ui.g && !ui.idle[0] && !ui.idle[1] && ui.bomb[0] && ui.bomb[1], J(ui));
  check('controls: touch has ALT and DRN buttons', ui.touch.includes('alt') && ui.touch.includes('order'), J(ui.touch));
  check('controls screen and key remapping list the second weapon and the drone orders', /SECOND WEAPON/.test(ui.controls) && /WING DRONES: ATTACK OR GUARD/.test(ui.controls) && /RIGHT STICK CLICK/.test(ui.controls) && /TORPEDO/.test(ui.controls) && ui.remap === 2, ui.controls.slice(0, 80));
  check('settings: the freeze on a kill can be switched off', ui.settings.length === 1 && / ON$/.test(ui.settings[0]), J(ui.settings));
  check('hangar: a WEAPONS row opens the weapons bench: three cannons, three second weapons, BACK', ui.hangar.length === 9 && /^WEAPONS  BLASTER \/ RAIL/.test(ui.hangar[6]) && ui.bench.length === 7 && /^CANNON  BLASTER +FITTED/.test(ui.bench[0]) && /^CANNON  SCATTER + 300/.test(ui.bench[1]) && /^CANNON  LANCE + 500/.test(ui.bench[2]) && /^SECOND  RAIL SHOT +FITTED/.test(ui.bench[3]) && ui.bench[6] === 'BACK', J([ui.hangar, ui.bench]));
  check('weapons bench: a cannon is bought with salvage once, then fitted freely', J(ui.poor) === '[0,[0],0]' && J(ui.bought) === '[1,[0,1],600]' && J(ui.lance) === '[2,[0,1,2],100]' && J(ui.refit) === '[1,100]' && J(ui.blaster) === '[0,100]', J(ui));
  check('weapons bench: the second weapon is chosen freely, and the card lists each weapon\'s rank', ui.alt === 2 && /^SECOND  FLAK BURST +FITTED/.test(ui.bench2[5]) && ui.card[0] === 'WEAPONS' && ui.card[1] === 5 && ui.card[2][0] === 'MISSILES' && /^RANK 1  \+3%   NEXT AT 25 KILLS \(12\)/.test(ui.card[2][1]) && ui.card[3] === 'SCATTER CANNONS' && ui.lines === 7, J(ui));
  check('the ship is fitted from the saved game: cannon, second weapon and weapon kills', J(ui.fit) === '[2,2,true]', J(ui.fit));

  // the picture: every new state drawn for a few frames, live
  const live = await p.evaluate(async () => {
    const P = window.__palax, w = P.world, G = P.game, T = window.T, o = {};
    const es = T.start(3); es.forEach((e, i) => T.put(e, 200, (i - 1) * 50));
    w.pw.wingT = 20; w.pw.guard = true; w.pw.collect('ricochet'); w.pw.charge = 1; w.pw.charge2 = 1; w.torpReady = true; w.locked = true; w.lockTarget = es[0];
    w.arms.mark = 0.14; w.arms.markKill = 0.3; w.arms.altCd = 2; w.arms.burn(w.flight.pos.x, w.flight.pos.z + 200);
    P.sim(0.1, { fire: true, alt: true }); P.sim(1 / 60, { bomb: true, bombHeld: true });
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    /* the freeze: the world all but stops while it lasts */
    G.frozen = false; w.fx.stopT = 0; await wait(250);
    const t0 = w.time; await wait(300); o.runs = w.time - t0;
    w.fx.stopT = 5; const t1 = w.time; await wait(300); o.held = w.time - t1; o.left = w.fx.stopT;
    w.fx.stopT = 0; G.frozen = true;
    return o;
  });
  check('W1: while the freeze lasts the world all but stops, and the clock that ends it is real time', live.runs > 0.04 && live.held < live.runs * 0.2 && live.left < 4.9 && live.left > 4, J(live));

  // the end of a mission saves the kills each weapon made
  const saved = await p.evaluate(async () => {
    const P = window.__palax, w = P.world, G = P.game, T = window.T, o = {}, s = G.settings;
    const keep = JSON.stringify(s);
    T.start(0); s.arms = { alt: 2, cannon: 40 }; G.fitShip(); w.arms.got = { alt: 3, bomb: 1 };
    w.failed = true; G.frozen = false;
    await new Promise((r) => setTimeout(r, 500));
    o.arms = JSON.stringify(s.arms); o.got = JSON.stringify(w.arms.got); o.menu = !!G.menu;
    G.frozen = true; Object.assign(s, JSON.parse(keep)); s.arms = {}; G.fitShip();
    return o;
  });
  check('W10: when the mission ends the kills each weapon made are added to the saved game', /"alt":5/.test(saved.arms) && /"cannon":40/.test(saved.arms) && /"bomb":1/.test(saved.arms) && saved.got === '{}' && saved.menu, J(saved));
  await p.close();
}

// ---------------------------------------------------------------------------------------------
// 0.30 (a suggestion): the charge shot is a power-up. It is found in the stage, and a hit that leaves the armour
// critical (under 30, where the bar turns red) takes it away. Tests elsewhere fly with it built in; this page asks to find it.
{
  const p0 = await open('?test&autostart&unlock&level=koran');
  const builtIn = await p0.evaluate(() => window.__palax.world.chargeFree);
  await p0.close();
  const p = await open('?test&nocharge&autostart&unlock&level=koran');
  await p.evaluate(helpers);
  const cs = await p.evaluate(() => {
    const P = window.__palax, G = P.game, w = P.world, pw = w.pw, o = { free: w.chargeFree };
    const give = () => { const q = w.pickups.find((x) => x.active && x.kind === 'charge') ?? (w.gift('charge'), w.pickups.filter((x) => x.active && x.kind === 'charge').pop()); q.pos.copy(w.flight.pos).addScaledVector(w.flight.fwd, 14); q.mesh.position.copy(q.pos); P.sim(0.4, {}); };
    T.start(0); for (const q of w.pickups) if (q.kind === 'charge') { q.active = false; q.mesh.visible = false; } // the stage's own are taken out of the way for this
    // none at the start: holding fire fires the cannons and builds nothing
    o.start = pw.blastOn; const shots0 = w.stats.shots; P.sim(2.6, { fire: true }); o.heldCharge = pw.charge + pw.charge2; o.fired = w.stats.shots - shots0; P.sim(0.1, {}); o.noBlast = !pw.blast.active;
    // two on the rails of every world, inside the lane and off the ground
    o.worlds = {};
    for (const id of ['koran', 'velta', 'draxis', 'nexus', 'lyria']) {
      G.level = id; G.startMission(false, true); G.frozen = true; const ww = P.world;
      const cs = ww.pickups.filter((x) => x.active && x.kind === 'charge');
      const rest = ww.pickups.filter((x) => x.active && x.kind !== 'charge' && x.kind !== 'life');
      o.worlds[id] = [cs.length, cs.every((x) => { const r = ww.railAt(x.pos.z); return Math.abs(x.pos.x - r.x) < r.hw - 8 && Math.abs(x.pos.y - r.y) < r.hh - 4 && x.pos.y > ww.ground(x.pos.x, x.pos.z) + 8 && !ww.solidHit(x.pos.x, x.pos.y, x.pos.z, 7) && rest.every((q) => Math.abs(q.pos.z - x.pos.z) >= 250); }), cs.map((x) => Math.round(x.pos.z)).join('/')];
    }
    G.level = 'koran'; G.startMission(false, true); G.frozen = true;
    return o;
  });
  check('CS: with the default test page the charge shot is built in, and this page asks to find it', builtIn === true && cs.free === false, J([builtIn, cs.free]));
  check('CS: a mission starts without the charge shot: holding fire fires the cannons and nothing charges', cs.start === false && cs.heldCharge === 0 && cs.fired > 8 && cs.noBlast, J([cs.start, cs.heldCharge, cs.fired, cs.noBlast]));
  check('CS: two charge shots wait on the rails of every world, one early and one late, in clear air inside the flight window and well away from any other pick-up', Object.values(cs.worlds).every((v) => v[0] === 2 && v[1] && Number(v[2].split('/')[0]) < 1300 && Number(v[2].split('/')[1]) > 6500), J(cs.worlds));
  await p.evaluate(helpers);
  const use = await p.evaluate(() => {
    const P = window.__palax, w = P.world, pw = w.pw, o = {};
    const give = () => { w.gift('charge'); const q = w.pickups.filter((x) => x.active && x.kind === 'charge').pop(); q.pos.copy(w.flight.pos).addScaledVector(w.flight.fwd, 14); q.mesh.position.copy(q.pos); P.sim(0.4, {}); };
    T.start(0); w.difficulty = 1; for (const q of w.pickups) if (q.kind === 'charge') { q.active = false; q.mesh.visible = false; }
    give(); o.on = pw.blastOn; o.note = w.notice; o.got = w.got.kind;
    P.sim(1.4, { fire: true }); o.charged = pw.charge >= 1; P.sim(0.05, {}); o.launched = pw.blast.active;
    P.sim(1.5, {});
    // a second one while the first is held: a bonus, as with any power-up the ship has no room for
    const sc = w.stats.score; give(); o.second = [pw.blastOn, w.stats.score > sc, /BONUS/.test(w.notice)];
    // hits: armour left at 30 or more keeps it, under 30 takes it
    w.god = false; pw.invuln = 0; pw.shield = 0;
    w.hp = 100; w.damagePlayer(20); o.keep = [Math.round(w.hp), pw.blastOn];
    w.hp = 50; w.damagePlayer(20); o.at30 = [Math.round(w.hp), pw.blastOn];
    pw.charge = 0.6; w.hp = 45; w.damagePlayer(20); o.lost = [Math.round(w.hp), pw.blastOn, w.notice, pw.charge, pw.lostT > 0];
    P.sim(1.6, { fire: true }); o.after = pw.charge;
    // found again while the armour is still critical: kept until the next hit
    w.hp = 20; give(); o.again = pw.blastOn; pw.invuln = 0; w.damagePlayer(1); o.againHit = pw.blastOn;
    // the checkpoint remembers it, as it does the cannons; a new mission does not
    w.hp = 100; give(); pw.save(); pw.invuln = 0; w.hp = 31; w.damagePlayer(5); o.gone = pw.blastOn; pw.reset(true, 0); o.back = pw.blastOn; pw.reset(false, 0); o.fresh = pw.blastOn;
    // an extra life saves the ship, not the charge shot
    w.hp = 100; give(); pw.lives = 1; pw.invuln = 0; w.damagePlayer(500); o.life = [w.playerAlive, pw.lives, pw.blastOn, Math.round(w.hp)];
    w.god = true;
    return o;
  });
  check('CS: flying into the pick-up gives the charge shot and says how to use it', use.on && /CHARGE SHOT/.test(use.note) && /HOLD FIRE/.test(use.note) && use.got === 'charge', J([use.on, use.note, use.got]));
  check('CS: with it, holding fire charges the blast and letting go launches it', use.charged && use.launched, J([use.charged, use.launched]));
  check('CS: a second one while it is held is a bonus and changes nothing', use.second[0] && use.second[1] && use.second[2], J(use.second));
  check('CS: a hit that leaves 30 armour or more does not take it', use.keep[0] === 80 && use.keep[1] && use.at30[0] === 30 && use.at30[1], J([use.keep, use.at30]));
  check('CS: a hit that leaves the armour critical takes it away, with what had been charged, and says so', use.lost[0] === 25 && use.lost[1] === false && use.lost[2] === 'CHARGE SHOT LOST' && use.lost[3] === 0 && use.lost[4] && use.after === 0, J([use.lost, use.after]));
  check('CS: found again while the armour is critical, it is kept until the next hit', use.again === true && use.againHit === false, J([use.again, use.againHit]));
  check('CS: a checkpoint remembers it, and a new mission starts without it', use.gone === false && use.back === true && use.fresh === false, J([use.gone, use.back, use.fresh]));
  check('CS: an extra life saves the ship but not the charge shot', use.life[0] && use.life[1] === 0 && use.life[2] === false && use.life[3] >= 100, J(use.life));
  // the arena: one waits a little way in for a ship that arrives without it, and none for a ship that has it
  const arena = await p.evaluate(() => {
    const P = window.__palax, G = P.game, o = {};
    const go = (have) => { G.level = 'koran'; G.startMission(false, true); G.frozen = true; const w = P.world; w.skipIntro = true; w.god = true; w.pw.blastOn = have; w.warp(5); for (let i = 0; i < 900 && w.rails; i++) P.sim(1 / 30, {});
      const f = w.flight.pos, cs = w.pickups.filter((x) => x.active && x.kind === 'charge' && x.pos.z > f.z - 50); return [w.rails, cs.length, cs[0] ? Math.round(Math.hypot(cs[0].pos.x - f.x, cs[0].pos.z - f.z)) : -1, cs[0] ? cs[0].pos.y > w.ground(cs[0].pos.x, cs[0].pos.z) + 20 : false]; };
    o.without = go(false); o.with = go(true);
    // and flying on collects it
    return o;
  });
  check('CS: a ship that reaches the arena without it finds one waiting a little way in; a ship that has it finds none', arena.without[0] === false && arena.without[1] === 1 && arena.without[2] > 150 && arena.without[2] < 400 && arena.without[3] && arena.with[1] === 0, J(arena));
  await p.close();
}

check('no page errors and no drawing errors', errors.length === 0, errors.slice(0, 5).join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
