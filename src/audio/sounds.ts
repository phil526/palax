// Every sound in the game, built from layers the way a film sound is: a sharp attack, a body,
// a low end you feel, and the loose bits that trail after. Nothing is recorded.
import { tuneBoss, tuneDraxis, tuneKoran, tuneLyria, tuneNexus, tuneVelta } from './music';
import { Buf, SR, amp, clang, comb, decay, drive, fade, filt, fm, grains, hump, line, mix, noise, norm, osc, pluck, reverse, rng, slide, times, wobble } from './dsp';

type Make = (seed: number) => Buf;
// trim what cannot be heard (it only eats headroom), set the level, and smooth both ends
const done = (x: Buf, peak = 0.9, tail = 0.03): Buf => fade(norm(filt(x, 'hp', 24), peak), 0.001, tail);

// ---- the Sunlance's guns ----------------------------------------------------------------------
// Twin cannons: a hard snap, a falling zap with a metallic ring, and a thump behind it.
const laser: Make = (seed) => {
  const r = rng(seed), d = 0.26, top = 2500 + r() * 500;
  const zap = amp(fm(d, slide(top, 330, 0.034), 2.01, slide(3.4, 0.2, 0.05)), pluck(0.001, 0.055));
  const ring = amp(comb(filt(osc(d, slide(top * 0.5, 170, 0.04), 'saw'), 'bp', slide(2600, 700, 0.05), 1.4), 0.0011, 0.72, 0.6), decay(0.07));
  const snap = amp(filt(noise(0.05, r), 'hp', 5200), decay(0.005));
  const thump = amp(osc(d, slide(190, 62, 0.03)), pluck(0.002, 0.05));
  const air = amp(filt(noise(d, r), 'bp', 1900, 0.8), decay(0.08));
  return done(drive(mix([zap, 0.62], [ring, 0.3], [snap, 0.5], [thump, 0.6], [air, 0.07]), 1.6));
};
// Heavy bolts: slower, lower, with a bark.
const heavy: Make = (seed) => {
  const r = rng(seed), d = 0.42;
  const zap = amp(fm(d, slide(1500, 150, 0.055), 1.5, slide(5, 0.4, 0.08)), pluck(0.001, 0.09));
  const bark = amp(filt(osc(d, slide(520, 90, 0.05), 'saw'), 'lp', slide(3200, 400, 0.08), 1.2), decay(0.1));
  const snap = amp(filt(noise(0.06, r), 'hp', 3800), decay(0.007));
  const thump = amp(osc(d, slide(150, 44, 0.05)), pluck(0.002, 0.11));
  const air = amp(filt(noise(d, r), 'bp', 1100, 0.7), decay(0.13));
  return done(drive(mix([zap, 0.5], [bark, 0.42], [snap, 0.5], [thump, 0.85], [air, 0.12]), 2.2));
};
// Jackal guns: a rasping, lower shot so that theirs never sound like yours.
const enemyLaser: Make = (seed) => {
  const r = rng(seed), d = 0.3, f0 = 760 + r() * 140;
  const rasp = times(osc(d, slide(f0, 190, 0.06), 'saw'), osc(d, 96 + r() * 20, 'sq'));
  const body = amp(filt(rasp, 'bp', slide(1900, 520, 0.07), 1.6), pluck(0.002, 0.085));
  const buzz = amp(fm(d, slide(f0 * 0.5, 120, 0.07), 3.01, 2.2), decay(0.09));
  const snap = amp(filt(noise(0.04, r), 'hp', 3000), decay(0.006));
  return done(drive(mix([body, 0.8], [buzz, 0.3], [snap, 0.3]), 2.4), 0.85);
};
// Charged blast leaving the guns.
const blast: Make = (seed) => {
  const r = rng(seed), d = 1.15;
  const zap = amp(fm(d, slide(3200, 150, 0.09), 1.41, slide(7, 0.5, 0.2)), pluck(0.002, 0.2));
  const sub = amp(osc(d, slide(210, 36, 0.13)), pluck(0.004, 0.36));
  const tear = amp(filt(noise(d, r), 'bp', slide(3400, 300, 0.2), 1.1), pluck(0.004, 0.22));
  const hum = amp(comb(filt(noise(d, r), 'bp', 700, 3), 0.0045, 0.86, 0.7), pluck(0.02, 0.3));
  const snap = amp(filt(noise(0.06, r), 'hp', 4000), decay(0.008));
  return done(drive(mix([zap, 0.5], [sub, 0.9], [tear, 0.45], [hum, 0.22], [snap, 0.5]), 2.0), 0.92, 0.08);
};
// The blast is ready: a rising note that settles.
const charged: Make = () => {
  const d = 0.42;
  const up = amp(osc(d, (t) => 700 + 1060 * Math.min(1, t / 0.11)), pluck(0.004, 0.14));
  const bell = amp(fm(d, 1760, 3.5, decay(0.08)), pluck(0.002, 0.16));
  const hum = amp(osc(d, 220), pluck(0.03, 0.12));
  return done(mix([up, 0.5], [bell, 0.35, 0.09], [hum, 0.2]), 0.7, 0.05);
};
// Missile leaving the rack: the clunk of the release, then the motor lighting and pulling away.
const missile: Make = (seed) => {
  const r = rng(seed), d = 1.35;
  const clunk = mix([amp(osc(0.12, slide(150, 60, 0.03)), decay(0.035)), 0.8], [amp(clang(0.12, 420, [1, 1.59, 2.4], 0.03, r), 1), 0.25]);
  const light = amp(filt(noise(0.2, r), 'lp', slide(5200, 900, 0.05)), pluck(0.004, 0.05));
  const flutter = amp(wobble(d, 46, r), 1);
  const roar = amp(times(filt(noise(d, r, 'brown'), 'bp', slide(1700, 420, 0.5), 0.8), flutter), pluck(0.05, 0.42));
  const hiss = amp(filt(noise(d, r), 'bp', slide(4200, 1400, 0.4), 1.2), pluck(0.03, 0.3));
  const whistle = amp(osc(d, slide(1250, 520, 0.45)), pluck(0.06, 0.3));
  return done(drive(mix([clunk, 0.7], [light, 0.6, 0.07], [roar, 1.0, 0.08], [hiss, 0.3, 0.08], [whistle, 0.05, 0.08]), 1.8), 0.85, 0.12);
};
// Plasma bomb leaving the bay: a hollow thump and a hum that climbs.
const bombAway: Make = (seed) => {
  const r = rng(seed), d = 0.75;
  const thoomp = amp(osc(d, slide(170, 46, 0.06)), pluck(0.003, 0.11));
  const puff = amp(filt(noise(0.25, r), 'lp', slide(2400, 300, 0.05)), decay(0.05));
  const hum = amp(fm(d, line(120, 420, d), 2.5, 2.2), hump(d, 0.7));
  const air = amp(filt(noise(d, r), 'bp', line(500, 2600, d), 2), hump(d, 1));
  return done(drive(mix([thoomp, 1], [puff, 0.5], [hum, 0.28], [air, 0.2]), 1.6), 0.85, 0.06);
};

