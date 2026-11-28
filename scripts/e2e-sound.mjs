// Checks for the recorded sound (0.18): every effect, piece of music and spoken line has its
// recording, the files decode in a browser and line up with the list in src/audio/recorded.json,
// the loops join, and the game plays them where it should (menus, briefing, radio, cutscene).
// Needs a server: node scripts/e2e-sound.mjs http://localhost:5173/
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:5173/';
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let pass = 0, fail = 0;
const check = (name, ok, info = '') => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const errors = [], bad = [];
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
const open = async (query) => {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|AudioContext/.test(m.text())) errors.push(m.text()); });
  p.on('response', (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) bad.push(r.status() + ' ' + r.url()); });
  await p.goto(BASE + query);
  await p.waitForFunction(() => window.__palax && window.__palax.game.menu);
  await p.waitForTimeout(300);
  return p;
};
const key = async (p, k, n = 1) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(160); } };

let p = await open('?test&title&brief');
await p.evaluate(() => { try { localStorage.clear(); } catch { /* ignore */ } }); await p.close(); p = await open('?test&title&brief');
const ev = (f, a) => p.evaluate(f, a);

// ---- the list against the game ----------------------------------------------------------------
await key(p, 'Enter'); // the first press starts the sound
await p.waitForFunction(() => window.__palax.game.audio.progress >= 1, null, { timeout: 90000 });
const man = await ev(() => {
  const P = window.__palax, a = P.game.audio, R = P.sound.REC, lines = P.sound.spoken();
  const tunes = (n) => /^tune|^theme|^titleHit$|^bed/.test(n), fx = [...a.raw.keys()].filter((n) => !tunes(n));
  const music = ['title', 'brief', 'themeA', 'themeB', 'titleHit', 'tuneKoran', 'tuneVelta', 'tuneDraxis', 'tuneNexus', 'tuneLyria', 'tuneBoss', 'results', 'failed'];
  return { fx: fx.length, noClip: fx.filter((n) => !R.sfx.clips[n]), clips: Object.values(R.sfx.clips).reduce((n, l) => n + l.length, 0),
    noMusic: music.filter((n) => !R.music[n]), loops: music.filter((n) => R.music[n] && R.music[n].loop).length,
    lines: lines.length, noLine: lines.filter((l) => !R.voice.lines[l.key]).map((l) => l.key), who: [...new Set(lines.map((l) => l.who))].sort().join(),
    packs: Object.keys(R.voice.packs).sort().join(), extra: Object.keys(R.voice.lines).length - lines.length };
});
check('every effect the game plays has a recording (45 sounds, 80 clips)', man.fx === 45 && man.noClip.length === 0 && man.clips >= 80, JSON.stringify({ fx: man.fx, noClip: man.noClip, clips: man.clips }));
check('the soundtrack: thirteen pieces, eleven of them loops', man.noMusic.length === 0 && man.loops === 11, JSON.stringify({ noMusic: man.noMusic, loops: man.loops }));
check('every line anyone says has a recording: 92 lines in eight voices, in a pack for each world and one for what is said everywhere', man.lines === 92 && man.noLine.length === 0 && man.extra === 0 && man.who === 'anvil,ember,narrator,nero,rixa,selaen,signal,vorax' && man.packs === 'common,draxis,koran,lyria,nexus,velta', JSON.stringify(man));

// ---- the files, decoded by the browser ----------------------------------------------------------
await p.waitForFunction(() => window.__palax.game.audio.recReady, null, { timeout: 60000 });
const fxr = await ev(() => { const a = window.__palax.game.audio, R = window.__palax.sound.REC; let n = 0; const off = [];
  for (const [name, list] of a.bankR) list.forEach((buf, k) => { n++; const d = buf.getChannelData(0); let pk = 0, head = 0; for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i])); for (let i = 0; i < Math.min(d.length, 2200); i++) head = Math.max(head, Math.abs(d[i]));
    if (pk < 0.2 || pk > 1 || Math.abs(buf.duration - R.sfx.clips[name][k][1]) > 0.01 || head < 0.02) off.push(name + k + ':' + pk.toFixed(2) + '/' + head.toFixed(2)); });
  return { n, off }; });
