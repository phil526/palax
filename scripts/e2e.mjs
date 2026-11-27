// Acceptance checks for the Koran vertical slice. Needs a server (npm run dev or preview).
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const URL = (process.argv[2] || 'http://localhost:5173/') + '?test';
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => { if (m.type() === 'error' && !/404|AudioContext/.test(m.text())) errors.push(m.text()); });
await p.goto(URL);
await p.waitForFunction('window.__palax', null, { timeout: 60000 });
await p.waitForTimeout(600);
let pass = 0, fail = 0;
const check = (name, ok, info = '') => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const ev = (f, a) => p.evaluate(f, a);

// 1 launch
const boot = await ev(() => { const c = document.getElementById('gl'), h = document.getElementById('hud'); const g = h.getContext('2d').getImageData(0, 0, h.width, h.height).data; let n = 0; for (let i = 3; i < g.length; i += 4) if (g[i]) n++; return { w: c.width, h: c.height, css: getComputedStyle(c).imageRendering, hudPixels: n, menu: !!window.__palax.game.menu, cw: c.getBoundingClientRect().width }; });
check('launches to the menu with no errors', boot.menu && boot.hudPixels > 500 && errors.length === 0, JSON.stringify(boot) + ' ' + errors.join('|'));
check('renders at 456x248 and upscales with hard pixels', boot.w === 456 && boot.h === 248 && /pixelated|crisp/.test(boot.css) && boot.cw > 456, `${boot.w}x${boot.h} ${boot.css} shown ${boot.cw}px wide`);

// menu: click PLAY with the keyboard
await p.keyboard.press('Enter');
await p.waitForTimeout(300);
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
check('Sandstings drop in ahead, hold formation in view and fire, and never fly at the player', foe.n === 2 && foe.settled === 2 && foe.minAhead > 110 && foe.back === 0 && foe.held > 20 && foe.seen >= foe.held * 0.98 && foe.shots > 0, JSON.stringify(foe));
check('enemy fire damages the player', foe.hp < 100, `armour ${foe.hp}`);
// 8b nothing attacks from behind on the rails: fly the whole canyon without touching the controls
await fresh();
const rear = await ev(() => { const P = window.__palax, w = P.world, f = w.flight, cam = P.game.cam; w.god = true; let t = 0, rearBolts = 0, rearMissiles = 0, fired = 0, seen = new Set(), minAhead = 1e9, back = 0, held = 0, inView = 0; const last = new Map(); while (w.rails && t < 140) { P.sim(1 / 30, { yaw: Math.sin(t * 1.1), pitch: Math.sin(t * 0.7 + 1) * 0.8 }); t += 1 / 30; P.game.chase.update(1 / 30, f, null); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); for (const q of w.bolts) if (q.active && q.owner === 1) { fired++; if (q.z < f.pos.z - 8 && q.vz > f.vel.z) rearBolts++; } for (const m of w.missiles) if (m.active && m.owner === 1 && m.tracking && m.pos.z < f.pos.z - 25) rearMissiles++; for (const e of w.enemies) { if (!e.alive) continue; seen.add(e.kind); if (e.kind === 'turret') continue; minAhead = Math.min(minAhead, e.pos.z - f.pos.z); const lz = last.get(e); if (lz !== undefined && e.pos.z < lz - 0.5) back++; last.set(e, e.pos.z); if (e.settled && e.state === 'swarm') { held++; const v = e.pos.clone().project(cam); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1) inView++; } } } return { t, rearBolts, rearMissiles, fired, kinds: [...seen], mode: f.mode, minAhead, back, held, inView, left: w.enemies.filter((e) => e.alive && e.kind !== 'turret' && e.enc < 5).length }; });
check('on rails: no enemy shot or missile ever comes from behind', rear.rearBolts === 0 && rear.rearMissiles === 0 && rear.fired > 200 && rear.kinds.length >= 5, JSON.stringify(rear));
check('on rails: every flying enemy stays ahead and on screen for the whole canyon, and none flies back at the player', rear.minAhead > 110 && rear.back === 0 && rear.held > 2000 && rear.inView >= rear.held * 0.98, JSON.stringify({ minAhead: rear.minAhead, back: rear.back, held: rear.held, inView: rear.inView }));
check('canyon enemies peel away when the arena begins', rear.left === 0, `${rear.left} left`);
check('the rails end at the boss arena and free flight begins', rear.mode === 'free' && rear.t < 120, `${rear.mode} after ${rear.t.toFixed(0)}s`);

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
const rock = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; for (const e of w.enemies) e.escape(); f.resetRail(2380); f.offX = f.rail(2560).x + 70; f.offY = -30; let t = 0, z = 0; while (t < 5 && w.hp === 100) { P.sim(0.05, {}); t += 0.05; } z = f.pos.z; P.sim(1.5, {}); const under = f.pos.y < w.ground(f.pos.x, f.pos.z); return { hp: w.hp, z, under, mode: f.mode, zAfter: f.pos.z }; });
check('on rails: hitting a rock pillar costs armour and the ship carries on', rock.hp < 100 && rock.hp >= 80 && !rock.under && rock.zAfter > rock.z + 60, JSON.stringify(rock));
await fresh();
const struct = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; for (const e of w.enemies) e.escape(); f.resetRail(2650); const r = f.rail(2800); f.offX = r.x + 62; f.offY = 116 - r.y; let t = 0; while (t < 4 && w.hp === 100) { P.sim(0.05, { }); t += 0.05; } return { hp: w.hp, z: f.pos.z }; });
check('the bridge deck is solid', struct.hp < 100, JSON.stringify(struct));
await fresh();
const hit = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.debugFree(0, 110, 6100); P.sim(0.2, {}); P.sim(1.1, { yaw: 1 }); let t = 0; while (t < 6 && w.hp === 100) { P.sim(0.05, {}); t += 0.05; } const under = f.pos.y < w.ground(f.pos.x, f.pos.z); return { hp: w.hp, t, under, alive: w.playerAlive, sp: f.speed }; });
check('free flight: flying into the arena wall damages and deflects the ship', hit.hp < 100 && !hit.under, JSON.stringify(hit));