// ---- explosions ---------------------------------------------------------------------------------
// crack, fireball, the low boom, an uneven rumble and debris raining after it
function boom(seed: number, size: number): Buf {
  const r = rng(seed), d = 1.1 + size * 1.9, pitch = 1.12 - size * 0.3 + (r() - 0.5) * 0.16;
  const crack = amp(filt(noise(0.09, r), 'hp', 1300), decay(0.009 + size * 0.006));
  const fire = drive(amp(filt(noise(d, r, 'brown'), 'lp', slide(4200 * pitch, 150, 0.1 + size * 0.14), 0.8), pluck(0.004, 0.2 + size * 0.5)), 3);
  const sub = amp(osc(d, slide(118 * pitch, 30, 0.14 + size * 0.1)), pluck(0.006, 0.3 + size * 0.6));
  const roll = amp(times(filt(noise(d, r, 'brown'), 'lp', 190 + 80 * r(), 0.7), wobble(d, 8, r)), pluck(0.05, 0.45 + size * 0.9));
  const debris = filt(grains(d, Math.round(16 + size * 46), r, { from: 0.07, f0: 700, f1: 3800, tau0: 0.004, tau1: 0.018, fall: 2.4 }), 'hp', 400);
  const mid = amp(filt(noise(d, r), 'bp', slide(1500 * pitch, 380, 0.16), 0.9), pluck(0.003, 0.11 + size * 0.14));
  return done(drive(mix([crack, 0.9], [fire, 0.95], [sub, 1.0 + size * 0.3], [roll, 0.55 + size * 0.35, 0.03], [debris, 0.22 + size * 0.12], [mid, 0.42]), 1.5), 0.95, 0.25);
}
const explosion: Make = (seed) => boom(seed, 0.12);
const bigExplosion: Make = (seed) => boom(seed, 0.72);
// The plasma bomb: the air is pulled in, then a boom with lightning in it and a long shimmer.
const bomb: Make = (seed) => {
  const r = rng(seed), d = 4.2, pre = 0.24;
  const suck = fade(reverse(amp(filt(noise(pre, r), 'bp', slide(3600, 300, 0.09), 1.5), decay(0.08))), 0.01, 0.004);
  const core = boom(seed + 9, 1.0);
  const arcs = amp(times(fm(d, 96, 7.3, (t) => 5 + 4 * Math.sin(t * 61)), wobble(d, 34, r)), pluck(0.01, 0.55));
  const sizzle = amp(times(filt(noise(d, r), 'bp', slide(7000, 500, 0.7), 2.2), wobble(d, 22, r)), pluck(0.02, 0.9));
  const deep = amp(osc(d, slide(64, 23, 0.5)), pluck(0.02, 1.5));
  const ringing = amp(fm(d, slide(900, 240, 0.9), 1.007, 1.2), pluck(0.03, 1.1));
  return done(drive(mix([suck, 0.5], [core, 1.0, pre], [arcs, 0.26, pre], [sizzle, 0.3, pre], [deep, 0.9, pre], [ringing, 0.1, pre]), 1.3), 0.97, 0.5);
};
// Bolt on armour: a tick and a short bright ring.
const hit: Make = (seed) => {
  const r = rng(seed), d = 0.16, base = 1700 + r() * 1300;
  const tick = amp(filt(noise(0.03, r), 'hp', 3200), decay(0.003));
  const ping = clang(d, base, [1, 1.51, 2.37, 3.1], 0.03, r);
  const thud = amp(filt(noise(d, r), 'lp', 500), decay(0.02));
  return done(mix([tick, 0.7], [ping, 0.3], [thud, 0.5]), 0.8, 0.02);
};
// Bolt on rock or sand.
const impact: Make = (seed) => {
  const r = rng(seed), d = 0.22;
  const thud = amp(filt(noise(d, r, 'brown'), 'lp', slide(1600, 200, 0.03)), decay(0.035));
  const grit = filt(grains(d, 9, r, { from: 0.01, f0: 1500, f1: 4500, tau0: 0.002, tau1: 0.007 }), 'hp', 900);
  return done(mix([thud, 1], [grit, 0.35]), 0.75, 0.03);
};
// Energy shield taking a hit: a crackling zap over a hum.
const shield: Make = (seed) => {
  const r = rng(seed), d = 0.4;
  const zap = amp(times(fm(d, slide(1700, 800, 0.08), 3.7, slide(6, 1, 0.08)), wobble(d, 70, r)), pluck(0.002, 0.07));
  const hum = amp(fm(d, 236, 2, 1.5), pluck(0.004, 0.13));
  const fizz = amp(filt(noise(d, r), 'bp', 4600, 1.5), decay(0.045));
  return done(mix([zap, 0.55], [hum, 0.4], [fizz, 0.3]), 0.8, 0.04);
};
// Bolt batted away by a barrel roll.
const deflect: Make = (seed) => {
  const r = rng(seed), d = 0.42, f = 2300 + r() * 900;
  const tick = amp(filt(noise(0.03, r), 'hp', 4000), decay(0.003));
  const whine = amp(fm(d, slide(f, f * 0.36, 0.13), 2.76, slide(1.6, 0.1, 0.1)), pluck(0.002, 0.11));
  const ping = clang(d, f * 0.6, [1, 1.47, 2.2], 0.05, r);
  return done(mix([tick, 0.7], [whine, 0.5], [ping, 0.2]), 0.8, 0.04);
};
// Hull knocking on rock or metal.
const clank: Make = (seed) => {
  const r = rng(seed), d = 0.4;
  const metal = clang(d, 250 + r() * 70, [1, 1.59, 2.71, 3.9, 5.2], 0.1, r);
  const thud = amp(osc(d, slide(130, 55, 0.03)), decay(0.05));
  const scrape = amp(filt(noise(d, r), 'bp', 2200, 2), decay(0.03));
  return done(drive(mix([metal, 0.45], [thud, 0.8], [scrape, 0.35]), 1.6), 0.8, 0.05);
};
// The Sunlance takes a hit: a punch, torn metal and a spit of sparks.
const hurt: Make = (seed) => {
  const r = rng(seed), d = 0.7;
  const punch = amp(osc(d, slide(120, 38, 0.05)), pluck(0.003, 0.12));
  const crunch = drive(amp(filt(noise(d, r), 'bp', slide(1700, 500, 0.06), 0.8), decay(0.07)), 4);
  const metal = clang(d, 205, [1, 1.47, 2.09, 2.83, 3.9], 0.16, r);
  const sparks = filt(grains(d, 16, r, { from: 0.05, f0: 3000, f1: 7000, tau0: 0.002, tau1: 0.006, fall: 3 }), 'hp', 2500);
  return done(drive(mix([punch, 1], [crunch, 0.6], [metal, 0.3], [sparks, 0.3]), 1.5), 0.92, 0.08);
};
// Thunder: a tearing crack and a roll that wanders off down the canyon.
const thunder: Make = (seed) => {
  const r = rng(seed), d = 4.0;
  const roll = amp(times(filt(noise(d, r, 'brown'), 'lp', slide(520, 90, 0.9), 0.7), amp(wobble(d, 3.2, r), (t) => 0.35 + 0.65 * Math.exp(-t / 1.3))), pluck(0.03, 1.5));
  const sub = amp(osc(d, slide(58, 30, 0.6)), pluck(0.03, 1.1));
  const claps = filt(grains(d, 9, r, { from: 0.05, f0: 200, f1: 700, tau0: 0.03, tau1: 0.09, fall: 2.5 }), 'lp', 900);
  return done(drive(mix([roll, 1], [sub, 0.6], [claps, 0.8]), 1.6), 0.92, 0.6);
};
const crack: Make = (seed) => {
  const r = rng(seed), d = 0.5;
  const tear = filt(grains(d, 26, r, { from: 0, f0: 1800, f1: 6500, tau0: 0.002, tau1: 0.012, fall: 3.2 }), 'hp', 900);
  const snap = amp(filt(noise(0.2, r), 'hp', 900), decay(0.02));
  return done(mix([tear, 1], [snap, 0.9]), 0.92, 0.06);
};

