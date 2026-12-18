// Acceptance checks for the Koran vertical slice. Needs a server (npm run dev or preview).
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const URL = (process.argv[2] || 'http://localhost:5173/') + '?test';
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => { if (m.type() === 'error' && !/404|AudioContext/.test(m.text())) errors.push(m.text()); });
// the route has been lengthened since most of these places were written: F() says where an old place is now
await p.addInitScript(() => { window.F = (z) => window.__palax.far.far(z); window.INS = (i, d) => window.__palax.far.ins(i, d); });
// A software GPU can take longer than a short press to present the next frame.
await p.addInitScript(() => {
  window.afterFrames = async (count) => {
    for(let i=0;i<count;i++) await new Promise(resolve=>requestAnimationFrame(resolve));
  };
});
const frames = count => p.evaluate(n=>window.afterFrames(n),count);
await p.goto(URL);
await p.waitForFunction('window.__palax', null, { timeout: 60000 });
await p.waitForTimeout(600);
let pass = 0, fail = 0;
const check = (name, ok, info = '') => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const ev = (f, a) => p.evaluate(f, a);

// 1 launch
const boot = await ev(() => { const c = document.getElementById('gl'), h = document.getElementById('hud'); const g = h.getContext('2d').getImageData(0, 0, h.width, h.height).data; let n = 0; for (let i = 3; i < g.length; i += 4) if (g[i]) n++; return { w: c.width, h: c.height, css: getComputedStyle(c).imageRendering, hudPixels: n, menu: !!window.__palax.game.menu, cw: c.getBoundingClientRect().width }; });
const painted = await ev(() => [...document.querySelectorAll('#anime.on .stage.s-main .item .nm')].map((e) => e.textContent).join('|'));
check('launches to the menu with no errors', boot.menu && painted === 'PLAY|MISSION SELECT|PAINT|HANGAR|ARCHIVE|CONTROLS|SETTINGS' && errors.length === 0, JSON.stringify(boot) + ' ' + painted + ' ' + errors.join('|'));
check('renders the 456x248 test preset at double resolution with smooth scaling', boot.w === 912 && boot.h === 496 && boot.css === 'auto' && boot.cw > 456, `${boot.w}x${boot.h} ${boot.css} shown ${boot.cw}px wide`);

// menu: PLAY with the keyboard opens the briefing, and LAUNCH there starts the mission
await p.keyboard.press('Enter');
await frames(3);
check('PLAY opens the mission briefing', await ev(() => window.__palax.game.menu?.title === 'MISSION BRIEFING' && !!document.querySelector('#anime.on .stage.s-brief')));
await p.keyboard.press('Enter');
await frames(3);
check('PLAY starts the mission', await ev(() => window.__palax.game.mode === 'play' && !window.__palax.game.menu));
await ev(() => { window.__palax.game.frozen = true; });
const fresh = () => ev(() => { const P = window.__palax; P.game.startMission(false); P.game.frozen = true; P.world.god = false; });
// free flight from the old start point, with the arena edge off: the flight-model checks run here
const freshFree = () => ev(() => { const P = window.__palax; P.game.startMission(false); P.game.frozen = true; P.world.god = false; P.world.debugFree(0, 310, -60); });
const st = () => ev(() => { const w = window.__palax.world, f = w.flight; return { x: f.pos.x, y: f.pos.y, z: f.pos.z, sp: f.speed, roll: f.rollAngle, fy: f.fwd.y, fx: f.fwd.x, stalled: f.stalled, k: f.stallK, hp: w.hp, boost: f.boost }; });

// 2 on rails through the canyon
await fresh();
const rail = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.god = true; const z0 = f.pos.z; let off = 0, under = 0, t = 0; while (t < 30) { P.sim(0.25, {}); t += 0.25; const r = w.route(f.pos.z); off = Math.max(off, Math.abs(f.pos.x - r.cx)); if (f.pos.y < w.ground(f.pos.x, f.pos.z)) under++; } return { mode: f.mode, z0, z: f.pos.z, off, under, sp: f.speed }; });
check('on rails: with no input the ship is carried down the canyon', rail.mode === 'rail' && rail.z > rail.z0 + 1800 && rail.off < 30 && rail.under === 0, JSON.stringify(rail));
await fresh();
const move = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.god = true; P.sim(0.5, {}); const y0 = f.offY, x0 = f.pos.x; P.sim(0.6, { pitch: 1 }); const up = { off: f.offY - y0, fy: f.fwd.y }; P.sim(0.6, { pitch: -1 }); P.sim(0.6, { pitch: -1 }); const down = { off: f.offY - y0, fy: f.fwd.y }; P.sim(0.8, {}); const xr = f.pos.x; P.sim(0.8, { yaw: 1 }); const right = { dx: f.pos.x - xr, fx: f.fwd.x, offX: f.offX }; P.sim(6, { yaw: 1 }); const lim = f.rail(f.railZ); return { up, down, right, edge: f.offX, hw: lim.hw, x0 }; });
check('on rails: up moves up, down moves down, right moves right, and the nose follows', move.up.off > 15 && move.up.fy > 0.1 && move.down.off < -15 && move.down.fy < -0.1 && move.right.dx < -20 && move.right.fx < -0.2, JSON.stringify(move));
check('on rails: the ship stays inside the flight window', Math.abs(move.edge - move.hw) < 0.5, `offset ${move.edge.toFixed(1)} of ${move.hw.toFixed(1)}`);
await fresh();
const brake = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.god = true; P.sim(1, {}); const cruise = f.speed; P.sim(1.5, { throttle: -1 }); const slow = f.speed, flag = f.braking; P.sim(1.5, {}); P.sim(1.5, { boost: true }); return { cruise, slow, flag, fast: f.speed, tank: f.boost }; });
check('brake slows the ship and boost speeds it up on the rails', brake.flag && brake.slow < brake.cruise * 0.62 && brake.fast > brake.cruise * 1.5 && brake.tank < 70, JSON.stringify(brake));

// 2b free flight (the boss arena): steer and fly forward
await freshFree();
let a = await st(); await ev(() => window.__palax.sim(1.5, { yaw: 1 })); let c = await st();
check('free flight: flies forward and yaw steers', c.z > a.z + 60 && c.fx < -0.5, `z ${a.z.toFixed(0)}>${c.z.toFixed(0)} fwd.x ${c.fx.toFixed(2)}`);
await freshFree(); await ev(() => window.__palax.sim(0.8, { pitch: 1 })); c = await st();
check('free flight: pitch raises the nose', c.fy > 0.6, `fwd.y ${c.fy.toFixed(2)}`);

// 3 roll: ship and camera
await freshFree();
const roll = await ev(() => { const P = window.__palax, w = P.world; w.flight.autoLevel = false; const seen = []; for (let i = 0; i < 40; i++) { P.sim(1 / 60, { roll: 1 }); P.game.chase.update(1 / 60, w.flight, null); seen.push(w.flight.rollAngle); } const camUp = new (P.game.cam.up.constructor)(0, 1, 0).applyQuaternion(P.game.chase.q); const full = seen.some((r) => r > 2.5) && seen.some((r) => r < -2.5); w.flight.autoLevel = true; return { full, lag: camUp.angleTo(w.flight.up) * 57.3, camUpY: camUp.y, shipUpY: w.flight.up.y, max: Math.max(...seen), min: Math.min(...seen) }; });
check('full 360 roll, and the camera rolls with the ship', roll.full && roll.lag < 30, JSON.stringify(roll));

// 4 dive gains speed
await freshFree(); a = await st();
await ev(() => { const P = window.__palax; P.world.flight.pos.y = 480; P.sim(0.5, { pitch: -1 }); P.sim(1.6, {}); }); c = await st();
check('dives gain speed', c.sp > a.sp + 40, `${a.sp.toFixed(0)} > ${c.sp.toFixed(0)}`);
// 5 climb and turns lose speed
await freshFree(); await ev(() => { const P = window.__palax; P.sim(0.7, { pitch: 1 }); P.sim(1.5, {}); }); c = await st();
check('climbs lose speed', c.sp < 85, `speed ${c.sp.toFixed(0)}`);
await freshFree(); await ev(() => { const P = window.__palax; P.world.flight.pos.y = 500; P.sim(1.2, {}); }); a = await st(); await ev(() => window.__palax.sim(1.5, { yaw: 1 })); c = await st();
check('sharp turns lose speed', c.sp < a.sp - 12, `${a.sp.toFixed(0)} > ${c.sp.toFixed(0)}`);

// 6 stall and recovery
await freshFree();
const stall = await ev(() => { const P = window.__palax, f = P.world.flight; f.pos.y = 520; P.sim(0.75, { pitch: 1 }); let t = 0, stalled = false, minK = 1, noseDrop = false; const fy0 = f.fwd.y; while (t < 6) { P.sim(0.1, { throttle: -1 }); t += 0.1; if (f.stalled) { stalled = true; minK = Math.min(minK, f.stallK); } if (stalled && f.fwd.y < fy0 - 0.5) noseDrop = true; if (stalled && noseDrop) break; } const spStall = f.speed; let rec = 0; while (rec < 6 && (f.stalled || f.speed < 70)) { P.sim(0.1, {}); rec += 0.1; } return { stalled, minK, noseDrop, spStall, rec, sp: f.speed }; });
check('stalls at low speed with reduced control and a dropping nose', stall.stalled && stall.minK < 0.8 && stall.noseDrop, JSON.stringify(stall));
check('recovers from the stall', stall.rec < 5.5 && stall.sp > 60, `recovered in ${stall.rec.toFixed(1)}s to ${stall.sp.toFixed(0)}`);

// 7 boost
await freshFree(); await ev(() => { window.__palax.world.flight.pos.y = 500; window.__palax.sim(1, {}); }); a = await st();
const flame0 = await ev(() => window.__palax.world.rig.flameL.scale.z);
await ev(() => window.__palax.sim(1.6, { boost: true })); c = await st();
const flame1 = await ev(() => window.__palax.world.rig.flameL.scale.z);
check('free flight: boost raises speed, drains the tank and lengthens the exhaust', c.sp > a.sp + 70 && c.boost < 60 && flame1 > flame0 * 1.8, `${a.sp.toFixed(0)} > ${c.sp.toFixed(0)}, tank ${c.boost.toFixed(0)}, flame ${flame0.toFixed(1)} > ${flame1.toFixed(1)}`);

// 8 enemies move and attack; their fire hurts
await fresh();
const foe = await ev(() => { const P = window.__palax, w = P.world, f = w.flight, cam = P.game.cam; P.sim(3.6, {}); const r = w.enemies.filter((e) => e.kind === 'sandsting'); let shots = 0, t = 0, minAhead = 1e9, back = 0, held = 0, seen = 0; const settled = new Set(), last = r.map((e) => e.pos.z); while (t < 75 && w.playerAlive) { P.sim(0.1, {}); t += 0.1; P.game.chase.update(0.1, f, null); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); shots = Math.max(shots, w.bolts.filter((b) => b.active && b.owner === 1).length); r.forEach((e, i) => { if (!e.alive) return; minAhead = Math.min(minAhead, e.pos.z - f.pos.z); if (e.pos.z < last[i] - 0.5) back++; last[i] = e.pos.z; if (e.settled && e.state === 'swarm') { settled.add(i); held++; const v = e.pos.clone().project(cam); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1) seen++; } }); if (w.hp < 100 && held > 60) break; } return { n: r.length, settled: settled.size, minAhead, back, held, seen, shots, hp: w.hp, t }; });
check('Sandstings arrive ahead, hold formation in view and fire, and never fly at the player', foe.n === 4 && foe.settled === 4 && foe.minAhead > 100 && foe.back === 0 && foe.held > 20 && foe.seen >= foe.held * 0.98 && foe.shots > 0, JSON.stringify(foe));
check('enemy fire damages the player', foe.hp < 100, `armour ${foe.hp}`);
// 8a how a wave arrives: in front, flying away, then round to face the player, attack posture, and only then fire
await fresh();
const ent = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.god = true; w.entryFixed = true; /* 0.26: the old way in (the new ways in have their own checks in e2e-stage.mjs) */ P.sim(0.3, {}); const es = w.debugWave(0); const prev = es.map((e) => e.pos.z - f.pos.z);
  const log = es.map((e, i) => ({ states: [], a0: prev[i], aMax: 0, close: 0, endIn: 9, atSwarm: -9, flare: 1 })); let t = 0, early = 0;
  while (t < 6) { P.sim(1 / 60, {}); t += 1 / 60; if (!es.some((e) => e.state === 'swarm') && w.bolts.some((b) => b.active && b.owner === 1)) early++;
    es.forEach((e, i) => { const L = log[i], a = e.pos.z - f.pos.z, toP = f.pos.clone().sub(e.pos).normalize().dot(e.fwd); if (L.states[L.states.length - 1] !== e.state) { L.states.push(e.state); if (e.state === 'swarm') L.atSwarm = toP; }
      if (e.state === 'enter') L.endIn = toP; L.aMax = Math.max(L.aMax, a); L.close = Math.max(L.close, (prev[i] - a) * 60); prev[i] = a; if (e.state === 'turn') L.flare = Math.max(L.flare, e.group.scale.x / e.size); }); }
  return { n: es.length, early, shots: w.bolts.filter((b) => b.active && b.owner === 1).length + w.stats.damage, log: log.map((L) => ({ s: L.states.join('>'), a0: Math.round(L.a0), aMax: Math.round(L.aMax), close: +L.close.toFixed(1), endIn: +L.endIn.toFixed(2), atSwarm: +L.atSwarm.toFixed(2), flare: +L.flare.toFixed(2) })) }; });
check('a wave arrives in front of the ship, flies away from it, turns round to face it and takes an attack posture', ent.n === 4 && ent.log.every((L) => L.s === 'enter>turn>swarm' && L.a0 >= 100 && L.aMax > L.a0 + 40 && L.endIn < 0 && L.atSwarm > 0.9 && L.flare > 1.1), JSON.stringify(ent.log));
check('no enemy closes in on the ship while it arrives, and none fires before its attack posture', ent.log.every((L) => L.close <= 12) && ent.early === 0, JSON.stringify({ early: ent.early, close: ent.log.map((L) => L.close) }));
// 8c barrel roll
await fresh();
const brl = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; for (const e of w.enemies) e.escape(); w.encounters.forEach((e) => { e.wave = 99; }); P.sim(0.5, {}); w.damagePlayer(5); const hint = w.rollHintT > 0; const x0 = f.offX;
  P.sim(1 / 60, { dodge: 1 }); const started = f.barrel > 0 && w.rolls === 1, hintGone = w.rollHintT === 0; const hp = w.hp, V = f.pos.constructor; w.spawnBolt(f.pos.x, f.pos.y, f.pos.z + 45, new V(0, 0, -1), 300, 6, 1, 0xff0000, 6, 1); P.sim(0.1, {}); const upside = f.up.y; P.sim(0.1, {}); const defl = w.hp === hp && w.deflects === 1;
  P.sim(0.3, {}); const done = f.barrel <= 0, moved = f.offX - x0, level = f.up.y; P.sim(0.4, {}); P.sim(1 / 60, { dodge: -1 }); const again = w.rolls === 2; P.sim(0.7, {});
  w.spawnBolt(f.pos.x, f.pos.y, f.pos.z + 45, new V(0, 0, -1), 300, 6, 1, 0xff0000, 6, 1); P.sim(0.3, {}); return { hint, started, hintGone, upside, defl, done, moved, level, again, hurt: hp - w.hp }; });
