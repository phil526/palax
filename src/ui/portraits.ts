import { KORAN_PALETTE, css } from '../palette';

// Radio portraits, 28 x 28. Each character is an index into KORAN_PALETTE (base 36).
// They are Philip's own concept art (Nero character sheet, enemy factions compendium)
// shrunk and matched to the game palette, so they stay inside the pixel look.
export const PORTRAIT_SIZE = 28;
const DATA: Record<string, string> = {
  nero: '000111111222112212122221111200011111112134i3233111111111001001112333jsfm3ir321110011011111233snisnff01033211101101111223snfg000000002311101101111234inh000fnssgf0m2110110113344nmhm00niiiiiih3211011012nfr0nhs00mfihshhhi42211110123iijhff0mnhhggf00gh43111102hhsji00mffihgfff0fhf02111102nfmf0m00mrjhiihgghhhgr21110112ismmm00sjhhhiiigfffr21110214hrmmfggsiggghihssnn31111014isfffhgiishhhihmnsss4312103hfrfrnifhishsshhsisffh312103fi0sfmhihissgnsnnhhnri3111013n0sf0mgfshffggfrnrrm43111013mrnff0ifgs0fm00mmm00m312102sr3rfr0ligm00000000000322102213rrfgkihg00000000000222101113m3mrlishgfff00000003221012244444qjshgfgsgg00m22222111nqlkjj44q43rrshhhsf333222112i6qqiihiihihr1msggfh33323112jlkqjiihihdhf01ggffho3333112jirfmmmgiighg00ngfgh33oo3103jji33m00fsgsg00fgfgim0m23203kin3433r00fgg00000fhr000m2',
  rixa: '322222222233332222223r3333334433333o333is343443333344443443oo3j434hffmh44i4433444444qpp43ssgfffr44iisni3444444p4554n3mrmm0r4h387eehisqp443335q454rnm03iss33nsiins4k44334pq4hnnm0s3rf2200000ff3k643433fmmrnmmrgf0mmmfhhihf247i433mrqnf00rmf0nnfhkihijjf0fj43334400mfnfnsfmfhshhfnji00h4444n0fsmgsih0fsiifnfgijgf0h444imih0mnm00misikjjiikkhsfr444shf0ff0fffnggiiiijjjiisffj43mf00fmfhsiihshhjjjjjihsmsjl4msfsn0njfikifikjjjjhggjns444skss00mijijihkkjjjjjigisfi33ssnfm00mjisiikjjjjjjjhjnmg32f0sfm00sffshikjkjjjkjjlmfrg3mhn00mri0rksfhgggggshjlff3nhffm0ffjh0niisffffffffshfr34hn30ff0js0sgikhsssffffgf0n34hlhmf00sffhgjkishhgf0fsfmfhi4lsiiiisjhfsjjjhhggf0fhrnffi4qlggjk7iiijkkjihghfrnfsf3nf3344hhgfffccjeiiishfnrgsrn4fi33j3sghhsihdfdheii0fsgn3fin3ss433ii77ehhgffdcjhr30i4mihisfr333rngdh7eccicchhsgjhfkjj',
};

const cache = new Map<string, HTMLCanvasElement>();

export function portrait(who: string): HTMLCanvasElement | null {
  const d = DATA[who];
  if (!d) return null;
  let c = cache.get(who);
  if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = PORTRAIT_SIZE;
  const g = c.getContext('2d')!;
  for (let i = 0; i < d.length; i++) {
    g.fillStyle = css(KORAN_PALETTE[parseInt(d[i], 36)] ?? 0);
    g.fillRect(i % PORTRAIT_SIZE, Math.floor(i / PORTRAIT_SIZE), 1, 1);
  }
  cache.set(who, c);
  return c;
}
