// Classic 5x7 bitmap font, column-major with the top row in bit 0.
// Covers ASCII 32..95; lower case is drawn as upper case.
const F = '0000000000' + '00005F0000' + '0007000700' + '147F147F14' + '242A7F2A12' + '2313086462' + '3649552250' + '0005030000' +
  '001C224100' + '0041221C00' + '14083E0814' + '08083E0808' + '0050300000' + '0808080808' + '0060600000' + '2010080402' +
  '3E5149453E' + '00427F4000' + '4261514946' + '2141454B31' + '1814127F10' + '2745454539' + '3C4A494930' + '0171090503' +
  '3649494936' + '064949291E' + '0036360000' + '0056360000' + '0814224100' + '1414141414' + '0041221408' + '0201510906' +
  '324979413E' + '7E1111117E' + '7F49494936' + '3E41414122' + '7F4141221C' + '7F49494941' + '7F09090901' + '3E4149497A' +
  '7F0808087F' + '00417F4100' + '2040413F01' + '7F08142241' + '7F40404040' + '7F020C027F' + '7F0408107F' + '3E4141413E' +
  '7F09090906' + '3E4151215E' + '7F09192946' + '4649494931' + '01017F0101' + '3F4040403F' + '1F2040201F' + '3F4038403F' +
  '6314081463' + '0708700807' + '6151494543' + '007F414100' + '0204081020' + '0041417F00' + '0402010204' + '4040404040';

const cols = new Uint8Array(F.length / 2);
for (let i = 0; i < cols.length; i++) cols[i] = parseInt(F.substr(i * 2, 2), 16);

const atlases = new Map<string, HTMLCanvasElement>();

function atlas(colour: string): HTMLCanvasElement {
  let a = atlases.get(colour);
  if (a) return a;
  a = document.createElement('canvas');
  a.width = 64 * 6; a.height = 7;
  const g = a.getContext('2d')!;
  g.fillStyle = colour;
  for (let ch = 0; ch < 64; ch++) for (let c = 0; c < 5; c++) {
    const bits = cols[ch * 5 + c];
    for (let r = 0; r < 7; r++) if (bits & (1 << r)) g.fillRect(ch * 6 + c, r, 1, 1);
  }
  atlases.set(colour, a);
  return a;
}

export function textWidth(s: string, scale = 1): number { return s.length * 6 * scale - scale; }

// align: 0 left, 1 centre, 2 right. slant: the top three rows of each letter sit one pixel to the right (pixel italics).
export function drawText(g: CanvasRenderingContext2D, s: string, x: number, y: number, colour: string, align = 0, scale = 1, shadow: string | null = '#081525', slant = false): void {
  s = s.toUpperCase();
  const w = textWidth(s, scale);
  if (g.canvas.id === 'hud' && s.length) {
    g.save();
    g.font = 'italic 800 ' + ((slant ? 10.2 : 9.5) * scale) + 'px Flight, Palax, sans-serif';
    g.textBaseline = 'middle';
    g.textAlign = align === 1 ? 'center' : align === 2 ? 'right' : 'left';
    g.fillStyle = colour;
    if (shadow) { g.shadowColor = shadow; g.shadowBlur = 3; g.shadowOffsetY = scale; }
    g.fillText(s, x, y + scale * 3.7, w + scale);
    g.restore(); return;
  }
  let px = Math.round(align === 1 ? x - w / 2 : align === 2 ? x - w : x);
  y = Math.round(y);
  const pass = (col: string, ox: number, oy: number) => {
    const a = atlas(col);
    let cx = px + ox;
    for (let i = 0; i < s.length; i++) {
      let code = s.charCodeAt(i) - 32;
      if (code < 0 || code > 63) code = 31; // '?'
      if (code !== 0 && slant) { g.drawImage(a, code * 6, 0, 5, 3, cx + scale, y + oy, 5 * scale, 3 * scale); g.drawImage(a, code * 6, 3, 5, 4, cx, y + oy + 3 * scale, 5 * scale, 4 * scale); }
      else if (code !== 0) g.drawImage(a, code * 6, 0, 5, 7, cx, y + oy, 5 * scale, 7 * scale);
      cx += 6 * scale;
    }
  };
  if (shadow) pass(shadow, scale, scale);
  pass(colour, 0, 0);
}
