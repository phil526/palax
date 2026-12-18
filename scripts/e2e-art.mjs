// Checks for the painted screens (the approved art pack): title, main menu, mission select, briefing,
// paint, hangar, archive gallery, cutscenes, pause, results, and that every picture loads.
// Needs a server: node scripts/e2e-art.mjs http://localhost:5173/
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:5173/';
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let pass = 0, fail = 0;
const check = (name, ok, info = '') => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const errors = [], bad = [];
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
const open = async (query) => {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|AudioContext/.test(m.text())) errors.push(m.text()); }); // (a missing file is caught by the response check below; the 404 left over is the browser asking for a favicon)
  p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  p.on('requestfailed', (r) => bad.push('failed ' + r.url()));
  await p.goto(BASE + query);
  await p.waitForFunction(() => window.__palax && window.__palax.game.menu);
  await p.waitForTimeout(300);
  return p;
};
const key = async (p, k, n = 1) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(140); } };
const state = (p) => p.evaluate(() => { const g = window.__palax.game, m = g.menu; return { title: m?.title ?? null, screen: m?.o.screen ?? null, sel: m?.sel ?? -1, mode: g.mode, on: document.getElementById('anime').classList.contains('on'), stage: document.querySelector('#anime .stage').className }; });
const names = (p) => p.evaluate(() => [...document.querySelectorAll('#anime .item .nm')].map((e) => e.childNodes[0]?.textContent ?? '').join('|'));

// ---- title ---------------------------------------------------------------------------------
let p = await open('?test&title');
await p.evaluate(() => { try { localStorage.clear(); } catch { /* ignore */ } }); await p.close(); p = await open('?test&title');
await p.waitForFunction(() => { const i = document.querySelector('#anime .bg.show'); return i && i.complete && i.naturalWidth > 0; });
const title = await p.evaluate(() => {
  const st = document.querySelector('#anime .stage').getBoundingClientRect(), im = document.querySelector('#anime .bg.show'), pr = document.querySelector('#anime .press'), r = pr.getBoundingClientRect();
  return { screen: window.__palax.game.menu.o.screen, src: im.getAttribute('src'), nat: [im.naturalWidth, im.naturalHeight], shown: [Math.round(st.width), Math.round(st.height)], fit: getComputedStyle(im).objectFit,
    press: pr.textContent, pressY: (r.top + r.height / 2 - st.top) / st.height, pressVisible: getComputedStyle(pr).display !== 'none', items: document.querySelectorAll('#anime .panel .item').length, panelShown: getComputedStyle(document.querySelector('#anime .panel')).display !== 'none', logoText: /PALAX/.test(document.querySelector('#anime .stage').textContent) };
});
const natA = title.nat[0] / title.nat[1], shownA = title.shown[0] / title.shown[1];
check('the title screen shows the full-size title painting at 16:9, not stretched', title.screen === 'title' && /hd\/flight\.webp$/.test(title.src) && title.nat[0] === 1672 && Math.abs(natA - shownA) < 0.01 && title.fit === 'cover', JSON.stringify(title));
check('PRESS START appears under the flight logo, and no second logo is drawn over the painting', title.press === 'PRESS START' && title.pressVisible && title.pressY > 0.60 && title.pressY < 0.74 && !title.panelShown && !title.logoText, JSON.stringify(title));
await key(p, 'Enter'); let s = await state(p);
check('Enter on the title goes to the main menu', s.screen === 'main', JSON.stringify(s));
await p.close(); p = await open('?test&title');
await p.evaluate(() => { let down = false; navigator.getGamepads = () => [{ connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down && i === 9, value: down && i === 9 ? 1 : 0 })) }]; window.__pad = (v) => { down = v; }; });
await p.waitForTimeout(200); await p.evaluate(() => window.__pad(true)); await p.waitForTimeout(250); await p.evaluate(() => window.__pad(false)); s = await state(p);
check('the controller\'s Start button on the title goes to the main menu', s.screen === 'main', JSON.stringify(s));
await p.close(); p = await open('?test&title');
await p.evaluate(() => { const el = document.getElementById('anime'), o = { pointerType: 'touch', pointerId: 7, clientX: 640, clientY: 400, bubbles: true }; el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o)); });
await p.waitForTimeout(300); s = await state(p);
check('a tap on the title goes to the main menu', s.screen === 'main', JSON.stringify(s));
await p.close(); p = await open('?test&title');
await p.mouse.click(640, 300); await p.waitForTimeout(300); s = await state(p);
check('a click on the title goes to the main menu', s.screen === 'main', JSON.stringify(s));

