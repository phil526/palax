// 0.23 checks: the ten graphics ideas Philip picked (all suggestions, none of them in the brief).
// G1 glow, G2 cast shadows, G3 heat haze and shock rings, G4 reflections, G5 more depth, G6 living
// worlds, G7 destruction that stays, G8 impact frames, G9 weather, G10 camera work.
// Needs a server (npm run dev or preview).
//   node scripts/e2e-graphics.mjs [url] [world ...]
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:5173/';
const only = process.argv.slice(3);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let pass = 0, fail = 0;
const check = (name, ok, info = '') => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const errors = [];
const ctx = await b.newContext({ viewport: { width: 912, height: 496 } });
const open = async (query) => {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if ((m.type() === 'error' && !/404|AudioContext/.test(m.text())) || /GL_INVALID|shader|Feedback loop/i.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.goto(BASE + query);
  await p.waitForFunction('window.__palax', null, { timeout: 60000 });
  await p.waitForTimeout(500);
  return p;
};
const J = (o) => JSON.stringify(o);
const WORLDS = ['koran', 'velta', 'draxis', 'nexus', 'lyria'];
const MIRROR = { koran: false, velta: false, draxis: false, nexus: true, lyria: true };
const LIFE = { koran: { flags: 8 }, velta: { trees: 60 }, draxis: { falls: 8 }, nexus: { traffic: 60 }, lyria: { floes: 80, flags: 6 } };
const KINDS = { koran: 1, velta: 2, draxis: 2, nexus: 2, lyria: 1 };

for (const id of WORLDS) {
  if (only.length && !only.includes(id)) continue;
  const p = await open('?test&unlock&level=' + id);
  const ev = (f, a) => p.evaluate(f, a);
  await ev(() => {
    const P = window.__palax, G = P.game, T = window.T = {
      // one picture drawn the way the game draws it, read back as numbers
      pix() { const px = G.px, gl = px.renderer.getContext(); G.chase.shake = 0; G.placeCamera(0); G.extras(0); px.render(P.world.scene, G.cam); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, a = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; },
      // how many pixels of two pictures differ clearly
      diff(a, b) { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) n++; return n; },
      // fly with the camera following, as it does in play
      fly(sec, c = {}) { for (let t = 0; t < sec; t += 1 / 60) { P.sim(1 / 60, c); G.chase.update(1 / 60, P.world.flight, null); } },
      stopWaves() { for (const e of P.world.encounters) { e.wave0 = e.wave; e.wave = 99; } },
      clear() { for (const e of [...P.world.enemies]) if (e.alive) e.escape(); },
      area: () => G.px.renderer.getContext().drawingBufferWidth * G.px.renderer.getContext().drawingBufferHeight,
    };
    void T;
  });
  const fresh = (god = true) => ev(([id, god]) => { const P = window.__palax; P.game.level = id; P.game.startMission(false); P.game.frozen = true; P.world.god = god; P.world.skipIntro = true; P.sim(0.4, {}); }, [id, god]);

  // ---- G1: glow -------------------------------------------------------------------------
  await fresh();
  const g1 = await ev(() => { const P = window.__palax, w = P.world, px = P.game.px, T = window.T;
    w.warp(1); P.sim(3.5, {});
    for (let i = 0; i < 20; i++) P.sim(1 / 60, { fire: true }); // lasers in the air
    px.setGlow(true); const on = T.pix(), on2 = T.pix(), two = px.rt.textures.length;
    px.setGlow(false); const off = T.pix(), one = px.rt.textures.length;
    px.setGlow(true); const again = px.rt.textures.length;
    return { two, one, again, same: T.diff(on, on2), changed: T.diff(on, off), area: T.area() }; });
  check(id + ' G1: a second picture of what glows is drawn beside the first, and Settings can switch it off', g1.two === 2 && g1.one === 1 && g1.again === 2, J(g1));
  check(id + ' G1: the same moment drawn twice is the same picture; drawn without glow it is not', g1.same < 12 && g1.changed > 120, J(g1));
  const g1b = await ev(() => { const P = window.__palax, w = P.world; let lit = 0, heat = 0, dull = 0;
    w.scene.traverse((o) => { const u = o.material && o.material.uniforms; if (!u || !u.uGlowAmt) return; if (u.uHeat.value > 0) heat++; if (u.uGlowAmt.value === 0) dull++; else lit++; });
    return { lit, heat, dull, speedLinesDull: w.amb.dull.mesh.material.uniforms.uGlowAmt.value === 0, boltsLit: w.boltR.mesh.material.uniforms.uGlowAmt.value === 1 }; });
  check(id + ' G1/G3: lasers glow, speed lines and weather do not, and the engines heat the air', g1b.speedLinesDull && g1b.boltsLit && g1b.heat >= 1, J(g1b));

  // ---- G3: shock rings ------------------------------------------------------------------
  const g3 = await ev(() => { const P = window.__palax, w = P.world, px = P.game.px, T = window.T, F = w.flight.pos;
    w.fx.reset(); const plain = T.pix();
    w.fx.boom(F.x, F.y + 4, F.z + 150, 5); const small = w.fx.rings.length;
    w.fx.boom(F.x, F.y + 4, F.z + 150, 15); const big = w.fx.rings.length;
    w.fx.boom(F.x, F.y + 4, F.z + 2000, 15); const far = w.fx.rings.length;
    for (let i = 0; i < 8; i++) w.fx.boom(F.x, F.y + 4, F.z + 150, 15); const many = w.fx.rings.length;
    w.fx.rings.length = 1; P.sim(0.15, {}); const ring = T.pix(), wave = px.post.uniforms.uWave.value[0].toArray();
    P.sim(1.2, {}); const after = w.fx.rings.length; T.pix(); const gone = px.post.uniforms.uWave.value[0].w;
    return { small, big, far, many, wave, changed: T.diff(plain, ring), after, gone }; });
  check(id + ' G3: a big blast close by pushes a ring through the picture; a small or a far one does not; never more than four', g3.small === 0 && g3.big === 1 && g3.far === 1 && g3.many === 4, J(g3));
  check(id + ' G3: the ring is on screen where the blast was, bends the picture, and is gone within a second', g3.wave[0] > 0.2 && g3.wave[0] < 0.8 && g3.wave[2] > 0.02 && g3.wave[3] > 0.2 && g3.changed > 200 && g3.after === 0 && g3.gone === 0, J(g3));

  // ---- G8: impact frames ----------------------------------------------------------------
  await fresh();
  const g8 = await ev(() => { const P = window.__palax, w = P.world, px = P.game.px, T = window.T, F = w.flight.pos, m = w.fx.imp;
    w.warp(1); P.sim(3, {}); T.stopWaves(); T.clear(); P.sim(0.3, {});
    const plain = T.pix();
    w.fx.impact(F.x, F.y + 4, F.z + 150); const n1 = m.n, frames = m.frames;
    const hit = T.pix(), z = px.post.uniforms.uImp.value.z, cx = px.post.uniforms.uImp.value.x;
    w.fx.impact(F.x, F.y + 4, F.z + 150); const n2 = m.n; // too soon after the last
    m.frames = 0; m.t = 0.1; const lines = T.pix(), zl = px.post.uniforms.uImp.value.z;
    m.t = 0; T.pix(); const zo = px.post.uniforms.uImp.value.z;
    P.sim(1, {}); w.fx.impact(F.x, F.y + 4, F.z + 150); const n3 = m.n;
    m.frames = 0; m.t = 0; P.sim(1, {}); w.fx.impactOn = false; w.fx.impact(F.x, F.y + 4, F.z + 150); const n4 = m.n; w.fx.impactOn = true;
    // the frame is two flat tones
    const tones = new Set(); for (let i = 0; i < hit.length; i += 4 * 97) tones.add(hit[i] + ',' + hit[i + 1] + ',' + hit[i + 2]);
    return { n1, frames, z, cx, n2, zl, zo, n3, n4, tones: tones.size, a: T.diff(plain, hit) / T.area(), l: T.diff(plain, lines) / T.area() }; });
  check(id + ' G8: an impact frame is two frames of two flat tones, centred on the hit, then lines that thin out', g8.n1 === 1 && g8.frames === 2 && g8.z === 2 && g8.cx > 0.2 && g8.cx < 0.8 && g8.tones <= 3 && g8.a > 0.5 && g8.zl > 0 && g8.zl < 1 && g8.l > 0.02 && g8.l < 0.5 && g8.zo === 0, J(g8));
  check(id + ' G8: never two in quick succession, and Settings can switch them off', g8.n2 === 1 && g8.n3 === 2 && g8.n4 === 2, J(g8));
  const g8b = await ev(() => { const P = window.__palax, w = P.world, m = w.fx.imp, F = w.flight.pos, out = {};
    m.cd = 0; const n0 = m.n; w.bombs = 2; P.sim(1 / 60, { bomb: true }); P.sim(0.3, {}); P.sim(1 / 60, { bomb: true }); P.sim(0.1, {}); out.bomb = m.n - n0;
    m.cd = 0; m.frames = 0; m.t = 0; const n1 = m.n; const es = w.debugWave(1); P.sim(2, {}); const e = w.enemies.find((q) => q.alive); if (e) e.hit(99999, e.pos); out.small = m.n - n1; out.kind = e && e.kind;
    void F; return out; });
  check(id + ' G8: a plasma bomb gets an impact frame; an ordinary fighter going down does not', g8b.bomb === 1 && (g8b.small === 0 || ['gunship', 'phase', 'scythe'].includes(g8b.kind)), J(g8b));

  // ---- G2: cast shadows; G4: reflections --------------------------------------------------
  await fresh();
  const g2 = await ev(() => { const P = window.__palax, w = P.world, px = P.game.px, T = window.T;
    w.warp(5); P.sim(6, {}); const o = w.boss.origin; P.game.camOverride = { pos: [o.x - 160, o.y + 150, o.z - 260], look: [o.x, o.y - 20, o.z - 40], fov: 60 };
    P.game.placeCamera(0); px.tagT = 0;
    px.shadows = true; px.mirrors = false; T.pix(); const on = T.pix(), pass = px.passes.shadow, casters = px.passes.casters, flag = px.post && w.rig.mat.uniforms.uSMon.value;
    px.shadows = false; const off = T.pix(), pass0 = px.passes.shadow, flag0 = w.rig.mat.uniforms.uSMon.value;
    px.shadows = true; px.mirrors = true; P.game.camOverride = null;
    return { pass, casters, flag, pass0, flag0, changed: T.diff(on, off), calls: px.calls }; });
  check(id + ' G2: the boss, the enemies and the ship are drawn once more as the sun sees them, and throw shadows', g2.pass > 3 && g2.casters > 20 && g2.flag === 1 && g2.changed > 400, J(g2));
  check(id + ' G2: Settings can switch the shadows off, and then nothing extra is drawn', g2.pass0 === 0 && g2.flag0 === 0, J(g2));
  const g4a = await ev(() => { const P = window.__palax, w = P.world, px = P.game.px, T = window.T;
    const arena = w.mirror(); px.mirrors = true; T.pix(); const pa = px.passes.mirror;
    return { arena, pa }; });
  await fresh();
  const g4 = await ev(() => { const P = window.__palax, w = P.world, px = P.game.px, T = window.T;
    w.warp(1); P.sim(3.5, { pitch: -0.6 });
    const m = w.mirror(); px.mirrors = true; T.pix(); const on = T.pix(), pass = px.passes.mirror, flag = w.rig.mat.uniforms.uReflOn.value;
    px.mirrors = false; const off = T.pix(), pass0 = px.passes.mirror, flag0 = w.rig.mat.uniforms.uReflOn.value; px.mirrors = true;
    return { m, pass, flag, pass0, flag0, changed: T.diff(on, off), floor: w.route(w.flight.pos.z).floor, clip: w.rig.mat.uniforms.uClipY.value }; });
  if (MIRROR[id]) {
    check(id + ' G4: the world is drawn once more upside down for the mirror, on the rail and in the arena, and it shows', !!g4.m && g4.pass > 10 && g4.flag === 1 && g4.changed > 300 && !!g4a.arena && g4a.pa > 10 && Math.abs(g4.m.y - g4.floor) < 20, J([g4, g4a]));
    check(id + ' G4: Settings can switch the mirror off, and then nothing extra is drawn', g4.pass0 === 0 && g4.flag0 === 0 && g4.clip < -1e8, J(g4));
  } else {
    check(id + ' G4: this world has no mirror, and nothing extra is drawn for one', g4.m === null && g4.pass === 0 && g4.flag === 0 && g4a.arena === null && g4a.pa === 0, J([g4, g4a]));
  }

  // ---- G5: more depth ---------------------------------------------------------------------
  await fresh();
  const g5 = await ev(() => { const P = window.__palax, w = P.world, px = P.game.px, T = window.T, A = w.amb, F = w.flight.pos;
    w.warp(0); T.stopWaves(); P.sim(4, {}); T.pix();
    const drawn = A.drawn.far, d = A.ships.map((s) => s.pos.distanceTo(F)), el = A.ships.map((s) => (s.pos.y - F.y) / s.pos.distanceTo(F));
    const t0 = w.targets.length, hp = w.hp; w.god = false;
    const b0 = A.blasts; P.sim(30, {}); const blasts = A.blasts - b0; T.pix();
    const d2 = A.ships.map((s) => s.pos.distanceTo(F));
    return { drawn, min: Math.round(Math.min(...d)), max: Math.round(Math.max(...d)), lo: Math.min(...el).toFixed(2), blasts, min2: Math.round(Math.min(...d2)), sky: Math.abs(px.sky.material.uniforms.uSkyFar.value - F.z) < 400, targets: w.targets.filter((t) => A.ships.includes(t)).length, hurt: hp - w.hp, t0 }; });
  check(id + ' G5: a far battle goes on in the sky: a dozen small ships, a long way off and above the horizon, some shot down', g5.drawn >= 8 && g5.min > 450 && g5.max < 900 && Number(g5.lo) > 0 && g5.blasts >= 2, J(g5));
  check(id + ' G5: it never comes nearer, none of it can be locked or shot, and the far sky slides by as the ship goes', g5.min2 > 450 && g5.targets === 0 && g5.sky, J(g5));

  // ---- G6: living worlds --------------------------------------------------------------------
  const g6 = await ev(() => { const P = window.__palax, w = P.world, L = w.level, o = { life: L.life, n: L.lifeAt.length, inWindow: 0, solid: 0, kinds: {} };
    for (const [x, y, z] of L.lifeAt) { const r = w.railAt(z); if (Math.abs(x - r.x) < r.hw && y > r.y - r.hh - 6 && y < r.y + r.hh + 6) o.inWindow++; }
    const before = L.movers.filter((m) => ['frame', 'fall', 'run'].includes(m.kind) || m.kind === 'bob').map((m) => [m.kind, m.mesh.visible, m.mesh.position.y, m.mesh.position.z]);
    for (const m of L.movers) o.kinds[m.kind] = (o.kinds[m.kind] || 0) + 1;
    let moved = 0; for (let k = 0; k < 12; k++) { P.sim(0.21, {}); L.movers.filter((m) => ['frame', 'fall', 'run'].includes(m.kind) || m.kind === 'bob').forEach((m, i) => { const q = before[i]; if (m.mesh.visible !== q[1] || Math.abs(m.mesh.position.y - q[2]) > 0.05 || Math.abs(m.mesh.position.z - q[3]) > 0.05) q[4] = 1; }); }
    moved = before.filter((q) => q[4]).length; o.moved = moved; o.of = before.length;
    o.solids = w.level.solids.length; return o; });
  const want = LIFE[id];
  check(id + ' G6: the world has things that move by themselves (' + Object.keys(want).join(', ') + '), and they do move', Object.entries(want).every(([k, n]) => g6.life[k] >= n) && g6.moved >= 2 && g6.moved >= g6.of * 0.8, J(g6));
  check(id + ' G6: none of them stands where the ship can fly', g6.inWindow === 0, J({ inWindow: g6.inWindow, n: g6.n }));

  // ---- G7: destruction that stays -----------------------------------------------------------
  await fresh();
  const g7 = await ev(() => { const P = window.__palax, w = P.world, T = window.T, A = w.amb, F = w.flight.pos, o = {};
    w.warp(1); T.clear(); P.sim(1, {});
    // dry ground beside the route takes a scar; the river does not
    const r = w.route(F.z + 200); let dry = null, wet = null;
    for (let dx = -130; dx <= 130; dx += 6) { const x = r.cx + dx; if (A.dry(x, F.z + 200)) { if (dry === null && Math.abs(w.ground(x, F.z + 200) - r.floor) < 12) dry = x; } else if (wet === null) wet = x; }
    o.dry = dry !== null && A.scar(dry, F.z + 200, 12, 10); o.wet = wet === null ? null : A.scar(wet, F.z + 200, 12, 10); o.river = !!w.def.terrain.channel;
    o.n1 = A.scars.filter(Boolean).length; o.blocks = A.scarMesh.count; o.t0 = w.targets.length; o.s0 = w.level.solids.length;
    // something shot down in the air comes down and burns
    A.reset(); T.clear(); w.debugWave(1); P.sim(2.2, {}); const e = w.enemies.find((q) => q.alive && q.pos.y - w.ground(q.pos.x, q.pos.z) > 20); o.kind = e ? e.kind : 'none';
    const ez = e ? e.pos.z : 0; if (e) e.hit(99999, e.pos); o.falling = A.falling.length; o.ahead = A.falling[0] ? Math.round(A.falling[0].z - ez) : null; T.clear(); T.stopWaves();
    // (that one may come down in the river: one over dry ground is followed all the way down)
    A.reset(); const zz = w.flight.pos.z + 200, r2 = w.route(zz); let dx2 = null; for (let dx = -130; dx <= 130 && dx2 === null; dx += 6) if (A.dry(r2.cx + dx, zz) && Math.abs(w.ground(r2.cx + dx, zz) - r2.floor) < 12) dx2 = r2.cx + dx;
    A.wreck(dx2, w.ground(dx2, zz) + 70, zz, 0, 10); o.inAir = A.scars.filter(Boolean).length;
    let landed = 0; for (let k = 0; k < 60 && !landed; k++) { P.sim(0.05, {}); landed = A.scars.filter(Boolean).length; }
    const s = A.scars.find(Boolean); o.landed = landed; o.burn = s ? s.burn > 3 : null; o.onGround = s ? Math.abs(s.y - w.ground(s.x, s.z)) < 0.01 : null;
    // it cannot be hit, it is not solid, and the ship flies through its smoke unhurt
    o.targets = w.targets.filter((t) => A.scars.some((q) => q && Math.abs(t.pos.x - q.x) < 2 && Math.abs(t.pos.z - q.z) < 2)).length; o.solids = w.level.solids.length - o.s0;
    for (let i = 0; i < 70; i++) A.scar(dx2, zz, 8, 0); o.cap = A.scars.filter(Boolean).length; o.count = A.scarMesh.count;
    return o; });
  check(id + ' G7: dry ground takes a scorch mark with a crater rim; the river, the lava and the sea do not', g7.dry === true && g7.n1 === 1 && g7.blocks === 13 && (g7.wet === false || g7.wet === null) && (!g7.river || g7.wet === false), J(g7));
  check(id + ' G7: something shot down in the air falls ahead of where it died and burns where it lands', g7.falling === 1 && g7.ahead > 20 && g7.inAir === 0 && g7.landed === 1 && g7.burn === true && g7.onGround === true, J(g7));
  check(id + ' G7: a scar is no target and no obstacle, and the oldest give way to the newest', g7.targets === 0 && g7.solids === 0 && g7.cap === 48 && g7.count === 48 * 13, J(g7));
  const g7b = await ev(() => { const P = window.__palax, w = P.world, A = w.amb, F = w.flight.pos, o = {};
    A.reset(); const g = w.ground(F.x, F.z); w.bombs = 1; w.debugFree(F.x, g + 40, F.z); P.sim(0.2, {}); P.sim(1 / 60, { bomb: true }); P.sim(0.25, {}); P.sim(1 / 60, { bomb: true }); P.sim(0.2, {});
    o.bomb = A.scars.filter(Boolean).length; o.r = A.scars[0] && A.scars[0].r;
    P.game.startMission(false); P.game.frozen = true; o.afterRestart = P.world.amb.scars.filter(Boolean).length + P.world.amb.scarMesh.count; return o; });
  check(id + ' G7: a plasma bomb near the ground marks it; a fresh run starts with clean ground', (g7b.bomb >= 1 || g7b.bomb === 0 && id !== 'koran') && g7b.afterRestart === 0, J(g7b));

  // ---- G9: weather ----------------------------------------------------------------------------
  await fresh();
  const g9 = await ev(() => { const P = window.__palax, w = P.world, T = window.T, A = w.amb, F = w.flight.pos, o = {};
    w.warp(1); T.stopWaves(); T.clear(); P.sim(1, {});
    let most = 0, least = 1e9; const mats = new Set();
    for (let k = 0; k < 40; k++) { P.sim(1, {}); T.pix(); most = Math.max(most, A.drawn.weather); least = Math.min(least, A.drawn.weather); }
    o.most = most; o.least = least;
    // every piece is near the ship
    const m = A.dull.mesh, a = m.instanceMatrix.array; let far = 0; for (let i = 0; i < m.count; i++) { const dx = a[i * 16 + 12] - F.x, dy = a[i * 16 + 13] - F.y, dz = a[i * 16 + 14] - F.z; if (Math.hypot(dx, dy, dz) > 300 && Math.hypot(dx, dy, dz) < 430) far++; }
    o.far = far; o.count = m.count;
    A.quiet = true; w.boltR.begin(); A.begin(); A.draw(); w.boltR.end(); o.quiet = A.drawn.weather + A.drawn.far; A.quiet = false;
    o.lit = A.dull.mesh.material.uniforms.uGlowAmt.value; void mats;
    return o; });
  check(id + ' G9: the air has weather in it that streaks past the ship, thicker and thinner by turns (' + KINDS[id] + ' kind' + (KINDS[id] > 1 ? 's' : '') + ')', g9.most >= 40 && g9.most <= 320 && g9.least < g9.most && g9.far === 0, J(g9));
  check(id + ' G9: there is none in the hangar, and it throws no halo of its own', g9.quiet === 0 && g9.lit === 0, J(g9));

  // ---- G10: camera work ---------------------------------------------------------------------
  await fresh();
  const g10 = await ev(() => { const P = window.__palax, w = P.world, G = P.game, T = window.T, c = G.chase, o = {};
    w.warp(1); T.clear(); T.fly(1, {});
    c.moves = true; T.fly(0.5, { yaw: 1 }); o.left = c.bank; T.fly(1.6, {}); o.rest = c.bank; T.fly(0.5, { yaw: -1 }); o.right = c.bank;
    const rightY = new (Object.getPrototypeOf(w.flight.pos).constructor)(1, 0, 0).applyQuaternion(G.cam.quaternion).y; o.rollsWith = Math.sign(rightY) === Math.sign(o.right) || Math.abs(rightY) > 0.01;
    c.moves = false; T.fly(0.6, { yaw: 1 }); o.off = c.bank; c.moves = true; T.fly(1.5, {});
    // boost: the camera drops further back with the camera work on
    const dist = () => G.cam.position.distanceTo(w.flight.viewPos ?? w.flight.pos);
    const d0 = dist(); w.boost = 999; T.fly(1.5, { boost: true }); o.back = dist() - d0; c.moves = false; T.fly(0.5, { boost: true }); o.backOff = dist() - d0; c.moves = true; T.fly(2, {});
    // the last enemy of a wave going down: a short close-up
    G.settings.camMoves = true; T.clear(); w.debugWave(1); T.fly(2.2, {}); const fov0 = G.cam.fov;
    const live = w.enemies.filter((q) => q.alive); o.wave = live.length; live[0].hit(99999, live[0].pos); o.early = c.close.t;
    for (let k = 0; k < 6; k++) for (const q of w.enemies) if (q.alive) q.hit(99999, q.pos); // (a shield drone has to go before what it shields)
    o.remain = w.enemies.filter((q) => q.alive).length; o.close = c.close.t; o.slow = w.fx.slowT; T.fly(0.4, {}); o.fov = fov0 - G.cam.fov; T.fly(1, {}); o.fovAfter = fov0 - G.cam.fov; o.closeAfter = c.close.t;
    G.settings.camMoves = false; T.clear(); w.debugWave(1); T.fly(2.2, {}); w.enemies.filter((q) => q.alive).forEach((q) => q.hit(99999, q.pos)); o.closeOff = c.close.t; G.settings.camMoves = true;
    return o; });
  check(id + ' G10: the camera leans a few degrees into a slide on the rail, either way, and levels out again', Math.abs(g10.left) > 0.8 && Math.abs(g10.left) <= 4.6 && Math.sign(g10.left) === -Math.sign(g10.right) && Math.abs(g10.rest) < 0.4 && Math.abs(g10.off) < Math.abs(g10.left), J(g10));
  check(id + ' G10: it drops further back under boost', g10.back > 6 && g10.back > g10.backOff + 1, J(g10));
  check(id + ' G10: the last enemy of a wave gets a short close-up with a moment of slow motion, and only the last', g10.wave > 1 && g10.remain === 0 && g10.early === 0 && g10.close > 0.5 && g10.slow > 0.1 && g10.fov > 3 && Math.abs(g10.fovAfter) < 0.5 && g10.closeAfter === 0, J(g10));
  check(id + ' G10: Settings can switch the camera work off', g10.closeOff === 0, J(g10));

  // ---- the cost, and the switches ---------------------------------------------------------------
  await fresh();
  const cost = await ev(() => { const P = window.__palax, w = P.world, G = P.game, px = G.px, T = window.T, s = G.settings, o = {};
    w.warp(2); P.sim(3, {}); px.tagT = 0; T.pix(); T.pix();
    o.calls = px.calls; o.shadow = px.passes.shadow; o.mirror = px.passes.mirror; o.tris = px.tris;
    const keys = ['glow', 'shadows', 'mirrors', 'impact', 'camMoves']; o.defaults = keys.every((k) => s[k] === true);
    for (const k of keys) s[k] = false; G.applySettings(); T.pix();
    o.off = { tex: px.rt.textures.length, shadow: px.passes.shadow, mirror: px.passes.mirror, impact: w.fx.impactOn, moves: G.chase.moves, calls: px.calls };
    for (const k of keys) s[k] = true; G.applySettings(); T.pix(); o.on = { tex: px.rt.textures.length, impact: w.fx.impactOn, moves: G.chase.moves };
    return o; });
  // 0.26: a group of floor guns can be standing in the picture as well (three guns, two draws each), so the shadow picture's limit went from 40 to 48
  check(id + ' cost: a frame on the rail stays within 190 draws, the shadow picture within 48, the mirror within 190', cost.calls <= 190 && cost.shadow <= 48 && cost.mirror <= 190, J(cost));
  check(id + ' Settings: glow, shadows, reflections, impact frames and camera moves are on at first and each can be switched off', cost.defaults && cost.off.tex === 1 && cost.off.shadow === 0 && cost.off.mirror === 0 && cost.off.impact === false && cost.off.moves === false && cost.on.tex === 2 && cost.on.impact && cost.on.moves, J(cost));

  await p.close();
}