// ---- enemies ------------------------------------------------------------------------------------
// A fighter sweeping in: the pitch falls as it goes by.
const swoop: Make = (seed) => {
  const r = rng(seed), d = 1.0, peak = 0.42;
  const bend = (t: number) => 1.16 - 0.3 / (1 + Math.exp(-(t - peak) * 14));
  const jet = amp(filt(noise(d, r, 'pink'), 'bp', (t) => 1500 * bend(t), 1.1), hump(d, 1.8));
  const tone = amp(filt(osc(d, (t) => 230 * bend(t), 'saw'), 'lp', 1600), hump(d, 2.4));
  const tone2 = amp(osc(d, (t) => 347 * bend(t), 'saw'), hump(d, 2.6));
  return done(drive(mix([jet, 1], [tone, 0.3], [tone2, 0.14]), 1.4), 0.8, 0.1);
};
// Guns coming to bear: a servo snaps round and a capacitor climbs.
const posture: Make = (seed) => {
  const r = rng(seed), d = 0.3;
  const servo = amp(filt(osc(d, line(260, 640, 0.16), 'saw'), 'bp', line(900, 2400, 0.16), 2.5), hump(0.2, 0.6));
  const charge = amp(osc(d, line(900, 1900, 0.24)), hump(0.28, 1.5));
  const click = amp(filt(noise(0.03, r), 'hp', 2800), decay(0.003));
  return done(mix([servo, 0.7], [charge, 0.22], [click, 0.6, 0.19]), 0.75, 0.03);
};
// A burning wreck going down: the long falling whine.
const spiral: Make = (seed) => {
  const r = rng(seed), d = 2.0;
  const vib = (t: number) => 1 + 0.035 * Math.sin(t * 6.283 * (7 + t * 3));
  const whine = amp(osc(d, (t) => (1500 - 520 * t) * vib(t), 'saw'), 1);
  const voice = amp(filt(whine, 'bp', (t) => 1700 - 500 * t, 2.2), hump(d, 0.5));
  const fire = amp(times(filt(noise(d, r, 'brown'), 'bp', 420, 0.8), wobble(d, 17, r)), hump(d, 0.4));
  const sputter = filt(grains(d, 22, r, { from: 0.05, f0: 300, f1: 1400, tau0: 0.008, tau1: 0.03, fall: 0.4 }), 'lp', 2400);
  return done(mix([voice, 0.5], [fire, 0.8], [sputter, 0.5]), 0.8, 0.2);
};

