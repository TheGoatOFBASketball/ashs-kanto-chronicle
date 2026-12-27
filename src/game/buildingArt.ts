import type { BuildingDef } from './types';
import { penOf, type Pen } from './tileSheet';
import { disc } from './tilesetShared';
import { mixColor } from './tiles';

/**
 * BUILDING ART
 * Facades are painted at native pixel size (16 px per cell), cut into 8x8 hardware
 * tiles and stored in the map's secondary tileset. Roof eaves are painted into a
 * separate 16 px strip that goes on the overlay layer one row above the building,
 * so sprites walking behind a building pass under its roof edge.
 */

const CELL = 16;

export interface Theme {
  roof: string;
  roofDark: string;
  roofLight: string;
  wall: string;
  wallShade: string;
  trim: string;
  trimDark: string;
  door: string;
  doorDark: string;
  glass: string;
  glassLight: string;
  emblem: string;
}

export const THEMES: Record<string, Theme> = {
  house: {
    roof: '#d85a4a', roofDark: '#a43a38', roofLight: '#f27d64', wall: '#f4e8d1', wallShade: '#dcc8a6',
    trim: '#8a5a3a', trimDark: '#5f3b25', door: '#9a5b38', doorDark: '#6f3e26', glass: '#8ed7ef', glassLight: '#d6f5ff', emblem: '#ffd166',
  },
  lab: {
    roof: '#3f9e9a', roofDark: '#286f70', roofLight: '#6bc9c1', wall: '#f3f0e4', wallShade: '#d5cfbe',
    trim: '#3f5b7a', trimDark: '#283c52', door: '#3f6b9e', doorDark: '#294a72', glass: '#8edcf2', glassLight: '#d9f7ff', emblem: '#ffd166',
  },
  rest: {
    roof: '#ea7b9e', roofDark: '#b64a72', roofLight: '#ffa4c0', wall: '#fff3e3', wallShade: '#e8d4bd',
    trim: '#8a4d5c', trimDark: '#5d303c', door: '#b35b6e', doorDark: '#7e3b4b', glass: '#a8e4f2', glassLight: '#e4fbff', emblem: '#ff6b8b',
  },
  shop: {
    roof: '#4c82d9', roofDark: '#2c56a3', roofLight: '#7eaef5', wall: '#f4ead6', wallShade: '#d8c6a4',
    trim: '#6b4a2e', trimDark: '#46301d', door: '#7b5232', doorDark: '#553620', glass: '#ffd98a', glassLight: '#fff3c9', emblem: '#ffd166',
  },
  elder: {
    roof: '#c9813f', roofDark: '#925626', roofLight: '#e7a45f', wall: '#f1e2c4', wallShade: '#d4c09b',
    trim: '#6e4626', trimDark: '#4a2d17', door: '#7a4d2c', doorDark: '#55331b', glass: '#ffdc8f', glassLight: '#fff2c7', emblem: '#8fbf5a',
  },
  spire: {
    roof: '#5a3fa8', roofDark: '#33245f', roofLight: '#896cd8', wall: '#ece4d2', wallShade: '#cbc0a9',
    trim: '#d4a93f', trimDark: '#8a6a24', door: '#3a2b70', doorDark: '#241a4a', glass: '#85d7ef', glassLight: '#d9f7ff', emblem: '#ffd166',
  },
  gym: {
    roof: '#4f78c8', roofDark: '#34549a', roofLight: '#82a8f0', wall: '#f1ebdc', wallShade: '#cfc5ae',
    trim: '#6a5a3a', trimDark: '#453a24', door: '#8a5a2a', doorDark: '#5e3a18', glass: '#ffe08a', glassLight: '#fff6d0', emblem: '#ffd166',
  },
  ship: {
    roof: '#3a5a9a', roofDark: '#26406e', roofLight: '#6a8ac8', wall: '#f6f2e8', wallShade: '#d4ccb8',
    trim: '#c8a030', trimDark: '#7a5e1c', door: '#3a5a9a', doorDark: '#26406e', glass: '#8edcf2', glassLight: '#d9f7ff', emblem: '#ffd166',
  },
};