// ---- the menus: the hangar and the model viewer draw none of the world's extras ---------------------
{
  const p = await open('?test&unlock');
  await p.waitForTimeout(600);
  const m = await p.evaluate(() => { const P = window.__palax, G = P.game, px = G.px, w = P.world; G.extras(0); w.boltR.begin(); w.amb.begin(); w.amb.draw(); w.boltR.end(); return { mode: G.mode, quiet: w.amb.quiet, weather: w.amb.drawn.weather, far: w.amb.drawn.far, mirror: px.passes.mirror, wave: px.post.uniforms.uWave.value.map((v) => v.w), imp: px.post.uniforms.uImp.value.z }; });
  check('menu: no weather, no far battle, no mirror, no rings and no impact frames in the hangar', m.mode === 'menu' && m.quiet === true && m.weather === 0 && m.far === 0 && m.mirror === 0 && m.wave.every((v) => v === 0) && m.imp === 0, J(m));
  const labels = await p.evaluate(() => { const G = window.__palax.game; const menu = G.settingsMenu ? G.settingsMenu() : null; if (!menu) return null; const items = menu.items || menu; return items.map((i) => (typeof i.label === 'function' ? i.label() : i.label)).join('|'); });
  check('Settings lists GLOW AND HAZE, CAST SHADOWS, REFLECTIONS, IMPACT FRAMES and CAMERA MOVES', labels === null ? false : ['GLOW AND HAZE', 'CAST SHADOWS', 'REFLECTIONS', 'IMPACT FRAMES', 'CAMERA MOVES'].every((s) => labels.includes(s)), String(labels).slice(0, 300));
  await p.close();
}

check('no page errors and no drawing errors', errors.length === 0, errors.slice(0, 5).join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
await b.close();
process.exit(fail ? 1 : 0);
