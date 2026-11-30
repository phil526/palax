import { C, D, KORAN_PALETTE, L, V, css } from '../palette';

// Radio portraits, 40 x 40. Each character is an index into KORAN_PALETTE (base 36).
// They are Philip's own concept art (Nero character sheet, enemy factions compendium)
// shrunk and matched to the game palette, so they stay inside the pixel look.
export const PORTRAIT_SIZE = 40;
const DATA: Record<string, string> = {
  nero: '0011111111133224ijsnhn03ijn033311111111011111111334jijlliin00f0030rmr4311111100011111113ksrmmmnmrsshsff001011rm31111110011111223h0rhf0rhf00000000000021442111110111112223jifsiifm010000000000013r2111111111222234kjshi000m00mfgshhsgf00mm311111121112246jsf0sr0000mshisiihhiih302311111123444kjim0fji00000niiihiiihhhhi4233111113j0sms000siir000mmfshihijjiiiihi40221111rs0rnmmshkms000mfffhiinmmnsshiii44031111123jisijifms0m0ffnhiiffgf0000fshiq332111r4ksjkljm0sf0fmfsjhiggshsff000ggfr431111iishjlim00fmmfffhihsgf0fm000fghs00022111ff00hs0mm000mfmfjihhsgssgfmfghijih0m2211nsssm0m0f0m0mmfnjiiiiiiihhhhhihgghgg3211213hss0fm0rmmmrsjiihiihiiihhsf00ffff3111124hjf0s00m000mhlihsggshiihisngff0mf311114nhnm0g0msffsfsjhggggghiiiihhhshns421213lssnmfr0gfgihifhighsshiiismngfffnn43111ljfhrmfffhhgghkhshhhhiiiiim0fnhhhsn3q211f0rh0rs0gjhffijifshsshhhihfshihgnsin43110si00is0hkffffhjnhihnshshhniihgf00fh3311njn0mis0rjsihshjsnhsnnnssnmghhihsnfh4311ri00rif00rhjiigjhffgggngsmmnhhhsnr3442114s00nns000ffff0iiffffggsnmnrrrmffmm44211j0mrsfsmf0mgf00hifffffffmmfmrfmfm00m4312f0rrh0fmn00kjfffsm0mm00000m00000000034220s43s0s0h00klhhgfm000000000000000000m322ff3shmsmgm0jlhhhf00000000000000000000322211ism30msfjlhshsf0000000000000000000222111h013h0fiklhshhgffff00000000000000m322222jm13n113llishhsggfffm0000000000002322222in24n22rl6jgshsgfffgsgfff0000m11222222r4qqq5qqqqq4ihihssgfgghhhhsf00mr3332222hq6kjkjj44kqqqq33rnsnghhhshhhgfr33232222l6kl44iiiihiijkj432222rnshsshhfn4333332266k66ijj4siiiihhiiih2111mhggggfgi4333322kqjq6q4iihhiiihghhhef010msggfffnh4333333lqjkqqjhiihshj4hhhshf011mggffffhs4333333ljsnnfrnnffhii4hdh3hf0110gggfffhs4oo3333',
  rixa: '22111222111211121112222222m222222222333334333333333333344444333433333333343344334433333334oo3rrrhnmsj334q33333333344344344o33333hjl434knfsmmsjq4ij44333344444444q4444444hhhffshf0m44hjh3nii3444444334qq45qpq4hnmgggnfm0m344j7jchdn34r4pppp4334445q54fr3rmmm0mm0444s388ee7cn4srqp4443333455q3q54033m00r4ihsf23hhhi8j3iiqq44433333q5q6q4nssmmm3k3nfr4311111mrr0f3jk54433444q4jfhnfm00mir2rm0r0m000001msfr486q444434nf0mfm3rmmrsmsf0m0000fgsgsgf0m4k8j44333rmm33msr00r0rgf0mnnffiiiikkjjs0r2hei4333m3363nm00fg1f00fsnffhkjisfsjjjs0m0ij44334n44f000mfngfnshf0ffiihiigmmijjf0mrj44444hsm00nn0smshjs00gghh00fffggijih0mfi4444qh0rnhn0fhsisf0msiskkiihgmsjkjmmf0si4444jr0jif00nnm000mrjhgijiijjijjjkighm0n4444hhigf0mrf00fm0fghfdikkiijjjjjijihfmhl443nsf000ffmmsfhhhggnjjdhijjjjjihhgfm0sil430mmmmffn0nghnijijfhdhjkjjjkkkjihsmf4ikl4mmimfnnf0sjhfjkjimdjkkjjjjjhgfgjjrnj4i43fjhfjsm00hjghsjjifjkkjjjjjjiihgfjhmh4h43mljssm0000ijkjjjihkkkjjjjjjjjhggjh0gi333fhnnmf0m000sjishjhkkjjjjjjjjjjihkn0nfh33hm0nsmmm000sgfffjhkkkjjjjjkkjjjjlm0gmg32f0nhf0mm004h00ihssjjjjjjjjjjjjjlkmmnnfs3mrif000f0rj00fljsfgggggfffggghiljffr33sinfnf000nfjiffrkijgfffmfffffffffk3nnm34hhfmfmmrgfmqim0risijhfgggffffffffhm0sf44ihm4n00n000ks00sgfjjjhshhhgfffffgs00fs34h3llffff00fis0nhhgjjjhshhhsffmmfsffm0fih34lhfnrsrfmmhriggskjjishssggf0mfisfnn0gi446hjkjkkkjikjgmfjjjjjihhsfhf0mfhsfnsmfsi3q6jgfdej77j7jjjkkkkjiihsgimf3nfhsfn3rfh334qngikjhgfdceeikkijijighi0g3rfhnfn44ms4334qjgffff0ffdecccccijihhh0frrsg3sm34ng4333i43ihhhhshchddfddheeiih0ffssfn3fn4fn4si3jin3iee777ehsffffffhejjrmnh0filrfihs4gfn333r3ighceeccejidggdcceis3nmnlkmfkjhjis0fr33nn2rrffdc77ccciecccfghhshksfsljjk',
};