// ---- the Scrap-Hauler -----------------------------------------------------------------------
// A furnace with a throat: growl, rattle and breath.
const roar: Make = (seed) => {
  const r = rng(seed), d = 2.0;
  const wob = wobble(d, 5, r);
  const cord = mix([osc(d, (t) => 58 + 26 * wob[Math.min(wob.length - 1, Math.floor(t * SR))] + 20 * Math.exp(-t / 0.2), 'saw'), 1], [osc(d, 31, 'sq'), 0.5]);
  const rough = times(cord, osc(d, 27 + r() * 6)); // the rattle in the growl
  const src = drive(mix([cord, 0.6], [rough, 0.5]), 3);
  const throat = mix([filt(src, 'bp', slide(300, 210, 0.5), 3), 1], [filt(src, 'bp', slide(820, 600, 0.6), 4), 0.7], [filt(src, 'bp', 1700, 5), 0.3], [filt(src, 'lp', 130), 0.9]);
  const breath = amp(times(filt(noise(d, r), 'bp', slide(1500, 600, 0.7), 0.8), wobble(d, 30, r)), 0.5);
  const env = (t: number) => Math.min(1, t / 0.14) * (t < 1.0 ? 1 : Math.exp(-(t - 1.0) / 0.3));
  return done(drive(amp(mix([throat, 1], [breath, 0.35]), env), 2.2), 0.95, 0.2);
};
// A grinder arm coming down: tonnes of steel on rock.
const slam: Make = (seed) => {
  const r = rng(seed), d = 1.6;
  const sub = amp(osc(d, slide(86, 25, 0.1)), pluck(0.004, 0.4));
  const hitn = drive(amp(filt(noise(d, r, 'brown'), 'lp', slide(2400, 120, 0.08)), pluck(0.003, 0.2)), 3);
  const steel = clang(d, 92, [1, 1.47, 2.09, 2.56, 3.17, 4.2, 5.4], 0.55, r);
  const rock = filt(grains(d, 34, r, { from: 0.05, f0: 500, f1: 3200, tau0: 0.004, tau1: 0.02, fall: 2.4 }), 'hp', 300);
  return done(drive(mix([sub, 1.1], [hitn, 0.9], [steel, 0.3], [rock, 0.4]), 1.6), 0.95, 0.2);
};
// Boulders going under the rig's feet (its treads, until 0.34).
const crush: Make = (seed) => {
  const r = rng(seed), d = 0.7;
  const rock = grains(d, 46, r, { from: 0, f0: 350, f1: 2800, tau0: 0.004, tau1: 0.03, fall: 1.6 });
  const thud = amp(filt(noise(d, r, 'brown'), 'lp', 260), pluck(0.01, 0.16));
  return done(drive(mix([rock, 1], [thud, 0.9]), 1.8), 0.85, 0.08);
};
// An arm rearing up on its hydraulics.
const servo: Make = (seed) => {
  const r = rng(seed), d = 0.95;
  const f = (t: number) => 120 + 190 * Math.min(1, t / 0.6);
  const whine = amp(filt(osc(d, f, 'saw'), 'bp', (t) => f(t) * 4.2, 5), (t) => Math.min(1, t / 0.08) * (t < 0.72 ? 1 : Math.exp(-(t - 0.72) / 0.04)));
  const hiss = amp(filt(noise(d, r), 'hp', 3600), (t) => (t < 0.7 ? 0.5 : Math.exp(-(t - 0.7) / 0.08)));
  const clunk = mix([amp(osc(0.2, slide(140, 60, 0.03)), decay(0.04)), 1], [clang(0.2, 330, [1, 1.59, 2.71], 0.05, r), 0.3]);
  return done(mix([whine, 0.6], [hiss, 0.14], [clunk, 0.9, 0.73]), 0.8, 0.04);
};
// Guns charging: a climbing whine with a shudder in it.
const charge: Make = (seed) => {
  const r = rng(seed), d = 0.85;
  const f = (t: number) => 140 * Math.pow(9, Math.min(1, t / 0.8));
  const whine = mix([osc(d, f, 'saw'), 0.5], [osc(d, (t) => f(t) * 1.503), 0.5]);
  const trem = (t: number) => (0.6 + 0.4 * Math.sin(t * 6.283 * (22 + t * 40))) * Math.pow(Math.min(1, t / 0.8), 1.4);
  const air = amp(filt(noise(d, r), 'bp', (t) => f(t) * 3, 2), (t) => t / d);
  return done(mix([amp(filt(whine, 'lp', (t) => f(t) * 5), trem), 1], [air, 0.3]), 0.75, 0.03);
};
// One blast of the klaxon.
const klaxon: Make = () => {
  const d = 0.5, f = (t: number) => 300 + 150 * Math.min(1, t / 0.33) - (t > 0.36 ? 900 * (t - 0.36) : 0);
  const horn = mix([osc(d, f, 'saw'), 0.5], [osc(d, (t) => f(t) * 1.5, 'saw'), 0.35], [osc(d, (t) => f(t) * 0.5, 'sq'), 0.3]);
  return done(drive(amp(filt(horn, 'lp', 1900, 1.5), hump(d, 0.35)), 2.5), 0.75, 0.04);
};
// Fire breath: a furnace door opening.
const breath: Make = (seed) => {
  const r = rng(seed), d = 1.5;
  const fire = amp(times(filt(noise(d, r, 'brown'), 'lp', slide(900, 2600, 0.3), 0.8), wobble(d, 38, r)), (t) => Math.min(1, t / 0.12) * (t < 1.05 ? 1 : Math.exp(-(t - 1.05) / 0.14)));
  const hiss = amp(filt(noise(d, r), 'bp', 3200, 1), (t) => Math.min(1, t / 0.2) * (t < 1.05 ? 0.6 : 0.6 * Math.exp(-(t - 1.05) / 0.1)));
  const low = amp(osc(d, 52), (t) => Math.min(1, t / 0.2) * (t < 1.0 ? 1 : Math.exp(-(t - 1.0) / 0.2)));
  return done(drive(mix([fire, 1], [hiss, 0.25], [low, 0.4]), 1.8), 0.9, 0.1);
};

