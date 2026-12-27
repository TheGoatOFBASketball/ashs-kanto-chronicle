/**
 * Shared canvas helpers for the 480x320 scene renderer (title, battle, ending)
 * and the small hashing / colour helpers used by the overworld tilesets.
 *
 * The overworld itself does not draw with these helpers: see world.ts,
 * tileSheet.ts, tilesetPrimary.ts and tilesetSecondary.ts for the tile engine.
 */

/** Logical size of the title / battle / ending scenes (drawn at 2x on a 960x640 canvas). */
export const VIEW_W = 480;
export const VIEW_H = 320;

export const hash = (x: number, y: number, salt = 0): number => {
  let n = (Math.imul(x + 17, 374761393) + Math.imul(y + 31, 668265263) + salt * 1442695041) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return (n ^ (n >>> 16)) >>> 0;
};

const hexToRgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};

export const mixColor = (a: string, b: string, t: number): string => {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const bl = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r}, ${g}, ${bl})`;
};

export function fill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
