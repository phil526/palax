// 0.29: the room the picture and the menus may fill. A television can cut off the edges of what it is sent
// (overscan), so SCREEN EDGE in Settings leaves a share of the window empty on every side.
export const fit = { margin: 0 }; // 0 to 0.08 of the window, at each edge
export function room(): { w: number; h: number } {
  const k = 1 - 2 * fit.margin;
  return { w: window.innerWidth * k, h: window.innerHeight * k };
}
