import { SEAT } from './camera';
import * as THREE from 'three';
import { ARENA, ARENA_WAVES, ArmId, BOMBAIM, CHAIN, FIGHT, LEADER, MOD, MULTI, PLAYER, POWER, ENTRY, FIRE, FLOOR, TORPEDO, TUNE, WEAPON, WINDOW } from '../config';
import { C } from '../palette';
import { Audio } from '../audio';
import { nero } from '../entities/models';
import { Fit, GUN_MUZZLE, Paint, RACK, SUNLANCE_SCALE, SunlanceRig, buildSunlance, turntableModel } from '../entities/sunlance';
import { ShipLook } from './shiplook';
import { Arms } from './arms';
import { PickupKind, PICKUP_INFO, pickupModel } from '../entities/pickups';
import { ROOM, far, ins } from '../level/far';
import { MOMENTS, RADIO } from '../story';
import { Wingman } from './wingman';
import { Levels, level } from './upgrades';
import { AABB, CHECKPOINT, EnemyKind, LevelDef, LevelId, START, STORM, TRIG_Z, WARP_Z, Wave, ZONE_Z } from '../level/level';
import { KORAN, LEVELS, SCENES } from '../level/levels';
import { KoranCombat } from './koranCombat';
import { KoranLife } from '../level/koranLife';
import { Scenery } from '../level/scene';
import { LANE, PILLARS, routeAt, setTerrain } from '../level/terrain';
import { ARENAS, TURRET_SPOTS } from '../level/arenas';
import { Arena } from './arena';
import { Ambient } from './ambient';
import { BLUE, BoltRenderer, PLASMA, Particles } from '../render/effects';
import { setTheme, shared, voxMaterial } from '../render/materials';
import { Boss, makeBoss } from './bosses';
import { Briefing, Phase } from './briefing';
import { Enemy, Entry, EntryHow } from './enemies';
import { Flight, RailPoint } from './flight';
import { Fx } from './fx';
import { Controls } from './input';
import { Powers } from './powers';
import { Props } from './props';
import { Arm, Bolt, BoltOpt, D2R, Missile, Target, clamp, rand, turnToward } from './types';

export interface Encounter { zone: number; trigZ: number; endZ: number; label: string; active: boolean; cleared: boolean; enemies: Enemy[]; spawned: boolean; wave: number; gapT: number }
// Waves on the rails come from the level's table, per area: where along the route each one
// arrives (the next also comes early once the one before is destroyed), what is in it, and which
// unit a shield drone covers.
// Nothing that flies in ever leaves: it holds in front of the ship until it is shot down. So a
// wave waits its turn while the sky is full, and none arrives once the checkpoint is passed.
export const FORMATION_MAX = 8, LAST_WAVE_Z = far(5250);
const ENEMY_BOLT_LIFE = 4.2; // long enough for a slow shot to cross the gap on the rails
const SLOTS: [number, number, number][] = [[-0.34, 12, 0], [0.34, 18, 12], [0, 34, 26], [-0.68, 28, 18], [0.68, 6, 22], [-0.16, -10, 34], [0.5, 38, 40], [-0.52, -6, 44], [0.2, -16, 30], [0.84, 30, 50], [-0.86, 8, 52]];
export interface Pickup { kind: PickupKind; pos: THREE.Vector3; mesh: THREE.Mesh; active: boolean; t: number; hidden: boolean }
const sstep = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// sent: how many enemies the mission has put in front of the ship; ally: 1 the wingman was saved, -1 lost, 0 not met
export interface Stats { kills: number; sent: number; time: number; damage: number; objectives: number; shots: number; hits: number; retries: number; score: number; ally: number; fight: number; chain?: number; bestChain?: number; leaders?: number; scenery?: number }

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), nrm = new THREE.Vector3();
const vh = new THREE.Vector3(), vb = new THREE.Vector3(); // 0.25: where a hit landed, kept clear of the working vectors
const UPV = new THREE.Vector3(0, 1, 0);
const PROBES = [new THREE.Vector3(0, -0.4, 9), new THREE.Vector3(0, 0, -6), new THREE.Vector3(6, -0.3, -4), new THREE.Vector3(-6, -0.3, -4), new THREE.Vector3(0, -1.4, 0)];
const PAD_REST = 5.1; // the ship's middle above the pad when it stands on its gear (0.24: it stood 4.6 on its belly)
const FOG_CLEAR = new THREE.Color(C.sandHi), FOG_STORM = new THREE.Color(C.desert2); // set from the level's theme
const MENU_LIGHT = 2.5; // the menu camera stands on this bearing from the pad

export class World {
  scene = new THREE.Scene();
  def: LevelDef = KORAN;
  level!: Scenery;
  combat: KoranCombat | null = null;
  life: KoranLife | null = null;
  onPalette: (p: number[]) => void = () => {}; // the renderer swaps its palette when the world changes
  flight = new Flight();
  rig: SunlanceRig = buildSunlance();
  wing = new Wingman(this);
  particles = new Particles(2600);
  boltR = new BoltRenderer(700);
  fx: Fx;
  amb: Ambient; // 0.23: weather, the far battle, and what blasts leave on the ground
  look: ShipLook; // 0.24: the ship ideas S1 to S10 (looks only)
  arms: Arms; // 0.25: the second weapon, the burning patch, drone guard, hit feel and weapon ranks
  // 0.25: what the hangar has fitted (W6, W7), whether a kill freezes the picture for a moment (W1), and the weapon whose hit is being worked out (W10)
  fit = { gun: 0, alt: 0 }; hitStop = true; arm: ArmId | null = null;
  torpT = 0; torpReady = false; torps = 0; // W4: seconds the lock has been held on one target, and torpedoes fired
  want = { art: 0, marks: 0, bosses: 0 }; // 0.24 (S9): nose art, kill marks and boss marks, from the saved campaign
  boss!: Boss;
  arena!: Arena; // the boss arena's cover, devices and changing ground (0.19)
  pw!: Powers;
  enemies: Enemy[] = [];
  targets: Target[] = [];
  bolts: Bolt[] = [];
  missiles: Missile[] = [];
  encounters: Encounter[] = [];
  neroMesh: THREE.Mesh;

  hp = PLAYER.hp; playerAlive = true; god = false; freezePlayer = false;
  hitCd = 0; hurtFlash = 0; deadT = 0;
  time = 0; stats: Stats = { kills: 0, sent: 0, time: 0, damage: 0, objectives: 0, shots: 0, hits: 0, retries: 0, score: 0, ally: 0, fight: 0 };
  // 0.20: how the boss fight is going: seconds, damage taken this phase, phases ended and ended clean, parts shot away, shots sent back, and the bonus paid
  fight = { on: false, t: 0, hurt: 0, phases: 0, clean: 0, parts: 0, returned: 0, bonus: 0 };
  // 0.22 (C1): the kill chain. n kills in a row, the multiplier they have earned, seconds left to make the next, the best
  // multiplier of the mission, the sum of the multipliers every kill was made at, and what the chain has added to the score.
  chain = { n: 0, mult: 1, t: 0, best: 1, sum: 0, kills: 0, bonus: 0, pop: 0, lost: 0 };
  private partsSeen = 0;
  // 0.22 (C3): targets marked for a volley while LOCK is held, and the one being marked now
  marks: Target[] = []; markCand: Target | null = null; markT = 0; volleys = 0; private lockHeld = false; private markTick = 0;
  // 0.22 (C5): scenery beside the run that can be set off
  props!: Props;
  private leaderHints = 0;
  private supplies: [PickupKind, number, number, number][] = []; // 0.20: what will be dropped into the arena, a piece at each part of the fight
  up: Levels = {}; // the ship's upgrades (set before a mission starts)
  get missileCool(): number { return WEAPON.missileCooldown * (1 - 0.15 * level(this.up, 'racks')); }
  zone = 0; checkpoint = false; complete = false; completeT = -1; failed = false;
  storm = 0;
  // weapons
  missileCd = 0; missileSide = 1;
  // enemy fire on the rails is shared out: the gap between volleys, and between drone missiles
  volleyT = 0; volleyGap = 0.85; missileGapT = 0;
  difficulty = 1; // 0 easy, 1 normal, 2 hard: how much a hit costs and how often the enemy fires
  get fireScale(): number { return ([1.3, 1, 0.78][this.difficulty] ?? 1) * FIRE.pace; }
  lockTarget: Target | null = null; lockProgress = 0; locked = false; lockLost = 0; lockTick = 0;
  // messages
  bannerTitle = ''; bannerSub = ''; bannerT = 0;
  notice = ''; noticeT = 0; noticeCol = C.amber;
  rolls = 0; deflects = 0; rollHintT = 0; private rollHints = 0; // barrel rolls flown, and the reminder for pilots who have not found them
  warn = ''; // persistent warning this frame
  outside = false; noBounds = false; private arenaArmed = false; private outT = 0;
  private coverGrace = 0; // the automatic turn back carries the ship clear of any cover in its way
  // power-ups
  pickups: Pickup[] = [];
  missileLevel = 1; bombs = WEAPON.bombStart;
  private saved = { missileLevel: 1, bombs: WEAPON.bombStart };
  bomb = { active: false, pos: new THREE.Vector3(), dir: new THREE.Vector3(), speed: 0, life: 0, held: 0, hold: false, mark: new THREE.Vector3() }; // 0.25 (W5): held: seconds the throw has been stretched; mark: where it will go off
  flashT = 0; // plasma flash
  got: { kind: PickupKind; t: number } = { kind: 'bomb', t: 0 }; // the pick-up just collected (HUD icon)
  private pickupMat = voxMaterial({ unlit: true, fogAmt: 0.5 });
  private pickupGeo: Record<string, THREE.BufferGeometry> = {};
  private trailL = new THREE.Vector3(); private trailR = new THREE.Vector3(); trailInit = false;
  private dustT = 0; private wasBoost = false; private msgZone = -1;
  // the ship's looks
  private noseVis = 0; private sweepVis = 0; private flameLen = 1; boostFlare = 0;
  private headYaw = 0; private headPitch = 0;
  private tipL = new THREE.Vector3(); private tipR = new THREE.Vector3(); private tipInit = false;
  // menu turntable, launch from the pad, victory lap
  turntable: THREE.Mesh; private turn = 0.6;
  launch: { t: number; dur: number } | null = null;
  seat: { t: number; dur: number } | null = null; // 0.34: the cockpit close-up that comes before the launch
  private lapT = 0;
  onShake: (a: number) => void = () => {};

