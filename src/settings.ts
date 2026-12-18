// Saved options. localStorage can be missing or blocked, so every access is guarded.
import { RES_DEFAULT, RES_PRESETS } from './config';
export interface Settings {
  res: number; integer: boolean; sens: number; mouseInvert: boolean; stickFlight: boolean; autoLevel: boolean;
  deadzone: number; volume: number; mouseMode: number; keys: Record<string, string[]>; shake: boolean;
  invertX: boolean; invertRoll: boolean;
  dpad?: boolean; // touch: a fixed D-pad instead of the floating stick (5 Dec)
  paint: string; paints: string[]; // chosen paint scheme, and the ones earned so far
  cleared: string[]; best: Record<string, number>; // missions flown to the end, and the best score on each
  level: string; difficulty: number; // the mission PLAY starts, and 0 easy / 1 normal / 2 hard
  grades: Record<string, string>; // the best grade on each mission (S A B C D)
  salvage: number; upgrades: Record<string, number>; // what upgrades are bought with, and the level of each
  music: number; // how loud the music is next to everything else, 0 to 1
  voice: number; // how loud the spoken lines are, 0 to 1 (0: no voices)
  recorded: boolean; // the recorded sound set (effects, soundtrack, voices); off: the sounds worked out in the browser
  view: number; // camera: 0 chase, 1 far, 2 cockpit
  ink: boolean; // dark outlines round ships, enemies and bosses
  intros: boolean; prologueSeen: boolean; // the mission intros are shown, and the prologue has been (it is shown once)
  sharp: boolean; // one-time flag: a saved 456 x 248 from before the sharper picture became the default is moved up once
  glow: boolean; shadows: boolean; mirrors: boolean; // 0.23: glow and heat haze, cast shadows, reflections (each costs some frame rate)
  impact: boolean; camMoves: boolean; // 0.23: impact frames; the camera's bank and its close-up when a wave is cleared
  gun: number; guns: number[]; alt: number; arms: Record<string, number>; hitStop: boolean; // 0.25: the cannon fitted (0 blaster, 1 scatter, 2 lance) and the ones owned; the second weapon (0 rail, 1 chain, 2 flak); kills made with each weapon; the freeze on a kill
  art: number; kills: number; // 0.24 (S9): the nose art chosen (0: none), and every kill of the campaign, for the marks under the canopy
  margin: number; autoGfx: boolean; // 0.29: the share of the screen left empty at each edge, in percent (a television's overscan); the costly graphics switch themselves off when the picture is slow
  upIsUp: boolean; // one-time flag: saved settings from before 'up is up' became the default are switched over once
}

export const DEFAULT_KEYS: Record<string, string[]> = {
  rollL: ['KeyA'], rollR: ['KeyD'], throttleUp: ['KeyW'], throttleDown: ['KeyS'],
  boost: ['ShiftLeft', 'ShiftRight'], fire: ['KeyJ'], missile: ['Space', 'KeyK'], lock: ['KeyL'], bomb: ['KeyB', 'KeyF'],
  alt: ['KeyH', 'KeyN'], order: ['KeyG'],
  dodgeL: ['KeyQ'], dodgeR: ['KeyE'], noseUp: ['ArrowDown'], noseDown: ['ArrowUp'],
  yawL: ['ArrowLeft'], yawR: ['ArrowRight'], pause: ['Escape', 'KeyP'], restart: ['KeyR'], view: ['KeyV', 'KeyC'],
};

export const ACTION_LABELS: [string, string][] = [
  ['rollL', 'ROLL LEFT'], ['rollR', 'ROLL RIGHT'], ['throttleUp', 'THROTTLE UP'], ['throttleDown', 'BRAKE'],
  ['boost', 'BOOST'], ['fire', 'FIRE'], ['missile', 'MISSILE'], ['bomb', 'PLASMA BOMB'], ['lock', 'HOLD LOCK'], ['alt', 'SECOND WEAPON'], ['order', 'DRONE ORDERS'],
  ['dodgeL', 'BARREL ROLL L'], ['dodgeR', 'BARREL ROLL R'], ['noseUp', 'NOSE UP'], ['noseDown', 'NOSE DOWN'],
  ['yawL', 'YAW LEFT'], ['yawR', 'YAW RIGHT'], ['view', 'CAMERA VIEW'],
];

