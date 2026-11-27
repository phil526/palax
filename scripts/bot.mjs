// A scripted pilot flies the whole mission. Reports time, damage and progress.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const URL = (process.argv[2] || 'http://localhost:5173/') + '?test&autostart';
const skill = +(process.argv[3] || 1); // 1 = sharp, lower = sloppier aim
const shots = process.env.SHOT_DIR;
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 912, height: 496 } });
p.on('pageerror', (e) => console.log('[pageerror]', e.message));
await p.goto(URL);
await p.waitForFunction('window.__palax', null, { timeout: 60000 });
await p.waitForTimeout(500);
await p.evaluate((skill) => {
  const P = window.__palax, w = P.world; P.game.frozen = true;
  const V = w.flight.pos.constructor;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  let mode = 'fwd', wob = 0;
  window.__bot = { log: [], t: 0, lastZone: -1 };
  window.__botStep = (n) => {
    const B = window.__bot;
    for (let i = 0; i < n; i++) {
      if (w.complete || w.failed) break;
      const f = w.flight, pos = f.pos;
      let tgt = null, best = 1e9;
      for (const t of w.targets) { const d = t.pos.distanceTo(pos); const ah = t.pos.clone().sub(pos).dot(f.fwd) / d; const flak = pos.z > 900 && pos.z < 5700; if (d < 720 && d > 60 && ah > 0.25 && d < best && !(flak && t.pos.y > 255) && w.level.terrain.lineClear(pos, t.pos)) { best = d; tgt = t; } }
      let aim;
      if (pos.z > 5950) { if (mode === 'fwd' && pos.z > 6780) mode = 'back'; else if (mode === 'back' && pos.z < 5980) mode = 'fwd'; } else mode = 'fwd';
      wob += 1 / 60;
      if (tgt && !(tgt.pos.distanceTo(pos) < 150)) { aim = tgt.pos.clone().addScaledVector(tgt.vel, best / (450 + f.speed)); const e = (1 - skill) * 40; aim.x += Math.sin(wob * 3.1) * e; aim.y += Math.cos(wob * 2.3) * e; }
      else if (mode === 'back') aim = new V(Math.sin(wob * 0.5) * 120, 150, 5800);
      else { const z2 = pos.z + 240; const r = w.route(Math.min(z2, 6850)); aim = new V(r.cx + (pos.z > 5950 ? Math.sin(wob * 0.5) * 150 : 0), Math.max(r.floor + 80, pos.z > 5950 ? 130 : 0), z2); }
      const d = aim.clone().sub(pos).normalize();
      // pull up over terrain and big structures
      for (const look of [0.4, 0.8, 1.3]) { const q = pos.clone().addScaledVector(f.fwd, f.speed * look); if (w.ground(q.x, q.z) > q.y - 16 || w.level.solidAt(q.x, q.y, q.z, 12)) { d.y += 1.4 / look * 0.5; } }
      if (tgt && best < 170) d.y += 0.9;
      if (pos.z > 800 && pos.z < 5700 && pos.y > 235) d.y -= (pos.y - 235) * 0.04;
      d.normalize();
      const l = d.applyQuaternion(f.q.clone().invert());
      const c = { pitch: cl(l.y * 3.2, -1, 1), yaw: cl(-l.x * 3.2, -1, 1), roll: 0, throttle: 0, boost: false, fire: !!tgt && l.z > 0.99, lock: false, missile: w.locked && w.missileCd <= 0, dodge: 0 };
      if (l.z < 0) c.yaw = l.x > 0 ? -1 : 1;
      // dodge incoming fire now and then
      if (skill > 0.5 && f.barrelCd <= 0 && w.bolts.some((q) => q.active && q.owner === 1 && Math.hypot(q.x - pos.x, q.y - pos.y, q.z - pos.z) < 60)) c.dodge = Math.random() < 0.5 ? 1 : -1;
      w.step(1 / 60, c); B.t += 1 / 60;
      P.game.chase.update(1 / 60, f, (x, z) => w.ground(x, z));
      if (w.zone !== B.lastZone) { B.lastZone = w.zone; B.log.push(`t=${B.t.toFixed(0)}s zone ${w.zone + 1} hp ${Math.round(w.hp)} kills ${w.stats.kills}`); }
    }
    return { t: B.t, z: w.flight.pos.z, hp: w.hp, done: w.complete, failed: w.failed, boss: w.boss.state, bossHp: w.boss.totalHp, kills: w.stats.kills, obj: w.stats.objectives, y: w.flight.pos.y };
  };
}, skill);
let r, n = 0;
for (let i = 0; i < 200; i++) {
  r = await p.evaluate(() => window.__botStep(300));
  if (shots && i % 4 === 1) { await p.waitForTimeout(120); await p.screenshot({ path: `${shots}/bot${String(n++).padStart(2, '0')}.png` }); }
  if (r.done || r.failed) break;
}
console.log((await p.evaluate(() => window.__bot.log)).join('\n'));
console.log('RESULT', JSON.stringify(r), JSON.stringify(await p.evaluate(() => window.__palax.world.stats)));
await b.close();
