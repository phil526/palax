// The painted screens: title, menus, mission select, briefing, results, gallery and cutscenes, in
// the approved 1990s cel-anime look. They are ordinary page elements laid over the game's picture,
// so the lettering is real text and stays sharp at any size.
//
// Nothing here decides what a menu does. The game still builds a Menu (title, items, lines), and
// keyboard, controller, mouse and touch still go through updateMenu(); this file only draws that
// Menu, and tells it where on screen each item ended up so the pointer can find it.
import flight from './flight.woff2?inline';
import f600i from '@fontsource/chakra-petch/files/chakra-petch-latin-600-italic.woff2?inline';
import { room } from '../render/fit';
import { XBOX } from '../xbox';
import f700i from '@fontsource/chakra-petch/files/chakra-petch-latin-700-italic.woff2?inline';
import f500 from '@fontsource/chakra-petch/files/chakra-petch-latin-500-normal.woff2?inline';
import { ART, ArtKey, MEDAL_ART } from '../assets';
import { C, css } from '../palette';
import type { ItemLook, Menu } from './menus';

export type Screen = 'title' | 'main' | 'missions' | 'brief' | 'paint' | 'hangar' | 'archive' | 'gallery'
  | 'controls' | 'settings' | 'pause' | 'won' | 'failed' | 'viewer' | 'cutscene' | 'panel';

// What stands beside a menu: a picture, a heading, figures, a medal, a radio message.
export interface Card {
  art?: ArtKey | null;
  portrait?: ArtKey | null; // a face beside the figures (the results screens)
  heading?: string; sub?: string; subCol?: string;
  rows?: [string, string][];
  textHead?: string; text?: string[];
  medal?: string | null; medalNote?: string;
  radio?: { art: ArtKey; name: string; text: string } | null;
  note?: string;
  audio?: string; // a voice line or sound to play with a cutscene frame, if there is one
}

export interface UiFrame { live: boolean; device: string; info: string; hud: HTMLElement; gw: number; gh: number }

const U = (n: number) => `calc(var(--u) * ${n})`;
const CUT = (c: number) => `polygon(${U(c)} 0, 100% 0, 100% calc(100% - ${U(c)}), calc(100% - ${U(c)}) 100%, 0 100%, 0 ${U(c)})`;
const SLANT = (c: number) => `polygon(${U(c)} 0, 100% 0, calc(100% - ${U(c)}) 100%, 0 100%)`;

