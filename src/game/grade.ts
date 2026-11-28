// Mission grades, medals and salvage. None of this is in the brief (it leaves scoring and
// progression open): the scheme and every number here are suggestions.
export type Rank = 'S' | 'A' | 'B' | 'C' | 'D';
export const RANKS: Rank[] = ['S', 'A', 'B', 'C', 'D'];
export const MEDAL: Record<Rank, string> = { S: 'ACE MEDAL', A: 'GOLD MEDAL', B: 'SILVER MEDAL', C: 'BRONZE MEDAL', D: 'NO MEDAL' };
export const MEDAL_SHORT: Record<Rank, string> = { S: 'ACE', A: 'GOLD', B: 'SILVER', C: 'BRONZE', D: '' };
const BONUS: Record<Rank, number> = { S: 800, A: 500, B: 250, C: 100, D: 0 };

export interface Flown { kills: number; sent: number; damage: number; objectives: number; shots: number; hits: number; retries: number; score: number; ally: number; fight?: number; chain?: number; bestChain?: number; leaders?: number; scenery?: number }

// Out of 100: objectives 30, armour kept 25, enemies destroyed 20, accuracy 15, the wingman 10;
// ten off for each retry from the checkpoint, five off on easy, five on for hard; and (0.20) up to
// five more for how the boss fight went, and (0.22) up to five for the kill chain: the average
// multiplier the kills were made at, full marks at three.
export function points(st: Flown, difficulty: number): number {
  const acc = st.shots > 0 ? st.hits / st.shots : 0;
  let p = 30 * Math.min(1, st.objectives / 6) + 25 * Math.max(0, 1 - st.damage / 220) + 20 * Math.min(1, st.sent > 0 ? st.kills / st.sent : 1)
    + 15 * Math.min(1, acc / 0.35) + (st.ally > 0 ? 10 : 0);
  p += -10 * st.retries + (difficulty - 1) * 5 + 5 * Math.max(0, Math.min(1, st.fight ?? 0)) + 5 * Math.max(0, Math.min(1, st.chain ?? 0));
  return Math.max(0, Math.min(100, Math.round(p)));
}
export function rankOf(p: number): Rank { return p >= 88 ? 'S' : p >= 76 ? 'A' : p >= 62 ? 'B' : p >= 45 ? 'C' : 'D'; }
export const better = (a: Rank, b: Rank | undefined): boolean => !b || RANKS.indexOf(a) < RANKS.indexOf(b);
// Salvage is what upgrades are bought with: a tenth of the score, and more for a medal.
export function salvage(score: number, r: Rank): number { return Math.round(score / 10) + BONUS[r]; }
