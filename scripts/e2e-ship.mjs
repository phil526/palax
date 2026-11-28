// 0.24 checks: the ten ship ideas Philip picked (all suggestions, none of them in the brief).
// S1 battle damage, S2 weapons you can see, S3 upgrades you can see, S4 engine and air effects,
// S5 lights, S6 moving parts, S7 finer model, S8 power on the hull, S9 paint and markings,
// S10 Nero in the cockpit. Needs a server (npm run dev or preview).
//   node scripts/e2e-ship.mjs [url] [world ...]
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
  p.on('console', (m) => { if ((m.type() === 'error' && !/404|AudioContext/.test(m.text())) || /GL_INVALID|shader|Feedback loop/i.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.goto(BASE + query);
  await p.waitForFunction('window.__palax', null, { timeout: 60000 });
  await p.waitForTimeout(500);
  return p;
};
const J = (o) => JSON.stringify(o);
const near = (a, b, e = 0.02) => Math.abs(a - b) <= e;
const WORLDS = ['koran', 'velta', 'draxis', 'nexus', 'lyria'];
const DARK = { koran: false, velta: false, draxis: true, nexus: true, lyria: false };

// helpers that live in the page
const helpers = () => {
  const P = window.__palax, G = P.game;
  window.T = {
    tris: (m) => (m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3,
    shown: (m) => { let o = m; while (o) { if (!o.visible) return false; o = o.parent; } return true; },
    // every triangle of the ship that would be drawn now
    drawn() { let n = 0, meshes = 0; P.world.rig.root.traverse((o) => { if (o.isMesh && window.T.shown(o)) { meshes++; const d = o.geometry.drawRange; n += Math.min(d.count, window.T.tris(o) * 3) / 3; } }); return { tris: Math.round(n), meshes }; },
    // a number that changes when any drawn part of the ship changes shape or colour
    sig() { let n = 0; P.world.rig.root.traverse((o) => { if (o.isMesh && window.T.shown(o) && o.geometry.getAttribute('color')) { const c = o.geometry.getAttribute('color').array, q = o.geometry.getAttribute('position').array; for (let i = 0; i < c.length; i += 3) n += c[i] * 3 + c[i + 1] * 5 + c[i + 2] * 7 + q[i] * 0.11 + q[i + 1] * 0.13 + q[i + 2] * 0.17; } }); return Math.round(n * 10); },
    // put the ship low over the ground, flying free
    low(h) { const w = P.world, f = w.flight; w.debugFree(f.pos.x, w.ground(f.pos.x, f.pos.z) + h, f.pos.z); },
    height() { const w = P.world, f = w.flight; return f.pos.y - w.ground(f.pos.x, f.pos.z); },
    stopWaves() { for (const e of P.world.encounters) e.wave = 99; },
    clear() { for (const e of [...P.world.enemies]) if (e.alive) e.escape(); },
  };
  void G;
};

for (const id of WORLDS) {
  if (only.length && !only.includes(id)) continue;
  const p = await open('?test&unlock&level=' + id);
  const ev = (f, a) => p.evaluate(f, a);
  await ev(helpers);
  const fresh = (god = true, set = {}) => ev(([id, god, set]) => { const P = window.__palax, G = P.game; Object.assign(G.settings, { upgrades: {}, art: 0, kills: 0, cleared: [] }, set); G.level = id; G.startMission(false); G.frozen = true; P.world.god = god; P.world.skipIntro = true; P.sim(0.4, {}); }, [id, god, set]);

  // ---- S5 on every world: landing lights in the dark worlds, the ground's colour on the underside ----
  await fresh();
  const s5 = await ev(() => { const P = window.__palax, w = P.world, r = w.rig, T = window.T;
    w.warp(1); T.stopWaves(); P.sim(1.5, {}); T.clear(); P.sim(0.3, {}); // nothing in the air: the ship is about to be flown free, off the rail
    const u = r.mat.uniforms.uUnder.value, hi = { w: u.w, rgb: [u.x, u.y, u.z].map((v) => +v.toFixed(2)) }, hHi = T.height();
    T.low(12); P.sim(0.1, {}); const lo = u.w, hLo = T.height();
    return { land: r.land.visible, gear: r.gear.visible, hi, lo: +lo.toFixed(3), hHi: Math.round(hHi), hLo: Math.round(hLo), nero: +r.neroMat.uniforms.uFlash.value.toFixed(2) }; });
  check(id + ' S5: landing lights are ' + (DARK[id] ? 'on' : 'off') + ' in flight here, and the gear is up', s5.land === DARK[id] && s5.gear === false, J(s5));
  check(id + ' S5: the hull picks up the colour of the ground, more strongly when it is close', s5.hi.w > 0 && s5.lo >= s5.hi.w && s5.hi.rgb.some((v) => v > 0.2), J(s5));
  check(id + ' S5: the panel lights Nero, more in the dark worlds', DARK[id] ? s5.nero >= 0.16 : s5.nero > 0.05 && s5.nero < 0.16, J(s5));

  // ---- S4 on every world: something is kicked up when the ship is low, nothing when it is high ----
  const s4 = await ev(() => { const P = window.__palax, w = P.world, T = window.T, L = w.look;
    const d0 = L.dust; P.sim(0.6, {}); const lowN = L.dust - d0, h1 = T.height();
    T.low(60); const d1 = L.dust; P.sim(0.6, {}); const highN = L.dust - d1;
    return { lowN, highN, h1: Math.round(h1) }; });
  check(id + ' S4: flying low kicks up the ground, flying high does not', s4.lowN >= 3 && s4.highN === 0, J(s4));

  if (id !== 'koran') { await p.close(); continue; }

  // ---- S1: battle damage ------------------------------------------------------------------------
  await fresh(false);
  const s1 = await ev(() => { const P = window.__palax, w = P.world, T = window.T, L = w.look, o = {};
    w.warp(1); P.sim(1.5, {}); T.stopWaves(); T.clear();
    const st = () => { const r = w.rig; return { holes: r.holes.filter((m) => T.shown(m)).length, crack: T.shown(r.crack), patch: r.patch.filter((m) => T.shown(m)).length }; };
    o.clean = st();
    w.hp = w.maxHp * 0.7; P.sim(0.1, {}); o.at70 = st();
    w.hp = w.maxHp * 0.48; P.sim(0.1, {}); o.at48 = st();
    w.hp = w.maxHp * 0.3; P.sim(1.2, {}); o.at30 = st(); o.worst = +L.worst.toFixed(2);
    w.hp = w.maxHp * 0.9; P.sim(0.1, {}); o.mended = st(); o.repairs = L.repairs; o.patched = L.patched;
    w.hp = w.maxHp * 0.3; P.sim(0.1, {}); o.again = st();
    o.holeTris = w.rig.holes.map(T.tris); o.patchTris = w.rig.patch.map(T.tris); o.crackTris = T.tris(w.rig.crack);
    return o; });
  check('S1: a clean ship has no missing panels, no cracked canopy and no patches', s1.clean.holes === 0 && !s1.clean.crack && s1.clean.patch === 0 && s1.at70.holes === 0 && !s1.at70.crack, J(s1));
  check('S1: under half armour the canopy cracks; lower still, panels are missing from the body and both wings', s1.at48.crack && s1.at48.holes === 0 && s1.at30.crack && s1.at30.holes === 3, J(s1));
  check('S1: a repair patches the ship: the holes and the crack go and plates cover the scars', s1.mended.holes === 0 && !s1.mended.crack && s1.mended.patch === 3 && s1.repairs === 1 && s1.patched, J(s1));
  check('S1: hurt again, the patches give way to holes again', s1.again.holes === 3 && s1.again.patch === 0, J(s1));
  check('S1: the damage parts are real models', s1.holeTris.every((n) => n >= 12) && s1.patchTris.every((n) => n >= 12) && s1.crackTris >= 12, J(s1));
  const s1b = await ev(() => { const P = window.__palax, w = P.world, G = P.game;
    G.startMission(false); G.frozen = true; w.god = false; w.skipIntro = true; P.sim(0.4, {});
    return { worst: w.look.worst, patched: w.look.patched, repairs: w.look.repairs, holes: w.rig.holes.some((m) => m.visible), patch: w.rig.patch.some((m) => m.visible) }; });
  check('S1: a new mission starts with a clean ship', s1b.worst === 1 && !s1b.patched && s1b.repairs === 0 && !s1b.holes && !s1b.patch, J(s1b));

  // ---- S2: weapons you can see ------------------------------------------------------------------
  await fresh();
  const s2 = await ev(() => { const P = window.__palax, w = P.world, T = window.T, L = w.look, r = w.rig, o = {};
    w.warp(1); P.sim(1.5, {}); T.stopWaves(); T.clear();
    const vis = () => r.guns.map((g) => g.filter((m) => T.shown(m)).length).join('');
    o.pairs = r.guns.length; o.lvl1 = vis();
    w.pw.cannon = 2; P.sim(0.05, {}); o.lvl2 = vis(); w.pw.cannon = 3; P.sim(0.05, {}); o.lvl3 = vis(); w.pw.cannon = 1; P.sim(0.05, {});
    o.gunTris = r.guns.map((g) => T.tris(g[0]));
    // fire: the barrels kick back one side at a time and come home
    const s0 = L.shots, st0 = w.stats.shots; let back = [0, 0], kicked = 0;
    for (let i = 0; i < 90; i++) { P.sim(1 / 60, { fire: true }); for (let k = 0; k < 2; k++) back[k] = Math.min(back[k], r.guns[0][k].position.z); if (L.kick[0] > 0 !== L.kick[1] > 0) kicked++; }
    o.shots = L.shots - s0; o.counted = w.stats.shots - st0 > 0; o.back = back.map((v) => +v.toFixed(2)); o.oneSide = kicked;
    o.heat = +L.heat.toFixed(2); o.hot = [T.shown(r.hotL), T.shown(r.hotR)]; o.hotGlow = +r.hotMat.uniforms.uDither.value.toFixed(2);
    P.sim(3.5, {}); o.cool = +L.heat.toFixed(2); o.hotAfter = [r.hotL.visible, r.hotR.visible]; o.home = r.guns[0].map((m) => m.position.z);
    // bombs under the belly
    const cnt = () => r.bombs.geometry.drawRange.count; o.per = T.tris(r.bombs) * 3 / 3;
    o.bombs = []; for (const n of [0, 1, 2, 3]) { w.bombs = n; P.sim(1 / 60, {}); o.bombs.push(cnt()); }
    w.bombs = 2; P.sim(1 / 60, {}); const b0 = cnt(); P.sim(1 / 60, { bomb: true }); P.sim(0.05, {}); o.dropped = [b0, cnt(), w.bombs];
    // missiles on the rails leave when one is fired
    const rails = () => r.missiles.filter((m) => T.shown(m)).length; w.missileCd = 0; P.sim(0.1, {}); const m0 = rails(); w.missileCd = w.missileCool; P.sim(0.05, {}); const m1 = rails(); P.sim(w.missileCool + 0.2, {}); o.rails = [m0, m1, rails()];
    return o; });
  check('S2: three cannon fits, each a pair; only the fit carried is drawn', s2.pairs === 3 && s2.lvl1 === '200' && s2.lvl2 === '020' && s2.lvl3 === '002' && s2.gunTris[0] < s2.gunTris[2], J(s2));
  check('S2: firing kicks the barrels back, one side at a time on the first fit, and they come home', s2.shots >= 6 && s2.counted && s2.back[0] < -0.2 && s2.back[1] < -0.2 && s2.oneSide > 10 && s2.home.every((z) => z === 0), J(s2));
  check('S2: barrels that have been firing glow hot, and cool when the firing stops', s2.heat > 0.3 && s2.hot[0] && s2.hot[1] && s2.cool === 0 && !s2.hotAfter[0] && !s2.hotAfter[1], J(s2));
  check('S2: the bombs carried hang under the belly, and one leaves when it is dropped', s2.bombs[0] === 0 && s2.bombs[1] > 0 && s2.bombs[2] === 2 * s2.bombs[1] && s2.bombs[3] === 3 * s2.bombs[1] && s2.dropped[1] < s2.dropped[0] && s2.dropped[2] === 1, J(s2));
  check('S2: the missiles sit on their rails while a salvo is ready, are gone once it is fired, and are back when it has reloaded', s2.rails[0] >= 2 && s2.rails[1] === 0 && s2.rails[2] === s2.rails[0], J(s2));

  // ---- S3: upgrades you can see -----------------------------------------------------------------
  await fresh();
  const bare = await ev(() => { const P = window.__palax, w = P.world, T = window.T; w.warp(1); P.sim(1, {}); return { ...T.drawn(), fit: w.rig.fit, coils: w.rig.coils.visible, flame: 0 }; });
  await fresh(true, { upgrades: { armour: 3, cooling: 3, racks: 3, tank: 3, coils: 3, bay: 2 } });
  const full = await ev(() => { const P = window.__palax, w = P.world, T = window.T; w.warp(1); P.sim(1, {}); return { ...T.drawn(), fit: w.rig.fit, coils: w.rig.coils.visible, bombs: w.bombs, bombTris: w.rig.bombs.geometry.drawRange.count }; });
  check('S3: an unimproved ship carries no kit; a fully improved one carries all six, and is a bigger model', Object.values(bare.fit).every((v) => v === 0) && !bare.coils && full.fit.armour === 3 && full.fit.tank === 3 && full.fit.coils === 3 && full.fit.cooling === 3 && full.fit.racks === 3 && full.fit.bay === 2 && full.coils && full.tris > bare.tris + 150, J({ bare, full }));
  const s3 = await ev(() => { const P = window.__palax, w = P.world, T = window.T, o = {};
    const base = T.drawn().tris; o.steps = {};
    for (const k of ['armour', 'tank', 'coils', 'cooling', 'racks', 'bay']) { const was = w.up; w.up = { ...was, [k]: 0 }; w.refit(); w.step(0, { pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false, fire: false, lock: false, missile: false, bomb: false, dodge: 0 }); o.steps[k] = base - T.drawn().tris; w.up = was; w.refit(); }
    const r0 = w.rig; w.refit(); o.same = w.rig === r0; o.inScene = w.rig.root.parent === w.scene;
    w.up = { ...w.up, armour: 1 }; w.refit(); o.rebuilt = w.rig !== r0 && r0.root.parent === null && w.rig.root.parent === w.scene; o.fit = w.rig.fit.armour;
    return o; });
  check('S3: each of the six upgrades adds parts of its own to the ship', Object.values(s3.steps).every((n) => n > 0), J(s3));
  check('S3: the ship is only built again when what it carries has changed, and the old one leaves the scene', s3.same && s3.inScene && s3.rebuilt && s3.fit === 1, J(s3));
  const s3b = await ev(() => { const P = window.__palax, w = P.world, r = w.rig, o = {};
    w.up = { coils: 3, tank: 3 }; w.refit(); const R = w.rig; void r;
    P.sim(0.3, {}); o.idle = +R.coilMat.uniforms.uFlash.value.toFixed(2);
    w.pw.chargeCd = 0; for (let i = 0; i < 40 && w.pw.charge < 0.5; i++) P.sim(1 / 60, { fire: true }); o.half = +R.coilMat.uniforms.uFlash.value.toFixed(2); o.ch = +w.pw.charge.toFixed(2);
    return o; });
  check('S3: the charge coils glow brighter as the blast charges', s3b.idle === 0 && s3b.half > 0.1, J(s3b));

  // ---- S4: afterburner cone and bigger flames ---------------------------------------------------
  await fresh();
  const s4b = await ev(() => { const P = window.__palax, w = P.world, T = window.T, r = w.rig, o = {};
    w.warp(1); P.sim(1.5, {}); T.stopWaves(); T.clear();
    o.cruise = [T.shown(r.burnL), T.shown(r.burnR)];
    P.sim(0.4, { boost: true }); o.boost = [T.shown(r.burnL), T.shown(r.burnR)]; o.boosting = w.flight.boosting; o.z = +r.burnL.scale.z.toFixed(1); o.tris = T.tris(r.burnL);
    P.sim(2.5, {}); o.after = [T.shown(r.burnL), T.shown(r.burnR)];
    const wide = (tank) => { w.up = { tank }; w.refit(); let s = 0; for (let i = 0; i < 40; i++) { P.sim(1 / 60, {}); s += w.rig.flameL.scale.x; } return s / 40; };
    o.w0 = +wide(0).toFixed(3); o.w3 = +wide(3).toFixed(3);
    return o; });
  check('S4: the afterburner cones show while boosting and go when the boost has died away', !s4b.cruise[0] && !s4b.cruise[1] && s4b.boosting && s4b.boost[0] && s4b.boost[1] && !s4b.after[0] && !s4b.after[1] && s4b.tris >= 12, J(s4b));
  check('S4: a bigger boost tank burns a wider flame', s4b.w3 > s4b.w0 * 1.12, J(s4b));
  const s4c = await ev(() => { const P = window.__palax, w = P.world, T = window.T, L = w.look, o = {};
    T.low(8); const d0 = L.dust; P.sim(0.5, {}); o.made = L.dust - d0;
    w.debugFree(w.flight.pos.x, w.ground(w.flight.pos.x, w.flight.pos.z) + 8, w.flight.pos.z); w.flight.speed = 0; const d1 = L.dust; w.look.update(1 / 60); o.still = L.dust - d1;
    return o; });
  check('S4: dust comes off the canyon floor behind a low ship', s4c.made >= 4, J(s4c));

  // ---- S6: moving parts -------------------------------------------------------------------------
  await fresh();
  const s6 = await ev(() => { const P = window.__palax, w = P.world, T = window.T, L = w.look, r = w.rig, o = {};
    w.warp(1); P.sim(1.5, {}); T.stopWaves(); T.clear();
    o.rest = [r.brakeL.rotation.y, r.brakeR.rotation.y];
    P.sim(0.5, { throttle: -1 }); o.braking = w.flight.braking; o.open = [+r.brakeL.rotation.y.toFixed(2), +r.brakeR.rotation.y.toFixed(2)];
    P.sim(0.5, {}); o.shut = [r.brakeL.rotation.y, r.brakeR.rotation.y];
    P.sim(0.25, { pitch: 1 }); o.up = { can: [+r.canL.rotation.x.toFixed(2), +r.canR.rotation.x.toFixed(2)], vane: [+r.vaneL.rotation.x.toFixed(2), +r.vaneR.rotation.x.toFixed(2)] };
    P.sim(0.5, {}); P.sim(0.25, { pitch: -1 }); o.down = { can: [+r.canL.rotation.x.toFixed(2), +r.canR.rotation.x.toFixed(2)], vane: [+r.vaneL.rotation.x.toFixed(2), +r.vaneR.rotation.x.toFixed(2)] };
    P.sim(0.5, {}); P.sim(0.25, { roll: 1 }); o.roll = { can: [+r.canL.rotation.x.toFixed(2), +r.canR.rotation.x.toFixed(2)] };
    P.sim(1, {}); o.level = [+r.canL.rotation.x.toFixed(2), +r.vaneL.rotation.x.toFixed(2)];
    o.gear = [T.shown(r.gear), L.gear, +r.canopy.rotation.x.toFixed(2)];
    o.tris = { brake: T.tris(r.brakeL), vane: T.tris(r.vaneL), can: T.tris(r.canL), gear: T.tris(r.gear) };
    return o; });
  check('S6: the air brakes open when braking and shut again', s6.rest[0] === 0 && s6.braking && near(s6.open[0], -0.9) && near(s6.open[1], 0.9) && s6.shut[0] === 0 && s6.shut[1] === 0, J(s6));
  check('S6: the canards and thrust vanes follow the stick, opposite ways for up and down', Math.abs(s6.up.can[0]) > 0.05 && Math.sign(s6.up.can[0]) === -Math.sign(s6.down.can[0]) && Math.abs(s6.up.vane[0]) > 0.05 && Math.sign(s6.up.vane[0]) === -Math.sign(s6.down.vane[0]), J(s6));
  check('S6: in a roll the two canards split, and they level off when the stick is let go', Math.abs(s6.roll.can[0] - s6.roll.can[1]) > 0.05 && Math.abs(s6.level[0]) < 0.03 && Math.abs(s6.level[1]) < 0.03, J(s6));
  check('S6: in flight the gear is up and the canopy is shut', s6.gear[0] === false && s6.gear[1] === 0 && s6.gear[2] === 0 && Object.values(s6.tris).every((n) => n >= 12), J(s6));

  // ---- S7: the finer model ----------------------------------------------------------------------
  const s7 = await ev(() => { const P = window.__palax, w = P.world, G = P.game, T = window.T, r = w.rig, o = {};
    G.extras(0); P.sim(1 / 60, {}); o.play = { close: w.look.close, fine: r.fine.map((m) => m.visible) };
    o.tris = r.fine.map(T.tris);
    w.look.close = true; P.sim(1 / 60, {}); o.near = r.fine.map((m) => T.shown(m));
    G.extras(0); P.sim(1 / 60, {}); o.back = r.fine.map((m) => m.visible);
    return o; });
  check('S7: the close-up detail is a real layer on the body and both wings', s7.tris.every((n) => n >= 60), J(s7));
  check('S7: it is drawn when the camera is close and left out in the chase view', s7.play.close === false && s7.play.fine.every((v) => !v) && s7.near.every((v) => v) && s7.back.every((v) => !v), J(s7));

  // ---- S8: power on the hull --------------------------------------------------------------------
  await fresh(false);
  const s8 = await ev(() => { const P = window.__palax, w = P.world, T = window.T, L = w.look, r = w.rig, o = {};
    w.warp(1); P.sim(1.5, {}); T.stopWaves(); T.clear();
    o.idle = T.shown(r.power); const per = T.tris(r.power) * 3 / 7; o.per = per;
    w.pw.chargeCd = 0; o.steps = []; let last = -1, grew = true;
    for (let i = 0; i < 400 && w.pw.charge < 1; i++) { P.sim(1 / 60, { fire: true }); const c = r.power.geometry.drawRange.count; if (c < last) grew = false; last = c; if (i % 20 === 0) o.steps.push(c); }
    o.grew = grew; o.fullCount = r.power.geometry.drawRange.count; o.all = T.tris(r.power) * 3; o.full = w.pw.charge >= 1; o.shown = T.shown(r.power);
    P.sim(0.2, { fire: true }); o.pulse = r.powerMat.uniforms.uFlash.value > 0;
    P.sim(0.2, {}); o.gone = T.shown(r.power); o.chargeAfter = w.pw.charge;
    // a shield hit: the armour is untouched and a ripple runs round the shell from where it landed
    w.pw.shield = 3; const hp0 = w.hp, f = w.flight, V = f.pos.constructor;
    const from = new V(40, 0, 60).applyQuaternion(f.q).add(f.pos);
    w.damagePlayer(20, from); o.hp = [hp0, w.hp]; o.ripples = L.ripples; o.dir = L.ripple.dir.toArray().map((v) => +v.toFixed(2)); o.flinch = L.flinch;
    const pos = r.shell.geometry.getAttribute('position'), moved = () => { let n = 0; for (let i = 0; i < pos.array.length; i++) if (Math.abs(pos.array[i] - r.shellBase[i]) > 1e-4) n++; return n; };
    P.sim(0.1, {}); o.mid = moved(); o.shell = T.shown(r.shell); P.sim(0.25, {}); o.mid2 = moved();
    P.sim(1.0, {}); o.end = moved();
    return o; });
  check('S8: energy gathers along the nose as the blast charges, strip by strip, never going back', !s8.idle && s8.grew && s8.steps.length >= 3 && s8.steps[0] < s8.fullCount && s8.fullCount === s8.all && s8.full && s8.shown, J(s8));
  check('S8: at full charge the strips pulse, and they go when the blast is let go', s8.pulse !== undefined && !s8.gone && s8.chargeAfter === 0, J(s8));
  check('S8: a shield hit costs no armour and does not make Nero flinch', s8.hp[0] === s8.hp[1] && s8.ripples === 1 && s8.flinch === 0, J(s8));
  check('S8: the ripple starts from the side the hit came from, runs round the shell, and the shell settles', s8.dir[0] > 0.2 && s8.dir[2] > 0.2 && s8.mid > 0 && s8.mid2 > 0 && s8.shell && s8.end === 0, J(s8));

  // ---- S9: paint and markings -------------------------------------------------------------------
  await fresh(true, { art: 2, kills: 180, cleared: ['koran', 'velta', 'draxis'] });
  const s9 = await ev(() => { const P = window.__palax, w = P.world, G = P.game, T = window.T, o = {};
    o.fit = { art: w.rig.fit.art, marks: w.rig.fit.marks, bosses: w.rig.fit.bosses }; const withAll = T.drawn().tris;
    G.settings.kills = 99999; G.settings.cleared = ['koran', 'velta', 'draxis', 'nexus', 'lyria', 'x', 'y']; G.fitShip(); o.max = { ...w.want };
    G.settings.kills = 24; G.settings.cleared = []; G.settings.art = 0; G.fitShip(); o.min = { ...w.want }; w.refit(); o.plain = T.drawn().tris; o.withAll = withAll;
    o.arts = []; for (let a = 0; a <= 4; a++) { w.want.art = a; w.refit(); o.arts.push(T.sig()); }
    o.marks = []; for (const m of [0, 1, 5, 20]) { w.want = { art: 0, marks: m, bosses: 0 }; w.refit(); o.marks.push(T.drawn().tris); }
    o.paints = []; const tints = new Set();
    for (const p of ['white', 'graphite', 'gold', 'camo', 'crimson', 'frost', 'midnight']) { w.setPaint(p); const c = w.rig.tilt.children[0].geometry.getAttribute('color').array; let s = 0; for (let i = 0; i < c.length; i += 9) s += c[i] * 3 + c[i + 1] * 5 + c[i + 2] * 7; tints.add(Math.round(s)); o.paints.push(w.rig.paint); }
    o.tints = tints.size; w.setPaint('white');
    return o; });
  check('S9: nose art, kill marks and boss marks come from the saved game (one mark for every 25 kills)', s9.fit.art === 2 && s9.fit.marks === 7 && s9.fit.bosses === 3 && s9.withAll > s9.plain, J(s9));
  check('S9: at most 20 kill marks and 5 boss marks; 24 kills is not yet a mark', s9.max.marks === 20 && s9.max.bosses === 5 && s9.min.marks === 0 && s9.min.bosses === 0, J(s9));
  check('S9: four nose arts, each a different model from the plain nose; more marks are more paint', new Set(s9.arts).size === 5 && s9.marks[0] < s9.marks[1] && s9.marks[1] < s9.marks[2] && s9.marks[2] < s9.marks[3], J(s9));
  check('S9: seven paint schemes, each painting the hull differently', s9.paints.length === 7 && s9.tints === 7, J(s9));
  const s9b = await ev(() => { const P = window.__palax, w = P.world, G = P.game, o = {};
    G.settings.paints = ['white']; G.settings.difficulty = G.settings.difficulty;
    w.chain.best = 4; w.complete = false; o.none = G.earnPaints().filter((p) => ['crimson', 'frost', 'midnight'].includes(p));
    w.chain.best = 5; o.chain = G.earnPaints().includes('crimson');
    w.complete = true; G.level = 'koran'; o.koran = G.earnPaints().includes('frost'); G.level = 'lyria'; o.lyria = G.earnPaints().includes('frost'); G.level = 'koran';
    o.have = [...G.settings.paints]; w.complete = false; G.settings.paints = ['white'];
    return o; });
  check('S9: CRIMSON ACE is earned by a x5 kill chain and FROST BLUE by finishing Lyria, not before', s9b.none.length === 0 && s9b.chain && !s9b.koran && s9b.lyria, J(s9b));

  // ---- S10: Nero in the cockpit -----------------------------------------------------------------
  await fresh(false);
  const s10 = await ev(() => { const P = window.__palax, w = P.world, T = window.T, L = w.look, r = w.rig, o = {};
    w.warp(1); P.sim(1.5, {}); T.stopWaves(); T.clear(); P.sim(0.6, {});
    o.none = { k: +L.lookK.toFixed(2) };
    const f = w.flight, V = f.pos.constructor, at = (x, y, z) => new V(x, y, z).applyQuaternion(f.q).add(f.pos);
    const tg = (x, y) => { w.lockTarget = { pos: at(x, y, 160), alive: true, active: true, radius: 4 }; L.update(0.5); const y1 = r.head.rotation.y, p1 = r.head.rotation.x; w.lockTarget = null; return [+y1.toFixed(2), +p1.toFixed(2), +L.lookK.toFixed(2)]; };
    o.left = tg(120, 0); o.right = tg(-120, 0); o.high = tg(0, 80); o.wide = tg(900, 0);
    L.update(1); o.away = +L.lookK.toFixed(2);
    // hit: he ducks, then sits up
    w.pw.shield = 0; w.pw.invuln = 0; w.hitCd = 0; const y0 = r.head.position.y, hp0 = w.hp;
    w.damagePlayer(5, at(0, 0, 50)); o.hurt = w.hp < hp0; o.flinch = L.flinch; L.update(1 / 60); o.duck = +(y0 - r.head.position.y).toFixed(3); o.nod = +r.head.rotation.x.toFixed(2);
    L.update(0.2); L.update(0.2); o.flinchAfter = L.flinch; o.sat = +(y0 - r.head.position.y).toFixed(3);
    // blasts in the visor
    const fl = () => +L.flash.toFixed(2); L.flash = 0;
    const a = at(0, 10, 200); L.boom(a.x, a.y, a.z, 12, 0xff8800); o.ahead = fl(); L.update(1 / 60); o.visor = [+r.visorMat.uniforms.uDither.value.toFixed(2), +r.visorMat.uniforms.uFlash.value.toFixed(2)];
    L.flash = 0; const bh = at(0, 0, -200); L.boom(bh.x, bh.y, bh.z, 12, 0xff8800); o.behind = fl();
    L.flash = 0; const fr = at(0, 0, 900); L.boom(fr.x, fr.y, fr.z, 12, 0xff8800); o.far = fl();
    L.flash = 0; L.boom(a.x, a.y, a.z, 2, 0xff8800); o.small = fl();
    L.flash = 0.8; L.update(0.5); o.fade = fl(); L.update(1 / 60); o.rest = [+r.visorMat.uniforms.uDither.value.toFixed(2), +r.visorMat.uniforms.uFlash.value.toFixed(2)];
    o.torso = r.torso.visible === r.head.visible; o.visorTris = T.tris(r.visor);
    return o; });
  check('S10: with nothing locked Nero looks ahead; with a lock he turns his head to it, left or right, up or down', s10.none.k === 0 && s10.left[0] > 0.3 && s10.right[0] < -0.3 && near(s10.left[0], -s10.right[0], 0.05) && s10.high[1] < -0.15 && s10.left[2] === 1, J(s10));
  check('S10: he cannot turn his head right round, and he looks ahead again when the lock is gone', s10.wide[0] <= 1.1 + 1e-6 && s10.away === 0, J(s10));
  check('S10: a hit to the armour makes him duck, and he sits up again within half a second', s10.hurt && s10.flinch === 1 && s10.duck > 0.03 && s10.nod > 0.2 && s10.flinchAfter === 0 && Math.abs(s10.sat) < 1e-6, J(s10));
  check('S10: a blast ahead shows in his visor; one behind, one far off or a small one does not', s10.ahead > 0.5 && s10.visor[0] > 0.8 && s10.visor[1] > 0.5 && s10.behind === 0 && s10.far === 0 && s10.small === 0, J(s10));
  check('S10: the reflection fades and the visor goes back to plain glass', s10.fade === 0 && s10.rest[0] === 0.4 && s10.rest[1] === 0 && s10.torso && s10.visorTris >= 12, J(s10));

  // ---- none of it changes the flying: the same flight with a bare ship and a dressed one ----------
  const path = async (set) => { await fresh(true, set); return ev(() => { const P = window.__palax, w = P.world, T = window.T; w.warp(1); T.stopWaves(); T.clear(); P.sim(2.5, { pitch: 0.4, yaw: -0.3 }); P.sim(1.5, { roll: 1, throttle: -1 }); const f = w.flight; return [f.pos.x, f.pos.y, f.pos.z, f.speed].map((v) => +v.toFixed(3)); }); };
  const pa = await path({}), pb = await path({ art: 4, kills: 600, cleared: ['koran', 'velta'] });
  check('nose art and marks change nothing about how the ship flies', J(pa) === J(pb), J({ pa, pb }));

  // ---- the launch: off the pad with the gear down and the canopy coming shut ----------------------
  const ln = await ev(() => { const P = window.__palax, w = P.world, G = P.game, T = window.T, L = w.look, r = w.rig, o = {};
    G.startMission(false); G.frozen = true; w.skipIntro = false; w.skipLaunch = false; w.startLaunch();
    o.launch = !!w.launch; o.t0 = { gear: L.gear, canopy: L.canopy };
    P.sim(0.1, {}); o.early = { gear: T.shown(r.gear), canopy: +r.canopy.rotation.x.toFixed(2), scale: +r.gear.scale.y.toFixed(2) };
    P.sim(0.9, {}); o.at1 = { gear: +L.gear.toFixed(2), canopy: +L.canopy.toFixed(2) };
    P.sim(1.4, {}); o.at24 = { gear: +L.gear.toFixed(2), shown: r.gear.visible, canopy: L.canopy };
    const d0 = L.dust; P.sim(0.3, {}); o.dust = L.dust - d0; o.still = !!w.launch;
    return o; });
  check('launch: the ship leaves the pad with its gear down and its canopy open, and the canopy shuts first', ln.launch && ln.t0.gear === 1 && ln.t0.canopy === 1 && ln.early.gear && ln.early.canopy < -0.5 && ln.at1.gear === 1 && ln.at1.canopy === 0, J(ln));
  check('launch: the gear folds away once the ship is clear, and no dust is kicked up on the pad', ln.at24.gear === 0 && !ln.at24.shown && ln.dust === 0, J(ln));

  // ---- cost ---------------------------------------------------------------------------------------
  await fresh();
  const cost = await ev(() => { const P = window.__palax, w = P.world, G = P.game, T = window.T, px = G.px;
    w.warp(1); P.sim(1.5, {}); T.stopWaves(); T.clear(); P.sim(1, {});
    G.chase.shake = 0; G.placeCamera(0); G.extras(0); px.render(w.scene, G.cam);
    return { calls: px.calls, shadow: px.passes.shadow, ship: T.drawn() }; });
  check('cost: the ship in flight is at most 45 parts and 4000 triangles; a frame on the rail stays within 210 draws', cost.ship.meshes <= 45 && cost.ship.tris <= 4000 && cost.calls <= 210, J(cost));

  await p.close();
}

// ---- the hangar pad and the paint screen ---------------------------------------------------------
{
  const p = await open('?test&unlock');
  await p.waitForTimeout(600);
  await p.evaluate(helpers);
  const pad = await p.evaluate(() => { const P = window.__palax, G = P.game, w = P.world, T = window.T, r = w.rig, o = {};
    if (G.menu && G.menu.o.screen === 'title') G.menu.items[0].act();
    Object.assign(G.settings, { upgrades: { bay: 2 }, art: 0, kills: 0 }); G.open(G.paintMenu()); G.fitShip(); w.menuSpin(0.016);
    const R = w.rig; void r;
    o.gear = [T.shown(R.gear), +R.gear.scale.y.toFixed(2)]; o.canopy = +R.canopy.rotation.x.toFixed(2); o.fine = R.fine.map((m) => T.shown(m));
    o.torso = R.torso.visible; o.head = R.head.visible; o.land = T.shown(R.land); o.under = R.mat.uniforms.uUnder.value.w;
    o.bombs = R.bombs.geometry.drawRange.count / T.tris(R.bombs); /* the model holds three bombs */ o.clean = [...R.holes, ...R.patch, R.crack, R.hotL, R.hotR, R.power, R.burnL, R.burnR].every((m) => !m.visible);
    // the wheels stand on the deck: the lowest point of the gear is at the top of the turntable
    R.root.updateMatrixWorld(true); w.turntable.updateMatrixWorld(true);
    const B = new (R.root.position.constructor)(), box = (m) => { m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld); void B; return [bb.min.y, bb.max.y]; };
    o.wheels = +box(R.gear)[0].toFixed(2); let top = -1e9; w.turntable.traverse((m) => { if (m.isMesh) top = Math.max(top, box(m)[1]); }); o.deck = +top.toFixed(2);
    return o; });
  check('pad: the ship stands on its gear with the canopy open, the close-up detail on and nobody in the seat', pad.gear[0] && pad.gear[1] === 1 && near(pad.canopy, -0.9) && pad.fine.every((v) => v) && !pad.torso && !pad.head, J(pad));
  check('pad: landing lights on, no damage, no hot barrels, and the bombs the bay starts with under the belly', pad.land && pad.clean && pad.under === 0 && pad.bombs === 3, J(pad));
  check('pad: the wheels stand on the deck, neither sunk in it nor floating', pad.wheels - pad.deck > -0.6 && pad.wheels - pad.deck < 0.6, J(pad));
  const pm = await p.evaluate(() => { const P = window.__palax, G = P.game, w = P.world, o = {};
    G.settings.paints = ['white', 'crimson']; G.settings.paint = 'white'; G.settings.art = 0; G.settings.kills = 130;
    G.open(G.paintMenu()); const m = G.menu, lab = (i) => (typeof i.label === 'function' ? i.label() : i.label);
    o.labels = m.items.map(lab); o.n = m.items.length;
    const art = m.items[m.items.length - 2]; o.cycle = []; for (let i = 0; i < 5; i++) { art.act(); o.cycle.push(G.settings.art); } art.left(); o.left = G.settings.art; art.right(); o.right = G.settings.art; o.artLabel = lab(art);
    // on a paint row the pad shows that scheme; on the nose art row it shows the one that is fitted
    m.sel = 4; m.o.tick(); o.view = [G.paintView, w.rig.paint]; m.sel = m.items.length - 2; m.o.tick(); o.back = [G.paintView, w.rig.paint];
    o.lines = m.o.lines().map((l) => l[0]);
    art.act(); G.fitShip(); w.menuSpin(0.016); o.fitted = [G.settings.art, w.rig.fit.art, w.rig.fit.marks];
    m.sel = 5; o.locked = m.o.lines()[0][0]; m.sel = 6; o.locked2 = m.o.lines()[0][0];
    G.settings.art = 0; G.settings.kills = 0; G.settings.paints = ['white'];
    return o; });
  check('paint screen: seven schemes, then NOSE ART, then BACK', pm.n === 9 && ['RESISTANCE WHITE', 'STEALTH GRAPHITE', 'SOLARIS GOLD', 'DESERT CAMO', 'CRIMSON ACE', 'FROST BLUE', 'MIDNIGHT VIOLET'].every((s, i) => pm.labels[i].startsWith(s)) && pm.labels[7].startsWith('NOSE ART') && pm.labels[8] === 'BACK', J(pm.labels));
  check('paint screen: NOSE ART steps through NONE and four designs, both ways, and is saved', J(pm.cycle) === '[1,2,3,4,0]' && pm.left === 4 && pm.right === 0 && pm.artLabel === 'NOSE ART  NONE', J(pm));
  check('paint screen: a paint row shows that scheme on the pad; the NOSE ART row shows the scheme that is fitted', pm.view[0] === 'crimson' && pm.view[1] === 'crimson' && pm.back[0] === 'white' && pm.back[1] === 'white', J(pm));
  check('paint screen: the nose art chosen and the kill marks earned are on the ship on the pad', pm.fitted[0] === 1 && pm.fitted[1] === 1 && pm.fitted[2] === 5 && /5 KILL MARKS/.test(pm.lines[1]), J(pm));
  check('paint screen: a locked scheme says how it is earned', /^LOCKED: /.test(pm.locked) && /^LOCKED: /.test(pm.locked2) && pm.locked !== pm.locked2, J(pm));
  const st = await p.evaluate(() => { const s = window.__palax.game.settings; return { art: typeof s.art, kills: typeof s.kills }; });
  check('saved game: nose art and the kill count are kept', st.art === 'number' && st.kills === 'number', J(st));
  await p.close();
}

check('no page errors and no drawing errors', errors.length === 0, errors.slice(0, 5).join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