// ---- the ship ---------------------------------------------------------------------------------
// Afterburner lighting.
const boostStart: Make = (seed) => {
  const r = rng(seed), d = 1.0;
  const whump = amp(osc(d, slide(96, 40, 0.1)), pluck(0.006, 0.2));
  const light = amp(filt(noise(d, r), 'bp', (t) => 320 + 2300 * Math.min(1, t / 0.4), 0.9), pluck(0.06, 0.34));
  const tear = amp(times(filt(noise(d, r, 'brown'), 'lp', 900), wobble(d, 40, r)), pluck(0.03, 0.3));
  return done(drive(mix([whump, 1], [light, 0.6], [tear, 0.6]), 1.6), 0.85, 0.1);
};
// Barrel roll: air torn by the wings.
const roll: Make = (seed) => {
  const r = rng(seed), d = 0.55;
  const air = amp(filt(noise(d, r, 'pink'), 'bp', (t) => 500 + 1700 * Math.sin((Math.PI * t) / d), 1.3), hump(d, 1.4));
  const edge = amp(filt(noise(d, r), 'bp', (t) => 2400 + 2400 * Math.sin((Math.PI * t) / d), 3), hump(d, 2.5));
  return done(mix([air, 1], [edge, 0.25]), 0.8, 0.06);
};

