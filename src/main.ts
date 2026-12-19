import { ARENA_K, CUTS, LEN, far, ins, old } from './level/far';
import { Viewer } from './ui/viewer';
import { shared } from './render/materials';
import { MEDAL, MEDAL_SHORT, Rank, better, points, rankOf, salvage } from './game/grade';
import { COST, UPGRADES, level as upLevel, spent } from './game/upgrades';
import * as THREE from 'three';
import { Audio, MUSIC_TEST, SOUND_TEST, VOICE_TEST } from './audio';
import { spoken } from './audio/lines';
import { REC } from './audio/recorded';
import { ALT, ArmId, GUNS, RANKS, RES_PRESETS, TUNE, rankOfArm } from './config';
import { ChaseCamera, SEAT, VIEWS, cockpitShot } from './game/camera';
import { Controls, Input } from './game/input';
import { World } from './game/world';
import type { Phase } from './game/briefing';
import { modelByName } from './entities/models';
import { ART_NAMES, PAINTS, PAINT_LOCKS, PAINT_NAMES, Paint } from './entities/sunlance';
import { SHIP_LOOK } from './game/shiplook';
import { CAMPAIGN, LevelId } from './level/level';
import { LEVELS, built, nextLevel } from './level/levels';
import { C, KORAN_PALETTE, css } from './palette';
import { PixelRenderer } from './render/pixel';
import { BOSS_PRACTICE, ACTION_LABELS, DEFAULT_KEYS, Settings, hasSaved, keyName, loadSettings, saveSettings } from './settings';
import { drawText } from './ui/font';
import { ARCHIVE, Entry, MOMENTS, PROLOGUE, STORY, Shelf, WINGMEN } from './story';
import { drawBrief } from './ui/briefhud';
import { COL, Hud } from './ui/hud';
import { Menu, drawMenu, updateMenu } from './ui/menus';
import { ART, ArtKey, GALLERY, GalleryItem, WORLD_ART, preload } from './assets';
import { MOUTH, mouthShape, portrait, tvFace } from './ui/portraits';
import { still, stillFrame, stillPan } from './ui/stills';
import { STILL_DATA } from './ui/stilldata';
import { AnimeUI, Card } from './ui/anime';
import { fit } from './render/fit';
import { XBOX, XboxHelp, ARCADE, goToArcade } from './xbox';

const ZERO: Controls = { pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false, fire: false, lock: false, missile: false, bomb: false, dodge: 0, alt: false, order: false, bombHeld: false };
const params = new URLSearchParams(location.search);
const TEST = params.has('test');
const AUTO_GFX = !TEST || params.has('autogfx'); // the tests' software renderer is slow by nature, so they ask for this
const OPEN = (TEST && !params.has('locked')) || params.has('unlock'); // every mission open (tests, and for looking round)
export const VERSION = '2.0';
const DIFF = ['EASY', 'NORMAL', 'HARD'];
const MENU_CAM = { a: 2.5, r: 21, h: 7.5, look: 1.9, side: -2.5, fov: 46 };
export const PAINT_GOALS = { score: 8000, kills: 50 };
const MISSION_TITLE: Record<LevelId, string> = { koran: 'CANYON RUN', velta: 'SKYROOT PURSUIT', draxis: 'FORGE SIEGE', nexus: 'RINGFALL ASSAULT', lyria: 'ICEBOUND SIGNAL' };
// Koran's objective as the art brief gives it; the other worlds use their own mission text.
const KORAN_OBJECTIVE = 'BREAK THROUGH THE CANYON, DEFEAT THE DUST JACKAL DEFENCES AND DESTROY THE SCRAP-HAULER COMMAND RIG.';
const DRAFT_NOTE = 'STORY DRAFT, NOT YET CONFIRMED';