check('barrel roll: one press spins the ship right round, slides it sideways and is ready again within a second', brl.started && brl.upside < -0.3 && brl.done && brl.moved > 15 && brl.level > 0.95 && brl.again, JSON.stringify(brl));
check('barrel roll: deflects enemy fire, and a pilot who has not rolled yet is reminded how when hit', brl.hint && brl.hintGone && brl.defl && brl.hurt === 6, JSON.stringify(brl));
// 8b nothing attacks from behind on the rails: fly the whole canyon without touching the controls
await fresh();
const rear = await ev(() => { const P = window.__palax, w = P.world, f = w.flight, cam = P.game.cam; w.god = true; let t = 0, rearBolts = 0, rearMissiles = 0, fired = 0, seen = new Set(), minAhead = 1e9, back = 0, held = 0, inView = 0; const last = new Map(), lastD = new Map(), all = new Set(), passes = new Set(), heldFor = new Map(); let close = 0, most = 0; while (w.rails && t < 170) { P.sim(1 / 30, { yaw: Math.sin(t * 1.1), pitch: Math.sin(t * 0.7 + 1) * 0.8 }); t += 1 / 30; for (const e of w.enemies) if (e.alive && e.kind !== 'turret' && e.settled) { const h = (heldFor.get(e) ?? 0) + 1 / 30; heldFor.set(e, h); if (h > 5) { w.god = false; e.shieldedBy = null; e.hit(9999, e.pos); w.god = true; } } P.game.chase.update(1 / 30, f, null); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); for (const q of w.bolts) if (q.active && q.owner === 1) { fired++; if (q.z < f.pos.z - 8 && q.vz > f.vel.z) rearBolts++; } for (const m of w.missiles) if (m.active && m.owner === 1 && m.tracking && m.pos.z < f.pos.z - 25) rearMissiles++; let now = 0; for (const e of w.enemies) { if (!e.alive) continue; seen.add(e.kind); if (e.kind === 'turret') continue; all.add(e);
  // The overtake is intentional. Test the approach separately and retain the
  // forward-facing formation constraint for the instant the pilot can be attacked.
  if (e.flyby && e.state === 'enter') {
    if (e.pos.z < f.pos.z) passes.add(e);
    if (e.shots > 0 || e.pos.distanceTo(f.pos) < 18) throw Error('unsafe overtake');
    continue;
  }
  if (e.state !== 'leave') { now++; const dz = e.pos.z - f.pos.z, pd = lastD.get(e); if (pd !== undefined) close = Math.max(close, (pd - dz) * 30); lastD.set(e, dz); } minAhead = Math.min(minAhead, e.pos.z - f.pos.z); const lz = last.get(e); if (lz !== undefined && e.pos.z < lz - 0.5) back++; last.set(e, e.pos.z); if (e.settled && e.state === 'swarm') { held++; const v = e.pos.clone().project(cam); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1) inView++; } } most = Math.max(most, now); } return { t, close, most, passes:passes.size, total: all.size, rearBolts, rearMissiles, fired, kinds: [...seen], mode: f.mode, minAhead, back, held, inView, left: w.enemies.filter((e) => e.alive && e.kind !== 'turret' && e.enc < 5).length }; });
check('on rails: no enemy shot or missile ever comes from behind', rear.rearBolts === 0 && rear.rearMissiles === 0 && rear.fired > 200 && rear.kinds.length >= 5, JSON.stringify(rear));
check('Koran: fighters overtake without firing or crossing the hull', rear.passes>0, String(rear.passes));
check('on rails: attacking formations stay ahead and in view after entry', rear.minAhead > 100 && rear.back === 0 && rear.close <= 12 && rear.held > 2000 && rear.inView >= rear.held * 0.98, JSON.stringify({ minAhead: rear.minAhead, back: rear.back, close: rear.close, held: rear.held, inView: rear.inView }));
check('on rails: waves keep the sky busy (fifty or more enemies over the canyon, six or more at once)', rear.total >= 50 && rear.most >= 6, JSON.stringify({ total: rear.total, most: rear.most }));
check('canyon enemies peel away when the arena begins', rear.left === 0, `${rear.left} left`);
check('the rails end at the boss arena and free flight begins', rear.mode === 'free' && rear.t < 150, `${rear.mode} after ${rear.t.toFixed(0)}s`);
// 8d prototype 0.13: a wider canyon, and nothing new stands in the lane
const wide = await ev(() => { const P = window.__palax, w = P.world; let minW = 1e9, sumW = 0, n = 0, lane = 1e9, blocked = 0; const g = (x, z) => w.ground(x, z);
  for (let z = 700; z <= 5700; z += 50) { const r = w.route(z), ra = w.railAt(z), fy = r.floor + 30; let l = 0, rr = 0; while (l < 600 && g(r.cx + l, z) < fy) l += 4; while (rr < 600 && g(r.cx - rr, z) < fy) rr += 4; minW = Math.min(minW, l + rr); sumW += l + rr; n++; lane = Math.min(lane, ra.hw); }
  return { minW, avgW: sumW / n, lane, cruise: P.world.flight.speed, boxes: w.level.solids.length }; });
check('0.13: the canyon floor is at least 300 units wide everywhere on the rails (over 450 on average) and the lane is 182 either side (140 before 0.26)', wide.minW >= 300 && wide.avgW >= 450 && wide.lane === 182, JSON.stringify(wide));
// 8c prototype 0.12: enemies stay until they are destroyed, their shots are slow, and every gun really fires
await fresh();
const stay = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.god = true; let t = 0, maxFly = 0, fastest = 0, slowest = 1e9, n = 0, flight = 0; const first = new Set(), born = new Map();
  while (w.rails && f.pos.z < 2150 && t < 60) { P.sim(1 / 30, {}); t += 1 / 30; if (t < 12) for (const e of w.enemies) if (e.alive && e.kind !== 'turret') first.add(e); maxFly = Math.max(maxFly, w.flying);
    for (const q of w.bolts) if (q.active && q.owner === 1) { n++; if (!born.has(q)) { const rel = Math.hypot(q.vx - f.vel.x, q.vy - f.vel.y, q.vz - f.vel.z); fastest = Math.max(fastest, rel); slowest = Math.min(slowest, rel); born.set(q, [t, q.z - f.pos.z]); } else if (q.z - f.pos.z < 6 && born.get(q)[1] > 150) { flight = Math.max(flight, t - born.get(q)[0]); born.delete(q); } } else born.delete(q); }
  const held = [...first].filter((e) => e.alive && e.settled && e.state === 'swarm' && e.pos.z > f.pos.z + 100).length;
  return { z: f.pos.z, t, first: first.size, held, maxFly, fastest, slowest, n, flight, kinds: [...new Set([...first].map((e) => e.kind))].join() }; });
check('0.12: enemies that are not shot down stay in front from one part of the canyon into the next, and the formation never grows past eight', stay.z > 2100 && stay.first >= 7 && stay.held === stay.first && stay.maxFly <= 8, JSON.stringify(stay));
check('0.12: enemy shots on the rails are slow (they close at about 90 to 120 units a second and take over a second to arrive)', stay.n > 50 && stay.fastest <= 132 && stay.slowest >= 85 && stay.flight > 1.2, JSON.stringify({ n: stay.n, fastest: stay.fastest, slowest: stay.slowest, flight: stay.flight }));
await fresh();
const guns = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.god = true; w.warp(3); w.debugWave(3); let heavy = 0, far = 0, turret = 0; const seen = new Set();
  for (let i = 0; i < 360; i++) { P.sim(1 / 30, {}); for (const q of w.bolts) if (q.active && q.owner === 1 && !seen.has(q)) { seen.add(q); if (q.wid > 3) { heavy++; far = Math.max(far, q.z - f.pos.z); } } if (i % 30 === 0) seen.clear(); }
  return { heavy, far, gunship: w.enemies.some((e) => e.alive && e.kind === 'gunship') }; });
check('0.12: the gunship\'s heavy shots leave its own barrels, well ahead of the ship', guns.gunship && guns.heavy > 3 && guns.far > 150, JSON.stringify(guns));

// 9 cannons hit
await fresh();
const gun = await ev(() => { const P = window.__palax, w = P.world; w.warp(2); P.sim(0.1, {}); const f = w.flight; const e = w.enemies.find((q) => q.kind === 'turret'); w.debugFree(e.pos.x, e.pos.y, e.pos.z - 300); w.god = true; const hp0 = e.hp; P.sim(1.2, { fire: true }); return { hp0, hp: e.hp, shots: w.stats.shots, hits: w.stats.hits }; });
check('cannon bolts hit and damage enemies', gun.hp < gun.hp0 && gun.hits > 0, JSON.stringify(gun));

// 10 lock-on and missile
await fresh();
const lock = await ev(() => { const P = window.__palax, w = P.world; w.warp(2); P.sim(0.1, {}); const f = w.flight; const e = w.enemies.find((q) => q.kind === 'turret'); w.god = true; w.debugFree(e.pos.x, e.pos.y, e.pos.z - 345); P.sim(0.4, {}); const early = w.locked; P.sim(0.7, {}); const locked = w.locked && w.lockTarget === e; const hp0 = e.hp; P.sim(1 / 60, { missile: true }); const launched = w.missiles.some((m) => m.active && m.owner === 0); P.sim(2, { throttle: -1 }); return { early, locked, launched, hp0, hp: e.hp, cd: w.missileCd }; });
check('lock-on needs time in the cone, then confirms', !lock.early && lock.locked, JSON.stringify(lock));
check('missile launches on lock, homes and does 40 damage', lock.launched && lock.hp <= lock.hp0 - 40, `hp ${lock.hp0} > ${lock.hp}`);
await fresh();
const nolock = await ev(() => { const P = window.__palax, w = P.world; P.sim(0.2, {}); P.sim(1 / 60, { missile: true }); return { fired: w.missiles.some((m) => m.active), note: w.notice }; });
check('missile refuses to fire without a lock', !nolock.fired && nolock.note === 'NO LOCK', JSON.stringify(nolock));

// 10b power-ups: homing missiles and the plasma bomb
await fresh();
const pk = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.god = true; const kinds = w.pickups.filter((q) => q.active).map((q) => q.kind);
  const m = w.pickups.find((q) => q.active && q.kind === 'missile'); const lvl0 = w.missileLevel; w.debugFree(m.pos.x, m.pos.y, m.pos.z - 60); P.sim(0.8, {}); const lvl1 = w.missileLevel, note1 = w.notice;
  const bp = w.pickups.find((q) => q.active && q.kind === 'bomb'); const b0 = w.bombs; w.debugFree(bp.pos.x, bp.pos.y, bp.pos.z - 60); P.sim(0.8, {}); const b1 = w.bombs;
  // salvo: one missile per level
  w.warp(2); P.sim(0.1, {}); const e = w.enemies.find((q) => q.kind === 'turret'); w.debugFree(e.pos.x, e.pos.y, e.pos.z - 345); w.god = true; P.sim(1.2, {}); P.sim(1 / 60, { missile: true }); const salvo = w.missiles.filter((q) => q.active && q.owner === 0).length;
  return { kinds, lvl0, lvl1, note1, b0, b1, salvo, locked: w.locked }; });
check('power-ups are on the route: missile pick-up raises the salvo, bomb pick-up adds a bomb', pk.kinds.includes('missile') && pk.kinds.includes('bomb') && pk.lvl1 === pk.lvl0 + 1 && pk.b1 === pk.b0 + 1 && pk.salvo === pk.lvl1, JSON.stringify(pk));
await fresh();
const bm = await ev(() => { const P = window.__palax, w = P.world; w.warp(4); w.god = true; P.sim(3.2, {}); const near = w.enemies.filter((e) => e.alive && e.kind === 'drone'); const hp0 = near.map((e) => e.hp); const b0 = w.bombs;
  // put the drones in front of the nose and let one go
  near.forEach((e, i) => { e.pos.set(w.flight.pos.x + (i - 0.5) * 30, w.flight.pos.y, w.flight.pos.z + 250); e.vel.set(0, 0, 0); e.update = () => {}; }); // held still for the test
  P.sim(1 / 60, { bomb: true }); const launched = w.bomb.active; let t = 0; while (w.bomb.active && t < 3) { P.sim(1 / 60, {}); t += 1 / 60; }
  const flash = w.flashT; P.sim(1 / 60, { bomb: true }); P.sim(1 / 60, { bomb: true });
  w.bombs = 0; P.sim(0.5, {}); P.sim(1 / 60, { bomb: true });
  return { n: near.length, hp0, dead: near.filter((e) => !e.alive && !e.escaped).length, b0, launched, flash, t, none: w.notice }; });
check('plasma bomb: one press launches it, the blast destroys what is near', bm.launched && bm.n >= 2 && bm.dead === bm.n && bm.flash > 0.5 && bm.none === 'NO PLASMA BOMBS', JSON.stringify(bm));

// 11 collisions: rock and structures on the rails, the canyon wall in free flight
await fresh();
const rock = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; for (const e of w.enemies) e.escape(); f.resetRail(F(2380)); f.offX = f.rail(F(2560)).x + 70; f.offY = -30; let t = 0, z = 0; while (t < 5 && w.hp === 100) { P.sim(0.05, {}); t += 0.05; } z = f.pos.z; P.sim(1.5, {}); const under = f.pos.y < w.ground(f.pos.x, f.pos.z); return { hp: w.hp, z, under, mode: f.mode, zAfter: f.pos.z }; });
check('on rails: hitting a rock pillar costs armour and the ship carries on', rock.hp < 100 && rock.hp >= 80 && !rock.under && rock.zAfter > rock.z + 60, JSON.stringify(rock));
await fresh();
const struct = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; for (const e of w.enemies) e.escape(); f.resetRail(F(2650)); const r = f.rail(F(2800)); f.offX = r.x + 62; f.offY = 116 - r.y; let t = 0; while (t < 4 && w.hp === 100) { P.sim(0.05, { }); t += 0.05; } return { hp: w.hp, z: f.pos.z }; });
check('the bridge deck is solid', struct.hp < 100, JSON.stringify(struct));
await fresh();
const hit = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.debugFree(0, 110, F(6100)); P.sim(0.2, {}); P.sim(1.1, { yaw: 1 }); let t = 0; while (t < 6 && w.hp === 100) { P.sim(0.05, {}); t += 0.05; } const under = f.pos.y < w.ground(f.pos.x, f.pos.z); return { hp: w.hp, t, under, alive: w.playerAlive, sp: f.speed }; });
check('free flight: flying into the arena wall damages and deflects the ship', hit.hp < 100 && !hit.under, JSON.stringify(hit));

// 11b arena edge: automatic barrel-roll turn back
await fresh();
const edge = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.warp(5); w.god = true; let t = 0; while (w.rails && t < 5) { P.sim(0.05, {}); t += 0.05; } const free = f.mode;
  P.sim(2.2, {}); // into the arena
  P.sim(0.75, { yaw: 1 }); let auto = false, spun = 0, t2 = 0, outX = 0; while (t2 < 12 && !auto) { P.sim(1 / 60, {}); t2 += 1 / 60; auto = f.autoT > 0; } outX = f.pos.x; const fx0 = f.fwd.x, warn = w.warn, defl = f.deflecting;
  let t3 = 0; while (f.autoT > 0 && t3 < 4) { P.sim(1 / 60, { yaw: 1 }); t3 += 1 / 60; spun = Math.max(spun, f.autoSpun); }
  const toCentre = new (f.pos.constructor)(0, f.pos.y, F(6430)).sub(f.pos).normalize().dot(f.fwd); P.sim(2.5, {});
  return { free, auto, outX, fx0, warn, defl, spun, t3, toCentre, hp: w.hp, x: f.pos.x, z: f.pos.z, inside: Math.abs(f.pos.x) < 340 }; });
check('arena: wider than before, and leaving the edge triggers an automatic barrel roll back toward the rig', edge.free === 'free' && edge.auto && edge.defl && edge.spun >= 359 && edge.toCentre > 0.95 && edge.inside && Math.abs(edge.outX) > 436, JSON.stringify(edge));

// 12 death and game over
await fresh();
await ev(() => { const P = window.__palax, w = P.world; w.damagePlayer(150); P.sim(3, {}); P.game.frozen = false; });
await frames(2);
const over = await ev(() => ({ title: window.__palax.game.menu?.title, items: window.__palax.game.menu?.items.map((i) => i.label()) }));
check('destruction leads to the MISSION FAILED screen', over.title === 'MISSION FAILED', JSON.stringify(over));
await p.keyboard.press('Enter'); await frames(3);
const re = await ev(() => { const w = window.__palax.world; return { hp: w.hp, alive: w.playerAlive, z: w.flight.pos.z, menu: !!window.__palax.game.menu }; });
check('restart gives a fresh ship at the start', re.hp === 100 && re.alive && re.z < 100 && !re.menu, JSON.stringify(re));
// 12b checkpoint retry keeps the power-ups
const cp = await ev(() => { const P = window.__palax, w = P.world; P.game.frozen = true; w.god = true; w.missileLevel = 3; w.bombs = 2; w.flight.resetRail(F(5500)); P.sim(1.5, {}); const reached = w.checkpoint; w.god = false; w.damagePlayer(500); P.sim(3, {}); P.game.startMission(true); P.game.frozen = true; const r = { reached, z: w.flight.pos.z, z0: F(5500), z1: F(5800), mode: w.flight.mode, lvl: w.missileLevel, bombs: w.bombs, hp: w.hp }; P.game.startMission(false); P.game.frozen = false; return r; });
check('retry from the checkpoint starts before the arena with the power-ups kept', cp.reached && cp.mode === 'rail' && cp.z > cp.z0 && cp.z < cp.z1 && cp.lvl === 3 && cp.bombs === 2 && cp.hp === 100, JSON.stringify(cp));