// ---- cockpit and menus --------------------------------------------------------------------------
const tone = (d: number, f: number, soft = 0.004): Buf => amp(mix([osc(d, f), 1], [osc(d, f * 2), 0.12]), (t) => Math.min(1, t / soft) * Math.min(1, (d - t) / 0.012));
const bellNote = (d: number, f: number, tau: number): Buf => amp(mix([fm(d, f, 3.5, decay(tau * 0.5)), 0.7], [osc(d, f), 0.5], [osc(d, f * 2.01), 0.15]), pluck(0.002, tau));
const seq = (notes: [number, number][], d: number, tau: number, tail = 0.4): Buf => {
  const last = notes[notes.length - 1][1];
  return mix(...notes.map(([f, t0]) => [bellNote(Math.min(d, last - t0 + tail), f, tau), 1, t0] as [Buf, number, number]));
};
const lockTick: Make = () => done(tone(0.035, 1500), 0.5, 0.004);
const lockOn: Make = () => done(mix([tone(0.07, 1500), 1], [tone(0.14, 2100), 1, 0.08]), 0.6, 0.004);
const beep: Make = () => done(tone(0.11, 880), 0.6, 0.004);
const buzz: Make = () => done(amp(filt(osc(0.13, 300, 'sq'), 'lp', 1500), hump(0.13, 0.3)), 0.55, 0.004);
const deny: Make = () => done(mix([amp(filt(osc(0.09, 170, 'sq'), 'lp', 1100), hump(0.09, 0.3)), 1], [amp(filt(osc(0.12, 128, 'sq'), 'lp', 1100), hump(0.12, 0.3)), 1, 0.11]), 0.6, 0.004);
const menu: Make = (seed) => { const r = rng(seed); return done(mix([amp(osc(0.05, 900), decay(0.012)), 1], [amp(filt(noise(0.02, r), 'hp', 3000), decay(0.002)), 0.3]), 0.45, 0.004); };
// Menu confirm: a chime. Three small bells a fifth and an octave apart, struck one after another and left to ring.
const select: Make = () => done(mix([bellNote(1.0, 1319, 0.3), 1], [bellNote(0.95, 1976, 0.34), 0.8, 0.085], [bellNote(0.8, 2637, 0.22), 0.3, 0.17]), 0.55, 0.15);
const bell: Make = () => done(mix([bellNote(0.7, 880, 0.16), 1], [bellNote(0.7, 1320, 0.1), 0.4, 0.05]), 0.7, 0.05);
const pickup: Make = (seed) => { const r = rng(seed); return done(mix([seq([[784, 0], [1047, 0.055], [1319, 0.11], [1568, 0.165]], 0.5, 0.1), 1], [filt(grains(0.5, 14, r, { from: 0.05, f0: 5000, f1: 9000, tau0: 0.002, tau1: 0.005, fall: 2 }), 'hp', 4000), 0.12]), 0.7, 0.05); };
const clear: Make = () => done(seq([[523, 0], [659, 0.1], [784, 0.2], [1047, 0.3]], 0.9, 0.22, 0.8), 0.65, 0.1);
const brass = (d: number, f: number): Buf => amp(filt(mix([osc(d, f, 'saw'), 0.6], [osc(d, f * 1.005, 'saw'), 0.4], [osc(d, f * 0.5, 'sq'), 0.25]), 'lp', (t) => f * (2 + 4 * Math.min(1, t / 0.05)), 1.2), (t) => Math.min(1, t / 0.02) * Math.min(1, (d - t) / 0.06));
const win: Make = () => done(mix(...([[523, 0, 0.14], [659, 0.14, 0.14], [784, 0.28, 0.14], [1047, 0.42, 0.3], [784, 0.72, 0.14], [1047, 0.86, 0.7]] as [number, number, number][]).map(([f, t0, d]) => [mix([brass(d, f), 1], [brass(d, f * 0.5), 0.5]), 1, t0] as [Buf, number, number])), 0.7, 0.1);
const lose: Make = () => done(mix(...([[392, 0], [330, 0.24], [262, 0.48], [196, 0.72]] as [number, number][]).map(([f, t0], i) => [brass(i === 3 ? 0.9 : 0.26, f * 0.5), 1, t0] as [Buf, number, number])), 0.7, 0.2);
// Radio channel opening: a click, a breath of static, two pips.
const radio: Make = (seed) => {
  const r = rng(seed), d = 0.3;
  const stat = amp(filt(noise(d, r), 'bp', 2300, 1.6), (t) => (t < 0.12 ? 1 : 0));
  const click = amp(filt(noise(0.02, r), 'hp', 1500), decay(0.002));
  return done(mix([stat, 0.4], [click, 1], [click, 0.8, 0.12], [tone(0.05, 1180), 0.5, 0.14], [tone(0.07, 1560), 0.5, 0.2]), 0.55, 0.01);
};

