// Ship upgrades, bought with salvage between missions. The brief says the upgrade system is not
// designed yet, so all of this is a suggestion: six plain improvements, each a few levels deep.
export interface Upgrade { id: string; name: string; max: number; text: string }
export const UPGRADES: Upgrade[] = [
  { id: 'armour', name: 'ARMOUR PLATING', max: 3, text: '+10 ARMOUR A LEVEL' },
  { id: 'cooling', name: 'CANNON COOLING', max: 3, text: 'CANNONS FIRE 8% FASTER A LEVEL' },
  { id: 'racks', name: 'MISSILE RACKS', max: 3, text: 'MISSILES RELOAD 15% SOONER A LEVEL' },
  { id: 'tank', name: 'BOOST TANK', max: 3, text: 'BOOST LASTS LONGER AND REFILLS FASTER' },
  { id: 'coils', name: 'CHARGE COILS', max: 3, text: 'THE BLAST CHARGES 12% SOONER A LEVEL' },
  { id: 'bay', name: 'BOMB BAY', max: 2, text: 'ONE MORE PLASMA BOMB AT THE START A LEVEL' },
];
export const COST = [200, 400, 700];
export type Levels = Record<string, number>;
export const level = (up: Levels, id: string): number => { const u = UPGRADES.find((q) => q.id === id); return u ? Math.max(0, Math.min(u.max, Math.floor(up[id] ?? 0))) : 0; };
export const spent = (up: Levels): number => UPGRADES.reduce((n, u) => { for (let i = 0; i < level(up, u.id); i++) n += COST[i]; return n; }, 0);
