import { Settings, keyName } from '../settings';
import { XBOX } from '../xbox';

export interface Controls {
  choice?: 1 | 2;
  pitch: number; yaw: number; roll: number; throttle: number;
  boost: boolean; fire: boolean; lock: boolean; missile: boolean; bomb: boolean; dodge: number;
  alt?: boolean; order?: boolean; bombHeld?: boolean; // 0.25: the second weapon and the wing drones' orders (one press each); the bomb button still held
}

export interface TouchBtn { id: string; x: number; y: number; r: number; label: string; down: boolean }

export class Input {
  choosing = false;
  private keys = new Set<string>();
  private pressed = new Set<string>();
  cursor = { x: 0, y: 0 }; // virtual stick from the mouse, -1..1, +y is up
  mouseActive = false;
  private mouseIdle = 0;
  mouseL = false; mouseR = false;
  pointer = { x: -1, y: -1 }; // position in game pixels
  click = false; // primary press this frame (mouse or touch)
  mouseMoved = false;
  wantLock = false; // ask for pointer lock on the next click
  locked = false;
  device: 'kbm' | 'pad' | 'touch' = XBOX ? 'pad' : 'kbm'; // on a console the pointer is the controller too, so the prompts stay the controller's
  padActive = false;  // the controller was heard this frame
  mouseSeen = false;  // a mouse pointer moved or pressed since takeMouse() was last called
  padConnected = false;
  // edges from the gamepad
  private padPrev: boolean[] = [];
  private padNow: boolean[] = [];
  private padAxes = [0, 0, 0, 0];
  private navRepeat = 0;
  private navDir = 0;
  // touch
  touchUsed = false;
  stick = { active: false, id: -1, cx: 62, cy: 184, x: 0, y: 0 };
  buttons: TouchBtn[] = [];
  private touchIds = new Map<number, string>();
  private lastTap: Record<string, number> = {};
  private dodgeQueued = 0;
  capture: ((code: string) => void) | null = null;
  onFirstGesture: (() => void) | null = null;
  onGesture: (() => void) | null = null; // every press, so that sound a browser held back can be started again
  anyKey = false;