  constructor(public audio: Audio) {
    this.scene.add(this.rig.root, this.particles.mesh, this.boltR.mesh);
    for (let i = 0; i < 200; i++) this.bolts.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, dmg: 0, owner: 0, col: 0, len: 1, wid: 1, active: false });
    for (let i = 0; i < 16; i++) this.missiles.push({ pos: new THREE.Vector3(), dir: new THREE.Vector3(), speed: 0, life: 0, dmg: 0, owner: 0, target: null, turn: 0, active: false, smokeT: 0, tracking: true, drop: 0 });
    this.build(KORAN);
    // Nero stands by the landing pad in the menu scene
    this.neroMesh = nero().mesh(voxMaterial({ ink: true }), 0.19);
    const pad = this.level.padPos;
    this.neroMesh.position.set(pad.x + Math.sin(2.92) * 12.5, pad.y + 2.45, pad.z + Math.cos(2.92) * 12.5); // just off the turntable, in front of the menu camera
    this.neroMesh.rotation.y = 2.5;
    this.scene.add(this.neroMesh);
    this.turntable = turntableModel().mesh(voxMaterial(), 0.62);
    this.turntable.position.set(pad.x, pad.y + 2.45, pad.z);
    this.scene.add(this.turntable);
    this.flight.rail = (z) => this.railAt(z);
    this.pw = new Powers(this);
    this.fx = new Fx(this);
    this.amb = new Ambient(this); this.scene.add(this.amb.dull.mesh, this.amb.scarMesh);
    this.look = new ShipLook(this);
    this.arms = new Arms(this);
    this.particles.onBoom = (x, y, z, size, col) => { this.fx.boom(x, y, z, size, col); this.look.boom(x, y, z, size, col); this.life?.impact(x, y, z, size); };
    this.reset(false);
  }

  // ---- worlds ---------------------------------------------------------------------
  // Put up a world: its ground, scenery, colours and boss. Everything else (the ship, effects,
  // power-ups) is shared.
  private build(def: LevelDef): void {
    this.def = def;
    setTerrain(def.terrain, ARENAS[def.id].shape);
    const t = def.theme;
    setTheme(t);
    FOG_CLEAR.setHex(t.fog); FOG_STORM.setHex(t.fogStorm);
    shared.uStorm.value = 0; shared.uFogNear.value = t.fogNear; shared.uFogFar.value = t.fogFar; shared.uFogCol.value.copy(FOG_CLEAR);
    this.onPalette(t.palette);
    this.level = SCENES[def.id]!();
    this.combat = def.id === 'koran' ? new KoranCombat(this) : null;
    this.flight.agile = !!this.combat;
    if (this.combat) this.level.group.add(this.combat.fx.group);
    this.life = def.id === 'koran' ? new KoranLife(this) : null;
    if (this.life) this.level.group.add(this.life.group);
    this.scene.add(this.level.group);
    this.boss = makeBoss(def.id, this);
    this.scene.add(this.boss.group, this.boss.field, ...this.boss.extras);
    this.arena = new Arena(this, def.id);
    this.scene.add(this.arena.group);
    this.props = new Props(this, def.id);
    this.scene.add(this.props.group);
  }
  // Change world (nothing happens if it is the one already standing).
  loadLevel(id: LevelId): void {
    const def = LEVELS[id];
    if (!def || def === this.def) return;
    for (const e of this.enemies) this.scene.remove(e.group);
    this.enemies = []; this.targets.length = 0; this.lockTarget = null; this.locked = false;
    this.scene.remove(this.level.group, this.boss.group, this.boss.field, ...this.boss.extras, this.arena.group, this.props.group);
    this.combat?.fx.dispose(); this.life?.dispose(); this.level.dispose(); this.boss.dispose(); this.arena.dispose(); this.props.dispose();
    this.build(def);
    this.fx.snapGrade();
    this.storm = 0;
    this.reset(false);
  }

  ground(x: number, z: number): number { return this.level.terrain.heightAt(x, z); }
  // 0.23 (G4): the height of the mirror this world has under the ship, if it has one: Lyria's
  // meltwater and frozen lake, and the polished deck of the Nexus. `ter` says the ground itself shines.
  mirror(): { y: number; ter: boolean } | null {
    const id = this.def.id, z = this.flight.pos.z;
    if (id !== 'lyria' && id !== 'nexus') return null;
    if (this.rails) {
      if (id === 'lyria') return { y: routeAt(z + 60).floor - (this.def.terrain.channel?.depth ?? 8) * 0.55, ter: false };
      const r = routeAt(z + 90); return { y: this.ground(r.cx, z + 90), ter: true };
    }
    if (id === 'lyria') return { y: Math.max(this.ground(0, ARENA.cz - 430), this.arena.seaY), ter: true };
    return { y: this.ground(this.flight.pos.x * 0.5, ARENA.cz - 200), ter: true };
  }
  route(z: number) { return routeAt(z); }
  get rails(): boolean { return this.flight.mode === 'rail'; }
  get maxHp(): number { return this.pw.maxHp; }
  // The rail runs down the middle of the canyon, dropping in from above the rim at the start.
  // The window is how far the ship can move off it.
  railAt(z: number): RailPoint {
    const a = routeAt(z - 110), b = routeAt(z), c = routeAt(z + 110);
    const floor = Math.max(b.floor, (a.floor + 2 * b.floor + c.floor) / 4);
    return {
      x: (a.cx + 2 * b.cx + c.cx) / 4,
      y: floor + WINDOW.mid + 100 * (1 - sstep(0, 900, z)),
      hw: z < 600 ? LANE : clamp(Math.min(a.hw, b.hw, c.hw) - 40, 40, LANE),
      hh: WINDOW.hh,
    };
  }
  // The waves of each area as they are flown: the level's own, moved to where they lie now, and
  // the ones in the new stretches, which come at their places and never early.
  private waveCache: { def: LevelDef | null; list: Wave[][] } = { def: null, list: [] };
  get waveList(): Wave[][] {
    if (this.waveCache.def !== this.def) {
      const list = this.def.waves.map((ws) => ws.map((x) => ({ ...x, z: far(x.z) })));
      for (const [i, d, k, shield] of this.def.farWaves ?? []) list[i + 1].push({ z: ins(i, d), k, shield, hold: true });
      for (const l of list) l.sort((a, b) => a.z - b.z);
      this.waveCache = { def: this.def, list };
    }
    return this.waveCache.list;
  }
  encounterActive(i: number): boolean { return !!this.encounters[i] && this.encounters[i].active; }
  shake(a: number): void { this.onShake(a); }
  thunder(dist: number, pan = 0): void { this.audio.thunder(dist, pan); this.shake(dist < 300 ? 0.35 : 0.15); }
  banner(title: string, sub: string, t = 3.5): void { this.bannerTitle = title; this.bannerSub = sub; this.bannerT = t; }
  say(text: string, col: number = C.amber, t = 2.2): void { this.notice = text; this.noticeT = t; this.noticeCol = col; }
  // Radio message with a portrait. Lines are placeholder wording, not canon.
  // Where there is a recording the line is spoken too (src/audio/recorded.ts), and a line that
  // comes up while another is still being spoken waits its turn rather than cutting it off.
  radioWho = ''; radioLines: string[] = []; radioT = 0; private radioDone = new Set<string>();
  still: { key: string; age: number; left: number; enemy: boolean } | null = null; // 0.34: the story picture that is up on the flight screen
  radioAge = 0; radioTalk = 0; // 0.33: how long this message has been on, and how long it takes to say (the mouth moves for that long)
  private radioBusy = 0; private radioQ: { who: string; lines: string[]; t: number; age: number }[] = [];
  // A line on the radio. While one is being spoken the next waits its turn; one that cannot wait
  // (a wingman's call for help, the end of the mission) breaks in and is said at once.
  radio(id: string, who: string, lines: string[], t = 4.6, urgent = false): void {
    if (this.radioDone.has(id) || !this.playerAlive) return;
    this.radioDone.add(id);
    if (urgent) this.radioQ.length = 0;
    else if (this.radioBusy > 0) { if (this.radioQ.length < 3) this.radioQ.push({ who, lines, t, age: 0 }); return; }
    this.radioNow(who, lines, t);
  }
  private radioNow(who: string, lines: string[], t: number): void {
    const len = this.audio.say(who, lines);
    this.radioWho = who; this.radioLines = lines; this.radioT = Math.max(t, len + 0.4); this.radioBusy = len > 0 ? len + 0.3 : 0;
    this.radioAge = 0; this.radioTalk = len > 0 ? len : Math.min(Math.max(1, t - 0.8), 0.5 + lines.join(' ').length * 0.062);
    this.audio.radio();
    // 0.34: one of the things said at a set place on the way brings its picture up with it, and the wingman's answer keeps it up
    const list = MOMENTS[this.def.id] ?? [], mi = list.findIndex((m) => m.lines === lines || m.reply === lines);
    if (mi >= 0) {
      const key = this.def.id + mi, hold = this.radioT + 0.6;
      if (this.still && this.still.key === key && this.still.left > 0.3) this.still.left = Math.max(this.still.left, hold);
      else this.still = { key, age: 0, left: hold, enemy: list[mi].who === 'villain' };
    }
  }
  private radioTick(dt: number): void {
    this.radioT = Math.max(0, this.radioT - dt); this.radioBusy = Math.max(0, this.radioBusy - dt); this.radioAge += dt;
    if (this.still) { this.still.age += dt; this.still.left -= dt; if (this.still.left <= 0) this.still = null; }
    for (const q of this.radioQ) q.age += dt;
    while (this.radioQ.length && this.radioQ[0].age > 9) this.radioQ.shift(); // too late to be worth saying
    if (this.radioBusy <= 0 && this.radioQ.length) { const q = this.radioQ.shift()!; this.radioNow(q.who, q.lines, q.t); }
  }
  private radioOff(): void { this.radioT = 0; this.radioBusy = 0; this.radioQ.length = 0; this.still = null; this.audio.hush(); }

  // ---- set-up ---------------------------------------------------------------
  reset(fromCheckpoint: boolean): void {
    for (const e of this.enemies) this.scene.remove(e.group);
    this.enemies = [];
    for (const b of this.bolts) b.active = false;
    for (const m of this.missiles) m.active = false;
    this.particles.clear(); this.fx.reset(); this.amb.reset(); this.life?.reset(); this.combat?.reset(); this.arenaPart = -1;
    this.look.reset(); this.refit();
    const keep = fromCheckpoint && this.checkpoint;
    const labels = this.def.labels, trig = TRIG_Z, WAVES = this.waveList;
    const old = this.encounters;
    this.encounters = labels.map((label, i) => ({ zone: i, trigZ: trig[i], endZ: i === 4 ? far(5620) : (trig[i + 1] ?? 99999) - 60, label, active: false, cleared: keep && i < 5 ? !!old[i]?.cleared : false, enemies: [], spawned: false, wave: 0, gapT: 0 }));
    if (keep) {
      for (let i = 0; i < 5; i++) { this.encounters[i].active = true; this.encounters[i].spawned = true; this.encounters[i].wave = WAVES[i].length; }
      this.flight.resetRail(CHECKPOINT.z);
      this.stats.retries++;
      this.missileLevel = this.saved.missileLevel; this.bombs = Math.max(1, this.saved.bombs);
    } else {
      this.checkpoint = false;
      this.stats = { kills: 0, sent: 0, time: 0, damage: 0, objectives: 0, shots: 0, hits: 0, retries: 0, score: 0, ally: 0, fight: 0 };
      this.flight.resetRail(START.z);
      this.spawnStatic();
      this.missileLevel = 1; this.bombs = Math.min(WEAPON.bombMax, WEAPON.bombStart + level(this.up, 'bay'));
    }
    { const tk = level(this.up, 'tank'); this.flight.useK = 1 / (1 + 0.2 * tk); this.flight.regenK = 1 + 0.15 * tk; }
    if (!keep) { this.introSeen = false; this.rolls = 0; this.deflects = 0; this.rollHints = 0; }
    this.rollHintT = 0;
    this.neroMesh.visible = false; this.rig.head.visible = true; // aboard
    this.cine = null; this.launch = null; this.seat = null; if (this.brief) this.audio.music(null); this.brief = null; this.briefEnd = null; this.lapT = 0; this.tipInit = false; this.boostFlare = 0;
    this.arena.reset();
    this.boss.reset(keep && this.introSeen);
    Object.assign(this.fight, { on: false, t: 0, hurt: 0, phases: 0, clean: 0, parts: 0, returned: 0, bonus: 0 }); this.stats.fight = 0;
    this.pw.reset(keep, keep ? CHECKPOINT.z : -1e9);
    this.hp = this.pw.maxHp; this.playerAlive = true; this.failed = false; this.complete = false; this.completeT = -1;
    this.hitCd = 1; this.hurtFlash = 0; this.hurtDir.t = 0; this.deadT = 0; this.missileCd = 0;
    this.lockTarget = null; this.locked = false; this.lockProgress = 0;
    this.marks.length = 0; this.markCand = null; this.markT = 0; this.lockHeld = false; this.volleys = 0;
    this.arms.reset(keep); this.arms.alt = this.fit.alt; this.torpT = 0; this.torpReady = false; this.arm = null; if (!keep) this.torps = 0;
    Object.assign(this.chain, keep ? { n: 0, mult: 1, t: 0, pop: 0, lost: 0 } : { n: 0, mult: 1, t: 0, best: 1, sum: 0, kills: 0, bonus: 0, pop: 0, lost: 0 }); this.partsSeen = 0;
    if (!keep) this.leaderHints = 0;
    this.props.reset(keep ? CHECKPOINT.z : -1e9);
    this.bannerT = 0; this.noticeT = 0; this.msgZone = -1; this.trailInit = false;
    this.bomb.active = false; this.flashT = 0; this.got.t = 0; this.arenaArmed = false; this.outT = 0; this.noBounds = false; this.coverGrace = 0;
    this.spawnPickups(keep ? CHECKPOINT.z : -1e9);
    this.layFloorGuns(keep ? CHECKPOINT.z : -1e9); if (!keep) { this.floorUp = 0; this.floorCalls = 0; }
    this.radioOff(); if (!keep) this.radioDone.clear();
    this.audio.pack(this.def.id); this.audio.warm('tune' + this.def.id[0].toUpperCase() + this.def.id.slice(1)); this.audio.warm('tuneBoss'); // this world's voices and music, fetched ahead
    this.wing.reset();
    this.rig.root.visible = true;
    this.syncShip(0);
  }

  // The two fixed turrets are in place from the start. Everything that flies or drives arrives in waves.
  private spawnStatic(): void {
    const add = (e: Enemy) => { this.enemies.push(e); this.encounters[e.enc].enemies.push(e); this.scene.add(e.group); return e; };
    for (const t of this.level.turrets) { add(new Enemy('turret', t.enc, this)).place(t.pos.x, t.pos.y, t.pos.z); this.stats.sent++; }
  }

  // ---- 0.26: guns in the floor (FLOOR in config) -------------------------------------------------
  // Where each group will stand is worked out when the mission starts: on level ground, on the floor of
  // the canyon (not in the river or the lava, not on a rock, not against a building or another gun).
  floorGuns: { z: number; spots: [number, number][]; call: string; warned: boolean; up: boolean }[] = [];
  floorUp = 0; floorCalls = 0; // how many guns have come up, and how many groups have been called (tests)
  private layFloorGuns(fromZ: number): void {
    this.floorGuns = [];
    const n = FLOOR.groups[this.def.id] ?? 5, z0 = FLOOR.from, z1 = LAST_WAVE_Z - 200;
    for (let i = 0; i < n; i++) {
      const z = z0 + ((i + 0.5) / n) * (z1 - z0), pat = FLOOR.patterns[(i + this.def.id.length) % FLOOR.patterns.length];
      if (z < fromZ + FLOOR.warn) continue;
      const spots: [number, number][] = [];
      pat.forEach((k, j) => { const at = this.floorSpot(z + j * FLOOR.gap, k); if (at) spots.push(at); });
      if (!spots.length) continue;
      const mid = this.railAt(z).x, l = spots.some((q) => q[0] > mid + 30), r = spots.some((q) => q[0] < mid - 30); // +x is the left of the picture
      this.floorGuns.push({ z, spots, call: l && r ? (spots.length > 2 ? 'ahead' : 'both') : l ? 'left' : r ? 'right' : 'ahead', warned: false, up: false });
    }
  }
  private floorSpot(z: number, k: number): [number, number] | null {
    for (const dz of [0, 40, -40, 80, -80, 120, -120]) for (const dk of [0, 0.12, -0.12, 0.24, -0.24]) {
      const zz = z + dz, r = this.railAt(zz), x = r.x - clamp(k + dk, -0.8, 0.8) * r.hw, p = routeAt(zz), g = this.ground(x, zz);
      if (g < p.floor - 3 || g > p.floor + 18) continue;
      if ([[12, 0], [-12, 0], [0, 12], [0, -12]].some(([a, b]) => Math.abs(this.ground(x + a, zz + b) - g) > 7)) continue;
      if (this.level.solidAt(x, g + 10, zz, 24)) continue;
      if (this.level.turrets.some((t) => Math.hypot(t.pos.x - x, t.pos.z - zz) < 90)) continue;
      return [x, zz];
    }
    return null;
  }
  private floorTick(): void {
    if (!this.rails || !this.playerAlive) return;
    const z = this.flight.pos.z;
    for (let i = 0; i < this.floorGuns.length; i++) {
      const g = this.floorGuns[i];
      if (g.up) continue;
      if (z > g.z - 260) { g.up = g.warned = true; continue; } // already on top of them (a jump along the route): they stay down
      if (!g.warned && z > g.z - FLOOR.warn) {
        g.warned = true; this.floorCalls++;
        this.say('FLOOR GUNS AHEAD' + (g.call === 'left' ? ': LEFT' : g.call === 'right' ? ': RIGHT' : g.call === 'both' ? ': BOTH SIDES' : ''), C.red, 2.6);
        this.radioDone.delete('floor' + i); this.radio('floor' + i, this.wing.who, FLOOR.calls[g.call], 3.6);
      }
      if (z > g.z - FLOOR.rise) {
        g.up = true;
        for (const [x, zz] of g.spots) {
          const e = new Enemy('turret', clamp(this.zone, 0, 4), this), y = this.ground(x, zz);
          e.setSize(FLOOR.size); e.place(x, y, zz); e.floorGun(FLOOR.hp, FLOOR.fire);
          this.enemies.push(e); this.scene.add(e.group); this.stats.sent++; this.floorUp++;
          this.particles.explosion(x, y + 4, zz, 6, [this.def.theme.dust[0], this.def.theme.dust[1], C.pale]);
        }
      }
    }
  }

  // A wave arrives in front of the player: over the rim from the sides, down from above, up from
  // the canyon floor or along it. Each unit takes a free place in the formation.
  spawnWave(enc: Encounter, wave: Wave): void {
    const used = new Set(this.enemies.filter((e) => e.alive && e.slotI >= 0).map((e) => e.slotI));
    const free = (from = 0) => { for (let i = from; i < SLOTS.length; i++) if (!used.has(i)) { used.add(i); return i; } return SLOTS.length - 1; };
    const made: Enemy[] = [];
    const add = (kind: EnemyKind, i: number, slotI: number, sx: number, sy: number, row: number, entry: Entry, side: number, how?: EntryHow) => {
      const e = new Enemy(kind, enc.zone, this);
      e.slot = this.enemies.length; e.slots = wave.k.length;
      this.enemies.push(e); enc.enemies.push(e); this.scene.add(e.group); this.stats.sent++;
      // One fighter comes over the shoulder after the introductory patrol.
      e.flyby = !!this.combat && enc.zone > 0 && i === 0 && (kind === 'razorwing' || kind === 'drone' || kind === 'sandsting');
      e.beginRail(slotI, sx, sy, row, entry, side, how);
      e.enterT = -i * 0.22; // one after another, not all at once
      made.push(e);
      return e;
    };
    let skiffs = this.enemies.filter((e) => e.alive && e.kind === 'skiff').length; // any still out there keep their places
    // 0.26: the way in is drawn at random, for the whole wave or for each one in it, and so is the place each takes
    const same = Math.random() < ENTRY.same ? this.entryPick() : null;
    const place = () => { const open: number[] = []; for (let i = 0; i < SLOTS.length && open.length < 4; i++) if (!used.has(i)) open.push(i); const si = open.length ? open[Math.floor(Math.random() * open.length)] : SLOTS.length - 1; used.add(si); return si; };
    wave.k.forEach((kind, i) => {
      if (kind === 'skiff') { const sd = skiffs++ % 2 ? 1 : -1; add(kind, i, -1, sd * 0.42, 0, skiffs * 16, 'ground', sd); return; }
      if (kind === 'gunship' || kind === 'phase') { add(kind, i, -1, 0, kind === 'phase' ? 6 : 16, 0, 'top', 1); return; }
      const si = this.entryFixed ? free() : place(), [sx, sy, row] = SLOTS[si];
      if (this.entryFixed) { add(kind, i, si, sx, sy, row, kind === 'drone' ? 'rise' : kind === 'scythe' ? 'top' : 'side', sx === 0 ? (i % 2 ? 1 : -1) : Math.sign(sx)); return; }
      const [entry, how] = same ?? this.entryPick();
      const side = entry === 'arc' ? (Math.cos(how!.a) >= 0 ? 1 : -1) : sx === 0 ? (i % 2 ? 1 : -1) : Math.sign(sx);
      add(kind, i, si, clamp(sx + rand(-0.07, 0.07), -0.9, 0.9), sy * ROOM + rand(-6, 6), row, entry, side, how ? { ...how, a: how.a + rand(-0.12, 0.12) } : undefined);
    });
    if (wave.shield !== undefined) {
      const ward = made[wave.shield], big = ward.kind === 'gunship';
      const e = add('shielder', wave.shield, -1, ward.sx, ward.sy + (big ? 44 : 30), ward.row + 22, ward.entry, ward.eSide, { a: ward.inA, sweep: ward.inSweep, near: ward.inNear });
      e.ward = ward; ward.shieldedBy = e;
    }
    // 0.22 (C2): a wave of three or more fighters flies behind a leader
    const line = made.filter((e, i) => (e.kind === 'razorwing' || e.kind === 'sandsting' || e.kind === 'drone') && i !== wave.shield);
    if (line.length >= LEADER.min) {
      line[0].makeLeader(line.slice(1));
      if (this.playerAlive && this.leaderHints < 3) { this.leaderHints++; this.say('FLIGHT LEADER: SHOOT IT FIRST', C.yellow, 2.6); }
    }
    if (wave.k.includes('gunship') && this.playerAlive) { this.say(this.def.radio.heavyNote, C.red, 2.4); this.radio('gunship', 'nero', this.def.radio.heavy); }
    if (wave.k.includes('scythe')) this.radio('scythe', 'nero', RADIO.scythe);
    if (wave.k.includes('phase') && this.playerAlive) { this.say('PHASE HUNTER', C.red, 2.4); this.radio('phase', 'nero', RADIO.phase); }
  }
  // 0.26: one way in, drawn at random (ENTRY.share). An arc comes with where it starts and how far round it circles.
  entryFixed = false; // tests: every wave comes in the old way, each kind its own, and takes the first free places
  private entryPick(): [Entry, EntryHow | undefined] {
    const S = ENTRY.share, sgn = () => (Math.random() < 0.5 ? -1 : 1), near = rand(ENTRY.near[0], ENTRY.near[1]);
    let r = Math.random(), n = 0;
    while (n < S.length - 1 && r >= S[n]) r -= S[n++];
    if (n === 0) { const up = rand(-0.2, 0.6); return ['arc', { a: sgn() > 0 ? up : Math.PI - up, sweep: sgn() * rand(0.5, 1.3), near }]; }
    if (n === 1) return ['arc', { a: Math.PI / 2 + rand(-0.9, 0.9), sweep: sgn() * rand(0.6, 1.5), near }];
    if (n === 2) return ['arc', { a: -Math.PI / 2 + rand(-0.8, 0.8), sweep: sgn() * rand(0.4, 1), near }];
    return n === 5 ? ['side', undefined] : [n === 3 ? 'top' : 'rise', { a: 0, sweep: 0, near }];
  }
  // Bring on the next wave of an area now (tests).
  debugWave(zone: number): Enemy[] {
    const enc = this.encounters[zone], n = this.enemies.length;
    enc.active = true; enc.spawned = true;
    const WAVES = this.waveList;
    if (enc.wave < WAVES[zone].length) this.spawnWave(enc, WAVES[zone][enc.wave++]);
    return this.enemies.slice(n);
  }
  private waves(enc: Encounter, dt: number): void {
    const list = this.waveList[enc.zone], z = this.flight.pos.z;
    if (enc.wave >= list.length || !this.playerAlive) return;
    if (z > LAST_WAVE_Z) { // the rig is next: no more waves
      enc.wave = list.length;
      if (!enc.cleared && enc.enemies.length > 0 && enc.enemies.every((q) => !q.alive && !q.escaped)) this.clearEncounter(enc);
      return;
    }
    // the next wave comes at its place on the route, or a moment after the sky is emptied, and
    // only when there is room for it in front of the ship
    const wave = list[enc.wave], flying = this.flying;
    enc.gapT = flying === 0 && enc.wave > 0 ? enc.gapT + dt : 0;
    if (flying + wave.k.length + (wave.shield !== undefined ? 1 : 0) > FORMATION_MAX) return;
    if (z > wave.z || (!wave.hold && enc.gapT > 1.4)) { enc.gapT = 0; enc.wave++; this.spawnWave(enc, wave); }
  }
  room(n: number): boolean { return this.flying + n <= FORMATION_MAX; }
  // Two fighters come in on a friendly ship's tail. They are part of the area's fight like any wave.
  addChaser(i: number, hunt: { pos: THREE.Vector3; alive: boolean }): Enemy {
    const enc = this.encounters[clamp(this.zone, 0, 4)];
    const e = new Enemy('razorwing', enc.zone, this);
    e.slot = this.enemies.length; e.slots = 2; e.hunt = hunt;
    this.enemies.push(e); enc.enemies.push(e); this.scene.add(e.group); this.stats.sent++;
    e.beginRail(-1, i ? 0.3 : -0.3, 16, i * 14, 'side', i ? 1 : -1);
    e.enterT = -i * 0.3;
    return e;
  }
  // Something handed to the player: put on the rail a little way ahead.
  gift(kind: PickupKind): void { const z = this.flight.pos.z + 190, r = this.railAt(z); this.addPickup(kind, r.x, r.y, z); }
  // What is said at set places on the way (src/story.ts, MOMENTS): a draft, like the rest of the story.
  private moments(): void {
    if (!this.rails || !this.playerAlive) return;
    const z = this.flight.pos.z, list = MOMENTS[this.def.id] ?? [];
    for (let i = 0; i < list.length; i++) {
      const m = list[i], at = ins(m.at[0], m.at[1]);
      if (z > at && z < at + 240) this.radio('moment' + i, m.who === 'villain' ? this.def.villain : 'nero', m.lines, 5);
      // the wingman answers, if there is one alongside
      if (m.reply && this.wing.state === 'wing' && z > at + 440 && z < at + 700 && this.radioDone.has('moment' + i)) this.radio('reply' + i, this.wing.who, m.reply, 4.4);
    }
  }
  // how many are holding in front of the ship
  get flying(): number { let n = 0; for (const e of this.enemies) if (e.alive && e.kind !== 'turret' && e.enc < 5) n++; return n; }

  // A few Hunter Drones guard the rig. They lift off its deck and hold in front of the player.
  spawnArenaDrones(n: number, heavy = 0): void {
    const enc = this.encounters[5], W = ARENA_WAVES;
    const up = enc.enemies.filter((e) => e.alive && e.kind === 'drone');
    n = Math.min(n, W.air - up.filter((e) => !e.heavy).length); // never more than this many guards in the air,
    heavy = Math.min(heavy, 1 - up.filter((e) => e.heavy).length); // and one heavy guard among them
    if (n + heavy <= 0) return;
    for (let i = 0; i < n + heavy; i++) {
      const e = new Enemy('drone', 5, this), big = i >= n;
      this.boss.escort(i, n + heavy, v1); e.place(v1.x, v1.y, v1.z);
      // each takes a free place on the guard ring
      let slot = 0; while (enc.enemies.some((q) => q.alive && q.kind === 'drone' && q.slot === slot)) slot++;
      e.state = 'swarm'; e.slot = slot; e.slots = W.air + 1; e.setSize(1.2);
      if (big) e.makeHeavy(W.heavy);
      e.vel.set(0, 40, 0); e.missileT = 1e9; // guns only: the rig throws enough missiles of its own
      this.enemies.push(e); enc.enemies.push(e); this.scene.add(e.group);
    }
    if (this.playerAlive) this.say((this.def.skins.drone?.name ?? 'HUNTER DRONE') + 'S LAUNCHED', C.red, 2);
  }
  // Gun turrets come up out of the arena floor, well clear of the boss: the first pair towards the
  // arena's mouth, the second towards its far end. They stand where they are, like everything else here.
  spawnArenaTurrets(n: number): void {
    const enc = this.encounters[5], W = ARENA_WAVES, live = enc.enemies.filter((e) => e.alive && e.kind === 'turret' && e.rose);
    n = Math.min(n, W.ground - live.length);
    let put = 0;
    for (const [fx, fz] of TURRET_SPOTS) {
      if (put >= n) break;
      const x = fx * ARENA.x, z = ARENA.cz + fz * (ARENA.z1 - ARENA.z0) * 0.5;
      if (enc.enemies.some((e) => e.rose && Math.hypot(e.pos.x - x, e.pos.z - z) < 60)) continue; // a turret (or its wreck) stands here already
      if (PILLARS.some((p) => Math.hypot(p[0] - x, p[1] - z) < p[2] + 40) || this.arena.cover.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 40)) continue;
      const e = new Enemy('turret', 5, this);
      e.setSize(W.turretSize); e.place(x, this.ground(x, z), z); e.riseFrom(W.turretHp);
      this.enemies.push(e); enc.enemies.push(e); this.scene.add(e.group);
      this.particles.explosion(x, this.ground(x, z) + 4, z, 6, [this.def.theme.dust[0], this.def.theme.dust[1], C.pale]);
      put++;
    }
    if (put && this.playerAlive) this.say((this.def.skins.turret?.name ?? 'ENERGY TURRET') + 'S RISING', C.red, 2.2);
  }
  // Reinforcements for one part of the fight (rows of ARENA_WAVES).
  arenaWave(part: number, guards = -1): void {
    const r = ARENA_WAVES.rows[part];
    if (!r || this.rails) return;
    this.spawnArenaDrones(guards >= 0 ? Math.max(guards, r.guards) : r.guards, r.heavy);
    if (r.turrets) this.spawnArenaTurrets(r.turrets);
    if (part === 0 && !this.fight.on) { this.fight.on = true; this.fight.t = 0; this.fight.hurt = 0; }
    if (part > this.arenaPart && part > 0) { this.fightPhase(); this.supply(part); }
    this.arenaPart = Math.max(this.arenaPart, part);
    this.arena.phase(part); // and the ground changes (0.19)
  }
  arenaPart = -1; // the last part of the fight that brought reinforcements (tests read this)
  // A phase of the fight is over: it counts as clean if the ship took nothing in it.
  private fightPhase(): void { const f = this.fight; if (!f.on) return; f.phases++; if (f.hurt <= 0) { f.clean++; if (this.playerAlive) this.say('CLEAN PHASE', C.cyan, 1.6); } f.hurt = 0; }
  // 0.20 (A8): the arena's pick-ups are dropped in as the fight goes on, one at each part of it;
  // a wingman who was saved brings a repair of its own when the core opens.
  private supply(part: number): void {
    const s = this.supplies[part - 1], P = this.particles;
    const put = (kind: PickupKind, x: number, y: number, z: number) => {
      this.addPickup(kind, x, y, z); const gy = this.ground(x, z);
      for (let i = 0; i < 16; i++) P.spawn({ x, y: gy + 14 + i * 14, z, vy: -40, life: 0.5 + i * 0.03, s0: 4, s1: 1, c0: C.pale, c1: C.cyan, a0: 1, a1: 0.2 });
      this.fx.light(x, Math.max(y, gy + 14), z, C.cyan, 220, 0.5, 1.2);
    };
    if (s) { put(s[0], s[1], s[2], s[3]); if (this.playerAlive) this.say('SUPPLY DROP', C.cyan, 2); this.audio.pickup(); this.supplyN++; }
    if (part === 2 && this.stats.ally > 0 && this.wing.state === 'wing') {
      const fl = this.flight, h = fl.heading, l = Math.hypot(h.x, h.z) || 1, r = routeAt(ARENA.cz);
      const x = clamp(fl.pos.x + (h.x / l) * 210, r.cx - ARENA.x + 60, r.cx + ARENA.x - 60), z = clamp(fl.pos.z + (h.z / l) * 210, ARENA.z0 + 80, ARENA.z1 - 80);
      put(this.def.id === 'koran' ? 'repair' : 'repairL', x, Math.max(fl.pos.y, this.ground(x, z) + 30), z);
      if (this.playerAlive) this.say(this.wing.name + ' DROPS A REPAIR', C.green, 2.4); this.supplyN++;
    }
  }
  supplyN = 0; // drops made in this fight (tests)

  // Free flight anywhere, with the arena edge switched off (tests).
  debugFree(x: number, y: number, z: number): void {
    this.flight.reset(x, y, z, 0); this.noBounds = true; this.hitCd = 1; this.trailInit = false;
  }

  // ---- power-ups ------------------------------------------------------------------
  addPickup(kind: PickupKind, x: number, y: number, z: number, hidden = false): void {
    let p = this.pickups.find((q) => !q.active && q.kind === kind);
    if (!p) {
      const geo = (this.pickupGeo[kind] ??= pickupModel(kind).geometry(1.15));
      p = { kind, pos: new THREE.Vector3(), mesh: new THREE.Mesh(geo, this.pickupMat), active: false, t: 0, hidden: false };
      this.pickups.push(p); this.scene.add(p.mesh);
    }
    p.hidden = hidden;
    p.active = true; p.t = Math.random() * 6; p.pos.set(x, Math.max(y, this.ground(x, z) + 14), z);
    p.mesh.visible = true; p.mesh.position.copy(p.pos);
  }
  private spawnPickups(afterZ: number): void {
    for (const p of this.pickups) { p.active = false; p.mesh.visible = false; }
    for (const [kind, zo, ox, oy] of this.def.railPickups) { const z = far(zo); if (z <= afterZ) continue; const r = this.railAt(z); this.addPickup(kind, r.x - ox, r.y + oy, z); }
    for (const [kind, i, d, ox, oy] of this.def.farPickups ?? []) { const z = ins(i, d); if (z <= afterZ) continue; const r = this.railAt(z); this.addPickup(kind, r.x - ox, r.y + oy, z); }
    // the first lands in the way under one span and the second on top of the other, so both heights of the arena are worth a visit
    this.supplies = (this.arena.def.supplies ?? this.def.arenaPickups.map(([kind, x, y, z]) => [kind, x, y, far(z) - ARENA.cz] as [PickupKind, number, number, number])).map(([kind, x, y, dz], i) => { const at = this.arena.supplySpot(i); return at ? [kind, at[0], at[1], at[2]] : [kind, x, y, ARENA.cz + dz]; }); this.supplyN = 0;
    const hl = this.def.hiddenLife;
    if (hl && far(hl.z) > afterZ) this.addPickup('life', hl.x, hl.y, far(hl.z), true);
  }
  // A drop from a destroyed enemy, put where the ship can reach it.
  private drop(kind: PickupKind, at: THREE.Vector3): void {
    if (!this.rails) { this.addPickup(kind, at.x, at.y, at.z); return; }
    const z = Math.max(at.z, this.flight.pos.z + 170), r = this.railAt(z);
    this.addPickup(kind, clamp(at.x, r.x - r.hw * 0.7, r.x + r.hw * 0.7), clamp(at.y, r.y - 35, r.y + 35), z);
  }
  private updatePickups(dt: number): void {
    const fl = this.flight, P = fl.pos;
    for (const p of this.pickups) {
      if (!p.active) continue;
      p.t += dt;
      if (this.playerAlive && !this.freezePlayer) {
        const d = p.pos.distanceTo(P);
        // close ones drift to the ship, so a near miss still collects
        if (!p.hidden && d < 62 && d > 0.1) { v1.copy(P).sub(p.pos).multiplyScalar(Math.min(1, (110 * dt) / d)); p.pos.add(v1); }
        if (d < WEAPON.pickupRadius) { this.collect(p); continue; }
        if (this.rails && p.pos.z < P.z - 30) { p.active = false; p.mesh.visible = false; continue; }
      }
      p.mesh.position.set(p.pos.x, p.pos.y + Math.sin(p.t * 2.2) * 1.6, p.pos.z);
      p.mesh.rotation.y = p.t * 2.4;
      if (Math.random() < dt * 9) this.particles.spawn({ x: p.pos.x + rand(-6, 6), y: p.pos.y + rand(-6, 6), z: p.pos.z + rand(-6, 6), vy: 9, life: 0.5, s0: 0.9, s1: 0.3, c0: C.pale, c1: PICKUP_INFO[p.kind].col });
    }
  }
  collect(p: Pickup): void {
    p.active = false; p.mesh.visible = false;
    let text = '';
    if (p.kind === 'missile') { if (this.missileLevel < WEAPON.missileMax) { this.missileLevel++; text = 'HOMING MISSILES X' + this.missileLevel; } }
    else if (p.kind === 'bomb') { if (this.bombs < WEAPON.bombMax) { this.bombs++; text = 'PLASMA BOMB +1'; } }
    else text = this.pw.collect(p.kind);
    if (!text) {
      // nothing more of this kind to carry: a little armour and a score bonus instead
      const before = this.hp; this.hp = Math.min(this.maxHp, this.hp + 10); this.stats.score += POWER.surplusScore;
      text = (this.hp > before ? 'ARMOUR +' + Math.round(this.hp - before) + '  ' : '') + 'BONUS +' + POWER.surplusScore;
    }
    const col = PICKUP_INFO[p.kind].col;
    this.got = { kind: p.kind, t: 1.6 };
    this.say(text, col, 2.4);
    this.particles.sparks(p.pos.x, p.pos.y, p.pos.z, col, 14, 70);
    this.audio.pickup();
  }

  // Jump to the start of an encounter (debug and tests).
  warp(i: number): void {
    const z = WARP_Z[i] ?? 0;
    this.flight.resetRail(z);
    for (const enc of this.encounters) if (enc.trigZ < z) { enc.active = true; enc.spawned = true; if (enc.zone < 5) enc.wave = this.waveList[enc.zone].length; }
    this.hitCd = 1; this.trailInit = false;
  }

  // The music: the world's own tune down the rail, the arena's once the boss wakes, and nothing
  // over the intro (which has its own), the launch, the results or a wreck.
  tuneWant: string | null = null; private tuneOn: string | null = null;
  private tune(): void {
    const a = this.audio;
    if (this.brief) { this.tuneOn = null; this.tuneWant = null; return; }
    const id = this.def.id, want = this.launch || this.seat || this.complete || this.failed || !this.playerAlive ? null
      : this.cine || !this.rails ? 'tuneBoss' : 'tune' + id[0].toUpperCase() + id.slice(1);
    this.tuneWant = want;
    if (want === this.tuneOn && !(want && a.ctx && a.playing !== want && a.has(want))) return;
    this.tuneOn = want;
    a.music(want, want === 'tuneBoss' ? 0.55 : 0.5, true);
  }

  // ---- main step --------------------------------------------------------------
  step(dt: number, c: Controls): void {
    this.time += dt;
    shared.uTime.value = this.time;
    this.level.animate(this.time);
    this.warn = '';
    this.audio.listen(this.flight.pos, this.flight.right);
    this.audio.ambience(this.storm, 1);
    this.tune();
    if (this.brief) { this.stepBrief(dt, c); return; }
    if (this.seat) { this.stepSeat(dt, c); return; }
    if (this.launch) { this.stepLaunch(dt, c); return; }
    if (this.cine) { this.stepIntro(dt, c); return; }
    this.combat?.before(dt, c);
    if (this.playerAlive && this.freezePlayer) {
      if (this.complete) this.victoryLap(dt); // results screen: the Sunlance circles the wreck
    } else if (this.playerAlive) {
      if (!this.complete) this.stats.time += dt;
      if (this.fight.on && !this.cine) this.fight.t += dt;
      if (c.dodge !== 0 && this.flight.dodge(c.dodge)) {
        this.audio.dodge(); this.rolls++; this.rollHintT = 0;
        const p = this.flight.pos; this.particles.sparks(p.x, p.y, p.z, C.cyan, 10, 46);
      }
      this.rollHintT = Math.max(0, this.rollHintT - dt);
      this.flight.update(dt, c);
      if (this.flight.boosting && !this.wasBoost) { this.audio.boostStart(); this.boostFlare = 1; }
      this.wasBoost = this.flight.boosting;
      this.collide();
      this.limits(dt);
      this.weapons(dt, c);
      if (this.rails && this.flight.railZ >= ARENA.start) { if (this.introSeen || this.skipIntro) this.enterArena(); else this.startIntro(); }
    } else {
      this.deadT += dt;
      if (this.deadT > 2.4) this.failed = true;
    }
    this.hitCd = Math.max(0, this.hitCd - dt);
    this.volleyT = Math.max(0, this.volleyT - dt); this.missileGapT = Math.max(0, this.missileGapT - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 3); this.hurtDir.t = Math.max(0, this.hurtDir.t - dt);
    this.targets.length = 0;
    for (const e of this.enemies) { e.update(dt); if (e.alive && !e.cloaked) this.targets.push(e); }
    this.wing.update(dt);
    this.moments();
    this.floorTick();
    this.boss.update(dt);
    if (this.boss.active) { for (const t of this.boss.nodes) if (t.alive && t.targetable) this.targets.push(t); if (this.boss.core.targetable) this.targets.push(this.boss.core); if (this.boss.minor) for (const t of this.boss.minor) if (t.alive) this.targets.push(t); for (const t of this.boss.more) if (t.alive && t.targetable) this.targets.push(t); }
    this.arena.update(dt);
    for (const d of this.arena.devices) if (d.alive && d.targetable) this.targets.push(d);
    this.props.update(dt);
    for (const p of this.props.list) if (p.alive && p.targetable) this.targets.push(p);
    this.combat?.defences.targets();
    this.chainClock(dt);
    this.updateLock(dt, c);
    this.updateMarks(dt, c);
    this.updateBolts(dt);
    this.combat?.update(dt, c);
    this.updateBomb(dt, c);
    this.arms.update(dt);
    this.specials();
    this.pw.update(dt);
    this.updateMissiles(dt);
    this.updatePickups(dt);
    this.flashT = Math.max(0, this.flashT - dt * 2.4); this.got.t = Math.max(0, this.got.t - dt);
    this.mission(dt);
    this.effects(dt);
    this.life?.update(dt); this.fx.update(dt); this.amb.update(dt);
    this.particles.update(dt);
    this.syncShip(dt);
    this.bannerT = Math.max(0, this.bannerT - dt); this.noticeT = Math.max(0, this.noticeT - dt); this.radioTick(dt);
    if (this.completeT >= 0) { this.completeT -= dt; if (this.completeT < 0) this.complete = true; }
    this.audio.engine(this.flight.speed * (this.rails ? 1.7 : 1), this.flight.boosting, this.playerAlive);
    // the motors of whatever is nearest, and the rig's furnace and drive
    const rig = this.boss.active && this.boss.state !== 'dead' && this.boss.state !== 'dormant';
    this.audio.enemies(this.enemies, dt, rig ? this.boss.core.pos : null, this.boss.hum);
    if (this.playerAlive && this.hp < 30 && !this.complete) this.audio.alarm(dt);
    else if (this.playerAlive && this.flight.stalled) this.audio.stallWarn(dt);
  }

  // ---- shield drones and skiffs -------------------------------------------------------------
  // Draws each shield drone's cage and beam, and has Nero call out the new enemies the first time.
  private specials(): void {
    const P = this.flight.pos, R = this.boltR;
    this.boss.draw(R); this.arena.draw(R);
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.kind === 'skiff' && e.pos.z - P.z < 430 && e.pos.z > P.z) this.radio('skiff', 'nero', RADIO.skiff);
      if (e.kind === 'scythe' || e.kind === 'phase') e.drawFx(R);
      if (e.kind !== 'shielder' || !e.ward || !e.ward.alive) continue;
      const wd = e.ward, c = wd.pos;
      if (c.z - P.z < 520 && c.z > P.z) this.radio('shield', 'nero', RADIO.shield);
      const hit = wd.shieldFlash > 0.3, col = hit ? C.pale : C.teal, wid = hit ? 1.2 : 0.7;
      const s = wd.radius * 1.3 + 3, a = this.time * 1.4;
      for (let k = 0; k < 4; k++) {
        const a0 = a + (k * Math.PI) / 2, a1 = a0 + Math.PI / 2;
        const x0 = Math.cos(a0) * s * 1.2, z0 = Math.sin(a0) * s * 1.2, x1 = Math.cos(a1) * s * 1.2, z1 = Math.sin(a1) * s * 1.2;
        R.add(c.x + x0, c.y, c.z + z0, UPV, s * 2, wid, col);
        v1.set(x1 - x0, 0, z1 - z0); const len = v1.length(); v1.divideScalar(len);
        for (const sy of [-1, 1]) R.add(c.x + (x0 + x1) / 2, c.y + sy * s, c.z + (z0 + z1) / 2, v1, len, wid, col);
      }
      // projector beam from the drone
      v1.copy(c).sub(e.pos); const d = v1.length();
      if (d > 1 && Math.sin(this.time * 38) > -0.6) { v1.divideScalar(d); R.add((c.x + e.pos.x) / 2, (c.y + e.pos.y) / 2, (c.z + e.pos.z) / 2, v1, d, 0.6, C.teal); }
    }
  }
  onShieldHit(e: Enemy, at: THREE.Vector3): void {
    this.particles.sparks(at.x, at.y, at.z, C.teal, 5, 40);
    this.audio.shield();
    if (this.noticeT < 0.3 && this.playerAlive) this.say('SHIELDED. DESTROY THE SHIELD DRONE', C.teal, 1.4);
    void e;
  }
  onShieldDown(e: Enemy): void {
    this.particles.sparks(e.pos.x, e.pos.y, e.pos.z, C.teal, 22, 90);
    if (this.playerAlive) this.say('SHIELD DOWN', C.teal, 1.8);
  }

  // ---- player damage and collisions -----------------------------------------------
  // `from`: where the hit came from, for the direction flash on the HUD.
  hurtDir = { x: 0, y: 0, t: 0 };
  damagePlayer(dmg: number, from?: THREE.Vector3): void {
    if (!this.playerAlive || this.god || this.completeT >= 0 || this.complete) return;
    if (this.pw.invuln > 0) return;
    if (this.pw.absorb()) { this.look.shieldHit(from); return; } // 0.24 (S8): the shield ripples from where it was hit
    dmg *= [0.6, 1, 1.35][this.difficulty] ?? 1;
    this.look.hurt();
    this.hp -= dmg; this.stats.damage += dmg; this.hurtFlash = 1; if (this.fight.on) this.fight.hurt += dmg;
    this.combat?.hurt();
    this.chainEnd(true);
    if (from) {
      const fl = this.flight, dx = from.x - fl.pos.x, dy = from.y - fl.pos.y, dz = from.z - fl.pos.z;
      const x = dx * fl.right.x + dy * fl.right.y + dz * fl.right.z, y = dx * fl.up.x + dy * fl.up.y + dz * fl.up.z, l = Math.hypot(x, y);
      if (l > 0.01) { this.hurtDir.x = x / l; this.hurtDir.y = y / l; this.hurtDir.t = 0.9; }
    }
    if (this.rolls === 0 && this.rollHints < 4 && this.rollHintT <= 0 && this.hp > 0) { this.rollHints++; this.rollHintT = 4; }
    this.shake(0.5 + dmg * 0.02); this.audio.hurt();
    if (this.hp > 0) { this.pw.bigHit(dmg); this.pw.critical(); }
    else if (this.pw.revive()) return;
    if (this.hp <= 0) {
      this.hp = 0; this.playerAlive = false; this.deadT = 0;
      const p = this.flight.pos;
      this.particles.explosion(p.x, p.y, p.z, 12, [C.white, C.orange, C.graphite, C.cyan], this.flight.vel.x * 0.4, this.flight.vel.y * 0.4, this.flight.vel.z * 0.4);
      this.audio.explosion(true, this.flight.pos); this.audio.lose();
      this.rig.root.visible = false; this.shake(1.4);
      this.lockTarget = null; this.locked = false;
    }
  }

  private boxNormal(a: AABB, p: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    const cx = (a.x0 + a.x1) / 2, cy = (a.y0 + a.y1) / 2, cz = (a.z0 + a.z1) / 2;
    const dx = (p.x - cx) / ((a.x1 - a.x0) / 2 + 1), dy = (p.y - cy) / ((a.y1 - a.y0) / 2 + 1), dz = (p.z - cz) / ((a.z1 - a.z0) / 2 + 1);
    const ax = Math.abs(dx), ay = Math.abs(dy), az = Math.abs(dz);
    if (ax >= ay && ax >= az) return out.set(Math.sign(dx), 0, 0);
    if (ay >= az) return out.set(0, Math.sign(dy), 0);
    return out.set(0, 0, Math.sign(dz));
  }

  solidHit(x: number, y: number, z: number, r: number): AABB | null {
    return this.level.solidAt(x, y, z, r) ?? this.boss.solidAt(x, y, z, r) ?? (this.rails || this.coverGrace > 0 ? null : this.arena.solidAt(x, y, z, r));
  }

  // On rails a bump costs armour and slides the ship back toward clear air; it never stops the run.
  private collideRail(): void {
    const fl = this.flight;
    let bumped = false;
    for (let iter = 0; iter < 8; iter++) {
      let a: AABB | null = null, depth = -1;
      for (const pr of PROBES) {
        fl.local(pr, v1);
        const g = this.ground(v1.x, v1.z);
        if (v1.y < g) { depth = g - v1.y; break; }
        a = this.solidHit(v1.x, v1.y, v1.z, 0.6);
        if (a) break;
      }
      if (depth < 0 && !a) break;
      if (!bumped) { bumped = true; v4.copy(v1); }
      if (depth >= 0 && depth < 16 && fl.offY < 30) fl.nudge(0, depth + 2);
      else if (a) {
        // leave the box by its nearest side or top or bottom
        const l = v1.x - a.x0, r = a.x1 - v1.x, d = v1.y - a.y0, u = a.y1 - v1.y, m = Math.min(l, r, d, u);
        if (m > 20) fl.nudge(fl.offX * 0.2, -fl.offY * 0.2 + (Math.abs(fl.offX) + Math.abs(fl.offY) < 3 ? 5 : 0));
        else if (m === l) fl.nudge(-(l + 3), 0); else if (m === r) fl.nudge(r + 3, 0); else if (m === d) fl.nudge(0, -(d + 3)); else fl.nudge(0, u + 3);
      } else fl.nudge(fl.offX * 0.2, -fl.offY * 0.2 + (Math.abs(fl.offX) + Math.abs(fl.offY) < 3 ? 5 : 0));
    }
    if (bumped) {
      fl.offVX *= 0.2; fl.offVY *= 0.2;
      if (this.hitCd <= 0) {
        this.hitCd = 0.9;
        this.damagePlayer(10, v4);
        this.particles.sparks(v4.x, v4.y, v4.z, C.sand, 10, 45);
        this.audio.clank();
      }
    }
    const g = this.ground(fl.pos.x, fl.pos.z) + 1.5;
    if (fl.pos.y < g) fl.nudge(0, g - fl.pos.y);
  }

  private collide(): void {
    const fl = this.flight;
    if (this.rails) { this.collideRail(); this.ram(); return; }
    for (let iter = 0; iter < 3; iter++) {
      let hit = false, depth = 0;
      for (const pr of PROBES) {
        fl.local(pr, v1);
        const g = this.ground(v1.x, v1.z);
        if (v1.y < g) { this.level.terrain.normalAt(v1.x, v1.z, nrm); depth = Math.min(10, g - v1.y); hit = true; break; }
        const a = this.solidHit(v1.x, v1.y, v1.z, 0.6);
        if (a) { this.boxNormal(a, fl.pos, nrm); depth = 2; hit = true; break; }
      }
      if (!hit) break;
      const vn = fl.velDir.dot(nrm);
      const impact = Math.max(0, -vn);
      if (iter === 0) {
        v2.copy(fl.velDir).addScaledVector(nrm, -2 * Math.min(vn, 0)).addScaledVector(nrm, 0.3).normalize();
        fl.redirect(v2, 1);
        fl.speed = Math.max(70, fl.speed * (0.8 - 0.3 * impact));
        if (this.hitCd <= 0) {
          this.hitCd = 0.75;
          this.damagePlayer(Math.round(9 + 30 * impact), v1);
          this.particles.sparks(v1.x, v1.y, v1.z, C.sand, 10, 45);
          this.audio.clank();
        }
      }
      fl.pos.addScaledVector(nrm, depth + 3);
    }
    // never stay under the ground
    const g = this.ground(fl.pos.x, fl.pos.z) + 1.5;
    if (fl.pos.y < g) fl.pos.y = g;
    this.ram();
  }

  // Ramming enemies. On rails only something in front can be rammed.
  private ram(): void {
    const fl = this.flight;
    if (this.hitCd > 0) return;
    for (const e of this.enemies) {
      if (!e.alive || (this.rails && e.pos.z < fl.pos.z - 6)) continue;
      if (e.pos.distanceToSquared(fl.pos) < (e.radius + 2.5) ** 2) {
        this.hitCd = 0.75; e.hit(60, e.pos); this.damagePlayer(18, e.pos);
        v2.copy(fl.pos).sub(e.pos).normalize();
        if (this.rails) fl.nudge(v2.x * 6, v2.y * 6); else fl.pos.addScaledVector(v2, 6);
        break;
      }
    }
  }

  // The rails end at the boss arena and free flight begins.
  // ---- boss intro ---------------------------------------------------------------------
  // The run stops at the mouth of the arena while the rig wakes up. Fire, missile or bomb skips it.
  cine: { t: number; dur: number } | null = null;
  introSeen = false; // kept across checkpoint retries, so the intro plays once per mission
  skipIntro = false; // tests
  private startIntro(): void {
    this.cine = { t: 0, dur: this.boss.introDur };
    this.clearCanyon();
    for (const b of this.bolts) b.active = false;
    for (const m of this.missiles) m.active = false;
    this.lockTarget = null; this.locked = false; this.lockProgress = 0;
    this.pw.charge = 0; this.pw.blast.active = false;
    this.bannerT = 0; this.noticeT = 0;
    this.radioDone.delete('rixa');
    this.radio('rixa', this.def.villain, this.def.radio.taunt, 5.2);
  }
  private stepIntro(dt: number, c: Controls): void {
    const ci = this.cine!;
    ci.t += dt;
    if (ci.t > 0.7 && ci.t < ci.dur - 0.3 && (c.fire || c.missile || c.bomb)) ci.t = ci.dur;
    this.boss.intro(ci.t, dt);
    this.boss.update(dt);
    this.life?.update(dt); this.fx.update(dt);
    this.particles.update(dt);
    this.bannerT = Math.max(0, this.bannerT - dt); this.noticeT = Math.max(0, this.noticeT - dt); this.radioTick(dt);
    this.hurtFlash = 0;
    this.audio.engine(30, false, true);
    if (ci.t >= ci.dur) { this.cine = null; this.introSeen = true; this.radioT = Math.min(this.radioT, Math.max(1.5, this.radioBusy)); this.enterArena(); }
  }
  private clearCanyon(): void {
    // the one time anything goes without being shot down: the picture cuts to the rig, and
    // whatever was still holding in front of the ship is gone when it cuts back
    for (const e of this.enemies) if (e.alive && e.kind !== 'turret' && e.enc < 5) e.escape();
  }

  private enterArena(): void {
    this.flight.toFree();
    this.arenaArmed = false; this.outT = 0;
    this.clearCanyon();
    this.boss.begin();
    // 0.30: a ship that reaches the arena without the charge shot finds one waiting a little way in
    if (!this.pw.blastOn && !this.chargeFree) {
      const fl = this.flight, h = fl.heading, l = Math.hypot(h.x, h.z) || 1, x = fl.pos.x + (h.x / l) * 300, z = fl.pos.z + (h.z / l) * 300;
      this.addPickup('charge', x, Math.max(fl.pos.y, this.ground(x, z) + 30), z);
    }
    if (this.playerAlive) this.say('FREE FLIGHT', C.cyan, 2.6);
  }

  // The arena edge: leave it and the ship barrel-rolls round to face the rig again.
  private limits(dt: number): void {
    const fl = this.flight, p = fl.pos;
    this.outside = false; this.coverGrace = Math.max(0, this.coverGrace - dt);
    if (this.rails || this.noBounds) return;
    const r = routeAt(p.z);
    const out = Math.abs(p.x - r.cx) > Math.min(ARENA.x, r.hw - 42) || p.z < ARENA.z0 || p.z > ARENA.z1 || p.y > ARENA.y;
    this.outside = out;
    if (fl.autoT > 0) { this.warn = 'TURNING BACK'; this.outT = 0; this.coverGrace = 1.6; return; }
    if (!out) { this.arenaArmed = true; this.outT = 0; return; }
    this.outT += dt;
    if ((this.arenaArmed || this.outT > 1.2) && this.completeT < 0 && !this.complete) {
      this.arenaArmed = false; this.outT = 0;
      v2.set(0, clamp(p.y, 80, 170), ARENA.cz);
      fl.startAuto(v2);
      this.audio.dodge();
    }
  }

  // ---- weapons -----------------------------------------------------------------------
  spawnBolt(x: number, y: number, z: number, dir: THREE.Vector3, speed: number, dmg: number, owner: number, col: number, len: number, wid: number, life = 0, o?: BoltOpt): void {
    if (owner === 1 && this.rails && z < this.flight.pos.z + 12) return; // nothing fires from behind on the rails
    for (const b of this.bolts) {
      if (b.active) continue;
      b.active = true; b.grazed = false; b.tgt = null; b.x = x; b.y = y; b.z = z; b.vx = dir.x * speed; b.vy = dir.y * speed; b.vz = dir.z * speed;
      b.life = life > 0 ? life : owner === 0 || owner === 2 ? WEAPON.boltLife : owner === 3 ? 1.1 : ENEMY_BOLT_LIFE; b.dmg = dmg; b.owner = owner; b.col = col; b.len = len; b.wid = wid;
      b.life0 = b.life; b.kind = o?.kind ?? 0; b.pierce = o?.pierce ?? 0; b.mod = o?.mod ?? 0; b.share = o?.share ?? 1; b.last = null;
      return;
    }
  }

  spawnMissile(pos: THREE.Vector3, dir: THREE.Vector3, owner: number, target: Target | null, speed: number, turn: number, dmg: number, life: number, drop = 0): Missile | null {
    for (const m of this.missiles) {
      if (m.active) continue;
      m.active = true; m.pos.copy(pos); m.dir.copy(dir).normalize(); m.owner = owner; m.target = target; m.speed = speed; m.turn = turn; m.dmg = dmg; m.life = life; m.smokeT = 0; m.tracking = true; m.drop = drop; m.torp = false;
      return m;
    }
    return null;
  }
  spawnEnemyMissile(pos: THREE.Vector3, dir: THREE.Vector3): void {
    if (this.rails && pos.z < this.flight.pos.z + 60) return;
    this.spawnMissile(pos, dir, 1, null, 150, 58, 10, 6.5);
    if (pos.distanceTo(this.flight.pos) < 700) { this.audio.missile(pos); this.say('MISSILE INBOUND', C.red, 1.6); }
  }

  private weapons(dt: number, c: Controls): void {
    const fl = this.flight;
    this.missileCd = Math.max(0, this.missileCd - dt);
    this.pw.guns(dt, c);
    if (c.missile) {
      if (this.missileCd > 0) { /* still cooling */ }
      else if (this.marks.length > 1) this.volley();
      else if (this.locked && this.lockTarget && this.lockTarget.alive && this.torpReady) this.torpedo(this.lockTarget);
      else if (this.locked && this.lockTarget && this.lockTarget.alive) {
        this.missileCd = this.missileCool;
        // one homing missile per power level, spread over what is in view
        const tg = this.salvoTargets(this.missileLevel);
        tg.forEach((t, i) => {
          this.missileSide = -this.missileSide;
          // off the wing racks: each one drops clear before its motor lights
          v1.set(this.missileSide * RACK.xs[Math.min(2, i >> 1)] * SUNLANCE_SCALE, RACK.y * SUNLANCE_SCALE, RACK.z * SUNLANCE_SCALE); fl.local(v1, v1);
          v2.copy(fl.fwd).addScaledVector(fl.right, this.missileSide * 0.14 * i).addScaledVector(fl.up, 0.07 * i).normalize();
          this.spawnMissile(v1, v2, 0, t, fl.speed + 40, WEAPON.missileTurn, WEAPON.missileDamage, 5, 0.14 + i * 0.03);
        });
        this.audio.missile(); this.shake(0.2);
      } else { this.say('NO LOCK', C.red, 0.9); this.audio.deny(); }
    }
    if (c.bomb) {
      if (this.bomb.active) this.detonate();
      else if (this.bombs > 0) {
        this.bombs--;
        const b = this.bomb; b.active = true; b.life = WEAPON.bombFuse; b.speed = fl.speed + 190; b.dir.copy(fl.fwd); b.held = 0; b.hold = true;
        v1.set(0, -1.2, 7); fl.local(v1, b.pos);
        this.audio.bombAway(); this.shake(0.25);
      } else { this.say('NO PLASMA BOMBS', C.red, 0.9); this.audio.deny(); }
    }
    this.arms.fire(c);
    // 0.25 (W9): the wing drones change between attacking with the ship and guarding it
    if (c.order) {
      if (this.pw.wingT > 0) { this.pw.guard = !this.pw.guard; this.say(this.pw.guard ? 'WING DRONES: GUARD' : 'WING DRONES: ATTACK', C.pale, 1.6); this.audio.order(); }
      else { this.say('NO WING DRONES', C.red, 0.9); this.audio.deny(); }
    }
  }

  // ---- 0.25: every hit by one of the ship's own weapons comes through here, so that the hit can be felt (W1)
  // and the weapon credited (W10). `weak`: the multiplier for a weapon used on what it is best against.
  strike(t: Target, dmg: number, at: THREE.Vector3, arm: ArmId, weak = 1): boolean {
    const was = t.alive, hp = t.hp, prev = this.arm;
    vh.copy(at);
    this.arm = arm;
    t.hit(dmg * this.arms.grow(arm) * weak, vh);
    this.arm = prev;
    const killed = was && !t.alive;
    this.combat?.impact(vh, weak > 1 || t === this.boss.core || t === this.boss.weak, t.hp === hp);
    this.arms.landed(t, weak > 1, killed, killed || t.hp < hp, dmg * weak, vh);
    return killed;
  }

  // ---- 0.25 (W4): the heavy torpedo. A lock held on one target for two seconds turns the salvo into one slow, hard shot.
  private torpedo(t: Target): void {
    const fl = this.flight;
    this.missileCd = this.missileCool * TORPEDO.cool; this.torpT = 0; this.torpReady = false; this.torps++;
    v1.set(0, (RACK.y - 1) * SUNLANCE_SCALE, RACK.z * SUNLANCE_SCALE); fl.local(v1, v1);
    const m = this.spawnMissile(v1, fl.fwd, 0, t, fl.speed + 20, TORPEDO.turn, TORPEDO.damage + TORPEDO.perLevel * (this.missileLevel - 1), TORPEDO.life, 0.22);
    if (m) m.torp = true;
    this.say('TORPEDO AWAY', C.amber, 1.2);
    this.audio.torpedo(); this.shake(0.45);
  }

  // ---- 0.22 (C3): multi-lock. One missile for each marked target; spare missiles of the rack double up.
  private volley(): void {
    const fl = this.flight, tg = this.marks.filter((t) => t.alive && t.targetable && !t.shielded), n = tg.length;
    this.marks.length = 0; this.markCand = null; this.markT = 0;
    if (n === 0 || this.missileCd > 0) return;
    for (let i = 0; tg.length < this.missileLevel; i++) tg.push(tg[i]);
    this.missileCd = this.missileCool * (1 + MULTI.cool * (n - 1));
    tg.forEach((t, i) => {
      this.missileSide = -this.missileSide;
      v1.set(this.missileSide * RACK.xs[Math.min(2, i >> 1)] * SUNLANCE_SCALE, RACK.y * SUNLANCE_SCALE, RACK.z * SUNLANCE_SCALE); fl.local(v1, v1);
      v3.copy(t.pos).sub(fl.pos).normalize();
      v2.copy(fl.fwd).addScaledVector(v3, 0.5).addScaledVector(fl.right, this.missileSide * 0.1 * i).addScaledVector(fl.up, 0.06 * i).normalize();
      this.spawnMissile(v1, v2, 0, t, fl.speed + 40, WEAPON.missileTurn, WEAPON.missileDamage, 5, 0.14 + i * 0.03);
    });
    this.volleys++;
    this.audio.missile(); this.shake(0.2 + 0.08 * n);
    if (n > 1) this.say('VOLLEY: ' + n + ' TARGETS', C.amber, 1.4);
  }
  // Something marked has gone (destroyed, set off, out of the fight): take its mark off.
  dropMark(t: Target): void {
    const i = this.marks.indexOf(t); if (i >= 0) this.marks.splice(i, 1);
    if (this.markCand === t) { this.markCand = null; this.markT = 0; }
    if (this.lockTarget === t) { this.lockTarget = null; this.locked = false; this.lockProgress = 0; }
  }
  // While LOCK is held, whatever the nose rests on for a moment is marked, up to four. Letting go fires.
  private updateMarks(dt: number, c: Controls): void {
    const fl = this.flight, held = c.lock && this.playerAlive && !this.complete;
    for (let i = this.marks.length - 1; i >= 0; i--) { const t = this.marks[i]; if (!t.alive || !t.targetable || t.shielded || t.pos.distanceTo(fl.pos) > WEAPON.lockRange * 1.35 || !this.targets.includes(t)) this.marks.splice(i, 1); }
    if (held) {
      if (!this.lockHeld && this.locked && this.lockTarget && !this.marks.includes(this.lockTarget)) this.marks.push(this.lockTarget); // what was already locked is the first mark
      let best: Target | null = null, bestA = MULTI.cone;
      if (this.marks.length < MULTI.max) for (const t of this.targets) {
        if (!t.targetable || t.shielded || t.role === 'charge' || this.marks.includes(t)) continue;
        v3.copy(t.pos).sub(fl.pos); const d = v3.length();
        const a = Math.acos(clamp(v3.dot(fl.fwd) / Math.max(d, 0.01), -1, 1)) / D2R - Math.atan2(t.radius, d) / D2R * 0.5;
        if (d < WEAPON.lockRange && a < bestA) { bestA = a; best = t; }
      }
      if (best !== this.markCand) { this.markCand = best; this.markT = 0; }
      if (best) {
        this.markT += dt; this.markTick -= dt;
        if (this.markTick <= 0) { this.markTick = 0.08; this.audio.lockTick(); }
        if (this.markT >= MULTI.dwell) { this.marks.push(best); this.markCand = null; this.markT = 0; this.audio.ring(this.marks.length * 2 + 2); }
      }
    } else {
      if (this.lockHeld && this.marks.length > 0 && this.playerAlive) { if (this.missileCd <= 0) this.volley(); else { this.marks.length = 0; this.say('MISSILES NOT READY', C.red, 0.9); this.audio.deny(); } }
      else if (!this.lockHeld) this.marks.length = 0;
      this.markCand = null; this.markT = 0;
    }
    this.lockHeld = held;
  }

  // The locked target first, then others near the nose; spare missiles double up.
  private salvoTargets(n: number): Target[] {
    const fl = this.flight, out: Target[] = [this.lockTarget!];
    const near: [number, Target][] = [];
    for (const t of this.targets) {
      if (t === this.lockTarget || !t.targetable || !t.alive || t.shielded) continue;
      v3.copy(t.pos).sub(fl.pos); const d = v3.length();
      const a = v3.dot(fl.fwd) / Math.max(d, 0.01);
      if (d < WEAPON.lockRange * 1.2 && a > Math.cos(45 * D2R)) near.push([-a, t]);
    }
    near.sort((x, y) => x[0] - y[0]);
    for (const [, t] of near) if (out.length < n) out.push(t);
    for (let i = 0; out.length < n; i++) out.push(out[i]);
    return out;
  }

  // ---- plasma bomb: a slow orb that bursts on contact, at the end of its fuse, or on a second press
  private updateBomb(dt: number, c: Controls): void {
    const b = this.bomb;
    if (!b.active) return;
    b.life -= dt;
    // 0.25 (W5): while the button stays down the throw is stretched; it goes off a moment after the button is let go
    if (b.hold && c.bombHeld && b.held < BOMBAIM.max && this.playerAlive) { b.held += dt; b.life = Math.max(b.life, BOMBAIM.after); } else b.hold = false;
    b.pos.addScaledVector(b.dir, b.speed * dt);
    let boom = b.life <= 0 || b.pos.y < this.ground(b.pos.x, b.pos.z) + 2 || !!this.solidHit(b.pos.x, b.pos.y, b.pos.z, 1.5);
    if (!boom) for (const t of this.targets) if (t.pos.distanceTo(b.pos) < t.radius + 9) { boom = true; break; }
    if (boom) { this.detonate(); return; }
    this.bombMark(b.hold ? Math.max(b.life, BOMBAIM.after) : b.life);
    const pulse = 3.2 + Math.sin(this.time * 30) * 0.7;
    this.boltR.add(b.pos.x, b.pos.y, b.pos.z, b.dir, pulse, pulse, C.teal);
    this.boltR.add(b.pos.x, b.pos.y, b.pos.z, b.dir, pulse * 0.55, pulse * 0.55, C.pale);
    this.fx.light(b.pos.x, b.pos.y, b.pos.z, C.teal, 95, 0, 1.1);
    this.particles.spawn({ x: b.pos.x + rand(-1.5, 1.5), y: b.pos.y + rand(-1.5, 1.5), z: b.pos.z, life: 0.4, s0: 2.2, s1: 0.4, c0: C.pale, c1: C.teal, a0: 1, a1: 0.3 });
  }

  // W5: a ring on the ground under the place the bomb will go off, and a line down to it. The ring is the
  // size of the patch it will leave burning when that place is low enough.
  private bombMark(left: number): void {
    const b = this.bomb, R = this.boltR, m = b.mark;
    m.copy(b.pos).addScaledVector(b.dir, b.speed * left);
    const g = this.ground(m.x, m.z); if (m.y < g + 2) m.y = g + 2;
    const low = m.y - g < BOMBAIM.low, r = low ? BOMBAIM.patch : 22, n = low ? 20 : 10, col = low ? C.teal : C.blue;
    const wide = Math.max(1, m.distanceTo(this.flight.pos) * 0.011); // far away the ring is drawn thicker, or it would be thinner than a pixel
    const gap = Math.floor(this.time * 10) % 4;
    for (let i = 0; i < n; i++) {
      if (i % 4 === gap) continue; // one dash in four is missing, and the gaps run round the ring
      const a0 = (i / n) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / n, x0 = m.x + Math.cos(a0) * r, z0 = m.z + Math.sin(a0) * r, x1 = m.x + Math.cos(a1) * r, z1 = m.z + Math.sin(a1) * r;
      v1.set(x1 - x0, 0, z1 - z0); const l = v1.length(); v1.divideScalar(l);
      const y = this.ground((x0 + x1) / 2, (z0 + z1) / 2) + 1.2 + wide * 0.5;
      R.add((x0 + x1) / 2, y, (z0 + z1) / 2, v1, l, wide, col);
      if (low) R.add((x0 + x1) / 2, y + 0.1, (z0 + z1) / 2, v1, l, wide * 0.4, C.pale);
    }
    // a small cross in the middle of the ring: the place itself
    v1.set(1, 0, 0); R.add(m.x, g + 1.4 + wide * 0.5, m.z, v1, r * 0.3, wide, col);
    v1.set(0, 0, 1); R.add(m.x, g + 1.4 + wide * 0.5, m.z, v1, r * 0.3, wide, col);
    if (m.y - g > 6) R.add(m.x, (m.y + g) / 2, m.z, UPV, m.y - g, wide * 0.5, col);
  }

  // 0.20 (B8): each of the ship's special weapons does double damage to what it is best against.
  weakTo(t: Target): Arm | null { return t.weak ?? (t instanceof Enemy ? (t.kind === 'turret' ? 'missile' : t.kind === 'shielder' ? 'bomb' : t.kind === 'gunship' ? 'blast' : null) : null); }
  vs(arm: Arm, t: Target): number { return this.weakTo(t) === arm ? 2 : 1; }
  // 0.20 (B4): in a boss fight a shot the ship rolls through flies back at the nearest part of the boss that can be hurt, three times as hard.
  private sendBack(b: Bolt): boolean {
    const perfect = this.combat?.parry();
    if (perfect && this.rails) {
      const target = this.combat?.destination();
      if (!target) return false;
      b.active = true; b.owner = 4; b.tgt = target; b.life = 2.3; b.dmg = Math.max(28, b.dmg * 4);
      v1.set(target.pos.x - b.x, target.pos.y - b.y, target.pos.z - b.z).normalize().multiplyScalar(535);
      b.vx = v1.x; b.vy = v1.y; b.vz = v1.z; b.col = C.cyan; b.wid = 3; b.len = 12;
      return true;
    }
    const bs = this.boss; if (this.rails || !bs.active) return false;
    let best: Target | null = null, bd = 1e9;
    for (const t of [...bs.nodes, ...bs.more, bs.core]) { if (!t.alive || !t.targetable) continue; const d = Math.hypot(t.pos.x - b.x, t.pos.y - b.y, t.pos.z - b.z); if (d < bd) { bd = d; best = t; } }
    if (!best || bd > 900) return false;
    const sp = 300; v1.set(best.pos.x - b.x, best.pos.y - b.y, best.pos.z - b.z).multiplyScalar(1 / (bd || 1));
    b.active = true; b.owner = 4; b.tgt = best; b.vx = v1.x * sp; b.vy = v1.y * sp; b.vz = v1.z * sp; b.life = bd / sp + 0.6; b.dmg *= perfect ? 4 : 3; b.col = C.cyan; b.wid = Math.max(b.wid, 3); b.len = Math.max(b.len, 7);
    this.fight.returned++; this.stats.score += 25;
    return true;
  }

  private detonate(): void {
    const b = this.bomb, R = WEAPON.bombRadius;
    if (!b.active) return;
    b.active = false;
    this.fx.impact(b.pos.x, b.pos.y, b.pos.z);
    if (b.pos.y - this.ground(b.pos.x, b.pos.z) < 70) this.amb.scar(b.pos.x, b.pos.z, 24, 5); // 0.23 (G7): a plasma bomb marks the ground under it
    for (const t of [...this.targets]) if (t.alive && t.pos.distanceTo(b.pos) < R + t.radius) this.strike(t, WEAPON.bombDamage, t.pos, 'bomb', this.vs('bomb', t));
    if (b.pos.y - this.ground(b.pos.x, b.pos.z) < BOMBAIM.low) this.arms.burn(b.pos.x, b.pos.z); // 0.25 (W5): set off low, it leaves the ground burning
    if (!this.rails) this.arena.blast(b.pos, R * 0.7, WEAPON.bombDamage);
    for (const q of this.bolts) if (q.active && q.owner === 1 && Math.hypot(q.x - b.pos.x, q.y - b.pos.y, q.z - b.pos.z) < R * 1.15) q.active = false;
    for (const m of this.missiles) if (m.active && m.owner === 1 && m.pos.distanceTo(b.pos) < R * 1.15) m.active = false;
    const P = this.particles;
    P.explosion(b.pos.x, b.pos.y, b.pos.z, 26, [C.teal, C.pale, C.white, C.cyan], 0, 0, 0, PLASMA);
    for (let i = 0; i < 70; i++) {
      // expanding shell
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), sp = R / 0.45;
      P.spawn({ x: b.pos.x, y: b.pos.y, z: b.pos.z, vx: Math.cos(a) * s * sp, vy: u * sp, vz: Math.sin(a) * s * sp, life: 0.45, s0: 5, s1: 1.2, c0: C.pale, c1: C.teal, a0: 1, a1: 0.4 });
    }
    this.fx.light(b.pos.x, b.pos.y, b.pos.z, C.teal, 380, 0.6, 1.5);
    this.flashT = 1; this.shake(1.3);
    this.audio.bomb(b.pos);
  }

  private updateLock(dt: number, c: Controls): void {
    const fl = this.flight;
    if (!this.playerAlive) return;
    const angDist = (t: Target): [number, number] => { v3.copy(t.pos).sub(fl.pos); const d = v3.length(); return [Math.acos(clamp(v3.dot(fl.fwd) / Math.max(d, 0.01), -1, 1)) / D2R, d]; };
    if (this.locked && this.lockTarget) {
      const t = this.lockTarget;
      if (!t.alive || !t.targetable || t.shielded) { this.locked = false; this.lockTarget = null; this.lockProgress = 0; this.torpT = 0; this.torpReady = false; return; }
      const [a, d] = angDist(t);
      const cone = c.lock ? 55 : WEAPON.lockCone;
      if (a < cone && d < WEAPON.lockRange * 1.35) this.lockLost = 0; else this.lockLost += dt;
      if (this.lockLost > WEAPON.lockLose) { this.locked = false; this.lockTarget = null; this.lockProgress = 0; }
      // 0.25 (W4): the lock kept on one target arms the torpedo
      if (this.locked && this.marks.length <= 1 && this.missileCd <= 0) { this.torpT += dt; if (this.torpT >= TORPEDO.hold && !this.torpReady) { this.torpReady = true; this.audio.torpReady(); } }
      else if (!this.locked) { this.torpT = 0; this.torpReady = false; }
      return;
    }
    this.torpT = 0; this.torpReady = false;
    let best: Target | null = null, bestA = WEAPON.lockCone;
    for (const t of this.targets) {
      if (!t.targetable || t.shielded || t.role === 'prop') continue; // scenery is never locked on its own: it can be marked in a volley
      const [a, d] = angDist(t);
      if (d < WEAPON.lockRange && a < bestA) { bestA = a; best = t; }
    }
    if (best) {
      if (best !== this.lockTarget) { this.lockTarget = best; this.lockProgress = 0; this.lockTick = 0; }
      this.lockProgress += dt; this.lockTick -= dt;
      if (this.lockTick <= 0) { this.lockTick = 0.16; this.audio.lockTick(); }
      if (this.lockProgress >= WEAPON.lockTime) { this.locked = true; this.lockLost = 0; this.audio.lockOn(); }
    } else {
      this.lockProgress = Math.max(0, this.lockProgress - dt * 2);
      if (this.lockProgress <= 0) this.lockTarget = null;
    }
  }

  private updateBolts(dt: number): void {
    const fl = this.flight, R = this.boltR;
    R.begin();
    // the bolts that light the rock: the newest and the farthest of the player's, and the enemy shot closest to the ship
    let lNew: Bolt | null = null, lFar: Bolt | null = null, lEn: Bolt | null = null, enD = 1e12;
    for (const b of this.bolts) {
      if (!b.active) continue;
      const px = b.x, py = b.y, pz = b.z;
      if (b.owner === 4 && b.tgt) {
        // a shot sent back keeps to the part of the boss it was sent at, wherever that part moves
        const t = b.tgt;
        if (!t.alive || !t.targetable) b.tgt = null;
        else { const ex = t.pos.x - b.x, ey = t.pos.y - b.y, ez = t.pos.z - b.z, el = Math.hypot(ex, ey, ez) || 1, s4 = Math.hypot(b.vx, b.vy, b.vz); b.vx = (ex / el) * s4; b.vy = (ey / el) * s4; b.vz = (ez / el) * s4; }
      }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.life -= dt;
      if (b.life <= 0) { b.active = false; continue; }
      const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz) || 1;
      if (b.y < this.ground(b.x, b.z)) {
        if (this.life && b.owner === 0) {
          if (this.life.water(b.x, b.z)) this.life.splash(b.x, b.z, 2);
          else this.amb.scar(b.x, b.z, 2.8);
        }
        // a shot into the ground: sparks thrown back up the line of fire and a puff of dust
        b.active = false; this.particles.hit(px, py, pz, b.vx / sp, b.vy / sp, b.vz / sp, C.sand, 4);
        this.audio.impact(v4.set(px, py, pz));
        this.particles.spawn({ x: px, y: py + 1, z: pz, vx: rand(-4, 4), vy: rand(5, 11), vz: rand(-4, 4), life: 0.6, s0: 1.2, s1: 3.4, c0: C.sandHi, c1: C.desert2, a0: 0.6, a1: 0.04, drag: 1.5 });
        continue;
      }
      // cover in the arena stops anyone's shots, and is worn away by them
      if (!this.rails && b.owner !== 3 && !(b.owner === 4 && b.tgt) && this.arena.stop(b.x, b.y, b.z, b.dmg)) { b.active = false; this.particles.hit(px, py, pz, b.vx / sp, b.vy / sp, b.vz / sp, C.sand, 4); this.audio.impact(v4.set(px, py, pz)); continue; }
      // The rig's own fire leaves through its hull: only the player's bolts stop on it.
      if (b.owner === 0 || b.owner === 2 || (b.owner === 4 && !b.tgt) ? this.solidHit(b.x, b.y, b.z, 0.3) : this.level.solidAt(b.x, b.y, b.z, 0.3)) { b.active = false; this.particles.hit(px, py, pz, b.vx / sp, b.vy / sp, b.vz / sp, C.orange, 4); this.audio.impact(v4.set(px, py, pz)); continue; }
      const dx = b.x - px, dy = b.y - py, dz = b.z - pz, l2 = dx * dx + dy * dy + dz * dz || 1;
      const near = (c: THREE.Vector3, r: number): boolean => {
        let t = ((c.x - px) * dx + (c.y - py) * dy + (c.z - pz) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = px + dx * t - c.x, qy = py + dy * t - c.y, qz = pz + dz * t - c.z;
        if (qx * qx + qy * qy + qz * qz < r * r) { v4.set(px + dx * t, py + dy * t, pz + dz * t); return true; }
        return false;
      };
      // owners: 0 the Sunlance, 1 the enemy, 2 a wingman (hits the enemy, but is not the player's shooting), 3 the enemy's fire at a wingman (hits nothing),
      // 4 (0.20) an enemy shot the ship rolled back at the boss (hits anything of the enemy's, and is not the player's shooting either)
      if (b.owner === 3) {
        if (this.wing.alive && near(this.wing.pos, 7)) { b.active = false; this.particles.sparks(v4.x, v4.y, v4.z, C.orange, 3, 30); continue; }
      } else if (b.owner === 0 || b.owner === 2 || b.owner === 4) {
        let done = false, on = false;
        for (const t of this.targets) {
          if (b.owner === 2 && !(t instanceof Enemy)) continue;
          if (t === b.last || !near(t.pos, t.radius * 1.15 + 0.8 + (b.wid > 2 ? 1.5 : 0))) continue;
          if (b.owner !== 0) { t.hit(b.dmg, v4); done = true; break; }
          vb.copy(v4);
          this.strike(t, b.dmg, vb, 'cannon'); this.stats.hits += b.share ?? 1; b.share = 0;
          done = !this.boltOn(b, t, vb); on = !done;
          break;
        }
        if (!done && !on && b.owner === 0) for (const m of this.missiles) {
          if (m.active && m.owner === 1 && near(m.pos, 4)) { m.active = false; this.particles.explosion(m.pos.x, m.pos.y, m.pos.z, 4, [C.graphite, C.red]); this.audio.explosion(false, m.pos); done = true; break; }
        }
        if (done) { b.active = false; continue; }
      } else if (this.playerAlive && near(fl.pos, PLAYER.radius * (this.combat?.perfect ? 4.6 : fl.deflecting ? 2.2 : 1) + b.wid * 0.5)) {
        b.active = false;
        if (fl.deflecting) { this.particles.sparks(v4.x, v4.y, v4.z, C.cyan, 8, 60); this.audio.deflect(); this.deflects++; const back = this.sendBack(b); if (!this.combat?.perfect && this.noticeT < 0.3) this.say(back ? 'SENT BACK' : 'DEFLECTED', C.cyan, 0.7); }
        else { this.particles.sparks(v4.x, v4.y, v4.z, C.red, 6, 40); this.damagePlayer(b.dmg, v3.set(px - b.vx, py - b.vy, pz - b.vz)); }
        continue;
      }
      // A shot only earns a near miss after passing its closest point.
      if (this.combat && b.owner === 1 && !b.grazed && near(fl.pos, PLAYER.radius + 6) &&
          (b.x - fl.pos.x) * (b.vx - fl.vel.x) + (b.y - fl.pos.y) * (b.vy - fl.vel.y) +
          (b.z - fl.pos.z) * (b.vz - fl.vel.z) >= 0) {
        b.grazed = true; this.combat.graze();
      }
      // an enemy shot on the rails drifts slowly through the world while the ship flies into it:
      // draw it along the line it is seen to travel
      let seen = sp;
      if (b.owner === 1 && this.rails) { v1.set(b.vx - fl.vel.x, b.vy - fl.vel.y, b.vz - fl.vel.z); seen = v1.length() || 1; v1.multiplyScalar(1 / seen); }
      else v1.set(b.vx / sp, b.vy / sp, b.vz / sp);
      // 0.25 (W2, W6): each of the ship's guns has its own shape of bolt
      const kd = b.owner === 0 ? b.kind ?? 0 : 0;
      const bright = this.combat && b.owner === 0;
      R.add(b.x, b.y, b.z, v1, b.len * (bright ? 1.48 : 1), b.wid * (bright ? 1.46 : 1), b.col);
      if (kd === 1) R.add(b.x + v1.x * b.len * 0.38, b.y + v1.y * b.len * 0.38, b.z + v1.z * b.len * 0.38, v1, b.len * 0.3, b.wid * 2.3, C.pale); // dart: a broad head
      else if (kd === 2) { R.add(b.x, b.y, b.z, v1, b.len * 0.55, b.wid * 0.5, C.cyan); R.add(b.x - v1.x * b.len * 0.42, b.y - v1.y * b.len * 0.42, b.z - v1.z * b.len * 0.42, v1, b.len * 0.22, b.wid * 1.7, C.blue); } // slug: a collar behind it
      else if (kd === 3) R.add(b.x, b.y, b.z, v1, b.len * 0.5, b.wid * 0.5, C.white); // pellet
      else if (kd === 4) R.add(b.x - v1.x * b.len * 0.15, b.y - v1.y * b.len * 0.15, b.z - v1.z * b.len * 0.15, v1, b.len * 1.25, b.wid * 2.6, C.blue); // lance: a long sheath
      else if (b.wid > 2) R.add(b.x, b.y, b.z, v1, b.len * 0.6, b.wid * 0.5, C.pale);
      else R.add(b.x + v1.x * b.len * 0.2, b.y + v1.y * b.len * 0.2, b.z + v1.z * b.len * 0.2, v1, b.len * 0.5, b.wid * 0.45, C.pale); // hot core
      if (b.owner === 0 && b.mod === 2) R.add(b.x + v1.x * b.len * 0.5, b.y + v1.y * b.len * 0.5, b.z + v1.z * b.len * 0.5, v1, 1.6, b.wid * 2.6 + 1, C.white); // explosive rounds: a bright tip
      // a dimmer tail behind it, as long as the distance it has flown allows
      const tl = kd === 3 ? 0 : Math.min(b.len * 2.4, ((b.life0 ?? (b.owner === 0 || b.owner === 2 ? WEAPON.boltLife : b.owner === 3 ? 1.1 : ENEMY_BOLT_LIFE)) - b.life) * seen - b.len);
      if (tl > 1.5) { const o = b.len * 0.5 + tl * 0.5; R.add(b.x - v1.x * o, b.y - v1.y * o, b.z - v1.z * o, v1, tl, b.wid * 0.5, b.owner === 0 ? C.blue : b.owner === 2 ? C.teal : C.darkred); }
      if (b.owner === 0) { if (!lNew || b.life > lNew.life) lNew = b; if (!lFar || b.life < lFar.life) lFar = b; }
      else if (b.owner === 1) { const d2 = (b.x - fl.pos.x) ** 2 + (b.y - fl.pos.y) ** 2 + (b.z - fl.pos.z) ** 2; if (d2 < enD) { enD = d2; lEn = b; } }
    }
    if (lNew) this.fx.light(lNew.x, lNew.y, lNew.z, lNew.col, 26, 0, 0.75);
    if (lFar && lFar !== lNew) this.fx.light(lFar.x, lFar.y, lFar.z, lFar.col, 34, 0, 0.9);
    if (lEn && enD < 420 * 420) this.fx.light(lEn.x, lEn.y, lEn.z, lEn.col, 30, 0, 0.9);
  }

  private updateMissiles(dt: number): void {
    const fl = this.flight, R = this.boltR;
    for (const m of this.missiles) {
      if (!m.active) continue;
      if (m.drop > 0) {
        // falling from the rack beside the ship, motor not lit yet
        m.drop -= dt;
        m.pos.addScaledVector(fl.vel, dt).addScaledVector(fl.up, -15 * dt);
        v1.copy(m.dir); R.add(m.pos.x, m.pos.y, m.pos.z, v1, 2.2, 0.5, C.white);
        if (m.drop <= 0) { this.particles.spawn({ x: m.pos.x, y: m.pos.y, z: m.pos.z, vx: fl.vel.x, vy: fl.vel.y, vz: fl.vel.z, life: 0.09, s0: 2.6, s1: 1, c0: C.pale, c1: C.orange }); this.particles.sparks(m.pos.x, m.pos.y, m.pos.z, C.orange, 4, 30); }
        continue;
      }
      m.life -= dt;
      if (m.owner === 1 && this.combat?.perfect && m.pos.distanceToSquared(fl.pos) < 19 * 19 && this.combat.returnMissile(m)) continue;
      const tp = m.owner === 0 ? (m.target && m.target.alive ? m.target.pos : null) : (this.playerAlive && m.tracking ? fl.pos : null);
      if (tp) {
        const d = tp.distanceTo(m.pos);
        v1.copy(tp);
        if (m.owner === 0 && m.target) v1.addScaledVector(m.target.vel, Math.min(1, d / m.speed) * 0.8);
        v1.sub(m.pos).normalize();
        turnToward(m.dir, v1, m.turn * D2R * dt);
        const hitR = m.owner === 0 ? (m.target!.radius + 3.5) : 5;
        if (d < hitR) {
          m.active = false;
          if (m.torp) { this.torpBlast(m); continue; }
          this.particles.explosion(m.pos.x, m.pos.y, m.pos.z, 5, [C.graphite, C.orange]);
          this.audio.explosion(false, m.pos);
          if (m.owner === 0) { this.strike(m.target!, m.dmg, m.pos, 'missile', this.vs('missile', m.target!)); this.stats.hits++; } else if (!fl.deflecting) this.damagePlayer(m.dmg, v3.copy(m.pos).addScaledVector(m.dir, -40));
          continue;
        }
        if (m.owner === 1 && fl.deflecting && d < 170) m.tracking = false;
        if (m.owner === 1 && this.rails && m.pos.z < fl.pos.z - 12) { m.tracking = false; m.life = Math.min(m.life, 0.5); }
      }
      const vmax = m.torp ? fl.speed + TORPEDO.speed : m.owner === 0 ? Math.max(WEAPON.missileSpeed + 120, fl.speed + 170) : 178;
      m.speed = Math.min(vmax, m.speed + (m.torp ? 150 : m.owner === 0 ? 420 : 40) * dt);
      m.pos.addScaledVector(m.dir, m.speed * dt);
      if (m.life <= 0 || m.pos.y < this.ground(m.pos.x, m.pos.z) || this.solidHit(m.pos.x, m.pos.y, m.pos.z, 0.5)) {
        if (m.torp) { m.active = false; m.target = null; this.torpBlast(m); continue; }
        m.active = false; this.particles.explosion(m.pos.x, m.pos.y, m.pos.z, 4, [C.graphite, C.orange]);
        this.audio.explosion(false, m.pos);
        if (!this.rails) this.arena.blast(m.pos, 14, m.dmg);
        continue;
      }
      m.smokeT -= dt;
      if (m.smokeT <= 0) {
        m.smokeT = 0.025;
        this.particles.spawn({ x: m.pos.x - m.dir.x * 2, y: m.pos.y - m.dir.y * 2, z: m.pos.z - m.dir.z * 2, life: 0.5, s0: 1.3, s1: 2.4, c0: m.owner === 0 ? C.pale : C.orange, c1: m.owner === 0 ? C.steel : C.smoke, a0: 0.9, a1: 0.15 });
      }
      if (m.torp) {
        // the torpedo: a long white body in a blue glow
        R.add(m.pos.x, m.pos.y, m.pos.z, m.dir, 9, 2.6, C.white); R.add(m.pos.x - m.dir.x * 2, m.pos.y - m.dir.y * 2, m.pos.z - m.dir.z * 2, m.dir, 13, 4.4, C.blue);
        R.add(m.pos.x - m.dir.x * 7, m.pos.y - m.dir.y * 7, m.pos.z - m.dir.z * 7, m.dir, 4, 2.4, C.cyan);
        this.fx.light(m.pos.x, m.pos.y, m.pos.z, C.cyan, 70, 0, 1.1);
        continue;
      }
      R.add(m.pos.x, m.pos.y, m.pos.z, m.dir, 4.5, 1.3, m.owner === 0 ? C.white : C.darkred);
      R.add(m.pos.x - m.dir.x * 3, m.pos.y - m.dir.y * 3, m.pos.z - m.dir.z * 3, m.dir, 2, 1, m.owner === 0 ? C.orange : C.yellow);
      if (m.pos.distanceToSquared(fl.pos) < 420 * 420) this.fx.light(m.pos.x - m.dir.x * 3, m.pos.y - m.dir.y * 3, m.pos.z - m.dir.z * 3, m.owner === 0 ? C.orange : C.red, 30, 0, 0.9);
    }
    this.amb.begin();
    this.fx.draw();
    this.amb.draw();
    R.end();
  }
  // W4: the torpedo goes off: all of it on what it struck, half on everything close by.
  private torpBlast(m: Missile): void {
    const p = m.pos, t = m.target;
    if (t && t.alive) { this.strike(t, m.dmg, p, 'missile', this.vs('missile', t)); this.stats.hits++; }
    for (const q of [...this.targets]) if (q !== t && q.alive && q.pos.distanceTo(p) < TORPEDO.radius + q.radius) this.strike(q, m.dmg * TORPEDO.splash, q.pos, 'missile');
    if (!this.rails) this.arena.blast(p, TORPEDO.radius * 0.6, m.dmg);
    this.particles.explosion(p.x, p.y, p.z, 13, [C.white, C.pale, C.cyan, C.graphite], 0, 0, 0, BLUE);
    for (let i = 0; i < 30; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), sp = TORPEDO.radius / 0.3;
      this.particles.spawn({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * s * sp, vy: u * sp, vz: Math.sin(a) * s * sp, life: 0.3, s0: 3, s1: 0.8, c0: C.white, c1: C.cyan, a0: 1, a1: 0.4 });
    }
    this.fx.light(p.x, p.y, p.z, C.cyan, 220, 0.4, 1.4);
    this.audio.explosion(true, p); this.shake(0.8);
  }
  // W8 and W6: what one of the ship's bolts does after it has struck. True when it flies on.
  private boltOn(b: Bolt, t: Target, at: THREE.Vector3): boolean {
    if (b.mod === 2) {
      // explosive rounds: a small blast on what was struck and everything beside it
      b.mod = 0;
      for (const q of [...this.targets]) if (q.alive && (q === t || q.pos.distanceTo(at) < MOD.boom + q.radius)) this.strike(q, b.dmg * MOD.boomK, q === t ? at : q.pos, 'cannon');
      this.particles.explosion(at.x, at.y, at.z, 4, [C.pale, C.white, C.cyan], 0, 0, 0, BLUE);
      this.audio.explosion(false, at);
    } else if (b.mod === 1) {
      // ricochet rounds: on to the nearest other thing, a little weaker
      let best: Target | null = null, bd = MOD.bounce;
      for (const q of this.targets) { if (q === t || !q.alive || !q.targetable || q.shielded) continue; const d = q.pos.distanceTo(at) - q.radius; if (d < bd) { bd = d; best = q; } }
      if (best) {
        // aimed at where that target will be when the bolt gets there
        const sp = Math.hypot(b.vx, b.vy, b.vz), lead = best.pos.distanceTo(at) / sp;
        v2.copy(best.pos).addScaledVector(best.vel, lead).sub(at); const d = v2.length() || 1;
        b.x = at.x; b.y = at.y; b.z = at.z; b.vx = (v2.x / d) * sp; b.vy = (v2.y / d) * sp; b.vz = (v2.z / d) * sp;
        b.dmg *= MOD.bounceK; b.mod = 0; b.last = t; b.life = Math.max(b.life, d / sp + 0.15); b.life0 = b.life;
        this.particles.sparks(at.x, at.y, at.z, C.teal, 5, 50);
        return true;
      }
    }
    if ((b.pierce ?? 0) > 0) { b.pierce!--; b.last = t; return true; }
    return false;
  }

  // ---- mission flow ---------------------------------------------------------------------
  // ---- 0.22 (C1): the kill chain ---------------------------------------------------------
  // A kill worth `score`: it is paid at the multiplier already earned, and counts toward the next step.
  private chainKill(score: number): void {
    const ch = this.chain;
    ch.sum += ch.mult; ch.kills++; ch.bonus += score * (ch.mult - 1); this.stats.score += score * ch.mult;
    ch.n++; ch.t = this.fight.on ? CHAIN.bossWindow : CHAIN.window;
    const m = Math.min(this.combat ? 10 : CHAIN.max, 1 + Math.floor(ch.n / CHAIN.per));
    if (m > ch.mult) { ch.mult = m; ch.pop = 1; ch.best = Math.max(ch.best, m); this.audio.ring(this.combat ? Math.min(12, m + 3) : m * 2); if (this.playerAlive) this.say('KILL CHAIN X' + m, C.yellow, 1.6); }
    this.stats.bestChain = ch.best; this.stats.chain = clamp((ch.sum / ch.kills - 1) / (CHAIN.full - 1), 0, 1);
  }
  private chainEnd(hit: boolean): void {
    const ch = this.chain;
    if (ch.mult > 1) { ch.lost = 1.4; if (hit && this.playerAlive) this.say('CHAIN BROKEN', C.red, 1.4); }
    ch.n = 0; ch.mult = 1; ch.t = 0;
  }
  private chainClock(dt: number): void {
    const ch = this.chain;
    ch.pop = Math.max(0, ch.pop - dt * 3); ch.lost = Math.max(0, ch.lost - dt);
    // a part of a boss shot away counts as a kill for the chain
    if (this.fight.parts > this.partsSeen) { for (let i = this.partsSeen; i < this.fight.parts; i++) this.chainKill(0); }
    this.partsSeen = this.fight.parts;
    if (ch.n === 0 || !this.playerAlive || this.complete) return;
    // the clock only runs while there is something to shoot
    if (!this.targets.some((t) => t.role === undefined)) return;
    ch.t -= dt;
    if (ch.t <= 0) this.chainEnd(false);
  }

  onCloseUp: ((x: number, y: number, z: number) => void) | null = null;
  onEnemyKilled(e: Enemy): void {
    this.stats.kills++; this.combat?.kill(e); this.chainKill(e.stats.score);
    if (this.arm) this.arms.credit(this.arm); // 0.25 (W10): the weapon that made the kill
    // 0.22 (C2): the leader shot down before any of its wing: the rest break formation and hold their fire
    if (e.leader) {
      const wing = e.wing.filter((q) => q.alive);
      if (wing.length === e.wing.length && wing.length > 0) {
        wing.forEach((q, i) => q.shake(LEADER.shake + i * 0.25, q.sx >= e.sx ? 1 : -1));
        this.stats.score += LEADER.score; this.stats.leaders = (this.stats.leaders ?? 0) + 1;
        if (this.playerAlive) this.say('LEADER DOWN: FORMATION BROKEN  +' + LEADER.score, C.yellow, 2.4);
        this.audio.clear();
      }
    }
    if (e.kind === 'gunship' || e.kind === 'phase' || e.kind === 'scythe' || e.heavy) this.fx.impact(e.pos.x, e.pos.y, e.pos.z); // 0.23 (G8): a big one going down
    // 0.23 (G7): what is shot down falls and burns where it lands; what stood on the ground burns where it stood
    { const g = this.ground(e.pos.x, e.pos.z), sz = 9 * e.size; if (e.pos.y - g < 14) this.amb.scar(e.pos.x, e.pos.z, clamp(sz, 7, 13), rand(9, 14)); else this.amb.wreck(e.pos.x, e.pos.y, e.pos.z, this.rails ? this.flight.speed * 0.8 : e.vel.z * 0.5, sz); }
    if (e.kind === 'shielder' && this.playerAlive) this.drop('repair', e.pos);
    if (this.lockTarget === e) { this.lockTarget = null; this.locked = false; this.lockProgress = 0; }
    if (e.enc === 5) { if (e.kind === 'turret' && this.boss.nodes.some((t) => t.alive)) this.say('TURRET DOWN', C.amber, 1.6); return; }
    const enc = this.encounters[e.enc];
    if (e.kind === 'gunship' && this.playerAlive) {
      // the gunship drops a plasma bomb where the ship can reach it
      this.drop('bomb', e.pos);
    }
    // 0.23 (G10): the last enemy of a wave going down gets a short close-up
    if (enc && this.rails && this.playerAlive && enc.enemies.every((q) => !q.alive)) this.onCloseUp?.(e.pos.x, e.pos.y, e.pos.z);
    if (enc && !enc.cleared && enc.wave >= this.waveList[enc.zone].length && enc.enemies.every((q) => !q.alive && !q.escaped)) this.clearEncounter(enc);
  }
  onEnemyEscaped(e: Enemy): void {
    if (this.lockTarget === e) { this.lockTarget = null; this.locked = false; this.lockProgress = 0; }
  }

  private clearEncounter(enc: Encounter): void {
    enc.cleared = true; this.stats.objectives++;
    if (enc.zone < 5 && this.playerAlive) {
      const before = this.hp; this.hp = Math.min(this.maxHp, this.hp + PLAYER.clearRepair);
      this.say(this.hp > before ? 'AREA CLEAR  ARMOUR +' + Math.round(this.hp - before) : 'AREA CLEAR', C.cyan, 2.6);
      this.audio.clear();
    }
  }

  onBossDying(): void { this.lockTarget = null; this.locked = false; this.banner(this.boss.dyingText, '', 3); for (const b of this.bolts) if (b.owner === 1) b.active = false; for (const m of this.missiles) if (m.owner === 1) m.active = false; }
  onBossDestroyed(): void {
    this.radio('win', 'nero', this.def.radio.win, 6, true);
    const enc = this.encounters[5]; if (!enc.cleared) { enc.cleared = true; this.stats.objectives++; }
    this.stats.score += 2000;
    // 0.20 (B10): the fight is scored: every part shot away, every phase flown without a scratch, and a quick kill
    { const f = this.fight; if (f.on) { f.on = false; f.phases++; if (f.hurt <= 0) f.clean++;
      f.bonus = f.parts * FIGHT.part + f.clean * FIGHT.clean + Math.round(Math.max(0, FIGHT.par - f.t)) * FIGHT.second;
      this.stats.score += f.bonus; this.stats.fight = Math.min(1, (f.clean / Math.max(1, f.phases)) * 0.6 + (f.t < FIGHT.par ? 0.4 : 0)); } }
    this.completeT = 3.2; this.audio.win();
  }

  get objectiveText(): string {
    const enc = this.encounters[this.zone];
    if (!enc) return '';
    if (enc.cleared) return this.zone < 5 ? 'AREA CLEAR' : this.boss.doneText;
    if (this.zone === 5) return this.boss.objective;
    return enc.label;
  }
  get objectiveLeft(): number { const enc = this.encounters[this.zone]; return enc ? enc.enemies.filter((e) => e.alive).length : 0; }

  private mission(dt: number): void {
    const p = this.flight.pos;
    let z = 0;
    for (let i = 0; i < ZONE_Z.length; i++) if (p.z >= ZONE_Z[i]) z = i;
    if (this.encounters[5]?.cleared) z = 5; // once the boss is down the mission stays on its last line, wherever the ship flies
    this.zone = z;
    if (z !== this.msgZone && this.playerAlive) {
      this.msgZone = z;
      this.banner(this.def.name + ' / ' + this.def.zones[z], this.encounters[z].cleared ? '' : this.encounters[z].label, 3.6);
      if (z === 5 && !this.encounters[5].cleared) this.audio.bossWarning();
      if (z === 0) this.radio('start', 'nero', this.def.radio.start);
      if (z === 4 && !this.def.theme.stormZ) this.radio('storm', 'nero', this.def.radio.storm);
    }
    let queued = false;
    for (const enc of this.encounters) {
      if (!enc.active && p.z > enc.trigZ) { enc.active = true; enc.spawned = true; }
      // one area's waves at a time, in order
      if (enc.active && enc.zone < 5 && this.rails && !queued) { this.waves(enc, dt); queued = enc.wave < this.waveList[enc.zone].length; }
    }
    if (!this.checkpoint && p.z > CHECKPOINT.z && this.playerAlive) { this.checkpoint = true; this.saved = { missileLevel: this.missileLevel, bombs: this.bombs }; this.pw.save(); this.say('CHECKPOINT REACHED', C.cyan, 2.5); }
    // dust storm thickens the fog
    const th = this.def.theme, sz = th.stormZ ? th.stormZ.map(far) : [STORM.z0, STORM.z1];
    const s = clamp((p.z - sz[0]) / 260, 0, 1) * clamp((sz[1] - p.z) / 260, 0, 1) * (th.stormDepth ?? 1);
    // 0.20 (A10): the weather follows the fight: the storm comes in when the boss rages or makes its last stand
    const hot = !this.rails && this.boss.active && this.boss.state !== 'dead' && this.boss.state !== 'dormant' && (this.boss.rage || this.boss.last);
    this.storm += (Math.max(s, hot ? 0.35 : 0) - this.storm) * Math.min(1, dt * (hot ? 0.5 : 2));
    shared.uStorm.value = this.storm;
    if (th.stormZ && th.stormZ[0] > 0 && this.storm > 0.3) this.radio('storm', 'nero', this.def.radio.storm);
    shared.uFogNear.value = th.fogNear + (15 - th.fogNear) * this.storm;
    shared.uFogFar.value = th.fogFar + (330 - th.fogFar) * this.storm;
    shared.uFogCol.value.copy(FOG_CLEAR).lerp(FOG_STORM, this.storm);
  }

  // ---- trails, dust, exhaust ---------------------------------------------------------------
  private effects(dt: number): void {
    const fl = this.flight, P = this.particles, r = this.rig;
    if (this.playerAlive) {
      // engine ribbons laid along the path actually flown; long and bright under boost
      fl.local(r.engineL, v1); fl.local(r.engineR, v2);
      if (!this.trailInit) { this.trailL.copy(v1); this.trailR.copy(v2); this.trailInit = true; }
      const boost = fl.boosting;
      const n = Math.min(8, Math.max(1, Math.ceil(v1.distanceTo(this.trailL) / 2.4)));
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        for (const [a, b] of [[this.trailL, v1], [this.trailR, v2]] as [THREE.Vector3, THREE.Vector3][]) {
          // they drift after the ship, so the ribbon stays in view instead of rushing past the camera
          P.spawn({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, vx: fl.vel.x * 0.6, vy: fl.vel.y * 0.6, vz: fl.vel.z * 0.6, life: boost ? 0.5 : 0.4, s0: boost ? 1.15 : 0.76, s1: 0.25, c0: boost ? C.pale : C.cyan, c1: C.blue, a0: 0.55, a1: 0, glow: 1 });
        }
      }
      this.trailL.copy(v1); this.trailR.copy(v2);
      if (boost && !this.freezePlayer) this.fx.light((v1.x + v2.x) / 2 - fl.fwd.x * 6, (v1.y + v2.y) / 2 - fl.fwd.y * 6, (v1.z + v2.z) / 2 - fl.fwd.z * 6, C.cyan, 44, 0, 0.7);
      // boost lights with a ring of flame off both nozzles
      if (this.boostFlare > 0.95) for (const e of [v1, v2]) for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        P.spawn({ x: e.x, y: e.y, z: e.z, vx: fl.vel.x * 0.6 + (fl.right.x * Math.cos(a) + fl.up.x * Math.sin(a)) * 26, vy: fl.vel.y * 0.6 + (fl.right.y * Math.cos(a) + fl.up.y * Math.sin(a)) * 26, vz: fl.vel.z * 0.6 + (fl.right.z * Math.cos(a) + fl.up.z * Math.sin(a)) * 26, life: 0.28, s0: 1.5, s1: 0.4, c0: C.pale, c1: C.cyan, a0: 1, a1: 0.2 });
      }
      // wing tips: ribbons through a barrel roll, a wisp of vapour in hard turns
      fl.local(r.tipPosL, v3); fl.local(r.tipPosR, v4);
      if (!this.tipInit) { this.tipL.copy(v3); this.tipR.copy(v4); this.tipInit = true; }
      const rolling = fl.barrel > 0 || (fl.autoT > 0 && Math.abs(fl.rollRate) > 100);
      const g = Math.hypot(fl.pitchRate / TUNE.pitch, fl.yawRate / TUNE.yaw);
      const tips: [THREE.Vector3, THREE.Vector3, boolean][] = [[this.tipL, v3, r.tipL.visible], [this.tipR, v4, true]];
      if (rolling) {
        for (const [a, b, on] of tips) {
          if (!on) continue;
          const m = Math.min(10, Math.max(1, Math.ceil(a.distanceTo(b) / 0.8)));
          for (let i = 1; i <= m; i++) { const t = i / m; P.spawn({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, vx: fl.vel.x * 0.6, vy: fl.vel.y * 0.6, vz: fl.vel.z * 0.6, life: 0.6, s0: 0.3, s1: 0.08, c0: C.white, c1: C.cyan, a0: 1, a1: 0.2 }); }
        }
      } else if (this.life && Math.abs(fl.bank) > 0.38) {
        for (const [, b, on] of tips) if (on) P.spawn({ x:b.x, y:b.y, z:b.z, vx:fl.vel.x*.35,vy:fl.vel.y*.35,vz:fl.vel.z*.35,life:.55,s0:.43,s1:1.4,c0:0xffffff,c1:0xbcecf8,a0:.62,a1:0,glow:.08 });
      } else if (g > 0.7 || boost || Math.abs(fl.rollRate) > 300) {
        for (const [, b, on] of tips) if (on) P.spawn({ x: b.x, y: b.y, z: b.z, vx: fl.vel.x * 0.6, vy: fl.vel.y * 0.6, vz: fl.vel.z * 0.6, life: 0.4, s0: 0.3, s1: 0.1, c0: C.pale, a0: 1, a1: 0.2 });
      }
      this.tipL.copy(v3); this.tipR.copy(v4);
      // damage: grey smoke from the cowling, then black smoke and sparks from the torn wing
      const hf = this.hp / this.maxHp;
      if (hf < 0.6 && !this.freezePlayer && Math.random() < dt * (hf < 0.3 ? 26 : 12)) {
        v3.set(-1.5, 1.2, -4.6); fl.local(v3, v3);
        P.spawn({ x: v3.x, y: v3.y, z: v3.z, vx: fl.vel.x * 0.5 + rand(-3, 3), vy: fl.vel.y * 0.5 + rand(2, 7), vz: fl.vel.z * 0.5 + rand(-3, 3), life: rand(0.5, 0.9), s0: 0.6, s1: 2.0, c0: hf < 0.3 ? C.graphite : C.steel, c1: C.smoke, a0: 0.6, a1: 0.04 });
      }
      if (!r.tipL.visible && !this.freezePlayer) {
        v3.copy(r.tipPosL).multiplyScalar(0.8); fl.local(v3, v3);
        if (Math.random() < dt * 20) P.spawn({ x: v3.x, y: v3.y, z: v3.z, vx: fl.vel.x * 0.5, vy: fl.vel.y * 0.5 + rand(1, 5), vz: fl.vel.z * 0.5, life: rand(0.5, 0.8), s0: 0.5, s1: 1.7, c0: C.shadow, c1: C.smoke, a0: 0.7, a1: 0.04 });
        if (Math.random() < dt * 9) for (let i = 0; i < 3; i++) P.spawn({ x: v3.x, y: v3.y, z: v3.z, vx: fl.vel.x * 0.75 + rand(-14, 14), vy: fl.vel.y * 0.75 + rand(-6, 14), vz: fl.vel.z * 0.75 + rand(-14, 14), life: rand(0.15, 0.32), s0: 0.36, s1: 0.1, c0: C.yellow, c1: C.orange, grav: 40 });
      }
      // rapid fire: gold dust off the hull
      if (this.pw.rapidT > 0 && Math.random() < dt * 34) {
        v3.set(rand(-6, 6), rand(-0.5, 1.5), rand(-6, 8)); fl.local(v3, v3);
        P.spawn({ x: v3.x, y: v3.y, z: v3.z, vx: fl.vel.x * 0.8, vy: fl.vel.y * 0.8 + 4, vz: fl.vel.z * 0.8, life: 0.3, s0: 0.5, s1: 0.2, c0: C.yellow, c1: C.amber });
      }
    } else this.tipInit = false;
    this.boostFlare = Math.max(0, this.boostFlare - dt * 3.4);
    // dust motes ahead of the ship; thick puffs inside the storm
    this.dustT += dt * (26 + this.storm * 230 + fl.speed * 0.12);
    const low = fl.pos.y - this.ground(fl.pos.x, fl.pos.z) < 90;
    while (this.dustT > 1) {
      this.dustT -= 1;
      const d = rand(40, 190), sx = rand(-75, 75), sy = rand(-40, 40);
      v3.copy(fl.pos).addScaledVector(fl.velDir, d).addScaledVector(fl.right, sx).addScaledVector(fl.up, sy);
      if (v3.y < this.ground(v3.x, v3.z)) continue;
      const du = this.def.theme.dust;
      if (this.storm > 0.2 && Math.random() < 0.3) P.spawn({ x: v3.x, y: v3.y, z: v3.z, vx: 26, vy: rand(-3, 3), vz: -12, life: 1.3, s0: rand(7, 16), c0: Math.random() < 0.5 ? du[2] : du[3], a0: 0.34, a1: 0.05 });
      else if (this.storm > 0.2 || low) P.spawn({ x: v3.x, y: v3.y, z: v3.z, vx: 12 + this.storm * 30, vz: -6, life: 0.9, s0: 0.6, c0: du[0], a0: 0.9, a1: 0.3 });
    }
  }

  // ---- visuals for the ship ---------------------------------------------------------------------
  private syncShip(dt: number): void {
    const fl = this.flight, r = this.rig, pw = this.pw, s = SUNLANCE_SCALE, t = this.time;
    const e = (tau: number) => (dt > 0 ? 1 - Math.exp(-dt / tau) : 1);
    r.root.position.copy(fl.pos); r.root.quaternion.copy(fl.q);
    // Flight already eases the bank. A second spring delays quick reversals.
    const pi = fl.pitchRate / TUNE.pitch, yi = fl.yawRate / TUNE.yaw, ri = fl.rollRate / TUNE.roll;
    // the nose leads a climb or dive, lifts on the brake and tucks down under boost
    const moving = fl.speed > 1;
    this.noseVis += ((moving ? -pi * 0.09 + (fl.braking ? -0.1 : fl.boosting ? 0.045 : 0) : 0) - this.noseVis) * e(0.14);
    r.tilt.rotation.set(this.noseVis, 0, fl.bank);
    // variable wings: swept back at speed and under boost, spread forward on the brake
    const k = clamp((fl.speed - TUNE.cruise) / (TUNE.boostSpeed - TUNE.cruise), 0, 1);
    this.sweepVis += ((fl.boosting ? 0.36 : fl.braking && moving ? -0.17 : k * 0.22) - this.sweepVis) * e(0.16);
    r.wingL.rotation.y = this.sweepVis; r.wingR.rotation.y = -this.sweepVis;
    const air = fl.braking && moving ? 0.55 : 0; // both flaps down as an air brake
    r.flapL.rotation.x = clamp(-pi * 0.5 + ri * 0.5 + air, -0.6, 0.75); r.flapR.rotation.x = clamp(-pi * 0.5 - ri * 0.5 + air, -0.6, 0.75);
    // exhausts stretch with the throttle and flare when boost lights
    const thr = clamp((fl.speed - 40) / 150, 0.15, 1) + (fl.throttleIn > 0 ? 0.25 : 0) - (fl.braking ? 0.2 : 0);
    this.flameLen += ((fl.boosting ? 5.6 : 0.6 + thr * 1.6) - this.flameLen) * e(0.09);
    const hf = this.hp / this.maxHp, hurt = this.playerAlive && !this.freezePlayer;
    for (const [fm, cm, side] of [[r.flameL, r.coreL, 0], [r.flameR, r.coreR, 1]] as [THREE.Mesh, THREE.Mesh, number][]) {
      let len = this.flameLen * (0.85 + Math.random() * 0.25) * (1 + this.boostFlare * 0.9);
      let wid = (fl.boosting ? 1.05 : 0.8) * (1 + this.boostFlare * 0.7);
      // a battered ship: the right engine coughs
      if (hurt && hf < 0.3 && side === 1 && Math.sin(t * 23) + Math.sin(t * 7.3) > 0.7) { len *= 0.2; wid *= 0.6; }
      fm.scale.set(wid, wid, len); cm.scale.set(wid * 0.5, wid * 0.5, len * 1.25);
    }
    // Nero looks where he is flying
    this.headYaw += (clamp(-yi, -1, 1) * 0.75 - this.headYaw) * e(0.12); this.headPitch += (clamp(-pi, -1, 1) * 0.3 - this.headPitch) * e(0.12);
    r.head.rotation.set(this.headPitch, this.headYaw, 0);
    // cannons for the level carried, and where their muzzles are
    r.guns.forEach((g, i) => { for (const m of g) m.visible = i === pw.cannon - 1; });
    r.gunL.z = r.gunR.z = GUN_MUZZLE[pw.cannon - 1] * s;
    // micro missiles sit on the racks while a salvo is ready
    const ready = this.missileCd <= 0, slide = clamp(this.missileCd / 0.35, 0, 1);
    r.missiles.forEach((m, i) => { m.visible = (i % 3) < this.missileLevel && this.missileCd < 0.35; m.position.z = (RACK.z - slide * 2.4) * s; });
    void ready;
    // the blast gathers at the muzzles as it charges
    const ch = pw.charge, full = ch >= 1;
    for (const [m, g] of [[r.chargeL, r.gunL], [r.chargeR, r.gunR]] as [THREE.Mesh, THREE.Vector3][]) {
      m.visible = ch > 0.15 && hurt;
      m.position.set(g.x, g.y, g.z + 0.3);
      m.scale.setScalar(full ? 1.5 + Math.sin(t * 30) * 0.35 : 0.3 + ch * 1.0);
    }
    // wear: scorched plates, then a wing tip gone
    for (const m of r.scorch[0]) m.visible = hf < 0.6;
    for (const m of r.scorch[1]) m.visible = hf < 0.35;
    const torn = hf < 0.3;
    r.tipL.visible = !torn; r.stubL.visible = torn;
    // lights: red to port, green to starboard, a double white flash on the spine
    const lit = (t % 1.3) < 0.75, sp = t % 1.5;
    r.navL.visible = lit && !torn; r.navR.visible = lit;
    r.strobe.visible = sp < 0.07 || (sp > 0.17 && sp < 0.24);
    // rapid fire runs the hull gold
    r.mat.uniforms.uFlash.value = pw.rapidT > 0 ? 0.2 + Math.sin(t * 13) * 0.09 : 0;
    (r.mat.uniforms.uFlashCol.value as THREE.Color).setHex(C.amber);
    // shield: a shell of panels that shimmers, and flares white when it takes a hit
    const hit = pw.shieldFlash > 0.3;
    r.shell.visible = hurt && pw.shield > 0;
    if (r.shell.visible) {
      r.shell.rotation.y += dt * 0.5; r.shell.rotation.x += dt * 0.23;
      r.shellMat.uniforms.uDither.value = hit ? 0.62 : 0.07 + pw.shield * 0.025 + Math.sin(t * 5) * 0.035;
      r.shellMat.uniforms.uFlash.value = hit ? 1 : 0;
    }
    shared.uShip.value.copy(this.playerAlive ? fl.pos : v1.set(0, -9999, 0));
    this.look.update(dt);
  }

  // Swap the ship for one in another paint scheme.
  setPaint(p: Paint): void { if (p !== this.rig.paint) this.rebuild(p, this.fitNow()); }
  // 0.24: what the ship carries beyond its paint: the upgrades that can be seen, nose art and marks.
  private fitNow(): Fit { const u = this.up, L = (id: string) => level(u, id); return { ...this.want, armour: L('armour'), tank: L('tank'), coils: L('coils'), cooling: L('cooling'), racks: L('racks'), bay: L('bay') }; }
  // The ship is built again when what it carries has changed (an upgrade bought, another nose art, more kill marks).
  refit(): void {
    const f = this.fitNow(), g = this.rig.fit;
    if ((Object.keys(f) as (keyof Fit)[]).every((k) => f[k] === g[k])) return;
    this.rebuild(this.rig.paint, f);
  }
  private rebuild(p: Paint, f: Fit): void {
    const old = this.rig, head = old.head.visible;
    this.scene.remove(old.root);
    old.root.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    this.rig = buildSunlance(p, f);
    this.rig.root.visible = old.root.visible; this.rig.head.visible = head;
    this.scene.add(this.rig.root);
    if (p !== old.paint) this.pw.repaint(p);
    this.syncShip(0);
  }

  // ---- menu: the ship turns on the pad's turntable ----------------------------------------------
  menuPose(): void {
    const pad = this.level.padPos;
    this.launch = null; this.seat = null;
    this.refit();
    this.flight.place(pad.x, pad.y + PAD_REST, pad.z, this.turn, 0, 0, 0);
    this.rig.root.visible = true; this.turntable.rotation.y = this.turn;
    this.neroMesh.visible = true; this.rig.head.visible = false; // he is standing by the pad, not sitting in it
    this.syncShip(0);
    for (const f of [this.rig.flameL, this.rig.flameR, this.rig.coreL, this.rig.coreR]) f.scale.set(0.001, 0.001, 0.001);
    this.rig.shell.visible = false; this.rig.chargeL.visible = this.rig.chargeR.visible = false;
    for (const sc of this.rig.scorch) for (const m of sc) m.visible = false;
    this.rig.tipL.visible = true; this.rig.stubL.visible = false; this.rig.missiles.forEach((m, i) => { m.visible = i % 3 === 0; });
    this.look.pad(); // 0.24: gear down, canopy open
    shared.uStorm.value = 0; shared.uFogNear.value = this.def.theme.fogNear; shared.uFogFar.value = this.def.theme.fogFar; shared.uFogCol.value.copy(FOG_CLEAR);
  }
  menuSpin(dt: number): void {
    this.time += dt; shared.uTime.value = this.time;
    this.level.animate(this.time);
    this.turn += dt * 0.3;
    this.menuPose();
    // Nero shifts his weight and follows the nose round
    this.neroMesh.rotation.y = 2.5 + Math.sin(this.time * 0.4) * 0.3;
    this.zone = 0; this.storm = 0;
    // the pad's floodlights: whichever side of the ship is turned from the sun still reads
    const pad = this.level.padPos;
    this.fx.light(pad.x + Math.sin(MENU_LIGHT) * 34, pad.y + 20, pad.z + Math.cos(MENU_LIGHT) * 34, C.pale, 78, 0, 0.6);
    this.fx.update(dt);
    this.particles.update(dt);
  }
  // Clear the board for the menu scene.
  menuReset(): void { this.particles.clear(); this.fx.reset(); this.amb.reset(); this.life?.reset(); this.combat?.reset(); this.particles.update(0); this.boltR.begin(); this.boltR.end(); this.amb.begin(); this.amb.dull.end(); this.menuPose(); }

  // ---- mission intro: the story, the briefing, a look at the world, and the drop onto the rail ----
  brief: Briefing | null = null;
  skipBrief = false; // tests
  briefEnd: (() => void) | null = null; // what follows it (the launch off the pad, on Koran)
  startBrief(o: { prologue: boolean; drop: boolean; only?: Phase[] }, then: (() => void) | null = null): boolean {
    if (this.skipBrief) return false;
    this.particles.clear();
    this.briefEnd = then;
    this.brief = new Briefing(this, o);
    return true;
  }
  private stepBrief(dt: number, c: Controls): void {
    const b = this.brief!;
    b.update(dt, c);
    this.fx.update(dt);
    this.particles.update(dt);
    this.syncShip(dt);
    this.radioT = 0; this.radioBusy = 0; this.radioQ.length = 0; this.still = null; this.bannerT = 0; this.noticeT = 0; this.hurtFlash = 0;
    const drop = !b.done && b.phase === 'drop';
    this.audio.engine(drop ? 200 : 0, drop && this.flight.boosting, drop);
    if (b.done) {
      this.brief = null; this.syncShip(0);
      const then = this.briefEnd; this.briefEnd = null;
      if (then) then();
    }
  }
  // the ship's exhaust and trails while the intro flies it
  dropFx(dt: number): void { this.effects(dt); }

  // ---- launch: spool up on the pad, lift, and away down the canyon ------------------------------
  skipLaunch = false; // tests
  chargeFree = false; // tests: the charge shot is built in, as it was before 0.30
  // 0.34: the cockpit close-up (asked for by Philip). Before the launch the camera goes to Nero in his seat: over the
  // nose as the canopy comes down over him, then in close and head on as he drops his visor and it lights. Nothing
  // is said in it; fire skips it and the launch with it. Otherwise the launch follows as it always did.
  startSeat(): void {
    if (this.skipLaunch) return;
    this.seat = { t: 0, dur: SEAT.len };
    this.look.gear = 1; this.look.canopy = 1;
    this.turntable.rotation.y = this.turn;
    this.particles.clear();
  }
  private stepSeat(dt: number, c: Controls): void {
    const S = this.seat!, fl = this.flight, pad = this.level.padPos, t0 = S.t;
    S.t += dt;
    if (S.t > 0.5 && (c.fire || c.missile || c.bomb)) { this.seat = null; this.look.canopy = 0; this.startLaunch(true); if (this.launch) this.launch.t = this.launch.dur; return; } // fire skips the close-up and the launch after it
    const t = S.t, at = (x: number) => t0 < x && t >= x;
    fl.place(pad.x, pad.y + PAD_REST, pad.z, this.turn, 0, 0, 0);
    fl.boosting = false; fl.braking = false; fl.throttleIn = 0; fl.speed = 0;
    if (at(0.9)) this.audio.servo();              // the canopy starts down
    if (at(1.65)) this.audio.clank();             // and locks
    if (at(2.0)) { this.look.glint(); this.audio.lockOn(); } // his visor lights as the ship's systems come up
    this.effects(dt);
    this.fx.update(dt);
    this.particles.update(dt);
    this.syncShip(dt);
    this.radioTick(dt); this.bannerT = Math.max(0, this.bannerT - dt);
    this.audio.engine(8 + 30 * clamp(t / S.dur, 0, 1), false, true);
    if (S.t >= S.dur) { this.seat = null; this.startLaunch(true); }
  }
  startLaunch(fromSeat = false): void {
    if (this.skipLaunch) return;
    this.launch = { t: 0, dur: 4.0 };
    this.look.gear = 1; if (!fromSeat) this.look.canopy = 1; // 0.24: off the pad with the gear down and the canopy coming shut (0.34: it is already shut after the close-up)
    this.turntable.rotation.y = this.turn;
    this.particles.clear();
    this.radioDone.delete('launch');
    this.radio('launch', 'nero', RADIO.launch, 3.2);
  }
  // Heading off the pad: toward the mouth of the canyon.
  launchYaw(): number { const pad = this.level.padPos, r = this.railAt(START.z + 200); return Math.atan2(r.x - pad.x, START.z + 200 - pad.z); }
  private stepLaunch(dt: number, c: Controls): void {
    const L = this.launch!, fl = this.flight, P = this.particles, pad = this.level.padPos;
    L.t += dt;
    if (L.t > 0.6 && L.t < L.dur - 0.2 && (c.fire || c.missile || c.bomb)) L.t = L.dur;
    const t = L.t, sm = (k: number) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
    const yaw0 = this.turn, yaw1 = this.launchYaw();
    // 0 to 1.3 s: the turntable brings the nose round and the engines spool; then lift; then full burn
    let dy = yaw1 - yaw0; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const yaw = yaw0 + dy * sm(t / 1.3);
    this.turntable.rotation.y = yaw;
    const lift = sm((t - 1.3) / 1.3) * 11, burn = Math.max(0, t - 2.6), run = 0.5 * 300 * burn * burn;
    // the pad sits under the mesa wall, so the nose comes up and the burn goes over the rim
    const CL = 0.72, pitch = sm((t - 1.3) / 0.8) * 0.14 + sm((t - 2.0) / 0.6) * (CL - 0.14);
    const sp = t < 1.3 ? 0.5 : t < 2.6 ? 12 : 60 + burn * 300;
    fl.place(pad.x + Math.sin(yaw) * run * Math.cos(CL), pad.y + PAD_REST + lift + run * Math.sin(CL), pad.z + Math.cos(yaw) * run * Math.cos(CL), yaw, pitch, 0, sp);
    fl.boosting = t >= 2.6; fl.braking = t > 1.3 && t < 2.5; fl.throttleIn = 1; fl.speed = t < 2.6 ? 40 + sm(t / 1.3) * 110 : 300;
    if (t >= 2.6 && t - dt < 2.6) { this.boostFlare = 1; this.audio.boostStart(); this.shake(0.6); }
    // dust blown off the pad while the ship is close to it
    if (t > 0.5 && t < 3.0 && Math.random() < dt * 70) {
      const a = Math.random() * Math.PI * 2, d = rand(4, 11), k = t < 1.3 ? 0.5 : 1;
      P.spawn({ x: pad.x + Math.cos(a) * d, y: pad.y + 2.9, z: pad.z + Math.sin(a) * d, vx: Math.cos(a) * 15 * k, vy: rand(0.5, 3), vz: Math.sin(a) * 15 * k, life: rand(0.5, 0.9), s0: 0.8, s1: rand(2.2, 3.6), c0: C.sandHi, c1: C.desert2, a0: 0.5, a1: 0.03, drag: 1.6 });
    }
    this.effects(dt);
    this.fx.update(dt);
    P.update(dt);
    this.syncShip(dt);
    fl.speed = sp;
    this.radioTick(dt); this.bannerT = Math.max(0, this.bannerT - dt);
    this.audio.engine(t < 2.6 ? 30 + sm(t / 2.6) * 120 : 260, t >= 2.6, true);
    if (L.t >= L.dur) {
      this.launch = null;
      fl.resetRail(START.z);
      this.trailInit = false; this.tipInit = false; this.turntable.rotation.y = this.turn;
      this.syncShip(0);
    }
  }

  // ---- results: the Sunlance circles the wreck and rolls ------------------------------------------
  private victoryLap(dt: number): void {
    const fl = this.flight, o = this.boss.origin;
    this.lapT += dt;
    const a = -this.lapT * 0.34 + 2.2, R = this.boss.lapR, E = 1.3, x = o.x + Math.cos(a) * R, z = o.z + Math.sin(a) * R * E; // wide of the rig's arms, inside the rock pillars
    // heading along the path; banked into the turn, with a full roll every few seconds
    const vx = Math.sin(a) * R, vz = -Math.cos(a) * R * E;
    const cyc = this.lapT % 4.5, roll = -0.75 + (cyc < 0.8 ? (1 - Math.pow(1 - cyc / 0.8, 1.7)) * Math.PI * 2 : 0);
    fl.place(x, o.y + this.boss.lapY + Math.sin(this.lapT * 0.7) * 8, z, Math.atan2(vx, vz), Math.cos(this.lapT * 0.7) * 0.06, roll, 80);
    fl.barrel = cyc < 0.8 ? 0.1 : 0; // wing-tip ribbons through the roll
    this.rig.root.visible = true;
  }
}
