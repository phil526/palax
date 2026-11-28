import { CUTS, LEN, far, ins, old } from './level/far';
import { Viewer } from './ui/viewer';
import { shared } from './render/materials';
import { MEDAL, MEDAL_SHORT, Rank, better, points, rankOf, salvage } from './game/grade';
import { COST, UPGRADES, level as upLevel, spent } from './game/upgrades';
import * as THREE from 'three';
import { Audio, SOUND_TEST } from './audio';
import { RES_PRESETS, TUNE } from './config';
import { ChaseCamera, VIEWS } from './game/camera';
import { Controls, Input } from './game/input';
import { World } from './game/world';
import { modelByName } from './entities/models';
import { PAINTS, PAINT_LOCKS, PAINT_NAMES, Paint } from './entities/sunlance';
import { CAMPAIGN, LevelId } from './level/level';
import { LEVELS, built, nextLevel } from './level/levels';
import { C, KORAN_PALETTE, css } from './palette';
import { PixelRenderer } from './render/pixel';
import { ACTION_LABELS, DEFAULT_KEYS, Settings, hasSaved, keyName, loadSettings, saveSettings } from './settings';
import { drawText } from './ui/font';
import { ARCHIVE, Entry, MOMENTS, PROLOGUE, STORY, Shelf, WINGMEN } from './story';
import { drawBrief } from './ui/briefhud';
import { COL, Hud } from './ui/hud';
import { Menu, drawMenu, updateMenu } from './ui/menus';

const ZERO: Controls = { pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false, fire: false, lock: false, missile: false, bomb: false, dodge: 0 };
const params = new URLSearchParams(location.search);
const TEST = params.has('test');
const OPEN = (TEST && !params.has('locked')) || params.has('unlock'); // every mission open (tests, and for looking round)
export const VERSION = '0.16';
const DIFF = ['EASY', 'NORMAL', 'HARD'];
const MENU_CAM = { a: 2.5, r: 21, h: 7.5, look: 1.9, side: -2.5, fov: 46 };
export const PAINT_GOALS = { score: 8000, kills: 50 };

class Game {
  // test pages with nothing saved draw the small picture (software rendering is slow) unless they ask: &res=1
  settings: Settings = ((): Settings => { const s = loadSettings(), r = params.get('res'); if (TEST) { if (r !== null && RES_PRESETS[Number(r)]) s.res = Number(r); else if (!hasSaved()) s.res = 0; } return s; })();
  audio = new Audio();
  px: PixelRenderer;
  hud: Hud;
  input: Input;
  world: World;
  cam: THREE.PerspectiveCamera;
  chase: ChaseCamera;
  mode: 'menu' | 'play' = 'menu';
  menu: Menu | null = null;
  stack: Menu[] = [];
  debug = false;
  frozen = false; // tests step the simulation themselves
  private wasCine = false;
  camOverride: { pos: number[]; look: number[]; fov: number } | null = null; // developer camera
  sheet: { scene: THREE.Scene; cam: THREE.PerspectiveCamera } | null = null; // developer model sheet
  private last = performance.now();
  private t = 0;
  private fps = 60;
  private restartHold = 0;
  private endShown = false;
  private logo: HTMLCanvasElement;
  private wasLocked = false;
  private remap: string | null = null;
  private tris = 0;
  private paintView: Paint = 'white'; // the scheme on the turntable (it may still be locked)
  private newPaints: Paint[] = [];    // earned in the run that just ended

