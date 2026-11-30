import { C, D, KORAN_PALETTE, L, V, css } from '../palette';

// Radio portraits, 40 x 40, shrunk from the portraits in art/extra/ (see scripts/build-assets.py)
// and matched to a short list of colours, so they stay inside the pixel look.
export const PORTRAIT_SIZE = 40;
const DATA: Record<string, string> = {}; // 0.33: Nero and Rixa were here, shrunk from the pack's sheets; every face is in OWN now

// 0.32 and 0.33: every speaker with a face has a portrait drawn in Philip's ChatGPT concept chat at his
// request (30 November 2026), shrunk to 40 pixels. Each carries its own list of colours: Koran's, and a
// dozen or so of its own. EMBER's and ANVIL's looks are suggestions; the others follow the pack's sheets.
const OWN: Record<string, [number[], string]> = {
  nero: [[0x0b0a0b, 0x2d1913, 0xd7632a, 0x192250, 0x4a2a22, 0x343a87, 0xae4e1f, 0xf75f00, 0x7a422c, 0x1d2864, 0x273178, 0x5f4584, 0x995980, 0x343d49, 0x3a2430, 0x142539, 0x5c3840, 0x081525, 0xff6726, 0x8e2a2a, 0xcf9560, 0x9a5a38, 0xff8a24, 0xe5b477, 0x7a4a2e, 0xb87849, 0xf7dab2, 0xf0ce98, 0x56606b, 0x4a3f3c, 0xdde5e8, 0x8a96a0, 0xf3f0de, 0xffc247, 0xc4d8c8], '33393333333333999393001f3e4e3333333333333333333333ggg439e14444104400h9333993333333333333e44104444110004141110e441h333333333333333hf3h0184444400444141410h0f3333333333333333d44110000014111014000h33333399333348gg8410014141114100000414000399993933341111410014114104000100011110011e99399931hf0144441144001108601400111410001999999399e84100044108808i8062680100110303999999dg410011440106102i01222214001103999a99d44400018440000664ii66222206804010999aad800000041000108i6810822222186010013a95981ff01444000000626668016222221110001995d135104140000004i22684100162281680hf03aaa95e011000164006i226k0sv00062262400903a555a0440000842402222226pn84668100000fa99aaa9410000428421662222226622240e410f05aaaaa41000106211i8282222222222684rl0h9h5a9a5d10h01106244i22262222222222662600aaaa955d15e0e001i61262222222222686282809aaaaaa5555a110004ii2422222222226621124055aaaa55555a10f00086642222228844148462dh95aaa5555a5e09e000848122222804888884669aa5aa55aaaa5f350h01ii60222228666226801855555aaa5a5b55559308i280822i24222666284955555aaab55bb555bhh62260004681222610124a555555a5bb5aaa55559222240100006i2i8026f55555555555bcvkp66262p66i800110188400649555555555bbcp4ed3d487mnkp20000110000010a5555555bcccg00ddd336777mnrk4100111111005555555bccccg0dddd3g7777777xq84000000003555555bbbcccghdddef2m7777677rl4810000h3bbbb5bcbbb5ccedddf00167777677nk188401bbcccccbcbbbbbl3dddd33877j777767mn18j414dbbccbccbbbbbb4eeeefh17777777777mq48404100hff33gbbbbbbdggggtg777jj7777777q8484j00000033e66bbbb41dggtee87777777777rp448400000hd33f7occc77j1elooss2776414j7mnj86800000e3f377bccc72nrgeclgtsg3993fhj7q86m40000hde367bccccyuuqwg4loooct3dddd3jkqoi10000fffgmlcckkk'],
  rixa: [[0x70220d, 0x3c150c, 0x0f090b, 0xfd6b1c, 0xa0280b, 0xd33109, 0x432541, 0xed621a, 0xac4619, 0x4a2a22, 0xcd541a, 0x9a5a38, 0x7a422c, 0xfe7620, 0x3a2430, 0xe54739, 0x5c3840, 0x8e2a2a, 0xff6726, 0x081525, 0x142539, 0x9b7b78, 0x7a4a2e, 0xff8a24, 0xb87849, 0x56606b, 0xe5b477, 0x343d49, 0x8a96a0, 0xf0ce98, 0xcf9560], 'kkkkeekeeekke9000411440999666666666ee66eekeeeeeeee00440004048a55501e666666ee6666eee66ee6e00001000c9eepm85502k6666e66gcgg6666666k14h89211c2krllk985754966666ghgee6666ee9049e2bc0bmjgltl6jb9441406g66666666666g4409rprb8998mpqspkj8c2501166666666666694011kltbb1220cbqbgmo9cc0541e666666666660210jgsq81222991cccbc28b90444966666666609909jgoo191a709c11129c99b9244406666ggbh0f12mmbc2918d338c9999c929c920444hgg66gfhbg11cb129113373337a80220122915404gggggccbh01909912a3777733888a040221115010gcbfcg914199121837773d798d878112229104j9ccbfcc10501221h3d3733820a907d0207020449gbbbbb9g40121210c8337c21ljea3da27882254hbbbbgbgc4121020a022a3a4oqaa33330c4710550bbbbbbbb09902210ll2c333773333738a071045540hbbbbbhhb1222adu77a33337777777888101454cfbbfbbbhh99220373aa3737737a77d8302401058fffbbbffh8c011373873733737a7377c204512008ffbbfffhfa411a3340883777777d021244502110iiffffffba0218337ca33333377d11c2154502907iiiiiiia4012c7333a88aa3777319292445540biiffffff4401211338877a7773d40cc9240a5548ddfffff804012920d33883373d0042c2204544405affia40040210120d78a373312a02792055405014iii0004401109220dd33da228342a12055405501ii00i4451129022293d342287d8281205445454cda4na454112c82222112218a3da2122551450454nada55441120c212209218833332225541550045nna450041121921220a8847337d0257505550104c85051040122212221884a3337da45455555111064104204411211222244833377a0554775001110g4e5104450111111228a33337015555551221110g9h524005411211121ad3da3804555541jj11100h694052255122122008d374ac8555541kc733333bc05542145022224a0a3a8a88550552jad7a3333h85550140512110aa33a3na8451554j0da03333340410444002e83dd3d7aa8a3510414j7daad33d31412054401jc073d7777a7da410jj08d3733333a'],
  selaen: [[0xfdb263, 0x081525, 0xa77eaf, 0x06334f, 0x24386d, 0xc493c3, 0x142539, 0x7f65a0, 0x697b33, 0x2a4d92, 0x476225, 0x584b87, 0xdfaad3, 0xa77a21, 0xb87849, 0xcf9560, 0x9a5a38, 0x7a4a2e, 0x4a2a22, 0x56606b, 0xff8a24, 0x343d49, 0xffe27a, 0xdde5e8, 0x4a3f3c, 0x4e8fb8, 0x7a422c, 0x5c3840, 0xffc247, 0xe5b477, 0x3a2430, 0x8a96a0, 0xf3f0de], '33336666666611l75577b77ll111166661661661633311111611lb7bb7255275c5661166661611161343111661l77haaaaaa75c25n5ej6166616166611633633647aa8dda88aahe527cgd2616616336611163333328888add8888888e722dt716663436311111333gd8888agsaa8d888agj7dk2b344436341111133heaaa888adh8a88888idjlke5b63664931333333eaaaagdaikdkaa88888dso8d7j1344946314943gdagj22b7lks0o7rigd888kaag83433333944433gg22cc5227dkkf5700fehaiddk8l363333994438255cwc5257iddb700f000eidda8o33333369943j555c25255b4l7b00ferf0mfhdq8a333333647b45272e277522772g0ee0furfmfe0eo333334363455b22fgefj44b27e0g11uh16e0000l3449991117c7b557dhefe1752f00fijchgf0ere4499994616c242224e0fi0f752000000000001he499944431jcbb55b4b00fif252f0000000000ij1999449994724222477e0eif552d000000000000494499939977422b7224f0qh252af0000000000f4999994377bb75725724lf0h252gd00000000gi04999999949l2527c722b31ef252000000000t0009999977736lc5252b52741hd75200000000fffme9777779911c525c47527318k25200000000ffe077772736315n5cnb45252361a252000000000h0f7997299992cncn242c25244ih2c2h0000000000j7349b22495c555b752757441g555i1e0m0000mf42333343335225b7257757441hcc5gh11g0m00mob533333393255bb2c77757461g5ncgeg111ie00175639ppp4655b455245bc4b6qe2c5fgeg111116125639pp411c732554b2b54b1aa552eegegh111632c33499433b375cb32777b41aa552ideheh116642c439p94336bcn2445474b618a552aaadgq1146b5cj494311642ncb4274b441i88c528aa8ee1146bcc73316666b5c24bc444b61a88557e8aakg16b6b5c2111111155574c744b411aaj5c7ja88d81444b2551133613522b524644116laj2c2va8ddh1b644755j99493322b4jla88aadd8aj7c22aaddd641b4b55299349172eddkd888888kdj7c22gaddhi16bl4255l134662fhiihdkk8888ade7c22gddkkdii4617c2216366i11aaa66gkd888ah2c227efhke0eh114c2cj6666'],
  vorax: [[0x1f192c, 0x3a2430, 0xfc7d2a, 0x060709, 0xff8a24, 0x1b1519, 0x622431, 0x8e2a2a, 0xbe291f, 0x9c746c, 0xff6726, 0xc2571e, 0x654c4b, 0x815f5a, 0x4a3f3c, 0x7e2311, 0x081525, 0x461711, 0x4a2a22, 0x7a422c, 0x5c3840, 0x9a5a38, 0x343d49, 0xe54739, 0xb87849, 0x142539, 0xcf9560, 0x7a4a2e, 0x56606b, 0xffc247, 0xe5b477], '00000000000000gggg0csmp0g0g0000000005500000000000000gpcms99dd999cms0g000005555000000000000gg0ec999999d99999dm000000555000000000000kd9999ddddccd9d9dd9kg0000000000000000001ek999de35ie03e9edc9d000000001100000000g5c9dde1ib4422jhc00ccccg000001000000000ggc9d99dc24t444442j3ji5ccg0001100000000gecdd999do42tq222444a44aicg000000000000g1c19dd999d2aou2222444224lcg00000000000000gdcd9999dlaoqa242a22224aceg000000110000gecd9kd9dj22t244222aaa222keg0000006100005c99dd9c122j13i244a22222aj0000000011000g19ddeecel4br7f35l44222444200000111000000dcdebrg12422bcc5g5jba242ri10001611000001c1cjjalc222222qql33jjh335h51116611001111ged2bf2d242222abfa2b4i19lf111666660111110cd225blab44222a444a4bf24j166666771111110ec2bh4a2fb2a22442442aaa4b1666677i111111111b4jb44ahb2222a22a42224b166677116111111115b42224bb424b2af3bfb2ai677787ii66661111cgi4a244ab4422224bhj24fh77777i6877766661c1ff32442a4a2444444422f677777i688876k661e02bh242222a422bbbaa22777777866877666666hj42b2442224bb22422bb2777778866876678fhh3b422244ab422442jjb2aa78888n8i68777l6hh3324a4ja44j224222baba4b788nnn71187776pmifh7ob2a3f2224ab2444422b888nn8611177lh1mmm6ff1eli33fb422422422ahh78766166616l50111m1f8h3011g3f44444224a333h66666611673511111p7nf33500ghbabb8b2j33333f66761dc13311111118f35333503335hhh33333h8i67761kce00e111118f3003331353333h331338i17788331cce1111118835e5331551105f51033fi1768a333553511111f83311031533555005533fii8876133335511111f83311101033333533033f606776e13331e1101pf8h35e111115533053533f6031k76e13331115h78853331e1111533053533f6033ec8i113351ec7f533153351101033153533f803351885e31ccke135eke1e13315015315353358f3335887e13153351eeekh51k555310315331533fh350'],
  ember: [[0x131213, 0x36335e, 0x241d1f, 0xcf6632, 0x05090b, 0x4a2a22, 0x7a422c, 0xe17035, 0xb35417, 0x142539, 0x352c33, 0x9a5a38, 0xde6912, 0x4a3f3c, 0x7a4a2e, 0x3a2430, 0xf57e3d, 0x5c3840, 0xf0ce98, 0x081525, 0xb87849, 0x56606b, 0x8e2a2a, 0xe5b477, 0x343d49, 0xff8a24, 0xcf9560, 0x8a96a0, 0xff6726, 0x2ec4a6, 0xf3f0de], '99hj9jhb9da5520402202220002a20009999999999edaabaaa562244000220444402224400222999aodbkkba008fa2444402002222022f2220002999daebkbd048eaf2442440040faa202aaaf20009199hke04446c6f2022b506220442222aaaaf200919bkb05a95c862202f373733544ff4022af2020099bkb85f8cc86j0620b733333602a40440f2000009debj4csc885426053733777762a24004222200j92aj2cs88c5446e03377b66b3322a200002402222246ss88c52003267g765b3737ej2220220042aa246p8mm8046006eg7e206556373200022d40022aa5p855m5457646g3504dl425737e40444a24000028sm5mm2453b567366euq6b773730045dda020000885mm524550263733gq33377335j02kqld422000880m642065d05377733333373b2f2dklto402000820c24004di6b3333333333e65j5bdbltf400200545c44204bk73g73333333336j46bofdl0400200542842a04kg3b73333333333522752hah4402200fj4m5aa04eg35b333333333b35bg6lh2240020009o9a5af04dg73b77777333337637bd6640000009199bed0040g7773eebb8333373bb2564400000091obba24404bg33e373333333bdb8524400000000ahd40442e42g737b6373333ddbg53340000000021a9j429he44hg373373333337g65g704000091901910011h2424bg377333337g36537640000021191114911a09944k7333377g85f537e6540292911111o01119o944427777g7b545h3777g64021a11111119111110091j5g78604466b7773764j9911111111o111112111142044456h67738888888bh11111111111111111199060566677b3888888cc8861111111111111111119b3665hhj6c8ccc655556661111111111111111h6bg6fa99j8cccc65555555511111111111ebbbe65fd9aaa95cccc655555555a11111111hb86660444d2aaaa9eccc6568c85552911111111g825554004d2aaaa9ccc88cc888655err1111111ec8ce24004aaaa2j2ccpc86602kniiib611111111cccc54000ad22296pc64588biiiib5kn111111116ccc8200fd42aa98825cc8qiiir5enii1ll1111118cc85502dfa20666ppcbniiir56iinnllll1hhh18c855202aa228ccpp8hrnnqq58qinin'],
  anvil: [[0x1c1d3f, 0x262750, 0x3a2430, 0xda8252, 0xd17e4f, 0xe38854, 0xa0654a, 0x0d0d0e, 0xc7774c, 0x081525, 0x705754, 0x9a5a38, 0x4a3f3c, 0xf19159, 0xb87849, 0x4a2a22, 0xa98379, 0x7a4a2e, 0x7a422c, 0x5c3840, 0x343d49, 0xfe9f5f, 0xcf9560, 0x142539, 0xe5b477, 0xf0ce98, 0x56606b, 0xff8a24], '000000000000000099999990000000000000000000000000000009902ccccc2099000000000000000000000000090ch66e844866j29900000000000000000000090j66e83555553e66an900000000000000000009266e8555533335466e629000000000000000009c88453333333433666666290000000000000009cldd588333343854666666600000000000000009md34883335ddd3346666666h900000000000009jl84443dld8bhh85536666666200000000000009ed4533d8hf7722f6353666666a00000000000009md3338f777fbbbbe3356b6666jk000000000009ald858h22fcgance48358b6666fc0000000000006j97f84bie8ome34833346bhb6h20000001000022ff7c53d44bb3344353356b8faac000000000009bb6cbbi835483333535446ebcahh00000000000026m6e8ebe45533388deb56efaare9000000000000m36d5dd485534558ei4d66cakbh0000000100001d8e36b6885355555bed3eb7220hc01001111110cd3bfbib3555555554833e8fg29e0011111111000553bb83888845533533434acf5b01111111110196l3445533438e4543455eajbd620111111111110al6486b66e6848435586a6i66bj0111111111110j58e63dd534454346che35f2ed60111111111110k338d6hb8555558ccb5338hd5352011111111111045dbibe8555344e5d344865345h0111111111110e553dddd553344334444885335b0111111111110a5d5444433434844454eb3433580011111111110ad384444448444348bhi353534eaaaac11111110ad88844344534ebiffi4l486aaajc22c11111111k5383434886biff2hbb36ac222922222011111110j34e6hifffffffb8aac22n22222222201111111101ff222ffjfffegac2222229222222221111111111kb72fjjjfi8gc92222297222222222111111kaac2dhiifiihbha9222229722222977791111qac277748b3bf227ac222222722297777cjjk1kac7777776dii22997a2222227727779agggggk1aa7777777cjn997772a22222779972agggggack1ka927779aa2977777ca9222779772gggggga9akk1a2227772cc977777ac22222229aggggggc9gp1k1kj227772cc977779a22222222agggggac2gog'],
};