// 11b arena edge: automatic barrel-roll turn back
await fresh();
const edge = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.warp(5); w.god = true; let t = 0; while (w.rails && t < 5) { P.sim(0.05, {}); t += 0.05; } const free = f.mode;
  P.sim(2.2, {}); // into the arena
  P.sim(0.75, { yaw: 1 }); let auto = false, spun = 0, t2 = 0, outX = 0; while (t2 < 6 && !auto) { P.sim(1 / 60, {}); t2 += 1 / 60; auto = f.autoT > 0; } outX = f.pos.x; const fx0 = f.fwd.x, warn = w.warn, defl = f.deflecting;
  let t3 = 0; while (f.autoT > 0 && t3 < 4) { P.sim(1 / 60, { yaw: 1 }); t3 += 1 / 60; spun = Math.max(spun, f.autoSpun); }
  const toCentre = new (f.pos.constructor)(0, f.pos.y, 6430).sub(f.pos).normalize().dot(f.fwd); P.sim(2.5, {});
  return { free, auto, outX, fx0, warn, defl, spun, t3, toCentre, hp: w.hp, x: f.pos.x, z: f.pos.z, inside: Math.abs(f.pos.x) < 262 }; });
check('arena: leaving the edge triggers an automatic barrel roll back toward the rig', edge.free === 'free' && edge.auto && edge.defl && edge.spun >= 359 && edge.toCentre > 0.95 && edge.inside, JSON.stringify(edge));