  constructor() {
    const gl = document.getElementById('gl') as HTMLCanvasElement;
    const hudC = document.getElementById('hud') as HTMLCanvasElement;
    const view = document.getElementById('view') as HTMLElement;
    const [w, h] = RES_PRESETS[this.settings.res] ?? RES_PRESETS[0];
    this.px = new PixelRenderer(gl, hudC, view, w, h, KORAN_PALETTE);
    this.px.integer = this.settings.integer; this.px.layout();
    this.hud = new Hud(hudC);
    this.cam = new THREE.PerspectiveCamera(TUNE.fov, w / h, 1, 3400);
    this.chase = new ChaseCamera(this.cam);
    this.input = new Input(hudC, this.settings, () => ({ w: this.hud.w, h: this.hud.h }));
    this.input.onFirstGesture = () => { this.audio.start(); this.audio.setVolume(this.settings.volume); this.audio.setMusic(this.settings.music); };
    this.world = new World(this.audio);
    this.world.onPalette = (p) => this.px.setPalette(p);
    this.world.onShake = (a) => this.chase.addShake(a);
    this.world.skipLaunch = TEST && !params.has('launch'); // tests go straight onto the rail unless they ask for the launch
    this.world.skipBrief = TEST && !params.has('brief');   // and past the mission intro unless they ask for that
    this.logo = this.makeLogo();
    this.applySettings();
    window.addEventListener('blur', () => { if (this.running) this.pause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.running) this.pause(); });
    this.openMain();
    const lv = params.get('level') as LevelId | null;
    if (lv && built(lv)) { this.level = lv; this.startMission(false, true); }
    else if (params.has('autostart')) { this.level = 'koran'; this.startMission(false, true); }
    requestAnimationFrame(() => this.loop());
  }

  get running(): boolean { return this.mode === 'play' && !this.menu; }

  // Developer view: each named model from three sides (three-quarter, top, rear chase), far above the level.
  showSheet(names: string[], size = 30): void {
    const scene = new THREE.Scene();
    const Y = 4000, n = names.length;
    names.forEach((name, i) => {
      const y = Y + ((n - 1) / 2 - i) * size * 1.15;
      const views: [number, (o: THREE.Object3D) => void][] = [
        [-1.25, (o) => { o.rotation.set(0.5, -2.5, 0, 'YXZ'); }],
        [0, (o) => { o.rotation.set(Math.PI / 2, 0, Math.PI, 'ZXY'); }],
        [1.25, (o) => { o.rotation.set(0.42, Math.PI, 0, 'XYZ'); }],
      ];
      for (const [col, orient] of views) {
        const o = modelByName(name); if (!o) continue;
        const holder = new THREE.Group(); orient(o); holder.add(o); holder.position.set(col * size, y, 0); scene.add(holder);
      }
    });
    const cam = new THREE.PerspectiveCamera(12, this.px.w / this.px.h, 10, 5000);
    const dist = (n * size * 1.15) / 2 / Math.tan((6 * Math.PI) / 180) * 1.05;
    cam.position.set(0, Y, Math.max(dist, size * 3.6 / (this.px.w / this.px.h) / Math.tan((6 * Math.PI) / 180) / 2 * 1.05));
    cam.lookAt(0, Y, 0);
    this.sheet = { scene, cam };
  }

  // The camera view: chase, far or cockpit. V or C, the controller's View button, CAM on touch, or Settings.
  setView(i: number): void {
    const s = this.settings;
    s.view = ((i % VIEWS.length) + VIEWS.length) % VIEWS.length; this.chase.view = s.view;
    if (this.mode === 'play') { this.chase.snap(this.world.flight); this.world.say(VIEWS[s.view] + ' VIEW', C.cyan, 1.4); }
    saveSettings(s);
  }

  private applySettings(): void {
    const s = this.settings;
    this.world.flight.autoLevel = s.autoLevel;
    this.chase.shakeOn = s.shake; this.chase.view = s.view;
    this.audio.setVolume(s.volume); this.audio.setMusic(s.music);
    this.px.integer = s.integer; this.px.layout(); this.px.setInk(s.ink);
    saveSettings(s);
  }

  // smallest picture to sharpest, whatever order the presets were added in
  private resStep(d: number): void { const o = RES_PRESETS.map((_, i) => i).sort((a, b) => RES_PRESETS[a][0] - RES_PRESETS[b][0]); this.setRes(o[(o.indexOf(this.settings.res) + d + o.length) % o.length]); }
  private setRes(i: number): void {
    this.settings.res = (i + RES_PRESETS.length) % RES_PRESETS.length;
    const [w, h] = RES_PRESETS[this.settings.res];
    this.px.setResolution(w, h);
    this.hud.resize();
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.input.layoutTouch();
    saveSettings(this.settings);
  }

  private makeLogo(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    const sc = 6; c.width = 5 * 6 * sc + 8; c.height = 7 * sc + 8;
    const g = c.getContext('2d')!; g.imageSmoothingEnabled = false;
    drawText(g, 'PALAX', 4, 4, css(C.navy), 0, sc, null);
    drawText(g, 'PALAX', 2, 2, css(C.orange), 0, sc, null);
    const f = document.createElement('canvas'); f.width = c.width; f.height = c.height;
    const fg = f.getContext('2d')!; fg.imageSmoothingEnabled = false;
    drawText(fg, 'PALAX', 0, 0, css(C.white), 0, sc, null);
    fg.globalCompositeOperation = 'source-atop';
    fg.fillStyle = css(C.pale); fg.fillRect(0, 0, c.width, sc);
    fg.fillStyle = css(C.steel); fg.fillRect(0, sc * 4, c.width, sc * 3);
    fg.fillStyle = css(C.cyan); fg.fillRect(0, sc * 4, c.width, 2);
    fg.fillStyle = css(C.gunmetal); fg.fillRect(0, sc * 6, c.width, sc);
    g.drawImage(f, 0, 0);
    return c;
  }

  // ---- menus -------------------------------------------------------------------
  private open(m: Menu, push = true): void { if (push && this.menu) this.stack.push(this.menu); this.menu = m; this.input.releaseLock(); this.input.wantLock = false; }
  private back(): void { this.menu = this.stack.pop() ?? null; if (!this.menu && this.mode === 'play') this.resume(); }

  level: LevelId = 'koran'; // the mission PLAY starts
  // A mission is open once the one before it has been flown to the end.
  isOpen(id: LevelId): boolean { const i = CAMPAIGN.indexOf(id); return built(id) && (OPEN || i === 0 || this.settings.cleared.includes(CAMPAIGN[i - 1])); }

  private openMain(): void {
    this.mode = 'menu'; this.stack = []; this.endShown = false;
    this.world.brief = null; this.audio.music(null);
    this.world.loadLevel('koran'); // the hangar pad is on Koran
    this.level = (CAMPAIGN.includes(this.settings.level as LevelId) && this.isOpen(this.settings.level as LevelId)) ? this.settings.level as LevelId : 'koran';
    this.paintView = this.settings.paint as Paint;
    this.world.setPaint(this.paintView);
    this.world.menuReset();
    const paint = (d: number) => {
      this.paintView = PAINTS[(PAINTS.indexOf(this.paintView) + d + PAINTS.length) % PAINTS.length];
      this.world.setPaint(this.paintView); this.world.menuPose();
      if (this.hasPaint(this.paintView)) { this.settings.paint = this.paintView; saveSettings(this.settings); }
    };
    this.menu = new Menu('', [
      { label: () => 'PLAY  ' + LEVELS[this.level]!.name, act: () => this.startMission(false, true) },
      { label: () => 'MISSION SELECT', act: () => this.open(this.missionMenu()) },
      { label: () => 'PAINT  ' + PAINT_NAMES[this.paintView], left: () => paint(-1), right: () => paint(1) },
      { label: () => 'HANGAR  UPGRADES', act: () => this.open(this.hangarMenu()) },
      { label: () => 'ARCHIVE', act: () => this.open(this.archiveMenu()) },
      { label: () => 'CONTROLS', act: () => this.open(this.controlsMenu()) },
      { label: () => 'SETTINGS', act: () => this.open(this.settingsMenu()) },
    ], { plain: true, x: 22, y: 112, w: 130 });
    this.input.releaseLock(); this.input.wantLock = false;
  }

  hasPaint(p: Paint): boolean { return this.settings.paints.includes(p); }

  // ---- the hangar: salvage from missions buys upgrades for the Sunlance (a suggestion: the brief leaves upgrades open) ----
  private hangarMenu(): Menu {
    const s = this.settings;
    const m: Menu = new Menu('HANGAR / UPGRADES', [
      ...UPGRADES.map((u) => ({
        label: () => { const l = upLevel(s.upgrades, u.id); return u.name.padEnd(16, ' ') + '#'.repeat(l) + '-'.repeat(u.max - l) + ' '.repeat(5 - u.max) + (l >= u.max ? 'FULL' : String(COST[l]).padStart(4, ' ')); },
        act: () => {
          const l = upLevel(s.upgrades, u.id);
          if (l >= u.max || s.salvage < COST[l]) { this.audio.deny(); return; }
          s.salvage -= COST[l]; s.upgrades[u.id] = l + 1; saveSettings(s); this.audio.pickup();
        },
        quiet: true,
      })),
      { label: () => 'STRIP THE SHIP  (ALL SALVAGE BACK)', disabled: () => spent(s.upgrades) === 0, act: () => { s.salvage += spent(s.upgrades); s.upgrades = {}; saveSettings(s); } },
      { label: () => 'BACK', act: () => this.back() },
    ], {
      w: 280, back: () => this.back(), lines: (): [string, string][] => {
        const u = UPGRADES[m.sel], l = u ? upLevel(s.upgrades, u.id) : 0;
        return [['SALVAGE  ' + s.salvage, COL.amber],
          [u ? u.text : m.sel === UPGRADES.length ? 'TAKES EVERY UPGRADE OFF AGAIN.' : 'SALVAGE COMES FROM SCORE AND MEDALS.', COL.pale],
          [u ? (l >= u.max ? 'FITTED IN FULL.' : s.salvage < COST[l] ? 'NEEDS ' + (COST[l] - s.salvage) + ' MORE SALVAGE.' : 'PRESS TO FIT LEVEL ' + (l + 1) + '.') : '', COL.steel]];
      },
    });
    return m;
  }

  private missionMenu(): Menu {
    const NAMES: Record<LevelId, string> = { koran: 'KORAN    CANYON RUN', velta: 'VELTA    SKYROOT PURSUIT', draxis: 'DRAXIS   FORGE SIEGE', nexus: 'NEXUS    RINGFALL ASSAULT', lyria: 'LYRIA    ICEBOUND SIGNAL' };
    const s = this.settings;
    const m: Menu = new Menu('MISSION SELECT', [
      ...CAMPAIGN.map((id) => ({
        label: () => NAMES[id].padEnd(27, ' ') + (!built(id) ? 'NOT BUILT YET' : !this.isOpen(id) ? 'LOCKED' : s.cleared.includes(id) ? 'BEST ' + String(s.best[id] ?? 0).padEnd(7, ' ') + (s.grades[id] ? s.grades[id] + ' ' + MEDAL_SHORT[s.grades[id] as Rank] : '') : 'OPEN'),
        disabled: () => !this.isOpen(id),
        act: () => { this.level = id; this.startMission(false, true); },
      })),
      { label: () => 'DIFFICULTY  ' + DIFF[s.difficulty], left: () => { s.difficulty = (s.difficulty + 2) % 3; saveSettings(s); }, right: () => { s.difficulty = (s.difficulty + 1) % 3; saveSettings(s); } },
      { label: () => 'BACK', act: () => this.back() },
    ], {
      w: 352, back: () => this.back(), lines: (): [string, string][] => {
        const id = CAMPAIGN[Math.min(m.sel, CAMPAIGN.length - 1)], d = LEVELS[id];
        if (m.sel >= CAMPAIGN.length) return [['EASY: LESS DAMAGE TAKEN. HARD: MORE, AND', COL.pale], ['THE ENEMY SHOOTS MORE OFTEN.', COL.pale], ['', COL.pale]];
        if (!d) return [['THIS MISSION IS STILL BEING BUILT.', COL.steel], ['', COL.pale], ['', COL.pale]];
        if (!this.isOpen(id)) return [['FLY THE MISSION BEFORE IT TO THE END', COL.steel], ['TO OPEN THIS ONE.', COL.steel], ['', COL.pale]];
        return d.blurb.map((l): [string, string] => [l, COL.pale]);
      },
    });
    return m;
  }

  // ---- the archive: what is known about Palax. Entries open as the missions are flown. ----
  private known(e: Entry): boolean { return OPEN || !e.after || this.settings.cleared.includes(e.after); }
  private archiveMenu(): Menu {
    return new Menu('ARCHIVE', [
      ...ARCHIVE.map((sh) => ({ label: () => sh.name.padEnd(12, ' ') + sh.entries.filter((e) => this.known(e)).length + ' OF ' + sh.entries.length, act: () => this.open(this.shelfMenu(sh)) })),
      { label: () => 'PROLOGUE    WATCH AGAIN', act: () => this.playPrologue() },
      { label: () => 'BACK', act: () => this.back() },
    ], { w: 250, back: () => this.back(), lines: () => [['WHAT THE RESISTANCE KNOWS ABOUT PALAX.', COL.pale], ['MORE OPENS AS MISSIONS ARE FLOWN.', COL.steel]] });
  }
  private shelfMenu(sh: Shelf): Menu {
    const models = sh.entries.some((e) => e.model);
    const m: Menu = new Menu('ARCHIVE / ' + sh.name, [
      ...sh.entries.map((e) => ({
        label: () => (this.known(e) ? e.name.padEnd(22, ' ') + e.sub : '- - -'.padEnd(22, ' ') + 'FLY ' + LEVELS[e.after!]!.name + ' TO OPEN'),
        disabled: () => !this.known(e),
        act: e.model ? () => this.open(this.viewMenu(e)) : undefined,
      })),
      { label: () => 'BACK', act: () => this.back() },
    ], {
      // a shelf of things with models stands on the left, and the one picked turns on the right
      w: models ? 306 : 340, x: models ? 2 : undefined, back: () => this.back(),
      view: models ? () => { const e = sh.entries[m.sel]; return e && e.model && this.known(e) ? e.model : null; } : undefined,
      lines: (): [string, string][] => {
        const e = sh.entries[m.sel], out: [string, string][] = [];
        if (e && this.known(e)) for (const l of e.lines) out.push([(l.draft ? '* ' : '  ') + l.t, l.draft ? COL.teal : COL.pale]);
        while (out.length < 5) out.push(['', COL.pale]);
        out.push([e && this.known(e) && e.lines.some((l) => l.draft) ? '* STORY DRAFT, NOT YET CONFIRMED' : models && e && e.model && this.known(e) ? 'PRESS TO LOOK AT IT CLOSER' : '', COL.steel]);
        return out;
      },
    });
    return m;
  }
  // One model on its own, turning; left and right turn it by hand.
  private viewMenu(e: Entry): Menu {
    const v = this.viewer, turn = (d: number) => { v.spin = d * 1.6; this.viewHold = 0.5; };
    return new Menu(e.name, [{ label: () => 'BACK', act: () => this.back(), left: () => turn(1), right: () => turn(-1), quiet: true }],
      { plain: true, x: 14, y: 184, w: 120, titleCol: COL.amber, back: () => this.back(), view: () => e.model!, viewFull: true, lines: () => [[e.sub, COL.pale], ['LEFT / RIGHT TURNS IT', COL.steel]] });
  }
  private viewer = new Viewer();
  private viewHold = 0;

  private controlsMenu(): Menu {
    const k = (a: string) => (this.settings.keys[a] || []).map(keyName).join('/');
    return new Menu('CONTROLS', [
      { label: () => 'REMAP KEYBOARD', act: () => this.open(this.remapMenu()) },
      { label: () => 'BACK', act: () => this.back() },
    ], {
      w: 440, back: () => this.back(), lineH: 9, lines: () => [
        ['KEYBOARD AND MOUSE', COL.cyan],
        ['MOUSE  MOVE AND AIM            ' + k('rollL') + ' ' + k('rollR') + '  BANK AND SLIDE', COL.white],
        [k('throttleDown') + ' BRAKE  ' + k('throttleUp') + ' FASTER     ' + k('boost').split('/')[0] + '  BOOST', COL.white],
        ['LEFT CLICK / ' + k('fire') + '  FIRE     RIGHT CLICK / ' + k('lock') + '  HOLD LOCK', COL.white],
        [k('missile') + '  MISSILE, NEEDS A LOCK     ' + k('bomb') + '  PLASMA BOMB', COL.white],
        [k('dodgeL') + ' ' + k('dodgeR') + ' OR DOUBLE-TAP A SIDE KEY  BARREL ROLL, DEFLECTS FIRE', COL.white],
        ['ARROWS  MOVE WITHOUT MOUSE   ESC  PAUSE   HOLD R  RESTART   ' + k('view').split('/')[0] + '  CAMERA', COL.white],
        ['CONTROLLER', COL.cyan],
        ['LEFT STICK / D-PAD MOVE AND AIM  RIGHT STICK BANK  RT FIRE  LT LOCK', COL.white],
        ['A MISSILE  Y BOMB  X / B OR STICK CLICK BARREL ROLL  LB BRAKE  RB BOOST', COL.white],
        ['BACK / VIEW BUTTON  CAMERA: CHASE, FAR, COCKPIT', COL.white],
        ['TOUCH', COL.cyan],
        ['LEFT STICK MOVE AND AIM  <ROLL ROLL> BARREL ROLL  FIRE MSL BMB BST BRK LCK  CAM', COL.white],
        ['FLYING', COL.cyan],
        ['THE CANYON IS ON RAILS: MOVE TO DODGE AND AIM, BRAKE TO LINE UP.', COL.pale],
        ['AT THE RIG YOU FLY FREE. LEAVE THE ARENA AND THE SHIP ROLLS BACK.', COL.pale],
        ['HOLD FIRE: CANNONS KEEP FIRING, A BLAST CHARGES. LET GO TO LAUNCH.', COL.pale],
        ['PICK-UPS: GUN CANNONS, M MISSILES, B BOMBS, + ARMOUR, SHLD BUBBLE,', COL.pale],
        ['BOOST, RAPID FIRE, WING DRONES, 1UP. GOLD RINGS IN A ROW: MORE ARMOUR.', COL.pale],
      ],
    });
  }

  private remapMenu(): Menu {
    const items = ACTION_LABELS.map(([id, label]) => ({
      label: () => (this.settings.stickFlight ? label : id === 'noseUp' ? 'NOSE DOWN' : id === 'noseDown' ? 'NOSE UP' : label).padEnd(14, ' ') + (this.remap === id ? 'PRESS A KEY' : (this.settings.keys[id] || []).map(keyName).join(' / ')),
      act: () => {
        this.remap = id;
        this.input.capture = (code) => {
          this.remap = null;
          if (code === 'Escape') return;
          for (const a of Object.keys(this.settings.keys)) this.settings.keys[a] = this.settings.keys[a].filter((c) => c !== code);
          this.settings.keys[id] = [code];
          saveSettings(this.settings);
        };
      },
    }));
    return new Menu('REMAP KEYBOARD', [
      ...items,
      { label: () => 'RESET DEFAULTS', act: () => { this.settings.keys = JSON.parse(JSON.stringify(DEFAULT_KEYS)); (this.input as any).s = this.settings; saveSettings(this.settings); } },
      { label: () => 'BACK', act: () => this.back() },
    ], { w: 400, cols: 2, back: () => this.back() });
  }

  private settingsMenu(): Menu {
    const s = this.settings;
    const tog = (label: string, get: () => boolean, set: (v: boolean) => void, on = 'ON', off = 'OFF') => {
      const f = () => { set(!get()); this.applySettings(); };
      return { label: () => label.padEnd(18, ' ') + (get() ? on : off), left: f, right: f };
    };
    const num = (label: string, get: () => number, set: (v: number) => void, step: number, min: number, max: number, fmt: (v: number) => string) => ({
      label: () => label.padEnd(18, ' ') + fmt(get()),
      left: () => { set(Math.max(min, +(get() - step).toFixed(2))); this.applySettings(); },
      right: () => { set(Math.min(max, +(get() + step).toFixed(2))); this.applySettings(); },
    });
    return new Menu('SETTINGS', [
      tog('STICK AND ARROWS', () => !s.stickFlight, (v) => (s.stickFlight = !v), 'UP = CLIMB', 'DOWN = CLIMB'),
      tog('MOUSE UP / DOWN', () => !s.mouseInvert, (v) => (s.mouseInvert = !v), 'MOUSE UP = CLIMB', 'MOUSE DOWN = CLIMB'),
      tog('LEFT / RIGHT', () => !s.invertX, (v) => (s.invertX = !v), 'NORMAL', 'REVERSED'),
      tog('ROLL', () => !s.invertRoll, (v) => (s.invertRoll = !v), 'NORMAL', 'REVERSED'),
      { label: () => 'RESOLUTION'.padEnd(18, ' ') + RES_PRESETS[s.res][2], left: () => this.resStep(-1), right: () => this.resStep(1) },
      tog('INK OUTLINES', () => s.ink, (v) => (s.ink = v)),
      tog('SCALING', () => s.integer, (v) => (s.integer = v), 'INTEGER ONLY', 'FILL WINDOW'),
      num('MOUSE SENSITIVITY', () => s.sens, (v) => (s.sens = v), 0.1, 0.3, 2.5, (v) => v.toFixed(1)),
      tog('MOUSE STEERING', () => s.mouseMode === 0, (v) => (s.mouseMode = v ? 0 : 1), 'HOLD POSITION', 'RECENTRE'),
      tog('AUTO-LEVEL', () => s.autoLevel, (v) => (s.autoLevel = v)),
      num('PAD DEAD ZONE', () => s.deadzone, (v) => (s.deadzone = v), 0.05, 0, 0.5, (v) => Math.round(v * 100) + '%'),
      { label: () => 'CAMERA VIEW'.padEnd(18, ' ') + VIEWS[s.view], left: () => this.setView(s.view - 1), right: () => this.setView(s.view + 1) },
      tog('CAMERA SHAKE', () => s.shake, (v) => (s.shake = v)),
      tog('MISSION INTROS', () => s.intros, (v) => (s.intros = v)),
      num('VOLUME', () => s.volume, (v) => (s.volume = v), 0.1, 0, 1, (v) => Math.round(v * 100) + '%'),
      num('MUSIC', () => s.music, (v) => (s.music = v), 0.1, 0, 1, (v) => (v < 0.05 ? 'OFF' : Math.round(v * 100) + '%')),
      { label: () => 'SOUND TEST'.padEnd(18, ' ') + SOUND_TEST[this.soundI][1], quiet: true, act: () => this.audio.test(SOUND_TEST[this.soundI][0]), left: () => this.soundStep(-1), right: () => this.soundStep(1) },
      { label: () => 'BACK', act: () => this.back() },
    ], { w: 270, back: () => this.back(), lines: () => [['LEFT / RIGHT OR CLICK TO CHANGE', COL.steel]] });
  }

  private soundI = 0;
  private soundStep(d: number): void { this.soundI = (this.soundI + d + SOUND_TEST.length) % SOUND_TEST.length; this.audio.test(SOUND_TEST[this.soundI][0]); }

  private pauseMenu(): Menu {
    return new Menu('PAUSED', [
      { label: () => 'RESUME', act: () => this.resume() },
      { label: () => 'RESTART', act: () => this.startMission(false) },
      { label: () => 'CONTROLS', act: () => this.open(this.controlsMenu()) },
      { label: () => 'SETTINGS', act: () => this.open(this.settingsMenu()) },
      { label: () => 'EXIT TO MENU', act: () => this.openMain() },
    ], { w: 150, back: () => this.resume() });
  }

  private fmtTime(t: number): string { const m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + String(s).padStart(2, '0'); }

  private statLines(): [string, string?][] {
    const st = this.world.stats;
    const acc = st.shots > 0 ? Math.round((st.hits / st.shots) * 100) : 0;
    return [
      ['SCORE               ' + st.score, COL.amber],
      ['ENEMIES DESTROYED   ' + st.kills, COL.white],
      ['TIME TAKEN          ' + this.fmtTime(st.time), COL.white],
      ['DAMAGE RECEIVED     ' + Math.round(st.damage), COL.white],
      ['OBJECTIVES CLEARED  ' + st.objectives + ' / 6', COL.white],
      ['DIFFICULTY          ' + DIFF[this.settings.difficulty], COL.white],
      ['CANNON ACCURACY     ' + acc + '%', COL.steel],
    ];
  }

  // The results of a mission that was won: the grade and medal first, then the figures two to a line.
  lastGrade: { pts: number; rank: Rank; salvage: number; best: boolean } | null = null;
  private wonLines(): [string, string?][] {
    const st = this.world.stats, g = this.lastGrade, acc = st.shots > 0 ? Math.round((st.hits / st.shots) * 100) : 0;
    const two = (a: string, b: string) => a.padEnd(19, ' ') + b;
    return [
      ...(g ? [['GRADE ' + g.rank + '   ' + MEDAL[g.rank] + (g.best ? '   NEW BEST' : ''), COL.amber] as [string, string]] : []),
      [two('SCORE ' + st.score, g ? 'SALVAGE +' + g.salvage : ''), COL.amber],
      ['ENEMIES DESTROYED  ' + st.kills + ' OF ' + Math.max(st.sent, st.kills), COL.white],
      [two('TIME TAKEN ' + this.fmtTime(st.time), 'DAMAGE ' + Math.round(st.damage)), COL.white],
      [two('OBJECTIVES ' + st.objectives + ' / 6', 'ACCURACY ' + acc + '%'), COL.white],
      [two(st.ally > 0 ? 'WINGMAN SAVED' : st.ally < 0 ? 'WINGMAN LOST' : 'NO WINGMAN MET', DIFF[this.settings.difficulty]), st.ally > 0 ? COL.cyan : COL.steel],
    ];
  }

  private endMenu(won: boolean): Menu {
    const items = [];
    const next = won ? nextLevel(this.level) : null;
    if (next && this.isOpen(next)) items.push({ label: () => 'NEXT MISSION  ' + LEVELS[next]!.name, act: () => { this.level = next; this.startMission(false, true); } });
    if (!won && this.world.checkpoint) items.push({ label: () => 'RETRY FROM CHECKPOINT', act: () => this.startMission(true) });
    items.push({ label: () => (won ? 'PLAY AGAIN' : 'RESTART MISSION'), act: () => this.startMission(false) });
    items.push({ label: () => 'EXIT TO MENU', act: () => this.openMain() });
    // the ending: the last mission won with every other one already flown
    const done = won && !nextLevel(this.level) && CAMPAIGN.every((id) => this.settings.cleared.includes(id));
    const total = CAMPAIGN.reduce((n, id) => n + (this.settings.best[id] ?? 0), 0);
    const debrief: [string, string][] = won ? STORY[this.level].debrief.map((l): [string, string] => [l, COL.cyan]) : []; // what is found afterwards
    const ending: [string, string][] = done ? [['ALL FIVE FLOWN. WELCOME HOME.', COL.cyan], ['CAMPAIGN SCORE      ' + total, COL.amber]] : [];
    return new Menu(done ? 'CAMPAIGN COMPLETE' : won ? 'MISSION COMPLETE' : 'MISSION FAILED', items, {
      w: won ? 232 : 220, x: won ? 10 : undefined, border: won ? COL.amber : COL.red, titleCol: won ? COL.amber : COL.red,
      lines: () => [[won ? this.world.def.won : this.world.def.lost, COL.pale], ...debrief, ...ending, ['', COL.pale], ...(won ? this.wonLines() : this.statLines()),
        ...this.newPaints.map((p): [string, string] => ['NEW PAINT  ' + PAINT_NAMES[p], COL.cyan])],
    });
  }

  // ---- flow ---------------------------------------------------------------------
  // `intro`: the mission is being started fresh (from a menu, or as the next one), so its intro is shown.
  startMission(fromCheckpoint: boolean, intro = false): void {
    this.world.freezePlayer = false;
    this.world.setPaint(this.settings.paint as Paint); // a locked scheme can be looked at on the turntable, not flown
    if (this.settings.level !== this.level) { this.settings.level = this.level; saveSettings(this.settings); }
    this.world.difficulty = this.settings.difficulty;
    this.world.up = this.settings.upgrades;
    const other = this.world.def.id !== this.level;
    if (other) this.world.loadLevel(this.level);
    this.world.reset(fromCheckpoint);
    this.audio.start();
    // Koran starts off the hangar pad the first time (restarts go straight in); the other worlds are dropped onto
    const onPad = !fromCheckpoint && this.mode === 'menu' && this.level === 'koran' && !other;
    const launch = () => { if (onPad) { this.world.startLaunch(); if (this.world.launch) this.world.step(0, ZERO); } };
    const s = this.settings, first = this.level === 'koran' && !s.prologueSeen;
    if (intro && !fromCheckpoint && s.intros && this.world.startBrief({ prologue: first, drop: !onPad }, launch)) {
      if (first) { s.prologueSeen = true; saveSettings(s); }
    } else launch();
    this.chase.snap(this.world.flight);
    this.mode = 'play'; this.menu = null; this.stack = []; this.endShown = false; this.restartHold = 0;
    this.input.centreCursor(); this.input.wantLock = true; this.input.requestLock();
  }
  // The prologue again, from the archive.
  private playPrologue(): void {
    this.audio.start();
    this.world.reset(false);
    if (!this.world.startBrief({ prologue: true, drop: false, only: ['prologue'] }, () => this.openMain())) return;
    this.mode = 'play'; this.menu = null; this.stack = []; this.endShown = false; this.restartHold = 0;
  }
  private skipBrief(): void { const w = this.world; if (w.brief) { w.brief.skipAll(); w.step(0, ZERO); } }
  pause(): void { if (!this.running) return; this.skipBrief(); if (!this.running) return; this.stack = []; this.menu = this.pauseMenu(); this.input.releaseLock(); this.input.wantLock = false; this.audio.engine(0, false, false); this.audio.quiet(); }
  resume(): void { this.menu = null; this.stack = []; this.input.centreCursor(); this.input.wantLock = true; this.input.requestLock(); this.last = performance.now(); }

  // ---- frame --------------------------------------------------------------------
  private loop(): void {
    requestAnimationFrame(() => this.loop());
    const now = performance.now();
    const real = (now - this.last) / 1000; this.last = now;
    let dt = Math.min(0.05, real);
    this.t += real;
    if (real > 0) this.fps += (1 / real - this.fps) * 0.08;
    const inp = this.input, w = this.world, fx = w.fx;
    inp.poll(dt);
    // slow motion (the boss kill): the world runs at a third of its speed and eases back
    const slow = fx.slowT > 0 && this.mode === 'play' && !this.menu;
    this.audio.slow(slow ? Math.min(1, fx.slowT / 0.35) : 0); // and the sound drops with it
    if (slow) { fx.slowT = Math.max(0, fx.slowT - dt); dt *= 1 - 0.68 * Math.min(1, fx.slowT / 0.35); }

    // debug keys
    if (inp.keyHit('F3')) this.debug = !this.debug;
    if (this.debug) {
      if (inp.keyHit('F4')) w.god = !w.god;
      if (inp.keyHit('F6')) w.warp(w.zone);
      for (let i = 0; i < 6; i++) if (inp.keyHit('Digit' + (i + 1))) w.warp(i);
    }

    if (this.mode === 'menu') {
      // the hangar pad: the Sunlance turns on its turntable, Nero waits beside it, the camera drifts
      w.menuSpin(dt);
      this.menuCamera();
      this.audio.engine(0, false, false); this.audio.quiet(); this.audio.ambience(0, 0.8); // wind over the pad
    } else {
      // lost pointer lock while flying means the player pressed Esc
      const esc = this.wasLocked && !inp.locked && this.running && !this.frozen; // (not while a test is driving the game)
      if (esc && w.brief) this.skipBrief(); else if (esc) this.pause(); // in the mission intro, pause skips the intro
      if (this.running) {
        if (inp.pauseHit()) { if (w.brief) this.skipBrief(); else this.pause(); }
        else if (inp.viewHit() && !w.brief && !this.frozen) this.setView(this.settings.view + 1);
        else if (!this.frozen) {
          if (inp.restartHeld() && !w.complete && !w.brief) { this.restartHold += dt; if (this.restartHold > 0.7) { this.startMission(false); } } else this.restartHold = 0;
          let c = w.complete || w.failed ? ZERO : inp.controls();
          if (w.brief && inp.click && inp.device === 'touch') c = { ...c, fire: true }; // a tap anywhere moves the intro on
          w.step(dt, c);
          if (w.flight.boosting && w.playerAlive && !w.launch && !w.cine && !w.brief) this.chase.shake = Math.max(this.chase.shake, 0.2); // the airframe hums under boost
        }
      } else if (this.menu && this.endShown && !this.frozen) {
        w.step(dt, ZERO); // the world keeps moving behind the results
      } else if (this.menu && inp.keyHit(this.settings.keys.restart?.[0] ?? 'KeyR') && !inp.capture) this.startMission(false);
      if (!this.endShown && (w.complete || w.failed) && !this.menu) {
        this.endShown = true; w.freezePlayer = true;
        this.newPaints = this.earnPaints();
        if (w.complete) this.record();
        this.open(this.endMenu(w.complete), false);
      }
      this.placeCamera(dt);
    }
    this.wasLocked = inp.locked;

    if (this.menu) updateMenu(this.menu, inp, dt, this.audio);

    // hurt tint goes through the palette pass so it stays on-palette
    const hf = this.mode === 'play' ? w.hurtFlash : 0;
    if (this.mode === 'play' && w.flashT > 0.5) this.px.setTint(0.95, 0.96, 0.88, 0.62); // plasma bomb flash
    else if (this.mode === 'play' && fx.flashFrame > 0) this.px.setTint(0.96, 0.95, 0.86, 0.5); // a big blast close by whites the frame out
    else this.px.setTint(0.9, 0.28, 0.22, hf > 0.5 ? 0.3 : 0);
    this.px.setGrade(fx.grade.mul, fx.grade.add, fx.grade.sat);
    // the archive's model viewer has the picture to itself
    const vk = this.mode === 'menu' && this.menu && this.menu.o.view ? this.menu.o.view() : null;
    if (vk) {
      const v = this.viewer;
      if (v.key !== vk) { v.show(vk, w); this.px.setPalette(Viewer.palette(vk)); }
      this.viewHold -= real; if (this.viewHold <= 0) v.spin += (0.5 - v.spin) * Math.min(1, real * 3);
      v.update(real, !this.menu!.o.viewFull, this.px.w, this.px.h);
      this.px.setTint(0, 0, 0, 0); this.px.setGrade([1, 1, 1], [0, 0, 0], 1);
      this.px.render(v.scene, v.cam); this.drawHud(); inp.endFrame(); return;
    } else if (this.viewer.key) { this.viewer.clear(); this.px.setPalette(w.def.theme.palette); shared.uFogNear.value = w.def.theme.fogNear; shared.uFogFar.value = w.def.theme.fogFar; }
    if (this.sheet) { this.px.setTint(0, 0, 0, 0); this.px.setGrade([1, 1, 1], [0, 0, 0], 1); this.px.render(this.sheet.scene, this.sheet.cam); this.hud.clear(); inp.endFrame(); return; }
    // from the cockpit the ship is not in the picture: the HUD draws its nose instead
    const seat = this.cockpit && w.rig.root.visible;
    if (seat) w.rig.root.visible = false;
    this.px.render(w.scene, this.cam);
    if (seat) w.rig.root.visible = true;
    this.tris = this.px.tris;
    this.drawHud();
    inp.endFrame();
  }

  cockpit = false; // this frame is seen from the pilot's seat
  private placeCamera(dt: number): void {
    const w = this.world;
    this.cockpit = false;
    if (this.camOverride) { // developer view
      const o = this.camOverride;
      this.cam.position.set(o.pos[0], o.pos[1], o.pos[2]); this.cam.up.set(0, 1, 0); this.cam.lookAt(o.look[0], o.look[1], o.look[2]);
      if (this.cam.fov !== o.fov) { this.cam.fov = o.fov; this.cam.updateProjectionMatrix(); }
      return;
    }
    if (w.complete && this.endShown) {
      // a tracking shot of the victory lap: outside the Sunlance and a little ahead, the burning rig behind it
      const P = w.flight.pos, o = w.boss.origin, f = w.flight.fwd, c = this.cam;
      const dx = P.x - o.x, dz = P.z - o.z, d = Math.hypot(dx, dz) || 1;
      c.position.set(P.x + (dx / d) * 34 + f.x * 14, P.y + 13 + Math.sin(this.t * 0.5) * 2, P.z + (dz / d) * 34 + f.z * 14);
      // the results panel sits on the left, so the ship is framed to the right of it
      const lx = P.x - c.position.x, lz = P.z - c.position.z, ll = Math.hypot(lx, lz) || 1;
      c.up.set(0, 1, 0); c.lookAt(P.x + (lz / ll) * 13, P.y - 3, P.z - (lx / ll) * 13);
      if (c.fov !== 46) { c.fov = 46; c.updateProjectionMatrix(); }
      return;
    }
    if (w.brief) { w.brief.camera(this.cam); this.wasCine = true; return; }
    if (w.launch) { this.launchCamera(w.launch.t); this.wasCine = true; return; }
    if (w.cine) { this.introCamera(w.cine.t); this.wasCine = true; return; }
    if (this.wasCine) { this.wasCine = false; this.cam.up.set(0, 1, 0); this.chase.snap(w.flight); }
    if (!w.playerAlive) return; // camera holds where the ship went down
    this.cockpit = this.chase.view === 2;
    if (this.running || this.frozen) this.chase.update(dt, w.flight, (x, z) => w.ground(x, z));
  }

  private menuCamera(): void {
    const pad = this.world.level.padPos, a = MENU_CAM.a + Math.sin(this.t * 0.11) * 0.16, c = this.cam;
    c.position.set(pad.x + Math.sin(a) * MENU_CAM.r, pad.y + MENU_CAM.h + Math.sin(this.t * 0.2) * 1.2, pad.z + Math.cos(a) * MENU_CAM.r);
    // look to one side of the ship, so that it sits right of the menu
    c.up.set(0, 1, 0); c.lookAt(pad.x + Math.cos(a) * MENU_CAM.side, pad.y + MENU_CAM.look, pad.z - Math.sin(a) * MENU_CAM.side);
    if (c.fov !== MENU_CAM.fov) { c.fov = MENU_CAM.fov; c.updateProjectionMatrix(); }
  }

  // Launch: one low shot from behind the pad. The nose comes round, the ship lifts and burns away down the canyon.
  private launchCamera(t: number): void {
    const w = this.world, pad = w.level.padPos, yaw = w.launchYaw(), c = this.cam, P = w.flight.pos;
    const k = Math.min(1, t / 2.6), back = 27 - 5 * k, side = 13;
    c.position.set(pad.x - Math.sin(yaw) * back + Math.cos(yaw) * side, pad.y + 6.5 + 2.5 * k, pad.z - Math.cos(yaw) * back - Math.sin(yaw) * side);
    c.up.set(0, 1, 0); c.lookAt(P.x, P.y + 0.6, P.z);
    const fov = 50 - 6 * Math.max(0, Math.min(1, (t - 2.6) / 1.2));
    if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); }
  }

  // Paint schemes are earned by flying well. Returns the ones this run added.
  private earnPaints(): Paint[] {
    const w = this.world, st = w.stats, got: Paint[] = [];
    const earn = (p: Paint, ok: boolean) => { if (ok && !this.hasPaint(p)) { this.settings.paints.push(p); got.push(p); } };
    earn('graphite', w.complete);
    earn('gold', st.score >= PAINT_GOALS.score);
    earn('camo', st.kills >= PAINT_GOALS.kills);
    if (got.length) saveSettings(this.settings);
    return got;
  }

  // The mission is flown: it is marked on the campaign and the next one opens.
  private record(): void {
    const s = this.settings, id = this.level, sc = this.world.stats.score;
    if (!s.cleared.includes(id)) s.cleared.push(id);
    if (sc > (s.best[id] ?? 0)) s.best[id] = sc;
    // the grade, the medal that goes with it, and the salvage the run brought home
    const pts = points(this.world.stats, s.difficulty), rank = rankOf(pts), sal = salvage(sc, rank), best = better(rank, s.grades[id] as Rank | undefined);
    if (best) s.grades[id] = rank;
    s.salvage += sal;
    this.lastGrade = { pts, rank, salvage: sal, best };
    saveSettings(s);
  }

  private introCamera(t: number): void { this.world.boss.introShot(t, this.cam); }
  private drawHud(): void {
    const h = this.hud, w = this.world;
    h.clear();
    if (this.camOverride) return; // developer view: no HUD
    if (this.mode === 'menu') {
      if (this.menu && this.menu.o.plain && !this.menu.o.view) {
        h.g.drawImage(this.logo, 20, 26);
        h.text('FIRST FLIGHT', 24, 80, COL.amber, 0, 2);
        h.text(this.settings.cleared.length + ' OF ' + CAMPAIGN.length + ' MISSIONS FLOWN  /  ' + VERSION, 24, 100, COL.pale);
        h.text('NERO AND THE SUNLANCE N-01', h.w - 8, h.h - 22, COL.white, 2);
        h.text('MOUSE, KEYS, CONTROLLER OR TOUCH', h.w - 8, h.h - 12, COL.steel, 2);
        if (this.menu.sel === 3) { // hangar
          h.text('SALVAGE ' + this.settings.salvage + '   SPEND IT ON THE SUNLANCE', 28, 214, COL.steel);
          const med = CAMPAIGN.map((id) => this.settings.grades[id] ?? '-').join(' ');
          h.text('GRADES  ' + med, 28, 224, COL.steel);
        }
        if (this.menu.sel === 2) { // paint
          const have = this.hasPaint(this.paintView);
          h.text(have ? 'LEFT / RIGHT TO CHANGE' : 'LOCKED: ' + PAINT_LOCKS[this.paintView], 28, 214, have ? COL.steel : COL.red);
          h.text(this.settings.paints.length + ' OF ' + PAINTS.length + ' PAINT SCHEMES EARNED', 28, 224, COL.steel);
        }
      } else if (!this.menu || !this.menu.o.view || !this.menu.o.view()) h.dither();
    } else {
      if (!this.endShown) {
        if (w.brief) drawBrief(h, w, this.input, this.t, { cleared: this.settings.cleared, logo: this.logo });
        else if (w.launch) h.launch(w, this.input, this.t); else if (w.cine) h.intro(w, this.input, this.t); else { if (this.cockpit) h.cockpit(w.flight); h.flight(w, this.cam, this.input, this.t); }
        if (this.restartHold > 0.1) h.text('HOLD TO RESTART', h.w / 2, h.h / 2 + 60, COL.white, 1);
        // first seconds of a mission: remind the player of the basics
        if (w.stats.time < 11 && w.stats.retries === 0 && !this.menu && !w.cine && !w.launch && !w.brief) {
          h.text('HOLD FIRE TO CHARGE A BLAST, LET GO TO FIRE IT', h.w / 2, h.h - 58, COL.cyan, 1);
          const d = this.input.device;
          const l = d === 'pad' ? ['LEFT STICK MOVES AND AIMS   LB BRAKE   RB BOOST', 'RT FIRE   A MISSILE   Y BOMB   X / B BARREL ROLL']
            : d === 'touch' ? ['LEFT THUMB MOVES AND AIMS   BRK SLOWS DOWN', 'FIRE AT RED BRACKETS   TAP ROLL TO BARREL ROLL']
            : ['MOUSE OR ARROWS MOVE AND AIM   S BRAKE   SHIFT BOOST', 'CLICK OR J FIRE   SPACE MISSILE   ' + this.input.keyLabel('dodgeL') + ' / ' + this.input.keyLabel('dodgeR') + ' BARREL ROLL'];
          h.text(l[0], h.w / 2, h.h - 78, COL.white, 1); h.text(l[1], h.w / 2, h.h - 68, COL.pale, 1);
        }
        if (this.debug) h.debug(w, this.fps, this.tris);
        if (this.menu) h.dither();
      }
    }
    if (this.menu) drawMenu(h, this.menu, this.t);
    // pixel pointer for menus
    if (this.menu && this.input.device === 'kbm' && this.input.pointer.x >= 0) {
      const x = Math.round(this.input.pointer.x), y = Math.round(this.input.pointer.y);
      for (let i = 0; i < 6; i++) { h.rect(x, y + i, i + 1, 1, COL.navy); }
      for (let i = 0; i < 5; i++) { h.rect(x, y + i, Math.max(1, i), 1, COL.white); }
    }
  }
}