const cache = new Map<string, HTMLCanvasElement>();

// Whoever has no portrait is drawn here as a bust: only the signal of Lyria, which nobody has seen.
// (The busts of Selaen, Vorax and the two wingmen are kept as a fallback.)
interface Bust { bg: number[]; robe: number; robeHi: number; mask: number; maskLo: number; hood: number; eye: number; crest: 'thorns' | 'horns' | 'signal' | 'pilot' }
const BUSTS: Record<string, Bust> = {
  selaen: { bg: [V.emerald, V.moss], robe: V.leafHi, robeHi: C.pale, mask: C.pale, maskLo: V.leafHi, hood: V.emerald, eye: V.violetHi, crest: 'thorns' },
  vorax: { bg: [D.obsidian, D.plum], robe: C.graphite, robeHi: D.iron, mask: C.graphite, maskLo: D.obsidian, hood: D.obsidian, eye: C.magma, crest: 'horns' },
  // the two wingmen: flight helmets, visors down (both have portraits above since 0.33)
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

// ---- 0.33: the radio picture as an 80s television shows it, and mouths that move with the words ----
// (Philip, 30 November 2026: "there needs to be an effect that it looks like ... an 80s TV", "make her mouth
// move, like she's saying the words", "do the same animation for all people that speak".)

// Where each mouth is on the 40 pixel face: left edge, the row it opens on, and how wide.
export const MOUTH: Record<string, [number, number, number]> = {
  nero: [26, 24, 4], ember: [15, 21, 3], anvil: [11, 22, 5], rixa: [16, 23, 4], selaen: [26, 22, 4], vorax: [24, 25, 4],
};
// How open the mouth is (0 shut, 1 part open, 2 open) `age` seconds into a message that takes `talk`
// seconds to say. The words themselves drive it: open on vowels, shut on M, B and P and between words.
export function mouthShape(lines: string[], age: number, talk: number): number {
  if (!(talk > 0) || age < 0.12 || age >= talk) return 0;
  const s = lines.join(' '); if (!s.length) return 0;
  const ch = s[Math.min(s.length - 1, Math.floor(((age - 0.12) / Math.max(0.2, talk - 0.12)) * s.length))].toUpperCase();
  if ('AOW'.includes(ch)) return 2;
  if ('EIUY'.includes(ch)) return age * 9 % 1 < 0.5 ? 2 : 1;
  if ('MBP .,!?:;-\'"'.includes(ch)) return 0;
  return ch >= 'A' && ch <= 'Z' ? 1 : 0;
}

let tvC: HTMLCanvasElement | null = null, tvB: HTMLCanvasElement | null = null;
const hash = (n: number): number => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// One frame of the radio's picture tube. `t` is the clock, `age` the seconds since the message began, `left`
// the seconds until it ends, `open` how far the mouth is open, and `rough` a signal that is breaking in
// (the enemy's): more snow and more tearing. It warms up from a line, rolls into place, and shuts down to a dot.
export function tvFace(who: string, t: number, age: number, left: number, open = 0, rough = false): HTMLCanvasElement | null {
  const face = portrait(who); if (!face) return null;
  const N = PORTRAIT_SIZE;
  if (!tvC || !tvB) { tvC = document.createElement('canvas'); tvC.width = tvC.height = N; tvB = document.createElement('canvas'); tvB.width = tvB.height = N; }
  const b = tvB.getContext('2d')!;
  const g = tvC.getContext('2d')!; g.imageSmoothingEnabled = false; g.globalAlpha = 1;
  const dark = '#050a14';
  g.fillStyle = dark; g.fillRect(0, 0, N, N);
  const on = Math.min(1, age / 0.34), off = Math.min(1, left / 0.26);
  if (off < 1 || on < 0.42) { // the tube warming up, or shutting down: a line across the middle, then a dot
    const k = off < 1 ? off : on / 0.42, wide = Math.max(2, Math.round(N * Math.min(1, k * 1.6)));
    g.fillStyle = '#dff6ff'; g.fillRect((N - wide) >> 1, (N >> 1) - (k > 0.6 ? 1 : 0), wide, k > 0.6 ? 2 : 1);
    g.fillStyle = 'rgba(120,200,255,.35)'; g.fillRect((N - wide) >> 1, (N >> 1) - 2, wide, 4);
    return tvC;
  }
  const f = Math.floor(t * 30), grow = Math.min(1, (on - 0.42) / 0.3), h = Math.max(2, Math.round(N * grow));
  // the picture, with the jaw dropped and the mouth dark when it is open
  const m = MOUTH[who];
  const paint = (dx: number, dy: number): void => {
    g.drawImage(face, dx, dy);
    if (m && open > 0) {
      g.drawImage(face, m[0] - 1, m[1], m[2] + 2, 4, dx + m[0] - 1, dy + m[1] + open, m[2] + 2, 4);
      g.fillStyle = '#3a0c10'; g.fillRect(dx + m[0], dy + m[1], m[2], open);
      if (open > 1) { g.fillStyle = '#16060a'; g.fillRect(dx + m[0], dy + m[1] + 1, m[2], 1); }
    } else if (!m && open > 0) { g.fillStyle = open > 1 ? '#ffffff' : '#bff7e6'; g.fillRect(18 - open, 18 - open, 4 + open * 2, 4 + open * 2); } // the signal has no face: its heart beats with the words
  };
  if (grow < 1) { // opening out from the line, and rolling into place
    paint(0, 0);
    const roll = Math.round((1 - grow) * 14);
    b.clearRect(0, 0, N, N); b.drawImage(tvC, 0, 0); g.fillStyle = dark; g.fillRect(0, 0, N, N);
    const top = ((N - h) >> 1) + Math.round(roll * h / N);
    g.drawImage(tvB, 0, 0, N, N, 0, top, N, h); g.drawImage(tvB, 0, 0, N, N, 0, top - h, N, h);
    g.fillStyle = dark; g.fillRect(0, 0, N, (N - h) >> 1); g.fillRect(0, ((N - h) >> 1) + h, N, N);
  } else {
    paint(0, 0);
    // a ghost of the picture a little to the right, as on a weak aerial
    g.globalAlpha = rough ? 0.22 : 0.14; g.drawImage(face, 0, 0, N - 2, N, 2, 0, N - 2, N); g.globalAlpha = 1;
    // now and then a band of lines slips sideways
    const every = rough ? 38 : 70, slot = Math.floor(f / every), into = f - slot * every;
    if (into < (rough ? 5 : 3)) {
      const y0 = Math.floor(hash(slot * 7.3) * (N - 7)), bh = 3 + Math.floor(hash(slot * 3.1) * 4), dx = (hash(slot * 9.7) < 0.5 ? -1 : 1) * (2 + (into & 1));
      b.clearRect(0, 0, N, N); b.drawImage(tvC, 0, 0); g.fillStyle = dark; g.fillRect(0, y0, N, bh);
      g.drawImage(tvB, 0, y0, N, bh, dx, y0, N, bh);
    }
  }
  // the tube's blue cast, scan lines, and the bright bar that drifts down the screen
  g.fillStyle = 'rgba(40,90,170,.13)'; g.fillRect(0, 0, N, N);
  g.fillStyle = 'rgba(4,8,20,.27)'; for (let y = 1; y < N; y += 2) g.fillRect(0, y, N, 1);
  const bar = Math.floor(t * 11) % (N + 22) - 8;
  g.fillStyle = 'rgba(220,240,255,.11)'; g.fillRect(0, bar, N, 7); g.fillStyle = 'rgba(220,240,255,.09)'; g.fillRect(0, bar + 2, N, 3);
  // snow
  const snow = rough ? 14 : 5;
  for (let i = 0; i < snow; i++) { const a = hash(f * 1.7 + i * 13.3), b = hash(f * 2.9 + i * 5.1); g.fillStyle = i % 3 ? 'rgba(235,245,255,.5)' : 'rgba(5,10,20,.6)'; g.fillRect(Math.floor(a * N), Math.floor(b * N), i % 4 === 0 ? 2 : 1, 1); }
  // the brightness wavers a little, the glass darkens toward its edge and rounds off at the corners, and a light shines on it
  if (hash(f * 0.37) < 0.18) { g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, 0, N, N); }
  g.fillStyle = 'rgba(4,8,20,.28)'; g.fillRect(0, 0, 1, N); g.fillRect(N - 1, 0, 1, N); g.fillRect(0, 0, N, 1); g.fillRect(0, N - 1, N, 1);
  g.fillStyle = dark; for (const [cx, cy] of [[0, 0], [N - 1, 0], [0, N - 1], [N - 1, N - 1]]) { g.fillRect(cx, cy, 1, 1); g.fillRect(cx ? cx - 1 : 1, cy, 1, 1); g.fillRect(cx, cy ? cy - 1 : 1, 1, 1); }
  g.fillStyle = 'rgba(255,255,255,.13)'; for (let i = 0; i < 5; i++) g.fillRect(7 - i, 2 + i, 2, 1);
  return tvC;
}