export function chimneyLayout(b: BuildingDef): { x: number; w: number; h: number } {
  const pw = b.w * CELL;
  const ph = b.h * CELL;
  const roofH = Math.round(ph * 0.48);
  const roofBottom = roofH - 4;
  const insetTop = Math.min(12, Math.round(pw * 0.14));
  const w = 8;
  const x = Math.max(insetTop + 6, b.style === 'house' || b.style === 'lab' ? pw - insetTop - 16 : Math.round(pw * 0.16));
  const h = Math.min(roofBottom - 2, Math.max(8, Math.round(roofH * 0.42)));
  return { x, w, h };
}

function drawWindowPx(g: Pen, cx: number, top: number, w: number, h: number, th: Theme): void {
  const x = cx - Math.floor(w / 2) - 1;
  g.rect(x, top - 1, w + 2, h + 2, th.trimDark);
  g.rect(cx - Math.floor(w / 2), top, w, h, th.glass);
  g.rect(cx - Math.floor(w / 2), top, w, Math.max(2, Math.floor(h * 0.3)), th.glassLight);
  g.rect(cx - 1, top, 2, h, th.trimDark);
  g.rect(cx - Math.floor(w / 2), top + Math.floor(h * 0.55), w, 2, th.trimDark);
  g.px(cx - Math.floor(w / 2) + 1, top + 1, '#ffffff');
  g.rect(x - 1, top + h + 1, w + 4, 2, th.trim);
  g.rect(x - 1, top + h + 3, w + 4, 1, th.trimDark);
  g.px(x + 1, top + h + 1, '#ff7a8a');
  g.px(cx, top + h + 1, '#ffd166');
  g.px(x + w, top + h + 1, '#ff9ac4');
}

function drawDoorPx(g: Pen, cx: number, ph: number, th: Theme, w: number, h: number): void {
  const x = cx - Math.floor(w / 2);
  const y = ph - h;
  g.rect(x - 2, y - 3, w + 4, h + 3, th.trimDark);
  g.rect(x - 2, y - 3, w + 4, 2, th.trim);
  g.rect(x, y, w, h, th.door);
  g.rect(x, y, w, 2, th.doorDark);
  g.rect(x + 1, y + 2, 1, h - 3, th.trim);
  g.rect(x + w - 2, y + 2, 1, h - 3, th.doorDark);
  const half = Math.floor(w / 2);
  const panelH = Math.max(4, Math.floor(h * 0.3));
  g.rect(x + 2, y + 4, half - 3, panelH, th.doorDark);
  g.rect(x + half + 1, y + 4, half - 3, panelH, th.doorDark);
  g.rect(x + 3, y + 5, Math.max(1, half - 5), panelH - 2, th.door);
  g.rect(x + half + 2, y + 5, Math.max(1, half - 5), panelH - 2, th.door);
  g.rect(x + half - 2, y + 5, 4, 5, th.trimDark);
  g.rect(x + half - 1, y + 6, 2, 3, th.glass);
  g.px(x + w - 4, y + Math.floor(h * 0.6), th.emblem);
  g.rect(x - 3, ph - 2, w + 6, 2, th.trimDark);
  g.rect(x - 2, ph - 2, w + 4, 1, mixColor(th.trim, '#ffffff', 0.3));
}

function emblemBase(g: Pen, cx: number, cy: number, th: Theme): void {
  disc(g, cx, cy, 6, th.trimDark);
  disc(g, cx, cy, 5, '#fff6df');
}

function drawHeartEmblem(g: Pen, cx: number, cy: number, th: Theme): void {
  emblemBase(g, cx, cy, th);
  g.rect(cx - 4, cy - 2, 3, 2, '#ff5c7c');
  g.rect(cx + 1, cy - 2, 3, 2, '#ff5c7c');
  g.rect(cx - 4, cy, 8, 2, '#ff5c7c');
  g.rect(cx - 3, cy + 2, 6, 1, '#ff5c7c');
  g.rect(cx - 1, cy + 3, 3, 1, '#ff5c7c');
  g.px(cx - 3, cy - 1, '#ffc2d2');
}

function drawLeafEmblem(g: Pen, cx: number, cy: number, th: Theme): void {
  emblemBase(g, cx, cy, th);
  g.rect(cx - 1, cy - 4, 2, 8, '#3f8f52');
  g.rect(cx - 4, cy - 2, 3, 4, '#6fc36d');
  g.rect(cx + 1, cy - 2, 3, 4, '#6fc36d');
  g.rect(cx - 4, cy + 1, 3, 2, '#58ad60');
  g.rect(cx + 1, cy + 1, 3, 2, '#58ad60');
  g.px(cx - 3, cy - 1, '#a8e6a0');
}