// 13 pause menu
await p.keyboard.press('Escape'); await frames(3);
const pz = await ev(() => ({ title: window.__palax.game.menu?.title, items: window.__palax.game.menu?.items.map((i) => i.label()) }));
check('Esc opens the pause menu', pz.title === 'PAUSED' && pz.items.includes('RESUME') && pz.items.includes('EXIT TO MENU'), JSON.stringify(pz));
await p.keyboard.press('Escape'); await frames(3);
check('Esc again resumes', await ev(() => window.__palax.game.running));

// 12c shield drones and sand skiffs
await fresh();
const shd = await ev(() => { const P = window.__palax, w = P.world; w.god = true; w.debugWave(2); w.debugWave(3); w.noticeT = 0; const sh = w.enemies.filter((e) => e.kind === 'shielder'); const wards = sh.map((e) => e.ward.kind); const s = sh.find((e) => e.ward.kind === 'gunship'), g = s.ward; const hp0 = g.hp; g.hit(40, g.pos); const blocked = g.hp === hp0 && g.shielded; const note = w.notice; s.hit(999, s.pos); const down = !g.shielded && g.shieldedBy === null; g.hit(40, g.pos); return { n: sh.length, wards, blocked, note, down, hurt: g.hp === hp0 - 40, kills: w.stats.kills }; });
check('shield drone: its ward takes no damage until the drone is destroyed', shd.n === 2 && shd.wards.includes('gunship') && shd.blocked && /SHIELD/.test(shd.note) && shd.down && shd.hurt && shd.kills === 1, JSON.stringify(shd));
await fresh();
const skf = await ev(() => { const P = window.__palax, w = P.world, f = w.flight, cam = P.game.cam; w.god = true; w.warp(1); w.debugWave(1); const sk = w.debugWave(1).filter((e) => e.kind === 'skiff'); let t = 0, shots = 0, off = 0, held = 0, seen = 0, minAhead = 1e9, back = 0; const last = sk.map((e) => e.pos.z); while (t < 16) { P.sim(1 / 30, {}); t += 1 / 30; P.game.chase.update(1 / 30, f, null); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); sk.forEach((e, i) => { if (!e.alive) return; if (e.pos.z < last[i] - 0.5) back++; last[i] = e.pos.z; if (e.state !== 'swarm' || !e.settled) return; held++; minAhead = Math.min(minAhead, e.pos.z - f.pos.z); off = Math.max(off, Math.abs(e.pos.y - w.ground(e.pos.x, e.pos.z) - 3.5 * e.size)); const v = e.pos.clone().project(cam); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1) seen++; }); shots = Math.max(shots, w.bolts.filter((b) => b.active && b.owner === 1 && b.vy > 20).length); } const hp0 = sk[0].hp; sk[0].hit(10, sk[0].pos); return { n: sk.length, all: w.enemies.filter((e) => e.kind === 'skiff').length, held, seen, off, minAhead, back, shots, hurt: sk[0].hp === hp0 - 10 }; });
check('sand skiffs: race along the canyon floor ahead of the player, stay in view and fire upward', skf.n === 2 && skf.all === 2 && skf.held > 200 && skf.seen >= skf.held * 0.98 && skf.off < 6 && skf.minAhead > 110 && skf.back === 0 && skf.shots > 0 && skf.hurt, JSON.stringify(skf));
// 12d charged blast, cannon upgrades and power-ups
await fresh();
const cb6 = await ev(() => { const P = window.__palax, w = P.world, pw = w.pw; w.god = true; w.warp(3); w.debugWave(3); w.debugWave(4); P.sim(0.1, {}); const g = w.enemies.find((q) => q.kind === 'gunship'), sh = g.shieldedBy; sh.hit(999, sh.pos); for (const q of w.pickups) { q.active = false; q.mesh.visible = false; } const esc = w.enemies.filter((q) => q.kind === 'drone' && q.enc === 4).slice(0, 2); for (const q of w.enemies) if (q !== g && !esc.includes(q)) q.escape(); w.debugFree(g.pos.x, g.pos.y, g.pos.z - 400); const log = new Map(); for (const q of [g, ...esc]) { q.update = () => {}; q.hp = q.maxHp = 500; const l = []; log.set(q, l); const oh = q.hit.bind(q); q.hit = (d, at) => { l.push(d); oh(d, at); }; } esc.forEach((q, i) => { q.pos.set(g.pos.x + (i ? 40 : -40), g.pos.y, g.pos.z); q.group.position.copy(q.pos); }); const shots0 = w.stats.shots; P.sim(0.5, { fire: true, throttle: -1 }); const half = pw.charge, firing = w.stats.shots - shots0; P.sim(0.6, { fire: true, throttle: -1 }); const full = pw.charge, tgt = pw.blastTarget === g; P.sim(1 / 60, { throttle: -1 }); const launched = pw.blast.active, cd = pw.chargeCd; P.sim(0.2, { fire: true, throttle: -1 }); const held = pw.charge; let t = 0; while (pw.blast.active && t < 3) { P.sim(1 / 60, { throttle: -1 }); t += 1 / 60; } return { half, firing, full, tgt, launched, cd, held, t, direct: log.get(g).filter((d) => d === 90).length, splash: esc.map((q) => log.get(q).join()), n: esc.length }; });
check('charged blast: holding fire charges it in about a second while the cannons keep firing, and letting go launches a homing shot', cb6.half > 0.4 && cb6.half < 0.6 && cb6.firing >= 3 && cb6.full === 1 && cb6.tgt && cb6.launched && cb6.cd > 0.5 && cb6.held === 0, JSON.stringify(cb6));
check('charged blast: 45 damage to what it strikes (90 to a gunship, which it is the weapon for since 0.20) and 24 splash to enemies close by', cb6.direct === 1 && cb6.n === 2 && cb6.splash.every((d) => d === '24') && cb6.t < 2.5, JSON.stringify(cb6));
await fresh();
const cn6 = await ev(() => { const P = window.__palax, w = P.world, pw = w.pw, f = w.flight; const volley = (lvl) => { w.reset(false); w.god = true; pw.cannon = lvl; w.debugFree(0, 300, 200); for (const q of w.enemies) q.escape(); P.sim(1, { fire: true }); const b = w.bolts.filter((q) => q.active && q.owner === 0); const ang = b.map((q) => Math.round(Math.atan2(q.vx, q.vz) * 1800 / Math.PI) / 10); return { shots: w.stats.shots, dmg: [...new Set(b.map((q) => q.dmg))].sort((x, y) => x - y), spread: Math.max(...ang) - Math.min(...ang) }; }; const lv = [volley(1), volley(2), volley(3)]; w.reset(false); w.god = false; const up = []; for (let i = 0; i < 4; i++) { w.collect({ kind: 'cannon', pos: f.pos.clone(), mesh: { visible: true }, active: true }); up.push(pw.cannon); } const score = w.stats.score; w.damagePlayer(6); const small = pw.cannon; w.damagePlayer(12); const big = pw.cannon; w.damagePlayer(12); const big2 = pw.cannon; w.damagePlayer(12); return { lv, up, score, small, big, big2, floor: pw.cannon, note: w.notice }; });
check('cannon upgrades: twin, then a wide spread of three bolts, then heavy bolts from both guns', cn6.lv[0].shots === 8 && cn6.lv[0].dmg.join() === '8' && cn6.lv[0].spread < 3 && cn6.lv[1].shots === 24 && cn6.lv[1].dmg.join() === '4,8' && cn6.lv[1].spread > 7 && cn6.lv[2].shots === 12 && cn6.lv[2].dmg.join() === '12', JSON.stringify(cn6.lv));
check('cannon upgrades: each pick-up steps the guns up, a spare one scores, and a big hit steps them down', cn6.up.join() === '2,3,3,3' && cn6.score === 400 && cn6.small === 3 && cn6.big === 2 && cn6.big2 === 1 && cn6.floor === 1, JSON.stringify(cn6));
await fresh();
const pu6 = await ev(() => { const P = window.__palax, w = P.world, pw = w.pw, f = w.flight; const take = (kind) => w.collect({ kind, pos: f.pos.clone(), mesh: { visible: true }, active: true }); const o = {}; w.hp = 20; take('repair'); o.small = w.hp; take('repairL'); o.large = w.hp; take('repairL'); o.cap = w.hp;
  take('shield'); pw.cannon = 3; const h = w.hp; w.damagePlayer(12); w.damagePlayer(12); o.mid = { n: pw.shield, hp: w.hp === h, cannon: pw.cannon }; w.damagePlayer(12); o.popped = { n: pw.shield, hp: w.hp === h }; w.damagePlayer(5); o.after = h - w.hp;
  take('life'); o.lives = pw.lives; w.damagePlayer(999); o.revived = { alive: w.playerAlive, hp: w.hp, lives: pw.lives, safe: pw.invuln > 2 }; w.damagePlayer(999); o.safe = w.playerAlive; pw.invuln = 0; w.damagePlayer(999); o.dead = !w.playerAlive;
  w.reset(false); w.god = true; take('overdrive'); f.boost = 30; P.sim(5, { boost: true }); o.over = { tank: Math.round(f.boost), boosting: f.boosting, speed: Math.round(f.speed) }; P.sim(2.5, { boost: true }); o.overEnd = { tank: Math.round(f.boost), on: pw.overT > 0 };
  w.reset(false); w.god = true; w.debugFree(0, 300, 200); for (const q of w.enemies) q.escape(); take('rapid'); P.sim(1, { fire: true }); o.rapid = w.stats.shots; P.sim(8, {}); const s0 = w.stats.shots; P.sim(1, { fire: true }); o.rapidEnd = w.stats.shots - s0;
  take('wing'); P.sim(0.5, {}); const s1 = w.stats.shots; P.sim(1, { fire: true }); o.wing = { shots: w.stats.shots - s1, seen: pw.wings.every((m) => m.visible), near: pw.wingPos.every((q) => q.distanceTo(f.pos) < 22 && q.distanceTo(f.pos) > 8), dmg: [...new Set(w.bolts.filter((q) => q.active && q.owner === 0).map((q) => q.dmg))].sort((x, y) => x - y) }; P.sim(30, {}); o.wingEnd = pw.wings.some((m) => m.visible);
  return o; });
check('armour repair: the small one gives 25 and the large one 60, up to full armour', pu6.small === 45 && pu6.large === 100 && pu6.cap === 100, JSON.stringify([pu6.small, pu6.large, pu6.cap]));
check('shield bubble: absorbs three hits, then pops; armour and cannons are untouched until then', pu6.mid.n === 1 && pu6.mid.hp && pu6.mid.cannon === 3 && pu6.popped.n === 0 && pu6.popped.hp && pu6.after === 5, JSON.stringify([pu6.mid, pu6.popped, pu6.after]));
check('extra life: at zero armour the ship carries on with full armour and a moment of safety, once', pu6.lives === 1 && pu6.revived.alive && pu6.revived.hp === 100 && pu6.revived.lives === 0 && pu6.revived.safe && pu6.safe && pu6.dead, JSON.stringify([pu6.revived, pu6.safe, pu6.dead]));
check('boost overdrive: boost costs nothing for six seconds, then drains again', pu6.over.tank === 100 && pu6.over.boosting && pu6.over.speed > 110 && pu6.overEnd.tank < 80 && !pu6.overEnd.on, JSON.stringify([pu6.over, pu6.overEnd]));
check('rapid fire: double fire rate for eight seconds', pu6.rapid === 16 && pu6.rapidEnd === 8, `${pu6.rapid} then ${pu6.rapidEnd}`);
check('wing drones: two helpers beside the ship copy every shot for thirty seconds', pu6.wing.shots === 24 && pu6.wing.seen && pu6.wing.near && pu6.wing.dmg.join() === '5,8' && !pu6.wingEnd, JSON.stringify([pu6.wing, pu6.wingEnd]));
await fresh();
const rg6 = await ev(() => { const P = window.__palax, w = P.world, pw = w.pw, f = w.flight; w.god = true; for (const q of w.enemies) q.escape(); const clear = pw.rings.every((r) => { const rp = w.railAt(r.pos.z); if (Math.abs(r.pos.x - rp.x) > rp.hw - 8 || Math.abs(r.pos.y - rp.y) > rp.hh - 8) return false; for (let a = 0; a < 16; a++) { const x = r.pos.x + Math.cos(a * 0.3927) * 15, y = r.pos.y + Math.sin(a * 0.3927) * 15; if (w.solidHit(x, y, r.pos.z, 2) || y < w.ground(x, r.pos.z) + 1) return false; } return true; });
  const run = (z0, z1, skip) => { f.resetRail(z0); P.sim(0.05, {}); let t = 0; while (f.pos.z < z1 && t < 30) { const r = pw.rings.filter((q) => q.state === 0 && q.pos.z > f.pos.z && q.idx !== skip).sort((a, c) => a.pos.z - c.pos.z)[0]; const c = {}; if (r && r.pos.z - f.pos.z < 260) { c.yaw = Math.max(-1, Math.min(1, -(r.pos.x - f.pos.x) / 12)); c.pitch = Math.max(-1, Math.min(1, (r.pos.y - f.pos.y) / 10)); } else if (skip >= 0) { c.yaw = 1; c.pitch = 1; } P.sim(1 / 30, c); t += 1 / 30; } };
  w.hp = 70; run(1600, 2120, -1); const a = { hits: pw.chainHits[0], maxHp: pw.maxHp, hp: w.hp, score: w.stats.score, seen: pw.rings.filter((r) => r.chain === 0 && r.mesh.visible).length }; run(F(2900), F(2900) + 480, 2); const b = { hits: pw.chainHits[1], broken: pw.chainBroken[1], maxHp: pw.maxHp, score: w.stats.score }; return { n: pw.rings.length, clear, a, b }; });
check('score rings: ten gold rings in two chains, all in clear air inside the flight window', rg6.n === 10 && rg6.clear, JSON.stringify({ n: rg6.n, clear: rg6.clear }));
check('score rings: every ring of a chain in a row gives a bonus and extends the armour bar; a missed ring breaks the chain', rg6.a.hits === 5 && rg6.a.maxHp === 120 && rg6.a.hp === 90 && rg6.a.score === 750 && rg6.a.seen === 0 && rg6.b.hits === 4 && rg6.b.broken && rg6.b.maxHp === 120 && rg6.b.score === 950, JSON.stringify(rg6));
await fresh();
const pkp = await ev(() => { const P = window.__palax, w = P.world, pw = w.pw, f = w.flight, cam = P.game.cam; const act = w.pickups.filter((q) => q.active); const kinds = [...new Set(act.map((q) => q.kind))].sort(); const bad = act.filter((q) => { if (w.solidHit(q.pos.x, q.pos.y, q.pos.z, 7) || q.pos.y < w.ground(q.pos.x, q.pos.z) + 8) return true; if (q.pos.z < F(5800)) { const rp = w.railAt(q.pos.z); return Math.abs(q.pos.x - rp.x) > rp.hw - 4 || Math.abs(q.pos.y - rp.y) > rp.hh - 4; } return Math.abs(q.pos.x) > 290 || q.pos.z < F(5850) || q.pos.z > F(6890); }).map((q) => q.kind + '@' + Math.round(q.pos.z));
  const L = act.find((q) => q.kind === 'life'); let blocked = 0; for (const back of [320, 260, 200, 160]) { const z0 = L.pos.z - back, r = w.railAt(z0); for (let k = 0; k < 0.97; k += 0.01) { const x = r.x + (L.pos.x - r.x) * k, y = r.y + (L.pos.y - r.y) * k, z = z0 + back * k; if (w.solidHit(x, y, z, 0.2) || y < w.ground(x, z)) { blocked++; break; } } }
  for (const q of w.enemies) q.escape(); f.resetRail(F(2600)); let t = 0, pulled = false; const p0 = L.pos.clone(); while (f.pos.z < F(2890) && t < 20) { const c = {}; if (L.active) { c.yaw = Math.max(-1, Math.min(1, -(L.pos.x + 13 - f.pos.x) / 12)); c.pitch = Math.max(-1, Math.min(1, (L.pos.y - f.pos.y) / 10)); if (L.pos.distanceTo(p0) > 0.5) pulled = true; } P.sim(1 / 30, c); t += 1 / 30; }
  const zs = act.filter((q) => q.pos.z < F(5800) && q.kind !== 'life').map((q) => q.pos.z).sort((a, c) => a - c); let gap = 1e9; for (let i = 1; i < zs.length; i++) gap = Math.min(gap, zs[i] - zs[i - 1]);
  return { kinds, bad, hidden: L.hidden, blocked, pulled, lives: pw.lives, hp: w.hp, n: act.length, gap: Math.round(gap) }; });