// ---- main menu -----------------------------------------------------------------------------
const main = await p.evaluate(() => { const st = document.querySelector('#anime .stage'), im = document.querySelector('#anime .bg.show'), sel = document.querySelector('#anime .item.sel');
  return { names: [...document.querySelectorAll('#anime .item .nm')].map((e) => e.textContent).join('|'), bg: im?.getAttribute('src'), sel: sel?.textContent, arrow: sel ? getComputedStyle(sel.querySelector('.arrow')).display : '', vals: [...document.querySelectorAll('#anime .item .val')].filter((e) => getComputedStyle(e).display !== 'none').length, keys: document.querySelector('#anime .foot .keys').textContent, cls: st.className }; });
check('the main menu has exactly PLAY, MISSION SELECT, PAINT, HANGAR, ARCHIVE, CONTROLS and SETTINGS on the flight painting', main.names === 'PLAY|MISSION SELECT|PAINT|HANGAR|ARCHIVE|CONTROLS|SETTINGS' && /hd\/flight\.webp$/.test(main.bg) && main.vals === 0, JSON.stringify(main));
check('the chosen item is marked with the orange bar and its arrow', /^PLAY/.test(main.sel) && main.arrow === 'block', JSON.stringify(main));
await key(p, 'ArrowDown', 2); s = await state(p); const sel2 = s.sel; await key(p, 'ArrowUp', 2);
const box = await p.evaluate(() => { const r = document.querySelectorAll('#anime .item')[4].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
await p.mouse.move(box[0] - 5, box[1]); await p.mouse.move(box[0], box[1]); await p.waitForTimeout(250); s = await state(p); const hover = s.sel;
await p.mouse.click(box[0], box[1]); await p.waitForTimeout(300); s = await state(p);
check('the menu follows the keyboard and the mouse: arrows move, hover picks, a click opens', sel2 === 2 && hover === 4 && s.title === 'ARCHIVE', JSON.stringify({ sel2, hover, s }));
await key(p, 'Escape'); s = await state(p);
const opened = [];
for (let i = 0; i < 7; i++) { await p.evaluate((n) => { window.__palax.game.menu.sel = n; }, i); await key(p, 'Enter'); const t = await state(p); opened.push(t.screen + ':' + t.title); await key(p, 'Escape'); const u = await state(p); if (u.screen !== 'main') opened.push('NO-BACK:' + u.screen); }
check('every main menu item opens its screen, and Back returns from each', opened.join() === 'brief:MISSION BRIEFING,missions:MISSION SELECT,paint:PAINT,hangar:HANGAR,archive:ARCHIVE,controls:CONTROLS,settings:SETTINGS', opened.join());

// ---- mission select and briefing -----------------------------------------------------------
await p.evaluate(() => { window.__palax.game.menu.sel = 1; }); await key(p, 'Enter');
const ms = await p.evaluate(() => ({ names: [...document.querySelectorAll('#anime .item.tall .nm')].map((e) => e.childNodes[0].textContent + ' / ' + e.querySelector('b').textContent).join('|'), vals: [...document.querySelectorAll('#anime .item.tall .val')].map((e) => e.textContent).join('|'), thumbs: [...document.querySelectorAll('#anime .item.tall .th')].filter((i) => i.complete && i.naturalWidth > 0).length, head: document.querySelector('#anime .chd').textContent, pic: document.querySelector('#anime .pic img').getAttribute('src') }));
check('mission select lists the five missions by name with a picture each, and all five are marked playable because all five levels exist', ms.names === 'KORAN / CANYON RUN|VELTA / SKYROOT PURSUIT|DRAXIS / FORGE SIEGE|NEXUS / RINGFALL ASSAULT|LYRIA / ICEBOUND SIGNAL' && ms.vals === 'PLAYABLE|PLAYABLE|PLAYABLE|PLAYABLE|PLAYABLE' && ms.thumbs === 5 && ms.head === 'KORAN — CANYON RUN' && /planets\/koran\.webp$/.test(ms.pic), JSON.stringify(ms));
await key(p, 'ArrowDown', 3); const nx = await p.evaluate(() => ({ head: document.querySelector('#anime .chd').textContent, pic: document.querySelector('#anime .pic img').getAttribute('src') }));
check('the preview follows the mission chosen', nx.head === 'NEXUS — RINGFALL ASSAULT' && /planets\/nexus\.webp$/.test(nx.pic), JSON.stringify(nx));
await key(p, 'ArrowUp', 3); await key(p, 'Enter'); await p.waitForTimeout(400);
const br = await p.evaluate(() => { const q = (s) => document.querySelector(s); return { title: q('#anime .head').textContent, head: q('#anime .chd').textContent, rows: [...document.querySelectorAll('#anime .row')].map((r) => r.textContent).join('|'), obj: q('#anime .ctx').textContent, objHead: q('#anime .cth').textContent, pic: q('#anime .pic img').getAttribute('src'), radio: getComputedStyle(q('#anime .radio')).display, who: q('#anime .radio .who').textContent, port: q('#anime .radio img').naturalWidth, say: q('#anime .radio .txt').textContent, items: [...document.querySelectorAll('#anime .item .nm')].map((e) => e.textContent).join('|') }; });
check('the briefing shows the mission title, planet, objective, artwork and Nero on the radio, with Launch and Back', br.title === 'MISSION BRIEFING' && br.head === 'KORAN — CANYON RUN' && /PLANETKORAN/.test(br.rows) && br.objHead === 'OBJECTIVE' && br.obj === 'BREAK THROUGH THE CANYON, DEFEAT THE DUST JACKAL DEFENCES AND DESTROY THE SCRAP-HAULER COMMAND RIG.' && /koran\.webp$/.test(br.pic) && br.radio === 'flex' && /NERO/.test(br.who) && br.port > 0 && br.say.length > 5 && /^LAUNCH\|DIFFICULTY\|BACK$/.test(br.items), JSON.stringify(br));
await key(p, 'Escape'); s = await state(p); const backTo = s.title; await key(p, 'Enter');
await key(p, 'Enter'); await p.waitForTimeout(500);
const fly = await p.evaluate(() => { const g = window.__palax.game, h = document.getElementById('hud'), d = h.getContext('2d').getImageData(0, 0, h.width, h.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return { mode: g.mode, menu: !!g.menu, level: g.world.def.id, on: document.getElementById('anime').classList.contains('on'), hud: [h.width, h.height], gl: document.getElementById('gl').width, hudPixels: n, rails: g.world.rails }; });
check('Back returns to mission select, and Launch starts the Koran level that was already there', backTo === 'MISSION SELECT' && fly.mode === 'play' && !fly.menu && fly.level === 'koran' && fly.rails, JSON.stringify({ backTo, fly }));
check('in flight the painted screens are gone and the HUD is pixel art at the game\'s own resolution', !fly.on && fly.hud[0] === fly.gl && fly.hud[0] <= 760 && fly.hudPixels > 2000, JSON.stringify(fly));

// ---- pause, results, failed ----------------------------------------------------------------
await p.evaluate(() => window.__palax.game.pause()); await p.waitForTimeout(300); s = await state(p);
const pz = await names(p);
check('pause shows over the flying picture', s.screen === 'pause' && s.on && /live/.test(s.stage) && pz === 'RESUME|RESTART|CONTROLS|SETTINGS|EXIT TO MENU', JSON.stringify(s) + pz);
await key(p, 'Enter'); await p.waitForTimeout(250); s = await state(p);
check('Resume goes back to flying', s.mode === 'play' && s.title === null && !s.on, JSON.stringify(s));
await p.evaluate(() => { const P = window.__palax, w = P.world; P.game.frozen = true; Object.assign(w.stats, { kills: 42, sent: 48, score: 9120, time: 327, damage: 18, objectives: 6 }); w.complete = true; P.game.frozen = false; });
await p.waitForTimeout(600);
const won = await p.evaluate(() => { const q = (s) => document.querySelector(s); return { title: q('#anime .head').textContent, rows: [...document.querySelectorAll('#anime .row')].map((r) => r.children[0].textContent + '=' + r.children[1].textContent).join('|'), medal: getComputedStyle(q('#anime .medal')).display, medalImg: q('#anime .medal img').naturalWidth, medalSrc: q('#anime .medal img').getAttribute('src'), port: q('#anime .cport img').naturalWidth, items: [...document.querySelectorAll('#anime .item .nm')].map((e) => e.textContent).join('|') }; });
check('MISSION COMPLETE shows enemies destroyed, time taken, objectives completed, damage received and the grade medal', won.title === 'MISSION COMPLETE' && /ENEMIES DESTROYED=42 OF 48/.test(won.rows) && /TIME TAKEN=5:27/.test(won.rows) && /OBJECTIVES COMPLETED=6 \/ 6/.test(won.rows) && /DAMAGE RECEIVED=18/.test(won.rows) && won.medal === 'block' && won.medalImg > 0 && /ui\/medal-[sabcd]\.webp$/.test(won.medalSrc) && won.port > 0, JSON.stringify(won));
await p.evaluate(() => { const g = window.__palax.game; g.startMission(false); g.frozen = true; g.world.damagePlayer(500); window.__palax.sim(3, {}); g.frozen = false; }); await p.waitForTimeout(600);
const lost = await p.evaluate(() => ({ title: document.querySelector('#anime .head').textContent, items: [...document.querySelectorAll('#anime .item .nm')].map((e) => e.textContent).join('|'), red: document.getElementById('anime').classList.contains('red') }));
check('MISSION FAILED offers Retry and Exit to Menu', lost.title === 'MISSION FAILED' && /RETRY MISSION/.test(lost.items) && /EXIT TO MENU$/.test(lost.items) && lost.red, JSON.stringify(lost));
await p.evaluate(() => { const m = window.__palax.game.menu; m.sel = m.items.length - 1; }); await key(p, 'Enter'); await p.waitForTimeout(300); s = await state(p);
check('Exit to Menu returns to the main menu', s.screen === 'main' && s.mode === 'menu', JSON.stringify(s));

// ---- paint, hangar -------------------------------------------------------------------------
await p.evaluate(() => { window.__palax.game.menu.sel = 2; }); await key(p, 'Enter');
const pt0 = await p.evaluate(() => ({ live: document.getElementById('anime').classList.contains('live'), paint: window.__palax.game.settings.paint, names: [...document.querySelectorAll('#anime .item .nm')].map((e) => e.textContent).join('|') }));
await key(p, 'ArrowDown', 3); await p.waitForTimeout(200); // desert camo: 50 kills in one mission, which this pilot has not done
const pt1 = await p.evaluate(() => { const g = window.__palax.game; return { view: g.paintView, paint: g.settings.paint }; });
await key(p, 'Enter'); const pt1b = await p.evaluate(() => window.__palax.game.settings.paint); // locked: pressing does not fit it
await key(p, 'Escape'); const pt2 = await p.evaluate(() => { const g = window.__palax.game; return { view: g.paintView, paint: g.settings.paint }; });
check('Paint shows the schemes over the live turntable; a locked one can be looked at but the Sunlance keeps its own white', pt0.live && pt0.paint === 'white' && /^RESISTANCE WHITE\|/.test(pt0.names) && pt1.view === 'camo' && pt1.paint === 'white' && pt1b === 'white' && pt2.view === 'white' && pt2.paint === 'white', JSON.stringify({ pt0, pt1, pt2 }));
await p.evaluate(() => { window.__palax.game.menu.sel = 3; }); await key(p, 'Enter'); await p.waitForTimeout(400);
const hg = await p.evaluate(() => ({ head: document.querySelector('#anime .chd').textContent, pic: document.querySelector('#anime .pic img').getAttribute('src'), nat: document.querySelector('#anime .pic img').naturalWidth, rows: [...document.querySelectorAll('#anime .row')].map((r) => r.children[0].textContent).join('|') }));
await key(p, 'Escape');
check('Hangar shows the Sunlance artwork and its specifications', hg.head === 'SUNLANCE N-01' && /ships\/sunlance-sheet\.webp$/.test(hg.pic) && hg.nat > 0 && /HULL\|ENGINES\|CRUISE \/ BOOST SPEED\|ARMOUR\|WEAPONS/.test(hg.rows), JSON.stringify(hg));

// ---- archive gallery -----------------------------------------------------------------------
const imgs = () => p.evaluate(() => performance.getEntriesByType('resource').filter((r) => /assets\/palax\/.*\.webp/.test(r.name)).length);
const before = await imgs();
await p.evaluate(() => { window.__palax.game.menu.sel = 4; }); await key(p, 'Enter');
await p.evaluate(() => { const m = window.__palax.game.menu; m.sel = m.items.findIndex((i) => /GALLERY/.test(i.label())); }); await key(p, 'Enter');
const cats = await names(p);
check('the archive gallery has Nero, the Sunlance, the worlds, enemies, factions and bosses', cats === 'NERO|SUNLANCE N-01|WORLDS|ENEMIES|FACTIONS|BOSSES|BACK', cats);
await p.evaluate(() => { window.__palax.game.menu.sel = 3; }); await key(p, 'Enter'); await p.waitForTimeout(500); // enemies: four small panels
const g0 = await imgs();
await key(p, 'ArrowDown'); await p.waitForTimeout(500); const g1 = await imgs();
const small = await p.evaluate(() => { const im = document.querySelector('#anime .pic img'), r = im.getBoundingClientRect(); return { nat: im.naturalWidth, shown: Math.round(r.width), ratio: (r.width / r.height) / (im.naturalWidth / im.naturalHeight), cap: document.querySelector('#anime .pic .cap').textContent, head: document.querySelector('#anime .chd').textContent }; });
check('gallery pictures are fetched one at a time as they are chosen', g1 === g0 + 1 && before < 16, JSON.stringify({ before, g0, g1 }));
check('a small panel is shown at preview size with its own shape, not stretched across the screen', small.nat > 0 && small.shown <= small.nat * 2.6 + 1 && Math.abs(small.ratio - 1) < 0.02 && small.cap === 'PREVIEW SIZE', JSON.stringify(small));
await key(p, 'Escape', 3); s = await state(p);
check('Back steps out of the gallery to the main menu', s.screen === 'main', JSON.stringify(s));

// ---- every picture loads -------------------------------------------------------------------
const art = await p.evaluate(async () => { const A = window.__palax.art.ART, out = { n: 0, total: Object.keys(window.__palax.art.ART).length, bad: [], size: [] };
  await Promise.all(Object.entries(A).map(([k, a]) => new Promise((res) => { const im = new Image(); im.onload = () => { out.n++; if (im.naturalWidth !== a.w || im.naturalHeight !== a.h) out.size.push(k + ' ' + im.naturalWidth + 'x' + im.naturalHeight + ' not ' + a.w + 'x' + a.h); res(); }; im.onerror = () => { out.bad.push(k); res(); }; im.src = a.src; })));
  const G = window.__palax.art.GALLERY; out.gallery = G.reduce((n, g) => n + g.items.length, 0); out.unknown = G.flatMap((g) => g.items).filter((i) => !A[i.art]).map((i) => i.art);
  return out; });
check('every picture in the asset manifest loads, at the size the manifest gives', art.n === art.total && art.total >= 47 && art.bad.length === 0 && art.size.length === 0 && art.unknown.length === 0, JSON.stringify(art));
// 0.32 and 0.33: every speaker with a face has a drawn portrait on the radio (drawn in ChatGPT at Philip's request); only the Lyria signal is still drawn from boxes
const em = await p.evaluate(() => { const A = window.__palax.art, cols = (who) => { const c = A.portrait(who); if (!c || c.width !== 40 || c.height !== 40) return 0; const d = c.getContext('2d').getImageData(0, 0, 40, 40).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); return s.size; };
  const out = { faces: {}, gallery: [], big: [] }; for (const who of ['nero', 'rixa', 'selaen', 'vorax', 'ember', 'anvil', 'signal']) out.faces[who] = cols(who);
  const F = A.GALLERY.find((x) => x.name === 'FACTIONS').items.map((i) => i.art); out.gallery = ['rixa', 'selaen', 'vorax', 'ember', 'anvil'].filter((k) => !F.includes(k) || !A.ART[k]);
  out.big = ['koran', 'velta', 'draxis', 'nexus', 'lyria', 'systemMap', 'neroHangar', 'crewHangar', 'flightFormation', 'neroCockpit', 'neroSunset', 'formationSmall'].filter((k) => A.ART[k].small || A.ART[k].w < 1300);
  return out; });
check('0.33: Nero, Rixa, Selaen, Vorax, EMBER and ANVIL have drawn portraits on the radio, and the five in the gallery are there', ['nero', 'rixa', 'selaen', 'vorax', 'ember', 'anvil'].every((w) => em.faces[w] >= 20 && em.faces[w] <= 36) && em.faces.signal > 0 && em.faces.signal < 16 && em.gallery.length === 0, JSON.stringify(em));
// 0.34: story scenes with pictures inside a mission: every moment has its still
const sl = await p.evaluate(() => { const P = window.__palax, A = P.art, M = P.story.MOMENTS, out = { n: 0, bad: [], cols: {}, pan: [A.stillPan(0), A.stillPan(3), A.stillPan(60)], data: Object.keys(A.STILL_DATA).length, moves: 0, warm: 0, rough: 0 };
  const count = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); return s.size; };
  const sig = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0; return h; };
  const lit = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 120) n++; return n / (d.length / 4); };
  for (const id of Object.keys(M)) M[id].forEach((m, i) => { const k = id + i, c = A.still(k); out.n++; if (!c || c.width !== 144 || c.height !== 64) { out.bad.push(k); return; } out.cols[k] = count(c);
    const a = sig(A.stillFrame(k, 1.0, 2.0, 3, false)), b = sig(A.stillFrame(k, 1.5, 5.0, 3, false)); if (a !== b) out.moves++;
    if (lit(A.stillFrame(k, 1.0, 0.05, 3, false)) < 0.1 && lit(A.stillFrame(k, 1.0, 3, 0.05, false)) < 0.1) out.warm++; });
  out.none = A.still('nowhere9'); return out; });