// ---- music for the mission intro -----------------------------------------------------------------
// A slow pad: detuned saws under a filter that opens, in and out over a second.
const pad = (d: number, notes: number[], cut: number, att = 1.2): Buf => amp(
  filt(mix(...notes.flatMap((f) => [[osc(d, f, 'saw'), 0.5], [osc(d, f * 1.006, 'saw'), 0.4], [osc(d, f * 0.5, 'tri'), 0.35]] as [Buf, number][])), 'lp', (t) => cut * (0.5 + 0.5 * Math.min(1, t / (d * 0.6))), 0.9),
  (t) => Math.min(1, t / att) * Math.min(1, (d - t) / att));
const drum = (r: () => number, big = 1): Buf => mix(
  [amp(osc(0.7, slide(120 * big, 42, 0.07)), pluck(0.004, 0.2)), 1],
  [amp(filt(noise(0.3, r), 'lp', slide(1800, 240, 0.05)), decay(0.05)), 0.5]);
// The map and the briefing: a low drone, four slow chords in D minor, a far-off signal, a heartbeat.
const themeA: Make = (seed) => {
  const r = rng(seed), d = 23;
  const drone = amp(mix([filt(osc(d, 73.42, 'saw'), 'lp', (t) => 150 + 90 * Math.sin(t * 0.5), 0.8), 0.7], [osc(d, 36.71), 0.6], [osc(d, 73.9, 'tri'), 0.3]), hump(d, 0.4));
  const chords: number[][] = [[146.83, 174.61, 220], [116.54, 146.83, 174.61], [98, 116.54, 146.83], [110, 138.59, 164.81]];
  const pads = mix(...chords.map((c, i) => [pad(6.4, c, 900 + i * 120), 1, 0.8 + i * 5.4] as [Buf, number, number]));
  const pings = comb(mix(...([[880, 2.2], [1174.66, 6.8], [1046.5, 11.6], [932.33, 14.2], [880, 17.6], [1174.66, 19.4]] as [number, number][]).map(([f, t0]) => [bellNote(2.6, f, 0.7), 1, t0] as [Buf, number, number])), 0.34, 0.5, 0.45);
  const beat = mix(...Array.from({ length: 8 }, (_, i) => [drum(r, 0.7), 1, 1.4 + i * 2.7] as [Buf, number, number]));
  return done(mix([drone, 0.8], [pads, 0.55], [pings, 0.16], [beat, 0.5]), 0.72, 1.4);
};
// The fly-over: drums, a driving low string figure and a brass line over five bars, rising.
const themeB: Make = (seed) => {
  const r = rng(seed), b = 0.625;
  const hits: [Buf, number, number][] = [];
  for (let bar = 0; bar < 5; bar++) for (const q of [0, 1.5, 2, 3, 3.5]) hits.push([drum(r, q === 0 ? 1.15 : 0.9), q === 0 ? 1 : 0.7, (bar * 4 + q) * b]);
  for (let i = 0; i < 8; i++) hits.push([drum(r, 1), 0.45 + i * 0.08, (20 + i * 0.25) * b]); // the roll into the title
  const roots = [146.83, 116.54, 174.61, 130.81, 146.83];
  const stab = (f: number): Buf => amp(filt(mix([osc(0.22, f, 'saw'), 0.6], [osc(0.22, f * 1.5, 'saw'), 0.3]), 'lp', 1500, 1.1), pluck(0.004, 0.07));
  const strings: [Buf, number, number][] = [];
  for (let bar = 0; bar < 5; bar++) for (let e = 0; e < 8; e++) strings.push([stab(roots[bar] * (e % 4 === 3 ? 1.5 : 1)), e % 2 ? 0.6 : 1, (bar * 4 + e * 0.5) * b]);
  const tune: [number, number, number][] = [
    [293.66, 0, 2], [349.23, 2, 1], [440, 3, 1], [466.16, 4, 2], [440, 6, 1], [349.23, 7, 1],
    [440, 8, 2], [523.25, 10, 2], [392, 12, 2], [329.63, 14, 1], [392, 15, 1], [587.33, 16, 5.6],
  ];
  const horn = mix(...tune.map(([f, at, len]) => [mix([brass(len * b - 0.03, f), 1], [brass(len * b - 0.03, f * 0.5), 0.6]), 1, at * b] as [Buf, number, number]));
  const chords: number[][] = [[146.83, 174.61, 220], [116.54, 146.83, 174.61], [87.31, 110, 130.81], [130.81, 164.81, 196], [146.83, 220, 293.66]];
  const pads = mix(...chords.map((c, i) => [pad(i === 4 ? 4.2 : 3.0, c, 1300, 0.35), 1, i * 4 * b] as [Buf, number, number]));
  const rise = amp(filt(noise(1.6, r), 'bp', line(700, 5200, 1.6), 1.2), line(0, 1, 1.6));
  return done(mix([mix(...hits), 0.85], [mix(...strings), 0.3], [horn, 0.42], [pads, 0.4], [rise, 0.25, 20 * b - 0.2]), 0.75, 0.4);
};
// The mission card: one blow, a held chord and a bell on top.
const titleHit: Make = (seed) => {
  const r = rng(seed), d = 4.6;
  const boom = amp(osc(2.8, slide(96, 33, 0.28)), pluck(0.004, 0.95));
  const crash = amp(filt(noise(2.6, r), 'hp', 2300), decay(0.55));
  const chord = amp(mix(...[146.83, 220, 293.66, 369.99, 440].map((f, i) => [brass(d - 0.6, f), i === 4 ? 0.6 : 1] as [Buf, number])), (t) => Math.exp(-t / 1.9));
  return done(mix([boom, 1], [crash, 0.22], [chord, 0.34, 0.01], [bellNote(3, 1174.66, 1.1), 0.2, 0.02], [drum(r, 1.2), 0.9]), 0.86, 1.2);
};
// A cut from one shot to the next: air going by.
const sweep: Make = (seed) => { const r = rng(seed), d = 0.9; return done(amp(filt(noise(d, r), 'bp', (t) => 320 + 2300 * Math.sin((Math.PI * t) / d), 1.1), hump(d, 1.4)), 0.5, 0.1); };
// One letter of the briefing arriving on the screen.
const type: Make = (seed) => { const r = rng(seed); return done(mix([amp(filt(noise(0.03, r), 'bp', 3100, 2.5), decay(0.004)), 1], [amp(osc(0.03, 1900), decay(0.006)), 0.3]), 0.5, 0.005); };

