import * as THREE from 'three';

// The top half unwraps the wing along its chord. The bottom half wraps the
// fuselage from nose to tail. Paint sits underneath these maintenance details.
let atlas: THREE.CanvasTexture | undefined;
export function livery() {
  if (atlas) return atlas;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const ink = '#13233a',
    rim = '#f6fbff',
    vermilion = '#ff510f',
    metal = '#66809a';
  function line(points: number[], color: string, width: number, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.stroke();
  }
  function plate(x: number, y: number, w: number, h: number, c: string, opacity = 1, r = 0) {
    ctx.globalAlpha = opacity;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }
  function seam(...p: number[]) {
    line(p, ink, 9, 0.09);
    line(
      p.map((v) => v + 2),
      rim,
      3,
      0.8,
    );
    line(p, ink, 2.6, 0.76);
  }
  function hatch(x: number, y: number, w: number, h: number) {
    plate(x - 2, y - 2, w + 4, h + 5, ink, 0.62, 8);
    plate(x, y, w, h, rim, 0.86, 6);
    plate(x + 1, y + 1, w - 2, h - 3, metal, 0.25, 5);
    for (const a of [x + 5, x + w - 9]) for (const b of [y + 5, y + h - 9]) plate(a, b, 4, 4, ink, 0.85, 2);
  }
  function vent(x: number, y: number, w: number, h: number, count: number) {
    plate(x - 3, y - 3, w + 6, h + 6, metal, 0.9, 6);
    plate(x, y, w, h, ink, 1, 5);
    for (let i = 0; i < count; i++) {
      const row = y + 4 + (i * (h - 5)) / count;
      line([x + 4, row + 3, x + w - 4, row + 3], metal, 4);
      line([x + 4, row + 1, x + w - 4, row + 1], rim, 1.5, 0.7);
    }
  }
  function stencil(x: number, y: number, label: string, size: number) {
    ctx.globalAlpha = 0.9;
    ctx.font = '900 ' + size + 'px sans-serif';
    ctx.fillStyle = ink;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(-1, 1);
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }
  // Riveted wing skins, panel returns, hydraulic hinges and walk boundaries.
  plate(12, 6, 1000, 78, metal, 0.14);
  plate(185, 340, 387, 65, metal, 0.15);
  seam(0, 70, 252, 70, 292, 91, 760, 91, 791, 70, 1010, 70);
  seam(204, 5, 204, 250, 264, 312, 264, 500);
  seam(390, 0, 390, 128, 367, 150, 367, 265, 397, 296, 397, 500);
  seam(535, 0, 535, 144, 568, 177, 568, 335, 528, 376, 528, 510);
  seam(732, 7, 732, 228, 774, 272, 774, 506);
  seam(12, 363, 728, 363, 768, 334, 1012, 334);
  for (let i = 218; i < 901; i += 23) {
    plate(i, 352, 5, 5, ink, 0.65, 2);
    plate(i, 102, 4, 4, ink, 0.64, 2);
  }
  for (const x of [287, 427, 645, 806]) {
    plate(x, 388, 43, 78, ink, 0.8, 4);
    plate(x + 4, 392, 35, 68, metal, 1, 3);
    plate(x + 8, 396, 27, 26, rim, 0.82, 2);
    plate(x + 9, 442, 26, 8, ink);
  }
  hatch(411, 117, 83, 42);
  hatch(301, 231, 42, 57);
  vent(208, 118, 65, 107, 6);
  line([222, 260, 284, 321, 452, 321], ink, 9);
  line([290, 332, 450, 332], vermilion, 4);
  stencil(451, 310, 'NO STEP', 17);
  for (let i = 0; i < 4; i++) line([632 + i * 21, 287, 644 + i * 21, 235], ink, 9);
  line([834, 0, 834, 510], ink, 6);
  plate(888, 166, 90, 161, ink, 0.9, 9);
  plate(902, 185, 62, 112, '#9bebff', 1, 7);
  plate(914, 202, 38, 75, rim, 1, 6);
  // Longitudinal airframe bands and the engine service doors.
  ctx.translate(0, 512);
  for (const x of [159, 279, 391, 633, 745, 865]) seam(x, 4, x, 508);
  for (const y of [83, 156, 244, 319, 377, 465]) seam(5, y, 361, y, 400, y + 12, 624, y + 12, 663, y, 1019, y);
  for (const s of [0, 1]) {
    ctx.save();
    if (s) {
      ctx.translate(1024, 0);
      ctx.scale(-1, 1);
    }
    plate(313, 333, 65, 109, ink, 0.26, 9);
    hatch(398, 323, 54, 55);
    vent(404, 395, 44, 57, 5);
    line([353, 248, 353, 302, 382, 329, 382, 467], vermilion, 11);
    for (let i = 0; i < 12; i++) plate(389, 300 + i * 13, 4, 4, ink, 0.8, 2);
    ctx.restore();
  }
  atlas = new THREE.CanvasTexture(canvas);
  atlas.flipY = false;
  atlas.anisotropy = 4;
  return atlas;
}