check('0.34: each of the ten story moments has a still for the flight screen, 144 by 64 in a short list of colours; nine are drawn pictures and the Lyria signal is its trace', sl.n === 10 && sl.bad.length === 0 && sl.data === 9 && Object.entries(sl.cols).every(([k, n]) => k === 'lyria1' ? n >= 4 && n <= 12 : n >= 24 && n <= 36) && sl.none === null, JSON.stringify(sl));
check('0.34: a still comes on like the radio\'s tube: it warms up from a line and shuts down to one, and while it is up it drifts across and flickers', sl.warm === 10 && sl.moves === 10 && sl.pan[0] === 0 && sl.pan[1] > 2 && sl.pan[1] < 16 && sl.pan[2] === 16, JSON.stringify({ warm: sl.warm, moves: sl.moves, pan: sl.pan }));
check('0.33: the world panels, the system map and six cutscene frames are full-size pictures, not previews', em.big.length === 0, JSON.stringify(em.big));
// 0.33: Philip asked for the radio faces to come through like an 80s television, with mouths that move as they speak, for everyone
const tv = await p.evaluate(() => { const A = window.__palax.art, who = ['nero', 'ember', 'anvil', 'rixa', 'selaen', 'vorax', 'signal'], out = { lines: {}, moves: {}, warm: {}, mouth: {}, stray: {} };
  const px = (c) => c.getContext('2d').getImageData(0, 0, 40, 40).data, lum = (d, i) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
  for (const w of who) {
    const a = px(A.tvFace(w, 3.31, 2, 3, 0, false)), b = px(A.tvFace(w, 3.77, 2, 3, 0, false)), plain = px(A.portrait(w));
    let even = 0, odd = 0, diff = 0, moved = 0; for (let y = 2; y < 38; y++) for (let x = 2; x < 38; x++) { const i = (y * 40 + x) * 4; if (y % 2) odd += lum(a, i); else even += lum(a, i); if (Math.abs(lum(a, i) - lum(plain, i)) > 6) diff++; if (Math.abs(lum(a, i) - lum(b, i)) > 6) moved++; }
    out.lines[w] = +(odd / even).toFixed(2); out.moves[w] = moved; out.stray[w] = diff;
    const cold = px(A.tvFace(w, 1, 0.05, 3, 0, false)); let lit = 0, mid = 0; for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) if (lum(cold, (y * 40 + x) * 4) > 120) { lit++; if (y >= 17 && y <= 22) mid++; }
    out.warm[w] = lit > 0 && lit === mid && lit < 200;
    const m = A.MOUTH[w]; if (!m) continue;
    const shut = px(A.tvFace(w, 3.31, 2, 3, 0, false)), open = px(A.tvFace(w, 3.31, 2, 3, 2, false)); let inside = 0, outside = 0;
    for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) { const i = (y * 40 + x) * 4; if (shut[i] !== open[i] || shut[i + 1] !== open[i + 1] || shut[i + 2] !== open[i + 2]) { if (x >= m[0] - 1 && x <= m[0] + m[2] && y >= m[1] && y <= m[1] + 6) inside++; else outside++; } }
    out.mouth[w] = [inside, outside];
  }
  const L = ['THEY ARE OFF ME.', 'EMBER ON YOUR WING,', 'NERO.'], seen = new Set(); for (let t = 0; t < 3; t += 1 / 60) seen.add(A.mouthShape(L, t, 3));
  out.shapes = [...seen].sort().join(''); out.after = A.mouthShape(L, 3.2, 3); out.before = A.mouthShape(L, 0.05, 3); out.silent = A.mouthShape(L, 1, 0);
  return out; });