function drawCoinEmblem(g: Pen, cx: number, cy: number, th: Theme): void {
  emblemBase(g, cx, cy, th);
  disc(g, cx, cy, 4, '#ffd166');
  disc(g, cx, cy, 2, '#fff3bd');
  g.rect(cx - 1, cy - 3, 2, 6, '#b9842f');
  g.rect(cx - 3, cy - 1, 6, 2, '#b9842f');
}

function drawGymEmblem(g: Pen, cx: number, cy: number, th: Theme): void {
  emblemBase(g, cx, cy, th);
  g.rect(cx - 1, cy - 4, 2, 8, '#e85a4a');
  g.rect(cx - 4, cy - 1, 8, 2, '#e85a4a');
  g.rect(cx - 2, cy - 2, 4, 4, '#ffd166');
  g.rect(cx - 1, cy - 1, 2, 2, '#e85a4a');
}

function drawAnchorEmblem(g: Pen, cx: number, cy: number, th: Theme): void {
  emblemBase(g, cx, cy, th);
  g.rect(cx - 1, cy - 4, 2, 7, '#3a5a9a');
  g.rect(cx - 3, cy - 2, 6, 2, '#3a5a9a');
  g.rect(cx - 3, cy + 2, 2, 2, '#3a5a9a');
  g.rect(cx + 1, cy + 2, 2, 2, '#3a5a9a');
  g.rect(cx - 2, cy - 4, 4, 1, '#3a5a9a');
}

function drawAtticWindow(g: Pen, cx: number, cy: number, th: Theme): void {
  disc(g, cx, cy, 6, th.trimDark);
  disc(g, cx, cy, 5, '#ffe39a');
  g.rect(cx - 1, cy - 5, 2, 10, th.trimDark);
  g.rect(cx - 5, cy - 1, 10, 2, th.trimDark);
  g.rect(cx - 3, cy - 3, 2, 2, '#fff8e0');
}

