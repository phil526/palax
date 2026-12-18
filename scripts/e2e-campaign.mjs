// Campaign checks: the four worlds after Koran, their bosses, saved progress, difficulty and the
// ending. Needs a server (npm run dev or preview). Koran itself is covered by scripts/e2e.mjs.
//   node scripts/e2e-campaign.mjs [url] [world ... | frame]   ('frame': only the checks that are not about one world)
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:5173/';
const only = process.argv.slice(3);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let pass = 0, fail = 0;
const check = (name, ok, info = '') => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const errors = [];
const ctx = await b.newContext({ viewport: { width: 912, height: 496 } }); // one context, so saved progress carries across reloads
const open = async (query) => {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|AudioContext/.test(m.text())) errors.push(m.text()); });
  await p.goto(BASE + query);
  await p.waitForFunction('window.__palax', null, { timeout: 60000 });
  await p.waitForTimeout(500);
  return p;
};

const WORLDS = {
  velta: { name: 'VELTA', boss: 'THORN SPINE', stages: 2, power: ['wing', 'shield'], guns: 4 },
  draxis: { name: 'DRAXIS', boss: 'MAGMA TITAN', stages: 2, power: ['rapid', 'overdrive', 'shield'], guns: 6 },
  nexus: { name: 'NEXUS', boss: 'OBSIDIAN DREADNOUGHT', stages: 3, power: ['wing', 'rapid', 'overdrive', 'shield'], guns: 4 },
  lyria: { name: 'LYRIA', boss: 'SIGNAL CORE', stages: 2, power: ['rapid', 'wing', 'shield', 'overdrive'], guns: 2 },
};