const CSS = `
@font-face { font-family: 'Flight'; font-style: italic; font-weight: 800; src: url(${flight}) format('woff2'); font-display: swap; }
@font-face { font-family: 'Palax'; font-style: italic; font-weight: 600; src: url(${f600i}) format('woff2'); font-display: swap; }
@font-face { font-family: 'Palax'; font-style: italic; font-weight: 700; src: url(${f700i}) format('woff2'); font-display: swap; }
@font-face { font-family: 'Palax'; font-style: normal; font-weight: 500; src: url(${f500}) format('woff2'); font-display: swap; }
#anime { position: fixed; inset: 0; display: none; align-items: center; justify-content: center; z-index: 5; pointer-events: none;
  --navy: #0a1730; --panel: rgba(9, 20, 43, .94); --cyan: #36d9ff; --line: #2587b8; --orange: #ff7a1f; --pale: #f6ecd4; --steel: #8fa3bd; --red: #ef4a3a;
  font-family: 'Palax', 'Eurostile', 'Bank Gothic', 'Arial Narrow', 'Segoe UI', sans-serif; color: var(--pale); -webkit-font-smoothing: antialiased; }
#anime.on { display: flex; pointer-events: auto; cursor: default; }
#anime.art { background: #050b18; }
#anime .stage { position: relative; overflow: hidden; }
#anime .bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .45s ease; }
#anime .bg.show { opacity: 1; }
#anime .stage.live .bg { opacity: 0 !important; }
#anime .stage.deep .bg { filter: blur(${U(0.7)}) brightness(.36) saturate(.85); transform: scale(1.05); }
#anime .dim { position: absolute; inset: 0; pointer-events: none; }
#anime .stage.deep .dim { background: radial-gradient(ellipse at 50% 40%, rgba(10, 23, 48, .25), rgba(5, 11, 24, .7)); }
#anime .stage.s-title .dim, #anime .stage.s-main .dim { background: none; }
/* over the flying picture the whole window is dimmed, not only the 16:9 stage */
#anime.live { background: linear-gradient(90deg, rgba(5, 11, 24, .86), rgba(5, 11, 24, .58) 44%, rgba(5, 11, 24, .12) 64%, rgba(5, 11, 24, 0)); }
#anime.live.full { background: rgba(5, 11, 24, .66); }
#anime.live.red { background: linear-gradient(90deg, rgba(44, 6, 8, .86), rgba(30, 6, 10, .6) 50%, rgba(20, 6, 12, .25)); }
#anime.live.clear { background: linear-gradient(180deg, rgba(5, 11, 24, .5), rgba(5, 11, 24, 0) 22%, rgba(5, 11, 24, 0) 70%, rgba(5, 11, 24, .6)); }

/* a panel: navy, thin cyan line, two corners cut */
#anime .pn { position: absolute; box-sizing: border-box; }
#anime .pn::before { content: ''; position: absolute; inset: 0; background: linear-gradient(135deg, var(--cyan), var(--line) 30%, var(--line) 70%, var(--cyan)); clip-path: ${CUT(1.3)}; }
#anime .pn::after { content: ''; position: absolute; inset: ${U(0.13)}; background: var(--panel); clip-path: ${CUT(1.24)}; }
#anime .pn > * { position: relative; z-index: 1; }
#anime .ticks { position: absolute; z-index: 2; height: ${U(0.42)}; width: ${U(5)}; background: repeating-linear-gradient(110deg, var(--orange) 0 ${U(0.55)}, transparent ${U(0.55)} ${U(0.85)}); }
#anime .ticks.tr { top: ${U(-0.2)}; right: ${U(2.4)}; }
#anime .ticks.bl { bottom: ${U(-0.2)}; left: ${U(2.4)}; }

#anime .head { position: absolute; left: ${U(3)}; top: ${U(1.7)}; height: ${U(4.2)}; padding: 0 ${U(3.2)} 0 ${U(2)}; display: flex; align-items: center;
  font: italic 700 ${U(2.5)}/1 'Palax', sans-serif; letter-spacing: .05em; color: var(--pale); text-shadow: 0 ${U(0.12)} 0 rgba(0, 0, 0, .6); }
#anime .head::before { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(18, 38, 74, .96), rgba(18, 38, 74, .75)); clip-path: ${SLANT(1.4)}; border-bottom: ${U(0.16)} solid var(--cyan); }
#anime .head::after { content: ''; position: absolute; left: ${U(0.3)}; top: ${U(0.5)}; bottom: ${U(0.5)}; width: ${U(0.45)}; background: var(--orange); transform: skewX(-18deg); }
#anime .head span { position: relative; }
#anime .head.amber { color: #ffd27a; } #anime .head.red { color: #ff8d7f; } #anime .head.red::after { background: var(--red); }

#anime .panel { left: ${U(3)}; top: ${U(7.4)}; width: ${U(44)}; max-height: ${U(44.6)}; padding: ${U(1.5)} ${U(1.6)} ${U(1.4)}; display: flex; flex-direction: column; }
#anime .lines { margin: 0 ${U(0.4)} ${U(0.9)}; font: normal 500 ${U(1.22)}/1.42 'Palax', sans-serif; letter-spacing: .03em; flex: 0 1 auto; min-height: ${U(2.6)}; overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
#anime .items, #anime .lines { touch-action: pan-y; }
#anime .ln { display: flex; gap: ${U(1.6)}; min-height: ${U(1.2)}; white-space: pre-wrap; }
#anime .ln.two { justify-content: space-between; }
#anime .ln.cap { font: italic 700 ${U(1.3)}/1.5 'Palax', sans-serif; letter-spacing: .08em; margin-top: ${U(0.35)}; }
#anime .items { overflow-y: auto; overflow-x: hidden; flex: 0 1 auto; min-height: ${U(7.8)}; scrollbar-width: thin; scrollbar-color: var(--line) transparent; padding-right: ${U(0.3)}; }
#anime .item { position: relative; height: ${U(3.3)}; margin: 0 0 ${U(0.55)} ${U(1.2)}; padding: 0 ${U(2)} 0 ${U(2.5)}; display: flex; align-items: center; gap: ${U(1)};
  font: italic 700 ${U(1.85)}/1 'Palax', sans-serif; letter-spacing: .05em; color: var(--pale); white-space: nowrap; transition: margin .08s ease; }
#anime .item::before { content: ''; position: absolute; inset: 0; background: var(--line); clip-path: ${SLANT(1)}; opacity: .85; }
#anime .item::after { content: ''; position: absolute; inset: ${U(0.11)}; background: linear-gradient(180deg, #16305c, #0f2144); clip-path: ${SLANT(0.96)}; }
#anime .item > * { position: relative; z-index: 1; }
#anime .item .arrow { width: 0; height: 0; border-left: ${U(0.9)} solid #fff3df; border-top: ${U(0.55)} solid transparent; border-bottom: ${U(0.55)} solid transparent; display: none; flex: none; margin-left: ${U(-0.9)}; }
#anime .item .nm { flex: 0 1 auto; overflow: hidden; text-overflow: ellipsis; }
#anime .item .nm b { display: block; margin-top: ${U(0.25)}; font: italic 600 ${U(1.12)}/1 'Palax', sans-serif; letter-spacing: .1em; color: #9fdcf5; }
#anime .item.sel .nm b { color: #fff0d8; }
#anime .item.dis .nm b { color: #5f7090; }
#anime .item.tall { height: ${U(4.7)}; }
#anime .item .th { flex: none; width: ${U(7.4)}; height: ${U(3.7)}; object-fit: cover; object-position: 88% 75%; margin-left: ${U(-1.5)}; clip-path: ${SLANT(0.9)}; background: #06101f; }
#anime .item.dis .th { filter: grayscale(1) brightness(.5); }
#anime .item .val { margin-left: auto; font: italic 600 ${U(1.3)}/1 'Palax', sans-serif; color: #9fdcf5; display: flex; align-items: center; gap: ${U(0.7)}; letter-spacing: .06em; }
#anime .item .val .ch { width: 0; height: 0; border-top: ${U(0.36)} solid transparent; border-bottom: ${U(0.36)} solid transparent; opacity: .8; }
#anime .item .val .ch.l { border-right: ${U(0.55)} solid currentColor; } #anime .item .val .ch.r { border-left: ${U(0.55)} solid currentColor; }
#anime .item .pips { display: inline-flex; gap: ${U(0.22)}; }
#anime .item .pips i { width: ${U(0.75)}; height: ${U(0.9)}; background: #23406d; transform: skewX(-18deg); }
#anime .item .pips i.on { background: var(--cyan); }
#anime .item.sel { margin-left: 0; color: #fff5e2; text-shadow: 0 ${U(0.1)} 0 rgba(90, 30, 0, .7); }
#anime .item.sel::before { background: #ffc48a; opacity: 1; }
#anime .item.sel::after { background: linear-gradient(180deg, #ff9438, #f0660f 55%, #d9500a); }
#anime .item.sel .arrow { display: block; }
#anime .item.sel .val { color: #fff5e2; }
#anime .item.sel .pips i { background: rgba(110, 40, 0, .55); } #anime .item.sel .pips i.on { background: #fff5e2; }
#anime .item.dis { color: #5f7090; } #anime .item.dis .val { color: #5f7090; }
#anime .dense .item { height: ${U(2.18)}; margin-bottom: ${U(0.26)}; font-size: ${U(1.3)}; padding-left: ${U(2)}; }
#anime .dense .item .val { font-size: ${U(1.1)}; }
#anime .dense .item .arrow { border-left-width: ${U(0.7)}; border-top-width: ${U(0.42)}; border-bottom-width: ${U(0.42)}; margin-left: ${U(-0.6)}; }
#anime .cols2 .items { display: grid; grid-template-columns: 1fr 1fr; column-gap: ${U(1)}; align-content: start; }

/* the card beside the list */
#anime .card { left: ${U(49.5)}; top: ${U(7.4)}; width: ${U(47.5)}; max-height: ${U(44.6)}; padding: ${U(1.4)} ${U(1.5)}; display: none; flex-direction: column; gap: ${U(0.8)}; }
#anime .stage.has-card .card { display: flex; }
#anime .pic { position: relative; flex: 0 1 auto; min-height: 0; background: #06101f; border: ${U(0.12)} solid var(--line); overflow: hidden; display: none; }
#anime .pic.show { display: block; }
#anime .pic img { display: block; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .25s ease; }
#anime .pic img.ok { opacity: 1; }
#anime .pic .cap { position: absolute; right: 0; bottom: 0; padding: ${U(0.25)} ${U(0.9)} ${U(0.25)} ${U(1.4)}; font: italic 600 ${U(0.95)}/1.2 'Palax', sans-serif; letter-spacing: .08em; color: #0a1730; background: var(--orange); clip-path: polygon(${U(0.8)} 0, 100% 0, 100% 100%, 0 100%); }
#anime .cbody { display: flex; gap: ${U(1.4)}; align-items: flex-start; flex: none; }
#anime .cmain { flex: 1 1 auto; min-width: 0; }
#anime .cport { flex: none; width: ${U(12)}; height: ${U(12)}; padding: ${U(0.14)}; box-sizing: border-box; background: linear-gradient(135deg, var(--cyan), var(--line)); clip-path: ${CUT(1.1)}; display: none; }
#anime .cport.show { display: block; }
#anime .cport img { width: 100%; height: 100%; object-fit: cover; display: block; clip-path: ${CUT(1.02)}; background: #06101f; }
#anime .chd { font: italic 700 ${U(2.1)}/1.1 'Palax', sans-serif; letter-spacing: .04em; color: #fff5e2; }
#anime .csb { font: italic 600 ${U(1.2)}/1.3 'Palax', sans-serif; letter-spacing: .1em; color: var(--cyan); margin-top: ${U(0.3)}; }
#anime .rows { margin-top: ${U(0.7)}; font: italic 600 ${U(1.3)}/1 'Palax', sans-serif; letter-spacing: .05em; }
#anime .row { display: flex; justify-content: space-between; gap: ${U(2)}; padding: ${U(0.42)} ${U(0.8)}; border-bottom: ${U(0.08)} solid rgba(54, 217, 255, .28); background: linear-gradient(90deg, rgba(22, 48, 92, .55), rgba(22, 48, 92, 0)); margin-bottom: ${U(0.2)}; }
#anime .row b { font-weight: 700; color: #fff5e2; text-align: right; }
#anime .cth { display: inline-block; margin-top: ${U(0.8)}; padding: ${U(0.2)} ${U(1.2)} ${U(0.2)} ${U(0.8)}; font: italic 700 ${U(1.05)}/1.2 'Palax', sans-serif; letter-spacing: .12em; color: #0a1730; background: var(--orange); clip-path: polygon(0 0, 100% 0, calc(100% - ${U(0.6)}) 100%, 0 100%); }
#anime .ctx { margin-top: ${U(0.5)}; font: normal 500 ${U(1.25)}/1.45 'Palax', sans-serif; letter-spacing: .03em; color: #e9e2cf; }
#anime .cnote { font: normal 500 ${U(1)}/1.3 'Palax', sans-serif; letter-spacing: .05em; color: var(--steel); }
#anime .medal { flex: none; width: ${U(13)}; text-align: center; display: none; }
#anime .medal.show { display: block; }
#anime .medal img { width: 100%; display: block; filter: drop-shadow(0 ${U(0.3)} ${U(0.6)} rgba(0, 0, 0, .6)); }
#anime .medal .ltr { display: none; font: italic 700 ${U(6)}/1 'Palax', sans-serif; color: #ffd27a; }
#anime .medal.noimg img { display: none; } #anime .medal.noimg .ltr { display: block; }
#anime .medal .mn { margin-top: ${U(0.3)}; font: italic 700 ${U(1.1)}/1.2 'Palax', sans-serif; letter-spacing: .1em; color: #ffd27a; }

/* radio: a framed portrait, who is speaking, and what they say */
#anime .radio { display: none; align-items: stretch; gap: ${U(1)}; margin-top: ${U(0.2)}; flex: none; }
#anime .radio.show { display: flex; }
#anime .radio .port { flex: none; width: ${U(7.4)}; height: ${U(7.4)}; padding: ${U(0.14)}; background: linear-gradient(135deg, var(--cyan), var(--line)); clip-path: ${CUT(0.9)}; box-sizing: border-box; }
#anime .radio .port img { width: 100%; height: 100%; object-fit: cover; display: block; clip-path: ${CUT(0.82)}; background: #06101f; }
/* 0.33: the radio's face comes through as on an 80s television: scan lines, a bright bar drifting down, a blue cast and a dark edge */
#anime .radio .port { position: relative; }
#anime .radio .port img { filter: saturate(.86) contrast(1.12) brightness(1.04); animation: palax-tv-slip 3.1s steps(1) infinite; }
#anime .radio .port::after { content: ''; position: absolute; inset: ${U(0.14)}; pointer-events: none; clip-path: ${CUT(0.82)};
  background: linear-gradient(rgba(220, 240, 255, 0), rgba(220, 240, 255, .16) 50%, rgba(220, 240, 255, 0)) 0 0 / 100% 24% no-repeat,
    repeating-linear-gradient(0deg, rgba(4, 8, 20, .38) 0, rgba(4, 8, 20, .38) ${U(0.09)}, transparent ${U(0.09)}, transparent ${U(0.24)}),
    radial-gradient(ellipse at center, transparent 52%, rgba(4, 8, 20, .55) 100%), rgba(40, 90, 170, .13);
  animation: palax-tv-bar 3.4s linear infinite; }
@keyframes palax-tv-bar { 0% { background-position: 0 -40%, 0 0, 0 0, 0 0; } 100% { background-position: 0 140%, 0 0, 0 0, 0 0; } }
@keyframes palax-tv-slip { 0%, 100% { transform: none; opacity: 1; } 46% { transform: translateX(2.5%); } 48% { transform: translateX(-1.5%); } 50% { transform: none; } 80% { opacity: .88; } 82% { opacity: 1; } }
#anime .radio .say { flex: 1; min-width: 0; padding: ${U(0.7)} ${U(1.2)}; background: rgba(15, 33, 68, .9); border: ${U(0.1)} solid var(--line); border-left: ${U(0.35)} solid var(--orange); }
#anime .radio .who { font: italic 700 ${U(1.15)}/1.2 'Palax', sans-serif; letter-spacing: .12em; color: var(--cyan); }
#anime .radio .txt { margin-top: ${U(0.35)}; font: italic 600 ${U(1.45)}/1.35 'Palax', sans-serif; letter-spacing: .03em; color: #fff5e2; }

#anime .foot { position: absolute; left: 0; right: 0; bottom: 0; height: ${U(3.5)}; display: flex; align-items: center; justify-content: space-between; padding: 0 ${U(3)};
  font: italic 600 ${U(1.25)}/1 'Palax', sans-serif; letter-spacing: .1em; color: var(--steel); background: linear-gradient(180deg, rgba(5, 11, 24, 0), rgba(5, 11, 24, .85)); }
#anime .foot .keys { display: flex; gap: ${U(2.4)}; color: var(--pale); }
#anime .foot .keys span { display: flex; align-items: center; gap: ${U(0.6)}; }
#anime .foot .keys b { display: inline-flex; align-items: center; justify-content: center; min-width: ${U(1.9)}; height: ${U(1.9)}; padding: 0 ${U(0.45)}; box-sizing: border-box; border-radius: ${U(1)}; background: var(--pale); color: #0a1730; font: normal 700 ${U(1.05)}/1 'Palax', sans-serif; letter-spacing: 0; }
#anime .stage.s-title .foot { background: none; justify-content: flex-end; height: ${U(2.6)}; font-size: ${U(1)}; }

/* Remaster title and campaign menu */
#anime .stage.s-title .dim, #anime .stage.s-main .dim {
  background: linear-gradient(90deg,rgba(2,12,25,.85),transparent 58%),linear-gradient(0deg,#020b19aa,transparent 28%);
}
#anime .stage.s-title .dim::before, #anime .stage.s-main .dim::before {
  content:'';position:absolute;top:30%;left:6%;width:34%;height:14%;
  background:url('./assets/palax/hd/logo.svg') center/contain no-repeat;
}
#anime .stage.s-title .dim::after, #anime .stage.s-main .dim::after {
  content:'FIRST FLIGHT  /  2.0';position:absolute;left:6%;top:45%;width:33%;
  font:italic 700 ${U(1.68)} 'Palax', sans-serif;letter-spacing:.32em;text-align:center;color:white;
  background:linear-gradient(#ff861d,#ff861d) left center/12% 9% no-repeat,linear-gradient(#ff861d,#ff861d) right center/12% 9% no-repeat;
}
#anime .stage.s-main .dim::before{top:4%;left:4%;width:24%;height:9%}
#anime .stage.s-main .dim::after{top:14%;left:4%;width:23%;font-size:${U(1.17)}}
#anime .stage.s-title .press {
 top:62%;left:6%;right:auto;background:linear-gradient(110deg,#ffae40,#ff6d11);color:#081525;
 width:23%;padding:${U(1.2)} 0;font-size:${U(1.85)};letter-spacing:.13em;text-shadow:none;
 animation:none;clip-path:polygon(5% 0,100% 0,95% 100%,0 100%)
}
#anime .stage.s-title .press::before,#anime .stage.s-title .press::after{display:none}
/* title */
#anime .press { position: absolute; left: 0; right: 0; top: ${U(50.2)}; text-align: center; display: none; font: italic 700 ${U(2.5)}/1 'Palax', sans-serif; letter-spacing: .28em; color: #fff5e2; text-shadow: 0 0 ${U(1.2)} rgba(255, 122, 31, .9), 0 ${U(0.15)} 0 rgba(0, 0, 0, .8); animation: palax-blink 1.5s steps(1) infinite; }
#anime .press::before, #anime .press::after { content: ''; display: inline-block; vertical-align: middle; width: ${U(7)}; height: ${U(0.16)}; margin: 0 ${U(1.6)}; background: linear-gradient(90deg, transparent, var(--orange)); }
#anime .press::after { transform: scaleX(-1); }
#anime .stage.s-title .press { display: block; }
#anime .stage.s-title .panel, #anime .stage.s-title .head { display: none; }
#anime .stage.s-title::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: ${U(13)}; background: linear-gradient(180deg, rgba(5, 11, 24, 0), rgba(5, 11, 24, .78)); pointer-events: none; }
@keyframes palax-blink { 0%, 62% { opacity: 1; } 63%, 100% { opacity: .18; } }

/* main menu: the buttons stand exactly where the painting had them */
#anime .stage.s-main .head { display: none; }
#anime .stage.s-main .panel { left: ${U(1.2)}; top: ${U(14.65)}; width: ${U(27.4)}; max-height: none; padding: 0; }
#anime .stage.s-main .panel::before, #anime .stage.s-main .panel::after, #anime .stage.s-main .panel .ticks { display: none; }
#anime .stage.s-main .items { overflow: visible; padding: 0; }
#anime .stage.s-main .item { height: ${U(3.5)}; margin: 0 0 ${U(0.69)} ${U(1.5)}; width: calc(${U(24)} - var(--i) * ${U(0.5)}); box-sizing: border-box; font-size: ${U(2.05)}; padding-left: ${U(2.9)}; }
#anime .stage.s-main .item::after { background: linear-gradient(180deg, #1a2d55, #131f40); }
#anime .stage.s-main .item.sel { margin-left: 0; width: calc(${U(25.5)} - var(--i) * ${U(0.5)}); height: ${U(3.9)}; margin-top: ${U(-0.2)}; margin-bottom: ${U(0.49)}; }
#anime .stage.s-main .item.sel::after { background: linear-gradient(180deg, #ff9438, #f0660f 55%, #d9500a); }
#anime .stage.s-main .item .val { display: none !important; }
#anime .stage.s-main .foot { background: none; height: ${U(4.3)}; }

/* other layouts */
#anime .stage.s-pause .panel { left: ${U(7)}; top: ${U(12)}; width: ${U(31)}; }
#anime .stage.s-pause .head { left: ${U(7)}; top: ${U(6.3)}; }
#anime .stage.s-viewer .panel { left: ${U(3)}; top: auto; bottom: ${U(5)}; width: ${U(30)}; }
#anime .stage.s-viewer .head { top: ${U(2)}; }
#anime .stage.wide .panel { left: 50%; transform: translateX(-50%); }
#anime .stage.s-won .card, #anime .stage.s-failed .card { left: ${U(3)}; width: ${U(58)}; }
#anime .stage.s-won .panel, #anime .stage.s-failed .panel { left: auto; right: ${U(3)}; top: auto; bottom: ${U(4.6)}; width: ${U(31)}; }
#anime .stage.s-controls .lines { font-size: ${U(1.12)}; line-height: 1.23; }
#anime .stage.s-controls .ln.two { justify-content: flex-start; gap: 0; }
#anime .stage.s-controls .ln.two span:first-child { flex: none; width: ${U(36)}; }
#anime .stage.s-failed .pn::before { background: linear-gradient(135deg, #ff8d7f, #a8322a 30%, #a8322a 70%, #ff8d7f); }
#anime .stage.s-brief .pic { max-height: ${U(12.5)}; }
#anime .stage.s-brief .pic img { object-position: 50% 70%; }
#anime .stage.s-hangar .pic, #anime .stage.s-missions .pic { max-height: ${U(19)}; }
#anime .stage.s-cutscene .head, #anime .stage.s-cutscene .panel { display: none; }
#anime .stage.s-cutscene .card { left: ${U(14)}; top: ${U(3.2)}; width: ${U(72)}; max-height: ${U(49)}; }
#anime .stage.s-cutscene .ctx { font: italic 600 ${U(1.6)}/1.5 'Palax', sans-serif; color: #fff5e2; text-align: center; min-height: ${U(9.6)}; }
#anime .stage.s-gallery .pic img { object-fit: contain; }

#anime .fade { position: absolute; inset: 0; background: #050b18; opacity: 0; pointer-events: none; }
#anime .fade.go { animation: palax-fade .5s ease; }
@keyframes palax-fade { 0% { opacity: 1; } 100% { opacity: 0; } }
#anime .enter { animation: palax-in .22s ease-out; }
@keyframes palax-in { 0% { opacity: 0; transform: translateX(${U(-1.2)}); } 100% { opacity: 1; transform: none; } }
#anime .stage.wide .panel.enter { animation-name: palax-in-c; }
@keyframes palax-in-c { 0% { opacity: 0; transform: translateX(calc(-50% - ${U(1.2)})); } 100% { opacity: 1; transform: translateX(-50%); } }
@media (prefers-reduced-motion: reduce) { #anime .enter, #anime .fade.go, #anime .press, #anime .radio .port img, #anime .radio .port::after { animation: none; } }
`;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e;
};

