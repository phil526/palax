// Run with the preview server and Playwright. Fly at several speeds and check
// the staging independently of GPU frame time.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 912, height: 496 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 640));
  });
  await p.addInitScript(() => {
    const frames = [];
    window.requestAnimationFrame = (fn) => frames.push(fn);
    window.drawFrame = () => frames.splice(0).forEach((fn) => fn(performance.now()));
  });
  await p.goto((process.argv[2] || 'http://localhost:4173/') + '?test&res=0&nocharge');
  await p.waitForFunction(() => window.__palax, null, { polling: 100 });
  const pass = await p.evaluate(() => {
    const P = window.__palax,
      w = P.world,
      g = P.game;
    window.drawFrame();
    g.level = 'koran';
    g.startMission(false);
    g.frozen = true;
    w.god = true;
    w.skipIntro = true;
    const life = w.life;
    const bridge = life.events.find((e) => e.z === 4300 && e.obj.isGroup).obj;
    const shots = [];
    const visit = (z, controls = {}) => {
      w.flight.resetRail(z);
      P.sim(0.1, controls);
      g.chase.snap(w.flight);
      window.drawFrame();
    };
    visit(215, { boost: true });
    const water = life.water(-52, 330) && !life.water(110, 330);
    visit(3150);
    for (const throttle of [{ boost: true }, { throttle: -1 }, {}]) {
      w.flight.resetRail(3830);
      P.sim(0.1, throttle);
      const standing = bridge.visible;
      let span = 0,
        tilted = false;
      for (let i = 0; i < 520 && w.flight.pos.z < 4270; i++) {
        P.sim(1 / 60, throttle);
        if (bridge.visible && Math.abs(bridge.children[0].rotation.z) > 0.15) tilted = true;
        if (!bridge.visible && !span) span = w.flight.pos.z;
      }
      shots.push({ standing, tilted, span });
    }
    visit(6950);
    visit(8470);
    w.flight.resetRail(9220);
    P.sim(3);
    window.drawFrame();
    const storm = w.storm;
    w.flight.resetRail(10190);
    P.sim(2.5);
    window.drawFrame();
    const clear = w.storm;
    const events = Array.from(life.fired);
    w.reset(false);
    const clean = life.fired.size === 0 && life.chips.length === 0 && !life.finale.visible;
    w.loadLevel('velta');
    const unloaded = w.life === null && life.group.parent.parent === null;
    w.loadLevel('koran');
    P.sim(0.2);
    window.drawFrame();
    return { water, shots, events, storm, clear, clean, unloaded, rebuilt: w.life !== life && !!w.life };
  });
  console.log(pass);
  assert(pass.water && pass.clean && pass.unloaded && pass.rebuilt);
  assert(pass.storm > 0.9 && pass.clear < 0.15);
  for (const { standing, tilted, span } of pass.shots) assert(standing && tilted && span > 4100 && span < 4140);
  for (const event of ['fracture', 'fall', 'burst', 'crash']) assert(pass.events.includes(event));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