  constructor(private hud: HTMLCanvasElement, private s: Settings, private dims: () => { w: number; h: number }) {
    window.addEventListener('keydown', (e) => {
      if (this.capture) { e.preventDefault(); const c = this.capture; this.capture = null; c(e.code); return; }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
      if (!e.repeat) { this.pressed.add(e.code); this.tapCheck(e.code); }
      this.keys.add(e.code);
      this.device = 'kbm'; this.anyKey = true;
      this.gesture();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouseL = this.mouseR = false; });
    hud.addEventListener('contextmenu', (e) => e.preventDefault());
    hud.addEventListener('pointerdown', (e) => this.pDown(e));
    hud.addEventListener('pointermove', (e) => this.pMove(e));
    const up = (e: PointerEvent) => this.pUp(e);
    hud.addEventListener('pointerup', up); hud.addEventListener('pointercancel', up);
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === hud; });
    window.addEventListener('gamepadconnected', () => { this.padConnected = true; });
    this.layoutTouch();
  }

  // The painted screens are page elements laid over the picture: the pointer is read from them too.
  // A touch there counts when the finger lifts without having moved, so that a list can be dragged.
  attach(el: HTMLElement): void {
    let tap: { id: number; x: number; y: number } | null = null;
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') { this.pDown(e); return; }
      this.gesture(); this.touchUsed = true; this.device = 'touch'; tap = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    el.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') this.pMove(e); });
    el.addEventListener('pointerup', (e) => {
      if (e.pointerType !== 'touch') { this.pUp(e); return; }
      if (tap && tap.id === e.pointerId && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 14) { this.pointer = this.toGame(e); this.click = true; }
      tap = null;
    });
    el.addEventListener('pointercancel', (e) => { if (e.pointerType !== 'touch') this.pUp(e); tap = null; });
  }

  private gesture(): void { if (this.onFirstGesture) { const f = this.onFirstGesture; this.onFirstGesture = null; f(); } this.onGesture?.(); }
  takeMouse(): boolean { const m = this.mouseSeen; this.mouseSeen = false; return m; }

  /** Touch steering: a fixed D-pad (SETTINGS > TOUCH CONTROLS) instead of the floating stick. */
  get dpad(): boolean { return !!this.s.dpad; }
  layoutTouch(): void {
    const { w, h } = this.dims();
    this.stick.cx = 60; this.stick.cy = h - 62;
    const b = (id: string, x: number, y: number, r: number, label: string): TouchBtn => ({ id, x, y, r, label, down: false });
    this.buttons = [
      b('fire', w - 44, h - 50, 25, 'FIRE'),
      b('missile', w - 96, h - 28, 16, 'MSL'),
      b('boost', w - 92, h - 76, 17, 'BST'),
      b('lock', w - 38, h - 106, 14, 'LCK'),
      b('brake', w - 134, h - 62, 15, 'BRK'),
      b('bomb', w - 80, h - 114, 14, 'BMB'),
      b('alt', w - 124, h - 104, 14, 'ALT'),
      b('order', w - 168, h - 84, 12, 'DRN'),
      b('rollL', 138, h - 26, 19, '<ROLL'),
      b('rollR', w - 150, h - 22, 19, 'ROLL>'),
      b('pause', Math.round(w / 2), h - 13, 10, 'II'),
      b('view', Math.round(w / 2) + 30, h - 13, 10, 'CAM'),
    ];
  }

  private toGame(e: PointerEvent): { x: number; y: number } {
    const r = this.hud.getBoundingClientRect();
    const { w, h } = this.dims();
    return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
  }

  private pDown(e: PointerEvent): void {
    this.gesture();
    const g = this.toGame(e);
    this.pointer = g;
    if (e.pointerType === 'touch') {
      e.preventDefault();
      this.touchUsed = true; this.device = 'touch';
      this.click = true;
      const { w, h } = this.dims();
      if (this.choosing && Math.abs(g.x - w / 2) < 87 && g.y > h - 65 && g.y < h - 33) {
        this.pressed.add(g.x < w / 2 ? 'choice1' : 'choice2');
        return;
      }
      for (const b of this.buttons) {
        if (Math.hypot(g.x - b.x, g.y - b.y) < b.r + 5) {
          b.down = true; this.touchIds.set(e.pointerId, b.id); this.pressed.add('touch:' + b.id);
          if (b.id === 'rollL') this.dodgeQueued = -1; else if (b.id === 'rollR') this.dodgeQueued = 1; // one tap is a barrel roll
          return;
        }
      }
      if (g.x < w * 0.42 && !this.stick.active) {
        this.stick.active = true; this.stick.id = e.pointerId; this.stick.x = this.stick.y = 0;
        if (this.dpad) { const { h } = this.dims(); this.stick.cx = 60; this.stick.cy = h - 62; this.dpadAt(g); }
        else { this.stick.cx = g.x; this.stick.cy = g.y; }
      }
      return;
    }
    if (!XBOX) this.device = 'kbm';
    this.mouseSeen = true;
    if (e.button === 0) { this.mouseL = true; this.click = true; }
    if (this.wantLock) this.requestLock();
    if (e.button === 2) this.mouseR = true;
    if (e.button === 1) { this.pressed.add('mouse:mid'); e.preventDefault(); }
  }

  private pMove(e: PointerEvent): void {
    const g = this.toGame(e);
    if (e.pointerType === 'touch') {
      if (this.stick.active && e.pointerId === this.stick.id && this.dpad) this.dpadAt(g);
      else if (this.stick.active && e.pointerId === this.stick.id) {
        const R = 30; let dx = (g.x - this.stick.cx) / R, dy = (g.y - this.stick.cy) / R;
        const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
        this.stick.x = dx; this.stick.y = dy;
      }
      return;
    }
    this.pointer = g;
    this.mouseMoved = true; this.mouseSeen = true;
    const { w, h } = this.dims();
    if (this.locked) {
      const r = this.hud.getBoundingClientRect();
      const k = (this.s.sens * 2.4) / r.height;
      this.cursor.x += e.movementX * k; this.cursor.y -= e.movementY * k;
    } else {
      const k = 1 / (h * 0.36);
      this.cursor.x = (g.x - w / 2) * k; this.cursor.y = -(g.y - h / 2) * k;
    }
    const l = Math.hypot(this.cursor.x, this.cursor.y);
    if (l > 1) { this.cursor.x /= l; this.cursor.y /= l; }
    if (Math.abs(e.movementX) + Math.abs(e.movementY) > 0) { this.mouseActive = true; this.mouseIdle = 0; if (!XBOX) this.device = 'kbm'; }
  }

  // the D-pad: 8 directions from the thumb's angle round the cross's centre, full deflection (diagonals scaled to length 1)
  private dpadAt(g: { x: number; y: number }): void {
    const dx = g.x - this.stick.cx, dy = g.y - this.stick.cy;
    if (Math.hypot(dx, dy) < 6) { this.stick.x = this.stick.y = 0; return; }
    const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    const x = Math.round(Math.cos(a)), y = Math.round(Math.sin(a)), n = Math.hypot(x, y);
    this.stick.x = x / n; this.stick.y = y / n;
  }

  private pUp(e: PointerEvent): void {
    if (e.pointerType === 'touch') {
      if (this.stick.active && e.pointerId === this.stick.id) { this.stick.active = false; this.stick.x = this.stick.y = 0; }
      const id = this.touchIds.get(e.pointerId);
      if (id) { const b = this.buttons.find((q) => q.id === id); if (b) b.down = false; this.touchIds.delete(e.pointerId); }
      return;
    }
    if (e.button === 0) this.mouseL = false;
    if (e.button === 2) this.mouseR = false;
  }

  requestLock(): void {
    if (this.locked || this.touchUsed || XBOX) return; // on a console the pointer must stay free to reach the browser
    try { const p = (this.hud as any).requestPointerLock?.(); if (p && p.catch) p.catch(() => {}); } catch { /* not allowed here */ }
  }
  releaseLock(): void { try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* ignore */ } }
  centreCursor(): void { this.cursor.x = this.cursor.y = 0; this.mouseActive = false; }

  private tapCheck(code: string): void {
    const now = performance.now();
    const isL = this.is('rollL', code) || this.is('yawL', code), isR = this.is('rollR', code) || this.is('yawR', code);
    if (isL || isR) {
      const k = isL ? 'L' : 'R';
      if (now - (this.lastTap[k] || 0) < 260) this.dodgeQueued = isL ? -1 : 1;
      this.lastTap[k] = now;
    }
  }

  private is(action: string, code: string): boolean { return (this.s.keys[action] || []).includes(code); }
  // The first key bound to an action, as shown on screen.
  keyLabel(action: string): string { const c = (this.s.keys[action] || [])[0]; return c ? keyName(c) : '?'; }
  held(action: string): boolean { for (const c of this.s.keys[action] || []) if (this.keys.has(c)) return true; return false; }
  hit(action: string): boolean { for (const c of this.s.keys[action] || []) if (this.pressed.has(c)) return true; return false; }
  keyHit(code: string): boolean { return this.pressed.has(code); }
  private tb(id: string): boolean { const b = this.buttons.find((q) => q.id === id); return !!b && b.down; }
  private padHit(i: number): boolean { return !!this.padNow[i] && !this.padPrev[i]; }

  // Read the gamepad once per frame.
  poll(dt: number): void {
    this.padPrev = this.padNow;
    this.padNow = [];
    this.padAxes = [0, 0, 0, 0]; this.padActive = false;
    let pads: (Gamepad | null)[] = [];
    try { pads = navigator.getGamepads ? Array.from(navigator.getGamepads()) : []; } catch { pads = []; }
    for (const p of pads) {
      if (!p || !p.connected) continue;
      this.padConnected = true;
      for (let i = 0; i < p.buttons.length; i++) this.padNow[i] = p.buttons[i].pressed || p.buttons[i].value > 0.4;
      for (let i = 0; i < 4; i++) this.padAxes[i] = p.axes[i] || 0;
      if (this.padNow.some(Boolean) || Math.hypot(this.padAxes[0], this.padAxes[1]) > 0.5) { this.device = 'pad'; this.padActive = true; this.gesture(); }
      break;
    }
    // recentre mode: the virtual stick eases home when the mouse rests
    this.mouseIdle += dt;
    if (this.s.mouseMode === 1 && this.locked && this.mouseIdle > 0.1) {
      const k = Math.max(0, 1 - 3 * dt); this.cursor.x *= k; this.cursor.y *= k;
    }
  }

  private dz(v: number): number {
    const d = this.s.deadzone, a = Math.abs(v);
    return a < d ? 0 : Math.sign(v) * (a - d) / (1 - d);
  }

  // Flight controls from every device, summed and clamped.
  controls(): Controls {
    let pitch = 0, yaw = 0, roll = 0, throttle = 0;
    // keyboard
    const kp = (this.held('noseUp') ? 1 : 0) - (this.held('noseDown') ? 1 : 0);
    const ky = (this.held('yawR') ? 1 : 0) - (this.held('yawL') ? 1 : 0);
    if (kp !== 0 || ky !== 0) this.centreCursor();
    pitch += this.s.stickFlight ? kp : -kp; yaw += ky;
    roll += (this.held('rollR') ? 1 : 0) - (this.held('rollL') ? 1 : 0);
    throttle += (this.held('throttleUp') ? 1 : 0) - (this.held('throttleDown') ? 1 : 0);
    // mouse
    if (this.mouseActive) {
      const curve = (v: number) => Math.sign(v) * Math.pow(Math.min(1, Math.abs(v)), 1.35);
      const l = Math.hypot(this.cursor.x, this.cursor.y);
      if (l > 0.05) { yaw += curve(this.cursor.x); pitch += curve(this.cursor.y) * (this.s.mouseInvert ? -1 : 1); }
    }
    // gamepad
    // left stick, with the D-pad as a full-deflection stick
    const c1 = (v: number) => Math.max(-1, Math.min(1, v));
    const lx = c1(this.dz(this.padAxes[0]) + (this.padNow[15] ? 1 : 0) - (this.padNow[14] ? 1 : 0));
    const ly = c1(this.dz(this.padAxes[1]) + (this.padNow[13] ? 1 : 0) - (this.padNow[12] ? 1 : 0));
    const rx = this.dz(this.padAxes[2]);
    if (lx !== 0 || ly !== 0) this.centreCursor();
    yaw += lx; pitch += this.s.stickFlight ? ly : -ly; roll += rx;
    if (this.padNow[4]) throttle -= 1;
    if (this.tb('brake')) throttle -= 1;
    // touch
    if (this.stick.active) { yaw += this.stick.x; pitch += this.s.stickFlight ? this.stick.y : -this.stick.y; }
    if (this.s.invertX) yaw = -yaw;
    if (this.s.invertRoll) roll = -roll;
    const c = (v: number) => Math.max(-1, Math.min(1, v));
    let dodge = this.dodgeQueued; this.dodgeQueued = 0;
    if (this.hit('dodgeL')) dodge = -1;
    if (this.hit('dodgeR')) dodge = 1;
    if (this.padHit(2)) dodge = -1;
    if (this.padHit(1)) dodge = 1;
    // 0.25: the stick buttons are the second weapon (right) and the wing drones' orders (left); B and X still roll
    return {
      pitch: c(pitch), yaw: c(yaw), roll: c(roll), throttle: c(throttle),
      boost: this.held('boost') || !!this.padNow[5] || this.tb('boost'),
      fire: this.held('fire') || this.mouseL || !!this.padNow[7] || this.tb('fire'),
      lock: this.held('lock') || this.mouseR || !!this.padNow[6] || this.tb('lock'),
      missile: this.hit('missile') || this.padHit(0) || this.pressed.has('touch:missile'),
      bomb: this.hit('bomb') || this.padHit(3) || this.pressed.has('touch:bomb'),
      bombHeld: this.held('bomb') || !!this.padNow[3] || this.tb('bomb'),
      alt: this.hit('alt') || (!this.choosing && this.padHit(11) && !this.padNow[10]) || this.mouseMidHit() || this.pressed.has('touch:alt'),
      order: this.hit('order') || (!this.choosing && this.padHit(10) && !this.padNow[11]) || this.pressed.has('touch:order'),
      choice: !this.choosing ? undefined
        : this.keyHit('Digit1') || this.padHit(10) || this.pressed.has('choice1') ? 1
        : this.keyHit('Digit2') || this.padHit(11) || this.pressed.has('choice2') ? 2 : undefined,
      dodge,
    };
  }

  private mouseMidHit(): boolean { return this.pressed.has('mouse:mid'); }
  startHit(): boolean { return this.padHit(9); } // the controller's Start button
  // 0.29: both sticks clicked together pause as well, for where the browser keeps the Menu button to itself (an Xbox)
  private bothSticks(): boolean { return !!this.padNow[10] && !!this.padNow[11] && (this.padHit(10) || this.padHit(11)); }
  pauseHit(): boolean { return this.hit('pause') || this.padHit(9) || this.bothSticks() || this.pressed.has('touch:pause'); }
  // the next camera view: V or C, the controller's Back / View button, CAM on touch
  viewHit(): boolean { return this.hit('view') || this.padHit(8) || this.pressed.has('touch:view'); }
  restartHeld(): boolean { return this.held('restart'); }

  // Menu navigation edges.
  nav(dt: number): { dy: number; dx: number; ok: boolean; back: boolean } {
    let dy = 0, dx = 0;
    if (this.keyHit('ArrowUp') || this.keyHit('KeyW') || this.padHit(12)) dy = -1;
    if (this.keyHit('ArrowDown') || this.keyHit('KeyS') || this.padHit(13)) dy = 1;
    if (this.keyHit('ArrowLeft') || this.keyHit('KeyA') || this.padHit(14)) dx = -1;
    if (this.keyHit('ArrowRight') || this.keyHit('KeyD') || this.padHit(15)) dx = 1;
    const sy = Math.abs(this.padAxes[1]) > 0.55 ? Math.sign(this.padAxes[1]) : 0;
    if (sy !== 0) {
      if (this.navDir !== sy) { this.navDir = sy; this.navRepeat = 0.35; dy = sy; }
      else { this.navRepeat -= dt; if (this.navRepeat <= 0) { this.navRepeat = 0.14; dy = sy; } }
    } else this.navDir = 0;
    return {
      dy, dx,
      ok: this.keyHit('Enter') || this.keyHit('Space') || this.keyHit('NumpadEnter') || this.padHit(0),
      back: this.keyHit('Escape') || this.keyHit('Backspace') || this.padHit(1),
    };
  }

  endFrame(): void { this.pressed.clear(); this.click = false; this.mouseMoved = false; }
}
