// 0.29: Microsoft Edge on an Xbox console.
// The browser there starts in "browsing controls": the controller moves a pointer, B goes back a page, and the
// page hears nothing from the pad until the player holds the Menu button and picks "Use game controls". The View
// button belongs to the browser too (held, it is full screen). This file knows whether the game is running
// there, tells the player what to do until the controller reaches the game, and keeps one press of B from
// throwing the game away. Nothing here has been tried on a console: it follows what is written about the
// browser, and it is a suggestion until someone has played it there.
const q = new URLSearchParams(location.search);
export const XBOX = /\bXbox\b/i.test(navigator.userAgent) || q.has('xbox');

const CSS = `
html.xbox #hud { cursor: default; }
#xbox-help { position: fixed; left: 50%; top: 4vh; transform: translateX(-50%); z-index: 20; pointer-events: none; display: none;
  max-width: 86vw; padding: 1.1vw 2vw; text-align: center; white-space: nowrap;
  background: rgba(9, 20, 43, .94); border: 1px solid #2587b8; border-left: .45vw solid #ff7a1f;
  font-family: 'Palax', 'Eurostile', 'Bank Gothic', 'Arial Narrow', 'Segoe UI', sans-serif; font-weight: 500; letter-spacing: .08em; color: #f6ecd4; }
#xbox-help.on { display: block; }
#xbox-help .a { font-size: 1.15vw; color: #8fa3bd; }
#xbox-help .b { font-size: 1.75vw; margin: .5vw 0; }
#xbox-help .b b { color: #36d9ff; font-weight: 700; }
#xbox-help .c { font-size: 1.15vw; color: #8fa3bd; }
#xbox-help.ready { border-left-color: #36d9ff; }
`;

export class XboxHelp {
  // ask: the controller has not reached the game. ready: it just has. off: nothing to say.
  state: 'off' | 'ask' | 'ready' = 'off';
  private el: HTMLElement | null = null;
  private t = 0; private padT = -99; private readyT = 0; private wentBack = false; private armed = false; private shown = '';

  constructor() {
    if (!XBOX) return;
    try {
      document.documentElement.classList.add('xbox');
      const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
      this.el = document.createElement('div'); this.el.id = 'xbox-help'; document.body.appendChild(this.el);
      this.state = 'ask';
    } catch { this.el = null; }
  }

  // Once the player has pressed something, one step back in the browser's history lands on this page again
  // (a browser only honours that after a real press). The game is paused and told; a second B does leave.
  arm(onBack: () => void): void {
    if (!XBOX || this.armed) return;
    this.armed = true;
    try {
      history.pushState({ palax: 1 }, '');
      window.addEventListener('popstate', () => {
        try { history.pushState({ palax: 1 }, ''); } catch { /* not allowed here */ }
        this.wentBack = true; this.state = 'ask'; onBack();
      });
    } catch { /* not allowed here */ }
  }

  // Each frame: was the controller heard, and did a mouse pointer move (on a console that is the controller
  // driving the browser's pointer).
  update(dt: number, pad: boolean, mouse: boolean): void {
    if (!this.el) return;
    this.t += dt;
    if (pad) {
      this.padT = this.t; this.wentBack = false;
      if (this.state === 'ask') { this.state = 'ready'; this.readyT = 7; }
    } else if (mouse && this.state !== 'ask' && this.t - this.padT > 3) this.state = 'ask';
    if (this.state === 'ready') { this.readyT -= dt; if (this.readyT <= 0) this.state = 'off'; }
    const key = this.state + (this.wentBack ? '!' : '');
    if (key === this.shown) return;
    this.shown = key;
    this.el.className = this.state === 'off' ? '' : this.state === 'ready' ? 'on ready' : 'on';
    if (this.state === 'ask') {
      this.el.innerHTML = `<div class="a">${this.wentBack ? 'B GOES BACK A PAGE WHILE THE BROWSER HAS THE CONTROLLER' : 'XBOX: THE CONTROLLER IS STILL DRIVING THE BROWSER'}</div>`
        + '<div class="b">HOLD THE <b>MENU</b> BUTTON, THEN CHOOSE <b>USE GAME CONTROLS</b></div>'
        + '<div class="c">HOLD THE VIEW BUTTON FOR FULL SCREEN</div>';
    } else if (this.state === 'ready') {
      this.el.innerHTML = '<div class="b"><b>CONTROLLER READY</b></div><div class="c">PAUSE: THE MENU BUTTON, OR CLICK BOTH STICKS TOGETHER</div>';
    }
  }
}

/**
 * Played from the Trocadero Arcade website (phil526.github.io): the main and pause menus then offer
 * BACK TO ARCADE, which opens the arcade's home page. Hidden on the Claude link and elsewhere
 * (add ?arcade to the address to show it anywhere).
 */
export const ARCADE = /^(phil526\.github\.io|(www\.)?trocaderoarcade\.com)$/.test(location.hostname) || new URLSearchParams(location.search).has('arcade');
export const ARCADE_URL = (/trocaderoarcade\.com$/.test(location.hostname) ? location.origin + '/' : 'https://www.trocaderoarcade.com/');
/** Leaves for the arcade's home page, a moment after the menu tick has started. */
export function goToArcade(): void { setTimeout(() => { location.href = ARCADE_URL; }, 200); }
