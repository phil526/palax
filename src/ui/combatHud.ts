import type { Hud } from './hud';
import type { World } from '../game/world';
import type { Input } from '../game/input';
import type { Target } from '../game/types';
import { UPGRADES } from '../game/koranCombat';
import * as T from 'three';

const cyan = '#77f8ff',
  amber = '#ffcc59',
  white = '#fffaf0',
  red = '#ff6151',
  dark = '#061526';
const delta = new T.Vector3(),
  relative = new T.Vector3();
export function targetDiamond(h: Hud, w: World, e: Target, x: number, y: number, size: number, t: number) {
  const g = h.g,
    weak = e === w.boss.weak || e === w.boss.core;
  const selected = e === w.lockTarget,
    locked = selected && w.locked,
    leader = (e as { leader?: boolean }).leader;
  const color = weak ? amber : e.shielded ? cyan : locked ? cyan : leader ? amber : red;
  const r = Math.min(27, size * 0.87) + (selected && !locked ? 9 * (1 - w.lockProgress) : 0);
  g.save();
  g.translate(x, y);
  g.shadowColor = dark;
  g.shadowBlur = 2;
  g.lineJoin = 'round';
  if (selected || weak) {
    g.save();
    g.rotate(Math.PI / 4 + (locked ? 0 : 0.14 * Math.sin(t * 6)));
    g.strokeStyle = color;
    g.lineWidth = 1.15;
    const k = r * 0.84 + Math.sin(t * 7) * 0.95;
    for (let n = 0; n < 4; n++) {
      g.rotate(Math.PI / 2);
      g.beginPath();
      g.moveTo(k * 0.33, k);
      g.lineTo(k, k);
      g.lineTo(k, k * 0.33);
      g.stroke();
    }
    g.restore();
    if (e.maxHp > 0) h.sbar(-12, -r * 1.2 - 7, 24, 4, e.hp / e.maxHp, color);
    if (weak || leader) h.text(weak ? 'WEAK POINT' : 'LEADER', 0, -r * 1.2 - 15, amber, 1, 0.84);
    if (selected && w.marks.length === 0) {
      const y0 = r * 1.2 + 3;
      h.text(w.torpReady ? 'TORPEDO' : locked ? 'LOCKED' : 'TRACKING', 0, y0, color, 1, 0.8);
      h.sbar(-10, y0 + 7, 20, 3, locked ? w.torpT / 2 : w.lockProgress, color);
    }
  } else {
    g.strokeStyle = color;
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(-3.4, -r - 3);
    g.lineTo(0, -r - 0.5);
    g.lineTo(3.4, -r - 3);
    g.stroke();
    if (leader) h.text('LEADER', 0, -r - 13, amber, 1, 0.85);
    if (e.hp < e.maxHp && e.maxHp > 0) h.sbar(-8, r + 1, 16, 4, e.hp / e.maxHp, color);
  }
  g.restore();
}
export function combatHud(h: Hud, w: World, cam: T.PerspectiveCamera, input: Input) {
  const c = w.combat;
  if (!c || !w.playerAlive || w.complete || w.completeT >= 0) return;
  const W = h.w,
    H = h.h,
    g = h.g,
    cx = W / 2,
    cy = H / 2,
    f = w.flight,
    touch = input.device === 'touch';
  const tag = (s: string, y: number, col: string) => {
    const wid = Math.max(74, Math.ceil(s.length * 5.2) + 19);
    h.plate(cx - wid / 2, y, wid, 15, col, 0);
    h.rect(cx - wid / 2 + 4, y + 4, 2, 7, col);
    h.rect(cx + wid / 2 - 6, y + 4, 2, 7, col);
    h.label(s, cx, y + 4, col, 1);
  };
  for (const q of c.floats) {
    const pos = h.project(q.p, cam);
    if (!pos.front || pos.y < 48 || pos.y > H - 10) continue;
    g.save();
    g.globalAlpha = Math.min(1, q.life * 3);
    h.text(q.text, pos.x, pos.y - 16 - (1 - q.life) * 26, amber, 1, 1 + 0.3 * q.life ** 5);
    g.restore();
  }
  // Directions stay relative to the view even with a cockpit roll or a missile astern.
  let inbound = Infinity,
    rear = false;
  for (const m of w.missiles) {
    if (!m.active || m.owner !== 1 || !m.tracking) continue;
    delta.subVectors(m.pos, f.pos);
    const d = delta.length();
    if (d > 700) continue;
    delta.transformDirection(cam.matrixWorldInverse);
    if (d < inbound) {
      inbound = d;
      rear = delta.z > 0;
    }
    const angle = Math.atan2(-delta.y, delta.x);
    g.save();
    g.translate(cx + Math.cos(angle) * W * 0.22, cy + Math.sin(angle) * H * 0.28);
    g.rotate(angle);
    g.fillStyle = d < 115 ? white : red;
    g.strokeStyle = dark;
    g.beginPath();
    g.moveTo(7, 0);
    g.lineTo(-4, 5);
    g.lineTo(-1, 0);
    g.lineTo(-4, -5);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
  let parrySoon = false;
  if (f.barrelCd <= 0) {
    for (const shot of w.bolts) {
      if (!shot.active || shot.owner !== 1) continue;
      delta.set(shot.x, shot.y, shot.z).sub(f.pos);
      relative.set(shot.vx, shot.vy, shot.vz).sub(f.vel);
      const eta = -delta.dot(relative) / Math.max(1, relative.lengthSq());
      if (eta > 0 && eta < 0.32 && delta.addScaledVector(relative, eta).length() < 11) {
        parrySoon = true;
        break;
      }
    }
  }
  if ((parrySoon || inbound < 62) && f.barrelCd <= 0) tag('ROLL TO PARRY', cy + 25, cyan);
  else if (inbound < Infinity) tag((rear ? 'REAR MISSILE' : 'MISSILE') + '   ' + Math.round(inbound) + ' M', cy + 25, red);
  const priority = c.sweepWarning || (c.defences.hint ? c.defences.hint + '   ' + c.defences.distance + ' M' : '');
  if (priority) tag(priority, w.bannerT > 0 ? 78 : w.rails ? 39 : 56, amber);
  else if (c.awardT > 0) tag(c.title, w.rails ? 20 : w.bannerT > 0 ? 77 : 58, c.title.startsWith('PERFECT') ? cyan : amber);
  else if (c.waveT > 0) tag('WAVE CLEAR', 20, cyan);
  else if (w.noticeT > 0 && w.notice.startsWith('FLIGHT LEADER')) tag('HIT THE LEADER FIRST', 20, amber);

  if (c.offer) {
    const y = H - (touch ? 64 : 36),
      width = touch ? 82 : 94;
    const keys = input.device === 'pad' ? ['LS', 'RS'] : ['1', '2'];
    for (let i = 0; i < 2; i++) {
      const x = cx + (i ? 3 : -width - 3),
        color = i ? amber : cyan;
      const [name, desc] = UPGRADES[c.offer[i]];
      g.save();
      g.fillStyle = 'rgba(5,17,33,.93)';
      g.strokeStyle = color;
      g.lineWidth = 0.8;
      g.beginPath();
      g.roundRect(x, y, width, 27, 4);
      g.fill();
      g.stroke();
      g.fillStyle = color;
      g.beginPath();
      g.roundRect(x + 4, y + 5, 15, 15, 3);
      g.fill();
      h.text(keys[i], x + 11.5, y + 9, dark, 1, 0.94);
      h.text(name, x + 23, y + 4, color, 0, 0.98);
      h.text(desc, x + 23, y + 14, white, 0, 0.78);
      if (!i) h.rect(x + 4, y + 24, ((width - 8) * c.chooseT) / 6, 1.3, cyan);
      g.restore();
    }
    h.text(
      (touch ? 'TAP TO CHOOSE' : input.device === 'pad' ? 'CLICK A STICK' : 'CHOOSE  1 / 2') +
        '    ' +
        Math.ceil(c.chooseT) +
        ' S',
      cx,
      y - 10,
      white,
      1,
      0.85,
    );
  } else if (c.active) {
    const y = H - (touch ? 58 : 32);
    h.plate(cx - 54, y, 108, 17, cyan, 0);
    h.label(UPGRADES[c.active][0] + '   ' + Math.ceil(c.left) + ' S', cx, y + 3, cyan, 1);
    h.sbar(cx - 46, y + 11, 92, 4, c.timeFraction, cyan);
  }
}