check('power-ups: the first level carries only the plain ones (cannon, missile, bomb, repairs, the hidden life and, since 0.30, the charge shot), each in clear air, and those on the rails are well apart (since 0.20 the arena\'s three are dropped during the fight)', pkp.kinds.join() === 'bomb,cannon,charge,life,missile,repair,repairL' && pkp.bad.length === 0 && pkp.n === 12 && pkp.gap >= 500, JSON.stringify(pkp));
check('extra life: hidden behind the bridge pylon off the main line, with no pull toward the ship, and a careful pilot can reach it', pkp.hidden && pkp.blocked === 4 && !pkp.pulled && pkp.lives === 1 && pkp.hp === 100, JSON.stringify(pkp));
await fresh();
const dr6 = await ev(() => { const P = window.__palax, w = P.world, pw = w.pw; w.god = true; w.warp(2); w.debugWave(2); P.sim(0.2, {}); const before = new Set(w.pickups.filter((q) => q.active)), n0 = 0; const s = w.enemies.find((q) => q.kind === 'shielder' && q.enc === 2); s.hit(999, s.pos); const d = w.pickups.filter((q) => q.active && q.kind === 'repair' && !before.has(q)); const rp = w.railAt(d[0].pos.z); const ok = Math.abs(d[0].pos.x - rp.x) < rp.hw && d[0].pos.z > w.flight.pos.z + 100;
  pw.cannon = 3; pw.maxHp = 120; pw.lives = 1; w.flight.resetRail(F(5500)); P.sim(1.5, {}); const reached = w.checkpoint; pw.cannon = 1; pw.lives = 0; w.god = false; pw.invuln = 0; w.damagePlayer(999); P.sim(3, {}); P.game.startMission(true); P.game.frozen = true; const r = { n0, drops: d.length - n0, ok, reached, cannon: pw.cannon, maxHp: pw.maxHp, hp: w.hp, lives: pw.lives, score: w.stats.score }; P.game.startMission(false); P.game.frozen = true; r.fresh = [pw.cannon, pw.maxHp, pw.lives, w.stats.score].join(); return r; });
check('a destroyed shield drone drops a repair ahead of the ship', dr6.drops === 1 && dr6.ok, JSON.stringify(dr6));
check('retry from the checkpoint keeps the cannon level, the extended armour and the extra life; a new mission starts plain', dr6.reached && dr6.cannon === 3 && dr6.maxHp === 120 && dr6.hp === 120 && dr6.lives === 1 && dr6.fresh === '1,100,0,0', JSON.stringify(dr6));
// 13b boss intro: plays once before the fight, can be skipped, is not repeated after a checkpoint retry
await fresh();
const intro = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.skipIntro = false; w.warp(5); let t = 0; while (!w.cine && t < 8) { P.sim(1 / 60, {}); t += 1 / 60; } const started = !!w.cine, z0 = f.pos.z; P.sim(0.5, {}); const early = { lights: w.boss.lights.visible, rise: w.boss.rise, state: w.boss.state, targets: w.targets.length, bolts: w.bolts.filter((b) => b.active && b.owner === 1).length }; P.sim(4, {}); const mid = { lights: w.boss.lights.visible, rise: w.boss.rise, jaw: w.boss.jawOpen, held: Math.abs(f.pos.z - z0) < 1, hp: w.hp }; P.sim(3.2, {}); return { started, early, mid, after: { cine: !!w.cine, mode: f.mode, state: w.boss.state, lights: w.boss.lights.visible, rise: w.boss.rise, seen: w.introSeen, drones: w.enemies.filter((e) => e.alive && e.kind === 'drone' && e.enc === 5).length } }; });
check('boss intro: the run stops at the arena, the rig wakes up (eyes, jaw, turrets), then the fight begins in free flight', intro.started && !intro.early.lights && intro.early.rise === 0 && intro.early.state === 'dormant' && intro.early.targets === 0 && intro.mid.lights && intro.mid.rise > 0.2 && intro.mid.held && intro.mid.hp === 100 && !intro.after.cine && intro.after.mode === 'free' && intro.after.state === 'turrets' && intro.after.rise === 1 && intro.after.seen && intro.after.drones === 3, JSON.stringify(intro));
const introRetry = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; const cp = w.checkpoint; w.reset(true); let t = 0, cine = false; while (w.rails && t < 8) { P.sim(1 / 60, {}); t += 1 / 60; if (w.cine) cine = true; } P.sim(0.2, {}); return { cp, cine, mode: f.mode, state: w.boss.state, lights: w.boss.lights.visible }; });
check('boss intro: not repeated after a checkpoint retry', introRetry.cp && !introRetry.cine && introRetry.mode === 'free' && introRetry.state === 'turrets' && introRetry.lights, JSON.stringify(introRetry));
await fresh();
const introSkip = await ev(() => { const P = window.__palax, w = P.world; w.skipIntro = false; w.warp(5); let t = 0; while (!w.cine && t < 8) { P.sim(1 / 60, {}); t += 1 / 60; } P.sim(1, {}); const before = !!w.cine; P.sim(0.1, { fire: true }); const r = { before, after: !!w.cine, state: w.boss.state, mode: w.flight.mode, rise: w.boss.rise, lights: w.boss.lights.visible }; w.skipIntro = true; return r; });
check('boss intro: fire skips it', introSkip.before && !introSkip.after && introSkip.state === 'turrets' && introSkip.mode === 'free' && introSkip.rise === 1 && introSkip.lights, JSON.stringify(introSkip));
// 14b the rig in 0.8: bigger, alive and falling apart
await fresh();
const rig = await ev(() => { const P = window.__palax, w = P.world, f = w.flight, B = w.boss, pw = w.pw; w.warp(5); w.god = true; P.sim(2.5, {});
  const hold = (x, y, z, t, fn) => { for (let i = 0; i < t * 30; i++) { f.pos.set(x, y, z); f.q.set(0, 0, 0, 1); f.vel.set(0, 0, 0); P.sim(1 / 30, {}); if (fn) fn(); } };
  const o = B.origin, r = {}; r.scale = B.group.scale.x; r.coreY = Math.round(B.core.pos.y - o.y);
  // the core can be hit from straight ahead, over the skull
  r.clear = true; for (let d = 500; d > 34; d -= 2) if (B.solidAt(B.core.pos.x, B.core.pos.y + 4, B.core.pos.z - d, 0.3)) r.clear = false;
  // eyes follow the ship
  hold(o.x + 170, o.y + 90, o.z - 360, 1.5); const eL = B.eyes[0].position.x; hold(o.x - 170, o.y + 90, o.z - 360, 1.5); r.eyes = [eL, B.eyes[0].position.x].map((v) => +v.toFixed(1));
  // legs (0.34; treads until then): the rig walks, its solids travel with it and boulders are crushed under its feet
  // while it walks: how many feet are off the ground at once, how far a foot on the ground slides, and how long each part of a leg is
  const G = { up: 0, slide: 0, bone: 0, at: B.legs.map(() => null) }, RS = 1.35, gait = () => { let up = 0; B.legs.forEach((l, i) => { if (l.stepping) { up++; G.at[i] = null; } else { const z = (l.zc + l.local) * RS + B.drive; if (G.at[i] !== null) G.slide = Math.max(G.slide, Math.abs(z - G.at[i])); G.at[i] = z; }
    G.bone = Math.max(G.bone, Math.abs(l.shin.position.distanceTo(l.thigh.position) - 26), Math.abs(l.foot.position.distanceTo(l.shin.position) - 32)); }); G.up = Math.max(G.up, up); };
  const d0 = B.drive, skull = (dz) => !!w.solidHit(o.x, o.y + 92, o.z - 82 + dz, 0.5); r.solid0 = skull(0);
  let toward = 0, vmax = 0; const leg = (sgn) => { const z0 = o.z; let lo = B.drive, hi = B.drive, n = 0; hold(o.x, o.y + 200, z0 + sgn * 420, 7, () => { lo = Math.min(lo, B.drive); hi = Math.max(hi, B.drive); vmax = Math.max(vmax, Math.abs(B.driveV)); if (++n > 45 && B.driveV * sgn > 0.5) toward++; gait(); }); return hi - lo; };
  r.settle = (hold(o.x, o.y + 200, o.z + 420, 12), +B.drive.toFixed(0)); r.moved = +leg(-1).toFixed(1); r.solid1 = skull(0); r.moved2 = +leg(1).toFixed(1); r.toward = toward; r.crushed = B.crushed; r.speed = +vmax.toFixed(1); r.steps = B.steps; r.up = G.up; r.slide = +G.slide.toFixed(2); r.bone = +G.bone.toFixed(2); r.legs = B.legs.length;
  r.legSolid = B.legs.every((l) => B.solidAt(o.x + l.sx * 102 * RS, o.y + 20, o.z + (l.zc + l.local) * RS, 0.5)); r.treads = !!B.cleats; hold(o.x, o.y + 200, o.z - 420, 3);
  // grinder arm: reaches for a ship on its side, smashes the ground and hurts whatever is under it
  const a = B.arms[0]; let tip = null, phases = new Set(); const side = a.sx; const idle = () => { let n = 0; while (a.phase !== 0 && n++ < 200) hold(o.x, o.y + 220, o.z - 420, 0.1); a.cd = 0; }; idle();
  hold(a.shoulder.x + side * 85, o.y + 40, a.shoulder.z - 45, 3.2, () => { phases.add(a.phase); if (a.phase === 3 && !tip) tip = a.tip.clone(); });
  r.phases = [...phases].sort().join(''); r.tipDown = tip ? +(tip.y - w.ground(tip.x, tip.z)).toFixed(1) : null; r.reach = tip ? Math.round(Math.hypot(tip.x - a.shoulder.x, tip.z - a.shoulder.z)) : 0;
  hold(o.x, o.y + 220, o.z - 420, 1.2); idle(); w.god = false; pw.invuln = 0; w.hp = 100; pw.shield = 0; let seen = false;
  if (tip) hold(tip.x, w.ground(tip.x, tip.z) + 7, tip.z - (B.drive - 0) * 0, 3.2, () => { if (a.phase === 2) seen = true; });
  r.slamHurt = 100 - w.hp; r.slamSeen = seen; w.god = true; w.hp = 100; return r; });
check('rig: 35 percent bigger, with the command core raised clear above the skull', rig.scale === 1.35 && rig.coreY > 120 && rig.clear, JSON.stringify({ scale: rig.scale, coreY: rig.coreY, clear: rig.clear }));
check('rig: its eyes follow the ship from side to side', rig.eyes[0] - rig.eyes[1] > 6, JSON.stringify(rig.eyes));
check('rig: it walks, never toward the ship, its hull stays solid where it now stands and it crushes boulders under its feet', rig.moved > 25 && rig.moved2 > 25 && rig.toward === 0 && rig.solid0 && rig.solid1 && rig.crushed >= 1 && rig.speed > 4, JSON.stringify({ settle: rig.settle, moved: rig.moved, moved2: rig.moved2, toward: rig.toward, solid0: rig.solid0, solid1: rig.solid1, crushed: rig.crushed, speed: rig.speed }));
check('0.34: the rig walks on four legs: it takes steps, two feet at a time and never more, a foot on the ground stays on its spot, each leg keeps its length and is solid', rig.legs === 4 && !rig.treads && rig.steps >= 12 && rig.up === 2 && rig.slide < 0.05 && rig.bone < 0.6 && rig.legSolid, JSON.stringify({ legs: rig.legs, steps: rig.steps, up: rig.up, slide: rig.slide, bone: rig.bone, solid: rig.legSolid }));
check('rig: a grinder arm rears up, smashes the ground and hurts a ship caught under it', rig.phases.includes('1') && rig.phases.includes('2') && rig.phases.includes('3') && rig.tipDown < 14 && rig.reach > 60 && rig.slamSeen && rig.slamHurt >= 10, JSON.stringify({ phases: rig.phases, tipDown: rig.tipDown, reach: rig.reach, hurt: rig.slamHurt }));
const rig2 = await ev(() => { const P = window.__palax, w = P.world, f = w.flight, B = w.boss, pw = w.pw, o = B.origin, r = {};
  B.stag.cd = 1e9; // 0.19: no stagger here, these are checks on what the rig does when it is not reeling (stagger has its own in e2e-arena.mjs)
  const hold = (x, y, z, t, fn) => { for (let i = 0; i < t * 30; i++) { f.pos.set(x, y, z); f.q.set(0, 0, 0, 1); f.vel.set(0, 0, 0); P.sim(1 / 30, {}); if (fn) fn(); } };
  const front = (t, fn) => hold(o.x, o.y + 150, o.z - 400, t, fn);
  r.plates0 = B.plateOn.join(); for (const t of B.turrets) t.hit(999, t.pos); front(2.6); r.state = B.state; r.plates1 = B.plateOn.join(); r.fires1 = B.fireOn.filter(Boolean).length;
  // 0.16: the systems stage: the radar mast and all four lift fans have to go before the shutters fail
  { const S = B.systems, fires = () => B.fireOn.filter(Boolean).length, sm = w.spawnEnemyMissile.bind(w); let shots = 0; w.spawnEnemyMissile = (at, d) => { if (d.y > 0.99) shots++; return sm(at, d); }; // (the rack fires straight up; drones fire forward)
    const y = { names: S.map((q) => q.name).join(), open: S.every((q) => q.targetable), obj: B.objective, coreShut: !B.core.targetable, pips: B.nodes.length, score0: w.stats.score, grazes: w.combat.grazes };
    const c0 = B.core.hp; B.core.hit(50, B.core.pos); y.coreHurt = c0 - B.core.hp;
    y.airborne = B.altitude > 75 && B.crane.visible && S.slice(1).every(q => q.mesh.getWorldPosition(q.pos.clone()).distanceTo(q.pos) < .01);
    S[1].hit(40, S[1].pos); P.sim(1 / 60, {}); y.flash = S[1].mat.uniforms.uFlash.value === 1 && S[2].mat.uniforms.uFlash.value === 0;
    shots = 0; front(5.2); y.guided = shots;
    S[0].hit(999, S[0].pos); front(0.2); y.radar = { gone: !S[0].mesh.visible, fires: fires(), state: B.state }; shots = 0; front(5.2); y.unguided = shots;
    S[1].hit(999, S[1].pos); front(0.2); y.stack = { gone: !S[1].mesh.visible, stub: S[1].stub.visible, fires: fires(), state: B.state };
    front(.8); y.list = B.group.rotation.z;
    for (const q of S.slice(2)) q.hit(999, q.pos);
    front(.2); y.all = { fires: fires(), state: B.state, obj: B.objective, score: w.stats.score - y.score0 - (w.combat.grazes - y.grazes) * 50 }; front(2.4); y.landed=B.altitude===0 && !B.crane.visible; y.end = B.state; y.coreOpen = B.core.targetable;
    w.spawnEnemyMissile = sm; r.sys = y; }
  // fire breath: jaw gapes and roars first, then a stream of fire
  const made = []; const sb = w.spawnBolt.bind(w); w.spawnBolt = (x, y, z, d, sp, dmg, ...rest) => { made.push({ dmg, t: w.time, vz: d.z, jaw: B.jawOpen }); return sb(x, y, z, d, sp, dmg, ...rest); };
  B.breathT = 0.05; B.shellT = 99; B.volleyT = 99; B.missileT = 99; let t0 = -1, roared = false, miss = 1e9; w.god = false; pw.invuln = 0; pw.shield = 0; w.hp = 100;
  const rnd = Math.random; Math.random = () => 0.5; f.pos.set(o.x, o.y + 120, o.z - 600); f.q.set(0, 0, 0, 1); for (let i = 0; i < 3.4 * 30; i++) { P.sim(1 / 30, {}); if ((B.breathing > 0 || B.gape?.on) && t0 < 0) { t0 = w.time; roared = B.roarT > 0; } pw.invuln = 0; for (const q of w.bolts) if (q.active && q.owner === 1 && q.dmg === 7) miss = Math.min(miss, Math.hypot(q.x - f.pos.x, q.y - f.pos.y, q.z - f.pos.z)); } Math.random = rnd;
  const fire = made.filter((m) => m.dmg === 7); r.breath = { n: fire.length, warn: fire.length ? +(fire[0].t - t0).toFixed(2) : 0, jaw: fire.length ? +fire[0].jaw.toFixed(2) : 0, fwd: fire.every((m) => m.vz < 0), roared, miss: +miss.toFixed(1), hurt: 100 - w.hp };
  w.god = true; w.hp = 100;
  // normal pace against rage pace
  // (the set piece is held off: a BARRAGE WALL is 35 shots in whichever of the two counts it happens to fall in, and this is a check of the everyday fire)
  const pace = () => { B.pat.clear(); /* a set piece announced before this count began would land in it */ made.length = 0; B.drive = -40; B.shellT = 1; B.volleyT = 1; B.missileT = 99; B.breathT = 99; B.tSig = 99; let v = 0; front(8, () => { v = Math.max(v, Math.abs(B.driveV)); B.breathT = 99; B.missileT = 99; B.tSig = 99; }); return { bolts: made.length, v: +v.toFixed(1) }; };
  r.calm = pace();
  const C0 = B.core, to = (k) => { C0.hit(C0.hp - C0.maxHp * k, C0.pos); front(0.2); };
  to(0.8); r.s1 = { plates: B.plateOn.join(), fires: B.fireOn.filter(Boolean).length };
  to(0.6); r.s2 = { plates: B.plateOn.join(), eyeDead: B.eyeDead.join(), eye0: B.eyes[0].visible, eye1: B.eyes[1].visible };
  to(0.46); r.s3 = { fires: B.fireOn.filter(Boolean).length, rage: B.rage };
  to(0.33); front(0.4); r.s4 = { rage: B.rage, fires: B.fireOn.filter(Boolean).length, glow: +B.hullMat.uniforms.uFlash.value.toFixed(2), col: B.hullMat.uniforms.uFlashCol.value.getHex(), rageEye: B.eyesRage[1].visible, calmEye: B.eyes[1].visible, deadEye: B.eyesRage[0].visible };
  r.rage = pace(); w.spawnBolt = sb;
  // death sequence
  C0.hit(99999, C0.pos); front(0.1); r.d0 = B.state; front(3.6); r.d1 = { state: B.state, plates: B.plateOn.join(), jawY: +B.jaw.position.y.toFixed(1), complete: w.complete, ct: w.completeT }; front(2.8);
  r.d2 = { state: B.state, drones: w.enemies.filter((e) => e.alive && e.enc === 5).length, eyes: B.eyes.some((m) => m.visible) || B.eyesRage.some((m) => m.visible), furnace: B.furnace.visible, obj: w.stats.objectives }; front(4); r.d3 = w.complete; return r; });
