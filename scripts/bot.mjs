// A scripted pilot flies the whole mission. Reports time, damage and progress.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const URL = (process.argv[2] || 'http://localhost:5173/') + '?test&autostart' + (process.env.LEVEL ? '&level=' + process.env.LEVEL : '');
const skill = +(process.argv[3] || 1); // 1 = sharp, lower = sloppier aim
const shots = process.env.SHOT_DIR;
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 912, height: 496 } });
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.goto(URL);
await p.waitForFunction('window.__palax', null, { timeout: 60000 });
await p.waitForTimeout(500);
await p.evaluate(() => { window.__palax.world.skipIntro = false; }); // the pilot sits through the boss intro like a player
// BOSS=1 starts at the arena; HURT=1 lists what hit the ship (dev server only: it reads function names)
// GUN=0..2 and ALT=0..2 fit a cannon and a second weapon (0.25); the pilot fires the second weapon whenever it is ready
if (process.env.GUN || process.env.ALT) await p.evaluate(([g, a]) => { const w = window.__palax.world; w.fit.gun = g; w.fit.alt = a; w.pw.gun = g; w.arms.alt = a; window.__fit = [g, a]; }, [+(process.env.GUN || 0), +(process.env.ALT || 0)]);
if (process.env.BOSS) await p.evaluate(() => { window.__palax.world.warp(5); });
if (process.env.HURT) await p.evaluate(() => { const w = window.__palax.world, d0 = w.damagePlayer.bind(w); window.__hurt = []; w.damagePlayer = (n, ...r) => { const hp = w.hp; d0(n, ...r); if (w.hp < hp) { const st = (new Error().stack || '').split('\n').slice(2, 5).map((l) => l.trim().split(' ')[1]).join(' < '); const o = w.boss.origin, f = w.flight.pos; window.__hurt.push(`t=${w.time.toFixed(1)} -${(hp - w.hp).toFixed(0)} ${w.boss.state} at ${Math.round(f.x - o.x)},${Math.round(f.y - o.y)},${Math.round(f.z - o.z)} ${st}`); } }; });
await p.evaluate((skill) => {
  const P = window.__palax, w = P.world; P.game.frozen = true;
  const V = w.flight.pos.constructor;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), FAR = P.far ? P.far.far : (z) => z; // places are given on the first layout of the route
  let mode = 'fwd', wob = 0, ring = 0, esc = 0;
  window.__bot = { log: [], t: 0, lastZone: -1, rear: 0, bombs: 0, turns: 0, wasAuto: false };
  // ---- on rails: move the ship in line with a target, keep clear of rock, pick up power-ups
  const railControls = () => {
    const f = w.flight, pos = f.pos;
    let tgt = null, best = 1e9;
    // 0.22: as a player would: scenery only when something is within its reach, and a leader before its wing
    let rank = 0;
    for (const t of w.targets) { if (t.shielded) continue; if (t.role === 'prop' && !(t.near > 0)) continue;
      const dz = t.pos.z - pos.z, d = t.pos.distanceTo(pos), rk = t.role === 'prop' ? (t.near > 1 ? 2 : 0) : t.leader && t.wing.every((q) => q.alive) ? 1 : 0;
      if (dz > 50 && d < 640 && (rk > rank || (rk === rank && d < best)) && w.level.terrain.lineClear(pos, t.pos)) { best = d; tgt = t; rank = rk; } }
    let pick = null;
    for (const q of w.pickups) { const dz = q.pos.z - pos.z; if (q.active && !q.hidden && dz > 0 && dz < 420 && (!pick || dz < pick.pos.z - pos.z)) pick = q; }
    const rp = f.rail(f.railZ);
    // where the ship wants to be, as an offset right and up
    let wantX = 0, wantY = 0, fire = false;
    const aimAt = (t, lead) => {
      const a = t.pos.clone(); if (lead) a.addScaledVector(t.vel, lead).addScaledVector(f.vel, -lead);
      const d = a.clone().sub(pos); const l = d.applyQuaternion(f.q.clone().invert()).normalize();
      return l; // ship space: +x left, +y up, +z forward
    };
    let yaw = 0, pitch = 0;
    if (pick && (!tgt || best > 330 || pick.pos.z - pos.z < 160)) {
      wantX = rp.x - pick.pos.x; wantY = pick.pos.y - rp.y;
      yaw = cl((wantX - f.offX) / 14, -1, 1); pitch = cl((wantY - f.offY) / 14, -1, 1);
    } else if (tgt) {
      const e = (1 - skill) * 0.09;
      const l = aimAt(tgt, best / (450 + f.speed));
      l.x += Math.sin(wob * 3.1) * e; l.y += Math.cos(wob * 2.3) * e;
      // the stick both moves the ship and swings the nose, so push toward the target until the nose is on it
      yaw = cl(-l.x * 9, -1, 1); pitch = cl(l.y * 9, -1, 1);
      fire = l.z > 0.992;
      if (best < 120) pitch = tgt.pos.y > pos.y ? -1 : 1; // do not ram
    } else { yaw = cl(-f.offX / 20, -1, 1); pitch = cl(-f.offY / 20, -1, 1); }
    // rock or structure ahead at this offset: slide toward the middle of the window
    for (const look of [0.5, 1.0, 1.6]) {
      const z = f.railZ + f.speed * look, r = f.rail(z), x = r.x - f.offX, y = r.y + f.offY;
      if (w.ground(x, z) > y - 12 || w.level.solidAt(x, y, z, 11)) { yaw = cl(-f.offX / 8, -1, 1); pitch = cl(-f.offY / 8, -1, 1); if (Math.abs(f.offX) < 6 && Math.abs(f.offY) < 6) pitch = 1; break; }
    }
    const c = { pitch, yaw, roll: 0, throttle: 0, boost: false, fire, lock: false, missile: w.locked && w.missileCd <= 0, bomb: false, dodge: 0, alt: fire && !!tgt && w.arms.altCd <= 0 };
    // brake to line up on something tough
    if (tgt && tgt.hp > 60 && best < 420) c.throttle = -1;
    // plasma bomb on the gunship or on a group
    if (w.bombs > 0 && !w.bomb.active && tgt && best < 300 && best > 150 && fire) {
      const n = w.targets.filter((t) => t.pos.distanceTo(tgt.pos) < 150).length;
      if (tgt.hp > 100 || n >= 3) { c.bomb = true; window.__bot.bombs++; }
    }
    if (skill > 0.5 && f.barrelCd <= 0 && w.bolts.some((q) => q.active && q.owner === 1 && Math.hypot(q.x - pos.x, q.y - pos.y, q.z - pos.z) < 60)) c.dodge = Math.random() < 0.5 ? 1 : -1;
    return c;
  };
  // ---- boss arena: free flight, passes up and down the arena
  const freeControls = () => {
    const f = w.flight, pos = f.pos;
    let tgt = null, best = 1e9;
    for (const t of w.targets) { const d = t.pos.distanceTo(pos); const ah = t.pos.clone().sub(pos).dot(f.fwd) / d; if (d < 720 && d > 60 && ah > 0.25 && d < best && w.level.terrain.lineClear(pos, t.pos)) { best = d; tgt = t; } }
    let aim;
    if (mode === 'fwd' && pos.z > FAR(6870)) mode = 'back'; else if (mode === 'back' && pos.z < FAR(5990)) mode = 'fwd';
    // a supply drop within reach comes first when the ship is hurt, out of bombs, or has nothing to shoot at
    let pick = null, pd = 1e9;
    for (const q of w.pickups) { if (!q.active || q.hidden) continue; const dd = q.pos.distanceTo(pos); if (dd < 760 && dd < pd) { pd = dd; pick = q; } }
    const fetch = pick && (w.hp < 75 || w.bombs === 0 || !tgt || pd < 180);
    if (fetch) aim = pick.pos.clone();
    else if (tgt && !(tgt.pos.distanceTo(pos) < 150)) { aim = tgt.pos.clone().addScaledVector(tgt.vel, best / (450 + f.speed)); const e = (1 - skill) * 40; aim.x += Math.sin(wob * 3.1) * e; aim.y += Math.cos(wob * 2.3) * e; }
    else if (mode === 'back') aim = new V(Math.sin(wob * 0.5) * 120, 150, FAR(5800));
    else aim = new V(Math.sin(wob * 0.5) * 150, 130, pos.z + 240);
    // 0.27: the pilot could be caught circling the boss for minutes: inside the keep-out ring every target on
    // the hull pulls it in and the ring turns it aside again. Seven seconds inside the ring and it flies straight
    // out for four, then comes back at the hull with a proper run in.
    { const o = w.boss.origin, rx = pos.x - o.x, rz = pos.z - o.z, rr = Math.hypot(rx, rz) || 1, dm = w.boss.dims, keep = Math.max(250, dm ? Math.max(dm.x, dm.z) * (w.boss.S || 1) + 110 : 0);
      ring = w.boss.active && rr < keep ? ring + 1 / 60 : 0;
      if (ring > 7) { esc = 4; ring = 0; window.__bot.escapes = (window.__bot.escapes || 0) + 1; }
      if (esc > 0) { esc -= 1 / 60; tgt = null; aim = new V(pos.x + rx / rr * 300, 150, pos.z + rz / rr * 300); } }
    const d = aim.clone().sub(pos).normalize();
    // rock ahead: climb. Something built ahead (the boss, a piece of cover): climb if its top is near, otherwise go round it
    for (const look of [0.4, 0.8, 1.3]) { const q = pos.clone().addScaledVector(f.fwd, f.speed * look);
      if (w.ground(q.x, q.z) > q.y - 16) { d.y += 1.4 / look * 0.5; continue; }
      const a = w.solidHit(q.x, q.y, q.z, 14); if (!a) continue;
      if (a.y1 - q.y < 34) d.y += 1.4 / look * 0.5; else { const side = pos.x >= (a.x0 + a.x1) / 2 ? 1 : -1; d.x += side * 1.5 / look * 0.5; d.y += 0.3 / look * 0.5; } }
    if (tgt && best < 170) d.y += 0.9;
    // never fly at the boss itself: inside its keep-out ring and closing on it, break off round the nearer side
    { const o = w.boss.origin, bx = o.x - pos.x, bz = o.z - pos.z, bd = Math.hypot(bx, bz) || 1, closing = (bx * f.fwd.x + bz * f.fwd.z) / bd;
      const dm = w.boss.dims, keep = Math.max(250, dm ? Math.max(dm.x, dm.z) * (w.boss.S || 1) + 110 : 0);
      if (w.boss.active && bd < keep && closing > 0.1) { const side = bx * f.fwd.z - bz * f.fwd.x > 0 ? 1 : -1, k = Math.min(1, (keep - bd) / 90 + 0.35);
        d.x = d.x * (1 - k) + (-bz / bd) * side * k; d.z = d.z * (1 - k) + (bx / bd) * side * k; d.y = d.y * (1 - k) + 0.12 * k; } }
    if (pos.y > 235) d.y -= (pos.y - 235) * 0.04;
    d.normalize();
    const l = d.applyQuaternion(f.q.clone().invert());
    const c = { pitch: cl(l.y * 3.2, -1, 1), yaw: cl(-l.x * 3.2, -1, 1), roll: 0, throttle: 0, boost: false, fire: !!tgt && !fetch && l.z > 0.99, lock: false, missile: w.locked && w.missileCd <= 0, bomb: false, dodge: 0, alt: !!tgt && !fetch && l.z > 0.99 && w.arms.altCd <= 0 };
    if (l.z < 0) c.yaw = l.x > 0 ? -1 : 1;
    if (w.bombs > 0 && !w.bomb.active && tgt && !fetch && best < 330 && best > 160 && l.z > 0.985) { c.bomb = true; window.__bot.bombs++; }
    if (skill > 0.5 && f.barrelCd <= 0 && w.bolts.some((q) => q.active && q.owner === 1 && Math.hypot(q.x - pos.x, q.y - pos.y, q.z - pos.z) < 60)) c.dodge = Math.random() < 0.5 ? 1 : -1;
    return c;
  };
  window.__botStep = (n) => {
    const B = window.__bot;
    for (let i = 0; i < n; i++) {
      if (w.complete || w.failed) break;
      const f = w.flight;
      wob += 1 / 60;
      const c = w.rails ? railControls() : freeControls();
      w.step(1 / 60, c); B.t += 1 / 60;
      P.game.chase.update(1 / 60, f, (x, z) => w.ground(x, z));
      // anything chasing the ship from behind on the rails is a fault
      if (w.rails) { for (const q of w.bolts) if (q.active && q.owner === 1 && q.z < f.pos.z - 8 && q.vz > f.vel.z) B.rear++; for (const m of w.missiles) if (m.active && m.owner === 1 && m.tracking && m.pos.z < f.pos.z - 25) B.rear++; }
      if (f.autoT > 0 && !B.wasAuto) B.turns++;
      B.wasAuto = f.autoT > 0;
      if (w.zone !== B.lastZone) { B.lastZone = w.zone; B.log.push(`t=${B.t.toFixed(0)}s zone ${w.zone + 1} hp ${Math.round(w.hp)} kills ${w.stats.kills} missiles x${w.missileLevel} bombs ${w.bombs}`); }
    }
    return { t: B.t, z: w.flight.pos.z, hp: w.hp, done: w.complete, failed: w.failed, boss: w.boss.state, bossHp: w.boss.totalHp, kills: w.stats.kills, obj: w.stats.objectives, y: w.flight.pos.y, rearShots: B.rear, bombsUsed: B.bombs, edgeTurns: B.turns, missiles: w.missileLevel };
  };
}, skill);
let r, n = 0;
for (let i = 0; i < 200; i++) {
  r = await p.evaluate(() => window.__botStep(300));
  if (shots && i % 3 === 1) { await p.evaluate(() => { window.__palax.game.frozen = false; }); await p.waitForTimeout(150); await p.screenshot({ path: `${shots}/bot${String(n++).padStart(2, '0')}.png` }); await p.evaluate(() => { window.__palax.game.frozen = true; }); }
  if (r.done || r.failed) break;
}
console.log((await p.evaluate(() => window.__bot.log)).join('\n'));
if (process.env.HURT) console.log((await p.evaluate(() => window.__hurt)).join('\n'));
console.log('RESULT', JSON.stringify(r), JSON.stringify(await p.evaluate(() => window.__palax.world.stats)));
console.log('LEFT', JSON.stringify(await p.evaluate(() => window.__palax.world.encounters.filter((e) => !e.cleared).map((e) => e.label + ': ' + e.enemies.filter((q) => q.escaped).map((q) => q.kind).join(' ')))), 'POWER', JSON.stringify(await p.evaluate(() => { const pw = window.__palax.world.pw; return { cannon: pw.cannon, maxHp: pw.maxHp, lives: pw.lives, rings: pw.chainHits }; })));
await b.close();
