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
  check('difficulty: easy takes less damage and slower fire, hard takes more and faster', diff[0].cost === 6 && diff[1].cost === 10 && diff[2].cost === 13.5 && diff[0].gap > 1 && diff[1].gap === 1 && diff[2].gap < 1, JSON.stringify(diff));
  const tbl = await p.evaluate(() => { const g = window.__palax.game, w = window.__palax.world; g.level = 'koran'; g.startMission(false); g.frozen = true; return w.def.railPickups.map((q) => q[0]); });
  check('Koran carries only the plain power-ups', !tbl.some((k) => ['rapid', 'wing', 'shield', 'overdrive'].includes(k)), tbl.join());
  await p.evaluate(() => { try { localStorage.clear(); } catch { /* ignore */ } });
  await p.close();

  // ---- the mission intros, the story and the archive ------------------------------------------
  p = await open('?test&locked&brief');
  const text = await p.evaluate(() => { const S = window.__palax.story, ids = ['koran', 'velta', 'draxis', 'nexus', 'lyria'], bad = [];
    for (const id of ids) { const c = S.STORY[id]; if (!c) { bad.push(id); continue; }
      if (c.story.length !== 4 || c.story.some((l) => l.length > 70)) bad.push(id + ' story');
      if (c.world.length !== 2 || c.leader.lines.length !== 2 || c.leader.lines.some((l) => l.length > 38) || c.nero.length > 40) bad.push(id + ' briefing');
      if (c.tour.length !== 4 || c.debrief.length !== 2 || c.debrief.some((l) => l.length > 36)) bad.push(id + ' tour/debrief'); }
    let n = 0, draft = 0; for (const sh of S.ARCHIVE) for (const e of sh.entries) { n++; if (e.lines.length > 5 || e.lines.some((l) => l.t.length > 50)) bad.push(e.name); if (e.lines.some((l) => l.draft)) draft++; }
    return { bad, n, draft, pages: S.PROLOGUE.length }; });
  check('every mission has its story, briefing, fly-over lines and debrief, and they fit the screen', text.bad.length === 0 && text.n === 26 && text.pages === 4 && text.draft > 0, JSON.stringify(text));
  const intro = await p.evaluate(() => { const P = window.__palax, g = P.game, w = P.world, o = {}; const run = () => { let n = 0; while (w.brief && n++ < 9000) P.sim(0.05); };
    w.skipLaunch = false; g.level = 'koran'; g.startMission(false, true); g.frozen = true;
    o.first = w.brief ? w.brief.phases.join() : 'none'; o.total = w.brief ? Math.round(w.brief.total) : 0; o.seen = g.settings.prologueSeen; o.hidden = !w.rig.root.visible; o.themeA = w.audio.played['music:themeA'] || 0;
    P.sim(0.2, {}); P.sim(0.8, { fire: true }); o.held = w.brief.i; P.sim(0.1, {}); P.sim(0.6, {}); P.sim(0.1, { fire: true }); o.tapped = w.brief.i;
    while (w.brief && w.brief.phase !== 'tour') P.sim(0.05); o.themeB = w.audio.played['music:themeB'] || 0; o.picksHidden = w.pickups.filter((q) => q.active).every((q) => !q.mesh.visible);
    run(); o.launch = !!w.launch; let n = 0; while (w.launch && n++ < 900) P.sim(0.05); o.z = Math.round(w.flight.railZ); o.rails = w.rails; o.shown = w.rig.root.visible; o.zone = w.zone; o.picks = w.pickups.filter((q) => q.active).every((q) => q.mesh.visible);
    g.frozen = false; g.openMain(); g.startMission(false, true); o.second = w.brief ? w.brief.phases.join() : 'none';
    g.skipBrief(); o.skipped = !w.brief && !!w.launch;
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
  check('the archive opens entry by entry as missions are flown, and a won mission shows what was found', /WORLDS 2 OF 6/.test(lore.fresh) && /GIANTS 1 OF 5/.test(lore.fresh) && /WORLDS 3 OF 6/.test(lore.one) && /WORLDS 6 OF 6\|FACTIONS 4 OF 4\|PEOPLE 4 OF 4\|SHIPS 7 OF 7\|GIANTS 5 OF 5/.test(lore.all) && /CRATED FOR DRAXIS/.test(lore.won) && !/CRATED/.test(lore.lost), JSON.stringify(lore));
  // the 2D pages are drawn at every render size without an error
  for (const res of [1, 2, 0]) {
    await p.evaluate((res) => { const g = window.__palax.game; g.frozen = false; g.openMain(); g.world.skipBrief = false; g.setRes(res); g.settings.prologueSeen = false; g.level = 'koran'; g.startMission(false, true); }, res);
    for (let i = 0; i < 4; i++) { await p.waitForTimeout(260); await p.evaluate(() => window.__palax.world.brief && window.__palax.world.brief.next()); }
  }
  check('the intro draws at all three render sizes', errors.length === 0, errors.slice(0, 2).join(' | '));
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
  check(`${id}: the world loads with its own name, six areas and its boss`, def.id === id && def.name === W.name && def.zones === 6 && def.boss === W.boss && def.pal <= 30 && def.mode === 'play' && def.rails, JSON.stringify(def));
  check(`${id}: the stronger power-ups are placed here`, W.power.every((k) => def.kinds.includes(k)), def.kinds.join());

  // nothing to shoot at and nothing shooting: the lane itself must be clear, and every pick-up and ring in open air
  const lane = await ev(() => { const P = window.__palax, w = P.world, f = w.flight; for (const e of w.enemies) e.escape(); w.encounters.forEach((e) => { e.wave = 99; }); w.spawnBolt = () => {};
    let t = 0, under = 0; const hp0 = w.hp; while (w.rails && t < 130) { P.sim(0.1, {}); t += 0.1; if (f.pos.y < w.ground(f.pos.x, f.pos.z)) under++; }
    const blocked = w.pickups.filter((q) => q.pos.z < 5800 && (w.level.solidAt(q.pos.x, q.pos.y, q.pos.z, 5) || q.pos.y < w.ground(q.pos.x, q.pos.z) + 6)).map((q) => q.kind + '@' + Math.round(q.pos.z));
    delete w.spawnBolt;
    return { t, under, lost: hp0 - w.hp, damage: w.stats.damage, mode: f.mode, alive: w.playerAlive, blocked, picks: w.pickups.length }; });
  check(`${id}: with no input the ship is carried to the arena without touching anything`, lane.mode !== 'rail' && lane.under === 0 && lane.damage === 0 && lane.alive && lane.t < 125, JSON.stringify(lane));
  check(`${id}: every pick-up sits in open air`, lane.blocked.length === 0 && lane.picks >= 6, lane.blocked.join() + ' of ' + lane.picks);

  // the whole run with the stick moving: where the enemy is, and where its fire comes from
  await fresh();
  const run = await ev(() => { const P = window.__palax, w = P.world, f = w.flight, cam = P.game.cam; w.god = true; let t = 0, rearBolts = 0, rearMissiles = 0, fired = 0, minAhead = 1e9, back = 0, held = 0, inView = 0, close = 0, most = 0;
    const seen = new Set(), last = new Map(), lastD = new Map(), all = new Set(), heldFor = new Map(), guns = new Map();
    while (w.rails && t < 140) { P.sim(1 / 30, { yaw: Math.sin(t * 1.1), pitch: Math.sin(t * 0.7 + 1) * 0.8 }); t += 1 / 30;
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
    const open = bs.core.targetable, hp0 = bs.core.hp; w.god = false; bs.core.hit(bs.core.maxHp * 0.72, bs.core.pos); w.god = true; fly(5, true); const rage = bs.rage;
    // turn tail: nothing new may be fired at a ship flying away from it
    f.reset(0, bs.origin.y + 120, bs.origin.z - 420, 180); w.noBounds = true; let away = 0; w.spawnBolt = (...q) => { if (q[6] === 1) away++; sb0(...q); };
    for (let i = 0; i < 75; i++) { for (const e of w.enemies) if (e.alive) e.escape(); P.sim(1 / 30, {}); } w.spawnBolt = sb0; const blind = !bs.seen;
    w.debugFree(0, bs.origin.y + 120, bs.origin.z - 330); w.god = false; bs.core.hit(9999, bs.core.pos); w.god = true; fly(9, false);
    delete w.spawnBolt;
    return { states: states.join('>'), objs, pips, open, hp0, rage, moved, rear, fired, firedFacing, minD, away, blind, complete: w.complete, done: bs.doneText, name: w.def.bossName }; }, W.stages);
  check(`${id}: the boss is broken stage by stage, then its core, and the mission completes`, /turrets>.*core>dying>dead/.test(boss.states) && boss.objs.length >= W.stages + 1 && boss.open && boss.rage && boss.complete, JSON.stringify({ states: boss.states, objs: boss.objs, rage: boss.rage, complete: boss.complete }));
  check(`${id}: the boss never leaves its place, and fires only at a pilot who is facing it`, boss.moved < 0.01 && boss.firedFacing > 0 && boss.fired > 100 && boss.rear === 0 && boss.away === 0 && boss.blind, JSON.stringify({ moved: boss.moved, firedFacing: boss.firedFacing, fired: boss.fired, rear: boss.rear, away: boss.away, blind: boss.blind }));
  await p.close();
}
check('no errors in the console', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