check('rig: losing a turret blows the flank plate off and starts a fire there', rig2.plates0 === 'true,true,true,true' && rig2.plates1 === 'false,false,true,true' && rig2.fires1 === 2 && rig2.state === 'systems', JSON.stringify({ plates: rig2.plates1, fires: rig2.fires1, state: rig2.state }));
check('0.16 rig: with the turrets gone the radar mast and all four lift fans are the targets, and the core stays shut', rig2.sys.names === 'RADAR MAST,LEFT FORE FAN,RIGHT FORE FAN,LEFT AFT FAN,RIGHT AFT FAN' && rig2.sys.open && rig2.sys.coreShut && rig2.sys.coreHurt === 0 && rig2.sys.pips === 7 && /RADAR/.test(rig2.sys.obj) && rig2.sys.flash, JSON.stringify(rig2.sys));
check('0.16 rig: the radar guides the missile rack (none once it is down), fan damage tilts the rig and it lands when all four fail', rig2.sys.guided >= 1 && rig2.sys.unguided === 0 && rig2.sys.radar.gone && rig2.sys.radar.fires === 3 && rig2.sys.radar.state === 'systems' && rig2.sys.stack.gone && rig2.sys.stack.stub && rig2.sys.airborne && rig2.sys.list < -.03 && rig2.sys.landed && rig2.sys.all.state === 'opening' && rig2.sys.all.score === 750 && rig2.sys.end === 'core' && rig2.sys.coreOpen, JSON.stringify(rig2.sys));
check('rig: fire breath is announced by a roar and a gaping jaw, then a stream of fire leaves the mouth toward the ship', rig2.breath.roared && rig2.breath.warn >= 0.8 && rig2.breath.jaw > 0.8 && rig2.breath.n >= 8 && rig2.breath.fwd && rig2.breath.miss < 14, JSON.stringify(rig2.breath));
check('rig: it comes apart as the core is shot down (stern plate, then the forehead plate and one eye, then more fires)', rig2.s1.plates === 'false,false,false,true' && rig2.s1.fires === 4 && rig2.s2.plates === 'false,false,false,false' && rig2.s2.eyeDead === 'true,false' && !rig2.s2.eye0 && rig2.s2.eye1 && rig2.s3.fires === 6 && !rig2.s3.rage, JSON.stringify({ s1: rig2.s1, s2: rig2.s2, s3: rig2.s3 }));
check('rig: rage below 35 percent: red-hot hull, red eye, faster treads and more fire', rig2.s4.rage && rig2.s4.fires === 8 && rig2.s4.glow > 0.15 && rig2.s4.rageEye && !rig2.s4.calmEye && !rig2.s4.deadEye && rig2.rage.v > rig2.calm.v + 4 && rig2.rage.bolts > rig2.calm.bolts * 1.3, JSON.stringify({ s4: rig2.s4, calm: rig2.calm, rage: rig2.rage }));
check('rig: a death sequence: it burns for six seconds, the jaw drops off, then the final blast takes the drones with it', rig2.d0 === 'dying' && rig2.d1.state === 'dying' && rig2.d1.plates === 'false,false,false,false' && rig2.d1.jawY < 10 && !rig2.d1.complete && rig2.d2.state === 'dead' && rig2.d2.drones === 0 && !rig2.d2.eyes && !rig2.d2.furnace && rig2.d2.obj >= 1 && rig2.d3, JSON.stringify({ d0: rig2.d0, d1: rig2.d1, d2: rig2.d2, d3: rig2.d3 }));
// 14 boss: turrets, core, completion
await fresh();
const boss = await ev(() => { const P = window.__palax, w = P.world; const flash = {}; w.warp(5); w.god = true; w.boss.stag.cd = 1e9; w.boss.mk.off = true; /* 0.20: the open weak point glows, which this check of the hit flash would read as a flash */ P.sim(2.5, {}); const active = w.boss.state; const dr = () => w.enemies.filter((e) => e.alive && e.kind === 'drone' && e.enc === 5); const drones = dr().length; P.sim(2, {}); const f = w.flight, ahead = dr().filter((e) => e.pos.clone().sub(f.pos).normalize().dot(f.fwd) > 0).length; dr()[0].hit(999, dr()[0].pos); const coreBefore = w.boss.core.targetable; w.boss.core.hit(50, w.boss.core.pos); const shielded = w.boss.core.hp; const U = (m) => m.uniforms.uFlash.value; const tu = w.boss.turrets[0]; tu.hit(5, tu.pos); P.sim(1 / 60, {}); flash.turret = U(tu.mat) === 1 && U(w.boss.sponsonMats[0]) === 1 && U(w.boss.sponsonMats[1]) === 0 && U(w.boss.hullMat) === 0 && tu.mat.uniforms.uFlashCol.value.getHex() === 0xffffff; P.sim(0.4, {}); flash.turretOff = U(tu.mat) === 0 && U(w.boss.sponsonMats[0]) === 0; for (const t of w.boss.turrets) t.hit(999, t.pos); P.sim(1.2, { throttle: -1 }); const mid = w.boss.state, midCore = w.boss.core.targetable, rose = () => w.enemies.filter((e) => e.alive && e.rose).length, midGuards = dr().length, midTur = rose(), midPart = w.arenaPart; for (const q of w.boss.systems) q.hit(999, q.pos); P.sim(2.4, { throttle: -1 }); const exposed = w.boss.state; return { flash, active, coreBefore, shielded, mid, midCore, exposed, max: w.boss.core.maxHp, drones, ahead, after: dr().length, midGuards, midTur, midPart, heavy: dr().filter((e) => e.heavy).length, tur: rose(), part: w.arenaPart, wide: w.ground(650, w.boss.origin.z) < 60 && w.ground(858, w.boss.origin.z) > 150, long: Math.round(P.far.far(6990) - P.far.far(5835)), k: P.far.ARENA_K }; });
check('0.18 arena: a quarter larger both ways, and 0.26: 30% larger again (floor out to 650 either side of the rig, 1,877 long)', Math.abs(boss.k - 1.625) < 1e-9 && boss.wide && boss.long === 1877, JSON.stringify({ k: boss.k, wide: boss.wide, long: boss.long }));
check('0.18 arena: three Hunter Drones launch as the fight begins; two more and two ground turrets when the rig turrets are gone', boss.drones === 3 && boss.ahead >= 2 && boss.midGuards === 4 && boss.midTur === 2 && boss.midPart === 1, JSON.stringify({ drones: boss.drones, ahead: boss.ahead, midGuards: boss.midGuards, midTur: boss.midTur, midPart: boss.midPart }));
check('0.18 arena: when the core opens the guard ring is topped up to five with one heavy guard among six', boss.after === 6 && boss.heavy === 1 && boss.tur === 2 && boss.part === 2, JSON.stringify({ after: boss.after, heavy: boss.heavy, tur: boss.tur, part: boss.part }));
check('the core is armoured until both turrets and then the exposed systems are destroyed', boss.active === 'turrets' && !boss.coreBefore && boss.shielded === boss.max && boss.mid === 'systems' && !boss.midCore && boss.exposed === 'core', JSON.stringify(boss));
const coreFlash = await ev(() => { const P = window.__palax, w = P.world, U = (m) => m.uniforms.uFlash.value; w.boss.core.hit(5, w.boss.core.pos); P.sim(1 / 60, {}); const on = U(w.boss.coreMat) === 1 && U(w.boss.plinthMat) === 1 && U(w.boss.hullMat) === 0; P.sim(0.4, {}); return { on, off: U(w.boss.coreMat) === 0 && U(w.boss.plinthMat) === 0 }; });
check('boss parts flash white while they take damage: a turret with its sponson, the core with its cage', boss.flash.turret && boss.flash.turretOff && coreFlash.on && coreFlash.off, JSON.stringify({ ...boss.flash, ...coreFlash }));
const win = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; const c = w.boss.core.pos; f.pos.set(c.x, c.y + 6, c.z - 420); f.q.set(0, 0, 0, 1); let t = 0; while (t < 60 && w.boss.core.hp > 0) { if (c.z - f.pos.z < 150) { f.pos.set(c.x, c.y + 6, c.z - 420); f.q.set(0, 0, 0, 1); } P.sim(0.1, { fire: true }); t += 0.1; } const dead = w.boss.core.hp <= 0; P.sim(11, {}); return { dead, t, complete: w.complete, obj: w.stats.objectives }; });
check('cannon fire into the exposed core destroys the rig', win.dead && win.complete, JSON.stringify(win));
const waves = await ev(() => { const w = window.__palax.world; return { part: w.arenaPart, rose: w.enemies.filter((e) => e.rose).length, left: w.enemies.filter((e) => e.alive && e.enc === 5).length }; });
check('0.18 arena: the rig running hot brings the last wave (four ground turrets in all), and the final blast takes every escort with it', waves.part === 3 && waves.rose === 4 && waves.left === 0, JSON.stringify(waves));
await ev(() => { window.__palax.game.frozen = false; }); await frames(2);
const done = await ev(() => ({ title: window.__palax.game.menu?.title, lines: window.__palax.game.menu?.o.lines().map((l) => l[0]) }));
check('MISSION COMPLETE is shown with results', done.title === 'MISSION COMPLETE' && done.lines.some((l) => /ENEMIES DESTROYED/.test(l)) && done.lines.some((l) => /TIME TAKEN/.test(l)), JSON.stringify(done));
await p.screenshot({ path: process.env.SHOT_DIR ? process.env.SHOT_DIR + '/complete.png' : 'complete.png' });

// 14c the Sunlance in 0.9: a sharper model that moves, wears and can be repainted
await fresh();
const sl = await ev(() => { const P = window.__palax, w = P.world, f = w.flight, r = w.rig; w.god = true; P.sim(1.2, {});
  const box = new (r.root.position.constructor)(); const B = { min: [9, 9, 9], max: [-9, -9, -9] };
  r.tilt.traverse((o) => { if (!o.geometry || !o.visible || o === r.shell) return; o.updateWorldMatrix(true, false); const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i += 7) { box.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); r.root.worldToLocal(box); B.min = B.min.map((v, k) => Math.min(v, box.getComponent(k))); B.max = B.max.map((v, k) => Math.max(v, box.getComponent(k))); } });
  const cols = new Set(); r.tilt.traverse((o) => { const c = o.geometry?.attributes.color; if (c) for (let i = 0; i < c.count; i += 4) cols.add(Math.round(c.getX(i) * 9) + ',' + Math.round(c.getY(i) * 9) + ',' + Math.round(c.getZ(i) * 9)); });
  return { span: B.max[0] - B.min[0], len: B.max[2] - B.min[2], nose: B.max[2], wingKids: r.wingL.children.length, colours: cols.size, paint: r.paint, head: r.head.visible, lamps: !!(r.navL && r.navR && r.strobe) }; });
check('Sunlance: long pointed hull, wide wings with their own markings, Nero aboard and lamps fitted', sl.len > 11 && sl.span > 11 && sl.nose > 6.5 && sl.wingKids >= 5 && sl.colours >= 8 && sl.paint === 'white' && sl.head && sl.lamps, JSON.stringify(sl));
await fresh();
const wg = await ev(() => { const P = window.__palax, w = P.world, r = w.rig; w.god = true; P.sim(1.5, {}); const cruise = { sweep: r.wingL.rotation.y, flame: r.flameL.scale.z, flap: r.flapL.rotation.x };
  P.sim(1 / 60, { boost: true }); const flare = r.flameL.scale.x; P.sim(1.2, { boost: true }); const boost = { sweep: r.wingL.rotation.y, mirror: r.wingR.rotation.y, flame: r.flameL.scale.z, nose: r.tilt.rotation.x };
  P.sim(2, {}); P.sim(1.2, { throttle: -1 }); const brake = { sweep: r.wingL.rotation.y, flap: r.flapL.rotation.x, flapR: r.flapR.rotation.x, flame: r.flameL.scale.z, nose: r.tilt.rotation.x };
  return { cruise, boost, brake, flare }; });
check('Sunlance: wings sweep back under boost and spread on the brake, with both flaps down as an air brake', wg.boost.sweep > 0.3 && Math.abs(wg.boost.sweep + wg.boost.mirror) < 1e-6 && wg.brake.sweep < -0.1 && wg.cruise.sweep > wg.brake.sweep && wg.brake.flap > 0.4 && wg.brake.flapR > 0.4, JSON.stringify(wg));
check('Sunlance: exhausts stretch with speed, flare as boost lights and shrink on the brake', wg.boost.flame > wg.cruise.flame * 2.5 && wg.brake.flame < wg.cruise.flame && wg.flare > 1, JSON.stringify({ c: wg.cruise.flame, b: wg.boost.flame, k: wg.brake.flame, flare: wg.flare }));
await fresh();
const an = await ev(() => { const P = window.__palax, w = P.world, f = w.flight, r = w.rig; w.god = true; for (const e of w.enemies) e.escape(); w.encounters.forEach((e) => { e.wave = 99; }); P.sim(1, {});
  P.sim(0.5, { yaw: 1 }); const right = { head: r.head.rotation.y, bank: r.tilt.rotation.z }; P.sim(0.8, {}); P.sim(0.5, { yaw: -1 }); const left = { head: r.head.rotation.y, bank: r.tilt.rotation.z };
  P.sim(0.8, {}); P.sim(0.4, { pitch: 1 }); const up = { nose: r.tilt.rotation.x, head: r.head.rotation.x }; P.sim(0.8, {}); P.sim(0.4, { pitch: -1 }); const down = { nose: r.tilt.rotation.x };
  // The wing loads fast, then returns to level without bouncing through centre.
  P.sim(1, {}); P.sim(0.1, { yaw: 1 }); const onset = r.tilt.rotation.z; P.sim(.5, {yaw:1}); let past = 0; const s0 = Math.sign(r.tilt.rotation.z); for (let i = 0; i < 90; i++) { P.sim(1 / 60, {}); if (Math.sign(r.tilt.rotation.z) === -s0) past = Math.max(past, Math.abs(r.tilt.rotation.z)); }
  const settled = r.tilt.rotation.z;
  // barrel roll: white ribbons off both wing tips
  let ribbons = 0; const sp = w.particles.spawn.bind(w.particles); w.particles.spawn = (o) => { if (o.c0 === 0xdde5e8 && o.s0 === 0.3 && o.life === 0.6) ribbons++; return sp(o); }; const before = ribbons; P.sim(1, {}); const idle = ribbons - before;
  P.sim(1 / 60, { dodge: 1 }); P.sim(0.4, {}); w.particles.spawn = sp; return { right, left, up, down, past, onset, settled, ribbons, idle, white: 0xdde5e8 }; });
