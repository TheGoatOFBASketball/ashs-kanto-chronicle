import type { SecondaryTilesetId } from './types';
import { addMetatile, TileSheet, type MetatileDef, type Pen } from './tileSheet';
import { ROCK, paintBlobs } from './tilesetShared';

/**
 * SECONDARY TILESET PIECES
 * The unique blocks of each map (signposts, lamps, logs, sparkling rocks, the
 * plaza fountain, plus that map's buildings) live in its own secondary sheet.
 */
export interface SecondaryPieces {
  sign: number;
  lampPost: number;
  lampHead: number;
  crystalRock: number;
  log: number;
}

function paintSign(g: Pen, theme: SecondaryTilesetId): void {
  let frame = '#5f3b25';
  let board = '#c99155';
  let hi = '#e7b97d';
  let ink = '#8f5f38';
  if (theme === 'meadow') { frame = '#3f6b6e'; board = '#e6c98f'; hi = '#fff0c8'; ink = '#8a5a3a'; }
  else if (theme === 'trail') { frame = '#4a6b2f'; board = '#d9b271'; hi = '#f4d99c'; ink = '#6b4a2a'; }
  else if (theme === 'water') { frame = '#2f3d5c'; board = '#8fa3c9'; hi = '#cfe0f7'; ink = '#4a5c82'; }
  else if (theme === 'royal') { frame = '#3a2b70'; board = '#f0e4c6'; hi = '#fff8e8'; ink = '#6a5a8a'; }

  g.rect(5, 15, 6, 1, 'rgba(20,34,28,0.25)');
  g.rect(7, 10, 2, 5, '#7a4b2b');
  g.rect(8, 10, 1, 5, '#5d3821');
  g.rect(1, 2, 14, 9, frame);
  g.rect(2, 3, 12, 7, board);
  g.rect(2, 3, 12, 1, hi);
  g.rect(4, 5, 7, 1, ink);
  g.rect(4, 7, 5, 1, ink);
  g.rect(4, 8, 7, 1, ink);

  if (theme === 'meadow') {
    g.rect(11, 5, 2, 3, '#2bb6a8');
    g.px(11, 5, '#8fe3da');
  } else if (theme === 'trail') {
    g.rect(11, 6, 2, 2, '#4a9a4f');
    g.px(10, 7, '#6fc36d');
    g.px(13, 8, '#2e7d45');
    g.px(12, 5, '#8fe07a');
  } else if (theme === 'water') {
    g.rect(6, 0, 4, 2, '#5cc6f0');
    g.rect(7, 0, 2, 2, '#cfe0f7');
    g.px(6, 1, '#3a8fc9');
    g.px(9, 1, '#3a8fc9');
    g.rect(12, 5, 1, 4, '#cfe0f7');
  } else if (theme === 'royal') {
    g.rect(6, 0, 4, 2, '#ffd166');
    g.px(7, 0, '#fff3c2');
    g.px(9, 1, '#d4a93f');
    g.rect(3, 4, 10, 1, '#d4a93f');
  } else {
    g.rect(3, 4, 10, 1, '#e7b97d');
  }
}

function paintLampPost(g: Pen): void {
  g.rect(4, 15, 8, 1, 'rgba(20,20,40,0.25)');
  g.rect(5, 14, 6, 2, '#2e2c45');
  g.rect(7, 6, 2, 8, '#3c3a52');
  g.rect(7, 6, 1, 8, '#6a6788');
  g.rect(6, 13, 4, 1, '#2e2c45');
}

function paintLampHead(g: Pen): void {
  g.rect(7, 0, 2, 1, '#ffd166');
  g.rect(4, 1, 8, 2, '#2e2c45');
  g.rect(5, 2, 6, 1, '#5b5875');
  g.rect(5, 3, 6, 8, '#2e2c45');
  g.rect(6, 4, 4, 6, '#ffe38a');
  g.rect(6, 4, 2, 2, '#fff6cf');
  g.rect(7, 9, 2, 1, '#ffd166');
  g.rect(6, 11, 4, 1, '#2e2c45');
}

function paintLog(g: Pen): void {
  g.rect(1, 13, 14, 2, 'rgba(20,30,20,0.24)');
  g.rect(1, 6, 14, 7, '#6f4628');
  g.rect(2, 7, 12, 5, '#8f5f38');
  g.rect(2, 7, 12, 2, '#b9824f');
  g.rect(3, 9, 5, 1, '#6f4628');
  g.rect(9, 10, 4, 1, '#6f4628');
  g.rect(11, 7, 3, 5, '#d9a86a');
  g.px(12, 8, '#8f5f38');
  g.px(12, 9, '#8f5f38');
  g.px(12, 10, '#8f5f38');
  g.rect(4, 5, 5, 2, '#3f9f55');
  g.rect(3, 6, 2, 1, '#4fbf6a');
  g.rect(9, 5, 2, 1, '#4fbf6a');
  g.px(5, 5, '#8fe07a');
  g.px(7, 6, '#2e7d45');
  g.px(2, 5, '#4a9a4f');
  g.px(13, 5, '#4a9a4f');
}