check('the effects decode and lie where the list says: each clip starts on its attack, none silent or over level', fxr.n >= 80 && fxr.off.length === 0, JSON.stringify(fxr));
// 0.21: the menu confirm is a chime: three bells (E6, B6, E7) left to ring, in both sound sets, and no longer the two-note blip
const chime = await ev(() => { const a = window.__palax.game.audio, out = {};
  const tone = (d, sr, f) => { let re = 0, im = 0; const n = Math.min(d.length, Math.round(sr * 0.6)); for (let i = 0; i < n; i++) { re += d[i] * Math.cos(2 * Math.PI * f * i / sr); im += d[i] * Math.sin(2 * Math.PI * f * i / sr); } return Math.hypot(re, im) / n; };
  const look = (d, sr) => { const bells = [1319, 1976, 2637].map((f) => tone(d, sr, f)), old = [660, 990].map((f) => tone(d, sr, f)); let tail = 0; for (let i = Math.round(sr * 0.5); i < Math.min(d.length, Math.round(sr * 0.6)); i++) tail = Math.max(tail, Math.abs(d[i])); return { dur: +(d.length / sr).toFixed(2), bells: bells.map((x) => +x.toFixed(4)), old: old.map((x) => +x.toFixed(4)), tail: +tail.toFixed(3) }; };
  out.made = look(a.raw.get('select')[0], 32000); const r = a.bankR.get('select')[0]; out.rec = look(r.getChannelData(0), r.sampleRate); return out; });
const bell = (c) => c.dur >= 0.8 && c.dur <= 1.3 && Math.min(...c.bells) > 5 * Math.max(...c.old) && c.tail > 0.01;
check('the menu confirm is a chime in both sound sets: three bells that ring on for most of a second', bell(chime.made) && bell(chime.rec), JSON.stringify(chime));
const vor = await ev(async () => { const a = window.__palax.game.audio, R = window.__palax.sound.REC; const off = []; let n = 0;
  for (const id of Object.keys(R.voice.packs)) { await a.pack(id); const pk = a.packsR.get(id); if (!pk) { off.push('no pack ' + id); continue; }
    const d = pk.b.getChannelData(0), sr = pk.b.sampleRate, rms = (t0, t1) => { let s = 0, c = 0; for (let i = Math.max(0, Math.round(t0 * sr)); i < Math.min(d.length, Math.round(t1 * sr)); i++) { s += d[i] * d[i]; c++; } return Math.sqrt(s / Math.max(1, c)); };
    for (const [key, [p2, t, len]] of Object.entries(R.voice.lines)) { if (p2 !== id) continue; n++; const body = rms(t + pk.sh, t + pk.sh + len), gap = rms(t + pk.sh - 0.07, t + pk.sh - 0.01);
      if (body < 0.02 || gap > 0.004 || len < 0.8 || len > 14) off.push(key.slice(0, 30) + ':' + body.toFixed(3) + '/' + gap.toFixed(4) + '/' + len); } }
  return { n, off }; });
check('the voice packs decode and every line is where the list says, with silence before it', vor.n === 92 && vor.off.length === 0, JSON.stringify(vor));
const mur = await ev(async () => { const a = window.__palax.game.audio, R = window.__palax.sound.REC; const out = [];
  for (const [name, r] of Object.entries(R.music)) { const buf = await a.decode(r.file); if (!buf) { out.push({ name, bad: 'no file' }); continue; }
    const L = buf.getChannelData(0), Rt = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L, sr = buf.sampleRate; let join = 1;
    if (r.loop) { const w = Math.round(0.15 * sr), a0 = Math.round(r.loop[0] * sr), b0 = Math.round(r.loop[1] * sr); let uv = 0, uu = 0, vv = 0;
      for (let i = -w; i < w; i++) { const u = L[a0 + i] + Rt[a0 + i], v = L[b0 + i] + Rt[b0 + i]; uv += u * v; uu += u * u; vv += v * v; } join = uv / Math.sqrt(uu * vv); }
    let sq = 0; for (let i = 0; i < L.length; i += 7) sq += L[i] * L[i];
    out.push({ name, dur: +buf.duration.toFixed(2), len: r.len, ch: buf.numberOfChannels, loop: r.loop, join: +join.toFixed(3), rms: +Math.sqrt(sq / (L.length / 7)).toFixed(3) }); }
  return out; });