export function paintHousePixels(g: Pen, b: BuildingDef, th: Theme): void {
  const pw = b.w * CELL;
  const ph = b.h * CELL;
  const roofH = Math.round(ph * 0.48);
  const wallY = roofH;
  const wallH = ph - wallY;
  const roofBottom = roofH - 4;
  const insetTop = Math.min(12, Math.round(pw * 0.14));
  const doorCol = b.door.x - b.x;
  const doorCx = doorCol * CELL + 8;

  // Roof: trapezoid with its ridge at the top.
  for (let y = 0; y < roofBottom; y += 1) {
    const t = y / Math.max(1, roofBottom - 1);
    const inset = Math.round(insetTop + (3 - insetTop) * t);
    let c = th.roof;
    if (y <= 1) c = th.roofLight;
    else if (y >= roofBottom - 3) c = th.roofDark;
    g.rect(inset, y, pw - inset * 2, 1, c);
  }
  g.rect(insetTop + 2, 1, pw - insetTop * 2 - 4, 1, '#fff1df');
  for (let y = 5; y < roofBottom - 4; y += 5) {
    const t = y / Math.max(1, roofBottom - 1);
    const inset = Math.round(insetTop + (3 - insetTop) * t);
    const off = ((y - 5) / 5) % 2 === 0 ? 0 : 3;
    for (let x = inset + 3 + off; x < pw - inset - 4; x += 6) g.rect(x, y, 3, 1, th.roofDark);
  }

  // Chimney.
  const ch = chimneyLayout(b);
  g.rect(ch.x, 0, ch.w, ch.h, th.trimDark);
  g.rect(ch.x + 1, 1, ch.w - 2, ch.h - 1, th.trim);
  g.rect(ch.x + 1, 1, 2, ch.h - 2, mixColor(th.trim, '#fff7e8', 0.35));
  g.rect(ch.x + ch.w - 3, 1, 2, ch.h - 2, mixColor(th.trim, '#241812', 0.3));
  g.rect(ch.x - 1, 0, ch.w + 2, 2, th.trimDark);
  g.rect(ch.x, 0, ch.w, 1, th.trim);

  // Eave board and gutter.
  g.rect(1, roofBottom, pw - 2, 2, th.roofDark);
  g.rect(1, roofBottom + 1, pw - 2, 1, th.trimDark);
  g.rect(2, wallY - 1, pw - 4, 1, th.trimDark);

  // Walls, shade bands and stone foundation.
  g.rect(4, wallY, pw - 8, wallH, th.trimDark);
  g.rect(5, wallY, pw - 10, wallH, th.wall);
  g.rect(5, wallY, pw - 10, 1, mixColor(th.wall, '#ffffff', 0.5));
  g.rect(5, wallY + 1, 1, wallH - 1, th.wallShade);
  g.rect(pw - 6, wallY + 1, 1, wallH - 1, th.wallShade);
  g.rect(5, ph - 8, pw - 10, 4, th.wallShade);
  g.rect(4, ph - 4, pw - 8, 4, th.trimDark);
  const blockA = mixColor(th.wallShade, '#fff7e6', 0.35);
  const blockB = mixColor(th.wallShade, '#5a4a3a', 0.14);
  for (let x = 6; x < pw - 8; x += 8) g.rect(x, ph - 3, 6, 2, ((x - 6) / 8) % 2 === 0 ? blockA : blockB);

  // Shop awning above the door.
  if (b.style === 'shop') {
    const aw = 26;
    const ax = doorCx - 13;
    const ay = wallY + 1;
    for (let i = 0; i < aw; i += 2) g.rect(ax + i, ay, 2, 5, (i / 2) % 2 === 0 ? '#3f74c9' : '#fff6e2');
    g.rect(ax - 1, ay - 1, aw + 2, 1, th.trimDark);
    g.rect(ax, ay + 5, aw, 1, th.trimDark);
    for (let i = 0; i < aw; i += 4) g.rect(ax + i + 1, ay + 6, 2, 1, (i / 4) % 2 === 0 ? '#2c56a3' : '#e4d6bf');
  }

  // Roof emblems.
  const embX = Math.round(pw / 2);
  const embY = Math.round(roofBottom * 0.5);
  if (b.style === 'rest') drawHeartEmblem(g, embX, embY, th);
  else if (b.style === 'elder') drawLeafEmblem(g, embX, embY, th);
  else if (b.style === 'shop') drawCoinEmblem(g, embX, embY, th);
  else if (b.style === 'gym') drawGymEmblem(g, embX, embY, th);
  else if (b.style === 'ship') drawAnchorEmblem(g, embX, embY, th);
  else if (b.style === 'house') drawAtticWindow(g, embX, embY, th);

  // Lab dome, antenna and porthole.
  if (b.style === 'lab') {
    const cx = Math.round(pw / 2);
    const domeCy = Math.round(roofH * 0.64);
    g.rect(cx - 1, 2, 2, domeCy - 6, th.trimDark);
    g.rect(cx - 2, 1, 4, 3, th.emblem);
    g.px(cx - 1, 1, '#fff6d6');
    disc(g, cx, domeCy, 7, th.trimDark);
    disc(g, cx, domeCy, 6, th.roofLight);
    disc(g, cx, domeCy, 4, th.glass);
    g.rect(cx - 3, domeCy - 3, 2, 2, th.glassLight);
    g.rect(cx - 1, domeCy - 6, 2, 12, th.trimDark);
    g.rect(cx - 6, domeCy - 1, 12, 2, th.trimDark);
    g.rect(cx - 5, domeCy + 6, 10, 2, th.trim);
  }

  // Windows in the outer cells, with room left on both sides of the door.
  const cols: number[] = [];
  for (let i = 0; i < b.w; i += 1) {
    if (i === doorCol || Math.abs(i - doorCol) === 1) continue;
    if (cols.some((c) => Math.abs(c - i) < 2)) continue;
    cols.push(i);
  }
  const winH = Math.max(7, Math.min(10, wallH - 17));
  const winTop = wallY + 5 + (b.style === 'shop' ? 1 : 0);
  for (const col of cols) drawWindowPx(g, col * CELL + 8, winTop, 10, winH, th);

  // Door.
  const doorH = Math.max(14, Math.min(24, wallH - 6));
  drawDoorPx(g, doorCx, ph, th, 14, doorH);
}