// Selaen and Vorax, from the enemy factions compendium. Each carries its own list of colours
// (the game's, Koran's and its own world's together), as their worlds are not Koran's colours.
const OWN: Record<string, [number[], string]> = {
  selaen: [[0x142539, 0xc7a8ee, 0xf0ce98, 0x343d49, 0xdde5e8, 0x081525, 0x56606b, 0x8068b8, 0xe5b477, 0xf3f0de, 0x8a96a0, 0xcf9560, 0xb87849, 0x1f5a3a, 0xc4d8c8, 0x7a4a2e, 0x3f7a3a, 0x9a5a38, 0xffc247, 0x65b85b, 0x5c3840, 0x2f7f8c, 0xffe27a, 0x4e8fb8, 0x86b9cc, 0x6b5232, 0x7a422c, 0x2a2418, 0x3a2430, 0x4a3a24, 0x4a2a22, 0xd6ecc4, 0x4a3f3c, 0xa6d977, 0x2f8fa8, 0x249cff], '55505555500055555555555555dllld00000030033ddllnoooo144on300300ddd0dllj6500050033l3lo9991199491a94a300dggll0d0dx6500555033n9411119911a36714o050dd0ee0000ma0055006o911e199v4940336674n63d006ma500imn00006amcc2mmgcv9163ae11a1999a300jm650jim3033ln6ommmca9914a44994111444170gj8000ii603333amiic6ae79e2111aa141117147gjj303jjj000008gj3566a94a24428a66a111719bjj303jgb00030bg3367a9971421a128hs6a11649jgb50gib50000cr377199aa1655sk67bbha14e144cgb06mj66300g57719917a2bfrff5rrc82e28749arc3gv417730c19991711124412228ta214eu5614cg3c9706160999ea641a129114411414e492bk374jgb6055770pc66794774211141121444112497674bk50053106751997a7411811221111418kbcb1516500505131a1943a6a4a1112222eee14442p57763500000761166671619881122222e1e41a19651a1o447306305w17a714482212222222c777kc977anonn00360rb412c1a44812212222222e947k147nynn353003847rhba191a12212222222e28bba9peo775003la4abuh981911222122222222228b89pr8660003ljkbhcqk219712212222222eee14e4913pm7000336c2828c844c122222222299444e9947z3iv3000035c2922e9ac1222222288bbbb8299e71nbij33330055kccu96ra4b8bcchfqqqqkfc89164lpci633303655t559ku61qkkkkkffhhfffqf9161e0tib33007655b514cc646ukkqffhffffffq2a01130bi00001356j6a188c11hcccchhhfffffqa7d64a0gi000075piimp1888718b8828bhhhffqh67651a0gg0000653iih54b81a12b88822chcfkf63aa53a0hg0000630ii0548b1aa48b8882bcp55t66a1051dgdd0003308b5512b91a18b88888bs03g7771a51gdd0500031mw551229ab128888888s03g77a34316dd05005a9c00046e4b81188888820wpi27a5111add005da97530314e6pb14888822230pi77a56471dd000g4a3036319655ra4b18888233cc676501116l330d67333364455s561tb2288263bw61a5d11a663l3076036a4910505645rc22823373074d3747633760703644416105534h30c2826376071a31466361n3'],
  vorax: [[0x0f0b12, 0xe5b477, 0x5c5358, 0x8d8182, 0x5c3840, 0xf0ce98, 0x3a343e, 0xcf9560, 0x3a2430, 0x26222c, 0x9a5a38, 0xb87849, 0x6f4a44, 0x8a96a0, 0x56606b, 0x4c1d1d, 0x2c1a2b, 0x15121b, 0x1c1016, 0x343d49, 0x7a422c, 0x4a2a22, 0x081525, 0x4a3f3c, 0xf3f0de, 0xe54739, 0xc4d8c8, 0xff6726, 0x8e2a2a, 0x7a2026, 0x9c3b22, 0xdde5e8, 0x142539, 0xff8a24, 0xc24a1e, 0x7a4a2e], '999gh0hgg8fffffffg6906229mhhhhh99mm999mm222448844444l44lfccb133ov3cg8442222c222emg99mmmhmmmhhhhw25ooooejdd2d8h88g864464c998999gghmggg8ne55dqddd3jeevqg888l66444agg9999999mgm023dqd2jgg3460me3288688884ca8gg99888869635vd26hl75751bcj6dd866444c444886466894315d3jjj757511511189d46664ac2ct44cc898gncdd33qvq11715155117c928n4ca22b444cc868835dggddvv37777a9b11717d2422e2b1864444443o3hndd333bbauukf0gba111eeeee33d4cccc4cbb70ed3nddz7baiii0000kaa7eeeee33dapacc8baaie2dqdq1155571bl0it1b0cdee2eeddpryc4831321qo3dq11b7115ya7115o70432e333dpxrpc371e3d52ne2bbtftpu757bbltalfce33dd1rxxr113573ng9223abbaifb51b1a4f00ice13355xxr13435ag0lnk3eb71bfb1115511b4kz37524a5bbx5uc11g0kfk1bq515yb71112kaatab7e3726k46g2c755b08tbfb55717y5175aa11bakca322jjjj682e13aa0c770a11b1p7557771bufnfcb46669mm682e5c3c635abkb15py1557abb715qll72w6jjmh444710a6d6a755755sa111x7115ooddb7jjj6696c437g27d300iua01oa715d55qqovqc351jj6999jps3a4d5dg000i005o5oqoqqd5vd32i8d5j6689j3prpr1333099fbab51o33d8l6n2888i9no3846622r1oo34g8gjm0751b2ci0000000i008nidd646246p1oab4c302ma171a00000iiff000i08g3q6422cc717kb71he6071717balffltkkf00iiii314cpaprcb77158056055111711allkkkklifiii5ba7rrx136063a13obk5bstfssprpuaklkzkl00c1rr7xxaw22n8842o5aba08llnnllttpulkkfkl4aacss4wwj66nen86432220a8098nnk0fszkfikzcapaajj6jj00h6n099222243n026wwkhgslkfllarrpbjjj2299h962g0062e4gh43399wli0s000lk772jj2j22442222e2e6hhn26083nmhmlf0yi0000b3ee322246623329h63e006n66n232m9k0sf00000s40e3e2222899gh000j298064hh28m6umst00000fi0i13ec3e0g0000996293333333ddmmmts00000if00f000n5h900000g00005o7accf75n900h99000ii000000xh869isitf0ff05ane33c1eck60h6228h0000000k22hispppuh0u0130tb1fl1cce226hhnee20000hl'],
  // EMBER, 0.32: drawn in Philip's ChatGPT chat at his request (30 November 2026) and shrunk like the others.
  // Her look is a suggestion until he confirms it. Colours: Koran's, and ten of her own.
  ember: [[0x131213, 0x36335e, 0x241d1f, 0xcf6632, 0x05090b, 0x4a2a22, 0x7a422c, 0xe17035, 0xb35417, 0x142539, 0x352c33, 0x9a5a38, 0xde6912, 0x4a3f3c, 0x7a4a2e, 0x3a2430, 0xf57e3d, 0x5c3840, 0xf0ce98, 0x081525, 0xb87849, 0x56606b, 0x8e2a2a, 0xe5b477, 0x343d49, 0xff8a24, 0xcf9560, 0x8a96a0, 0xff6726, 0x2ec4a6, 0xf3f0de], '99hj9jhb9da5520402202220002a20009999999999edaabaaa562244000220444402224400222999aodbkkba008fa2444402002222022f2220002999daebkbd048eaf2442440040faa202aaaf20009199hke04446c6f2022b506220442222aaaaf200919bkb05a95c862202f373733544ff4022af2020099bkb85f8cc86j0620b733333602a40440f2000009debj4csc885426053733777762a24004222200j92aj2cs88c5446e03377b66b3322a200002402222246ss88c52003267g765b3737ej2220220042aa246p8mm8046006eg7e206556373200022d40022aa5p855m5457646g3504dl425737e40444a24000028sm5mm2453b567366euq6b773730045dda020000885mm524550263733gq33377335j02kqld422000880m642065d05377733333373b2f2dklto402000820c24004di6b3333333333e65j5bdbltf400200545c44204bk73g73333333336j46bofdl0400200542842a04kg3b73333333333522752hah4402200fj4m5aa04eg35b333333333b35bg6lh2240020009o9a5af04dg73b77777333337637bd6640000009199bed0040g7773eebb8333373bb2564400000091obba24404bg33e373333333bdb8524400000000ahd40442e42g737b6373333ddbg53340000000021a9j429he44hg373373333337g65g704000091901910011h2424bg377333337g36537640000021191114911a09944k7333377g85f537e6540292911111o01119o944427777g7b545h3777g64021a11111119111110091j5g78604466b7773764j9911111111o111112111142044456h67738888888bh11111111111111111199060566677b3888888cc8861111111111111111119b3665hhj6c8ccc655556661111111111111111h6bg6fa99j8cccc65555555511111111111ebbbe65fd9aaa95cccc655555555a11111111hb86660444d2aaaa9eccc6568c85552911111111g825554004d2aaaa9ccc88cc888655err1111111ec8ce24004aaaa2j2ccpc86602kniiib611111111cccc54000ad22296pc64588biiiib5kn111111116ccc8200fd42aa98825cc8qiiir5enii1ll1111118cc85502dfa20666ppcbniiir56iinnllll1hhh18c855202aa228ccpp8hrnnqq58qinin'],
};

