import { C, D, KORAN_PALETTE, L, V, css } from '../palette';

// Radio portraits, 40 x 40. Each character is an index into KORAN_PALETTE (base 36).
// They are Philip's own concept art (Nero character sheet, enemy factions compendium)
// shrunk and matched to the game palette, so they stay inside the pixel look.
export const PORTRAIT_SIZE = 40;
const DATA: Record<string, string> = {
  nero: '0011111111133224ijsnhn03ijn033311111111011111111334jijlliin00f0030rmr4311111100011111113ksrmmmnmrsshsff001011rm31111110011111223h0rhf0rhf00000000000021442111110111112223jifsiifm010000000000013r2111111111222234kjshi000m00mfgshhsgf00mm311111121112246jsf0sr0000mshisiihhiih302311111123444kjim0fji00000niiihiiihhhhi4233111113j0sms000siir000mmfshihijjiiiihi40221111rs0rnmmshkms000mfffhiinmmnsshiii44031111123jisijifms0m0ffnhiiffgf0000fshiq332111r4ksjkljm0sf0fmfsjhiggshsff000ggfr431111iishjlim00fmmfffhihsgf0fm000fghs00022111ff00hs0mm000mfmfjihhsgssgfmfghijih0m2211nsssm0m0f0m0mmfnjiiiiiiihhhhhihgghgg3211213hss0fm0rmmmrsjiihiihiiihhsf00ffff3111124hjf0s00m000mhlihsggshiihisngff0mf311114nhnm0g0msffsfsjhggggghiiiihhhshns421213lssnmfr0gfgihifhighsshiiismngfffnn43111ljfhrmfffhhgghkhshhhhiiiiim0fnhhhsn3q211f0rh0rs0gjhffijifshsshhhihfshihgnsin43110si00is0hkffffhjnhihnshshhniihgf00fh3311njn0mis0rjsihshjsnhsnnnssnmghhihsnfh4311ri00rif00rhjiigjhffgggngsmmnhhhsnr3442114s00nns000ffff0iiffffggsnmnrrrmffmm44211j0mrsfsmf0mgf00hifffffffmmfmrfmfm00m4312f0rrh0fmn00kjfffsm0mm00000m00000000034220s43s0s0h00klhhgfm000000000000000000m322ff3shmsmgm0jlhhhf00000000000000000000322211ism30msfjlhshsf0000000000000000000222111h013h0fiklhshhgffff00000000000000m322222jm13n113llishhsggfffm0000000000002322222in24n22rl6jgshsgfffgsgfff0000m11222222r4qqq5qqqqq4ihihssgfgghhhhsf00mr3332222hq6kjkjj44kqqqq33rnsnghhhshhhgfr33232222l6kl44iiiihiijkj432222rnshsshhfn4333332266k66ijj4siiiihhiiih2111mhggggfgi4333322kqjq6q4iihhiiihghhhef010msggfffnh4333333lqjkqqjhiihshj4hhhshf011mggffffhs4333333ljsnnfrnnffhii4hdh3hf0110gggfffhs4oo3333',
  rixa: '22111222111211121112222222m222222222333334333333333333344444333433333333343344334433333334oo3rrrhnmsj334q33333333344344344o33333hjl434knfsmmsjq4ij44333344444444q4444444hhhffshf0m44hjh3nii3444444334qq45qpq4hnmgggnfm0m344j7jchdn34r4pppp4334445q54fr3rmmm0mm0444s388ee7cn4srqp4443333455q3q54033m00r4ihsf23hhhi8j3iiqq44433333q5q6q4nssmmm3k3nfr4311111mrr0f3jk54433444q4jfhnfm00mir2rm0r0m000001msfr486q444434nf0mfm3rmmrsmsf0m0000fgsgsgf0m4k8j44333rmm33msr00r0rgf0mnnffiiiikkjjs0r2hei4333m3363nm00fg1f00fsnffhkjisfsjjjs0m0ij44334n44f000mfngfnshf0ffiihiigmmijjf0mrj44444hsm00nn0smshjs00gghh00fffggijih0mfi4444qh0rnhn0fhsisf0msiskkiihgmsjkjmmf0si4444jr0jif00nnm000mrjhgijiijjijjjkighm0n4444hhigf0mrf00fm0fghfdikkiijjjjjijihfmhl443nsf000ffmmsfhhhggnjjdhijjjjjihhgfm0sil430mmmmffn0nghnijijfhdhjkjjjkkkjihsmf4ikl4mmimfnnf0sjhfjkjimdjkkjjjjjhgfgjjrnj4i43fjhfjsm00hjghsjjifjkkjjjjjjiihgfjhmh4h43mljssm0000ijkjjjihkkkjjjjjjjjhggjh0gi333fhnnmf0m000sjishjhkkjjjjjjjjjjihkn0nfh33hm0nsmmm000sgfffjhkkkjjjjjkkjjjjlm0gmg32f0nhf0mm004h00ihssjjjjjjjjjjjjjlkmmnnfs3mrif000f0rj00fljsfgggggfffggghiljffr33sinfnf000nfjiffrkijgfffmfffffffffk3nnm34hhfmfmmrgfmqim0risijhfgggffffffffhm0sf44ihm4n00n000ks00sgfjjjhshhhgfffffgs00fs34h3llffff00fis0nhhgjjjhshhhsffmmfsffm0fih34lhfnrsrfmmhriggskjjishssggf0mfisfnn0gi446hjkjkkkjikjgmfjjjjjihhsfhf0mfhsfnsmfsi3q6jgfdej77j7jjjkkkkjiihsgimf3nfhsfn3rfh334qngikjhgfdceeikkijijighi0g3rfhnfn44ms4334qjgffff0ffdecccccijihhh0frrsg3sm34ng4333i43ihhhhshchddfddheeiih0ffssfn3fn4fn4si3jin3iee777ehsffffffhejjrmnh0filrfihs4gfn333r3ighceeccejidggdcceis3nmnlkmfkjhjis0fr33nn2rrffdc77ccciecccfghhshksfsljjk',
};