// ---- the campaign frame: locks, saved progress, difficulty, the ending ------------------------
if (!only.length || only.includes('frame')) {
  let p = await open('?test&locked');
  await p.evaluate(() => { try { localStorage.clear(); } catch { /* ignore */ } });
  await p.close(); p = await open('?test&locked');
  const lock = await p.evaluate(() => { const g = window.__palax.game; return ['koran', 'velta', 'draxis', 'nexus', 'lyria'].map((id) => g.isOpen(id)); });
  check('a new pilot has only Koran open', lock.join() === 'true,false,false,false,false', lock.join());
  const prog = await p.evaluate(() => { const g = window.__palax.game, w = window.__palax.world; g.level = 'koran'; g.startMission(false); g.frozen = true; w.stats.score = 4321; g.record(); const m = g.endMenu(true); return { open: g.isOpen('velta'), later: g.isOpen('draxis'), next: m.items.map((i) => i.label()).join('|'), title: m.title, best: g.settings.best.koran }; });
  check('winning a mission opens the next one and offers it on the end screen', prog.open && !prog.later && /NEXT MISSION\s+VELTA/.test(prog.next) && prog.title === 'MISSION COMPLETE' && prog.best === 4321, JSON.stringify(prog));
  await p.close(); p = await open('?test&locked');
  const kept = await p.evaluate(() => { const g = window.__palax.game; return { open: g.isOpen('velta'), later: g.isOpen('draxis'), cleared: g.settings.cleared.join(), best: g.settings.best.koran }; });
  check('progress and best scores are still there after a reload', kept.open && !kept.later && kept.cleared === 'koran' && kept.best === 4321, JSON.stringify(kept));
  const end = await p.evaluate(() => { const g = window.__palax.game, w = window.__palax.world; const out = {};
    for (const id of ['velta', 'draxis', 'nexus']) { g.level = id; g.startMission(false); g.frozen = true; w.stats.score = 1000; g.record(); }
    g.level = 'lyria'; g.startMission(false); g.frozen = true; w.stats.score = 1000; out.before = g.endMenu(true).title; g.record(); const m = g.endMenu(true);
    out.title = m.title; out.lines = m.o.lines().map((l) => l[0]).join('|'); out.items = m.items.map((i) => i.label()).join('|'); out.all = g.settings.cleared.length; return out; });
  check('the last mission won with the rest flown ends the campaign with a total score', end.title === 'CAMPAIGN COMPLETE' && /CAMPAIGN SCORE\s+8321/.test(end.lines) && !/NEXT MISSION/.test(end.items) && end.all === 5, JSON.stringify(end));
  const diff = await p.evaluate(() => { const P = window.__palax, g = P.game, w = P.world; const out = [];
    for (let d = 0; d < 3; d++) { g.settings.difficulty = d; g.level = 'koran'; g.startMission(false); g.frozen = true; w.god = false; for (const e of w.enemies) e.escape(); P.sim(0.3, {}); const hp = w.hp; w.damagePlayer(10); out.push({ cost: +(hp - w.hp).toFixed(2), gap: w.fireScale }); }
    g.settings.difficulty = 1; return out; });
  check('difficulty: easy takes less damage and slower fire, hard takes more and faster', diff[0].cost === 6 && diff[1].cost === 10 && diff[2].cost === 13.5 && diff[0].gap > diff[1].gap && diff[1].gap === 0.75 && diff[2].gap < diff[1].gap, /* 0.27: every gap is a quarter shorter than it was (FIRE.pace), on each setting */ JSON.stringify(diff));
  const tbl = await p.evaluate(() => { const g = window.__palax.game, w = window.__palax.world; g.level = 'koran'; g.startMission(false); g.frozen = true; return w.def.railPickups.map((q) => q[0]); });
  check('Koran carries only the plain power-ups', !tbl.some((k) => ['rapid', 'wing', 'shield', 'overdrive'].includes(k)), tbl.join());
  await p.evaluate(() => { try { localStorage.clear(); } catch { /* ignore */ } });
  await p.close();

  // ---- the mission intros, the story and the archive ------------------------------------------
  p = await open('?test&locked&brief&pixelmenus'); // the intro as it was before the painted screens: still the game's fallback (the new flow is in e2e-art.mjs)
  const text = await p.evaluate(() => { const S = window.__palax.story, ids = ['koran', 'velta', 'draxis', 'nexus', 'lyria'], bad = [];
    for (const id of ids) { const c = S.STORY[id]; if (!c) { bad.push(id); continue; }
      if (c.story.length !== 4 || c.story.some((l) => l.length > 70)) bad.push(id + ' story');
      if (c.world.length !== 2 || c.leader.lines.length !== 2 || c.leader.lines.some((l) => l.length > 38) || c.nero.length > 40) bad.push(id + ' briefing');
      if (c.tour.length !== 4 || c.debrief.length !== 2 || c.debrief.some((l) => l.length > 36)) bad.push(id + ' tour/debrief'); }
    let n = 0, draft = 0; for (const sh of S.ARCHIVE) for (const e of sh.entries) { n++; if (e.lines.length > 5 || e.lines.some((l) => l.t.length > 50)) bad.push(e.name); if (e.lines.some((l) => l.draft)) draft++; }
    return { bad, n, draft, pages: S.PROLOGUE.length }; });
  check('every mission has its story, briefing, fly-over lines and debrief, and they fit the screen', text.bad.length === 0 && text.n === 28 && text.pages === 4 && text.draft > 0, JSON.stringify(text));
  const intro = await p.evaluate(() => { const P = window.__palax, g = P.game, w = P.world, o = {}; const run = () => { let n = 0; while (w.brief && n++ < 9000) P.sim(0.05); };
    w.skipLaunch = false; g.level = 'koran'; g.startMission(false, true); g.frozen = true;
    o.first = w.brief ? w.brief.phases.join() : 'none'; o.total = w.brief ? Math.round(w.brief.total) : 0; o.seen = g.settings.prologueSeen; o.hidden = !w.rig.root.visible; o.themeA = w.audio.played['music:themeA'] || 0;
    P.sim(0.2, {}); P.sim(0.8, { fire: true }); o.held = w.brief.i; P.sim(0.1, {}); P.sim(0.6, {}); P.sim(0.1, { fire: true }); o.tapped = w.brief.i;
    while (w.brief && w.brief.phase !== 'tour') P.sim(0.05); o.themeB = w.audio.played['music:themeB'] || 0; o.picksHidden = w.pickups.filter((q) => q.active).every((q) => !q.mesh.visible);
    run(); o.launch = !!w.seat || !!w.launch; let n = 0; while ((w.seat || w.launch) && n++ < 900) P.sim(0.05); o.z = Math.round(w.flight.railZ); o.rails = w.rails; o.shown = w.rig.root.visible; o.zone = w.zone; o.picks = w.pickups.filter((q) => q.active).every((q) => q.mesh.visible);
    g.frozen = false; g.openMain(); g.startMission(false, true); o.second = w.brief ? w.brief.phases.join() : 'none';
    g.skipBrief(); o.skipped = !w.brief && (!!w.seat || !!w.launch);
    g.startMission(false); o.restart = !!w.brief;
    g.openMain(); g.settings.intros = false; g.startMission(false, true); o.off = !!w.brief; g.settings.intros = true;
    w.skipLaunch = true; g.openMain(); g.playPrologue(); o.replay = w.brief ? w.brief.phases.join() : 'none'; g.frozen = true; run(); o.back = g.mode + (g.menu ? ' menu' : ''); g.frozen = false;
    return o; });
  check('the first mission opens with the prologue, the system map, the briefing and a fly-over, then the launch', intro.first === 'prologue,map,dossier,tour' && intro.total >= 55 && intro.seen && intro.hidden && intro.themeA > 0 && intro.themeB > 0 && intro.picksHidden && intro.launch && intro.z < 0 && intro.rails && intro.shown && intro.zone === 0 && intro.picks, JSON.stringify(intro));
  check('fire moves the intro on one part at a time, and pause skips all of it', intro.held === 1 && intro.tapped === 2 && intro.skipped, JSON.stringify({ held: intro.held, tapped: intro.tapped, skipped: intro.skipped }));
  check('the prologue is shown once; a restart, or intros switched off, shows no intro; the archive plays it again', intro.second === 'map,dossier,tour' && !intro.restart && !intro.off && intro.replay === 'prologue' && intro.back === 'menu menu', JSON.stringify(intro));
  const shots = await p.evaluate(() => { const P = window.__palax, g = P.game, w = P.world, out = {};
    for (const id of ['koran', 'velta', 'draxis', 'nexus', 'lyria']) { const o = { low: 99, wide: 0, dropLow: 99 };
      g.openMain(); g.level = id; g.startMission(false, true); g.frozen = true; o.phases = w.brief.phases.join();
      while (w.brief && w.brief.phase !== 'tour') P.sim(0.05);
      while (w.brief && w.brief.phase === 'tour') { w.brief.camera(g.cam); const c = g.cam.position; o.low = Math.min(o.low, c.y - w.ground(c.x, c.z)); if (w.brief.shot < 3) { const r = w.railAt(c.z); o.wide = Math.max(o.wide, Math.abs(c.x - r.x) / r.hw); } P.sim(0.1); }
      while (w.brief && w.brief.phase === 'drop') { const f = w.flight.pos; if (w.brief.t > 0.1) o.dropLow = Math.min(o.dropLow, f.y - w.ground(f.x, f.z)); w.brief.camera(g.cam); const c = g.cam.position; o.low = Math.min(o.low, c.y - w.ground(c.x, c.z)); P.sim(0.1); }
      o.z = Math.round(w.flight.railZ); o.dy = +(w.flight.pos.y - w.railAt(w.flight.pos.z).y).toFixed(1); o.low = +o.low.toFixed(1); o.wide = +o.wide.toFixed(2); o.dropLow = +o.dropLow.toFixed(1); g.frozen = false; out[id] = o; }
    return out; });
  for (const [id, o] of Object.entries(shots)) check(`${id}: the intro's cameras stay in the open and the Sunlance ends on the rail at the start`, o.phases === (id === 'koran' ? 'map,dossier,tour' : 'map,dossier,tour,drop') && o.low > 4 && o.wide < 0.8 && (id === 'koran' || o.dropLow > 20) && o.z < 0 && Math.abs(o.dy) < 2, JSON.stringify(o));
  const lore = await p.evaluate(() => { const P = window.__palax, g = P.game, w = P.world, o = {}; const count = () => g.archiveMenu().items.slice(0, 5).map((i) => i.label().replace(/\s+/g, ' ')).join('|');
    g.openMain(); g.settings.cleared = []; o.fresh = count(); g.settings.cleared = ['koran']; o.one = count(); g.settings.cleared = ['koran', 'velta', 'draxis', 'nexus', 'lyria']; o.all = count(); g.settings.cleared = [];
    g.level = 'velta'; g.world.skipBrief = true; g.startMission(false); g.frozen = true; o.won = g.endMenu(true).o.lines().map((l) => l[0]).slice(0, 3).join('|'); o.lost = g.endMenu(false).o.lines().map((l) => l[0]).slice(0, 2).join('|');
    return o; });
  check('the archive opens entry by entry as missions are flown, and a won mission shows what was found', /WORLDS 2 OF 6/.test(lore.fresh) && /GIANTS 1 OF 5/.test(lore.fresh) && /WORLDS 3 OF 6/.test(lore.one) && /WORLDS 6 OF 6\|FACTIONS 4 OF 4\|PEOPLE 6 OF 6\|SHIPS 7 OF 7\|GIANTS 5 OF 5/.test(lore.all) && /CRATED FOR DRAXIS/.test(lore.won) && !/CRATED/.test(lore.lost), JSON.stringify(lore));
  // the 2D pages are drawn at every render size without an error
  for (const res of [1, 2, 0]) {
    await p.evaluate((res) => { const g = window.__palax.game; g.frozen = false; g.openMain(); g.world.skipBrief = false; g.setRes(res); g.settings.prologueSeen = false; g.level = 'koran'; g.startMission(false, true); }, res);
    for (let i = 0; i < 4; i++) { await p.waitForTimeout(260); await p.evaluate(() => window.__palax.world.brief && window.__palax.world.brief.next()); }
  }
  check('the intro draws at all three render sizes', errors.length === 0, errors.slice(0, 2).join(' | '));
  await p.evaluate(() => { try { localStorage.clear(); } catch { /* ignore */ } });
  await p.close();

  // ---- 0.16: grades and salvage, the hangar, the model viewer, the tunes -----------------------
  p = await open('?test');
  const grade = await p.evaluate(() => { const P = window.__palax, g = P.game, w = P.world, s = g.settings, o = {};
    s.grades = {}; s.salvage = 0; s.upgrades = {}; s.cleared = [];
    const fly = (st) => { g.level = 'koran'; g.startMission(false); g.frozen = true; Object.assign(w.stats, st); g.record(); return { ...g.lastGrade, saved: s.grades.koran, bank: s.salvage }; };
    o.ace = fly({ kills: 60, sent: 60, damage: 0, objectives: 6, shots: 400, hits: 200, retries: 0, score: 9000, ally: 1 });
    o.lines = g.endMenu(true).o.lines().map((l) => l[0]).join('|');
    o.poor = fly({ kills: 10, sent: 60, damage: 200, objectives: 2, shots: 400, hits: 20, retries: 2, score: 1000, ally: -1 });
    o.mid = fly({ kills: 45, sent: 60, damage: 80, objectives: 5, shots: 400, hits: 100, retries: 0, score: 5000, ally: 0 });
    o.select = g.selectMenu ? g.selectMenu().items[0].label().replace(/\s+/g, ' ') : '';
    return o; });
  check('0.16 grades: a clean run earns the ace medal and salvage, a poor one earns none, and the best grade is the one kept', grade.ace.rank === 'S' && grade.ace.pts >= 88 && grade.ace.best && grade.ace.salvage === 1700 && /GRADE S\s+ACE MEDAL\s+NEW BEST/.test(grade.lines) && /SALVAGE \+1700/.test(grade.lines) && /WINGMAN SAVED/.test(grade.lines) && grade.poor.rank === 'D' && !grade.poor.best && grade.poor.salvage === 100 && grade.poor.saved === 'S' && ['A', 'B'].includes(grade.mid.rank) && grade.mid.saved === 'S' && grade.mid.bank === grade.ace.salvage + grade.poor.salvage + grade.mid.salvage, JSON.stringify(grade));
  const hangar = await p.evaluate(() => { const P = window.__palax, g = P.game, w = P.world, s = g.settings, o = {};
    const start = () => { g.level = 'koran'; g.startMission(false); g.frozen = true; w.god = true; for (const e of w.enemies) e.escape(); return { hp: w.hp, max: w.pw.maxHp, bombs: w.bombs }; };
    const rate = () => { start(); w.debugFree(0, 300, 200); for (const e of w.enemies) e.escape(); P.sim(5, { fire: true }); return w.stats.shots; };
    s.upgrades = {}; s.salvage = 150; o.plain = start(); o.shots0 = rate();
    const m = g.hangarMenu(); o.rows = m.items.map((i) => i.label().replace(/\s+/g, ' ')).join('|');
    m.items[0].act(); o.poor = { armour: s.upgrades.armour || 0, bank: s.salvage };
    s.salvage = 2000; m.items[0].act(); m.items[0].act(); m.items[5].act(); m.items[1].act(); o.fitted = { ...s.upgrades }; o.bank = s.salvage; o.row = m.items[0].label().replace(/\s+/g, ' ');
    o.ship = start(); o.shots1 = rate();
    m.items.find((i) => /^STRIP/.test(i.label())).act(); o.stripped = { n: Object.keys(s.upgrades).length, bank: s.salvage }; o.back = start();
    let saved = null; try { saved = JSON.parse(localStorage.getItem('palax2-settings-v1')); } catch { /* ignore */ } o.saved = saved ? saved.salvage : -1;
    return o; });
  check('0.16 hangar: salvage buys upgrades level by level, the ship flies with them, and stripping it gives the salvage back', hangar.poor.armour === 0 && hangar.poor.bank === 150 && hangar.fitted.armour === 2 && hangar.fitted.bay === 1 && hangar.fitted.cooling === 1 && hangar.bank === 2000 - 200 - 400 - 200 - 200 && hangar.plain.max === 100 && hangar.ship.max === 120 && hangar.ship.hp === 120 && hangar.ship.bombs === hangar.plain.bombs + 1 && hangar.shots1 > hangar.shots0 && hangar.stripped.n === 0 && hangar.stripped.bank === 2000 && hangar.back.max === 100 && hangar.saved === 2000, JSON.stringify(hangar));
  const view = await p.evaluate(() => { const P = window.__palax, g = P.game, w = P.world, S = P.story, o = { keys: [], bad: [] }; g.frozen = false; g.openMain();
    for (const sh of S.ARCHIVE) for (const e of sh.entries) if (e.model) { o.keys.push(e.model); try { g.viewer.show(e.model, w); const h = g.viewer.scene.children[1]; let n = 0; h.traverse((q) => { if (q.isMesh) n++; }); if (!n) o.bad.push(e.model + ' empty'); } catch (err) { o.bad.push(e.model + ' ' + err.message); } }
    g.viewer.clear(); const e = S.ARCHIVE.flatMap((sh) => sh.entries).find((q) => q.model && q.model.startsWith('boss:')); g.settings.cleared = ['koran', 'velta', 'draxis', 'nexus', 'lyria']; g.open(g.viewMenu(e)); o.want = e.model; return o; });
  await p.waitForTimeout(700);
  const view2 = await p.evaluate(() => { const g = window.__palax.game, v = g.viewer; const o = { key: v.key, rot0: v.scene.children[1].rotation.y, camY: Math.round(v.cam.position.y) }; return o; });
  await p.waitForTimeout(500);
  const view3 = await p.evaluate(() => { const g = window.__palax.game, v = g.viewer; const o = { rot1: v.scene.children[1].rotation.y }; g.back(); return o; });
  await p.waitForFunction(() => window.__palax.game.viewer.key === '');
  const view4 = await p.evaluate(() => { const g = window.__palax.game; const o = { key: g.viewer.key, n: g.viewer.scene.children[1].children.length }; g.settings.cleared = []; return o; });
  check('0.16 archive viewer: every ship and giant in the archive can be looked at on its own, turning, and leaving puts the game picture back', view.keys.length >= 10 && view.bad.length === 0 && view2.key === view.want && view3.rot1 !== view2.rot0 && view2.camY > 3000 && view4.key === '' && view4.n === 0 && errors.length === 0, JSON.stringify({ models: view.keys.length, bad: view.bad, shown: view2.key, rot: [view2.rot0, view3.rot1], after: view4 }));
  const words = await p.evaluate(() => { const S = window.__palax.story, bad = [], ids = ['koran', 'velta', 'draxis', 'nexus', 'lyria']; const fit = (name, lines) => { if (!lines || lines.length < 1 || lines.length > 3 || lines.some((l) => l.length > 22)) bad.push(name); };
    for (const id of ids) { const wg = S.WINGMEN[id]; if (!wg) { bad.push(id + ' wingman'); continue; } for (const k of ['call', 'hurt', 'thanks', 'lost', 'leave']) fit(id + ' ' + k, wg[k]); const ms = S.MOMENTS[id] || []; if (ms.length !== 2) bad.push(id + ' moments'); ms.forEach((m, i) => { fit(id + ' moment ' + i, m.lines); if (m.reply) fit(id + ' reply ' + i, m.reply); }); }
    return { bad, who: [...new Set(ids.map((id) => S.WINGMEN[id].who))].join() }; });
  check('0.16 radio: every wingman call and story moment fits the radio box', words.bad.length === 0, JSON.stringify(words));
  await p.waitForFunction(() => window.__palax.game.audio.progress >= 1, null, { timeout: 90000 });
  const tunes = await p.evaluate(() => { const P = window.__palax, g = P.game, a = g.audio, o = {}; const six = ['tuneKoran', 'tuneVelta', 'tuneDraxis', 'tuneNexus', 'tuneLyria', 'tuneBoss'], R = P.sound.REC.music;
    o.rec = six.map((n) => (R[n] && R[n].loop ? Math.round(R[n].loop[1] - R[n].loop[0]) : 0)); a.setRecorded(false); o.has = six.map((n) => a.has(n) ? Math.round(a.bank.get(n)[0].duration) : 0); a.setRecorded(g.settings.recorded);
    g.settings.music = 0.4; g.applySettings ? g.applySettings() : a.setMusic(0.4); o.vol = a.musicVol; a.setMusic(0.7); return o; });
  check('music: six recorded tunes, each with a loop of 40 seconds or more; the six computed ones are still built for the CLASSIC sound set; and the music has its own volume', tunes.rec.every((d) => d >= 40 && d <= 90) && tunes.has.every((d) => d >= 20 && d <= 60) && Math.abs(tunes.vol - 0.4) < 1e-6, JSON.stringify(tunes));
  await p.evaluate(() => { try { localStorage.clear(); } catch { /* ignore */ } });
  await p.close();
}

