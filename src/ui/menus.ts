import { Audio } from '../audio';
import { XBOX } from '../xbox';
import { Input } from '../game/input';
import { COL, Hud } from './hud';
import { textWidth } from './font';
import type { ArtKey } from '../assets';
import type { Card, Screen } from './anime';

// How an item reads on the painted screens when it should differ from its pixel label: a name, a
// second line under it, a figure at the right, a small picture.
export interface ItemLook { name: string; sub?: string; value?: string; thumb?: ArtKey }
export interface Item { label: () => string; act?: () => void; left?: () => void; right?: () => void; disabled?: () => boolean; quiet?: boolean; look?: () => ItemLook }
export interface MenuOpts {
  w?: number; x?: number; y?: number; plain?: boolean; border?: string; titleCol?: string;
  lines?: () => [string, string?][]; back?: () => void; cols?: number; lineH?: number;
  view?: () => string | null; // a model for the viewer to turn behind this menu (no dither over it)
  viewFull?: boolean;         // the model has the middle of the picture, not the right-hand side
  // the painted screens (src/ui/anime.ts)
  screen?: Screen;            // which layout and backdrop this menu has
  card?: () => Card | null;   // what stands beside the list: a picture, figures, a medal, a radio message
  info?: () => string;        // a line along the bottom
  tick?: (dt: number) => void; // called every frame while the menu is up (a cutscene moves itself on)
}

export class Menu {
  sel = 0;
  rects: { x: number; y: number; w: number; h: number; mid?: number }[] = []; // mid: left of it a click steps the item down, right of it up
  constructor(public title: string, public items: Item[], public o: MenuOpts = {}) {
    while (this.sel < items.length - 1 && items[this.sel].disabled?.()) this.sel++;
  }
}

export function updateMenu(m: Menu, inp: Input, dt: number, audio: Audio): void {
  const n = inp.nav(dt);
  const move = (d: number) => {
    let s = m.sel;
    for (let i = 0; i < m.items.length; i++) { s = (s + d + m.items.length) % m.items.length; if (!m.items[s].disabled?.()) break; }
    if (s !== m.sel) { m.sel = s; audio.menu(); }
  };
  if (n.dy !== 0) move(n.dy);
  // pointer
  let over = -1;
  for (let i = 0; i < m.rects.length; i++) {
    const r = m.rects[i];
    if (inp.pointer.x >= r.x && inp.pointer.x < r.x + r.w && inp.pointer.y >= r.y && inp.pointer.y < r.y + r.h) over = i;
  }
  if (over >= 0 && !m.items[over].disabled?.() && (inp.click || ((inp.device === 'kbm' || XBOX) && inp.mouseMoved))) { if (m.sel !== over) { m.sel = over; if (!inp.click) audio.menu(); } }
  const it = m.items[m.sel];
  if (!it) { if (n.back || n.ok || inp.click) m.o.back?.(); return; }
  if (n.dx < 0 && it.left) { it.left(); if (!it.quiet) audio.menu(); }
  if (n.dx > 0 && it.right) { it.right(); if (!it.quiet) audio.menu(); }
  if ((n.ok || (inp.click && over === m.sel)) && !it.disabled?.()) {
    const mid = inp.click && !n.ok ? m.rects[m.sel]?.mid : undefined;
    if (it.act) { if (!it.quiet) audio.select(); it.act(); }
    else if (it.left && mid !== undefined && inp.pointer.x < mid) { it.left(); audio.menu(); }
    else if (it.right) { it.right(); audio.menu(); }
  } else if (n.back && m.o.back) { audio.menu(); m.o.back(); }
}

export function drawMenu(h: Hud, m: Menu, t: number): void {
  const lines = m.o.lines ? m.o.lines() : [];
  const lh = m.o.lineH ?? 10, ih = 13;
  const cols = m.o.cols ?? 1;
  const rows = Math.ceil(m.items.length / cols);
  const w = m.o.w ?? 210;
  const titleH = m.title ? 20 : 6;
  const hh = titleH + lines.length * lh + (lines.length ? 6 : 0) + rows * ih + 8;
  const x = m.o.x ?? Math.round((h.w - w) / 2), y = m.o.y ?? Math.round((h.h - hh) / 2);
  if (!m.o.plain) h.panel(x, y, w, hh, m.o.border ?? COL.cyan);
  let cy = y + 7;
  if (m.title) {
    h.text(m.title, m.o.plain ? x + 4 : x + w / 2, cy, m.o.titleCol ?? COL.amber, m.o.plain ? 0 : 1);
    if (!m.o.plain) h.rect(x + 8, cy + 10, w - 16, 1, COL.graphite);
    cy += 16;
  }
  for (const [s, c] of lines) { h.text(s, x + 10, cy, c ?? COL.white); cy += lh; }
  if (lines.length) cy += 6;
  m.rects = [];
  const cw = Math.floor((w - 12) / cols);
  m.items.forEach((it, i) => {
    const col = Math.floor(i / rows), row = i % rows;
    const ix = x + 6 + col * cw, iy = cy + row * ih;
    const dis = !!it.disabled?.();
    const sel = i === m.sel;
    if (sel) { h.rect(ix, iy - 2, cw, 11, COL.shadow); h.rect(ix, iy - 2, 2, 11, COL.amber); }
    const label = it.label();
    h.text((sel && Math.floor(t * 3) % 2 === 0 ? '>' : ' ') + ' ' + label, ix + 4, iy, dis ? COL.graphite : sel ? COL.amber : COL.white);
    m.rects.push({ x: ix, y: iy - 2, w: Math.max(cw, textWidth(label) + 20), h: ih - 1 });
  });
}