// 12 death and game over
await fresh();
await ev(() => { const P = window.__palax, w = P.world; w.damagePlayer(150); P.sim(3, {}); P.game.frozen = false; });
await p.waitForTimeout(500);
const over = await ev(() => ({ title: window.__palax.game.menu?.title, items: window.__palax.game.menu?.items.map((i) => i.label()) }));
check('destruction leads to the MISSION FAILED screen', over.title === 'MISSION FAILED', JSON.stringify(over));
await p.keyboard.press('Enter'); await p.waitForTimeout(300);
const re = await ev(() => { const w = window.__palax.world; return { hp: w.hp, alive: w.playerAlive, z: w.flight.pos.z, menu: !!window.__palax.game.menu }; });
check('restart gives a fresh ship at the start', re.hp === 100 && re.alive && re.z < 100 && !re.menu, JSON.stringify(re));
// 12b checkpoint retry keeps the power-ups
const cp = await ev(() => { const P = window.__palax, w = P.world; P.game.frozen = true; w.god = true; w.missileLevel = 3; w.bombs = 2; w.flight.resetRail(5500); P.sim(1.5, {}); const reached = w.checkpoint; w.god = false; w.damagePlayer(500); P.sim(3, {}); P.game.startMission(true); P.game.frozen = true; const r = { reached, z: w.flight.pos.z, mode: w.flight.mode, lvl: w.missileLevel, bombs: w.bombs, hp: w.hp }; P.game.startMission(false); P.game.frozen = false; return r; });
check('retry from the checkpoint starts before the arena with the power-ups kept', cp.reached && cp.mode === 'rail' && cp.z > 5500 && cp.z < 5800 && cp.lvl === 3 && cp.bombs === 2 && cp.hp === 100, JSON.stringify(cp));

// 13 pause menu
await p.keyboard.press('Escape'); await p.waitForTimeout(250);
const pz = await ev(() => ({ title: window.__palax.game.menu?.title, items: window.__palax.game.menu?.items.map((i) => i.label()) }));
check('Esc opens the pause menu', pz.title === 'PAUSED' && pz.items.includes('RESUME') && pz.items.includes('EXIT TO MENU'), JSON.stringify(pz));
await p.keyboard.press('Escape'); await p.waitForTimeout(250);
check('Esc again resumes', await ev(() => window.__palax.game.running));