// ---- each world -------------------------------------------------------------------------------
for (const [id, W] of Object.entries(WORLDS)) {
  if (only.length && !only.includes(id)) continue;
  const p = await open('?test&level=' + id);
  const ev = (f, a) => p.evaluate(f, a);
  const fresh = () => ev((id) => { const P = window.__palax; P.game.level = id; P.game.startMission(false); P.game.frozen = true; P.world.god = false; }, id);
  await fresh();
  const def = await ev(() => { const w = window.__palax.world, d = w.def; return { id: d.id, name: d.name, zones: d.zones.length, boss: d.bossName, pal: d.theme.palette.length, kinds: d.railPickups.map((q) => q[0]), mode: window.__palax.game.mode, rails: w.rails }; });
  check(`${id}: the world loads with its own name, six areas and its boss`, def.id === id && def.name === W.name && def.zones === 6 && def.boss === W.boss && def.pal === 48 && def.mode === 'play' && def.rails, JSON.stringify(def));
  check(`${id}: the stronger power-ups are placed here`, W.power.every((k) => def.kinds.includes(k)), def.kinds.join());

  // nothing to shoot at and nothing shooting: the lane itself must be clear, and every pick-up and ring in open air
  const lane = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; for (const e of w.enemies) e.escape(); w.encounters.forEach((e) => { e.wave = 99; }); w.spawnBolt = () => {};
    let t = 0, under = 0; const hp0 = w.hp; while (w.rails && t < 160) { P.sim(0.1, {}); t += 0.1; if (f.pos.y < w.ground(f.pos.x, f.pos.z)) under++; }
    const blocked = w.pickups.filter((q) => q.pos.z < P.far.far(5800) && (w.level.solidAt(q.pos.x, q.pos.y, q.pos.z, 5) || q.pos.y < w.ground(q.pos.x, q.pos.z) + 6)).map((q) => q.kind + '@' + Math.round(q.pos.z));
    delete w.spawnBolt;
    return { t, under, lost: hp0 - w.hp, damage: w.stats.damage, mode: f.mode, alive: w.playerAlive, blocked, picks: w.pickups.length }; });
  check(`${id}: with no input the ship is carried to the arena without touching anything, in a little over two minutes`, lane.mode !== 'rail' && lane.under === 0 && lane.damage === 0 && lane.alive && lane.t > 110 && lane.t < 140, JSON.stringify(lane));
  check(`${id}: every pick-up sits in open air`, lane.blocked.length === 0 && lane.picks >= 6, lane.blocked.join() + ' of ' + lane.picks);

  // the whole run with the stick moving: where the enemy is, and where its fire comes from
  await fresh();
  const run = await ev(() => { const P = window.__palax, w = P.world, f = w.flight, cam = P.game.cam; w.god = true; let t = 0, rearBolts = 0, rearMissiles = 0, fired = 0, minAhead = 1e9, back = 0, held = 0, inView = 0, close = 0, most = 0;
    const seen = new Set(), last = new Map(), lastD = new Map(), all = new Set(), heldFor = new Map(), guns = new Map();
    while (w.rails && t < 170) { P.sim(1 / 30, { yaw: Math.sin(t * 1.1), pitch: Math.sin(t * 0.7 + 1) * 0.8 }); t += 1 / 30;
      for (const e of w.enemies) if (e.alive && e.kind !== 'turret' && e.settled) { const h = (heldFor.get(e) ?? 0) + 1 / 30; heldFor.set(e, h); if (h > 5) { w.god = false; e.shieldedBy = null; e.hit(9999, e.pos); w.god = true; } }
      P.game.chase.update(1 / 30, f, null); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      for (const q of w.bolts) if (q.active && q.owner === 1) { fired++; if (q.z < f.pos.z - 8 && q.vz > f.vel.z) rearBolts++; }
      for (const m of w.missiles) if (m.active && m.owner === 1 && m.tracking && m.pos.z < f.pos.z - 25) rearMissiles++;
      let now = 0;
      for (const e of w.enemies) { if (!e.alive) continue; seen.add(e.kind);
        if (e.kind === 'turret') { if (!guns.has(e)) { const r = w.railAt(e.pos.z); guns.set(e, Math.abs(e.pos.x - r.x)); } continue; }
        all.add(e); if (e.state !== 'leave') { now++; const dz = e.pos.z - f.pos.z, pd = lastD.get(e); if (pd !== undefined) close = Math.max(close, (pd - dz) * 30); lastD.set(e, dz); }
        minAhead = Math.min(minAhead, e.pos.z - f.pos.z); const lz = last.get(e); if (lz !== undefined && e.pos.z < lz - 0.5) back++; last.set(e, e.pos.z);
        if (e.settled && e.state === 'swarm') { held++; const v = e.pos.clone().project(cam); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1) inView++; } }
      most = Math.max(most, now); }
    return { t, close, most, total: all.size, rearBolts, rearMissiles, fired, kinds: [...seen], mode: f.mode, minAhead, back, held, inView, guns: guns.size, gunOff: Math.max(0, ...guns.values()), left: w.enemies.filter((e) => e.alive && e.kind !== 'turret' && e.enc < 5).length }; });
  check(`${id}: no enemy shot or missile ever comes from behind`, run.rearBolts === 0 && run.rearMissiles === 0 && run.fired > 200, JSON.stringify({ rearBolts: run.rearBolts, rearMissiles: run.rearMissiles, fired: run.fired, kinds: run.kinds }));
  check(`${id}: every flying enemy stays ahead and in view, and none closes on the ship or flies back at it`, run.minAhead > 100 && run.back === 0 && run.close <= 12 && run.held > 2000 && run.inView >= run.held * 0.97, JSON.stringify({ minAhead: run.minAhead, back: run.back, close: run.close, held: run.held, inView: run.inView }));
  check(`${id}: the waves keep the sky busy and peel away at the arena`, run.total >= 45 && run.most >= 5 && run.left === 0 && run.mode === 'free', JSON.stringify({ total: run.total, most: run.most, left: run.left, mode: run.mode, t: run.t }));
  check(`${id}: its fixed guns stand where the ship's guns can reach them`, run.guns >= W.guns && run.gunOff <= 140, `${run.guns} guns, furthest ${run.gunOff.toFixed(0)} off the centre line`);

  // the boss: it holds its ground through every stage, fires only at a pilot facing it, and can be finished
  await fresh();
  const boss = await ev((n) => { const P = window.__palax, w = P.world, f = w.flight, bs = w.boss; w.god = true; w.skipIntro = true; w.warp(5); P.sim(1.5, {});
    const o0 = bs.origin.clone(); let moved = 0, rear = 0, fired = 0, minD = 1e9; const states = [bs.state], objs = [bs.objective], pips = bs.nodes.length;
    // a shot counts as coming from behind if it starts behind the ship
    const sb0 = w.spawnBolt.bind(w); w.spawnBolt = (...q) => { if (q[6] === 1 && (q[0] - f.pos.x) * f.heading.x + (q[1] - f.pos.y) * f.heading.y + (q[2] - f.pos.z) * f.heading.z < 0) rear++; sb0(...q); };
    const fly = (sec, face) => { let t = 0; while (t < sec) { if (face) w.debugFree(0, bs.origin.y + 120, bs.origin.z - 330); P.sim(1 / 30, {}); t += 1 / 30;
      moved = Math.max(moved, Math.hypot(bs.origin.x - o0.x, bs.origin.z - o0.z) + (bs.state === 'dead' ? 0 : Math.abs(bs.origin.y - o0.y)));
      minD = Math.min(minD, Math.hypot(bs.origin.x - f.pos.x, bs.origin.z - f.pos.z));
      for (const q of w.bolts) if (q.active && q.owner === 1) fired++;
      if (states[states.length - 1] !== bs.state) states.push(bs.state); if (objs[objs.length - 1] !== bs.objective) objs.push(bs.objective); } };
    fly(6, true); const firedFacing = fired;
    for (let s = 0; s < n + 1; s++) { const live = bs.nodes.filter((q) => q.alive && q.targetable); if (!live.length) break; w.god = false; for (const q of live) q.hit(9999, q.pos); w.god = true; fly(5, true); }
    const open = bs.core.targetable, hp0 = bs.core.hp; w.god = false; bs.core.hit(bs.core.maxHp * 0.72, bs.core.pos); w.god = true; fly(5, true); const rage = bs.rage; const wav = { part: w.arenaPart, rose: w.enemies.filter((e) => e.rose).length, heavy: w.enemies.filter((e) => e.heavy).length, guards: w.enemies.filter((e) => e.alive && e.kind === 'drone' && e.enc === 5 && !e.heavy).length };
    // turn tail: nothing new may be fired at a ship flying away from it
    f.reset(0, bs.origin.y + 120, bs.origin.z - 420, 180); w.noBounds = true; let away = 0; w.spawnBolt = (...q) => { if (q[6] === 1) away++; sb0(...q); };
    for (let i = 0; i < 75; i++) { for (const e of w.enemies) if (e.alive) e.escape(); P.sim(1 / 30, {}); } w.spawnBolt = sb0; const blind = !bs.seen;
    w.debugFree(0, bs.origin.y + 120, bs.origin.z - 330); w.god = false; bs.core.hit(9999, bs.core.pos); w.god = true; fly(9, false);
    delete w.spawnBolt;
    return { wav, states: states.join('>'), objs, pips, open, hp0, rage, moved, rear, fired, firedFacing, minD, away, blind, complete: w.complete, done: bs.doneText, name: w.def.bossName }; }, W.stages);
  check(`${id}: the boss is broken stage by stage, then its core, and the mission completes`, /turrets>.*core>dying>dead/.test(boss.states) && boss.objs.length >= W.stages + 1 && boss.open && boss.rage && boss.complete, JSON.stringify({ states: boss.states, objs: boss.objs, rage: boss.rage, complete: boss.complete }));
  check(`${id}: 0.18 reinforcements arrive with each part of the fight (five guards, a heavy guard, four ground turrets by the end)`, boss.wav.part === 3 && boss.wav.rose === 4 && boss.wav.heavy === 1 && boss.wav.guards === 5, JSON.stringify(boss.wav));
  check(`${id}: the boss never leaves its place, and fires only at a pilot who is facing it`, boss.moved < 0.01 && boss.firedFacing > 0 && boss.fired > 100 && boss.rear === 0 && boss.away === 0 && boss.blind, JSON.stringify({ moved: boss.moved, firedFacing: boss.firedFacing, fired: boss.fired, rear: boss.rear, away: boss.away, blind: boss.blind }));
  // 0.16: nothing solid on the boss stands between the guns and the open core, from level, from above or from the side
  await fresh();
  const reach = await ev(() => { const P = window.__palax, w = P.world, f = w.flight, B = w.boss, V = f.pos.constructor, out = {}; w.god = true; w.skipIntro = true; w.warp(5); P.sim(1.5, {});
    for (let s = 0; s < 6; s++) { const live = B.nodes.filter((q) => q.alive && q.targetable); if (!live.length) break; for (const q of live) q.hit(9999, q.pos); P.sim(5, {}); }
    // (0.19) only the hull is being measured: its weapons are shot off first, and it is kept from staggering or charging anything in the line of fire
    for (const m of B.more) if (m.role === 'weapon') m.hit(9999, m.pos); B.quiet = true; B.stag.cd = 1e9; B.pat.clear();
    for (const [dx, dy] of [[0, 0], [0, 60], [0, 120], [80, 60], [-80, 0]]) { const c = B.core.pos; B.tSig = 99; B.core.hp = B.core.maxHp; const hp0 = B.core.hp;
      for (let i = 0; i < 120; i++) { for (const e of w.enemies) if (e.alive) e.escape(); f.pos.set(c.x + dx, c.y + dy, c.z - 300); f.q.setFromUnitVectors(new V(0, 0, 1), new V().copy(c).sub(f.pos).normalize()); f.vel.set(0, 0, 0); w.step(1 / 60, { pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false, fire: true, lock: false, missile: false, bomb: false, dodge: 0 }); }
      out[dx + ',' + dy] = Math.round(hp0 - B.core.hp); }
    return { state: B.state, out }; });
  check(`${id}: cannon fire reaches the open core from level, from above and from either side`, reach.state === 'core' && Object.values(reach.out).every((v) => v >= 100), JSON.stringify(reach));
  await p.close();
}
// ---- 0.16 on every world: its tune, the wingman, the story moments ------------------------------
for (const id of ['koran', 'velta', 'draxis', 'nexus', 'lyria']) {
  if (only.length && !only.includes(id) && !only.includes('wing')) continue;
  const p = await open('?test&level=' + id);
  const ev = (f, a) => p.evaluate(f, a);
  const fresh = () => ev((id) => { const P = window.__palax; P.game.level = id; P.game.startMission(false); P.game.frozen = true; P.world.god = false; }, id);
  await fresh();
  const tune = await ev((id) => { const P = window.__palax, w = P.world, o = {}; w.god = true; P.sim(1, {}); o.rails = w.tuneWant; o.played = w.audio.played['music:' + o.rails] || 0; w.skipIntro = true; w.warp(5); P.sim(3, {}); o.arena = w.tuneWant; o.boss = w.audio.played['music:tuneBoss'] || 0; return o; }, id);
  check(`${id}: its own tune plays on the rails and the boss tune in the arena`, tune.rails === 'tune' + id[0].toUpperCase() + id.slice(1) && tune.played > 0 && tune.arena === 'tuneBoss' && tune.boss > 0, JSON.stringify(tune));

  // the wingman, saved: found under fire at the start of the first new stretch, with nothing else in the sky
  const chase = (save) => ev(({ save }) => { const P = window.__palax, w = P.world, f = w.flight, wg = w.wing, o = {}; w.god = false; w.pw.invuln = 0;
    for (const e of w.enemies) e.escape(); w.encounters.forEach((e) => { e.wave = 99; });
    f.resetRail(P.far.ins(0, 60)); let t = 0; while (wg.state === 'off' && t < 6) { P.sim(1 / 30, {}); t += 1 / 30; }
    o.met = wg.state; o.at = Math.round(f.pos.z - P.far.ins(0, 0)); o.who = wg.who; o.radio = w.radioWho; o.note = w.notice; o.n = wg.chasers.length; o.hunting = wg.chasers.every((e) => e.hunt === wg);
    let minWing = 1e9, minFoe = 1e9, back = 0, close = 0, hp0 = w.hp, hurt = 0, foeShots = 0, low = 100; const last = new Map();
    const watch = () => { minWing = Math.min(minWing, wg.pos.z - f.pos.z); low = Math.min(low, wg.hp);
      for (const e of wg.chasers) if (e.alive) { const dz = e.pos.z - f.pos.z; minFoe = Math.min(minFoe, dz); const pd = last.get(e); if (pd !== undefined && e.settled) close = Math.max(close, (pd - dz) * 30); last.set(e, dz); }
      for (const q of w.bolts) if (q.active && q.owner === 3) foeShots++; };
    const run = (sec, c = {}) => { for (let i = 0; i < sec * 30; i++) { P.sim(1 / 30, c); watch(); } };
    run(4); o.chased = { hp: Math.round(wg.hp), state: wg.state, settled: wg.chasers.filter((e) => e.settled).length, foeShots, lost: hp0 - w.hp };
    if (save) { const s0 = w.stats.score, picks = w.pickups.filter((q) => q.active).length; for (const e of wg.chasers) e.hit(9999, e.pos); run(0.2);
      o.saved = { state: wg.state, ally: w.stats.ally, score: w.stats.score - s0, note: w.notice, radio: w.radioWho, gift: w.pickups.filter((q) => q.active).length - picks, kills: w.stats.kills };
      run(9); o.wing = { ahead: Math.round(wg.pos.z - f.pos.z), side: Math.round(Math.abs(wg.pos.x - f.pos.x)), vis: wg.rig.root.visible };
      // something for it to shoot at
      w.encounters.forEach((e) => { e.wave = 0; }); let mine = 0, hits = w.stats.hits; const t1 = w.time; while (w.time - t1 < 14) { P.sim(1 / 30, {}); watch(); for (const q of w.bolts) if (q.active && q.owner === 2) mine++; } o.fire = { mine, credited: w.stats.hits - hits };
      // a story moment with the wingman alongside: the line, then the answer
      w.encounters.forEach((e) => { e.wave = 99; }); for (const e of w.enemies) e.escape(); const M = P.story.MOMENTS[w.def.id][0]; f.resetRail(P.far.ins(M.at[0], M.at[1]) - 40); w.radioT = 0; let said = '', by = '', reply = ''; const t2 = w.time; const pic = { key: '', at: -1, reply: false, z0: 0, t0: 0, v: 0, enemy: null, drawn: false }; while (w.time - t2 < 9) { P.sim(1 / 30, {}); watch(); if (!said && w.radioLines === M.lines) { said = w.radioLines.join(' '); by = w.radioWho; }
        if (M.reply && w.radioLines === M.reply) { reply = w.radioWho; if (w.still && w.radioT > 1) pic.reply = true; }
        if (w.still && !pic.key) { pic.key = w.still.key; pic.enemy = w.still.enemy; pic.at = +(w.time - t2).toFixed(2); pic.z0 = f.railZ; pic.t0 = w.time; pic.same = w.radioLines === M.lines; }
        if (w.still && w.still.age > 1.5 && !pic.drawn) { const c = P.art.stillFrame(w.still.key, w.time, w.still.age, w.still.left, w.still.enemy); pic.drawn = !!c && c.width === 128 && c.height === 64; pic.v = (f.railZ - pic.z0) / (w.time - pic.t0); } }
      // 0.34: its picture comes up with it; the ship flies on at its speed while it is up
      o.moment = { said: !!said, by, villain: w.def.villain, kind: M.who, reply, wants: M.reply ? wg.who : '', pic: pic.key, picWith: !!pic.same, picEnemy: pic.enemy, picDrawn: pic.drawn, picReply: pic.reply, v: Math.round(pic.v), gone: !w.still || w.still.left <= w.radioT + 0.7 };
      f.resetRail(P.far.far(5560) - 400); run(3); o.left = { state: wg.state, radio: w.radioWho };
    } else { run(14); o.lostIt = { state: wg.state, ally: w.stats.ally, note: w.notice, hp: Math.round(wg.hp) }; run(5);
      o.after = { hunting: wg.chasers.some((e) => e.alive && e.hunt), alive: wg.chasers.filter((e) => e.alive).length, states: wg.chasers.map((e) => e.state).join(), vis: wg.rig.root.visible, wing: wg.state }; }
    o.minWing = Math.round(minWing); o.minFoe = Math.round(minFoe); o.close = +close.toFixed(1); o.low = Math.round(low); o.hurt = hp0 - w.hp; return o; }, { save });
  const sv = await chase(true);
  check(`${id}: a friendly fighter is found under attack in the first new stretch, with two fighters on its tail that fire at it and not at the Sunlance`, sv.met === 'chased' && sv.at > 90 && sv.at < 430 && sv.n === 2 && sv.hunting && sv.radio === sv.who && /FRIENDLY/.test(sv.note) && sv.chased.settled === 2 && sv.chased.foeShots > 10 && sv.chased.lost === 0 && sv.chased.hp < 100 && sv.chased.hp > 60, JSON.stringify({ met: sv.met, at: sv.at, who: sv.who, chased: sv.chased }));
  check(`${id}: shooting both down saves the wingman: thanks on the radio, 500 points, a repair, and it flies and fires alongside until the boss`, sv.saved.state === 'wing' && sv.saved.ally === 1 && sv.saved.score >= 500 && /SAVED/.test(sv.saved.note) && sv.saved.radio === sv.who && sv.saved.gift === 1 && sv.wing.vis && sv.wing.ahead >= 55 && sv.wing.ahead <= 75 && sv.wing.side >= 15 && sv.fire.mine > 20 && sv.fire.credited === 0 && sv.left.state !== 'wing', JSON.stringify({ saved: sv.saved, wing: sv.wing, fire: sv.fire, left: sv.left }));
  check(`${id}: a story moment is heard in the second new stretch` + (sv.moment.wants ? ', and the wingman answers it' : ''), sv.moment.said && sv.moment.by === (sv.moment.kind === 'villain' ? sv.moment.villain : 'nero') && sv.moment.reply === sv.moment.wants, JSON.stringify(sv.moment));
  check(`${id}: 0.34: the story moment brings its picture up on the flight screen with the words` + (sv.moment.wants ? ', the wingman\'s answer keeps it up' : '') + ', nothing slows for it, and it goes when the talk is over', sv.moment.pic === id + '0' && sv.moment.picWith && sv.moment.picEnemy === (sv.moment.kind === 'villain') && sv.moment.picDrawn && (!sv.moment.wants || sv.moment.picReply) && sv.moment.v > 60 && sv.moment.gone, JSON.stringify(sv.moment));
  check(`${id}: the wingman and its chasers stay in front of the ship the whole time`, sv.minWing >= 55 && sv.minFoe > 100 && sv.close <= 12, JSON.stringify({ minWing: sv.minWing, minFoe: sv.minFoe, close: sv.close }));
  await fresh();
  const ls = await chase(false);
  check(`${id}: left alone the wingman is lost, and its chasers turn on the Sunlance from in front`, ls.met === 'chased' && ls.lostIt.ally === -1 && ls.lostIt.state !== 'chased' && ls.lostIt.state !== 'wing' && ls.low <= 0 && ls.after.alive === 2 && !ls.after.hunting && ls.minFoe > 100 && ls.close <= 12, JSON.stringify(ls));
  await p.close();
}
// ---- 0.17: camera views, the sharper picture, ink outlines, 48 colours --------------------------
if (!only.length || only.includes('frame') || only.includes('look')) {
  let p = await open('?test&autostart&level=koran');
  await p.waitForFunction(() => window.__palax.world.rails && window.__palax.game.mode === 'play', null, { timeout: 60000 });
  await p.evaluate(() => { const P = window.__palax; P.world.god = true; P.game.setView(0); });
  await p.waitForTimeout(700);
  const dist = () => p.evaluate(() => { const P = window.__palax, g = P.game; return { view: g.settings.view, d: +g.cam.position.distanceTo(P.world.flight.pos).toFixed(1), seat: g.cockpit, fov: Math.round(g.cam.fov), note: P.world.notice }; });
  const changeView = async () => {
    // A slow software renderer can take longer than a short press to present a frame.
    const frame = () => p.evaluate(() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    await p.keyboard.down('KeyV'); await frame();
    await p.keyboard.up('KeyV'); await frame();
  };
  const v0 = await dist();
  await changeView();
  const v1 = await dist();
  await changeView();
  const v2 = await dist();
  check('V steps through three camera views: chase, further back, and the cockpit', v0.view === 0 && v1.view === 1 && v2.view === 2 && v1.d > v0.d * 1.4 && v2.d < 6 && v2.seat && !v0.seat && !v1.seat && /COCKPIT/.test(v2.note), JSON.stringify({ v0, v1, v2 }));
  const seat = await p.evaluate(async () => { const P = window.__palax, g = P.game, w = P.world; await new Promise((r) => requestAnimationFrame(()=>requestAnimationFrame(r))); const o = { vis: w.rig.root.visible }; w.playerAlive = false; await new Promise((r) => requestAnimationFrame(()=>requestAnimationFrame(r))); o.dead = g.cockpit; w.playerAlive = true; return o; });
  check('in the cockpit view the ship is still in the world (only left out of the picture), and the view ends with the ship', seat.vis === true && seat.dead === false, JSON.stringify(seat));
  await p.close(); p = await open('?test&autostart&level=koran');
  await p.waitForFunction(() => window.__palax.world.rails && window.__palax.game.mode === 'play', null, { timeout: 60000 });
  const kept = await p.evaluate(() => { const g = window.__palax.game; const o = { view: g.settings.view, chase: g.chase.view }; g.setView(0); return o; });
  check('the chosen view is saved', kept.view === 2 && kept.chase === 2, JSON.stringify(kept));
  // ink: outlined things say so in what they draw, the last pass is told to draw the lines, and Settings turns them off
  await p.evaluate(() => { window.__palax.world.god = true; }); await p.waitForTimeout(900);
  const ink = await p.evaluate(() => {
    const P = window.__palax, g = P.game, w = P.world, px = g.px, buf = new Uint8Array(px.w * px.h * 4);
    px.renderer.readRenderTargetPixels(px.rt, 0, 0, px.w, px.h, buf);
    let inked = 0, plain = 0; for (let i = 3; i < buf.length; i += 4) { const a = buf[i]; if (a >= 253) continue; if (a & 1) inked++; else plain++; }
    let ship = 0; w.rig.root.traverse((m) => { if (m.material && m.material.uniforms && m.material.uniforms.uInk && m.material.uniforms.uInk.value === 1) ship++; });
    const post = px.post.uniforms; const on = post.uInk.value; g.settings.ink = false; g.applySettings(); const off = post.uInk.value; g.settings.ink = true; g.applySettings();
    return { inked, plain, ship, on, off, back: post.uInk.value, px: [post.uPx.value.x * px.w, post.uPx.value.y * px.h] };
  });
  check('ink outlines: the ship is marked for a dark outline, the scenery is not, and Settings turns the lines off and on', ink.inked > 150 && ink.plain > ink.inked * 4 && ink.ship > 3 && ink.on === 1 && ink.off === 0 && ink.back === 1 && Math.abs(ink.px[0] - 1) < 1e-6 && Math.abs(ink.px[1] - 1) < 1e-6, JSON.stringify(ink));
  const pal = await p.evaluate(() => { const g = window.__palax.game, o = {}; for (const id of ['koran', 'velta', 'draxis', 'nexus', 'lyria']) { g.level = id; const pl = g.world.def.id === id ? g.world.def.theme.palette : null; o[id] = pl ? [pl.length, new Set(pl).size] : null; } g.level = 'koran'; return { o, uni: g.px.post.uniforms.uPal.value.length, spread: g.px.post.uniforms.uSpread.value }; });
  check('the original 48 distinct art palette entries are available to the renderer', pal.uni === 48 && pal.o.koran[0] === 48 && pal.o.koran[1] === 48 && pal.spread < 0.05, JSON.stringify(pal));
  const size0 = await p.evaluate(() => [window.__palax.game.px.w, window.__palax.game.px.h]);
  await p.close();
  // the default picture, on a page that is not a test page, with nothing saved; and an older save moved up once
  const c2 = await b.newContext({ viewport: { width: 1216, height: 660 } });
  const q = await c2.newPage(); q.on('pageerror', (e) => errors.push(e.message));
  await q.goto(BASE); await q.waitForFunction(() => document.getElementById('gl') && document.getElementById('gl').width > 0); await q.waitForTimeout(1500);
  const d0 = await q.evaluate(() => [document.getElementById('gl').width, document.getElementById('gl').height, document.getElementById('hud').width]);
  await q.evaluate(() => { localStorage.setItem('palax2-settings-v1', JSON.stringify({ res: 0, upIsUp: true })); }); await q.reload(); await q.waitForTimeout(1500);
  const d1 = await q.evaluate(() => [document.getElementById('gl').width, JSON.parse(localStorage.getItem('palax2-settings-v1')).sharp]);
  await q.evaluate(() => { localStorage.setItem('palax2-settings-v1', JSON.stringify({ res: 0, upIsUp: true, sharp: true })); }); await q.reload(); await q.waitForTimeout(1500);
  const d2 = await q.evaluate(() => document.getElementById('gl').width);
  await c2.close();
  check('the picture is 1216 x 660 unless the player chose otherwise: new players, and an older save once; a choice made since is kept', d0.join() === '1216,660,1216' && d1[0] === 1216 && d1[1] === true && d2 === 912 && size0.join() === '456,248', JSON.stringify({ d0, d1, d2, size0 }));
  const r3 = await open('?test&res=3'); const big = await r3.evaluate(() => { const g = window.__palax.game; return [g.px.w, g.px.h, g.hud.w]; }); await r3.close();
  check('Settings offers a sharper 760 x 412 as well', big.join() === '760,412,760', big.join());
}
check('no errors in the console', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
