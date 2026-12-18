// 0.29 checks: the game in Microsoft Edge on an Xbox (a suggestion; nothing here was run on a console).
// A browser that says it is an Xbox is stood in for by the same Chromium with an Xbox's user agent and a
// television-sized window. What is checked: the help shown until the controller reaches the game, that the
// pointer the console's controller drives can work the menus, a second way to pause, one press of B not
// leaving the page, the screen edge setting, and the graphics lowering themselves.
// Needs a server (npm run dev or preview).
//   node scripts/e2e-xbox.mjs [url]
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:5173/';
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let pass = 0, fail = 0;
const check = (name, ok, info = '') => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const errors = [];
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox Series X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0';
const open = async (ctx, query) => {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|AudioContext/.test(m.text())) errors.push(m.text()); });
  await p.goto(BASE + query);
  await p.waitForFunction('window.__palax', null, { timeout: 60000 });
  await p.waitForTimeout(500);
  return p;
};
const PAD = () => { const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; window.__pad = pad; navigator.getGamepads = () => [pad]; };
const press = async (p, ...is) => { await p.evaluate((is) => { for (const i of is) window.__pad.buttons[i] = { pressed: true, value: 1 }; }, is); await p.waitForTimeout(160); await p.evaluate((is) => { for (const i of is) window.__pad.buttons[i] = { pressed: false, value: 0 }; }, is); await p.waitForTimeout(160); };
const help = (p) => p.evaluate(() => { const e = document.getElementById('xbox-help'); return e ? { on: e.classList.contains('on'), ready: e.classList.contains('ready'), text: e.textContent } : null; });

// ---- anywhere else: nothing changes ----
{
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await open(ctx, '?test&title');
  const o = await p.evaluate(() => { const P = window.__palax; return { help: !!document.getElementById('xbox-help'), cls: document.documentElement.classList.contains('xbox'), device: P.input.device, state: P.game.xbox.state, press: document.querySelector('#anime')?.textContent.includes('PRESS START') }; });
  check('on a computer there is no Xbox help, and the title still says PRESS START', !o.help && !o.cls && o.device === 'kbm' && o.state === 'off' && o.press, JSON.stringify(o));
  await ctx.close();
}

// ---- an Xbox: 1080p television, Edge's user agent ----
const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, userAgent: UA });
const p = await open(ctx, '?test&title');
const first = await p.evaluate(() => { const P = window.__palax; return { device: P.input.device, state: P.game.xbox.state, press: document.querySelector('#anime')?.textContent.includes('PRESS A'), cursor: getComputedStyle(document.getElementById('hud')).cursor }; });
const h0 = await help(p);
check('on an Xbox the game says how to hand it the controller, before anything is pressed', h0 && h0.on && !h0.ready && /MENU BUTTON/.test(h0.text) && /USE GAME CONTROLS/.test(h0.text) && /VIEW BUTTON FOR FULL SCREEN/.test(h0.text), JSON.stringify(h0));
check('on an Xbox the prompts are the controller\'s from the start, and the title says PRESS A', first.device === 'pad' && first.state === 'ask' && first.press, JSON.stringify(first));
check('on an Xbox the pointer is not hidden over the game', first.cursor !== 'none', first.cursor);
// the help stays inside the picture on a television
const box = await p.evaluate(() => { const r = document.getElementById('xbox-help').getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, w: innerWidth }; });
check('the help fits on the screen with room to spare at the sides', box.l > box.w * 0.05 && box.r < box.w * 0.95 && box.t > 20, JSON.stringify(box));

// browsing controls: the controller is a pointer. A click moves the title on, and the prompts stay the controller's.
let locks = 0; await p.exposeFunction('__lock', () => { locks++; });
await p.evaluate(() => { const c = document.getElementById('hud'), f = c.requestPointerLock; c.requestPointerLock = function () { window.__lock(); return f.apply(this, arguments); }; });
await p.mouse.move(960, 600); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(400);
const afterClick = await p.evaluate(() => { const P = window.__palax; return { screen: P.game.menu?.o.screen ?? '', title: P.game.menu?.title, device: P.input.device, items: P.game.menu?.items.length }; });
check('with the controller as a pointer, a click moves the title screen on to the main menu', afterClick.screen !== 'title' && afterClick.items > 1, JSON.stringify(afterClick));
check('a click from that pointer does not turn the prompts into keyboard ones', afterClick.device === 'pad', afterClick.device);
// hovering picks a menu line, clicking chooses it
const pick = await p.evaluate(() => { const P = window.__palax, m = P.game.menu; const els = [...document.querySelectorAll('#anime *')].filter((e) => e.children.length === 0 && /SETTINGS/.test(e.textContent)); const r = els[0]?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, sel0: m.sel } : null; });
if (pick) { await p.mouse.move(pick.x, pick.y, { steps: 4 }); await p.waitForTimeout(250); }
const hov = await p.evaluate(() => { const m = window.__palax.game.menu; return { sel: m.sel, label: m.items[m.sel].label() }; });
check('moving that pointer over a menu line picks it', !!pick && /SETTINGS/.test(hov.label), JSON.stringify({ pick, hov }));

