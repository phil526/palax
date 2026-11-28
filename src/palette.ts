// Proposed voxel palette. The first fifteen entries come from the build brief;
// the rest are in-between sandstone, sky and effect tones for Koran.
export const C = {
  navy: 0x081525,
  shadow: 0x142539,
  graphite: 0x343d49,
  white: 0xdde5e8,
  pale: 0xf3f0de,
  orange: 0xff8a24,
  cyan: 0x36d9ff,
  blue: 0x249cff,
  red: 0xe54739,
  desert: 0xb87849,
  sand: 0xe5b477,
  magma: 0xff6726,
  green: 0x65b85b,
  ice: 0x95d8eb,
  violet: 0x8068b8,
  // extras
  gunmetal: 0x56606b,
  steel: 0x8a96a0,
  amber: 0xffc247,
  yellow: 0xffe27a,
  darkred: 0x8e2a2a,
  rustDeep: 0x4a2a22,
  rust: 0x7a422c,
  rust2: 0x9a5a38,
  desert2: 0xcf9560,
  sandHi: 0xf0ce98,
  dusk: 0x3a2430,
  dusk2: 0x5c3840,
  sky1: 0x4e8fb8,
  sky2: 0x86b9cc,
  sky3: 0xc4d8c8,
  skin: 0x7a4a2e,
  skin2: 0x5c3520,
  smoke: 0x4a3f3c,
  teal: 0x2ec4a6, // Dust Jackal tech glow (concept art: sand / rust / charcoal / teal)
};

// ---- the other worlds: each keeps the ship, weapon and effect colours and swaps the thirteen
// that are Koran's sandstone and sky for its own rock, sky and faction colours ------------------
export const V = { // Velta: jungle, and the Verdant Ascendancy's living ships
  earth0: 0x2a2418, earth1: 0x4a3a24, root: 0x6b5232, moss: 0x3f7a3a, leaf: 0x65b85b, leafHi: 0xa6d977,
  sky1: 0x2f7f8c, sky2: 0x7fc4b0, sky3: 0xd6ecc4,
  emerald: 0x1f5a3a, violet: 0x8068b8, violetHi: 0xc7a8ee, water: 0x2f8fa8,
};
export const D = { // Draxis: basalt, ash and the Obsidian Legion
  bas0: 0x15121b, bas1: 0x26222c, bas2: 0x3a343e, ash: 0x5c5358, ashHi: 0x8d8182,
  sky1: 0x1c1016, sky2: 0x4c1d1d, sky3: 0x9c3b22,
  haze: 0x6f4a44, ember: 0xc24a1e, obsidian: 0x0f0b12, plum: 0x2c1a2b, iron: 0x7a2026,
};
export const N = { // Nexus: the orbital ring, hull plate and capital violet
  hull0: 0x161c2a, hull1: 0x2a3446, hull2: 0x44506a, hull3: 0x66758c, hullHi: 0x94a4b8,
  sky1: 0x05070f, sky2: 0x5a6a9a, sky3: 0x9fd0ff,
  violet: 0x8068b8, violetDeep: 0x3a3070, violetHi: 0xb8a8f0, obsidian: 0x0f0b12, iron: 0x7a2026,
};
export const L = { // Lyria: snow, blue ice and the cold light of the signal
  rock: 0x2c3a4c, ice1: 0x3f6f96, ice2: 0x62a4c8, ice3: 0x95d8eb, snow: 0xd4ecf2, snowHi: 0xf4fbfb,
  sky1: 0x243a66, sky2: 0x5f8fc0, sky3: 0xbfe0ea,
  aurora: 0x6fe0b0, violet: 0x8068b8, deep: 0x18304e, violetHi: 0xc7a8ee,
};

// Colours every world shows: the ship, its weapons, explosions and smoke.
const CORE: number[] = [
  C.navy, C.shadow, C.graphite, C.gunmetal, C.steel, C.white, C.pale,
  C.orange, C.amber, C.yellow, C.cyan, C.blue, C.red, C.darkred, C.magma, C.smoke, C.teal,
];
const own = (o: Record<string, number>) => [...CORE, ...Object.values(o)];

// Colours the Koran level is allowed to show after the palette pass.
export const KORAN_PALETTE: number[] = [
  C.navy, C.shadow, C.graphite, C.gunmetal, C.steel, C.white, C.pale,
  C.orange, C.amber, C.yellow, C.cyan, C.blue, C.red, C.darkred, C.magma,
  C.rustDeep, C.rust, C.rust2, C.desert, C.desert2, C.sand, C.sandHi,
  C.dusk, C.dusk2, C.sky1, C.sky2, C.sky3, C.smoke, C.skin, C.teal,
];

// Eighteen more colours per world (0.17), taking each palette from 30 to 48: the in-between tones the
// picture asked for most. They were chosen by measuring frames of each world before the palette
// pass and placing new colours where the first thirty served the picture worst (lit and shaded
// rock, haze, sky bands, the ship's shaded plating). The first thirty keep their order, because
// the radio portraits are drawn by index into the Koran palette.
const MORE = {
  koran: [0x643827, 0x4c4e55, 0x785440, 0x826553, 0x956b4b, 0xa66740, 0xdb711d, 0x9d7d63, 0xc08658, 0xf99d33, 0xd99e64, 0xcda577, 0xeeab68, 0xd7b68e, 0xabc1bd, 0xfac184, 0xf7c88a, 0xdbd4b8],
  velta: [0x26422e, 0x495446, 0x386841, 0x5b6f54, 0x766844, 0x478455, 0x64826f, 0x529a56, 0x569875, 0x6d968d, 0x6fb292, 0x8dbc6d, 0x97abaf, 0xaea0cd, 0x9fd97e, 0xbdc6bc, 0xa8d9be, 0xf7fcf6],
  draxis: [0x241a22, 0x302126, 0x3f2526, 0x382a2e, 0x322c36, 0x4a3131, 0x6c2827, 0x7f281b, 0x5e3935, 0x534547, 0x793c31, 0x90412e, 0xca6933, 0xd1964c, 0x32cee9, 0xfcb23b, 0xd3b5aa, 0xe4d3c1],
  nexus: [0x0d0f1f, 0x141625, 0x181c30, 0x24283d, 0x262b4b, 0x2c324b, 0x3c425f, 0x185797, 0x975922, 0x5d627c, 0x2b8bb3, 0x697293, 0x62b75c, 0x2aadd5, 0x2cc2f8, 0xefa338, 0xab94da, 0xfef8f8],
  lyria: [0x435163, 0x3b587d, 0x325a90, 0x4f6f93, 0x4d7bab, 0x6784a8, 0xd37c2f, 0x7d89b2, 0x7298bb, 0x8c9cbd, 0x79b0d2, 0x9ab9d0, 0x89bee1, 0xb4cad9, 0xafddf4, 0xc9d7e0, 0xc9eefe, 0xe1f6fd],
};
KORAN_PALETTE.push(...MORE.koran);
export const VELTA_PALETTE = [...own(V), ...MORE.velta], DRAXIS_PALETTE = [...own(D), ...MORE.draxis], NEXUS_PALETTE = [...own(N), ...MORE.nexus], LYRIA_PALETTE = [...own(L), ...MORE.lyria];
export const PALETTE_SIZE = 48;

export function hexToRgb(h: number): [number, number, number] {
  return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
}
export function css(h: number): string {
  return '#' + h.toString(16).padStart(6, '0');
}