const cache = new Map<string, HTMLCanvasElement>();

// The leaders of the other worlds have no concept portrait yet. Until there is one, each is drawn
// here as a masked bust in the faction's colours: a suggestion, not canon.
interface Bust { bg: number[]; robe: number; robeHi: number; mask: number; maskLo: number; hood: number; eye: number; crest: 'thorns' | 'horns' | 'signal' }
const BUSTS: Record<string, Bust> = {
  selaen: { bg: [V.emerald, V.moss], robe: V.leafHi, robeHi: C.pale, mask: C.pale, maskLo: V.leafHi, hood: V.emerald, eye: V.violetHi, crest: 'thorns' },
  vorax: { bg: [D.obsidian, D.plum], robe: C.graphite, robeHi: D.iron, mask: C.graphite, maskLo: D.obsidian, hood: D.obsidian, eye: C.magma, crest: 'horns' },
  signal: { bg: [L.deep, L.rock], robe: L.ice1, robeHi: L.aurora, mask: L.deep, maskLo: L.deep, hood: L.rock, eye: L.aurora, crest: 'signal' },
};
function bust(g: CanvasRenderingContext2D, o: Bust): void {
  const px = (x: number, y: number, col: number, w = 1, h = 1) => { g.fillStyle = css(col); g.fillRect(x, y, w, h); };
  for (let y = 0; y < 40; y++) px(0, y, o.bg[(y >> 1) % 4 === 0 ? 1 : 0], 40, 1);
  if (o.crest === 'signal') { // nobody has seen who sends it: only the signal itself
    for (let r = 3; r <= 18; r += 5) for (let k = -r; k <= r; k++) { const q = r - Math.abs(k); px(20 + k, 20 - q, r === 3 ? o.eye : o.robe); px(20 + k, 20 + q, r === 3 ? o.eye : o.robe); }
    px(18, 18, o.eye, 4, 4); px(19, 19, C.pale, 2, 2);
    for (let x = 2; x < 38; x += 2) px(x, 35 + Math.round(Math.sin(x * 0.9) * 2.4), o.robeHi);
    return;
  }
  // shoulders and collar
  for (let y = 29; y < 40; y++) { const hw = 7 + (y - 29) * 1.6; px(Math.round(20 - hw), y, o.robe, Math.round(hw * 2), 1); px(Math.round(20 - hw), y, o.robeHi, 2, 1); px(Math.round(20 + hw) - 2, y, o.robeHi, 2, 1); }
  px(16, 27, o.hood, 8, 4); px(19, 31, o.robeHi, 2, 9);
  // hood, mask and eyes
  for (let y = 6; y < 28; y++) { const k = (y - 17) / 11, hw = Math.round(9.5 * Math.sqrt(Math.max(0, 1 - k * k))); px(20 - hw, y, o.hood, hw * 2, 1); }
  for (let y = 10; y < 27; y++) { const k = (y - 17.5) / 9.5, hw = Math.round(6 * Math.sqrt(Math.max(0, 1 - k * k)) * (y > 20 ? 1 - (y - 20) * 0.09 : 1)); px(20 - hw, y, o.mask, hw * 2, 1); px(20, y, o.maskLo, hw, 1); }
  px(15, 16, o.eye, 3, 1); px(22, 16, o.eye, 3, 1); px(16, 17, o.eye, 2, 1); px(22, 17, o.eye, 2, 1);
  px(19, 21, o.maskLo, 2, 3); px(18, 25, o.hood, 4, 1);
  if (o.crest === 'thorns') { // a crown of thorn and leaf
    for (const [x, h] of [[20, 9], [15, 6], [24, 6], [11, 4], [28, 4]]) { px(x - 1, 7 - h, o.robeHi, 2, h + 1); px(x - 1, 7 - h, o.robe, 1, 2); }
    px(13, 7, o.robe, 14, 2); px(19, 8, o.eye, 2, 2);
  } else { // a black helm: two horns and a slit of fire
    for (let k = 0; k < 8; k++) { px(9 - Math.round(k * 0.5), 12 - k, o.robeHi, 3, 1); px(28 + Math.round(k * 0.5), 12 - k, o.robeHi, 3, 1); }
    px(12, 9, o.hood, 16, 5); px(19, 3, o.robeHi, 2, 8); px(14, 15, o.hood, 12, 1); px(14, 18, o.hood, 12, 1);
    px(14, 16, o.eye, 12, 2); px(19, 16, C.yellow, 2, 2);
    for (const x of [17, 20, 23]) px(x, 22, o.hood, 1, 4);
  }
}

export function portrait(who: string): HTMLCanvasElement | null {
  const d = DATA[who];
  if (!d) {
    const o = BUSTS[who];
    if (!o) return null;
    let b = cache.get(who);
    if (!b) { b = document.createElement('canvas'); b.width = b.height = PORTRAIT_SIZE; bust(b.getContext('2d')!, o); cache.set(who, b); }
    return b;
  }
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
