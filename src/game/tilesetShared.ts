import type { Pen } from './tileSheet';
import { hash } from './tiles';

/** Shared pixel painters for 16x16 metatiles (2x2 hardware tiles). */

export const GRASS = '#7cc95b';

export interface Blob {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

export interface LeafPalette {
  o: string; // outline
  d: string; // shadow leaves
  m: string; // mid leaves
  l: string; // lit leaves
  h: string; // highlight
}

export const LEAF: LeafPalette = { o: '#1b4a34', d: '#236b44', m: '#2f8b4f', l: '#46b263', h: '#7ad98a' };
export const ROCK: LeafPalette = { o: '#4b5563', d: '#727c8c', m: '#8b95a5', l: '#bcc5d2', h: '#e9eff5' };

export function disc(g: Pen, cx: number, cy: number, r: number, color: string): void {
  for (let dy = -r; dy <= r; dy += 1) {
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)) + 0.35);
    g.rect(cx - half, cy + dy, half * 2 + 1, 1, color);
  }
}

export function paintGrassBase(g: Pen, seed: number): void {
  g.rect(0, 0, 16, 16, GRASS);
  for (let i = 0; i < 9; i += 1) {
    const x = hash(i, seed, 11) % 15;
    const y = hash(i, seed, 23) % 15;
    const c = ['#75c456', '#86d365', '#6fbd52'][hash(i, seed, 31) % 3];
    if (hash(i, seed, 41) % 2 === 0) g.rect(x, y, 2, 1, c);
    else g.px(x, y, c);
  }
  g.px(2 + (seed % 11), 12 - (seed % 3), '#63b04b');
  g.px(3 + (seed % 11), 11 - (seed % 3), '#63b04b');
}

export function paintDirtBase(g: Pen, seed: number): void {
  g.rect(0, 0, 16, 16, '#e6cf98');
  for (let i = 0; i < 8; i += 1) {
    const x = hash(i, seed, 51) % 14;
    const y = hash(i, seed, 61) % 15;
    if (i % 3 === 0) g.rect(x, y, 2, 1, '#f0deac');
    else if (i % 3 === 1) g.rect(x, y, 2, 1, '#d8c08a');
    else {
      g.px(x, y, '#c9ae78');
      g.px(x + 1, y, '#efdca9');
    }
  }
}

export function paintStoneBase(g: Pen, seed: number): void {
  g.rect(0, 0, 16, 16, '#a9a091');
  const tones = ['#d6cfc0', '#cfc7b7', '#d9d2c3', '#cbc3b2'];
  for (let py = 0; py < 2; py += 1) {
    for (let px = 0; px < 2; px += 1) {
      const ox = px * 8;
      const oy = py * 8;
      const tone = tones[(hash(px + seed, py, 17) + px + py) % tones.length];
      g.rect(ox, oy, 7, 7, tone);
      g.rect(ox, oy, 7, 1, '#e6e0d3');
      g.rect(ox, oy + 6, 7, 1, '#b7ae9d');
      g.rect(ox + 1, oy + 2, 2, 1, '#e0dacc');
      if (hash(px + seed, py, 29) % 3 === 0) g.rect(ox + 4, oy + 4, 2, 1, '#c0b7a6');
    }
  }
}

export function paintSandBase(g: Pen, seed: number): void {
  g.rect(0, 0, 16, 16, '#efdca4');
  for (let i = 0; i < 9; i += 1) {
    const x = hash(i, seed, 71) % 15;
    const y = hash(i, seed, 81) % 15;
    if (i % 3 === 0) g.rect(x, y, 2, 1, '#f8ecc4');
    else if (i % 3 === 1) g.px(x, y, '#dcc68c');
    else g.px(x, y, '#e2cd97');
  }
  if (seed % 3 === 0) {
    const x = 3 + (seed % 9);
    g.px(x, 11, '#fff4d3');
    g.px(x + 1, 11, '#d2a98a');
  }
}

/** Grass border on every side that does not touch another walkable surface. Mask bits: N=1 E=2 S=4 W=8 (open). */
export function carveEdges(g: Pen, mask: number, line: string): void {
  const N = !(mask & 1);
  const E = !(mask & 2);
  const S = !(mask & 4);
  const W = !(mask & 8);
  if (N) g.rect(0, 0, 16, 2, GRASS);
  if (S) g.rect(0, 14, 16, 2, GRASS);
  if (W) g.rect(0, 0, 2, 16, GRASS);
  if (E) g.rect(14, 0, 2, 16, GRASS);
  if (N && W) g.px(2, 2, GRASS);
  if (N && E) g.px(13, 2, GRASS);
  if (S && W) g.px(2, 13, GRASS);
  if (S && E) g.px(13, 13, GRASS);
  if (N) {
    g.rect(4, 2, 8, 1, line);
    g.px(3 + (mask % 3), 1, '#6fbd52');
    g.px(10, 0, '#86d365');
  }
  if (S) {
    g.rect(4, 13, 8, 1, line);
    g.px(5, 14, '#6fbd52');
    g.px(11 - (mask % 2), 15, '#86d365');
  }
  if (W) {
    g.rect(2, 4, 1, 8, line);
    g.px(1, 5 + (mask % 3), '#6fbd52');
    g.px(0, 11, '#86d365');
  }
  if (E) {
    g.rect(13, 4, 1, 8, line);
    g.px(14, 6 + (mask % 3), '#6fbd52');
    g.px(15, 12, '#86d365');
  }
}