// 12c shield drones and sand skiffs
await fresh();
const shd = await ev(() => { const P = window.__palax, w = P.world; w.god = true; const sh = w.enemies.filter((e) => e.kind === 'shielder'); const wards = sh.map((e) => e.ward.kind); const s = sh.find((e) => e.ward.kind === 'gunship'), g = s.ward; const hp0 = g.hp; g.hit(40, g.pos); const blocked = g.hp === hp0 && g.shielded; const note = w.notice; s.hit(999, s.pos); const down = !g.shielded && g.shieldedBy === null; g.hit(40, g.pos); return { n: sh.length, wards, blocked, note, down, hurt: g.hp === hp0 - 40, kills: w.stats.kills }; });
check('shield drone: its ward takes no damage until the drone is destroyed', shd.n === 2 && shd.wards.includes('gunship') && shd.blocked && /SHIELD/.test(shd.note) && shd.down && shd.hurt && shd.kills === 1, JSON.stringify(shd));
await fresh();
const skf = await ev(() => { const P = window.__palax, w = P.world, f = w.flight, cam = P.game.cam; w.god = true; w.warp(1); const sk = w.enemies.filter((e) => e.kind === 'skiff' && e.enc === 1); let t = 0, shots = 0, off = 0, held = 0, seen = 0, minAhead = 1e9, back = 0; const last = sk.map((e) => e.pos.z); while (t < 16) { P.sim(1 / 30, {}); t += 1 / 30; P.game.chase.update(1 / 30, f, null); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); sk.forEach((e, i) => { if (!e.alive) return; if (e.pos.z < last[i] - 0.5) back++; last[i] = e.pos.z; if (e.state !== 'swarm' || !e.settled) return; held++; minAhead = Math.min(minAhead, e.pos.z - f.pos.z); off = Math.max(off, Math.abs(e.pos.y - w.ground(e.pos.x, e.pos.z) - 3.5)); const v = e.pos.clone().project(cam); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1) seen++; }); shots = Math.max(shots, w.bolts.filter((b) => b.active && b.owner === 1 && b.vy > 20).length); } const hp0 = sk[0].hp; sk[0].hit(10, sk[0].pos); return { n: sk.length, all: w.enemies.filter((e) => e.kind === 'skiff').length, held, seen, off, minAhead, back, shots, hurt: sk[0].hp === hp0 - 10 }; });
check('sand skiffs: race along the canyon floor ahead of the player, stay in view and fire upward', skf.n === 2 && skf.all === 4 && skf.held > 200 && skf.seen >= skf.held * 0.98 && skf.off < 6 && skf.minAhead > 110 && skf.back === 0 && skf.shots > 0 && skf.hurt, JSON.stringify(skf));
// 13b boss intro: plays once before the fight, can be skipped, is not repeated after a checkpoint retry
await fresh();
const intro = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.skipIntro = false; w.warp(5); let t = 0; while (!w.cine && t < 8) { P.sim(1 / 60, {}); t += 1 / 60; } const started = !!w.cine, z0 = f.pos.z; P.sim(0.5, {}); const early = { lights: w.boss.lights.visible, rise: w.boss.rise, state: w.boss.state, targets: w.targets.length, bolts: w.bolts.filter((b) => b.active && b.owner === 1).length }; P.sim(4, {}); const mid = { lights: w.boss.lights.visible, rise: w.boss.rise, jaw: w.boss.jawOpen, held: Math.abs(f.pos.z - z0) < 1, hp: w.hp }; P.sim(3.2, {}); return { started, early, mid, after: { cine: !!w.cine, mode: f.mode, state: w.boss.state, lights: w.boss.lights.visible, rise: w.boss.rise, seen: w.introSeen, drones: w.enemies.filter((e) => e.alive && e.kind === 'drone' && e.enc === 5).length } }; });
check('boss intro: the run stops at the arena, the rig wakes up (eyes, jaw, turrets), then the fight begins in free flight', intro.started && !intro.early.lights && intro.early.rise === 0 && intro.early.state === 'dormant' && intro.early.targets === 0 && intro.mid.lights && intro.mid.rise > 0.2 && intro.mid.held && intro.mid.hp === 100 && !intro.after.cine && intro.after.mode === 'free' && intro.after.state === 'turrets' && intro.after.rise === 1 && intro.after.seen && intro.after.drones === 3, JSON.stringify(intro));
const introRetry = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; const cp = w.checkpoint; w.reset(true); let t = 0, cine = false; while (w.rails && t < 8) { P.sim(1 / 60, {}); t += 1 / 60; if (w.cine) cine = true; } P.sim(0.2, {}); return { cp, cine, mode: f.mode, state: w.boss.state, lights: w.boss.lights.visible }; });
check('boss intro: not repeated after a checkpoint retry', introRetry.cp && !introRetry.cine && introRetry.mode === 'free' && introRetry.state === 'turrets' && introRetry.lights, JSON.stringify(introRetry));
await fresh();
const introSkip = await ev(() => { const P = window.__palax, w = P.world; w.skipIntro = false; w.warp(5); let t = 0; while (!w.cine && t < 8) { P.sim(1 / 60, {}); t += 1 / 60; } P.sim(1, {}); const before = !!w.cine; P.sim(0.1, { fire: true }); const r = { before, after: !!w.cine, state: w.boss.state, mode: w.flight.mode, rise: w.boss.rise, lights: w.boss.lights.visible }; w.skipIntro = true; return r; });
check('boss intro: fire skips it', introSkip.before && !introSkip.after && introSkip.state === 'turrets' && introSkip.mode === 'free' && introSkip.rise === 1 && introSkip.lights, JSON.stringify(introSkip));
// 14 boss: turrets, core, completion
await fresh();
const boss = await ev(() => { const P = window.__palax, w = P.world; const flash = {}; w.warp(5); w.god = true; P.sim(2.5, {}); const active = w.boss.state; const dr = () => w.enemies.filter((e) => e.alive && e.kind === 'drone' && e.enc === 5); const drones = dr().length; P.sim(2, {}); const f = w.flight, ahead = dr().filter((e) => e.pos.clone().sub(f.pos).normalize().dot(f.fwd) > 0).length; dr()[0].hit(999, dr()[0].pos); const coreBefore = w.boss.core.targetable; w.boss.core.hit(50, w.boss.core.pos); const shielded = w.boss.core.hp; const U = (m) => m.uniforms.uFlash.value; const tu = w.boss.turrets[0]; tu.hit(5, tu.pos); P.sim(1 / 60, {}); flash.turret = U(tu.mat) === 1 && U(w.boss.sponsonMats[0]) === 1 && U(w.boss.sponsonMats[1]) === 0 && U(w.boss.hullMat) === 0 && tu.mat.uniforms.uFlashCol.value.getHex() === 0xffffff; P.sim(0.4, {}); flash.turretOff = U(tu.mat) === 0 && U(w.boss.sponsonMats[0]) === 0; for (const t of w.boss.turrets) t.hit(999, t.pos); P.sim(2.4, { throttle: -1 }); const exposed = w.boss.state; return { flash, active, coreBefore, shielded, exposed, max: w.boss.core.maxHp, drones, ahead, after: dr().length }; });
check('arena: three Hunter Drones launch from the rig, and it tops them back up to three when the core opens', boss.drones === 3 && boss.ahead >= 2 && boss.after === 3, JSON.stringify({ drones: boss.drones, ahead: boss.ahead, after: boss.after }));
check('the core is armoured until both turrets are destroyed', boss.active === 'turrets' && !boss.coreBefore && boss.shielded === boss.max && boss.exposed === 'core', JSON.stringify(boss));
const coreFlash = await ev(() => { const P = window.__palax, w = P.world, U = (m) => m.uniforms.uFlash.value; w.boss.core.hit(5, w.boss.core.pos); P.sim(1 / 60, {}); const on = U(w.boss.coreMat) === 1 && U(w.boss.plinthMat) === 1 && U(w.boss.hullMat) === 0; P.sim(0.4, {}); return { on, off: U(w.boss.coreMat) === 0 && U(w.boss.plinthMat) === 0 }; });
check('boss parts flash white while they take damage: a turret with its sponson, the core with its cage', boss.flash.turret && boss.flash.turretOff && coreFlash.on && coreFlash.off, JSON.stringify({ ...boss.flash, ...coreFlash }));
const win = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; const c = w.boss.core.pos; f.pos.set(c.x, c.y + 6, c.z - 420); f.q.set(0, 0, 0, 1); let t = 0; while (t < 60 && w.boss.core.hp > 0) { if (c.z - f.pos.z < 150) { f.pos.set(c.x, c.y + 6, c.z - 420); f.q.set(0, 0, 0, 1); } P.sim(0.1, { fire: true }); t += 0.1; } const dead = w.boss.core.hp <= 0; P.sim(8, {}); return { dead, t, complete: w.complete, obj: w.stats.objectives }; });
check('cannon fire into the exposed core destroys the rig', win.dead && win.complete, JSON.stringify(win));
await ev(() => { window.__palax.game.frozen = false; }); await p.waitForTimeout(600);
const done = await ev(() => ({ title: window.__palax.game.menu?.title, lines: window.__palax.game.menu?.o.lines().map((l) => l[0]) }));
check('MISSION COMPLETE is shown with results', done.title === 'MISSION COMPLETE' && done.lines.some((l) => /ENEMIES DESTROYED/.test(l)) && done.lines.some((l) => /TIME TAKEN/.test(l)), JSON.stringify(done));
await p.screenshot({ path: process.env.SHOT_DIR ? process.env.SHOT_DIR + '/complete.png' : 'complete.png' });