export function paintSpirePixels(g: Pen, b: BuildingDef, th: Theme): void {
  const pw = b.w * CELL;
  const ph = b.h * CELL;
  const cx = (b.door.x - b.x) * CELL + 8;
  const roofTop = 9;
  const roofBot = 37;

  // Steep purple roof.
  for (let y = roofTop; y < roofBot; y += 1) {
    const t = (y - roofTop) / (roofBot - roofTop - 1);
    const inset = Math.round(32 + (4 - 32) * t);
    const c = y < roofTop + 3 ? th.roofLight : y >= roofBot - 3 ? th.roofDark : th.roof;
    g.rect(inset, y, pw - inset * 2, 1, c);
  }
  for (let y = roofTop + 5; y < roofBot - 5; y += 5) {
    const t = (y - roofTop) / (roofBot - roofTop - 1);
    const inset = Math.round(32 + (4 - 32) * t);
    const off = ((y - roofTop) / 5) % 2 === 0 ? 2 : 5;
    for (let x = inset + off; x < pw - inset - 3; x += 7) g.rect(x, y, 3, 1, th.roofDark);
  }

  // Tower and beacon light.
  g.rect(cx - 9, 2, 18, 22, '#241b52');
  g.rect(cx - 7, 4, 14, 20, '#46348c');
  g.rect(cx - 7, 4, 2, 20, th.trim);
  g.rect(cx + 5, 4, 2, 20, th.trim);
  g.rect(cx - 10, 0, 20, 3, th.trimDark);
  for (let x = cx - 10; x < cx + 10; x += 5) g.rect(x, 0, 3, 1, th.trim);
  g.rect(cx - 11, 21, 22, 3, th.trim);
  g.rect(cx - 11, 21, 22, 1, '#ffe9a8');
  for (const [dx, dy] of [[10, 0], [-10, 0], [0, 10], [0, -10], [7, 7], [-7, 7], [7, -7], [-7, -7]]) {
    g.rect(cx + dx - 1, 12 + dy - 1, 2, 2, '#ffd166');
  }
  disc(g, cx, 12, 7, '#8a6a24');
  disc(g, cx, 12, 6, '#ffd166');
  disc(g, cx, 12, 4, '#ffe9a8');
  g.rect(cx - 2, 11, 2, 2, '#fff6d6');
  g.rect(cx - 1, 13, 3, 1, '#ffb347');

  // Eaves and shadow band.
  g.rect(2, roofBot, pw - 4, 3, th.trimDark);
  g.rect(2, roofBot, pw - 4, 1, th.trim);
  g.rect(4, roofBot + 3, pw - 8, 2, th.roofDark);

  // Walls and foundation.
  const wallTop = roofBot + 5;
  g.rect(7, wallTop, pw - 14, ph - wallTop - 4, th.trimDark);
  g.rect(9, wallTop + 1, pw - 18, ph - wallTop - 6, '#ece4d2');
  g.rect(9, wallTop + 1, pw - 18, 2, '#fff8e8');
  g.rect(9, ph - 16, pw - 18, 10, '#c9beaa');
  for (let x = 11; x < pw - 12; x += 12) g.rect(x, ph - 15, 10, 8, ((x - 11) / 12) % 2 === 0 ? '#d4c9b4' : '#beb39d');
  g.rect(5, ph - 6, pw - 10, 6, '#4a4268');
  g.rect(5, ph - 6, pw - 10, 1, '#8981a8');

  // Gold-capped columns.
  for (const colX of [9, pw - 15]) {
    g.rect(colX, wallTop - 2, 6, ph - wallTop - 4, '#b9ae99');
    g.rect(colX + 1, wallTop, 2, ph - wallTop - 8, '#fff6e3');
    g.rect(colX + 4, wallTop, 1, ph - wallTop - 8, '#d3c8b3');
    g.rect(colX - 1, wallTop - 3, 8, 2, th.trim);
    g.rect(colX - 1, wallTop - 3, 8, 1, '#ffe9a8');
    g.rect(colX - 1, ph - 8, 8, 2, th.trim);
  }

  // Crystal-lit windows.
  for (const wx of [cx - 38, cx + 28]) {
    const wy = ph - 34;
    g.rect(wx - 2, wy - 1, 14, 18, th.trimDark);
    g.rect(wx, wy, 10, 16, '#4f7fc9');
    g.rect(wx, wy, 10, 4, '#75d4f0');
    g.rect(wx + 2, wy + 5, 3, 4, '#a5e9ff');
    g.rect(wx + 4, wy, 2, 16, th.trimDark);
    g.rect(wx, wy + 8, 10, 2, th.trimDark);
    g.rect(wx - 2, wy + 16, 14, 2, th.trim);
  }

  // Arched double door.
  const dW = 18;
  const dH = 26;
  const dx = cx - 9;
  const dy = ph - 6 - dH;
  for (let yy = 0; yy <= 9; yy += 1) {
    const half = Math.round(Math.sqrt(Math.max(0, 13 * 13 - yy * yy)));
    g.rect(cx - half, dy - yy, half * 2 + 1, 1, th.trimDark);
  }
  for (let yy = 0; yy <= 8; yy += 1) {
    const half = Math.round(Math.sqrt(Math.max(0, 11 * 11 - yy * yy)));
    g.rect(cx - half, dy - yy, half * 2 + 1, 1, th.trim);
  }
  for (let yy = 0; yy <= 7; yy += 1) {
    const half = Math.round(Math.sqrt(Math.max(0, 9 * 9 - yy * yy)));
    g.rect(cx - half, dy - yy, half * 2 + 1, 1, th.door);
  }
  g.rect(dx - 4, dy, 26, dH + 2, th.trimDark);
  g.rect(dx - 3, dy, 24, dH + 1, th.trim);
  g.rect(dx, dy, dW, dH, th.door);
  g.rect(cx - 1, dy - 7, 2, dH + 7, th.doorDark);
  g.rect(dx + 2, dy + 2, 4, dH - 5, '#2e2260');
  g.rect(dx + dW - 6, dy + 2, 4, dH - 5, '#2e2260');
  g.rect(dx + 3, dy + 3, 2, dH - 7, '#4a3a86');
  g.rect(dx + dW - 5, dy + 3, 2, dH - 7, '#4a3a86');
  g.rect(dx, dy + 9, dW, 1, th.trim);
  g.rect(cx - 7, dy + 1, 5, 4, th.glass);
  g.rect(cx + 2, dy + 1, 5, 4, th.glass);
  g.rect(cx - 6, dy + 2, 2, 2, th.glassLight);
  g.rect(cx + 3, dy + 2, 2, 2, th.glassLight);
  g.px(cx - 6, dy + 12, th.emblem);
  g.px(cx + 5, dy + 12, th.emblem);
  g.rect(dx - 4, ph - 6, dW + 8, 3, '#3a3460');
  g.rect(dx - 4, ph - 6, dW + 8, 1, '#8981a8');
}