export function paintWater(g: Pen, frame: number): void {
  g.rect(0, 0, 16, 16, '#3a98dd');
  const waves: Array<[number, number, number]> = frame === 0
    ? [[1, 3, 6], [9, 5, 4], [4, 9, 5], [11, 11, 4], [1, 13, 3]]
    : [[2, 4, 5], [10, 3, 4], [1, 10, 4], [8, 12, 6], [12, 8, 3]];
  for (const [x, y, w] of waves) {
    g.rect(x, y, w, 1, '#69c4f3');
    g.rect(x + 1, y + 1, Math.max(1, w - 3), 1, '#2f88cf');
  }
  const sx = frame === 0 ? 5 : 9;
  const sy = frame === 0 ? 7 : 6;
  g.rect(sx, sy, 3, 1, '#b9e9ff');
  g.px(sx + 2, sy, '#e8fbff');
}

/** Wooden bridge deck over water. Mask bits: N=1 (bridge above), S=4 (bridge below). */
export function paintBridge(g: Pen, mask: number): void {
  paintWater(g, mask & 1 ? 1 : 0);
  g.rect(0, 3, 16, 10, '#b9824f');
  g.rect(0, 3, 16, 1, '#d09a62');
  g.rect(0, 12, 16, 1, '#8f5f38');
  for (let x = 1; x < 16; x += 4) g.rect(x, 4, 1, 8, '#9b6b40');
  g.rect(0, 6, 7, 1, '#8f5f38');
  g.rect(9, 6, 7, 1, '#8f5f38');
  g.rect(4, 9, 8, 1, '#8f5f38');
  if (!(mask & 1)) {
    g.rect(0, 0, 16, 3, '#3f4b5f');
    g.rect(0, 0, 16, 1, '#7d8ea8');
    g.rect(0, 2, 16, 1, '#2f3949');
    g.rect(2, 0, 2, 4, '#2f3949');
    g.rect(11, 0, 2, 4, '#2f3949');
    g.rect(2, 0, 1, 3, '#8fa1bb');
    g.rect(11, 0, 1, 3, '#8fa1bb');
  }
  if (!(mask & 4)) {
    g.rect(0, 13, 16, 3, '#3f4b5f');
    g.rect(0, 13, 16, 1, '#2f3949');
    g.rect(0, 14, 16, 1, '#7d8ea8');
    g.rect(0, 15, 16, 1, '#2f3949');
    g.rect(2, 12, 2, 4, '#2f3949');
    g.rect(11, 12, 2, 4, '#2f3949');
  }
}

/** Foliage, bushes and rocks: union of ellipses filled with leaf shading and an outline. */
export function paintBlobs(
  g: Pen,
  blobs: Blob[],
  pal: LeafPalette,
  seed: number,
  opts: { openBottom?: boolean } = {},
): void {
  const inside: boolean[][] = Array.from({ length: 16 }, () => Array<boolean>(16).fill(false));
  for (const b of blobs) {
    for (let y = 0; y < 16; y += 1) {
      for (let x = 0; x < 16; x += 1) {
        const dx = (x + 0.5 - b.cx) / b.rx;
        const dy = (y + 0.5 - b.cy) / b.ry;
        if (dx * dx + dy * dy <= 1) inside[y][x] = true;
      }
    }
  }
  const main = blobs[0];
  const insideAt = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < 16 && y < 16 && inside[y][x];
  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      if (!inside[y][x]) continue;
      let edge = !insideAt(x - 1, y) || !insideAt(x + 1, y) || !insideAt(x, y - 1);
      if (!opts.openBottom) edge = edge || !insideAt(x, y + 1);
      if (edge) {
        g.px(x, y, pal.o);
        continue;
      }
      const diag = (x + 0.5 - main.cx) / main.rx + (y + 0.5 - main.cy) / main.ry;
      const n = hash(x + seed * 7, y + seed * 13, 19) % 12;
      let c = pal.m;
      if (diag < -0.25 && n < 8) c = pal.l;
      else if (diag > 0.35 && n < 9) c = pal.d;
      if (diag < 0.05 && n >= 10) c = pal.h;
      g.px(x, y, c);
    }
  }
}