check('Sunlance: banks promptly and settles cleanly, the nose leads a climb or dive and Nero turns his head with the stick', Math.abs(an.right.bank) > 0.25 && Math.sign(an.right.bank) === -Math.sign(an.left.bank) && Math.sign(an.right.head) === -Math.sign(an.left.head) && Math.abs(an.right.head) > 0.3 && Math.sign(an.up.nose) === -Math.sign(an.down.nose) && Math.abs(an.up.nose) > 0.04 && an.onset > .35 && an.past < .003 && Math.abs(an.settled) < .001, JSON.stringify(an));
check('Sunlance: a barrel roll draws ribbons off both wing tips', an.ribbons > 20 && an.idle === 0, JSON.stringify({ ribbons: an.ribbons, idle: an.idle }));
await fresh();
const hp9 = await ev(() => { const P = window.__palax, w = P.world, f = w.flight, r = w.rig; w.god = true; for (const e of w.enemies) e.escape(); w.encounters.forEach((e) => { e.wave = 99; }); P.sim(0.5, {});
  const guns = []; for (const l of [1, 2, 3]) { w.pw.cannon = l; P.sim(0.1, {}); guns.push(r.guns.map((g) => +g.every((m) => m.visible)).join('') + '@' + r.gunL.z.toFixed(2)); }
  w.pw.cannon = 1; w.missileLevel = 3; w.missileCd = 0; P.sim(0.1, {}); const racked = r.missiles.filter((m) => m.visible).length;
  P.sim(0.9, { fire: true }); const glow = r.chargeL.visible && r.chargeR.visible, gs = r.chargeL.scale.x; P.sim(1.2, { fire: true }); let full = 0; for (let i = 0; i < 20; i++) { P.sim(1 / 60, { fire: true }); full = Math.max(full, r.chargeL.scale.x); }
  return { guns, racked, glow, gs, full, charge: w.pw.charge }; });
await fresh();
// a salvo drops off the racks before the motors light
const rk = await ev(() => { const P = window.__palax, w = P.world, r = w.rig; w.warp(2); P.sim(0.1, {}); const f = w.flight, e = w.enemies.find((q) => q.kind === 'turret'); w.god = true; w.debugFree(e.pos.x, e.pos.y, e.pos.z - 345); w.missileLevel = 3; P.sim(1.1, {}); const lockOn = w.locked, racked = r.missiles.filter((m) => m.visible).length, y0 = f.pos.y;
  P.sim(1 / 60, { missile: true }); const ms = w.missiles.filter((m) => m.active && m.owner === 0); const drop = ms.map((m) => +m.drop.toFixed(2)), below = ms.every((m) => m.pos.y < f.pos.y - 0.4), afterFire = r.missiles.filter((m) => m.visible).length;
  P.sim(0.1, {}); const fell = ms.every((m) => m.pos.y < y0 - 0.6); P.sim(0.4, {}); const lit = ms.every((m) => !m.active || m.drop <= 0); return { lockOn, racked, n: ms.length, drop, below, afterFire, fell, lit }; });
check('Sunlance: the guns under the wings change with the cannon level', hp9.guns[0].startsWith('100') && hp9.guns[1].startsWith('010') && hp9.guns[2].startsWith('001') && new Set(hp9.guns.map((g) => g.split('@')[1])).size === 3, JSON.stringify(hp9.guns));
check('Sunlance: missiles hang on the wing racks, drop clear and then light', hp9.racked === 6 && rk.lockOn && rk.racked === 6 && rk.n >= 1 && rk.drop.every((d) => d > 0.1) && rk.below && rk.afterFire === 0 && rk.lit, JSON.stringify(rk));
check('Sunlance: a charging blast glows at both muzzles and swells when full', hp9.glow && hp9.full > hp9.gs, JSON.stringify({ glow: hp9.glow, gs: hp9.gs, full: hp9.full, charge: hp9.charge }));
await fresh();
const dm = await ev(() => { const P = window.__palax, w = P.world, r = w.rig; w.god = true; for (const e of w.enemies) e.escape(); w.encounters.forEach((e) => { e.wave = 99; }); P.sim(0.5, {});
  const look = () => ({ s1: r.scorch[0].every((m) => m.visible), s2: r.scorch[1].every((m) => m.visible), tip: r.tipL.visible, stub: r.stubL.visible, port: r.navL.visible || true });
  let smoke = 0, sparks = 0; const sp = w.particles.spawn.bind(w.particles); w.particles.spawn = (o) => { if (o.c1 === 0x4a3f3c) smoke++; if (o.s0 === 0.36 && o.grav === 40) sparks++; return sp(o); };
  const full = look(); P.sim(1, {}); const s0 = smoke; w.hp = w.maxHp * 0.5; P.sim(1.5, {}); const half = look(), s1 = smoke - s0; w.hp = w.maxHp * 0.22; let cough = 9; for (let i = 0; i < 180; i++) { P.sim(1 / 60, {}); cough = Math.min(cough, r.flameR.scale.z / r.flameL.scale.z); } const low = look(), sp2 = sparks;
  w.hp = w.maxHp; P.sim(0.2, {}); const mended = look(); w.particles.spawn = sp; return { full, half, low, mended, s0, s1, sp2, cough }; });
check('Sunlance: damage shows: scorched plates and smoke below 60 percent, then a torn wing tip, sparks and a coughing engine', !dm.full.s1 && dm.full.tip && dm.s0 === 0 && dm.half.s1 && !dm.half.s2 && dm.half.tip && dm.s1 > 5 && dm.low.s2 && !dm.low.tip && dm.low.stub && dm.sp2 > 0 && dm.cough < 0.5 && !dm.mended.s1 && dm.mended.tip, JSON.stringify(dm));
await fresh();
const pw9 = await ev(() => { const P = window.__palax, w = P.world, r = w.rig; w.god = true; for (const e of w.enemies) e.escape(); w.encounters.forEach((e) => { e.wave = 99; }); P.sim(0.5, {});
  const plain = { shell: r.shell.visible, gold: r.mat.uniforms.uFlash.value, drones: w.pw.wings.filter((m) => m.visible).length };
  w.pw.shield = 3; P.sim(0.3, {}); const d0 = r.shellMat.uniforms.uDither.value; const shell = r.shell.visible; w.pw.shieldFlash = 1; P.sim(1 / 60, {}); const hit = { d: r.shellMat.uniforms.uDither.value, f: r.shellMat.uniforms.uFlash.value }; w.pw.shield = 0; P.sim(0.3, {});
  w.pw.rapidT = 6; w.pw.wingT = 9; let dust = 0; const sp = w.particles.spawn.bind(w.particles); w.particles.spawn = (o) => { if (o.c0 === 0xffe27a && o.c1 === 0xffc247) dust++; return sp(o); }; P.sim(1, {}); w.particles.spawn = sp;
  const hot = { gold: r.mat.uniforms.uFlash.value, col: r.mat.uniforms.uFlashCol.value.getHex(), drones: w.pw.wings.filter((m) => m.visible).length, droneGold: w.pw.wings[0].material.uniforms.uFlash.value, sameGeo: w.pw.wings[0].geometry === w.pw.wings[1].geometry, verts: w.pw.wings[0].geometry.attributes.position.count };
  let blink = new Set(), nav = new Set(); for (let i = 0; i < 120; i++) { P.sim(1 / 60, {}); blink.add(r.strobe.visible); nav.add(r.navR.visible); }
  return { plain, shell, d0, hit, hot, dust, blink: blink.size, nav: nav.size }; });
check('Sunlance: the shield is a shimmering shell that flares when hit', !pw9.plain.shell && pw9.shell && pw9.d0 > 0.05 && pw9.d0 < 0.3 && pw9.hit.d > 0.5 && pw9.hit.f === 1, JSON.stringify({ shell: pw9.shell, d0: pw9.d0, hit: pw9.hit }));
check('Sunlance: rapid fire runs the hull gold with gold dust, and the wing drones are small Sunlances that glow with it', pw9.plain.gold === 0 && pw9.hot.gold > 0.08 && pw9.dust > 10 && pw9.plain.drones === 0 && pw9.hot.drones === 2 && pw9.hot.droneGold > 0.08 && pw9.hot.verts > 200, JSON.stringify({ plain: pw9.plain, hot: pw9.hot, dust: pw9.dust }));
check('Sunlance: navigation lamps blink and the spine strobe flashes', pw9.blink === 2 && pw9.nav === 2, JSON.stringify({ blink: pw9.blink, nav: pw9.nav }));
// paint schemes: looked at on the turntable, flown only once earned
const pt = await ev(async () => { const P = window.__palax, g = P.game, w = P.world; g.settings.paints = ['white']; g.settings.paint = 'white'; g.frozen = false; g.openMain();
  const item = g.menu.items.find((i) => i.label().startsWith('PAINT')); const l0 = item.label(); item.right(); const l1 = item.label(), shown = w.rig.paint, kept = g.settings.paint;
  const tint = (() => { const c = w.rig.tilt.children[0].geometry.attributes.color; let s = 0; for (let i = 0; i < c.count; i++) s += c.getX(i) + c.getY(i) + c.getZ(i); return s / c.count; })();
  const t0 = w.turntable.rotation.y; await new Promise((r) => setTimeout(r, 1200)); await window.afterFrames(12); const turned = w.turntable.rotation.y - t0, pad = w.level.padPos, onPad = w.flight.pos.distanceTo(pad) < 8, shipTurns = Math.abs(w.rig.root.rotation.y) >= 0, nero = w.neroMesh.visible && !w.rig.head.visible, camD = g.cam.position.distanceTo(pad), neroD = w.neroMesh.position.distanceTo(pad);
  g.startMission(false); g.frozen = true; const flown = w.rig.paint, aboard = !w.neroMesh.visible && w.rig.head.visible;
  // earning them
  w.complete = true; w.stats.score = 100; w.stats.kills = 3; const win = g.earnPaints().join(); w.stats.score = 9000; const gold = g.earnPaints().join(); w.stats.kills = 60; const camo = g.earnPaints().join(), again = g.earnPaints().join(); w.complete = false;
  g.frozen = false; g.openMain(); const it2 = g.menu.items.find((i) => i.label().startsWith('PAINT')); it2.right(); it2.right(); const chosen = g.settings.paint, saved = JSON.parse(localStorage.getItem('palax2-settings-v1') || '{}');
  g.startMission(false); g.frozen = true; const flown2 = w.rig.paint; const droneCol = (() => { const c = w.pw.wings[0].geometry.attributes.color; let s = 0; for (let i = 0; i < c.count; i++) s += c.getZ(i); return s / c.count; })();
  g.settings.paint = 'white'; g.frozen = false; g.openMain(); g.startMission(false); g.frozen = true;
  return { l0, l1, shown, kept, tint, turned, onPad, shipTurns, nero, camD, neroD, flown, aboard, win, gold, camo, again, chosen, savedPaint: saved.paint, savedN: saved.paints?.length, flown2, droneCol, back: w.rig.paint }; });
check('menu: the Sunlance turns on a hangar turntable with Nero standing beside it', pt.turned > 0.1 && pt.onPad && pt.nero && pt.camD < 30 && pt.neroD > 8 && pt.neroD < 16 && pt.aboard, JSON.stringify({ turned: pt.turned, onPad: pt.onPad, nero: pt.nero, camD: pt.camD, neroD: pt.neroD, aboard: pt.aboard }));
check('paint: a locked scheme can be looked at on the turntable but the mission is flown in the chosen one', pt.l0 === 'PAINT  RESISTANCE WHITE' && pt.l1 === 'PAINT  STEALTH GRAPHITE' && pt.shown === 'graphite' && pt.kept === 'white' && pt.flown === 'white', JSON.stringify({ l0: pt.l0, l1: pt.l1, shown: pt.shown, kept: pt.kept, flown: pt.flown }));
check('paint: graphite for beating the rig, gold for 8000 points, camo for 50 kills; each is earned once, saved and then flown', pt.win === 'graphite' && pt.gold === 'gold' && pt.camo === 'camo' && pt.again === '' && pt.chosen === 'gold' && pt.savedPaint === 'gold' && pt.savedN === 4 && pt.flown2 === 'gold' && pt.back === 'white', JSON.stringify({ win: pt.win, gold: pt.gold, camo: pt.camo, again: pt.again, chosen: pt.chosen, saved: pt.savedPaint, n: pt.savedN, flown2: pt.flown2, back: pt.back }));
// launch from the pad, and the victory lap
const ln = await ev(() => { const P = window.__palax, g = P.game, w = P.world, f = w.flight, pad = w.level.padPos; w.skipLaunch = false; g.frozen = false; g.openMain(); g.startMission(false); g.frozen = true;
  { let n = 0; while (w.seat && n++ < 400) P.sim(1 / 30, {}); } // (0.34: the cockpit close-up comes first; it has a check of its own below)
  const on = !!w.launch, z0 = f.pos.z; P.sim(1.0, {}); const spool = { d: f.pos.distanceTo(pad), y: f.pos.y - pad.y, time: w.stats.time, flame: w.rig.flameL.scale.z }; P.sim(1.5, {}); const lift = { y: f.pos.y - pad.y, d: Math.hypot(f.pos.x - pad.x, f.pos.z - pad.z), pitch: f.fwd.y };
  P.sim(0.9, {}); const burn = { y: f.pos.y - pad.y, d: Math.hypot(f.pos.x - pad.x, f.pos.z - pad.z), boosting: f.boosting, above: f.pos.y - w.ground(f.pos.x, f.pos.z), flame: w.rig.flameL.scale.z }; P.sim(0.8, {});
  const done = { launch: w.launch, mode: f.mode, z: f.pos.z, d: f.pos.distanceTo(pad) }; P.sim(1, {}); const flying = f.pos.z > done.z + 30 && w.stats.time > 0.9;
  g.startMission(false); g.frozen = true; const restart = !!w.launch || !!w.seat; // a restart goes straight in
  g.frozen = false; g.openMain(); g.startMission(false); g.frozen = true; { let n = 0; while (w.seat && n++ < 400) P.sim(1 / 30, {}); } P.sim(0.8, {}); const mid = !!w.launch; P.sim(0.1, { fire: true }); const skipped = !w.launch && f.mode === 'rail';
  w.skipLaunch = true; return { on, spool, lift, burn, done, flying, restart, mid, skipped }; });
check('launch: the ship spools up on the pad, lifts, then burns up and away over the mesa before the canyon run starts', ln.on && ln.spool.d < 6 && ln.spool.time === 0 && ln.lift.y > 12 && ln.lift.d < 3 && ln.lift.pitch > 0.3 && ln.burn.boosting && ln.burn.y > ln.lift.y + 8 && ln.burn.above > 4 && ln.burn.flame > ln.spool.flame * 2 && ln.done.launch === null && ln.done.mode === 'rail' && ln.flying, JSON.stringify(ln));
check('launch: fire skips it, and a restart goes straight into the canyon', ln.mid && ln.skipped && !ln.restart, JSON.stringify({ mid: ln.mid, skipped: ln.skipped, restart: ln.restart }));
// 0.34: the cockpit close-up before the launch (the fine detail goes on with the first picture drawn, so it is read after one)
const seatA = await ev(() => { const P = window.__palax, g = P.game, w = P.world, f = w.flight, pad = w.level.padPos, r = w.rig, o = {}; w.skipLaunch = false; g.frozen = false; g.openMain(); g.startMission(false); g.frozen = true;
  o.on = !!w.seat && !w.launch; P.sim(0.5, {}); o.a = { canopy: w.look.canopy, visor: w.look.visorUp, fine: r.neroFine.every((m) => m.visible), head: r.head.visible, d: f.pos.distanceTo(pad), time: w.stats.time, radio: w.radioT > 0 }; return o; });
await frames(3);
const seatB = await ev(() => { const P = window.__palax, g = P.game, w = P.world, f = w.flight, pad = w.level.padPos, o = {}; o.camD = g.cam.position.distanceTo(f.pos); o.fov = g.cam.fov;
  P.sim(1.4, {}); o.b = { canopy: w.look.canopy, visor: w.look.visorUp, seat: !!w.seat, fine: w.rig.neroFine.every((m) => m.visible) }; P.sim(0.2, {}); o.c = { visor: w.look.visorUp, flash: w.look.flash, d: f.pos.distanceTo(pad) }; return o; });
await frames(3);
const seatC = await ev(() => { const P = window.__palax, g = P.game, w = P.world, f = w.flight, o = {}; o.camD = g.cam.position.distanceTo(f.pos); o.fov = g.cam.fov;
  let n = 0; while (w.seat && n++ < 400) P.sim(1 / 30, {}); o.len = 2.1 + n / 30; o.launch = !!w.launch && w.launch.t < 0.1; o.canopy = w.look.canopy; o.time = w.stats.time;
  g.frozen = false; g.openMain(); g.startMission(false); g.frozen = true; P.sim(0.3, { fire: true }); o.early = !!w.seat; P.sim(0.3, {}); P.sim(0.1, { fire: true }); P.sim(0.1, {}); o.skipped = !w.seat && !w.launch && f.mode === 'rail'; o.shut = w.look.canopy;
  w.skipLaunch = true; return o; });