/** Crystal Ridge variant of the plain rock: a gray boulder with growing crystal shards. */
function paintCrystalRock(g: Pen): void {
  g.rect(2, 15, 12, 1, 'rgba(20,20,40,0.25)');
  paintBlobs(g, [
    { cx: 8, cy: 10.6, rx: 6.4, ry: 3.8 },
    { cx: 4.8, cy: 10.4, rx: 3.0, ry: 3.0 },
    { cx: 11.2, cy: 10.6, rx: 3.2, ry: 3.2 },
  ], ROCK, 23);
  g.rect(3, 6, 2, 5, '#5cc6f0');
  g.px(3, 5, '#9be8ff');
  g.px(4, 6, '#9be8ff');
  g.rect(2, 8, 1, 2, '#3a8fc9');
  g.px(3, 6, '#d6f7ff');
  g.px(3, 7, '#d6f7ff');
  g.rect(7, 2, 3, 9, '#7bd7f7');
  g.px(8, 1, '#c8f4ff');
  g.px(8, 2, '#c8f4ff');
  g.rect(9, 4, 1, 7, '#3a9fd0');
  g.px(7, 5, '#d6f7ff');
  g.px(7, 6, '#d6f7ff');
  g.px(8, 3, '#e8fbff');
  g.rect(11, 5, 2, 6, '#9b82e8');
  g.px(12, 4, '#c8b8ff');
  g.px(11, 6, '#c8b8ff');
  g.px(12, 7, '#6a4fc0');
  g.px(11, 5, '#c8b8ff');
}

/** 32x32 fountain (2x2 metatiles) for the Indigo Plateau plaza. */
export function paintFountainPixels(g: Pen): void {
  g.rect(3, 29, 26, 3, 'rgba(20, 16, 48, 0.22)');
  // Lower basin.
  g.rect(5, 18, 22, 3, '#6b6680');
  g.rect(2, 21, 28, 6, '#8e88a3');
  g.rect(2, 21, 28, 1, '#b8b2c9');
  g.rect(4, 26, 24, 3, '#77718f');
  g.rect(6, 29, 20, 2, '#6b6680');
  // Water surface.
  g.rect(7, 20, 18, 2, '#3e9ee0');
  g.rect(4, 21, 24, 4, '#3e9ee0');
  g.rect(8, 20, 10, 1, '#6fd0ff');
  g.rect(6, 22, 5, 1, '#6fd0ff');
  g.rect(18, 23, 5, 1, '#6fd0ff');
  g.rect(10, 21, 3, 1, '#a5e6ff');
  g.rect(4, 25, 24, 1, '#b8b2c9');
  // Pillar and bowl.
  g.rect(13, 10, 6, 11, '#c9c3d6');
  g.rect(17, 10, 2, 11, '#8e88a3');
  g.rect(14, 10, 2, 10, '#e0dbea');
  g.rect(10, 9, 12, 2, '#e0dbea');
  g.rect(11, 8, 10, 1, '#c9c3d6');
  g.rect(11, 11, 10, 1, '#8e88a3');
  g.rect(13, 8, 6, 1, '#3e9ee0');
  // Jet and splashes.
  g.rect(15, 1, 2, 7, '#a5e6ff');
  g.rect(15, 1, 1, 4, '#d3f4ff');
  g.rect(12, 4, 2, 4, '#a5e6ff');
  g.rect(18, 4, 2, 4, '#a5e6ff');
  g.px(12, 3, '#e8fbff');
  g.px(19, 3, '#e8fbff');
  g.px(9, 7, '#d3f4ff');
  g.px(22, 7, '#d3f4ff');
  g.rect(15, 9, 2, 2, '#e8fbff');
}

/** Only the pieces a map places are added to its secondary sheet (unused ones stay 0). */
export function buildSecondaryPieces(
  sheet: TileSheet,
  metas: MetatileDef[],
  theme: SecondaryTilesetId,
  needs: { lamp?: boolean; log?: boolean; crystalRock?: boolean } = {},
): SecondaryPieces {
  const add = (draw: (g: Pen) => void, opts: { solid?: boolean; kind?: string } = {}): number => addMetatile(sheet, true, metas, draw, opts);
  return {
    sign: add((g) => paintSign(g, theme), { solid: true, kind: 'sign' }),
    lampPost: needs.lamp ? add(paintLampPost, { solid: true, kind: 'lamp' }) : 0,
    lampHead: needs.lamp ? add(paintLampHead, { kind: 'lamp-head' }) : 0,
    crystalRock: needs.crystalRock ? add(paintCrystalRock, { solid: true, kind: 'crystal-rock' }) : 0,
    log: needs.log ? add(paintLog, { solid: true, kind: 'log' }) : 0,
  };
}