function boot(): void {
  try {
    const game = new Game();
    if (TEST) {
      game.world.skipIntro = !/[?&]intro\b/.test(location.search); // tests jump straight into the fight unless they ask for the intro
      (window as any).__palax = {
        game, world: game.world, input: game.input,
        story: { STORY, ARCHIVE, PROLOGUE, WINGMEN, MOMENTS },
        far: { far, ins, old, LEN, CUTS },
        sheet: (names: string[], size?: number) => game.showSheet(names, size),
        // run the simulation without waiting for frames
        sim(seconds: number, c: Partial<Controls> = {}) { const cc = { ...ZERO, ...c }; const n = Math.round(seconds * 60); for (let i = 0; i < n; i++) { game.world.step(1 / 60, cc); cc.missile = false; cc.bomb = false; cc.dodge = 0; } },
      };
    }
  } catch (e) {
    const f = document.getElementById('fail')!;
    f.style.display = 'block';
    f.textContent = 'PALAX could not start: ' + (e as Error).message + '. A browser with WebGL 2 is needed.';
    (document.getElementById('view') as HTMLElement).style.display = 'none';
    console.error(e);
  }
}
// Keeps a copy for offline play when the game is on its own web address (never inside a frame,
// on test pages, or where the build has no manifest and sw.js next to the page).
async function registerOffline(): Promise<void> {
  try {
    if (TEST || !('serviceWorker' in navigator) || !document.querySelector('link[rel="manifest"]')) return;
    let framed = true;
    try { framed = window.top !== window.self; } catch { /* cross-origin frame */ }
    if (framed) return;
    if (!(location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) return;
    const url = new URL('sw.js', location.href);
    const head = await fetch(url, { method: 'HEAD' }).catch(() => null);
    if (!head || !head.ok) return;
    await navigator.serviceWorker.register(url, { scope: './' });
  } catch { /* the game still works online */ }
}
boot();
void registerOffline();