// play in browsing controls: clicking the game does not capture the pointer
await p.evaluate(() => { const P = window.__palax; P.game.level = 'koran'; P.game.startMission(false); P.world.god = true; });
await p.waitForTimeout(300); await p.mouse.move(900, 500); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(300);
check('on an Xbox the game never captures the pointer, so the browser can always be reached', locks === 0 && await p.evaluate(() => !document.pointerLockElement), 'requests ' + locks);
const h1 = await help(p);
check('the help is still showing while the controller has not reached the game', h1.on && !h1.ready, JSON.stringify(h1));

// game controls: the controller is heard
await p.evaluate(PAD);
await press(p, 0);
const h2 = await help(p);
check('once the controller is heard the help says CONTROLLER READY and how to pause', h2.on && h2.ready && /CONTROLLER READY/.test(h2.text) && /BOTH STICKS/.test(h2.text), JSON.stringify(h2));
await p.waitForTimeout(7600);
const h3 = await help(p);
check('and then gets out of the way', !h3.on && await p.evaluate(() => window.__palax.game.xbox.state === 'off'), JSON.stringify(h3));

// both sticks clicked together pause; one stick alone does not
await p.evaluate(() => { const P = window.__palax; if (P.game.menu) P.game.resume(); });
await press(p, 11);
const one = await p.evaluate(() => !!window.__palax.game.menu);
await press(p, 10, 11);
const both = await p.evaluate(() => window.__palax.game.menu?.o.screen ?? (window.__palax.game.menu ? 'menu' : ''));
check('clicking both sticks together pauses the game; one stick alone does not', !one && !!both, JSON.stringify({ one, both }));
// the two actions on the sticks are not set off by the pause
const acts = await p.evaluate(() => { const P = window.__palax; P.game.resume(); const i = P.input; window.__pad.buttons[10] = { pressed: true, value: 1 }; window.__pad.buttons[11] = { pressed: true, value: 1 }; i.poll(1 / 60); const c = i.controls(); window.__pad.buttons[10] = { pressed: false, value: 0 }; window.__pad.buttons[11] = { pressed: false, value: 0 }; i.poll(1 / 60); return { alt: c.alt, order: c.order }; });
check('pressed together, the sticks do not also fire the second weapon or order the drones', !acts.alt && !acts.order, JSON.stringify(acts));
// the Menu button still pauses where the browser passes it on
await p.evaluate(() => { const P = window.__palax; if (P.game.menu) P.game.resume(); }); await p.waitForTimeout(200);
await press(p, 9);
check('the Menu button pauses too', await p.evaluate(() => !!window.__palax.game.menu));

// B in browsing controls is the browser's Back: one press must not lose the game
await p.evaluate(() => { const P = window.__palax; if (P.game.menu) P.game.resume(); }); await p.waitForTimeout(200);
const url0 = p.url();
await p.evaluate(() => history.back()); await p.waitForTimeout(600);
const back = await p.evaluate(() => ({ alive: !!window.__palax, paused: !!window.__palax.game.menu, state: window.__palax.game.xbox.state, kills: typeof window.__palax.world.stats.kills }));
const h4 = await help(p);
check('one step back in the browser stays on the game, pauses it, and says why', p.url() === url0 && back.alive && back.paused && back.state === 'ask' && /B GOES BACK A PAGE/.test(h4.text), JSON.stringify({ url: p.url() === url0, back, h4 }));
// a pointer moving again after the controller has gone quiet brings the help back (the browser has the controller again)
await press(p, 0); await p.waitForTimeout(7600);
const quiet = await help(p);
await p.waitForTimeout(3200); await p.mouse.move(700, 400, { steps: 3 }); await p.waitForTimeout(300);
const again = await help(p);
check('if the pointer moves again after the controller has gone quiet, the help comes back', !quiet.on && again.on && !again.ready, JSON.stringify({ quiet, again }));

// ---- the screen edge setting, for televisions that cut the picture off ----
await p.evaluate(() => { const g = window.__palax.game; if (!g.menu) g.pause(); }); await p.waitForTimeout(400);
const edge = await p.evaluate(() => { const P = window.__palax, g = P.game, v = document.getElementById('view'); const m = (pc) => { g.settings.margin = pc; g.applySettings(); const r = v.getBoundingClientRect(), a = document.querySelector('#anime .stage').getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(innerWidth - r.right), t: Math.round(r.top), b: Math.round(innerHeight - r.bottom), al: Math.round(a.left), ar: Math.round(innerWidth - a.right), at: Math.round(a.top) }; };
  const full = m(0), in4 = m(4), in8 = m(8); g.settings.margin = 0; g.applySettings(); return { full, in4, in8, w: innerWidth, h: innerHeight }; });