// Looping beds for the engines and the wind.
const bedWhite: Make = (seed) => noise(2, rng(seed));
const bedBrown: Make = (seed) => norm(noise(2.5, rng(seed), 'brown'), 0.8);
const bedPink: Make = (seed) => norm(noise(2.5, rng(seed), 'pink'), 0.8);

// name -> [maker, how many different takes]. UI first so that the menu answers at once.
export const RECIPES: Record<string, [Make, number]> = {
  menu: [menu, 1], select: [select, 1], bedWhite: [bedWhite, 1], bedBrown: [bedBrown, 1], bedPink: [bedPink, 1],
  laser: [laser, 4], heavy: [heavy, 3], hit: [hit, 4], explosion: [explosion, 4], enemyLaser: [enemyLaser, 3],
  hurt: [hurt, 2], roll: [roll, 2], boostStart: [boostStart, 1], missile: [missile, 2], lockTick: [lockTick, 1], lockOn: [lockOn, 1],
  pickup: [pickup, 1], bell: [bell, 1], posture: [posture, 2], swoop: [swoop, 3], impact: [impact, 3], clank: [clank, 2], deflect: [deflect, 3],
  shield: [shield, 2], charged: [charged, 1], blast: [blast, 2], radio: [radio, 1], beep: [beep, 1], buzz: [buzz, 1], deny: [deny, 1],
  bigExplosion: [bigExplosion, 3], spiral: [spiral, 2], bombAway: [bombAway, 1], bomb: [bomb, 1], clear: [clear, 1],
  thunder: [thunder, 2], crack: [crack, 2], klaxon: [klaxon, 1], roar: [roar, 2], slam: [slam, 2], crush: [crush, 2], servo: [servo, 1], charge: [charge, 1], breath: [breath, 1],
  win: [win, 1], lose: [lose, 1], sweep: [sweep, 1], type: [type, 2],
  // the music is long, so it is built last
  titleHit: [titleHit, 1], themeB: [themeB, 1], themeA: [themeA, 1],
  // one loop for each world and one for the arena (src/audio/music.ts); the first world's comes first
  tuneKoran: [tuneKoran, 1], tuneBoss: [tuneBoss, 1], tuneVelta: [tuneVelta, 1], tuneDraxis: [tuneDraxis, 1], tuneNexus: [tuneNexus, 1], tuneLyria: [tuneLyria, 1],
};
export const ORDER = Object.keys(RECIPES);
export function render(name: string, take: number): Buf { const [make] = RECIPES[name]; let h = 7; for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0; return make(h + take * 1013); }
export { SR };