check('0.34: before the launch the camera goes to Nero in his seat: close on him with his helmet drawn, the canopy comes down, his visor drops and lights, the ship has not moved and the clock has not started, then the launch follows', seatA.on && seatA.a.canopy > 0.9 && seatA.a.visor > 0.9 && seatB.b.fine && seatA.a.head && seatA.a.d < 6 && seatA.a.time === 0 && !seatA.a.radio && seatB.camD < 9 && seatB.fov < 25 && seatB.b.seat && seatB.b.canopy < 0.1 && seatB.b.visor > 0.9 && seatB.c.visor < 0.1 && seatB.c.flash > 0.2 && seatB.c.d < 6 && seatC.camD < 9 && seatC.fov < 25 && seatC.len > 2.8 && seatC.len < 3.3 && seatC.launch && seatC.canopy < 0.05 && seatC.time === 0, JSON.stringify({ a: seatA, b: seatB, c: seatC }));
check('0.34: fire skips the close-up and the launch with it, but not in its first half second', seatC.early && seatC.skipped && seatC.shut < 0.05, JSON.stringify({ early: seatC.early, skipped: seatC.skipped, shut: seatC.shut }));
await fresh();
const lap = await ev(() => { const P = window.__palax, g = P.game, w = P.world, f = w.flight; w.warp(5); w.god = true; P.sim(2.5, {}); for (const t of w.boss.turrets) t.hit(999, t.pos); P.sim(1.2, { throttle: -1 }); for (const q of w.boss.systems) q.hit(999, q.pos); P.sim(2.6, { throttle: -1 }); w.boss.core.hit(99999, w.boss.core.pos); P.sim(11, {}); w.freezePlayer = true; const o = w.boss.origin;
  let dmin = 1e9, dmax = 0, upMin = 1, hmin = 1e9, under = 0, ribbons = 0; const sp = w.particles.spawn.bind(w.particles); w.particles.spawn = (q) => { if (q.c0 === 0xdde5e8 && q.s0 === 0.3) ribbons++; return sp(q); }; const a0 = Math.atan2(f.pos.z - o.z, f.pos.x - o.x); let swept = 0, prev = a0;
  for (let i = 0; i < 600; i++) { P.sim(1 / 60, {}); const d = Math.hypot(f.pos.x - o.x, f.pos.z - o.z); dmin = Math.min(dmin, d); dmax = Math.max(dmax, d); upMin = Math.min(upMin, f.up.y); hmin = Math.min(hmin, f.pos.y - w.ground(f.pos.x, f.pos.z)); if (w.solidHit(f.pos.x, f.pos.y, f.pos.z, 4)) under++; const a = Math.atan2(f.pos.z - o.z, f.pos.x - o.x); let da = a - prev; da = Math.atan2(Math.sin(da), Math.cos(da)); swept += Math.abs(da); prev = a; }
  w.particles.spawn = sp; return { complete: w.complete, dmin, dmax, upMin, hmin, under, ribbons, swept, vis: w.rig.root.visible }; });
check('victory: the Sunlance circles the burning rig clear of everything and rolls, ribbons off its wing tips', lap.complete && lap.vis && lap.dmin > 190 && lap.dmax < 300 && lap.upMin < -0.8 && lap.hmin > 40 && lap.under === 0 && lap.ribbons > 20 && lap.swept > 2.5, JSON.stringify(lap));

// 14d graphics in 0.10: blasts, light, speed, damage states, the storm, the dressed canyon, the HUD
await fresh();
const gx = await ev(() => { const P = window.__palax, w = P.world, f = w.flight, fx = w.fx, pt = w.particles; w.god = true; P.sim(1, {});
  let spin = 0, ring = 0, linger = 0, flash = 0; const sp = pt.spawn.bind(pt); pt.spawn = (q) => { if (q.spin) spin++; if (q.life > 2 && q.a1 < 0.1) linger++; if (q.life <= 0.05 && q.s0 > 20) flash++; if (q.drag === 2.6) ring++; return sp(q); };
  pt.explosion(f.pos.x + 30, f.pos.y, f.pos.z + 120, 12, [0x343d49, 0x8e2a2a]); pt.spawn = sp;
  const ff = fx.flashFrame; P.sim(1 / 60, {}); const lit = fx.lightCount, rad = P.world.rig.mat.uniforms.uLP.value[0].w; P.sim(1.5, {}); const after = fx.lightCount;
  return { spin, ring, linger, flash, ff, lit, rad, after }; });
check('blasts: a white flash, a shock ring, tumbling debris and smoke that lingers; a big one close by whites the frame out and lights the rock', gx.spin >= 10 && gx.ring >= 12 && gx.linger >= 3 && gx.flash === 1 && gx.ff > 0 && gx.lit >= 1 && gx.rad > 100 && gx.after === 0, JSON.stringify(gx));
await fresh();
const gl = await ev(() => { const P = window.__palax, w = P.world, fx = w.fx; w.god = true; P.sim(1.2, {}); const idle = w.boltR.mesh.count, l0 = fx.lightCount;
  P.sim(0.6, { fire: true }); const bolts = w.bolts.filter((b) => b.active).length, drawn = w.boltR.mesh.count, l1 = fx.lightCount;
  P.sim(1.5, {}); P.sim(1.2, { boost: true }); const k = fx.speedK, lines = w.amb.dull.mesh.count - w.amb.drawn.weather - w.amb.drawn.far, lb = fx.lightCount; /* since 0.23 the speed lines are drawn with the weather, by the renderer that throws no halo */ P.sim(2.5, {}); return { idle, l0, bolts, drawn, l1, k, lines, lb, k2: fx.speedK }; });
check('weapons and speed: bolts carry a hot core and a tail and light what they pass; boost brings speed lines and engine glow, and a few lines stay at cruise', gl.l0 === 0 && gl.bolts >= 3 && gl.drawn >= gl.bolts * 2.5 && gl.l1 >= 1 && gl.k > 0.9 && gl.lines >= 20 && gl.lb >= 1 && gl.k2 > 0.1 && gl.k2 < 0.2, JSON.stringify(gl));
await fresh();
const gg = await ev(() => { const P = window.__palax, w = P.world, fx = w.fx; w.god = true; const out = [];
  for (const z of [0, 2, 4]) { w.reset(false); w.god = true; w.warp(z); P.sim(5, {}); out.push({ zone: w.zone, mul: fx.grade.mul.map((v) => +v.toFixed(3)), sat: +fx.grade.sat.toFixed(2) }); } return out; });
check('each zone has its own colour grade: warm on the rim, cold steel at the bridge, washed out in the storm', gg[0].mul[0] > 1.01 && gg[0].mul[2] < 0.99 && gg[1].mul[2] > 1.04 && gg[1].mul[0] < 0.97 && gg[2].sat < 0.75, JSON.stringify(gg));
await fresh();
const gd = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.god = true; w.warp(1); P.sim(4.2, {});
  const live = () => w.enemies.filter((e) => e.alive && e.kind !== 'turret'); const e = live()[0], verts = () => e.group.children[0].geometry.attributes.position.count; const v0 = verts();
  let smoke = 0; const sp = w.particles.spawn.bind(w.particles); w.particles.spawn = (q) => { if (q.c1 === 0x4a3f3c) smoke++; return sp(q); };
  P.sim(0.5, {}); const s0 = smoke; e.hit(e.maxHp * 0.45, e.pos); const st1 = e.stage, v1 = verts(); P.sim(0.5, {}); const s1 = smoke - s0;
  e.hit(e.maxHp * 0.3, e.pos); const st2 = e.stage, v2 = verts(); P.sim(0.5, {}); const s2 = smoke - s0 - s1; w.particles.spawn = sp;
  // the killing shot: it goes down burning, carried on ahead of the player, and blows up below
  const rnd = Math.random; Math.random = () => 0.1; const kills = w.stats.kills, y0 = e.pos.y; e.hit(9999, e.pos); Math.random = rnd;
  const wreck = e.wreck > 0, counted = w.stats.kills - kills, shown = e.group.visible; let closing = 0, ahead = e.pos.z - f.pos.z, t = 0;
  while (e.wreck > 0 && t < 4) { P.sim(1 / 60, { boost: t > 0.4, yaw: 1 }); t += 1 / 60; const a = e.pos.z - f.pos.z; if (a < ahead - 0.01) closing++; ahead = a; }
  const fell = y0 - e.pos.y, gone = !e.group.visible;
  // and one that simply blows up
  const e2 = live()[0]; Math.random = () => 0.95; e2.hit(9999, e2.pos); Math.random = rnd;
  return { v0, st1, v1, st2, v2, s0, s1, s2, wreck, counted, shown, closing, fell, gone, t, direct: !e2.group.visible && e2.wreck === 0 }; });
check('enemy damage: smoke and a piece gone at 60 percent, fire and more gone at 30; some go down as burning wrecks that never close on the ship', gd.st1 === 1 && gd.v1 < gd.v0 && gd.st2 === 2 && gd.v2 < gd.v1 && gd.s0 === 0 && gd.s1 > 2 && gd.s2 > gd.s1 && gd.wreck && gd.counted === 1 && gd.shown && gd.closing === 0 && gd.fell > 15 && gd.gone && gd.t < 3 && gd.direct, JSON.stringify(gd));
await fresh();
const gs = await ev(() => { const P = window.__palax, w = P.world, fx = w.fx, u = w.rig.mat.uniforms; w.god = true; w.warp(4); w.flight.resetRail(F(4700)); P.sim(9, {}); const strikes = fx.strikes, storm = w.storm;
  fx.strike(); P.sim(1 / 60, {}); const bolt = u.uBolt.value, drawn = w.boltR.mesh.count; P.sim(0.6, {}); const dark = u.uBolt.value;
  w.reset(false); w.warp(1); P.sim(8, {}); return { strikes, storm, bolt, drawn, dark, clear: fx.strikes }; });
check('dust storm: lightning strikes on its own, lights the whole storm for a blink and is gone; none in clear air', gs.storm > 0.9 && gs.strikes >= 1 && gs.bolt > 0.5 && gs.drawn >= 16 && gs.dark === 0 && gs.clear === 0, JSON.stringify(gs));
const gc = await ev(() => { const P = window.__palax, w = P.world, L = w.level; const kinds = {}; for (const m of L.movers) kinds[m.kind] = (kinds[m.kind] ?? 0) + 1;
  const snap = () => L.movers.map((m) => [m.mesh.rotation.x, m.mesh.rotation.z, m.mesh.position.x, m.mesh.visible ? 1 : 0].join(',')); L.animate(10); const a = snap(); L.animate(10.6); const b = snap();
  const moved = a.filter((v, i) => v !== b[i]).length; let blink = 0; for (let t = 0; t < 3; t += 0.1) { L.animate(t); if (L.movers.find((m) => m.kind === 'blink').mesh.visible) blink++; }
  return { n: L.movers.length, kinds, moved, blink }; });
check('canyon: pumps nod, rotors and bucket wheels turn, crane loads swing, an ore bucket rides its cable and lamps blink', gc.n >= 25 && gc.kinds.rock >= 8 && gc.kinds.spin >= 4 && gc.kinds.swing >= 8 && gc.kinds.slide >= 2 && gc.kinds.blink >= 2 && gc.kinds.blink <= 4 && gc.moved >= gc.n - 2 && gc.blink > 8 && gc.blink < 22, JSON.stringify(gc));
await fresh();
const gh = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; P.sim(1.2, {}); const at = (k) => f.pos.clone().addScaledVector(f.right, k * 60).addScaledVector(f.fwd, 80);
  w.hitCd = 0; w.damagePlayer(4, at(1)); const r = { ...w.hurtDir }; P.sim(1.2, {}); const faded = w.hurtDir.t; w.damagePlayer(4, at(-1)); const l = { ...w.hurtDir };
  const pk = w.pickups.find((q) => q.active && q.kind === 'cannon'); w.collect(pk); const got = { ...w.got };
  const hud = document.getElementById('hud'), g = hud.getContext('2d'); P.game.frozen = false; return window.afterFrames(2).then(() => { const k=Number(hud.dataset.factor); const d = g.getImageData(hud.width - 96*k, hud.height - 44*k, 9*k, 34*k).data; let px = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) px++; P.game.frozen = true; return { r, l, faded, got, px }; }); });
check('HUD: a hit flashes on the side it came from, a pick-up shows its icon, and the weapons carry icons', gh.r.x > 0.9 && gh.r.t > 0.5 && gh.faded === 0 && gh.l.x < -0.9 && gh.got.kind === 'cannon' && gh.got.t > 1 && gh.px > 40, JSON.stringify(gh));
await fresh();
const gm = await ev(() => { const P = window.__palax, g = P.game, w = P.world, fx = w.fx; w.warp(5); w.god = true; P.sim(2.5, {}); for (const t of w.boss.turrets) t.hit(999, t.pos); P.sim(1.2, { throttle: -1 }); for (const q of w.boss.systems) q.hit(999, q.pos); P.sim(2.6, { throttle: -1 });
  w.boss.core.hit(99999, w.boss.core.pos); const shot = fx.slowT; fx.slowT = 0; let n = 0; while (w.boss.state !== 'dead' && n++ < 900) P.sim(1 / 60, {}); const blast = fx.slowT;
  // real frames: the world runs slower while it lasts
  const run = (slow) => new Promise((res) => { fx.slowT = slow; const t0 = w.time, r0 = performance.now(); g.frozen = false; setTimeout(() => { g.frozen = true; res((w.time - t0) / ((performance.now() - r0) / 1000)); }, 700); });
  return run(0).then((normal) => run(9).then((slow) => { fx.slowT = 0; return { shot, blast, normal, slow }; })); });
check('the rig dies in slow motion: the killing shot, then the final blast', gm.shot > 0.8 && gm.blast > 1.8 && gm.slow < gm.normal * 0.5 && gm.normal > 0.1, JSON.stringify(gm));

// 14e sound in 0.11: every sound is built in layers, placed in space and heard at a sane level
await p.waitForFunction(() => window.__palax.game.audio.progress >= 1, null, { timeout: 60000 });
const sb = await ev(() => { const a = window.__palax.game.audio; let takes = 0, bad = 0, quiet = 0, secs = 0; const names = [];
  for (const [name, list] of a.raw) { names.push(name); list.forEach((x, k) => { takes++; if (!x.length) x = a.bank.get(name)[k].getChannelData(0); /* the tunes are dropped once they are in the mixer */ secs += x.length / 32000; let pk = 0, nan = 0; for (let i = 0; i < x.length; i++) { const v = x[i]; if (!(v === v)) nan++; pk = Math.max(pk, Math.abs(v)); } if (nan || pk > 1) bad++; if (pk < 0.3) quiet++; }); }
  return { names: names.length, takes, bad, quiet, secs: Math.round(secs), threaded: !a.slicing, state: a.meter().state, loaded: [...a.bank.values()].reduce((n, l) => n + l.length, 0) }; });
check('sound bank: 57 sounds in 92 takes (six of them the 0.16 tunes), built off the main thread, none silent or over level, loaded into the mixer', sb.names === 57 && sb.takes === 92 && sb.bad === 0 && sb.quiet === 0 && sb.loaded === 92 && sb.threaded && sb.state === 'running', JSON.stringify(sb));
await fresh();
const sp = await ev(() => { const P = window.__palax, w = P.world, a = P.game.audio, f = w.flight; w.god = true; a.played = {};
  const log = []; const play = a.play.bind(a); a.play = (name, o = {}) => { log.push({ name, p: o.p ? [o.p.x, o.p.y, o.p.z] : null, pan: o.pan ?? 0 }); return play(name, o); };
  P.sim(1, { fire: true }); const lasers = a.played.laser, sides = new Set(log.filter((l) => l.name === 'laser').map((l) => Math.sign(l.pan))).size;
  w.warp(1); P.sim(4.4, {}); const swoop = a.played.swoop ?? 0, posture = a.played.posture ?? 0;
  const e = w.enemies.filter((q) => q.alive && q.kind !== 'turret')[0]; const ep = [e.pos.x, e.pos.y, e.pos.z]; log.length = 0; e.hit(e.maxHp * 0.3, e.pos); const hitAt = log.find((l) => l.name === 'hit')?.p; e.hit(9999, e.pos);
  const boom = log.find((l) => l.name === 'explosion')?.p, d = boom ? Math.hypot(boom[0] - ep[0], boom[1] - ep[1], boom[2] - ep[2]) : -1;
  const L = a.L, ears = Math.hypot(L.x - f.pos.x, L.y - f.pos.y, L.z - f.pos.z), right = L.rx * f.right.x + L.ry * f.right.y + L.rz * f.right.z;
  w.bombs = 2; P.sim(1 / 60, { bomb: true }); P.sim(0.3, {}); P.sim(1 / 60, { bomb: true }); P.sim(0.2, {}); w.god = false; w.damagePlayer(5, e.pos); w.god = true;
  a.play = play; return { lasers, sides, swoop, posture, hitAt: !!hitAt, d, ears, right, bombAway: a.played.bombAway ?? 0, bomb: a.played.bomb ?? 0, hurt: a.played.hurt ?? 0, clank: a.played.clank ?? 0 }; });
