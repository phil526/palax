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
const st = () => ev(() => { const w = window.__palax.world, f = w.flight; return { x: f.pos.x, y: f.pos.y, z: f.pos.z, sp: f.speed, roll: f.rollAngle, fy: f.fwd.y, fx: f.fwd.x, stalled: f.stalled, k: f.stallK, hp: w.hp, boost: f.boost }; });

// 2 steer and fly forward
await fresh();
let a = await st(); await ev(() => window.__palax.sim(1.5, { yaw: 1 })); let c = await st();
check('flies forward and yaw steers', c.z > a.z + 60 && c.fx < -0.5, `z ${a.z.toFixed(0)}>${c.z.toFixed(0)} fwd.x ${c.fx.toFixed(2)}`);
await fresh(); await ev(() => window.__palax.sim(0.8, { pitch: 1 })); c = await st();
check('pitch raises the nose', c.fy > 0.6, `fwd.y ${c.fy.toFixed(2)}`);

// 3 roll: ship and camera
await fresh();
const roll = await ev(() => { const P = window.__palax, w = P.world; w.flight.autoLevel = false; const seen = []; for (let i = 0; i < 40; i++) { P.sim(1 / 60, { roll: 1 }); P.game.chase.update(1 / 60, w.flight, null); seen.push(w.flight.rollAngle); } const camUp = new (P.game.cam.up.constructor)(0, 1, 0).applyQuaternion(P.game.chase.q); const full = seen.some((r) => r > 2.5) && seen.some((r) => r < -2.5); w.flight.autoLevel = true; return { full, lag: camUp.angleTo(w.flight.up) * 57.3, camUpY: camUp.y, shipUpY: w.flight.up.y, max: Math.max(...seen), min: Math.min(...seen) }; });
check('full 360 roll, and the camera rolls with the ship', roll.full && roll.lag < 30, JSON.stringify(roll));

// 4 dive gains speed
await fresh(); a = await st();
await ev(() => { const P = window.__palax; P.world.flight.pos.y = 480; P.sim(0.5, { pitch: -1 }); P.sim(1.6, {}); }); c = await st();
check('dives gain speed', c.sp > a.sp + 40, `${a.sp.toFixed(0)} > ${c.sp.toFixed(0)}`);
// 5 climb and turns lose speed
await fresh(); await ev(() => { const P = window.__palax; P.sim(0.7, { pitch: 1 }); P.sim(1.5, {}); }); c = await st();
check('climbs lose speed', c.sp < 85, `speed ${c.sp.toFixed(0)}`);
await fresh(); await ev(() => { const P = window.__palax; P.world.flight.pos.y = 500; P.sim(1.2, {}); }); a = await st(); await ev(() => window.__palax.sim(1.5, { yaw: 1 })); c = await st();
check('sharp turns lose speed', c.sp < a.sp - 12, `${a.sp.toFixed(0)} > ${c.sp.toFixed(0)}`);

// 6 stall and recovery
await fresh();
const stall = await ev(() => { const P = window.__palax, f = P.world.flight; f.pos.y = 520; P.sim(0.75, { pitch: 1 }); let t = 0, stalled = false, minK = 1, noseDrop = false; const fy0 = f.fwd.y; while (t < 6) { P.sim(0.1, { throttle: -1 }); t += 0.1; if (f.stalled) { stalled = true; minK = Math.min(minK, f.stallK); } if (stalled && f.fwd.y < fy0 - 0.5) noseDrop = true; if (stalled && noseDrop) break; } const spStall = f.speed; let rec = 0; while (rec < 6 && (f.stalled || f.speed < 70)) { P.sim(0.1, {}); rec += 0.1; } return { stalled, minK, noseDrop, spStall, rec, sp: f.speed }; });
check('stalls at low speed with reduced control and a dropping nose', stall.stalled && stall.minK < 0.8 && stall.noseDrop, JSON.stringify(stall));
check('recovers from the stall', stall.rec < 5.5 && stall.sp > 60, `recovered in ${stall.rec.toFixed(1)}s to ${stall.sp.toFixed(0)}`);