const muBad = mur.filter((m) => m.bad || Math.abs(m.dur - m.len) > 0.2 || m.ch !== 2 || m.rms < 0.05 || m.rms > 0.3 || (m.loop && (m.join < 0.9 || m.loop[0] < 1 || m.loop[1] > m.dur - 0.2 || m.loop[1] - m.loop[0] < 12)));
check('the music decodes in stereo at a like level, and each loop joins: the sound either side of the jump back is the same', mur.length === 13 && muBad.length === 0, JSON.stringify(muBad.length ? muBad : mur.map((m) => m.name + ' ' + m.join)));

// ---- the menus --------------------------------------------------------------------------------
await p.waitForFunction(() => window.__palax.game.audio.playing === 'title', null, { timeout: 30000 }).catch(() => {});
const m0 = await ev(() => { const g = window.__palax.game, a = g.audio; return { screen: g.menu.o.screen, wanted: a.wanted, playing: a.playing, loop: a.mus ? [a.mus.src.loop, a.mus.src.loopStart, a.mus.src.loopEnd] : null, state: a.meter().state }; });
check('the title theme plays behind the main menu, looping between its two marked points', m0.screen === 'main' && m0.playing === 'title' && m0.loop && m0.loop[0] === true && m0.loop[2] > m0.loop[1] + 12 && m0.state === 'running', JSON.stringify(m0));
const set = await ev(async () => { const g = window.__palax.game, a = g.audio, m = g.settingsMenu(), it = (s) => m.items.find((i) => i.label().startsWith(s)), o = {};
  o.rows = ['VOICES', 'SOUND SET', 'SOUND TEST', 'MUSIC TEST', 'VOICE TEST'].map((s) => (it(s) ? it(s).label().replace(/\s+/g, ' ') : 'MISSING ' + s));
  it('MUSIC TEST').right(); o.test = g.musicTest; await new Promise((r) => setTimeout(r, 700)); o.wanted = a.wanted; it('MUSIC TEST').act(); o.off = g.musicTest; await new Promise((r) => setTimeout(r, 500)); o.back = a.wanted;
  a.said.length = 0; it('VOICE TEST').act(); it('VOICE TEST').right(); await new Promise((r) => setTimeout(r, 600)); o.said = a.said.map((k) => k.split(':')[0]).join(); o.speaking = a.speaking; a.hush(); o.hushed = !a.speaking;
  it('SOUND SET').right(); g.applySettings(); o.classic = !a.recorded && !g.settings.recorded; it('SOUND SET').right(); g.applySettings(); o.again = a.recorded;
  it('VOICES').left(); g.applySettings(); o.voice = +a.voiceVol.toFixed(2); it('VOICES').right(); g.applySettings(); return o; });
check('Settings has VOICES, SOUND SET (RECORDED / CLASSIC), and tests for the music and for each voice', set.rows.join('|') === 'VOICES 90%|SOUND SET RECORDED|SOUND TEST CANNONS|MUSIC TEST TITLE|VOICE TEST NERO' && set.test === 'brief' && set.wanted === 'brief' && set.off === null && set.back === 'title' && set.said === 'nero,rixa' && set.speaking && set.hushed && set.classic && set.again && set.voice === 0.8, JSON.stringify(set));