const cache = new Map<string, HTMLCanvasElement>();

// Whoever has no concept portrait is drawn here as a bust: the signal of Lyria, which nobody has
// seen, and the wingman ANVIL. (The busts of Selaen, Vorax and EMBER are kept as a fallback.)
interface Bust { bg: number[]; robe: number; robeHi: number; mask: number; maskLo: number; hood: number; eye: number; crest: 'thorns' | 'horns' | 'signal' | 'pilot' }
const BUSTS: Record<string, Bust> = {
  selaen: { bg: [V.emerald, V.moss], robe: V.leafHi, robeHi: C.pale, mask: C.pale, maskLo: V.leafHi, hood: V.emerald, eye: V.violetHi, crest: 'thorns' },
  vorax: { bg: [D.obsidian, D.plum], robe: C.graphite, robeHi: D.iron, mask: C.graphite, maskLo: D.obsidian, hood: D.obsidian, eye: C.magma, crest: 'horns' },
  // the two wingmen are suggestions: flight helmets, visors down (EMBER has a portrait above since 0.32)
  ember: { bg: [C.navy, C.shadow], robe: C.amber, robeHi: C.yellow, mask: C.pale, maskLo: C.steel, hood: C.amber, eye: C.cyan, crest: 'pilot' },
  anvil: { bg: [C.navy, C.shadow], robe: C.graphite, robeHi: C.steel, mask: C.steel, maskLo: C.gunmetal, hood: C.graphite, eye: C.amber, crest: 'pilot' },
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
  if (o.crest === 'pilot') { // flight suit, helmet with a stripe, a wide visor and a breather
    for (let y = 30; y < 40; y++) { const hw = 9 + (y - 30) * 1.3; px(Math.round(20 - hw), y, o.robe, Math.round(hw * 2), 1); px(Math.round(20 - hw), y, o.robeHi, 2, 1); px(Math.round(20 + hw) - 2, y, o.robeHi, 2, 1); }
    px(15, 28, C.graphite, 10, 3); px(17, 33, C.white, 6, 1); px(19, 34, C.white, 2, 3);
    for (let y = 5; y < 28; y++) { const k = (y - 16) / 11.5, hw = Math.round(10 * Math.sqrt(Math.max(0, 1 - k * k))); px(20 - hw, y, o.hood, hw * 2, 1); px(20 - hw, y, o.robeHi, 1, 1); }
    px(19, 5, C.white, 2, 7);
    for (let y = 12; y < 20; y++) { const hw = y < 14 ? 7 : y > 17 ? 7 : 8; px(20 - hw, y, C.navy, hw * 2, 1); }
    px(13, 13, o.eye, 9, 1); px(13, 14, o.eye, 5, 1); px(24, 16, o.eye, 3, 1);
    px(15, 21, o.mask, 10, 5); px(17, 22, o.maskLo, 6, 3); px(19, 23, C.shadow, 2, 1); px(12, 22, o.maskLo, 3, 2); px(25, 22, o.maskLo, 3, 2);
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
  const own = OWN[who];
  if (own) {
    let c = cache.get(who);
    if (!c) {
      c = document.createElement('canvas'); c.width = c.height = PORTRAIT_SIZE;
      const g = c.getContext('2d')!;
      for (let i = 0; i < own[1].length; i++) { g.fillStyle = css(own[0][parseInt(own[1][i], 36)] ?? 0); g.fillRect(i % PORTRAIT_SIZE, Math.floor(i / PORTRAIT_SIZE), 1, 1); }
      cache.set(who, c);
    }
    return c;
  }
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
