// Run with Playwright against the local preview or the deployed game.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 1216, height: 660 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    localStorage.setItem('arcade.nostats', '1');
    const frames = [];
    window.requestAnimationFrame = (fn) => frames.push(fn);
    window.tick = () => frames.splice(0).forEach((fn) => fn(performance.now()));
  });
  const load = async () => {
    await p.goto((process.argv[2] || 'http://localhost:4173/') + '?test&res=0');
    await p.waitForFunction(() => window.__palax, null, { polling: 100 });
    await p.evaluate(() => window.tick());
  };
  const press = async (code) => {
    await p.keyboard.press(code);
    await p.evaluate(() => window.tick());
  };
  const state = () =>
    p.evaluate(() => {
      const row = document.querySelector('.s-settings .item');
      return [row?.querySelector('.nm').textContent, row?.querySelector('.val').textContent.trim()];
    });
  const read = () =>
    p.evaluate(() => {
      const i = window.__palax.input;
      const sample = () => Math.sign(i.controls().pitch);
      i.keys.add('ArrowUp');
      const keyboard = sample();
      i.keys.clear();
      i.padAxes[1] = -1;
      const pad = sample();
      i.padAxes[1] = 0;
      i.padNow[12] = true;
      const dpad = sample();
      i.padNow[12] = false;
      i.stick.active = true;
      i.stick.y = -1;
      const touch = sample();
      i.stick.active = false;
      i.mouseActive = true;
      i.cursor.y = 1;
      const mouse = sample();
      i.centreCursor();
      return [keyboard, pad, dpad, touch, mouse];
    });
  const openSettings = async (key) => {
    // The public build includes an extra link back to the arcade.
    for (let step = 0; step < 10; step++) {
      const selected = await p.evaluate(() => {
        const m = window.__palax.game.menu;
        return m.items[m.sel].label();
      });
      if (selected === 'SETTINGS') return press('Enter');
      await press(key);
    }
    assert.fail('Settings menu item missing');
  };
  await load();
  await openSettings('ArrowUp');
  assert.deepEqual(await state(), ['INVERT VERTICAL', 'OFF']);
  assert.deepEqual(await read(), [1, 1, 1, 1, 1]);
  await press('ArrowRight');
  assert.deepEqual(await state(), ['INVERT VERTICAL', 'ON']);
  await load();
  assert.deepEqual(await read(), [-1, -1, -1, -1, -1]);
  await p.evaluate(() => {
    const g = window.__palax.game;
    g.startMission(false);
    g.pause();
    window.tick();
  });
  await openSettings('ArrowDown');
  assert.deepEqual(await state(), ['INVERT VERTICAL', 'ON']);
  await press('ArrowDown');
  await press('ArrowLeft');
  assert.deepEqual(await state(), ['INVERT VERTICAL', 'CUSTOM']);
  assert.deepEqual(await read(), [1, 1, 1, 1, -1]);
  await press('ArrowUp');
  await press('Enter');
  await press('Enter');
  assert.deepEqual(await state(), ['INVERT VERTICAL', 'OFF']);
  assert.deepEqual(await read(), [1, 1, 1, 1, 1]);
  assert.deepEqual(errors, []);
  console.log('PASS vertical inversion in main and pause menus, device overrides, reload and reset');
} finally {
  await browser.close();
}