export function paintBuildingArt(ctx: CanvasRenderingContext2D, b: BuildingDef): void {
  const th = THEMES[b.style] ?? THEMES.house;
  const g = penOf(ctx);
  if (b.style === 'spire') paintSpirePixels(g, b, th);
  else paintHousePixels(g, b, th);
}

/** Roof cap strip: rows 0-8 are transparent, rows 9-15 hold the eave overhang + shadow. */
export function paintEaveStrip(ctx: CanvasRenderingContext2D, pw: number, b: BuildingDef): void {
  const th = THEMES[b.style] ?? THEMES.house;
  const g = penOf(ctx);
  const insetTop = b.style === 'spire' ? 32 : Math.min(12, Math.round(pw * 0.14));
  const ins = (d: number): number => Math.max(2, insetTop + d);
  g.rect(ins(4), 9, pw - ins(4) * 2, 1, th.roofLight);
  g.rect(ins(3), 10, pw - ins(3) * 2, 1, th.roofLight);
  g.rect(ins(2), 11, pw - ins(2) * 2, 1, th.roof);
  g.rect(ins(1), 12, pw - ins(1) * 2, 1, th.roof);
  for (let x = ins(1) + 3; x < pw - ins(1) - 3; x += 7) g.rect(x, 12, 3, 1, th.roofDark);
  g.rect(ins(0), 13, pw - ins(0) * 2, 1, th.roofDark);
  g.rect(ins(0) - 1, 14, pw - (ins(0) - 1) * 2, 1, th.roofDark);
  g.rect(ins(0) - 1, 15, pw - (ins(0) - 1) * 2, 1, 'rgba(18, 14, 40, 0.30)');
}