// 7 boost
await fresh(); await ev(() => { window.__palax.world.flight.pos.y = 500; window.__palax.sim(1, {}); }); a = await st();
const flame0 = await ev(() => window.__palax.world.rig.flameL.scale.z);
await ev(() => window.__palax.sim(1.6, { boost: true })); c = await st();
const flame1 = await ev(() => window.__palax.world.rig.flameL.scale.z);
check('boost raises speed, drains the tank and lengthens the exhaust', c.sp > a.sp + 70 && c.boost < 60 && flame1 > flame0 * 1.8, `${a.sp.toFixed(0)} > ${c.sp.toFixed(0)}, tank ${c.boost.toFixed(0)}, flame ${flame0.toFixed(1)} > ${flame1.toFixed(1)}`);

// 8 enemies move and attack; their fire hurts
await fresh();
const foe = await ev(() => { const P = window.__palax, w = P.world; P.sim(2.6, {}); const r = w.enemies.filter((e) => e.kind === 'razorwing'); const p0 = r.map((e) => e.pos.clone()); let shots = 0, t = 0; const states = new Set(); while (t < 25 && w.playerAlive) { P.sim(0.1, {}); t += 0.1; shots = Math.max(shots, w.bolts.filter((b) => b.active && b.owner === 1).length); r.forEach((e) => states.add(e.state)); if (w.hp < 100 && states.size >= 3) break; } return { n: r.length, moved: r.map((e, i) => e.pos.distanceTo(p0[i])), shots, hp: w.hp, states: [...states], t }; });
check('Razorwings spawn, move through several states and fire', foe.n === 2 && foe.moved.every((m) => m > 100) && foe.shots > 0 && foe.states.length >= 3, JSON.stringify(foe));
check('enemy fire damages the player', foe.hp < 100, `armour ${foe.hp}`);

// 9 cannons hit
await fresh();
const gun = await ev(() => { const P = window.__palax, w = P.world; w.warp(2); P.sim(0.1, {}); const f = w.flight; const e = w.enemies.find((q) => q.kind === 'turret'); f.pos.set(e.pos.x, e.pos.y, e.pos.z - 300); w.god = true; const hp0 = e.hp; P.sim(1.2, { fire: true }); return { hp0, hp: e.hp, shots: w.stats.shots, hits: w.stats.hits }; });
check('cannon bolts hit and damage enemies', gun.hp < gun.hp0 && gun.hits > 0, JSON.stringify(gun));

// 10 lock-on and missile
await fresh();
const lock = await ev(() => { const P = window.__palax, w = P.world; w.warp(2); P.sim(0.1, {}); const f = w.flight; const e = w.enemies.find((q) => q.kind === 'turret'); w.god = true; f.pos.set(e.pos.x, e.pos.y, e.pos.z - 345); P.sim(0.4, {}); const early = w.locked; P.sim(0.7, {}); const locked = w.locked && w.lockTarget === e; const hp0 = e.hp; P.sim(1 / 60, { missile: true }); const launched = w.missiles.some((m) => m.active && m.owner === 0); P.sim(2, { throttle: -1 }); return { early, locked, launched, hp0, hp: e.hp, cd: w.missileCd }; });
check('lock-on needs time in the cone, then confirms', !lock.early && lock.locked, JSON.stringify(lock));
check('missile launches on lock, homes and does 40 damage', lock.launched && lock.hp <= lock.hp0 - 40, `hp ${lock.hp0} > ${lock.hp}`);
await fresh();
const nolock = await ev(() => { const P = window.__palax, w = P.world; P.sim(0.2, {}); P.sim(1 / 60, { missile: true }); return { fired: w.missiles.some((m) => m.active), note: w.notice }; });
check('missile refuses to fire without a lock', !nolock.fired && nolock.note === 'NO LOCK', JSON.stringify(nolock));

// 11 canyon collision
await fresh();
const hit = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.warp(1); P.sim(0.2, {}); P.sim(0.5, { yaw: 1 }); let t = 0; while (t < 5 && w.hp === 100) { P.sim(0.05, {}); t += 0.05; } const under = f.pos.y < w.ground(f.pos.x, f.pos.z); return { hp: w.hp, t, under, alive: w.playerAlive, sp: f.speed }; });
check('flying into the canyon wall damages and deflects the ship', hit.hp < 100 && !hit.under, JSON.stringify(hit));
await fresh();
const struct = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; w.warp(2); P.sim(0.1, {}); f.pos.set(120, 116, 2600); f.q.set(0, 0, 0, 1); let t = 0; while (t < 4 && w.hp === 100) { P.sim(0.05, {}); t += 0.05; } return { hp: w.hp, z: f.pos.z }; });
check('the bridge deck is solid', struct.hp < 100, JSON.stringify(struct));