const BACKDROP: Partial<Record<Screen, ArtKey>> = { title: 'title', main: 'hangar', hangar: 'hangar' };
const CAP = css(C.cyan); // a line in this colour is a caption
const NOLINES = new Set<Screen>(['main', 'title', 'missions', 'hangar', 'won', 'failed', 'cutscene']); // their words are on the card
const DEEP = new Set<Screen>(['missions', 'brief', 'hangar', 'archive', 'gallery', 'controls', 'settings', 'panel', 'cutscene']);

export class AnimeUI {
  on = true;         // false: the game draws its menus in the pixel HUD instead (?pixelmenus, or no page to draw on)
  shown = false;     // a painted screen is up this frame
  live = false;      // and the game's own picture shows through it
  get covers(): boolean { return this.shown && !this.live; } // nothing of the game's picture can be seen
  screen: Screen | '' = '';
  private root = el('div'); private stage = el('div', 'stage');
  private bgA = el('img', 'bg'); private bgB = el('img', 'bg'); private bgKey = ''; private bgFlip = false;
  private head = el('div', 'head'); private headText = el('span');
  private panel = el('div', 'pn panel'); private lines = el('div', 'lines'); private items = el('div', 'items');
  private card = el('div', 'pn card'); private pic = el('div', 'pic'); private picImg = el('img'); private picCap = el('div', 'cap');
  private chd = el('div', 'chd'); private csb = el('div', 'csb'); private rows = el('div', 'rows'); private cth = el('div', 'cth'); private ctx = el('div', 'ctx'); private cnote = el('div', 'cnote');
  private cport = el('div', 'cport'); private cportImg = el('img');
  private medal = el('div', 'medal'); private medalImg = el('img'); private medalLtr = el('div', 'ltr'); private medalNote = el('div', 'mn');
  private radio = el('div', 'radio'); private radioImg = el('img'); private radioWho = el('div', 'who'); private radioTxt = el('div', 'txt');
  private press = el('div', 'press'); private foot = el('div', 'foot'); private footInfo = el('div'); private footKeys = el('div', 'keys');
  private fade = el('div', 'fade');
  private itemEls: HTMLDivElement[] = [];
  private sig = ''; private shape = ''; private lastMenu: Menu | null = null; private lastSel = -1;
  private picKey = ''; private size = ''; private voice: HTMLAudioElement | null = null; private voiceSrc = '';