check('0.33: every radio face comes through as on an 80s television: scan lines, a picture that moves, and a tube that warms up from a line', Object.values(tv.lines).every((r) => r < 0.9) && Object.values(tv.moves).every((n) => n > 8) && Object.values(tv.stray).every((n) => n > 300) && Object.values(tv.warm).every(Boolean) && Object.keys(tv.lines).length === 7, JSON.stringify({ lines: tv.lines, moves: tv.moves, warm: tv.warm }));
check('0.33: all six people open their mouths as they speak, only at the mouth, and shut them when the words end', Object.keys(tv.mouth).length === 6 && Object.values(tv.mouth).every(([i, o]) => i >= 4 && o === 0) && tv.shapes === '012' && tv.after === 0 && tv.before === 0 && tv.silent === 0, JSON.stringify({ mouth: tv.mouth, shapes: tv.shapes, after: tv.after }));
const p2 = await ctx.newPage(); p2.on('pageerror', (e) => errors.push(e.message)); await p2.goto(BASE + '?test&unlock&level=koran&autostart'); await p2.waitForFunction(() => window.__palax && window.__palax.world); await p2.waitForTimeout(2500);
const talk = await p2.evaluate(async () => { const P = window.__palax, w = P.world; w.radio('tvcheck', 'ember', P.story.WINGMEN.koran.thanks, 6, true); const o = { talk: w.radioTalk, age0: w.radioAge, shapes: [] };
  for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 50)); o.shapes.push(P.art.mouthShape(w.radioLines, w.radioAge, w.radioTalk)); } o.age1 = w.radioAge; o.kinds = [...new Set(o.shapes)].length; delete o.shapes; return o; });
