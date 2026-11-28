// Everything anyone says in the game, in one list: who says it, the words, and which pack of
// recordings it belongs to (a world's own, or 'common' for what is heard on every world and in
// the menus). The voice recordings are made from this list (scripts/build-audio.py).
import { FLOOR } from '../config';
import { LEVELS } from '../level/levels';
import { BOSS_RADIO, MOMENTS, PROLOGUE, RADIO, STORY, WINGMEN } from '../story';
import { voiceKey } from './recorded';

export interface Spoken { who: string; text: string; pack: string; key: string; mood: string }

export function spoken(): Spoken[] {
  const out: Spoken[] = [], seen = new Set<string>();
  const add = (who: string, lines: string | string[], pack: string, mood: string): void => {
    const text = (Array.isArray(lines) ? lines.join(' ') : lines).replace(/\s+/g, ' ').trim(), key = voiceKey(who, text);
    if (!text || seen.has(key)) return;
    seen.add(key); out.push({ who, text, pack, key, mood });
  };
  PROLOGUE.forEach((page) => add('narrator', page.filter(Boolean), 'common', 'narration'));
  for (const [k, l] of Object.entries(RADIO)) add('nero', l, 'common', k === 'launch' ? 'calm' : 'warning');
  // 0.27: the wingmen's warnings of guns in the floor. Either of them can call any of the four, on any world.
  for (const who of new Set(Object.values(WINGMEN).map((w) => w.who))) for (const call of Object.values(FLOOR.calls)) add(who, call, 'common', 'warning');
  for (const [id, def] of Object.entries(LEVELS)) {
    if (!def) continue;
    const who = def.villain, st = STORY[def.id], wing = WINGMEN[def.id], br = BOSS_RADIO[def.id];
    add('nero', st.nero, 'common', 'briefing'); // said on the briefing screen, before the world is loaded
    add('nero', def.radio.start, id, 'calm'); add('nero', def.radio.storm, id, 'warning'); add('nero', def.radio.heavy, id, 'warning'); add('nero', def.radio.win, id, 'relief');
    add(who, def.radio.taunt, id, 'taunt');
    if (br.systems) add(who, br.systems, id, 'angry');
    add(who, br.open, id, 'angry'); add(who, br.rage, id, 'rage');
    add(wing.who, wing.call, id, 'mayday'); add(wing.who, wing.hurt, id, 'mayday'); add(wing.who, wing.thanks, id, 'relief'); add(wing.who, wing.lost, id, 'hurt'); add(wing.who, wing.leave, id, 'calm');
    for (const m of MOMENTS[def.id]) { add(m.who === 'villain' ? who : 'nero', m.lines, id, m.who === 'villain' ? 'taunt' : 'thinking'); if (m.reply) add(wing.who, m.reply, id, 'thinking'); }
  }
  return out;
}