// One picture of a cutscene: the art, the words under it, and who is on the radio if anyone is.
export interface SceneFrame { art: ArtKey; head?: string; text?: string[]; radio?: { art: ArtKey; name: string; text: string }; audio?: string; hold?: number; who?: string } // who: the voice that reads the text
// The prologue as a cutscene: its own words (src/story.ts), one supplied keyframe to each page.
const PROLOGUE_ART: ArtKey[] = ['systemMap', 'koran', 'flightFormation', 'neroHangar'];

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
  ui = new AnimeUI();                 // the painted screens: title, menus, briefing, results, gallery, cutscenes
  xbox = new XboxHelp();              // 0.29: help for the controller in the Xbox's browser (does nothing anywhere else)
  private slowT = 0;                  // 0.29: how long the picture has been slow, for AUTO GRAPHICS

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
    if (params.has('pixelmenus')) this.ui.on = false; // the menus as they were, drawn in the pixel HUD
    this.input.attach(this.ui.element);
    this.input.onFirstGesture = () => { this.audio.start(); this.audio.setVolume(this.settings.volume); this.audio.setMusic(this.settings.music); this.audio.setVoice(this.settings.voice); this.xbox.arm(() => { if (this.running) this.pause(); }); };
    this.input.onGesture = () => { if (this.audio.ctx && this.audio.ctx.state === 'suspended') this.audio.start(); };
    this.world = new World(this.audio);
    this.world.onPalette = (p) => this.px.setPalette(p);
    this.world.onShake = (a) => this.chase.addShake(a);
    this.world.onCloseUp = (x, y, z) => { if (!this.settings.camMoves) return; this.chase.closeUp(x, y, z); this.world.fx.slowT = Math.max(this.world.fx.slowT, 0.3); };
    this.world.chargeFree = TEST && !params.has('nocharge'); // 0.30: tests fly with the charge shot built in unless they ask to find it
    this.world.skipLaunch = TEST && !params.has('launch'); // tests go straight onto the rail unless they ask for the launch
    this.world.skipBrief = TEST && !params.has('brief');   // and past the mission intro unless they ask for that
    this.logo = this.makeLogo();
    this.applySettings();
    window.addEventListener('blur', () => { if (this.running) this.pause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.running) this.pause(); });
    this.openMain();
    const lv = params.get('level') as LevelId | null;
    if (BOSS_PRACTICE) { this.level='koran'; this.openTitle(); }
    else if (lv && built(lv)) { this.level = lv; this.startMission(false, true); }
    else if (params.has('autostart')) { this.level = 'koran'; this.startMission(false, true); }
    else if (this.ui.on && (!TEST || params.has('title'))) this.openTitle(); // tests start on the main menu unless they ask for the title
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
    this.audio.setVolume(s.volume); this.audio.setMusic(s.music); this.audio.setVoice(s.voice); this.audio.setRecorded(s.recorded);
    fit.margin = s.margin / 100;
    this.px.integer = s.integer; this.px.layout(); this.px.setInk(s.ink);
    if (this.ui.on) this.ui.layout();
    this.px.setGlow(s.glow); this.px.shadows = s.shadows; this.px.mirrors = s.mirrors; this.world.fx.impactOn = s.impact; this.chase.moves = s.camMoves; this.world.hitStop = s.hitStop;
    saveSettings(s);
  }

  // One step down: reflections and cast shadows first, then glow and haze, then the picture one size smaller.
  // False when there is nothing left to switch off. AUTO GRAPHICS in Settings turns this off; it never switches anything back on.
  lowerGraphics(): boolean {
    const s = this.settings;
    if (s.mirrors || s.shadows) { s.mirrors = false; s.shadows = false; this.applySettings(); return true; }
    if (s.glow) { s.glow = false; this.applySettings(); return true; }
    const o = RES_PRESETS.map((_, i) => i).sort((a, b) => RES_PRESETS[a][0] - RES_PRESETS[b][0]), at = o.indexOf(s.res);
    if (at > 0) { this.setRes(o[at - 1]); return true; }
    return false;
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
  private back(): void { this.menu = this.stack.pop() ?? null; this.musicTest = null; if (this.mode === 'menu') this.audio.hush(); if (!this.menu && this.mode === 'play') this.resume(); }

  // The title screen: the approved painting, and PRESS START. Enter, Space, the controller's A or Start, a click or a tap.
  private openTitle(): void {
    const main = this.menu;
    preload('title', 'hangar');
    this.menu = new Menu(BOSS_PRACTICE ? 'BOSS PRACTICE' : '', [{ label: () => (XBOX ? 'PRESS A' : 'PRESS START'), act: () => { if (BOSS_PRACTICE) this.startMission(false); else this.menu = main; } }], { screen: 'title', plain: true, x: 22, y: 200, w: 130, info: () => 'VERSION ' + VERSION });
  }

  level: LevelId = 'koran'; // the mission PLAY starts
  // A mission is open once the one before it has been flown to the end.
  isOpen(id: LevelId): boolean { const i = CAMPAIGN.indexOf(id); return built(id) && (OPEN || i === 0 || this.settings.cleared.includes(CAMPAIGN[i - 1])); }

  private openMain(): void {
    this.mode = 'menu'; this.stack = []; this.endShown = false;
    this.world.brief = null; this.audio.music(null);
    this.world.loadLevel('koran'); // the hangar pad is on Koran
    this.level = (CAMPAIGN.includes(this.settings.level as LevelId) && this.isOpen(this.settings.level as LevelId)) ? this.settings.level as LevelId : 'koran';
    this.paintView = this.settings.paint as Paint;
    this.fitShip();
    this.world.setPaint(this.paintView);
    this.world.menuReset();
    const paint = (d: number) => {
      this.paintView = PAINTS[(PAINTS.indexOf(this.paintView) + d + PAINTS.length) % PAINTS.length];
      this.world.setPaint(this.paintView); this.world.menuPose();
      if (this.hasPaint(this.paintView)) { this.settings.paint = this.paintView; saveSettings(this.settings); }
    };
    const s = this.settings;
    const m: Menu = new Menu('', [
      { label: () => 'PLAY  ' + LEVELS[this.level]!.name, act: () => this.openBrief(this.level) },
      { label: () => 'MISSION SELECT', act: () => this.open(this.missionMenu()) },
      { label: () => 'PAINT  ' + PAINT_NAMES[this.paintView], act: this.ui.on ? () => this.open(this.paintMenu()) : undefined, left: () => paint(-1), right: () => paint(1) },
      { label: () => 'HANGAR  UPGRADES', act: () => this.open(this.hangarMenu()) },
      { label: () => 'ARCHIVE', act: () => this.open(this.archiveMenu()) },
      { label: () => 'CONTROLS', act: () => this.open(this.controlsMenu()) },
      { label: () => 'SETTINGS', act: () => this.open(this.settingsMenu()) },
      ...(ARCADE ? [{ label: () => 'ARCADE', act: () => goToArcade() }] : []),   // the painted buttons narrow as they go down: the full name is on the line below
    ], {
      plain: true, x: 22, y: 112, w: 130, screen: 'main',
      info: () => [
        'NEXT SORTIE: ' + LEVELS[this.level]!.name + ' \u2014 ' + MISSION_TITLE[this.level],
        s.cleared.length + ' OF ' + CAMPAIGN.length + ' MISSIONS FLOWN',
        'PAINT: ' + PAINT_NAMES[this.paintView] + '   ' + s.paints.length + ' OF ' + PAINTS.length + ' EARNED',
        'SUNLANCE N-01   SALVAGE ' + s.salvage,
        'DOSSIERS, MODELS AND THE ART GALLERY',
        'KEYBOARD, MOUSE, CONTROLLER AND TOUCH',
        'PICTURE, SOUND AND FLIGHT',
        'BACK TO THE TROCADERO ARCADE HOME PAGE',
      ][m.sel] + '   /   ' + VERSION,
    });
    this.menu = m;
    this.input.releaseLock(); this.input.wantLock = false;
  }

  // ---- paint: the schemes on the live turntable. Moving down the list only shows a scheme; pressing fits one that has been earned. ----
  private paintMenu(): Menu {
    const s = this.settings;
    const show = (p: Paint) => { if (this.paintView !== p) { this.paintView = p; this.world.setPaint(p); this.world.menuPose(); } };
    const leave = () => { this.paintView = s.paint as Paint; this.world.setPaint(this.paintView); this.world.menuPose(); this.back(); };
    const art = (d: number) => { s.art = (s.art + d + ART_NAMES.length) % ART_NAMES.length; saveSettings(s); this.audio.select(); }; // 0.24 (S9)
    const m: Menu = new Menu('PAINT', [
      ...PAINTS.map((p) => ({ label: () => PAINT_NAMES[p] + '  ' + (!this.hasPaint(p) ? 'LOCKED' : s.paint === p ? 'FITTED' : 'EARNED'), act: () => { if (!this.hasPaint(p)) { this.audio.deny(); return; } s.paint = p; saveSettings(s); this.audio.select(); }, quiet: true })),
      { label: () => 'NOSE ART  ' + ART_NAMES[s.art], act: () => art(1), left: () => art(-1), right: () => art(1), quiet: true },
      { label: () => 'BACK', act: leave },
    ], {
      screen: 'paint', w: 170, back: leave,
      tick: () => show(PAINTS[m.sel] ?? (s.paint as Paint)), // the nose art and BACK rows show the scheme that is fitted
      lines: (): [string, string][] => {
        const p = PAINTS[m.sel];
        if (m.sel === PAINTS.length) return [['NOSE ART: LEFT / RIGHT TO CHANGE. ' + ART_NAMES[s.art] + '.', COL.pale], [Math.min(20, Math.floor(s.kills / SHIP_LOOK.marksPer)) + ' KILL MARKS UNDER THE CANOPY (ONE FOR EVERY ' + SHIP_LOOK.marksPer + ')', COL.steel]];
        return [[!p ? 'THE SUNLANCE FLIES IN THE LAST SCHEME FITTED.' : this.hasPaint(p) ? (p === 'white' ? 'RESISTANCE WHITE AND GRAPHITE, ORANGE TRIM. THE SUNLANCE AS BUILT.' : s.paint === p ? 'FITTED.' : 'EARNED. PRESS TO FIT IT.') : 'LOCKED: ' + PAINT_LOCKS[p], p && !this.hasPaint(p) ? COL.red : COL.pale],
          [s.paints.length + ' OF ' + PAINTS.length + ' PAINT SCHEMES EARNED', COL.steel]];
      },
    });
    m.sel = Math.max(0, PAINTS.indexOf(this.paintView));
    return m;
  }

  // ---- the mission briefing: title, planet, objective, the world's picture and Nero on the radio ----
  private missionStatus(id: LevelId): string {
    const s = this.settings;
    return !built(id) ? 'IN DEVELOPMENT' : !this.isOpen(id) ? 'LOCKED' : s.cleared.includes(id) ? (s.grades[id] ? 'GRADE ' + s.grades[id] : 'FLOWN') : 'PLAYABLE';
  }
  // PLAY and MISSION SELECT both come here. The first time, the prologue plays first.
  private openBrief(id: LevelId): void {
    const s = this.settings;
    if (!this.ui.on) { this.level = id; this.startMission(false, true); return; }
    if (id === 'koran' && !s.prologueSeen && s.intros && !this.world.skipBrief) {
      s.prologueSeen = true; saveSettings(s);
      this.playScene('PROLOGUE', this.prologueFrames(), () => this.openBriefing(id), 'themeA');
    } else this.openBriefing(id);
  }
  private openBriefing(id: LevelId): void { this.open(this.briefMenu(id)); this.audio.say('nero', STORY[id].nero); }
  private briefMenu(id: LevelId): Menu {
    const d = LEVELS[id]!, st = STORY[id], s = this.settings;
    preload(WORLD_ART[id], 'neroPortrait');
    return new Menu('MISSION BRIEFING', [
      { label: () => 'LAUNCH', act: () => { this.level = id; this.startMission(false, true); } },
      { label: () => 'DIFFICULTY  ' + DIFF[s.difficulty], left: () => { s.difficulty = (s.difficulty + 2) % 3; saveSettings(s); }, right: () => { s.difficulty = (s.difficulty + 1) % 3; saveSettings(s); } },
      { label: () => 'BACK', act: () => this.back() },
    ], {
      screen: 'brief', w: 176, back: () => this.back(),
      lines: () => [['SITUATION', COL.cyan], [st.story.join(' '), COL.pale], ['', COL.pale], [DRAFT_NOTE, COL.steel]],
      card: (): Card => ({
        art: WORLD_ART[id], heading: d.name + ' \u2014 ' + MISSION_TITLE[id], sub: st.world.join(' '),
        rows: [['PLANET', d.name], ['HOSTILES', st.faction], ['COMMANDER', st.leader.name]],
        textHead: 'OBJECTIVE', text: [id === 'koran' ? KORAN_OBJECTIVE : d.blurb.join(' ')],
        radio: { art: 'neroPortrait', name: 'NERO / SUNLANCE N-01', text: st.nero },
      }),
    });
  }

  // ---- cutscenes and radio dialogue: a row of pictures with words under them, moved on by a press or by the clock ----
  playScene(title: string, frames: SceneFrame[], after: (() => void) | null = null, music: string | null = null): void {
    if (!frames.length) { after?.(); return; }
    let i = 0, t = 0;
    preload(...frames.slice(0, 2).map((f) => f.art));
    this.audio.start(); if (music) this.audio.music(music, 0.6, true);
    // a frame with a speaker is read aloud, and stays up at least until the reading is over
    let spoken = 0;
    const speak = () => { const f = frames[i]; spoken = f.who && f.text ? this.audio.say(f.who, f.text, f.who === 'narrator') : 0; };
    const end = () => { this.audio.hush(); if (music) this.audio.music(null); this.back(); after?.(); };
    const next = () => { t = 0; if (i >= frames.length - 1) end(); else { i++; if (frames[i + 1]) preload(frames[i + 1].art); this.audio.menu(); speak(); } };
    speak();
    this.open(new Menu(title, [{ label: () => (i < frames.length - 1 ? 'NEXT' : 'CONTINUE'), act: next, quiet: true }], {
      screen: 'cutscene', w: 120, back: end,
      tick: (dt) => { t += dt; if (t > Math.max(frames[i].hold ?? 10, spoken > 0 ? spoken + 1.6 : 0)) next(); },
      lines: () => (frames[i].text ?? []).map((l): [string, string] => [l, COL.pale]),
      card: (): Card => { const f = frames[i]; return { art: f.art, textHead: f.head, text: f.text, radio: f.radio ?? null, audio: f.audio, note: (i + 1) + ' / ' + frames.length }; },
      info: () => title,
    }));
  }
  private prologueFrames(): SceneFrame[] { return PROLOGUE.map((page, i) => ({ art: PROLOGUE_ART[i % PROLOGUE_ART.length], text: page.filter((l) => l !== ''), hold: 11, who: 'narrator' })); }

  hasPaint(p: Paint): boolean { return this.settings.paints.includes(p); }
  // 0.24: what the ship carries is taken from the saved campaign: upgrades, nose art, a mark for every so many kills, one for each mission flown.
  private fitShip(): void {
    const s = this.settings, w = this.world;
    w.up = s.upgrades;
    w.fit.gun = s.gun; w.fit.alt = s.alt; w.arms.base = s.arms; // 0.25: the cannon and second weapon fitted in the hangar, and the kills each weapon has behind it
    w.want.art = s.art; w.want.marks = Math.min(20, Math.floor(s.kills / SHIP_LOOK.marksPer)); w.want.bosses = Math.min(5, s.cleared.length);
  }

  // ---- the hangar: salvage from missions buys upgrades for the Sunlance (a suggestion: the brief leaves upgrades open) ----
  private hangarMenu(): Menu {
    const s = this.settings;
    const m: Menu = new Menu(this.ui.on ? 'HANGAR' : 'HANGAR / UPGRADES', [
      ...UPGRADES.map((u) => ({
        label: () => { const l = upLevel(s.upgrades, u.id); return u.name.padEnd(16, ' ') + '#'.repeat(l) + '-'.repeat(u.max - l) + ' '.repeat(5 - u.max) + (l >= u.max ? 'FULL' : String(COST[l]).padStart(4, ' ')); },
        act: () => {
          const l = upLevel(s.upgrades, u.id);
          if (l >= u.max || s.salvage < COST[l]) { this.audio.deny(); return; }
          s.salvage -= COST[l]; s.upgrades[u.id] = l + 1; saveSettings(s); this.audio.pickup();
        },
        quiet: true,
      })),
      { label: () => 'WEAPONS  ' + GUNS.names[s.gun] + ' / ' + ALT.short[s.alt], act: () => this.open(this.weaponsMenu()) },
      { label: () => 'STRIP THE SHIP  (ALL SALVAGE BACK)', disabled: () => spent(s.upgrades) === 0, act: () => { s.salvage += spent(s.upgrades); s.upgrades = {}; saveSettings(s); } },
      { label: () => 'BACK', act: () => this.back() },
    ], {
      w: 280, back: () => this.back(), screen: 'hangar',
      card: (): Card => {
        const u = UPGRADES[m.sel], l = u ? upLevel(s.upgrades, u.id) : 0, lv = (id: string) => upLevel(s.upgrades, id);
        return {
          art: 'sunlanceSheet', heading: 'SUNLANCE N-01', sub: 'PILOT: NERO   /   SALVAGE ' + s.salvage,
          rows: [['HULL', 'WHITE AND GRAPHITE, ORANGE TRIM'], ['ENGINES', 'TWIN, BLUE'], ['CRUISE / BOOST SPEED', TUNE.cruise + ' / ' + TUNE.boostSpeed],
            ['ARMOUR', String(100 + 10 * lv('armour'))], ['WEAPONS', GUNS.names[s.gun] + ' CANNONS, MISSILES, BOMBS, ' + ALT.names[s.alt]]],
          textHead: u ? u.name : 'UPGRADES',
          text: [u ? u.text + '.' : m.sel === UPGRADES.length ? 'CHOOSE THE CANNON AND THE SECOND WEAPON, AND SEE HOW EACH WEAPON HAS GROWN.' : m.sel === UPGRADES.length + 1 ? 'TAKES EVERY UPGRADE OFF AGAIN AND GIVES THE SALVAGE BACK.' : 'SALVAGE COMES FROM SCORE AND MEDALS.',
            u ? (l >= u.max ? 'FITTED IN FULL.' : s.salvage < COST[l] ? 'NEEDS ' + (COST[l] - s.salvage) + ' MORE SALVAGE.' : 'PRESS TO FIT LEVEL ' + (l + 1) + '.') : ''].filter((x) => x),
        };
      },
      lines: (): [string, string][] => {
        const u = UPGRADES[m.sel], l = u ? upLevel(s.upgrades, u.id) : 0;
        return [['SALVAGE  ' + s.salvage, COL.amber],
          [u ? u.text : m.sel === UPGRADES.length ? 'CANNON, SECOND WEAPON AND WEAPON RANKS.' : m.sel === UPGRADES.length + 1 ? 'TAKES EVERY UPGRADE OFF AGAIN.' : 'SALVAGE COMES FROM SCORE AND MEDALS.', COL.pale],
          [u ? (l >= u.max ? 'FITTED IN FULL.' : s.salvage < COST[l] ? 'NEEDS ' + (COST[l] - s.salvage) + ' MORE SALVAGE.' : 'PRESS TO FIT LEVEL ' + (l + 1) + '.') : '', COL.steel]];
      },
    });
    return m;
  }

  // ---- 0.25 (W6, W7, W10): the weapons bench. All of it a suggestion: the brief names no cannon types, no second weapon and no weapon ranks.
  private weaponsMenu(): Menu {
    const s = this.settings;
    const GUN_TEXT = ['EVEN ALL ROUND. POWER-UPS TAKE IT FROM TWIN TO WIDE TO HEAVY.', 'A WIDE CONE OF SHORT-RANGE PELLETS. BEST CLOSE IN AND AGAINST A CROWD.', 'ONE SLOW-FIRING, FAST, HARD BOLT THAT GOES ON THROUGH WHAT IT HITS.'];
    const ALT_TEXT = ['ONE STRAIGHT SHOT THROUGH EVERYTHING ON ITS LINE. READY AGAIN IN ' + ALT.rail.cool + ' SECONDS.', 'STRIKES WHAT IS NEAREST THE CROSSHAIR, THEN JUMPS TO UP TO FOUR MORE. ' + ALT.chain.cool + ' SECONDS.', 'A SHELL THAT BURSTS BESIDE ITS TARGET AND CLEARS ENEMY SHOTS AROUND IT. ' + ALT.flak.cool + ' SECONDS.'];
    const rk = (arm: ArmId) => { const n = s.arms[arm] ?? 0, r = rankOfArm(arm, n), k = arm === 'cannon' ? RANKS.cannonK : 1; return 'RANK ' + r + '  +' + Math.round(r * RANKS.per * 100) + '%' + (r < RANKS.at.length ? '   NEXT AT ' + RANKS.at[r] * k + ' KILLS (' + n + ')' : '   ' + n + ' KILLS'); };
    const how = (): string => { const d = this.input.device; return d === 'pad' ? 'RIGHT STICK CLICK' : d === 'touch' ? 'THE ALT BUTTON' : this.input.keyLabel('alt') + ' OR THE MIDDLE MOUSE BUTTON'; };
    const m: Menu = new Menu('WEAPONS', [
      ...GUNS.names.map((name, i) => ({
        label: () => 'CANNON  ' + name.padEnd(9, ' ') + (s.gun === i ? 'FITTED' : s.guns.includes(i) ? 'OWNED' : String(GUNS.cost[i]).padStart(4, ' ')),
        act: () => {
          if (!s.guns.includes(i)) { if (s.salvage < GUNS.cost[i]) { this.audio.deny(); return; } s.salvage -= GUNS.cost[i]; s.guns.push(i); }
          s.gun = i; saveSettings(s); this.audio.pickup();
        },
        quiet: true,
      })),
      ...ALT.names.map((name, i) => ({
        label: () => 'SECOND  ' + name.padEnd(16, ' ') + (s.alt === i ? 'FITTED' : ''),
        act: () => { s.alt = i; saveSettings(s); this.audio.pickup(); },
        quiet: true,
      })),
      { label: () => 'BACK', act: () => this.back() },
    ], {
      w: 300, back: () => this.back(), screen: 'hangar',
      card: (): Card => {
        const g = m.sel < 3, a = m.sel >= 3 && m.sel < 6, i = g ? m.sel : m.sel - 3;
        return {
          art: 'sunlanceSheet', heading: 'WEAPONS', sub: 'SALVAGE ' + s.salvage + '   /   ' + GUNS.names[s.gun] + ' AND ' + ALT.names[s.alt],
          rows: RANKS.arms.map((arm) => [RANKS.names[arm], rk(arm)] as [string, string]),
          textHead: g ? GUNS.names[i] + ' CANNONS' : a ? ALT.names[i] : 'WEAPON RANKS',
          text: g ? [GUN_TEXT[i], s.guns.includes(i) ? (s.gun === i ? 'FITTED.' : 'PRESS TO FIT.') : s.salvage < GUNS.cost[i] ? 'NEEDS ' + (GUNS.cost[i] - s.salvage) + ' MORE SALVAGE.' : 'PRESS TO BUY AND FIT FOR ' + GUNS.cost[i] + ' SALVAGE.']
            : a ? [ALT_TEXT[i], 'FIRED WITH ' + how() + '.'] : ['EVERY KILL WITH A WEAPON COUNTS TOWARD ITS NEXT RANK. EACH RANK ADDS ' + Math.round(RANKS.per * 100) + '% TO ITS DAMAGE, FOR GOOD.'],
        };
      },
      lines: (): [string, string][] => {
        const g = m.sel < 3, a = m.sel >= 3 && m.sel < 6, i = g ? m.sel : m.sel - 3;
        return [['SALVAGE  ' + s.salvage, COL.amber],
          [g ? GUN_TEXT[i] : a ? ALT_TEXT[i] : 'EACH RANK: +' + Math.round(RANKS.per * 100) + '% DAMAGE FOR THAT WEAPON.', COL.pale],
          ...RANKS.arms.map((arm) => [RANKS.names[arm].padEnd(14, ' ') + rk(arm), COL.steel] as [string, string])];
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
        act: () => this.openBrief(id),
        look: () => ({ name: LEVELS[id]?.name ?? id.toUpperCase(), sub: MISSION_TITLE[id], value: this.missionStatus(id), thumb: WORLD_ART[id] }),
      })),
      { label: () => 'DIFFICULTY  ' + DIFF[s.difficulty], left: () => { s.difficulty = (s.difficulty + 2) % 3; saveSettings(s); }, right: () => { s.difficulty = (s.difficulty + 1) % 3; saveSettings(s); } },
      { label: () => 'BACK', act: () => this.back() },
    ], {
      w: 352, back: () => this.back(), screen: 'missions',
      card: (): Card => {
        const id = CAMPAIGN[Math.min(m.sel, CAMPAIGN.length - 1)], d = LEVELS[id], open = this.isOpen(id), g = s.grades[id] as Rank | undefined;
        if (m.sel === CAMPAIGN.length) return { heading: 'DIFFICULTY: ' + DIFF[s.difficulty], text: ['EASY: LESS DAMAGE TAKEN.', 'HARD: MORE DAMAGE TAKEN, AND THE ENEMY SHOOTS MORE OFTEN.'] };
        return {
          art: WORLD_ART[id], heading: (d?.name ?? id.toUpperCase()) + ' \u2014 ' + MISSION_TITLE[id],
          sub: !d ? 'IN DEVELOPMENT' : !open ? 'LOCKED: FLY THE MISSION BEFORE IT TO THE END' : s.cleared.includes(id) ? 'PLAYABLE   /   FLOWN' : 'PLAYABLE', subCol: !d || !open ? '#ff8d7f' : undefined,
          rows: d && open ? [['BEST SCORE', s.cleared.includes(id) ? String(s.best[id] ?? 0) : '-'], ['BEST GRADE', g ? g + '  ' + MEDAL[g] : '-']] : [],
          text: d ? [d.blurb.join(' ')] : ['THIS MISSION IS STILL BEING BUILT.'], medal: open && g ? g : null,
        };
      },
      lines: (): [string, string][] => {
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
      ...(this.ui.on ? [{ label: () => 'ART GALLERY  ' + GALLERY.reduce((n, g) => n + g.items.length, 0) + ' PICTURES', act: () => this.open(this.galleryMenu()) }] : []),
      { label: () => 'PROLOGUE    WATCH AGAIN', act: () => this.playPrologue() },
      { label: () => 'BACK', act: () => this.back() },
    ], { w: 250, back: () => this.back(), screen: 'archive', lines: () => [['WHAT THE RESISTANCE KNOWS ABOUT PALAX.', COL.pale], ['MORE OPENS AS MISSIONS ARE FLOWN.', COL.steel]] });
  }
  // The gallery: the approved artwork by subject. One picture is fetched at a time, when it is chosen.
  private galleryMenu(): Menu {
    const m: Menu = new Menu('ARCHIVE / GALLERY', [
      ...GALLERY.map((g) => ({ label: () => g.name + '  ' + g.items.length + ' PICTURES', act: () => this.open(this.galleryShelf(g)) })),
      { label: () => 'BACK', act: () => this.back() },
    ], {
      w: 200, back: () => this.back(), screen: 'gallery',
      card: (): Card | null => { const g = GALLERY[m.sel]; return g ? { art: g.items[0].art, heading: g.name, sub: g.items.length + ' PICTURES' } : null; },
    });
    return m;
  }
  private galleryShelf(g: { name: string; items: GalleryItem[] }): Menu {
    const m: Menu = new Menu('GALLERY / ' + g.name, [
      ...g.items.map((it) => ({ label: () => it.name })),
      { label: () => 'BACK', act: () => this.back() },
    ], {
      w: 200, back: () => this.back(), screen: 'gallery',
      card: (): Card => { const it = g.items[Math.min(m.sel, g.items.length - 1)]; return { art: it.art, heading: it.name, text: [it.note], note: ART[it.art].small ? 'PREVIEW SIZE' : 'FULL SIZE' }; },
    });
    return m;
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
      w: models ? 306 : 340, x: models ? 2 : undefined, back: () => this.back(), screen: 'archive',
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
      { plain: true, x: 14, y: 184, w: 120, titleCol: COL.amber, back: () => this.back(), screen: 'viewer', view: () => e.model!, viewFull: true, lines: () => [[e.sub, COL.pale], ['LEFT / RIGHT TURNS IT', COL.steel]] });
  }
  private viewer = new Viewer();
  private viewHold = 0;

  private controlsMenu(): Menu {
    const k = (a: string) => (this.settings.keys[a] || []).map(keyName).join('/');
    return new Menu('CONTROLS', [
      { label: () => 'REMAP KEYBOARD', act: () => this.open(this.remapMenu()) },
      { label: () => 'BACK', act: () => this.back() },
    ], {
      w: 440, back: () => this.back(), lineH: 9, screen: 'controls', lines: () => [
        ['KEYBOARD AND MOUSE', COL.cyan],
        ['MOUSE  MOVE AND AIM            ' + k('rollL') + ' ' + k('rollR') + '  BANK AND SLIDE', COL.white],
        [k('throttleDown') + ' BRAKE  ' + k('throttleUp') + ' FASTER     ' + k('boost').split('/')[0] + '  BOOST', COL.white],
        ['LEFT CLICK / ' + k('fire') + '  FIRE     RIGHT CLICK / ' + k('lock') + '  HOLD LOCK', COL.white],
        [k('missile') + '  MISSILE, NEEDS A LOCK     ' + k('bomb') + '  PLASMA BOMB', COL.white],
        [k('dodgeL') + ' ' + k('dodgeR') + ' OR DOUBLE-TAP A SIDE KEY  BARREL ROLL, DEFLECTS FIRE', COL.white],
        [k('alt') + ' / MIDDLE CLICK  SECOND WEAPON     ' + k('order') + '  WING DRONES: ATTACK OR GUARD', COL.white],
        ['ARROWS  MOVE WITHOUT MOUSE   ESC  PAUSE   HOLD R  RESTART   ' + k('view').split('/')[0] + '  CAMERA', COL.white],
        ['CONTROLLER', COL.cyan],
        ['LEFT STICK / D-PAD MOVE AND AIM  RIGHT STICK BANK  RT FIRE  LT LOCK', COL.white],
        ['A MISSILE  Y BOMB  X / B BARREL ROLL  LB BRAKE  RB BOOST', COL.white],
        ['RIGHT STICK CLICK  SECOND WEAPON     LEFT STICK CLICK  DRONE ORDERS', COL.white],
        ['BACK / VIEW BUTTON  CAMERA: CHASE, FAR, COCKPIT', COL.white],
        ['TOUCH', COL.cyan],
        ['LEFT STICK MOVE AND AIM  <ROLL ROLL> BARREL ROLL  FIRE MSL BMB BST BRK LCK  CAM', COL.white],
        ['ALT SECOND WEAPON  DRN DRONE ORDERS', COL.white],
        ['FLYING', COL.cyan],
        ['KORAN   ROLL JUST BEFORE IMPACT TO RETURN FIRE AND RESTORE BOOST', COL.white],
        ['CHOOSE A WEAPON   1 / 2, CLICK A STICK OR TAP A CARD', COL.white],
        ['THE CANYON IS ON RAILS: MOVE TO DODGE AND AIM, BRAKE TO LINE UP.', COL.pale],
        ['AT THE RIG YOU FLY FREE. LEAVE THE ARENA AND THE SHIP ROLLS BACK.', COL.pale],
        ['CHARGE PICK-UP: HOLD FIRE, A BLAST CHARGES, LET GO. LOST WHEN ARMOUR IS RED.', COL.pale],
        ['HOLD LOCK AND SWEEP UP TO FOUR TARGETS. LET GO: ONE MISSILE AT EACH.', COL.pale],
        ['KEEP FIRE HELD PAST FULL FOR A BIGGER BLAST. KEEP ONE LOCK 2 SECONDS: TORPEDO.', COL.pale],
        ['HOLD THE BOMB BUTTON TO THROW IT FURTHER. SET OFF LOW, IT LEAVES FIRE.', COL.pale],
        ['QUICK KILLS BUILD A CHAIN TO X5. A HIT BREAKS IT. SHOOT A LEADER FIRST.', COL.pale],
        ['PICK-UPS: GUN CANNONS, M MISSILES, B BOMBS, + ARMOUR, SHLD BUBBLE,', COL.pale],
        ['BOOST, RAPID FIRE, WING DRONES, 1UP. GOLD RINGS IN A ROW: MORE ARMOUR.', COL.pale],
      ],
    });
  }

  private remapMenu(): Menu {
    const items = ACTION_LABELS.map(([id, label]) => ({
      label: () => (this.settings.stickFlight ? label : id === 'noseUp' ? 'NOSE DOWN' : id === 'noseDown' ? 'NOSE UP' : label).padEnd(15, ' ') + (this.remap === id ? 'PRESS A KEY' : (this.settings.keys[id] || []).map(keyName).join(' / ')),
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
    ], { w: 400, cols: 2, back: () => this.back(), screen: 'settings' });
  }

  private settingsMenu(): Menu {
    const s = this.settings;
    const tog = (label: string, get: () => boolean, set: (v: boolean) => void, on = 'ON', off = 'OFF') => {
      const f = () => { set(!get()); this.applySettings(); };
      return { label: () => label.padEnd(19, ' ') + (get() ? on : off), left: f, right: f };
    };
    const num = (label: string, get: () => number, set: (v: number) => void, step: number, min: number, max: number, fmt: (v: number) => string) => ({
      label: () => label.padEnd(19, ' ') + fmt(get()),
      left: () => { set(Math.max(min, +(get() - step).toFixed(2))); this.applySettings(); },
      right: () => { set(Math.min(max, +(get() + step).toFixed(2))); this.applySettings(); },
    });
    // Use the existing device preferences so previously saved mixed controls stay intact.
    const vertical = () => s.stickFlight !== s.mouseInvert ? 'CUSTOM' : s.stickFlight ? 'ON' : 'OFF';
    const toggleVertical = () => {
      const inverted = !(s.stickFlight && s.mouseInvert);
      s.stickFlight = inverted;
      s.mouseInvert = inverted;
      this.applySettings();
    };
    return new Menu('SETTINGS', [
      { label: () => 'INVERT VERTICAL'.padEnd(19, ' ') + vertical(), left: toggleVertical, right: toggleVertical },
      tog('STICK AND ARROWS', () => !s.stickFlight, (v) => (s.stickFlight = !v), 'UP = CLIMB', 'DOWN = CLIMB'),
      tog('MOUSE UP / DOWN', () => !s.mouseInvert, (v) => (s.mouseInvert = !v), 'MOUSE UP = CLIMB', 'MOUSE DOWN = CLIMB'),
      tog('LEFT / RIGHT', () => !s.invertX, (v) => (s.invertX = !v), 'NORMAL', 'REVERSED'),
      tog('ROLL', () => !s.invertRoll, (v) => (s.invertRoll = !v), 'NORMAL', 'REVERSED'),
      tog('TOUCH CONTROLS', () => !!s.dpad, (v) => (s.dpad = v), 'D-PAD', 'JOYSTICK'),
      { label: () => 'RESOLUTION'.padEnd(19, ' ') + RES_PRESETS[s.res][2], left: () => this.resStep(-1), right: () => this.resStep(1) },
      tog('INK OUTLINES', () => s.ink, (v) => (s.ink = v)),
      tog('GLOW AND HAZE', () => s.glow, (v) => (s.glow = v)),
      tog('CAST SHADOWS', () => s.shadows, (v) => (s.shadows = v)),
      tog('REFLECTIONS', () => s.mirrors, (v) => (s.mirrors = v)),
      tog('IMPACT FRAMES', () => s.impact, (v) => (s.impact = v)),
      tog('FREEZE ON A KILL', () => s.hitStop, (v) => (s.hitStop = v)),
      tog('CAMERA MOVES', () => s.camMoves, (v) => (s.camMoves = v)),
      tog('SCALING', () => s.integer, (v) => (s.integer = v), 'INTEGER ONLY', 'FILL WINDOW'),
      num('SCREEN EDGE', () => s.margin, (v) => (s.margin = v), 2, 0, 8, (v) => (v === 0 ? 'FULL SCREEN' : v + '% IN FROM THE EDGE')),
      tog('AUTO GRAPHICS', () => s.autoGfx, (v) => (s.autoGfx = v), 'LOWER WHEN SLOW', 'LEAVE AS SET'),
      num('MOUSE SENSITIVITY', () => s.sens, (v) => (s.sens = v), 0.1, 0.3, 2.5, (v) => v.toFixed(1)),
      tog('MOUSE STEERING', () => s.mouseMode === 0, (v) => (s.mouseMode = v ? 0 : 1), 'HOLD POSITION', 'RECENTRE'),
      tog('AUTO-LEVEL', () => s.autoLevel, (v) => (s.autoLevel = v)),
      num('PAD DEAD ZONE', () => s.deadzone, (v) => (s.deadzone = v), 0.05, 0, 0.5, (v) => Math.round(v * 100) + '%'),
      { label: () => 'CAMERA VIEW'.padEnd(19, ' ') + VIEWS[s.view], left: () => this.setView(s.view - 1), right: () => this.setView(s.view + 1) },
      tog('CAMERA SHAKE', () => s.shake, (v) => (s.shake = v)),
      tog('MISSION INTROS', () => s.intros, (v) => (s.intros = v)),
      num('VOLUME', () => s.volume, (v) => (s.volume = v), 0.1, 0, 1, (v) => Math.round(v * 100) + '%'),
      num('MUSIC', () => s.music, (v) => (s.music = v), 0.1, 0, 1, (v) => (v < 0.05 ? 'OFF' : Math.round(v * 100) + '%')),
      num('VOICES', () => s.voice, (v) => (s.voice = v), 0.1, 0, 1, (v) => (v < 0.05 ? 'OFF' : Math.round(v * 100) + '%')),
      tog('SOUND SET', () => s.recorded, (v) => { s.recorded = v; this.musicTest = null; }, 'RECORDED', 'CLASSIC'),
      { label: () => 'SOUND TEST'.padEnd(19, ' ') + SOUND_TEST[this.soundI][1], quiet: true, act: () => this.audio.test(SOUND_TEST[this.soundI][0]), left: () => this.soundStep(-1), right: () => this.soundStep(1) },
      { label: () => 'MUSIC TEST'.padEnd(19, ' ') + MUSIC_TEST[this.musicI][1] + (this.musicTest === MUSIC_TEST[this.musicI][0] ? '  >' : ''), quiet: true, act: () => { this.musicTest = this.musicTest === MUSIC_TEST[this.musicI][0] ? null : MUSIC_TEST[this.musicI][0]; }, left: () => this.musicStep(-1), right: () => this.musicStep(1) },
      { label: () => 'VOICE TEST'.padEnd(19, ' ') + VOICE_TEST[this.voiceI][1], quiet: true, act: () => this.voiceSay(), left: () => { this.voiceI = (this.voiceI + VOICE_TEST.length - 1) % VOICE_TEST.length; this.voiceSay(); }, right: () => { this.voiceI = (this.voiceI + 1) % VOICE_TEST.length; this.voiceSay(); } },
      { label: () => 'BACK', act: () => this.back() },
    ], { w: 270, back: () => this.back(), screen: 'settings', lines: () => [['LEFT / RIGHT OR CLICK TO CHANGE', COL.steel]] });
  }

  private soundI = 0;
  // Settings > MUSIC TEST plays a piece of the soundtrack in place of the menu's own; VOICE TEST says a line in each voice.
  private musicI = 0; private musicTest: string | null = null; private voiceI = 0; private voiceN = 0;
  private musicStep(d: number): void { this.musicI = (this.musicI + d + MUSIC_TEST.length) % MUSIC_TEST.length; this.musicTest = MUSIC_TEST[this.musicI][0]; }
  private voiceSay(): void {
    const who = VOICE_TEST[this.voiceI][0], mine = spoken().filter((l) => l.who === who);
    if (mine.length) { const l = mine[this.voiceN++ % mine.length]; this.audio.say(who, l.text, who === 'narrator'); }
  }
  // What plays behind the screens: the title theme on the menus, the briefing's own, and one each for a
  // mission flown and a mission lost. Flying, the world chooses (World.tune); a cutscene brings its own.
  private menuMusic(): void {
    const a = this.audio, scr = this.menu?.o.screen;
    if (!a.ctx || scr === 'cutscene') return;
    let want: string | null;
    if (this.musicTest) want = this.musicTest;
    else if (this.mode === 'menu') want = scr === 'brief' ? 'brief' : 'title';
    else if (this.endShown && this.menu) { if (a.stinging) return; want = this.world.complete ? 'results' : 'failed'; }
    else return;
    if (a.wanted !== want) a.music(want, 0.5, true);
  }
  private soundStep(d: number): void { this.soundI = (this.soundI + d + SOUND_TEST.length) % SOUND_TEST.length; this.audio.test(SOUND_TEST[this.soundI][0]); }

  private pauseMenu(): Menu {
    return new Menu('PAUSED', [
      { label: () => 'RESUME', act: () => this.resume() },
      { label: () => 'RESTART', act: () => this.startMission(false) },
      { label: () => 'CONTROLS', act: () => this.open(this.controlsMenu()) },
      { label: () => 'SETTINGS', act: () => this.open(this.settingsMenu()) },
      { label: () => 'EXIT TO MENU', act: () => BOSS_PRACTICE ? location.replace('./') : this.openMain() },
      ...(ARCADE ? [{ label: () => 'BACK TO ARCADE', act: () => goToArcade() }] : []),
    ], { w: 150, back: () => this.resume(), screen: 'pause', info: () => 'PALAX / ' + this.world.def.name + ' \u2014 ' + MISSION_TITLE[this.world.def.id as LevelId] });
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
      ...((st.bestChain ?? 1) > 1 || (st.leaders ?? 0) > 0 || (st.scenery ?? 0) > 0 ? [[two('BEST CHAIN X' + (st.bestChain ?? 1), 'LEADERS ' + (st.leaders ?? 0) + '  SCENERY ' + (st.scenery ?? 0)), COL.yellow] as [string, string]] : []),
      ...(this.world.fight.bonus > 0 ? [[two('BOSS FIGHT +' + this.world.fight.bonus, this.world.fight.clean + ' CLEAN PHASE' + (this.world.fight.clean === 1 ? '' : 'S')), COL.cyan] as [string, string]] : []),
      [two(st.ally > 0 ? 'WINGMAN SAVED' : st.ally < 0 ? 'WINGMAN LOST' : 'NO WINGMAN MET', DIFF[this.settings.difficulty]), st.ally > 0 ? COL.cyan : COL.steel],
    ];
  }

  private endMenu(won: boolean): Menu {
    const items = [];
    const next = won && !BOSS_PRACTICE ? nextLevel(this.level) : null;
    if (next && this.isOpen(next)) items.push({ label: () => 'NEXT MISSION  ' + LEVELS[next]!.name, act: () => { this.level = next; this.startMission(false, true); } });
    if (!won && !BOSS_PRACTICE && this.world.checkpoint) items.push({ label: () => 'RETRY FROM CHECKPOINT', act: () => this.startMission(true) });
    items.push({ label: () => (won ? 'PLAY AGAIN' : 'RETRY MISSION'), act: () => this.startMission(false) });
    items.push({ label: () => 'EXIT TO MENU', act: () => BOSS_PRACTICE ? location.replace('./') : this.openMain() });
    // the ending: the last mission won with every other one already flown
    const done = won && !nextLevel(this.level) && CAMPAIGN.every((id) => this.settings.cleared.includes(id));
    const total = CAMPAIGN.reduce((n, id) => n + (this.settings.best[id] ?? 0), 0);
    const debrief: [string, string][] = won ? STORY[this.level].debrief.map((l): [string, string] => [l, COL.cyan]) : []; // what is found afterwards
    const ending: [string, string][] = done ? [['ALL FIVE FLOWN. WELCOME HOME.', COL.cyan], ['CAMPAIGN SCORE      ' + total, COL.amber]] : [];
    return new Menu(BOSS_PRACTICE ? (won ? 'BOSS DEFEATED' : 'PRACTICE OVER') : done ? 'CAMPAIGN COMPLETE' : won ? 'MISSION COMPLETE' : 'MISSION FAILED', items, {
      w: won ? 232 : 220, x: won ? 10 : undefined, border: won ? COL.amber : COL.red, titleCol: won ? COL.amber : COL.red, screen: won ? 'won' : 'failed',
      card: (): Card => {
        const st = this.world.stats, g = won ? this.lastGrade : null;
        const paints = this.newPaints.map((p) => 'NEW PAINT: ' + PAINT_NAMES[p] + '.');
        return {
          portrait: won ? 'neroPortrait' : null,
          heading: won ? this.world.def.won : this.world.def.lost,
          sub: done ? 'ALL FIVE FLOWN. WELCOME HOME.   CAMPAIGN SCORE ' + total : DIFF[this.settings.difficulty] + ' DIFFICULTY' + (st.ally > 0 ? '   /   WINGMAN SAVED' : st.ally < 0 ? '   /   WINGMAN LOST' : ''),
          rows: [['ENEMIES DESTROYED', st.kills + ' OF ' + Math.max(st.sent, st.kills)], ['TIME TAKEN', this.fmtTime(st.time)], ['OBJECTIVES COMPLETED', st.objectives + ' / 6'],
            ['DAMAGE RECEIVED', String(Math.round(st.damage))], ...((st.bestChain ?? 1) > 1 ? [['BEST KILL CHAIN', 'X' + st.bestChain + '  (+' + this.world.chain.bonus + ')'] as [string, string]] : []), ...(won && this.world.fight.bonus > 0 ? [['BOSS FIGHT BONUS', '+' + this.world.fight.bonus] as [string, string]] : []), ['SCORE', String(st.score)], ...(g ? [['SALVAGE', '+' + g.salvage] as [string, string]] : [])],
          medal: g ? g.rank : null, medalNote: g ? MEDAL[g.rank] + (g.best ? '  /  NEW BEST' : '') : '',
          textHead: won ? 'FOUND AFTERWARDS (STORY DRAFT)' : paints.length ? 'EARNED' : undefined,
          text: [...(won ? [STORY[this.level].debrief.join(' ')] : []), ...paints],
        };
      },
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
    this.fitShip();
    const other = this.world.def.id !== this.level;
    if (other) this.world.loadLevel(this.level);
    this.musicTest = null;
    this.world.reset(fromCheckpoint);
    this.audio.start();
    // Koran starts off the hangar pad the first time (restarts go straight in); the other worlds are dropped onto
    const onPad = !fromCheckpoint && this.mode === 'menu' && this.level === 'koran' && !other;
    const launch = () => { if (onPad) { this.world.startSeat(); if (this.world.seat) this.world.step(0, ZERO); } }; // 0.34: the cockpit close-up comes first, and the launch follows it
    // with the painted screens the prologue is a cutscene and the briefing screen stands for the map and dossier pages,
    // so only the fly-over of the world (and the drop onto it) is left of the old intro
    const s = this.settings, first = this.level === 'koran' && !s.prologueSeen && !this.ui.on;
    const only: Phase[] | undefined = this.ui.on ? ['tour', ...(onPad ? [] : ['drop' as Phase])] : undefined;
    if (BOSS_PRACTICE) this.world.warp(5);
    else if (intro && !fromCheckpoint && s.intros && this.world.startBrief({ prologue: first, drop: !onPad, only }, launch)) {
      if (first) { s.prologueSeen = true; saveSettings(s); }
    } else launch();
    this.chase.snap(this.world.flight);
    this.mode = 'play'; this.menu = null; this.stack = []; this.endShown = false; this.restartHold = 0;
    this.input.centreCursor(); this.input.wantLock = true; this.input.requestLock();
  }
  // The prologue again, from the archive.
  private playPrologue(): void {
    if (this.ui.on) { this.playScene('PROLOGUE', this.prologueFrames(), null, 'themeA'); return; }
    this.audio.start();
    this.world.reset(false);
    if (!this.world.startBrief({ prologue: true, drop: false, only: ['prologue'] }, () => this.openMain())) return;
    this.mode = 'play'; this.menu = null; this.stack = []; this.endShown = false; this.restartHold = 0;
  }
  private skipBrief(): void { const w = this.world; if (w.brief) { w.brief.skipAll(); w.step(0, ZERO); } }
  pause(): void { if (!this.running) return; this.skipBrief(); if (!this.running) return; this.stack = []; this.menu = this.pauseMenu(); this.input.releaseLock(); this.input.wantLock = false; this.audio.engine(0, false, false); this.audio.quiet(); this.audio.hush(); }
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
    this.xbox.update(Math.min(real, 0.5), inp.padActive, inp.takeMouse());
    // 0.29 (a suggestion): five seconds of a slow picture while flying, and the costliest graphics still on are switched off
    if (AUTO_GFX && this.settings.autoGfx && this.running && !this.frozen && !document.hidden) {
      this.slowT = this.fps < 42 ? this.slowT + Math.min(real, 0.5) : Math.max(0, this.slowT - real * 2);
      if (this.slowT > 5) { this.slowT = 0; if (this.lowerGraphics()) w.say('GRAPHICS LOWERED TO KEEP IT SMOOTH', C.amber, 3.5); }
    } else this.slowT = 0;
    // slow motion (the boss kill): the world runs at a third of its speed and eases back
    const slow = fx.slowT > 0 && this.mode === 'play' && !this.menu;
    this.audio.slow(slow ? Math.min(1, fx.slowT / 0.35) : 0); // and the sound drops with it
    if (slow) { fx.slowT = Math.max(0, fx.slowT - dt); dt *= 1 - 0.68 * Math.min(1, fx.slowT / 0.35); }
    // 0.25 (W1): a kill holds the picture still for a few hundredths of a second
    if (fx.stopT > 0) { if (this.mode === 'play' && !this.menu && !this.frozen) { fx.stopT = Math.max(0, fx.stopT - real); dt *= 0.04; } else fx.stopT = 0; }

    // debug keys
    if (inp.keyHit('F3')) this.debug = !this.debug;
    if (this.debug) {
      if (inp.keyHit('F4')) w.god = !w.god;
      if (inp.keyHit('F6')) w.warp(w.zone);
      for (let i = 0; i < 6; i++) if (inp.keyHit('Digit' + (i + 1))) w.warp(i);
    }

    if (this.mode === 'menu') {
      // the hangar pad: the Sunlance turns on its turntable, Nero waits beside it, the camera drifts
      this.fitShip(); w.menuSpin(dt);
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
          inp.choosing = !!w.combat?.offer;
          let c = w.complete || w.failed ? ZERO : inp.controls();
          if (w.brief && inp.click && inp.device === 'touch') c = { ...c, fire: true }; // a tap anywhere moves the intro on
          w.step(dt, c);
          if (w.flight.boosting && w.playerAlive && !w.launch && !w.seat && !w.cine && !w.brief) this.chase.shake = Math.max(this.chase.shake, 0.2); // the airframe hums under boost
        }
      } else if (this.menu && this.endShown && !this.frozen) {
        w.step(dt, ZERO); // the world keeps moving behind the results
      } else if (this.menu && inp.keyHit(this.settings.keys.restart?.[0] ?? 'KeyR') && !inp.capture) this.startMission(false);
      if (!this.endShown && (w.complete || w.failed) && !this.menu) {
        this.endShown = true; w.freezePlayer = true;
        this.newPaints = BOSS_PRACTICE ? [] : this.earnPaints();
        this.settings.kills += w.stats.kills;
        for (const arm of RANKS.arms) this.settings.arms[arm] = w.arms.total(arm); // 0.25 (W10): and toward the rank of the weapon that made it
        w.arms.got = {}; saveSettings(this.settings); // 0.24 (S9): every kill counts toward the marks under the canopy
        if (w.complete && !BOSS_PRACTICE) this.record();
        this.open(this.endMenu(w.complete), false);
      }
      this.placeCamera(dt);
    }
    this.wasLocked = inp.locked;

    if (this.menu) {
      const m = this.menu;
      if (m.o.screen === 'title' || m.o.screen === 'main') (window as any).FSB?.menu(); // full screen button, top right, on the title and main menu
      if (m.o.screen === 'title' && inp.startHit()) { this.audio.select(); m.items[0].act!(); }
      else updateMenu(m, inp, dt, this.audio);
      if (this.menu === m) m.o.tick?.(real);
    }
    this.menuMusic();
    // the painted screens draw whatever menu is up, and are taken away when there is none
    const um = this.menu, live = this.mode === 'play';
    this.ui.sync(um, { live, device: inp.device, info: um?.o.info?.() ?? '', hud: this.hud.canvas, gw: this.hud.w, gh: this.hud.h });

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
      v.update(real, !this.menu!.o.viewFull, this.px.w, this.px.h, this.ui.on);
      this.px.setTint(0, 0, 0, 0); this.px.setGrade([1, 1, 1], [0, 0, 0], 1);
      this.px.setImpact(0, 0, 0, 0); for (let i = 0; i < 4; i++) this.px.setWave(i, 0, 0, 0, 0);
      this.px.render(v.scene, v.cam, true); this.drawHud(); inp.endFrame(); return;
    } else if (this.viewer.key) { this.viewer.clear(); this.px.setPalette(w.def.theme.palette); shared.uFogNear.value = w.def.theme.fogNear; shared.uFogFar.value = w.def.theme.fogFar; }
    if (this.sheet) { this.px.setTint(0, 0, 0, 0); this.px.setGrade([1, 1, 1], [0, 0, 0], 1); this.px.render(this.sheet.scene, this.sheet.cam, true); this.hud.clear(); inp.endFrame(); return; }
    // from the cockpit the ship is not in the picture: the HUD draws its nose instead
    const seat = this.cockpit && w.rig.root.visible;
    if (seat) w.rig.root.visible = false;
    if (!this.ui.covers) { this.extras(real); this.px.render(w.scene, this.cam); this.tris = this.px.tris; } // a painting that fills the window needs no picture under it
    if (seat) w.rig.root.visible = true;
    this.drawHud();
    inp.endFrame();
  }

  // 0.23: what the picture's extras need to know this frame: where shadows are wanted, where the mirror lies,
  // the rings big blasts push through the picture, and the impact frame.
  private shFocus = new THREE.Vector3(); private pv = new THREE.Vector3();
  private extras(real: number): void {
    const w = this.world, px = this.px, fx = w.fx, P = w.flight.pos, cam = this.cam;
    cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    if (this.mode === 'menu') { px.shadowFocus = this.shFocus.copy(w.level.padPos); px.shadowR = 110; }
    else if (w.rails) { px.shadowFocus = this.shFocus.set(w.route(P.z + 150).cx, P.y - 20, P.z + 150); px.shadowR = 300; }
    else { const o = w.boss.origin; px.shadowFocus = this.shFocus.set((P.x + o.x) / 2, (P.y + o.y) / 2, (P.z + o.z) / 2); px.shadowR = 440; }
    w.amb.quiet = this.mode !== 'play';
    w.look.close = this.mode !== 'play' || !!w.brief || !!w.cine || !!w.launch || !!w.seat; // 0.24 (S7): the fine detail is for close-ups
    const mi = this.mode === 'play' ? w.mirror() : null;
    px.mirrorY = mi ? mi.y : null; px.mirrorTer = !!mi && mi.ter;
    shared.uSkyFar.value = this.mode === 'play' ? P.z : 0;
    // onto the screen: 0..1 across and up; nothing for what is behind the camera
    const put = (x: number, y: number, z: number): number => { const v = this.pv.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); const d = -v.z; if (d < 1) return -1; v.applyMatrix4(cam.projectionMatrix); return d; };
    const tanH = Math.tan((cam.fov * Math.PI) / 360);
    for (let i = 0; i < 4; i++) {
      const r = this.mode === 'play' ? fx.rings[i] : undefined, d = r ? put(r.x, r.y, r.z) : -1;
      if (!r || d < 0) { px.setWave(i, 0, 0, 0, 0); continue; }
      const k = r.t / r.life, rad = (r.size * 0.4 + r.size * 13 * r.t) / (2 * d * tanH);
      px.setWave(i, this.pv.x * 0.5 + 0.5, this.pv.y * 0.5 + 0.5, rad, (1 - k) * Math.min(1, r.size / 15) * Math.min(1, 260 / d + 0.35));
    }
    const m = fx.imp;
    if (this.mode === 'play' && (m.frames > 0 || m.t > 0)) {
      const d = put(m.x, m.y, m.z), sx = d > 0 ? Math.max(0.1, Math.min(0.9, this.pv.x * 0.5 + 0.5)) : 0.5, sy = d > 0 ? Math.max(0.1, Math.min(0.9, this.pv.y * 0.5 + 0.5)) : 0.5;
      if (m.frames > 0) { px.setImpact(sx, sy, 2, m.seed); if (!this.frozen) m.frames--; } // (a test that steps the game itself holds the frame)
      else { px.setImpact(sx, sy, Math.min(0.99, m.t / 0.16), m.seed); if (!this.frozen) m.t = Math.max(0, m.t - real); }
    } else px.setImpact(0, 0, 0, 0);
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
    if (w.seat) { const t = w.seat.t; if (t < SEAT.cut) cockpitShot(this.cam, w.flight, 0, t / SEAT.cut); else cockpitShot(this.cam, w.flight, 1, (t - SEAT.cut) / (SEAT.len - SEAT.cut)); this.wasCine = true; return; }
    if (w.launch) { this.launchCamera(w.launch.t); this.wasCine = true; return; }
    if (w.cine) { this.introCamera(w.cine.t); this.wasCine = true; return; }
    if (this.wasCine) { this.wasCine = false; this.cam.up.set(0, 1, 0); this.chase.snap(w.flight); }
    if (!w.playerAlive) return; // camera holds where the ship went down
    this.cockpit = this.chase.view === 2;
    if (this.running || this.frozen) this.chase.update(dt, w.flight, (x, z) => w.ground(x, z));
  }

  private menuCamera(): void {
    if (this.camOverride) { const o = this.camOverride, c = this.cam; c.clearViewOffset(); c.position.set(o.pos[0], o.pos[1], o.pos[2]); c.up.set(0, 1, 0); c.lookAt(o.look[0], o.look[1], o.look[2]); if (c.fov !== o.fov) { c.fov = o.fov; c.updateProjectionMatrix(); } return; } // developer view
    const pad = this.world.level.padPos, a = MENU_CAM.a + Math.sin(this.t * 0.11) * 0.16, c = this.cam;
    // the paint screen's list is wider than the old menu was: the camera stands further back and looks further aside
    const wide = this.ui.shown && this.menu?.o.screen === 'paint', r = MENU_CAM.r + (wide ? 5 : 0), side = MENU_CAM.side - (wide ? 6.5 : 0);
    c.position.set(pad.x + Math.sin(a) * r, pad.y + MENU_CAM.h + Math.sin(this.t * 0.2) * 1.2, pad.z + Math.cos(a) * r);
    // look to one side of the ship, so that it sits right of the menu
    c.up.set(0, 1, 0); c.lookAt(pad.x + Math.cos(a) * side, pad.y + MENU_CAM.look, pad.z - Math.sin(a) * side);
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
    earn('gold', st.score - w.chain.bonus >= PAINT_GOALS.score);
    earn('camo', st.kills >= PAINT_GOALS.kills);
    // 0.24 (S9): three more schemes (suggestions)
    earn('crimson', w.chain.best >= 5);
    earn('frost', w.complete && this.level === 'lyria');
    earn('midnight', w.complete && rankOf(points(st, this.settings.difficulty)) === 'S');
    if (got.length) saveSettings(this.settings);
    return got;
  }

  // The mission is flown: it is marked on the campaign and the next one opens.
  private record(): void {
    const s = this.settings, id = this.level, sc = this.world.stats.score;
    if (!s.cleared.includes(id)) s.cleared.push(id);
    if (sc > (s.best[id] ?? 0)) s.best[id] = sc;
    // the grade, the medal that goes with it, and the salvage the run brought home
    // (0.22) salvage and the gold paint are worked out without the kill chain's extra, so upgrades cost what they did
    const pts = points(this.world.stats, s.difficulty), rank = rankOf(pts), sal = salvage(sc - this.world.chain.bonus, rank), best = better(rank, s.grades[id] as Rank | undefined);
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
    const dom = this.ui.shown; // the menu is on the painted screens, not in the pixel HUD
    if (this.mode === 'menu' && dom) return;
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
        else if (w.launch || w.seat) h.launch(w, this.input, this.t); else if (w.cine) h.intro(w, this.input, this.t); else { if (this.cockpit) h.cockpit(w.flight); h.flight(w, this.cam, this.input, this.t); }
        if (this.restartHold > 0.1) h.text('HOLD TO RESTART', h.w / 2, h.h / 2 + 60, COL.white, 1);
        // first seconds of a mission: remind the player of the basics
        if (!w.combat?.offer && !w.combat?.active && w.stats.time < (w.combat ? 6 : 11) && w.stats.retries === 0 && !this.menu && !w.cine && !w.launch && !w.seat && !w.brief) {
          const d = this.input.device;
          const l = d === 'pad' ? ['LEFT STICK MOVES AND AIMS   LB BRAKE   RB BOOST', 'RT FIRE   A MISSILE   Y BOMB   X / B BARREL ROLL']
            : d === 'touch' ? ['LEFT THUMB MOVES AND AIMS   BRK SLOWS DOWN', 'FIRE AT RED TARGETS   TAP ROLL TO BARREL ROLL']
            : ['MOUSE OR ARROWS MOVE AND AIM   S BRAKE   SHIFT BOOST', 'CLICK OR J FIRE   SPACE MISSILE   ' + this.input.keyLabel('dodgeL') + ' / ' + this.input.keyLabel('dodgeR') + ' BARREL ROLL'];
          const y = d==='touch' ? h.h-56 : h.h-26;
          const span = Math.min(h.w-10, Math.max(l[0].length,l[1].length)*5+12, d==='touch'?280:h.w-244);
          if(span>150){
            h.plate((h.w-span)/2,y-4,span,25,COL.cyan,0);
            h.g.save(); h.g.translate(h.w/2,y);
            h.g.scale(Math.min(1,(span-9)/(Math.max(l[0].length,l[1].length)*6)),1);
            h.text(l[0],0,0,COL.white,1); h.text(l[1],0,10,COL.cyan,1);
            h.g.restore();
          } else h.text(l[1], h.w / 2, h.h - 68, COL.white, 1);
        }
        if (this.debug) h.debug(w, this.fps, this.tris);
        if (this.menu && !dom) h.dither();
      }
    }
    if (dom) return;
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
        far: { far, ins, old, LEN, CUTS, ARENA_K },
        art: { ART, GALLERY, portrait, tvFace, mouthShape, MOUTH, still, stillFrame, stillPan, STILL_DATA },
        sound: { spoken, REC },
        sheet: (names: string[], size?: number) => game.showSheet(names, size),
        // run the simulation without waiting for frames
        sim(seconds: number, c: Partial<Controls> = {}) { const cc = { ...ZERO, ...c }; const n = Math.round(seconds * 60); for (let i = 0; i < n; i++) { game.world.step(1 / 60, cc); cc.choice = undefined; cc.missile = false; cc.bomb = false; cc.dodge = 0; cc.alt = false; cc.order = false; } },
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