check('0.33: in flight a message knows how long it takes to say, and the mouth moves through it', talk.talk > 1 && talk.age0 === 0 && talk.age1 > 1 && talk.kinds >= 2, JSON.stringify(talk));
await p2.close();
await p.close();

// ---- cutscenes: the prologue the first time, then straight to the briefing -------------------
p = await open('?test&locked&brief');
await p.evaluate(() => { try { localStorage.clear(); } catch { /* ignore */ } }); await p.close(); p = await open('?test&locked&brief');
await key(p, 'Enter'); await p.waitForTimeout(400);
const c0 = await p.evaluate(() => ({ title: window.__palax.game.menu.title, screen: window.__palax.game.menu.o.screen, text: document.querySelector('#anime .ctx').textContent, pic: document.querySelector('#anime .pic img').getAttribute('src'), cap: document.querySelector('#anime .pic .cap').textContent }));
await key(p, 'Enter'); await p.waitForTimeout(300);
const c1 = await p.evaluate(() => ({ text: document.querySelector('#anime .ctx').textContent, cap: document.querySelector('#anime .pic .cap').textContent }));
await key(p, 'Enter', 2); await p.waitForTimeout(200); const c3 = await p.evaluate(() => document.querySelector('#anime .pic .cap').textContent);
await key(p, 'Enter'); await p.waitForTimeout(300); s = await state(p);
check('the first PLAY tells the prologue as a cutscene of four pictures with its words under them, then opens the briefing', c0.screen === 'cutscene' && c0.title === 'PROLOGUE' && /THE PALAX SYSTEM/.test(c0.text) && /system-map\.webp$/.test(c0.pic) && c0.cap === '1 / 4' && c1.cap === '2 / 4' && c1.text !== c0.text && c3 === '4 / 4' && s.title === 'MISSION BRIEFING', JSON.stringify({ c0, c1, c3, s }));
await key(p, 'Enter'); await p.waitForTimeout(400);
const tour = await p.evaluate(() => { const w = window.__palax.world; return { phases: w.brief ? w.brief.phases.join() : 'none', mode: window.__palax.game.mode }; });
check('Launch then goes to the fly-over of the world, which is all that is left of the old intro', tour.phases === 'tour' && tour.mode === 'play', JSON.stringify(tour));
await p.evaluate(() => window.__palax.game.openMain()); await p.waitForTimeout(200); await key(p, 'Enter'); await p.waitForTimeout(300); s = await state(p);
check('the prologue is told once: the next PLAY opens the briefing at once', s.title === 'MISSION BRIEFING', JSON.stringify(s));
await key(p, 'Escape');
const sc = await p.evaluate(async () => { const g = window.__palax.game, o = {}; let done = 0;
  g.playScene('TEST', [{ art: 'neroHangar', text: ['ONE'], radio: { art: 'neroPortrait', name: 'NERO', text: 'RADIO LINE' } }, { art: 'crewHangar', text: ['TWO'], hold: 0.4 }], () => { done++; });
  await new Promise((r) => setTimeout(r, 300)); o.screen = g.menu.o.screen; o.radio = getComputedStyle(document.querySelector('#anime .radio')).display; o.say = document.querySelector('#anime .radio .txt').textContent;
  g.menu.items[0].act(); await new Promise((r) => setTimeout(r, 200)); o.second = document.querySelector('#anime .ctx').textContent; o.radio2 = getComputedStyle(document.querySelector('#anime .radio')).display;
  await new Promise((r) => setTimeout(r, 900)); o.after = g.menu.o.screen; o.done = done;
  g.playScene('TEST', [{ art: 'neroHangar', text: ['ONE'] }, { art: 'crewHangar', text: ['TWO'] }], () => { done++; }); await new Promise((r) => setTimeout(r, 200)); g.menu.o.back(); o.skipped = g.menu.o.screen; o.done2 = done; return o; });
