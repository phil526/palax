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

// Colours the Koran level is allowed to show after the palette pass.
export const KORAN_PALETTE: number[] = [
  C.navy, C.shadow, C.graphite, C.gunmetal, C.steel, C.white, C.pale,
  C.orange, C.amber, C.yellow, C.cyan, C.blue, C.red, C.darkred, C.magma,
  C.rustDeep, C.rust, C.rust2, C.desert, C.desert2, C.sand, C.sandHi,
  C.dusk, C.dusk2, C.sky1, C.sky2, C.sky3, C.smoke, C.skin, C.teal,
];

export function hexToRgb(h: number): [number, number, number] {
  return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
}
export function css(h: number): string {
  return '#' + h.toString(16).padStart(6, '0');
}