  constructor() {
    try {
      const style = el('style'); style.textContent = CSS; document.head.appendChild(style);
      const r = this.root; r.id = 'anime';
      this.bgA.alt = this.bgB.alt = ''; this.bgA.draggable = this.bgB.draggable = false;
      this.head.appendChild(this.headText);
      this.panel.append(el('div', 'ticks tr'), el('div', 'ticks bl'), this.lines, this.items);
      this.pic.append(this.picImg, this.picCap); this.picImg.alt = ''; this.picImg.draggable = false;
      this.picImg.addEventListener('load', () => this.picImg.classList.add('ok'));
      this.picImg.addEventListener('error', () => this.pic.classList.remove('show')); // a picture that is missing leaves its text standing
      this.medal.append(this.medalImg, this.medalLtr, this.medalNote); this.medalImg.alt = '';
      this.medalImg.addEventListener('error', () => this.medal.classList.add('noimg'));
      const cmain = el('div', 'cmain'); cmain.append(this.chd, this.csb, this.rows, this.cth, this.ctx);
      this.cport.appendChild(this.cportImg); this.cportImg.alt = '';
      this.cportImg.addEventListener('error', () => this.cport.classList.remove('show'));
      const cbody = el('div', 'cbody'); cbody.append(this.cport, cmain, this.medal);
      this.items.addEventListener('scroll', () => { this.sig = ''; }, { passive: true }); // the items have moved: find them again
      const port = el('div', 'port'); port.appendChild(this.radioImg); this.radioImg.alt = '';
      const say = el('div', 'say'); say.append(this.radioWho, this.radioTxt); this.radio.append(port, say);
      this.card.append(el('div', 'ticks tr'), this.pic, cbody, this.radio, this.cnote);
      this.foot.append(this.footInfo, this.footKeys);
      this.stage.append(this.bgA, this.bgB, el('div', 'dim'), this.head, this.panel, this.card, this.press, this.foot, this.fade);
      r.appendChild(this.stage); document.body.appendChild(r);
      window.addEventListener('resize', () => this.layout());
      this.layout();
    } catch { this.on = false; }
  }