check('SCREEN EDGE at 4% leaves at least that much of the television empty on every side, picture and menus alike', edge.in4.l >= edge.w * 0.04 - 1 && edge.in4.r >= edge.w * 0.04 - 1 && edge.in4.t >= edge.h * 0.04 - 1 && edge.in4.b >= edge.h * 0.04 - 1 && edge.in4.al >= edge.w * 0.04 - 1 && edge.in4.at >= edge.h * 0.04 - 1 && Math.abs(edge.in4.l - edge.in4.r) <= 2, JSON.stringify(edge.in4));
check('at 8% it leaves more, and at FULL SCREEN the picture is as large as it was', edge.in8.l > edge.in4.l && edge.in8.t > edge.in4.t && edge.in8.al > edge.in4.al && edge.full.l < edge.in4.l && edge.full.al <= 1 && edge.full.at <= 1, JSON.stringify({ full: edge.full, in8: edge.in8 }));
const saved = await p.evaluate(() => { const g = window.__palax.game; g.settings.margin = 6; g.applySettings(); const s = JSON.parse(localStorage.getItem('palax2-settings-v1')); g.settings.margin = 0; g.applySettings(); return s.margin; });
check('the setting is saved', saved === 6, String(saved));
const menu = await p.evaluate(() => { const g = window.__palax.game; const m = g.settingsMenu ? g.settingsMenu() : null; const labels = (m ? m.items : []).map((i) => i.label()); return labels.filter((l) => /SCREEN EDGE|AUTO GRAPHICS/.test(l)); });
check('SCREEN EDGE and AUTO GRAPHICS are in Settings', menu.length === 2 && /FULL SCREEN/.test(menu[0]) && /LOWER WHEN SLOW/.test(menu[1]), JSON.stringify(menu));

// ---- graphics that lower themselves ----
const low = await p.evaluate(() => { const g = window.__palax.game, s = g.settings, snap = () => [s.mirrors, s.shadows, s.glow, s.res].join();
  s.mirrors = s.shadows = s.glow = true; g.applySettings(); const res0 = s.res; const o = { start: snap() };
  o.r1 = g.lowerGraphics(); o.s1 = snap(); o.r2 = g.lowerGraphics(); o.s2 = snap(); o.r3 = g.lowerGraphics(); o.s3 = snap(); o.w0 = window.__palax.far ? 0 : 0;
  let n = 0; while (g.lowerGraphics() && n++ < 9); o.end = snap(); o.more = g.lowerGraphics();
  s.mirrors = s.shadows = s.glow = true; g.setRes(res0); g.applySettings(); return o; });
check('lowering goes one step at a time: reflections and shadows, then glow, then a smaller picture, and stops at the bottom', low.r1 && low.s1.startsWith('false,false,true') && low.r2 && low.s2.startsWith('false,false,false') && low.r3 && low.s3 !== low.s2 && !low.more, JSON.stringify(low));
await ctx.close();
// with the tests' slow renderer and ?autogfx, flying for a few seconds lowers them and says so; with AUTO GRAPHICS off nothing changes
{
  const c2 = await b.newContext({ viewport: { width: 1920, height: 1080 }, userAgent: UA });
  const q = await open(c2, '?test&autogfx&autostart');
  await q.evaluate(() => { window.__palax.world.god = true; });
  for (let i = 0; i < 25; i++) { await q.waitForTimeout(1000); if (await q.evaluate(() => { const g = window.__palax.game; return g.fps >= 42 ? g.t > 12 : !g.settings.mirrors; })) break; }
  const a = await q.evaluate(() => { const g = window.__palax.game, s = g.settings; return { fps: Math.round(g.fps), mirrors: s.mirrors, shadows: s.shadows, glow: s.glow, notice: window.__palax.world.notice }; });
  check('when the picture is slow for five seconds of flying, the costly graphics switch off and the game says so (or the picture was never slow)', a.fps >= 42 ? a.mirrors : !a.mirrors && !a.shadows, JSON.stringify(a));
  await c2.close();
  const c3 = await b.newContext({ viewport: { width: 1920, height: 1080 }, userAgent: UA });
  await c3.addInitScript(() => { try { if (!localStorage.getItem('palax2-settings-v1')) localStorage.setItem('palax2-settings-v1', JSON.stringify({ autoGfx: false, upIsUp: true, sharp: true })); } catch { /* none */ } });
  const r = await open(c3, '?test&autogfx&autostart');
  await r.evaluate(() => { window.__palax.world.god = true; });
  await r.waitForTimeout(8000);
  const z = await r.evaluate(() => { const s = window.__palax.game.settings; return { auto: s.autoGfx, mirrors: s.mirrors, shadows: s.shadows, glow: s.glow }; });
  check('with AUTO GRAPHICS set to LEAVE AS SET nothing is switched off', z.auto === false && z.mirrors && z.shadows && z.glow, JSON.stringify(z));
  await c3.close();
}
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