// ---- the prologue, read aloud; the briefing; the radio -----------------------------------------
await key(p, 'Enter'); await p.waitForTimeout(500); // PLAY: the first time, the prologue
const pro = await ev(async () => { const g = window.__palax.game, a = g.audio, o = {}; o.screen = g.menu.o.screen; o.said = a.said.slice(-1)[0]?.slice(0, 26); o.wanted = a.wanted; await new Promise((r) => setTimeout(r, 900)); o.speaking = a.speaking; return o; });
check('the prologue is read by the narrator over its own theme', pro.screen === 'cutscene' && /^narrator:THE PALAX SYSTEM/.test(pro.said || '') && pro.wanted === 'themeA' && pro.speaking, JSON.stringify(pro));
await key(p, 'Enter'); const pro2 = await ev(() => window.__palax.game.audio.said.slice(-1)[0]?.slice(0, 30));
check('the next page is read when it comes up', /^narrator:THEN ONE BY ONE/.test(pro2 || ''), String(pro2));
await key(p, 'Enter', 3); await p.waitForTimeout(700);
const br = await ev(() => { const g = window.__palax.game, a = g.audio; return { screen: g.menu?.o.screen, wanted: a.wanted, said: a.said.slice(-1)[0], speaking: a.speaking }; });
check('the briefing has its own music, and Nero says his line there', br.screen === 'brief' && br.wanted === 'brief' && br.said === 'nero:IN AND OUT ALL I WANT IS A NAME', JSON.stringify(br));
await ev(() => { const P = window.__palax; P.world.skipBrief = true; P.world.skipLaunch = true; P.game.audio.said.length = 0; }); await key(p, 'Enter'); await p.waitForTimeout(400);
const fly = await ev(() => { const P = window.__palax, g = P.game, w = P.world, a = g.audio; g.frozen = true; w.god = true; P.sim(2, {});
  const o = { mode: g.mode, tune: w.tuneWant, wanted: a.wanted, who: w.radioWho, said: a.said.join('|'), box: +w.radioT.toFixed(1) };
  const L = P.sound.spoken(), sc = L.find((l) => /^SCYTHE/.test(l.text)), ph = L.find((l) => /^PHASE/.test(l.text)); P.sim(8, {});
  w.radio('t1', 'nero', [sc.text]); w.radio('t2', 'nero', [ph.text]); o.first = w.radioLines[0].slice(0, 6); o.len = P.sound.REC.voice.lines[sc.key][2]; P.sim(o.len + 0.5, {}); o.then = w.radioLines[0].slice(0, 5);
  o.order = a.said.slice(-2).map((k) => k.slice(5, 11)).join(); o.unvoiced = [...a.unvoiced]; return o; });
check('in flight the world\'s own tune plays and the radio is spoken: the opening call is said, and a second line waits for the first to finish', fly.mode === 'play' && fly.tune === 'tuneKoran' && fly.wanted === 'tuneKoran' && /^nero:SUNLANCE N 01 OVER KORAN/.test(fly.said) && fly.first === 'SCYTHE' && fly.then === 'PHASE' && fly.order === 'SCYTHE,PHASE ' && fly.unvoiced.length === 0, JSON.stringify(fly));
const quiet = await ev(() => { const P = window.__palax, g = P.game, w = P.world, a = g.audio, o = {}; P.sim(8, {}); w.radioBusy = 0; if (w.radioQ) w.radioQ.length = 0; /* 0.27: the first floor gun call is spoken about now, and a line would wait behind it */ g.settings.voice = 0; g.applySettings(); o.len = a.lineLen('nero', ['SCYTHE SHIP. WATCH FOR THE RED LINE AND GET OFF IT.']);
  w.radio('t3', 'nero', ['SHIELD DRONE. NOTHING GETS THROUGH UNTIL IT IS DOWN.'], 4.6); o.box = +w.radioT.toFixed(1); g.settings.voice = 0.9; g.applySettings(); return o; });
check('with VOICES off the radio is text only, as it was', quiet.len === 0 && quiet.box === 4.6, JSON.stringify(quiet));
const end = await ev(async () => { const P = window.__palax, g = P.game, w = P.world, a = g.audio, o = {}; w.complete = true; g.frozen = false;
  for (let i = 0; i < 80 && !(g.menu && a.wanted === 'results'); i++) await new Promise((r) => setTimeout(r, 100)); o.menu = g.menu?.o.screen; o.wanted = a.wanted; return o; });
check('a mission flown ends on its own music', end.menu === 'won' && end.wanted === 'results', JSON.stringify(end));

check('no file was missing', bad.length === 0, bad.join(' | '));
check('no runtime errors during the run', errors.length === 0, errors.join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