// A direct practice run reads the pilot's controls and paint but is never saved.
export const BOSS_PRACTICE = new URLSearchParams(location.search).get('practice') === 'koran';
const KEY = 'palax2-settings-v1';
export function hasSaved(): boolean { try { return !!localStorage.getItem(KEY); } catch { return false; } }

export function defaults(): Settings {
  return {
    res: RES_DEFAULT, sharp: true, integer: false, sens: 1, mouseInvert: false, stickFlight: false, autoLevel: true,
    deadzone: 0.15, volume: 0.7, mouseMode: 0, keys: JSON.parse(JSON.stringify(DEFAULT_KEYS)), shake: true,
    invertX: false, invertRoll: false, upIsUp: true, paint: 'white', paints: ['white'],
    cleared: [], best: {}, grades: {}, salvage: 0, upgrades: {}, music: 0.7, voice: 0.9, recorded: true, view: 0, ink: true, level: 'koran', difficulty: 1, intros: true, prologueSeen: false,
    glow: true, shadows: true, mirrors: true, impact: true, camMoves: true, art: 0, kills: 0, gun: 0, guns: [0], alt: 0, arms: {}, hitStop: true, margin: 0, autoGfx: true,
  };
}

export function loadSettings(): Settings {
  const s = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = JSON.parse(raw);
      Object.assign(s, o);
      s.keys = { ...JSON.parse(JSON.stringify(DEFAULT_KEYS)), ...(o.keys || {}) };
      if (!o.upIsUp) { s.stickFlight = false; s.upIsUp = true; }
      if (!o.sharp) { if (s.res === 0) s.res = RES_DEFAULT; s.sharp = true; }
      if (!RES_PRESETS[s.res]) s.res = RES_DEFAULT;
      if (!Array.isArray(s.paints) || !s.paints.includes('white')) s.paints = ['white'];
      if (!s.paints.includes(s.paint)) s.paint = 'white';
      if (!Array.isArray(s.cleared)) s.cleared = [];
      if (!s.best || typeof s.best !== 'object') s.best = {};
      if (!s.grades || typeof s.grades !== 'object') s.grades = {};
      if (!s.upgrades || typeof s.upgrades !== 'object') s.upgrades = {};
      if (typeof s.salvage !== 'number' || !(s.salvage >= 0)) s.salvage = 0;
      if (typeof s.music !== 'number' || !(s.music >= 0 && s.music <= 1)) s.music = 0.7;
      if (s.view !== 1 && s.view !== 2) s.view = 0;
      s.ink = s.ink !== false;
      for (const k of ['glow', 'shadows', 'mirrors', 'impact', 'camMoves'] as const) s[k] = s[k] !== false;
      if (![0, 1, 2, 3, 4].includes(s.art)) s.art = 0;
      if (typeof s.kills !== 'number' || !(s.kills >= 0)) s.kills = 0;
      if (!Array.isArray(s.guns) || !s.guns.includes(0)) s.guns = [0];
      if (!s.guns.includes(s.gun)) s.gun = 0;
      if (![0, 1, 2].includes(s.alt)) s.alt = 0;
      if (!s.arms || typeof s.arms !== 'object') s.arms = {};
      s.hitStop = s.hitStop !== false;
      if (![0, 2, 4, 6, 8].includes(s.margin)) s.margin = 0;
      s.autoGfx = s.autoGfx !== false;
      if (typeof s.level !== 'string') s.level = 'koran';
      if (![0, 1, 2].includes(s.difficulty)) s.difficulty = 1;
      s.intros = s.intros !== false; s.prologueSeen = !!s.prologueSeen;
    }
  } catch { /* storage unavailable */ }
  return s;
}

export function saveSettings(s: Settings): void {
  if (BOSS_PRACTICE) return;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

export function keyName(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Arrow')) return code.slice(5).toUpperCase();
  const m: Record<string, string> = { ShiftLeft: 'L-SHIFT', ShiftRight: 'R-SHIFT', Space: 'SPACE', Escape: 'ESC', ControlLeft: 'L-CTRL', ControlRight: 'R-CTRL', Enter: 'ENTER', Tab: 'TAB', AltLeft: 'L-ALT', AltRight: 'R-ALT' };
  return m[code] ?? code.toUpperCase().slice(0, 8);
}
