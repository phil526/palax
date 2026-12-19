// Exercise both detail levels and the removable armour on every campaign hull.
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
  const ships = await p.evaluate(() => {
    const { game: g, world: w, sim } = window.__palax;
    window.drawFrame();
    g.frozen = true;
    const variants = new Set();
    let shielded = false;
    const valid = (geo) => {
      const n = geo.attributes.position.count;
      if (
        !n ||
        !geo.index ||
        !geo.attributes.normal ||
        !geo.attributes.aEmi ||
        geo.attributes.color.count !== n ||
        !Number.isFinite(geo.boundingSphere.radius) ||
        geo.index.array.some((i) => i >= n)
      )
        throw Error('Invalid ' + geo.name);
      return n;
    };
    for (const id of ['koran', 'velta', 'draxis', 'nexus', 'lyria']) {
      g.level = id;
      g.startMission(false);
      w.god = w.skipIntro = true;
      sim(0.1);
      for (let zone = 0; zone < 5; zone++) while (w.debugWave(zone).length) {}
      const subjects = new Map();
      for (const e of w.enemies) subjects.set(e.kind, e);
      if (id === 'koran') {
        const ward = w.enemies.find((e) => e.shielded);
        if (!ward) throw Error('missing protected enemy');
        ward.update(1 / 60);
        shielded = ward.barrier.visible;
        ward.shieldedBy.die();
        ward.update(1 / 60);
        if (ward.barrier.visible) throw Error('orphan shield');
      }
      for (const [kind, e] of subjects) {
        if (e.body.userData.castArmour) continue;
        let near = 0;
        for (const far of [false, true]) {
          e.distant = far;
          let last = Infinity;
          for (let stage = 0; stage < 3; stage++) {
            e.stage = stage;
            e.selectHull();
            const geo = e.body.geometry;
            if (geo.name.includes('_lod') !== far) throw Error('Wrong detail level for ' + kind);
            const n = valid(geo);
            if (n >= last) throw Error('No breakaway panel on ' + geo.name);
            if (!stage) {
              if (!far) near = n;
              else if (n >= near) throw Error('Far geometry too large');
            }
            last = n;
          }
        }
        variants.add(id + '/' + kind);
      }
    }
    g.level = 'koran';
    g.startMission(false);
    w.skipIntro = w.god = true;
    sim(4.3);
    const enemy = w.enemies.find((e) => e.alive && e.kind === 'sandsting');
    const counts = [valid(enemy.body.geometry)];
    for (const ratio of [0.45, 0.3]) {
      enemy.hit(enemy.maxHp * ratio, enemy.pos);
      counts.push(valid(enemy.body.geometry));
    }
    for (const [name, id] of [
      ['sandsting', 'koran'],
      ['razorwing', 'koran'],
      ['scythe', 'draxis'],
      ['phase', 'nexus'],
    ]) {
      g.viewer.show('ship:' + name + ':' + id, w);
      if (!g.viewer.made[0].geometry.name.startsWith(name + '/')) throw Error('Archive mismatch on ' + name);
      g.viewer.clear();
    }
    g.chase.snap(w.flight);
    window.drawFrame();
    return { variants: [...variants], shielded, counts };
  });
  console.log(ships);
  assert(ships.variants.length >= 27 && ships.shielded);
  assert(ships.counts[0] > ships.counts[1] && ships.counts[1] > ships.counts[2]);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