  get element(): HTMLElement { return this.root; }

  layout(): void {
    const r = room(), w = Math.min(r.w, (r.h * 16) / 9), h = (w * 9) / 16;
    this.stage.style.width = w + 'px'; this.stage.style.height = h + 'px';
    this.stage.style.setProperty('--u', w / 100 + 'px');
    this.size = Math.round(w) + 'x' + Math.round(h); this.sig = '';
  }

  private backdrop(key: ArtKey | null): void {
    const k = key ?? '';
    if (k === this.bgKey) return;
    this.bgKey = k;
    const next = this.bgFlip ? this.bgA : this.bgB, prev = this.bgFlip ? this.bgB : this.bgA; this.bgFlip = !this.bgFlip;
    prev.classList.remove('show');
    if (key) { next.src = key === 'title' || key === 'hangar' ? './assets/palax/hd/flight.webp' : ART[key].src; next.classList.add('show'); }
  }

  // Draw this menu (or take the painted screens away when there is none).
  sync(m: Menu | null, f: UiFrame): void {
    if (!this.on) return;
    if (!m) {
      if (this.shown) { this.root.className = ''; this.shown = false; this.live = false; this.sig = ''; this.lastMenu = null; this.screen = ''; this.stopVoice(); }
      return;
    }
    const screen: Screen = m.o.screen ?? 'panel';
    const lines = NOLINES.has(screen) ? [] : m.o.lines ? m.o.lines() : [];
    const card = m.o.card ? m.o.card() : null;
    const looks: ItemLook[] = m.items.map((it) => {
      if (it.look) return it.look();
      const parts = it.label().split(/\s{2,}/);
      return { name: parts[0], value: parts.slice(1).join('  ') };
    });
    const labels = looks.map((l) => [l.name, l.sub ?? '', l.value ?? '', l.thumb ?? ''].join('\u0001'));
    const flags = m.items.map((it, i) => (it.disabled?.() ? 'd' : '') + (i === m.sel ? 's' : '') + (it.left || it.right ? 'l' : '')).join(',');
    const viewing = !!(m.o.view && m.o.view());
    const live = f.live || screen === 'paint' || screen === 'viewer' || viewing;
    const sig = [screen, m.title, labels.join('|'), flags, JSON.stringify(lines), JSON.stringify(card), live, viewing, f.device, f.info, this.size].join('~');
    if (sig === this.sig && m === this.lastMenu) return;
    const fresh = m !== this.lastMenu;
    const shape = [screen, m.title, m.items.length, !!card, live].join('~');
    this.sig = sig; this.lastMenu = m;
    this.shown = true; this.live = live;
    if (screen !== this.screen && (screen === 'main' || screen === 'title' || this.screen === 'title' || this.screen === '')) { this.fade.classList.remove('go'); void this.fade.offsetWidth; this.fade.classList.add('go'); }
    this.screen = screen;

    // the picture behind
    const art = live ? null : screen === 'cutscene' ? (card?.art ?? null) : BACKDROP[screen] ?? 'hangar';
    this.backdrop(art);
    const full = live && !viewing && screen !== 'paint' && screen !== 'viewer' && screen !== 'won' && screen !== 'failed';
    this.root.className = 'on' + (live ? ' live' : ' art') + (full ? ' full' : '') + (live && screen === 'failed' ? ' red' : '') + (screen === 'viewer' ? ' clear' : '');
    const dense = m.items.length > 9, noCard = !card && screen !== 'main' && screen !== 'title' && screen !== 'pause' && screen !== 'viewer' && !viewing && screen !== 'paint';
    this.stage.className = 'stage s-' + screen + (live ? ' live' : '') + (!live && DEEP.has(screen) ? ' deep' : '') + (card ? ' has-card' : '') + (noCard ? ' wide' : '');

    // heading
    this.headText.textContent = m.title;
    this.head.className = 'head' + (screen === 'won' ? ' amber' : screen === 'failed' ? ' red' : '');
    this.head.style.display = m.title ? '' : 'none';

    // the list
    const wide = m.o.w ? Math.max(30, Math.min(94, (m.o.w / 456) * 104)) : 44;
    this.panel.style.width = screen === 'main' || screen === 'pause' || screen === 'viewer' || screen === 'won' || screen === 'failed' ? '' : card || viewing || screen === 'paint' ? `calc(var(--u) * ${Math.min(44, wide)})` : `calc(var(--u) * ${wide})`;
    this.panel.classList.toggle('dense', dense);
    this.panel.classList.toggle('cols2', (m.o.cols ?? 1) > 1);
    this.lines.replaceChildren(...lines.map(([s, c]) => this.line(s, c)));
    this.lines.style.display = lines.length ? '' : 'none';
    if (shape !== this.shape || fresh) {
      this.shape = shape;
      this.itemEls = m.items.map((_, i) => { const d = el('div', 'item'); d.style.setProperty('--i', String(i)); d.append(el('span', 'arrow'), el('img', 'th'), el('span', 'nm'), el('span', 'val')); return d; });
      this.items.replaceChildren(...this.itemEls);
      for (const p of [this.panel, this.card]) { p.classList.remove('enter'); void p.offsetWidth; p.classList.add('enter'); }
      this.lastSel = -1;
    }
    m.items.forEach((it, i) => {
      const d = this.itemEls[i], lk = looks[i], lr = !!(it.left || it.right);
      d.className = 'item' + (i === m.sel ? ' sel' : '') + (it.disabled?.() ? ' dis' : '') + (lk.sub || lk.thumb ? ' tall' : '');
      const th = d.children[1] as HTMLImageElement, nm = d.children[2] as HTMLElement;
      th.style.display = lk.thumb ? '' : 'none';
      if (lk.thumb && th.getAttribute('src') !== ART[lk.thumb].src) { th.alt = ''; th.draggable = false; th.src = ART[lk.thumb].src; }
      nm.textContent = lk.name; if (lk.sub) nm.appendChild(el('b', '', lk.sub));
      const val = d.children[3] as HTMLElement, rest = lk.value ? lk.value.split(/\s{2,}/) : [];
      const kids: Node[] = [];
      if (lr && rest.length) kids.push(el('i', 'ch l'));
      rest.forEach((p) => {
        if (/^[#-]{2,}$/.test(p)) { const pp = el('span', 'pips'); for (const ch of p) pp.appendChild(el('i', ch === '#' ? 'on' : '')); kids.push(pp); }
        else kids.push(el('span', '', p));
      });
      if (lr && rest.length) kids.push(el('i', 'ch r'));
      val.replaceChildren(...kids);
      val.style.display = rest.length ? '' : 'none';
    });
    if (m.sel !== this.lastSel) { this.lastSel = m.sel; this.itemEls[m.sel]?.scrollIntoView({ block: 'nearest' }); }

    // the card
    if (card) this.fill(card, screen);
    this.press.textContent = screen === 'title' ? m.title === 'BOSS PRACTICE' ? 'BOSS PRACTICE' : (f.device === 'touch' ? 'TAP TO START' : XBOX ? 'PRESS A' : 'PRESS START') : '';

    // the strip along the bottom
    this.footInfo.textContent = f.info;
    const keys: [string, string][] = screen === 'title' ? [] : f.device === 'touch' ? [['', 'TAP TO CHOOSE']]
      : screen === 'cutscene' ? (f.device === 'pad' ? [['A', 'NEXT'], ['B', 'SKIP']] : [['ENTER', 'NEXT'], ['ESC', 'SKIP']])
      : f.device === 'pad' ? [['A', 'SELECT'], ...(m.o.back ? [['B', 'BACK'] as [string, string]] : [])] : [['ENTER', 'SELECT'], ...(m.o.back ? [['ESC', 'BACK'] as [string, string]] : [])];
    this.footKeys.replaceChildren(...keys.map(([k, t]) => { const s = el('span'); if (k) s.appendChild(el('b', '', k)); s.appendChild(document.createTextNode(t)); return s; }));

    // where the pointer finds each item, in the game's own picture coordinates
    const hr = f.hud.getBoundingClientRect(), sx = f.gw / hr.width, sy = f.gh / hr.height;
    const box = this.items.getBoundingClientRect(), whole = this.stage.getBoundingClientRect();
    m.rects = this.itemEls.map((d, i) => {
      let r = d.getBoundingClientRect();
      const it = m.items[i], val = d.children[3] as HTMLElement;
      // a value with arrows either side: a click on its left half steps down, on its right half up
      let mid: number | undefined;
      if (it.left && it.right && !it.act && val.style.display !== 'none') { const vr = val.getBoundingClientRect(); mid = (vr.left + vr.width / 2 - hr.left) * sx; }
      if (screen === 'title' || screen === 'cutscene') r = whole;
      else if (screen !== 'main' && (r.bottom < box.top + 2 || r.top > box.bottom - 2)) return { x: -9999, y: -9999, w: 0, h: 0 }; // scrolled out of the list
      return { x: (r.left - hr.left) * sx, y: (r.top - hr.top) * sy, w: r.width * sx, h: r.height * sy, mid };
    });
  }

  private line(s: string, c?: string): HTMLElement {
    const parts = s.trim() === '' ? [''] : s.replace(/^\s+/, '').split(/\s{3,}/);
    const d = el('div', 'ln' + (parts.length === 2 ? ' two' : '') + (c === CAP ? ' cap' : ''));
    if (c) d.style.color = c;
    for (const p of parts) d.appendChild(el('span', '', p));
    return d;
  }

  private fill(c: Card, screen: Screen): void {
    const key = c.art ?? '';
    if (key !== this.picKey) {
      this.picKey = key;
      this.picImg.classList.remove('ok');
      if (c.art) { const a = ART[c.art]; this.pic.style.aspectRatio = `${a.w} / ${a.h}`; this.picImg.src = a.src; this.pic.classList.add('show'); }
      else { this.pic.classList.remove('show'); this.picImg.removeAttribute('src'); }
    }
    // a small picture is never blown up past about three times its size: the card narrows instead
    if (c.art) { const a = ART[c.art]; this.pic.style.maxWidth = a.small ? `min(100%, ${Math.round(a.w * 2.6)}px)` : ''; this.pic.style.alignSelf = 'center'; this.pic.style.width = '100%'; }
    void screen;
    if (c.portrait) { const src = ART[c.portrait].src; if (this.cportImg.getAttribute('src') !== src) this.cportImg.src = src; this.cport.classList.add('show'); } else this.cport.classList.remove('show');
    this.picCap.textContent = c.note ?? ''; this.picCap.style.display = c.note && c.art ? '' : 'none';
    this.chd.textContent = c.heading ?? ''; this.chd.style.display = c.heading ? '' : 'none';
    this.csb.textContent = c.sub ?? ''; this.csb.style.display = c.sub ? '' : 'none'; this.csb.style.color = c.subCol ?? '';
    this.rows.replaceChildren(...(c.rows ?? []).map(([k, v]) => { const r = el('div', 'row'); r.append(el('span', '', k), el('b', '', v)); return r; }));
    this.rows.style.display = c.rows?.length ? '' : 'none';
    this.cth.textContent = c.textHead ?? ''; this.cth.style.display = c.textHead ? '' : 'none';
    this.ctx.replaceChildren(...(c.text ?? []).map((t) => el('div', '', t || ' ')));
    this.ctx.style.display = c.text?.length ? '' : 'none';
    this.cnote.textContent = !c.art && c.note ? c.note : ''; this.cnote.style.display = !c.art && c.note ? '' : 'none';
    if (c.medal) {
      const mk = MEDAL_ART[c.medal];
      this.medal.classList.add('show'); this.medal.classList.toggle('noimg', !mk);
      if (mk && this.medalImg.getAttribute('src') !== ART[mk].src) { this.medal.classList.remove('noimg'); this.medalImg.src = ART[mk].src; }
      this.medalLtr.textContent = c.medal; this.medalNote.textContent = c.medalNote ?? '';
    } else this.medal.classList.remove('show');
    if (c.radio) {
      this.radio.classList.add('show');
      const src = ART[c.radio.art].src; if (this.radioImg.getAttribute('src') !== src) this.radioImg.src = src;
      this.radioWho.textContent = c.radio.name; this.radioTxt.textContent = c.radio.text;
    } else this.radio.classList.remove('show');
    // an optional voice line: played once when its frame comes up, stopped when the frame goes
    if ((c.audio ?? '') !== this.voiceSrc) { this.stopVoice(); if (c.audio) { this.voiceSrc = c.audio; try { this.voice = new Audio(c.audio); void this.voice.play().catch(() => { /* no sound is not an error */ }); } catch { /* ignore */ } } }
  }
  private stopVoice(): void { if (this.voice) { try { this.voice.pause(); } catch { /* ignore */ } } this.voice = null; this.voiceSrc = ''; }
}
