// Run a single practice sortie. Use the real projectile/cover pass for all
// seven external targets, including the far side of the rig.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] || 'http://localhost:4173/';
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await b.newPage({ viewport: { width: 1024, height: 560 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300));
  });
  await p.addInitScript(() => {
    localStorage.setItem('arcade.nostats', '1');
    window.saved = JSON.stringify({ level: 'velta', cleared: ['koran'], salvage: 350, res: 0 });
    localStorage.setItem('palax2-settings-v1', window.saved);
    const queue = [];
    window.requestAnimationFrame = (f) => queue.push(f);
    window.tick = () => queue.splice(0).forEach((f) => f(performance.now()));
  });
  await p.goto(url + '?practice=koran&test&intro&res=0', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__palax, null, { polling: 200 });
  await p.evaluate(() => window.tick());
  assert.equal(await p.locator('.s-title .press').textContent(), 'BOSS PRACTICE');
  await p.keyboard.down('Enter');
  await p.evaluate(() => window.tick());
  await p.keyboard.up('Enter');
  const data = await p.evaluate(() => {
    const P = window.__palax,
      w = P.world,
      boss = w.boss,
      g = P.game;
    g.frozen = true;
    w.god = true;
    P.sim(1.5);
    const intro = w.cine?.t;
    P.sim(7.7);
    boss.quiet = true;
    boss.stag.cd = boss.tSig = 1e9;
    const initial = boss.state;
    function step(seconds) {
      for (let i = 0; i < seconds * 60; i++) {
        w.debugFree(0, boss.origin.y + 130, boss.origin.z - 450);
        P.sim(1 / 60);
      }
    }
    function fire(target, offset) {
      const dir = target.pos
        .clone()
        .set(...offset)
        .normalize();
      const p = target.pos.clone().addScaledVector(dir, -83);
      w.spawnBolt(p.x, p.y, p.z, dir, 450, 999, 0, 0xffffff, 6, 2, 1);
      step(0.26);
    }
    for (const t of boss.turrets) fire(t, [0, 0, 1]);
    step(3.4);
    const high = boss.altitude,
      phase = boss.state;
    for (const t of boss.systems.slice(1)) fire(t, [0, -1, 0]);
    fire(boss.systems[0], [0, -1, 0]);
    step(2.7);
    const end = boss.state,
      y = boss.altitude;
    const alive = boss.nodes.filter((n) => n.alive).map((n) => n.name);
    fire(boss.core, [0, -1, 0]);
    step(11);
    window.tick();
    const result = g.menu?.title;
    g.startMission(false);
    P.sim(9);
    return {
      intro,
      initial,
      high,
      phase,
      end,
      y,
      alive,
      result,
      retry: boss.state,
      restored: boss.nodes.every((t) => t.alive),
      intact: localStorage.getItem('palax2-settings-v1') === window.saved,
    };
  });
  console.log(data);
  assert(data.intro > 0);
  assert.equal(data.initial, 'turrets');
  assert.equal(data.phase, 'systems');
  assert(data.high > 95);
  assert.equal(data.end, 'core');
  assert.equal(data.y, 0);
  assert.deepEqual(data.alive, []);
  assert.equal(data.result, 'BOSS DEFEATED');
  assert(data.intact && data.restored);
  assert.equal(data.retry, 'turrets');
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