// 15 real input devices: mouse, controller (mocked Gamepad API) and touch
await ev(() => { const P = window.__palax; P.game.startMission(false); P.game.frozen = false; P.world.god = true; });
await p.waitForTimeout(300);
const box = await p.locator('#hud').boundingBox();
const fx0 = await ev(() => window.__palax.world.flight.fwd.x);
await p.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
await p.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.5, { steps: 4 });
await p.mouse.down(); await p.waitForTimeout(900); await p.mouse.up();
const mouse = await ev(() => { const w = window.__palax.world; return { fx: w.flight.fwd.x, shots: w.stats.shots }; });
check('mouse moves and aims, left click fires', mouse.fx < fx0 - 0.2 && mouse.shots > 2, JSON.stringify(mouse));
await ev(() => { const P = window.__palax; P.input.centreCursor(); P.game.startMission(false); P.world.god = true;
  const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  window.__pad = pad; navigator.getGamepads = () => [pad]; });
await ev(() => { window.__pad.axes[0] = -1; });
await p.waitForTimeout(700);
const padFx = await ev(() => { window.__pad.axes[0] = 0; window.__pad.axes[2] = 1; window.__pad.buttons[7] = { pressed: true, value: 1 }; window.__pad.buttons[5] = { pressed: true, value: 1 }; return window.__palax.world.flight.fwd.x; });
await p.waitForTimeout(600);
const pad = await ev((padFx) => { const w = window.__palax.world; const r = { fx: padFx, shots: w.stats.shots, boosting: w.flight.boosting, roll: w.flight.bank, dev: window.__palax.input.device }; window.__pad.axes[0] = 0; window.__pad.axes[2] = 0; window.__pad.buttons[7] = { pressed: false, value: 0 }; window.__pad.buttons[5] = { pressed: false, value: 0 }; window.__pad.buttons[9] = { pressed: true, value: 1 }; return r; }, padFx);
const inv = await (async () => {
  const read = async (set) => { await ev((set) => { Object.assign(window.__palax.game.settings, set); window.__pad.axes[0] = 0.9; window.__pad.axes[1] = 0.9; window.__pad.axes[2] = 0.9; }, set); await p.waitForTimeout(150); return ev(() => { const c = window.__palax.input.controls(); return [Math.sign(c.yaw), Math.sign(c.pitch), Math.sign(c.roll)]; }); };
  const a = await read({ stickFlight: true, invertX: false, invertRoll: false });
  const b = await read({ stickFlight: false, invertX: true, invertRoll: true });
  await ev(() => { Object.assign(window.__palax.game.settings, { stickFlight: false, invertX: false, invertRoll: false }); window.__pad.axes[0] = 0; window.__pad.axes[1] = 0; window.__pad.axes[2] = 0; window.__pad.buttons[12] = { pressed: true, value: 1 }; });
  await p.waitForTimeout(150);
  const up = await ev(() => { const P = window.__palax; const d = JSON.parse(JSON.stringify(P.input.controls())); window.__pad.buttons[12] = { pressed: false, value: 0 }; window.__pad.buttons[13] = { pressed: true, value: 1 }; return d.pitch; });
  await p.waitForTimeout(150);
  const down = await ev(() => { const d = window.__palax.input.controls().pitch; window.__pad.buttons[13] = { pressed: false, value: 0 }; return d; });
  const fresh = await ev(() => { let saved = null; try { saved = localStorage.getItem('palax-settings-v1'); } catch {} return saved; });
  return { a, b, up, down, fresh };
})();
check('settings reverse up/down, left/right and roll', inv.a.every((v, i) => v !== 0 && v === -inv.b[i]), JSON.stringify(inv));
check('default: D-pad up climbs, D-pad down dives', inv.up > 0.5 && inv.down < -0.5, JSON.stringify({ up: inv.up, down: inv.down }));
check('controller: stick moves and aims, right stick banks, RT fires, RB boosts', pad.fx > 0.2 && pad.shots > 2 && pad.boosting && pad.roll > 0.5 && pad.dev === 'pad', JSON.stringify(pad));
const padBtn = await (async () => {
  await ev(() => { window.__pad.buttons[9] = { pressed: false, value: 0 }; const P = window.__palax; P.game.startMission(false); P.world.god = true; window.__pad.buttons[4] = { pressed: true, value: 1 }; });
  await p.waitForTimeout(900);
  const braking = await ev(() => { const f = window.__palax.world.flight; const r = { braking: f.braking, sp: f.speed }; window.__pad.buttons[4] = { pressed: false, value: 0 }; window.__pad.buttons[3] = { pressed: true, value: 1 }; return r; });
  await p.waitForTimeout(200);
  const bomb = await ev(() => { const w = window.__palax.world; const r = { active: w.bomb.active || w.flashT > 0, bombs: w.bombs }; window.__pad.buttons[3] = { pressed: false, value: 0 }; window.__pad.buttons[9] = { pressed: true, value: 1 }; return r; });
  return { braking, bomb };
})();
check('controller: LB brakes and Y launches a plasma bomb', padBtn.braking.braking && padBtn.braking.sp < 60 && padBtn.bomb.active && padBtn.bomb.bombs === 0, JSON.stringify(padBtn));
await p.waitForTimeout(250);
check('controller Start pauses', await ev(() => window.__palax.game.menu?.title === 'PAUSED'));
await ev(() => { window.__pad.buttons[9] = { pressed: false, value: 0 }; navigator.getGamepads = () => []; const P = window.__palax; P.game.startMission(false); P.world.god = true; });
await p.waitForTimeout(200);
const touch = await ev(async () => {
  const P = window.__palax, h = document.getElementById('hud'), r = h.getBoundingClientRect();
  const at = (gx, gy) => ({ clientX: r.left + (gx / 456) * r.width, clientY: r.top + (gy / 248) * r.height });
  const fire = (type, id, gx, gy) => h.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', bubbles: true, cancelable: true, ...at(gx, gy) }));
  const btn = (id) => P.input.buttons.find((b) => b.id === id);
  fire('pointerdown', 11, 60, 186); fire('pointermove', 11, 95, 186);
  fire('pointerdown', 12, btn('fire').x, btn('fire').y);
  await new Promise((res) => setTimeout(res, 800));
  const out = { fx: P.world.flight.fwd.x, shots: P.world.stats.shots, dev: P.input.device };
  fire('pointerup', 11, 95, 186); fire('pointerup', 12, btn('fire').x, btn('fire').y);
  fire('pointerdown', 14, btn('brake').x, btn('brake').y); fire('pointerdown', 15, btn('bomb').x, btn('bomb').y);
  await new Promise((res) => setTimeout(res, 700));
  out.braking = P.world.flight.braking; out.sp = P.world.flight.speed; out.bombs = P.world.bombs;
  fire('pointerup', 14, btn('brake').x, btn('brake').y); fire('pointerup', 15, btn('bomb').x, btn('bomb').y);
  fire('pointerdown', 13, btn('pause').x, btn('pause').y); fire('pointerup', 13, btn('pause').x, btn('pause').y);
  await new Promise((res) => setTimeout(res, 200));
  out.paused = P.game.menu?.title === 'PAUSED';
  return out;
});
check('touch: stick moves and aims, FIRE fires, pause button pauses', touch.fx < -0.2 && touch.shots > 2 && touch.dev === 'touch' && touch.paused, JSON.stringify(touch));
check('touch: BRK brakes and BMB launches a plasma bomb', touch.braking && touch.sp < 60 && touch.bombs === 0, JSON.stringify({ braking: touch.braking, sp: touch.sp, bombs: touch.bombs }));

check('no runtime errors during the run', errors.length === 0, errors.join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