check('the cutscene player takes any row of pictures, with a radio line where there is one; it moves on by a press or by the clock, and can be skipped', sc.screen === 'cutscene' && sc.radio === 'flex' && sc.say === 'RADIO LINE' && sc.second === 'TWO' && sc.radio2 === 'none' && sc.after === 'main' && sc.done === 1 && sc.skipped === 'main' && sc.done2 === 2, JSON.stringify(sc));
await p.close();

// ---- locked missions, and the old pixel menus as a fallback ----------------------------------
p = await open('?test&locked');
await p.evaluate(() => { try { localStorage.clear(); } catch { /* ignore */ } }); await p.close(); p = await open('?test&locked');
await key(p, 'ArrowDown'); await key(p, 'Enter');
const lk = await p.evaluate(() => [...document.querySelectorAll('#anime .item.tall .val')].map((e) => e.textContent).join('|'));
check('a new pilot sees Koran playable and the other four locked', lk === 'PLAYABLE|LOCKED|LOCKED|LOCKED|LOCKED', lk);
await p.close(); p = await open('?test&pixelmenus');
const px = await p.evaluate(() => { const h = document.getElementById('hud'), d = h.getContext('2d').getImageData(0, 0, h.width, h.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return { n, on: document.getElementById('anime').classList.contains('on') }; });
check('?pixelmenus still draws the menus in the pixel HUD', px.n > 500 && !px.on, JSON.stringify(px));
await p.close();

check('no picture or file failed to load', bad.length === 0, bad.slice(0, 5).join(' | '));
check('no errors in the console', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