// 12 death and game over
await fresh();
await ev(() => { const P = window.__palax, w = P.world; w.damagePlayer(150); P.sim(3, {}); P.game.frozen = false; });
await p.waitForTimeout(500);
const over = await ev(() => ({ title: window.__palax.game.menu?.title, items: window.__palax.game.menu?.items.map((i) => i.label()) }));
check('destruction leads to the MISSION FAILED screen', over.title === 'MISSION FAILED', JSON.stringify(over));
await p.keyboard.press('Enter'); await p.waitForTimeout(300);
const re = await ev(() => { const w = window.__palax.world; return { hp: w.hp, alive: w.playerAlive, z: w.flight.pos.z, menu: !!window.__palax.game.menu }; });
check('restart gives a fresh ship at the start', re.hp === 100 && re.alive && re.z < 100 && !re.menu, JSON.stringify(re));

// 13 pause menu
await p.keyboard.press('Escape'); await p.waitForTimeout(250);
const pz = await ev(() => ({ title: window.__palax.game.menu?.title, items: window.__palax.game.menu?.items.map((i) => i.label()) }));
check('Esc opens the pause menu', pz.title === 'PAUSED' && pz.items.includes('RESUME') && pz.items.includes('EXIT TO MENU'), JSON.stringify(pz));
await p.keyboard.press('Escape'); await p.waitForTimeout(250);
check('Esc again resumes', await ev(() => window.__palax.game.running));

// 14 boss: turrets, core, completion
await fresh();
const boss = await ev(() => { const P = window.__palax, w = P.world; w.warp(5); w.god = true; P.sim(2.5, {}); const active = w.boss.state; const coreBefore = w.boss.core.targetable; w.boss.core.hit(50, w.boss.core.pos); const shielded = w.boss.core.hp; for (const t of w.boss.turrets) t.hit(999, t.pos); P.sim(2.4, { throttle: -1 }); const exposed = w.boss.state; return { active, coreBefore, shielded, exposed, max: w.boss.core.maxHp }; });
check('the core is armoured until both turrets are destroyed', boss.active === 'turrets' && !boss.coreBefore && boss.shielded === boss.max && boss.exposed === 'core', JSON.stringify(boss));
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
check('mouse steers and left click fires', mouse.fx < fx0 - 0.2 && mouse.shots > 2, JSON.stringify(mouse));
await ev(() => { const P = window.__palax; P.input.centreCursor(); P.game.startMission(false); P.world.god = true;
  const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  window.__pad = pad; navigator.getGamepads = () => [pad]; });
await ev(() => { window.__pad.axes[0] = -1; });
await p.waitForTimeout(700);
const padFx = await ev(() => { window.__pad.axes[0] = 0; window.__pad.axes[2] = 1; window.__pad.buttons[7] = { pressed: true, value: 1 }; window.__pad.buttons[5] = { pressed: true, value: 1 }; return window.__palax.world.flight.fwd.x; });
await p.waitForTimeout(600);
const pad = await ev((padFx) => { const w = window.__palax.world; const r = { fx: padFx, shots: w.stats.shots, boosting: w.flight.boosting, roll: w.flight.rollRate, dev: window.__palax.input.device }; window.__pad.axes[0] = 0; window.__pad.axes[2] = 0; window.__pad.buttons[7] = { pressed: false, value: 0 }; window.__pad.buttons[5] = { pressed: false, value: 0 }; window.__pad.buttons[9] = { pressed: true, value: 1 }; return r; }, padFx);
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
check('controller: stick steers, right stick rolls, RT fires, RB boosts', pad.fx > 0.2 && pad.shots > 2 && pad.boosting && pad.roll > 100 && pad.dev === 'pad', JSON.stringify(pad));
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
  fire('pointerdown', 13, btn('pause').x, btn('pause').y); fire('pointerup', 13, btn('pause').x, btn('pause').y);
  await new Promise((res) => setTimeout(res, 200));
  out.paused = P.game.menu?.title === 'PAUSED';
  return out;
});
check('touch: stick steers, FIRE fires, pause button pauses', touch.fx < -0.2 && touch.shots > 2 && touch.dev === 'touch' && touch.paused, JSON.stringify(touch));

check('no runtime errors during the run', errors.length === 0, errors.join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