check('sounds are placed: cannons alternate left and right, fighters are heard sweeping in, a hit and a blast sound from where the enemy is', sp.lasers >= 4 && sp.sides === 2 && sp.swoop >= 2 && sp.posture >= 2 && sp.hitAt && sp.d >= 0 && sp.d < 30 && sp.ears < 6 && sp.right > 0.99, JSON.stringify(sp));
check('the bomb has its own launch and its own blast, and a hit on the hull is heard', sp.bombAway === 1 && sp.bomb === 1 && sp.hurt === 1, JSON.stringify(sp));
await fresh();
const sm = await ev(() => { const P = window.__palax, w = P.world, a = P.game.audio; w.god = true; w.warp(1); P.sim(4.4, {});
  const near = a.near.map((n) => ({ kind: n.e.kind, d: Math.round(n.d) })), sorted = near.every((n, i) => i === 0 || n.d >= near[i - 1].d);
  const kinds = new Set(near.map((n) => n.kind)); for (const e of [...w.enemies]) if (e.alive) e.escape(); w.warp(3); w.debugWave(3); P.sim(5, {}); for (let i = 0; i < 240; i++) { P.sim(1 / 30, {}); for (const n of a.near) kinds.add(n.e.kind); }
  w.warp(5); P.sim(3, {}); const rig = w.boss.active; a.played = {}; w.boss.roar(1); const roar = a.played.roar ?? 0;
  a.slow(1); const slow = a.rate; a.slow(0); const back = a.rate;
  const live = a.meter().live; return { near, sorted, kinds: [...kinds], rig, roar, slow, back, live }; });
check('enemies have motors: the three nearest are heard, nearest first, each kind with its own; the rig roars; slow motion drops the pitch', sm.near.length >= 1 && sm.near.length <= 3 && sm.sorted && sm.kinds.length >= 2 && sm.rig && sm.roar === 1 && sm.slow < 0.65 && sm.back === 1 && sm.live <= 46, JSON.stringify(sm));
const st2 = await ev(() => { const P = window.__palax, g = P.game, a = g.audio; a.played = {}; const it = g.settingsMenu().items.find((i) => i.label().startsWith('SOUND TEST'));
  const l0 = it.label(); it.act(); it.right(); const l1 = it.label(); it.left(); it.left(); const l2 = it.label(); const n = Object.values(a.played).reduce((x, y) => x + y, 0);
  return { l0, l1, l2, n, kinds: Object.keys(a.played).length, rows: g.settingsMenu().items.length }; });
check('Settings has a sound test that plays each sound', /CANNONS/.test(st2.l0) && st2.l1 !== st2.l0 && st2.l2 !== st2.l0 && st2.n === 4 && st2.kinds === 3, JSON.stringify(st2));

// 15 real input devices: mouse, controller (mocked Gamepad API) and touch
await ev(() => { const P = window.__palax; P.game.startMission(false); P.game.frozen = false; P.world.god = true; });
await frames(3);
const box = await p.locator('#hud').boundingBox();
const fx0 = await ev(() => window.__palax.world.flight.fwd.x);
await p.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
await p.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.5, { steps: 4 });
await p.mouse.down(); await frames(12); await p.mouse.up();
const mouse = await ev(() => { const w = window.__palax.world; return { fx: w.flight.fwd.x, shots: w.stats.shots }; });
check('mouse moves and aims, left click fires', mouse.fx < fx0 - 0.2 && mouse.shots > 2, JSON.stringify(mouse));
await p.keyboard.down('KeyE'); await frames(2); await p.keyboard.up('KeyE'); await frames(2);
check('keyboard: E barrel rolls', await ev(() => window.__palax.world.rolls === 1));
await ev(() => { const P = window.__palax; P.input.centreCursor(); P.game.startMission(false); P.world.god = true;
  const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  window.__pad = pad; navigator.getGamepads = () => [pad]; });
await ev(() => { window.__pad.axes[0] = -1; });
await frames(10);
const padFx = await ev(() => { window.__pad.axes[0] = 0; window.__pad.axes[2] = 1; window.__pad.buttons[7] = { pressed: true, value: 1 }; window.__pad.buttons[5] = { pressed: true, value: 1 }; return window.__palax.world.flight.fwd.x; });
await frames(13);
const pad = await ev((padFx) => { const w = window.__palax.world; const r = { fx: padFx, shots: w.stats.shots, boosting: w.flight.boosting, roll: w.flight.bank, dev: window.__palax.input.device }; window.__pad.axes[0] = 0; window.__pad.axes[2] = 0; window.__pad.buttons[7] = { pressed: false, value: 0 }; window.__pad.buttons[5] = { pressed: false, value: 0 }; window.__pad.buttons[9] = { pressed: true, value: 1 }; return r; }, padFx);
const inv = await (async () => {
  const read = async (set) => { await ev((set) => { Object.assign(window.__palax.game.settings, set); window.__pad.axes[0] = 0.9; window.__pad.axes[1] = 0.9; window.__pad.axes[2] = 0.9; }, set); await frames(2); return ev(() => { const c = window.__palax.input.controls(); return [Math.sign(c.yaw), Math.sign(c.pitch), Math.sign(c.roll)]; }); };
  const a = await read({ stickFlight: true, invertX: false, invertRoll: false });
  const b = await read({ stickFlight: false, invertX: true, invertRoll: true });
  await ev(() => { Object.assign(window.__palax.game.settings, { stickFlight: false, invertX: false, invertRoll: false }); window.__pad.axes[0] = 0; window.__pad.axes[1] = 0; window.__pad.axes[2] = 0; window.__pad.buttons[12] = { pressed: true, value: 1 }; });
  await frames(2);
  const up = await ev(() => { const P = window.__palax; const d = JSON.parse(JSON.stringify(P.input.controls())); window.__pad.buttons[12] = { pressed: false, value: 0 }; window.__pad.buttons[13] = { pressed: true, value: 1 }; return d.pitch; });
  await frames(2);
  const down = await ev(() => { const d = window.__palax.input.controls().pitch; window.__pad.buttons[13] = { pressed: false, value: 0 }; return d; });
  const fresh = await ev(() => { let saved = null; try { saved = localStorage.getItem('palax2-settings-v1'); } catch {} return saved; });
  return { a, b, up, down, fresh };
})();
check('settings reverse up/down, left/right and roll', inv.a.every((v, i) => v !== 0 && v === -inv.b[i]), JSON.stringify(inv));
check('default: D-pad up climbs, D-pad down dives', inv.up > 0.5 && inv.down < -0.5, JSON.stringify({ up: inv.up, down: inv.down }));
check('controller: stick moves and aims, right stick banks, RT fires, RB boosts', pad.fx > 0.2 && pad.shots > 2 && pad.boosting && pad.roll > 0.5 && pad.dev === 'pad', JSON.stringify(pad));
const padBtn = await (async () => {
  await ev(() => { window.__pad.buttons[9] = { pressed: false, value: 0 }; const P = window.__palax; P.game.startMission(false); P.world.god = true; window.__pad.buttons[4] = { pressed: true, value: 1 }; });
  await frames(12);
  await p.waitForFunction(() => window.__palax.world.flight.speed < 60, null, { timeout: 4000 }).catch(() => {}); // (a slow test machine draws few frames in 900 ms)
  const braking = await ev(() => { const f = window.__palax.world.flight; const r = { braking: f.braking, sp: f.speed }; window.__pad.buttons[4] = { pressed: false, value: 0 }; window.__pad.buttons[3] = { pressed: true, value: 1 }; window.__pad.buttons[2] = { pressed: true, value: 1 }; return r; });
  await frames(3);
  const bomb = await ev(() => { const w = window.__palax.world; const r = { active: w.bomb.active || w.flashT > 0, bombs: w.bombs, rolls: w.rolls }; window.__pad.buttons[3] = { pressed: false, value: 0 }; window.__pad.buttons[2] = { pressed: false, value: 0 }; window.__pad.buttons[9] = { pressed: true, value: 1 }; return r; });
  return { braking, bomb };
})();
check('controller: LB brakes, Y launches a plasma bomb and X barrel rolls', padBtn.braking.braking && padBtn.braking.sp < 60 && padBtn.bomb.active && padBtn.bomb.bombs === 0 && padBtn.bomb.rolls === 1, JSON.stringify(padBtn));
await frames(3);
check('controller Start pauses', await ev(() => window.__palax.game.menu?.title === 'PAUSED'));
await ev(() => { window.__pad.buttons[9] = { pressed: false, value: 0 }; navigator.getGamepads = () => []; const P = window.__palax; P.game.startMission(false); P.world.god = true; });
await frames(3);
const touch = await ev(async () => {
  const P = window.__palax, h = document.getElementById('hud'), r = h.getBoundingClientRect();
  const at = (gx, gy) => ({ clientX: r.left + (gx / 456) * r.width, clientY: r.top + (gy / 248) * r.height });
  const fire = (type, id, gx, gy) => h.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', bubbles: true, cancelable: true, ...at(gx, gy) }));
  const btn = (id) => P.input.buttons.find((b) => b.id === id);
  fire('pointerdown', 11, 60, 186); fire('pointermove', 11, 95, 186);
  fire('pointerdown', 12, btn('fire').x, btn('fire').y);
  await window.afterFrames(13);
  const out = { fx: P.world.flight.fwd.x, shots: P.world.stats.shots, dev: P.input.device };
  fire('pointerup', 11, 95, 186); fire('pointerup', 12, btn('fire').x, btn('fire').y);
  fire('pointerdown', 14, btn('brake').x, btn('brake').y); fire('pointerdown', 15, btn('bomb').x, btn('bomb').y);
  await window.afterFrames(22);
  out.braking = P.world.flight.braking; out.sp = P.world.flight.speed; out.bombs = P.world.bombs;
  fire('pointerup', 14, btn('brake').x, btn('brake').y); fire('pointerup', 15, btn('bomb').x, btn('bomb').y);
  fire('pointerdown', 16, btn('rollR').x, btn('rollR').y); fire('pointerup', 16, btn('rollR').x, btn('rollR').y);
  await window.afterFrames(3);
  out.rolls = P.world.rolls; out.rollBtn = btn('rollR').label;
  fire('pointerdown', 13, btn('pause').x, btn('pause').y); fire('pointerup', 13, btn('pause').x, btn('pause').y);
  await window.afterFrames(3);
  out.paused = P.game.menu?.title === 'PAUSED';
  return out;
});
check('touch: stick moves and aims, FIRE fires, pause button pauses', touch.fx < -0.2 && touch.shots > 2 && touch.dev === 'touch' && touch.paused, JSON.stringify(touch));
check('touch: BRK brakes, BMB launches a plasma bomb and one tap on ROLL barrel rolls', touch.braking && touch.sp < 60 && touch.bombs === 0 && touch.rolls === 1 && /ROLL/.test(touch.rollBtn), JSON.stringify({ braking: touch.braking, sp: touch.sp, bombs: touch.bombs, rolls: touch.rolls }));

// ---- 0.31: the camera stays centred on the ship (asked for by Philip after playing on the Xbox and the iPad) ----
await fresh();
const camc = await ev(() => {
  const P = window.__palax, G = P.game, w = P.world, fl = w.flight, ch = G.chase, cam = G.cam, o = {};
  w.god = true; w.skipIntro = true; const cu = ch.update.bind(ch); ch.update = () => {};
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const where = () => { cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); const v = fl.pos.clone().project(cam); return [v.x, v.y]; };
  const span = (sec, c) => { let ax = 0, lo = 9, hi = -9; const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { P.sim(1 / 60, i === 0 ? c : { ...c, dodge: 0 }); cu(1 / 60, fl, (x, z) => w.ground(x, z)); const v = where(); ax = Math.max(ax, Math.abs(v[0])); lo = Math.min(lo, v[1]); hi = Math.max(hi, v[1]); } const e = where(); return [r3(ax), r3(e[0]), r3(lo), r3(hi), r3(e[1])]; };
  const calm = () => { for (const e of w.encounters) e.wave = 99; for (const e of [...w.enemies]) if (e.alive) e.escape(); };
  w.warp(1); calm(); span(1, {}); calm(); ch.snap(fl);
  o.rest = span(0.5, {}); o.hw = Math.round(w.railAt(fl.pos.z).hw);
  o.left = span(3, { yaw: 1 }); o.offL = Math.round(fl.offX); o.leftGo = span(0.8, {});
  o.right = span(5, { yaw: -1 }); o.offR = Math.round(fl.offX); o.rightGo = span(0.8, {});
  o.rollL = span(0.6, { dodge: -1 }); o.rollLGo = span(0.8, {}); o.rollR = span(0.6, { dodge: 1 }); o.rollRGo = span(0.8, {});
  o.slide = span(1.5, { roll: 1 }); o.slideGo = span(0.8, {});
  o.up = span(2.5, { pitch: 1 }); o.upGo = span(0.8, {}); o.down = span(4, { pitch: -1 }); o.downGo = span(0.8, {});
  // the close-up on the last enemy of a wave no longer turns the camera off the ship
  ch.moves = true; ch.closeUp(fl.pos.x + 200, fl.pos.y + 40, fl.pos.z + 300); o.close = span(0.8, {});
  // free flight, high up: turns, a held roll and both barrel rolls
  w.debugFree(fl.pos.x, w.ground(fl.pos.x, fl.pos.z) + 170, fl.pos.z); span(1.5, {}); ch.snap(fl);
  o.fYaw = span(1, { yaw: 1 }); o.fRoll = span(1, { roll: 1 }); o.fRollGo = span(1.2, {}); w.debugFree(0,w.ground(0,fl.pos.z)+190,fl.pos.z); ch.snap(fl);
  const xStart=fl.pos.x;
  o.fBarL = span(0.6, { dodge: -1 });
  o.dodgeX=fl.pos.x-xStart; o.level=fl.up.y; span(0.8, {}); o.fBarR = span(0.6, { dodge: 1 }); o.fEnd = span(0.8, {});
  ch.update = cu;
  return o;
});
const mid = (v, lim) => v[0] <= lim, home = (v) => Math.abs(v[1]) < 0.01;
check('camera: on the rails the ship stays in the middle of the picture right out to either edge of the lane, and is dead centre once the stick is let go', Math.abs(camc.offL) >= camc.hw - 1 && Math.abs(camc.offR) >= camc.hw - 1 && Math.sign(camc.offL) === -Math.sign(camc.offR) && mid(camc.left, 0.12) && mid(camc.right, 0.12) && home(camc.rest) && home(camc.leftGo) && home(camc.rightGo), JSON.stringify(camc));
check('camera: a barrel roll either way, and a slide, leave the ship in the middle', mid(camc.rollL, 0.05) && mid(camc.rollR, 0.05) && home(camc.rollLGo) && home(camc.rollRGo) && mid(camc.slide, 0.12) && home(camc.slideGo), JSON.stringify([camc.rollL, camc.rollLGo, camc.rollR, camc.rollRGo, camc.slide, camc.slideGo]));
check('camera: climbing and diving, the ship keeps its height in the picture and comes back to it', [camc.up, camc.down].every((v) => v[0] <= 0.05 && Math.abs(v[2] - camc.rest[4]) < 0.14 && Math.abs(v[3] - camc.rest[4]) < 0.14) && Math.abs(camc.upGo[4] - camc.rest[4]) < 0.02, JSON.stringify([camc.rest, camc.up, camc.upGo, camc.down, camc.downGo]));
check('camera: the close-up on the last enemy of a wave does not turn the picture off the ship', mid(camc.close, 0.02), JSON.stringify(camc.close));
check('arena dodge travels 35 units sideways and finishes level',camc.dodgeX>34 && camc.dodgeX<36 && camc.level>.99,JSON.stringify([camc.dodgeX,camc.level]));
check('camera: in free flight a turn, a held roll and a barrel roll either way leave the ship in the middle', [camc.fYaw, camc.fRoll, camc.fRollGo, camc.fBarL, camc.fBarR, camc.fEnd].every((v) => mid(v, 0.02)), JSON.stringify([camc.fYaw, camc.fRoll, camc.fRollGo, camc.fBarL, camc.fBarR, camc.fEnd]));

check('no runtime errors during the run', errors.length === 0, errors.join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
