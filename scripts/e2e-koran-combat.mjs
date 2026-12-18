// Exercise Koran combat in the production game with a fixed simulation clock.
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
  const result = await p.evaluate(() => {
    const { game: g, world: w, sim } = window.__palax;
    window.drawFrame();
    g.level = 'koran';
    g.startMission(false);
    g.frozen = true;
    w.skipIntro = true;
    const f = w.flight,
      c = w.combat,
      d = c.defences,
      dt = 1 / 60;
    const reset = () => {
      w.reset(false);
      w.god = true;
      w.skipIntro = true;
      sim(0.1);
    };
    const weapons = {};
    for (const name of ['twin', 'arc', 'spread', 'swarm', 'rapid', 'plasma']) {
      reset();
      const dummy = (offset) => ({
        name: 'TARGET',
        hp: 200,
        maxHp: 200,
        alive: true,
        targetable: true,
        radius: 9,
        vel: f.pos.clone().setScalar(0),
        pos: f.pos.clone().addScaledVector(f.fwd, 90).addScaledVector(f.right, offset),
        hit(dmg) {
          this.hp -= dmg;
        },
      });
      const targets = [dummy(0), dummy(32)];
      w.targets = targets;
      c.offer = ['twin', name];
      c.before(dt, { choice: 2 });
      for (let i = 0; i < 60; i++) {
        w.pw.guns(dt, { fire: true });
        c.update(dt, { fire: true });
        c.before(dt, {});
      }
      weapons[name] = {
        shots: w.stats.shots,
        hits: targets.map((t) => 200 - t.hp),
        missiles: w.missiles.filter((m) => m.active && m.owner === 0).length,
      };
    }
    reset();
    f.resetRail(760);
    sim(0.2);
    const offered = c.offer;
    sim(6.1);
    const picked = c.active;
    sim(18.1);
    const expired = c.active;
    const shot = (offset, roll) => {
      reset();
      sim(5.4);
      f.boost = 30;
      const p = f.pos;
      w.spawnBolt(p.x + offset, p.y, p.z + 24, p.clone().set(0, 0, -1), 240, 8, 1, 0xff4411, 8, 1);
      sim(0.1, { dodge: roll });
      return [
        c.parries,
        c.grazes,
        w.bolts.some((b) => b.active && b.owner === 4 && b.tgt && b.dmg === 32),
        f.boost > 48,
        w.fx.slowT > 0,
      ];
    };
    const parry = shot(0, 1),
      graze = shot(6, 0),
      direct = shot(0, 0);
    reset();
    sim(5.4);
    const m = w.spawnMissile(f.pos.clone().addScaledVector(f.fwd, 15), f.fwd.clone().negate(), 1, null, 150, 58, 10, 6.5);
    sim(2 * dt, { dodge: -1 });
    const reflected = m.tracking && !!m.target && m.owner === 0 && m.dmg === 65;
    reset();
    for (let j = 0; j < 30; j++) w.chainKill(90);
    const mult = w.chain.mult;
    w.god = false;
    w.pw.invuln = 0;
    w.damagePlayer(4);
    const chain = [mult, w.chain.mult];
    // Cross each defence at centre or off-axis. The craft must be able to avoid every hazard.
    const cross = (kind, x, y, disarm = false) => {
      reset();
      w.god = false;
      w.pw.invuln = 0;
      const s = d.stations.find((s) => s.kind === kind);
      if (disarm) w.strike(s.core, 20, s.core.pos, 'cannon');
      f.pos.copy(s.gate.position);
      f.pos.x += x;
      f.pos.y += y;
      const hp = w.hp;
      d.update(dt);
      d.update(dt);
      return hp - w.hp;
    };
    const damage = [
      cross('steam', 0, 0),
      cross('doors', -55, 0),
      cross('rock', -45, 0),
      cross('laser', 0, 0),
      cross('field', -22, 0),
    ];
    const clear = [
      cross('steam', 0, 40),
      cross('doors', 55, 0),
      cross('rock', 55, 0),
      cross('laser', 0, -40),
      cross('field', 22, 0),
      cross('field', -22, 0, true),
    ];
    reset();
    sim(5.4);
    const fuel = d.stations.find((s) => s.kind === 'pipe').core;
    const foe = w.enemies.find((e) => e.alive && e.kind !== 'turret');
    foe.pos.copy(fuel.pos);
    const hp = foe.hp;
    w.strike(fuel, 25, fuel.pos, 'cannon');
    const exploded = !fuel.alive && foe.hp < hp;
    reset();
    w.warp(5);
    sim(1.7);
    const origin = w.boss.origin;
    w.debugFree(origin.x, origin.y + 120, origin.z - 420);
    w.boss.barrage(w.boss.core.pos);
    const missiles = w.missiles.filter((m) => m.active && m.owner === 1 && m.dir.y > 0.7).length;
    const sweep = (evade) => {
      w.god = false;
      w.pw.invuln = 0;
      const hp = w.hp;
      c.startSweep(false);
      for (let i = 0; i < 82; i++) c.update(dt, {});
      const warned = hp === w.hp && !!c.sweepWarning;
      if (evade) f.pos.y += 90;
      for (let i = 0; i < 102; i++) c.update(dt, {});
      return [warned, hp - w.hp, c.sweep < 0];
    };
    const hit = sweep(false),
      avoid = sweep(true);
    reset();
    sim(5);
    g.chase.snap(f);
    window.drawFrame();
    return {
      weapons,
      offered,
      picked,
      expired,
      parry,
      graze,
      direct,
      reflected,
      chain,
      damage,
      clear,
      exploded,
      missiles,
      hit,
      avoid,
      reset: c.sweep < 0 && fuel.alive && !c.active && !c.parries,
    };
  });
  console.log(result);
  const { weapons: q } = result;
  assert.equal(q.twin.shots, 24);
  assert.equal(q.spread.shots, 40);
  assert.equal(q.rapid.shots, 16);
  assert.equal(q.swarm.missiles, 5);
  assert(q.arc.hits.every((n) => n > 0));
  assert(q.plasma.hits[0] > 45);
  assert.deepEqual(result.offered, ['twin', 'arc']);
  assert.equal(result.picked, 'twin');
  assert.equal(result.expired, null);
  assert.deepEqual(result.parry, [1, 0, true, true, true]);
  assert.equal(result.graze[1], 1);
  assert.equal(result.direct[1], 0);
  assert(result.reflected);
  assert.deepEqual(result.chain, [10, 1]);
  assert(result.damage.every((d) => d === 9));
  assert(result.clear.every((d) => d === 0));
  assert(result.exploded);
  assert(result.missiles >= 3);
  assert.deepEqual(result.hit, [true, 13, true]);
  assert.deepEqual(result.avoid, [true, 0, true]);
  assert(result.reset);
  await p.evaluate(() => {
    window.__palax.input.choosing = true;
  });
  await p.keyboard.press('Digit2');
  const choices = await p.evaluate(() => {
    const i = window.__palax.input;
    const key = i.controls().choice;
    i.endFrame();
    i.padNow[10] = true;
    const pad = i.controls();
    i.padNow[10] = false;
    const { w, h } = i.dims(),
      r = i.hud.getBoundingClientRect();
    i.hud.dispatchEvent(
      new PointerEvent('pointerdown', {
        pointerType: 'touch',
        clientX: r.left + (r.width * (w / 2 + 34)) / w,
        clientY: r.top + (r.height * (h - 50)) / h,
      }),
    );
    return [key, pad.choice, pad.order, i.controls().choice];
  });
  assert.deepEqual(choices, [2, 1, false, 2]);
  assert.deepEqual(errors, []);
  console.log('PASS Koran combat, defences, rewards, boss attacks and all three input methods');
} finally {
  await browser.close();
}
