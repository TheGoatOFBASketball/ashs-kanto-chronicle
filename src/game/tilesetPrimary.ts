import { addMetatile, TileSheet, type MetatileDef, type Pen } from './tileSheet';
import {
  LEAF,
  ROCK,
  carveEdges,
  paintBlobs,
  paintBridge,
  paintDirtBase,
  paintGrassBase,
  paintSandBase,
  paintStoneBase,
  paintWater,
  type Blob,
} from './tilesetShared';
import { hash } from './tiles';

/**
 * PRIMARY TILESET ("shared")
 * Used by every map: grass, paths, roads, sand, water, bridge, tall grass, flowers,
 * trees, bushes, rocks, fences and hedges.
 * The metatiles below are made of 8x8 hardware tiles stored in one shared sheet.
 */
export interface PrimaryTiles {
  sheet: TileSheet;
  metas: MetatileDef[];
  grass: number[];
  dirt: number[];
  stone: number[];
  sand: number[];
  flowers: number[];
  tall: number;
  water: number;
  bridge: number[];
  /** One-way ledge lip: the player hops down over it and cannot walk back up. */
  ledgeDown: number;
  treeLower: number;
  treeCrown: number[];
  treeTop: number[];
  bush: number;
  rock: number;
  fence: number;
  hedge: number;
}

const paved = (c: string): boolean => c === ',' || c === ':' || c === 'b' || c === 'o';

/** Does a ground tile continue across an edge? Decides where grass borders are carved. */
export function groundOpen(ch: string, neighbor: string): boolean {
  if (ch === ',' || ch === ':') return paved(neighbor);
  if (ch === 's') return neighbor === 's' || neighbor === '~' || paved(neighbor);
  return true;
}

/** Open-edge mask: N=1, E=2, S=4, W=8. */
export function groundMask(ch: string, at: (x: number, y: number) => string, x: number, y: number): number {
  return (groundOpen(ch, at(x, y - 1)) ? 1 : 0)
    | (groundOpen(ch, at(x + 1, y)) ? 2 : 0)
    | (groundOpen(ch, at(x, y + 1)) ? 4 : 0)
    | (groundOpen(ch, at(x - 1, y)) ? 8 : 0);
}

function paintFlowerTile(variant: number): (g: Pen) => void {
  const sets: Array<Array<[string, string]>> = [
    [['#ff6b7a', '#ffe27a'], ['#ffd447', '#fff3b0'], ['#fff4e8', '#ffd166']],
    [['#ff9ac4', '#fff1a8'], ['#b9a4ff', '#fff1a8'], ['#ffd447', '#ff9d3d']],
    [['#8fd3ff', '#ffffff'], ['#ff6b7a', '#ffe27a'], ['#ffd447', '#ff9d3d']],
  ];
  const spots: Array<Array<[number, number]>> = [
    [[2, 3], [9, 8], [12, 2]],
    [[8, 3], [2, 9], [12, 10]],
    [[3, 8], [10, 4], [8, 11]],
  ];
  return (g) => {
    paintGrassBase(g, 55 + variant);
    spots[variant].forEach(([fx, fy], i) => {
      const [petal, center] = sets[variant][i % 3];
      g.rect(fx + 1, fy + 3, 1, 3, '#2f8b4f');
      g.px(fx + 2, fy + 4, '#3f9f58');
      g.px(fx + 1, fy, petal);
      g.rect(fx, fy + 1, 3, 1, petal);
      g.px(fx + 1, fy + 2, petal);
      g.px(fx - 1, fy + 1, petal);
      g.px(fx + 3, fy + 1, petal);
      g.px(fx + 1, fy + 1, center);
    });
  };
}

function paintTallBase(g: Pen): void {
  paintGrassBase(g, 91);
  g.rect(0, 11, 16, 5, 'rgba(28, 92, 52, 0.22)');
  for (let i = 0; i < 7; i += 1) {
    const x = 1 + i * 2 + (hash(i, 4, 5) % 2);
    const top = 8 + (hash(i, 9, 6) % 3);
    g.rect(x, top, 1, 16 - top, '#2f8a4b');
    g.px(x, top, '#59bd63');
    g.px(x + 1, top + 3, '#3d9f54');
  }
}

function paintTreeLower(g: Pen): void {
  paintBlobs(g, [{ cx: 8, cy: 9.0, rx: 6.6, ry: 4.4 }], LEAF, 17, { openBottom: true });
  g.rect(6, 10, 4, 5, '#7a4b2b');
  g.rect(8, 10, 2, 5, '#5d3821');
  g.rect(5, 14, 6, 1, '#5d3821');
  g.px(6, 10, '#9b6540');
  g.px(6, 11, '#9b6540');
  g.rect(2, 15, 12, 1, 'rgba(20,40,26,0.28)');
}

function paintTreeCrown(variant: number): (g: Pen) => void {
  const blobs: Blob[] = variant === 0
    ? [{ cx: 8, cy: 4.7, rx: 7.2, ry: 4.9 }, { cx: 4.0, cy: 6.9, rx: 4.2, ry: 3.0 }, { cx: 12.0, cy: 6.9, rx: 4.2, ry: 3.0 }]
    : [{ cx: 8, cy: 4.6, rx: 7.0, ry: 4.8 }, { cx: 3.6, cy: 6.6, rx: 4.0, ry: 3.1 }, { cx: 12.4, cy: 6.8, rx: 4.0, ry: 2.9 }, { cx: 8, cy: 8.0, rx: 4.6, ry: 2.0 }];
  return (g) => paintBlobs(g, blobs, LEAF, 3 + variant);
}

/** Upper canopy, drawn on the overlay layer one row ABOVE the tree trunk so the player walks behind it. */
function paintTreeTop(variant: number): (g: Pen) => void {
  const blobs: Blob[] = variant === 0
    ? [{ cx: 8, cy: 14.4, rx: 7.4, ry: 8.6 }, { cx: 4.4, cy: 12.4, rx: 3.8, ry: 4.0 }, { cx: 11.8, cy: 12.8, rx: 3.8, ry: 3.8 }]
    : [{ cx: 8, cy: 14.8, rx: 7.2, ry: 8.2 }, { cx: 5.0, cy: 12.8, rx: 4.0, ry: 3.6 }, { cx: 11.2, cy: 12.2, rx: 4.2, ry: 4.2 }];
  return (g) => paintBlobs(g, blobs, LEAF, 9 + variant, { openBottom: true });
}

function paintBush(g: Pen): void {
  g.rect(2, 14, 12, 1, 'rgba(20,40,26,0.26)');
  g.rect(4, 15, 8, 1, 'rgba(20,40,26,0.16)');
  paintBlobs(g, [
    { cx: 8, cy: 9.4, rx: 6.8, ry: 4.6 },
    { cx: 4.2, cy: 9.0, rx: 3.8, ry: 3.4 },
    { cx: 11.8, cy: 9.0, rx: 3.8, ry: 3.4 },
    { cx: 8, cy: 11.2, rx: 4.4, ry: 2.4 },
  ], LEAF, 41);
}

function paintRock(g: Pen): void {
  g.rect(2, 14, 12, 1, 'rgba(20, 26, 44, 0.26)');
  g.rect(4, 15, 8, 1, 'rgba(20, 26, 44, 0.16)');
  paintBlobs(g, [
    { cx: 8, cy: 10.0, rx: 6.6, ry: 4.2 },
    { cx: 5.4, cy: 9.4, rx: 3.4, ry: 4.0 },
    { cx: 10.8, cy: 10.2, rx: 4.0, ry: 3.8 },
  ], ROCK, 23);
}

function paintLedgeDown(g: Pen): void {
  paintGrassBase(g, 4);
  // Shadow on the lower side: the landing grass is below the ledge.
  g.rect(0, 12, 16, 3, 'rgba(20, 46, 30, 0.26)');
  g.rect(1, 13, 14, 1, 'rgba(20, 46, 30, 0.24)');
  // Earthy lip: bright top edge, packed dirt body, dark base.
  g.rect(0, 5, 16, 1, '#f0dca8');
  g.rect(0, 6, 16, 3, '#d2ad74');
  g.rect(0, 9, 16, 2, '#a37c4f');
  g.rect(0, 11, 16, 1, '#6e5136');
  for (let x = 1; x < 16; x += 4) g.rect(x, 7, 2, 2, '#b98f5c');
  for (let x = 3; x < 16; x += 5) g.rect(x, 10, 2, 1, '#8a673f');
  // Grass tufts over the top edge.
  g.rect(2, 4, 2, 1, '#3fa65a');
  g.rect(9, 4, 3, 1, '#3fa65a');
  g.rect(5, 5, 1, 1, '#2e8b4f');
  g.rect(13, 5, 1, 1, '#2e8b4f');
}

function paintFence(g: Pen): void {
  g.rect(1, 15, 14, 1, 'rgba(20,30,20,0.22)');
  for (const x of [2, 11]) {
    g.rect(x, 4, 3, 11, '#6f4628');
    g.rect(x + 1, 5, 1, 9, '#b9824f');
    g.rect(x - 1, 3, 5, 2, '#6f4628');
    g.rect(x, 3, 3, 1, '#8f5f38');
  }
  for (const y of [7, 11]) {
    g.rect(0, y, 16, 3, '#6f4628');
    g.rect(0, y + 1, 16, 1, '#c99155');
  }
  for (const x of [2, 11]) {
    g.rect(x, 7, 3, 3, '#6f4628');
    g.rect(x + 1, 8, 1, 1, '#b9824f');
    g.rect(x, 11, 3, 3, '#6f4628');
    g.rect(x + 1, 12, 1, 1, '#b9824f');
  }
}

function paintHedge(g: Pen): void {
  g.rect(1, 15, 14, 1, 'rgba(20,40,26,0.24)');
  g.rect(0, 3, 16, 12, '#1e5c38');
  g.rect(1, 4, 14, 10, '#2f8b4f');
  g.rect(1, 4, 14, 2, '#3aa45c');
  for (let i = 0; i < 8; i += 1) {
    const x = 1 + ((i * 5) % 13);
    const y = 6 + ((i * 3) % 7);
    g.rect(x, y, 2, 1, i % 2 === 0 ? '#49b665' : '#236b44');
  }
  g.rect(13, 5, 1, 8, '#236b44');
  g.rect(1, 12, 14, 2, '#236b44');
}

let primaryCache: PrimaryTiles | null = null;

export function getPrimaryTiles(): PrimaryTiles {
  if (primaryCache) return primaryCache;
  const sheet = new TileSheet('shared');
  // Metatile 0 is reserved for "no tile".
  const metas: MetatileDef[] = [{ tiles: [0, 0, 0, 0], solid: false }];
  const add = (draw: (g: Pen) => void, opts: { solid?: boolean; kind?: string } = {}): number => addMetatile(sheet, false, metas, draw, opts);

  const grass = [0, 1].map((v) => add((g) => paintGrassBase(g, 4 + v), { kind: 'grass' }));
  const dirt = Array.from({ length: 16 }, (_, m) => add((g) => {
    paintDirtBase(g, 30 + m);
    carveEdges(g, m, '#cbb17c');
  }, { kind: 'path' }));
  const stone = Array.from({ length: 16 }, (_, m) => add((g) => {
    paintStoneBase(g, 50 + m);
    carveEdges(g, m, '#aaa08f');
  }, { kind: 'road' }));
  const sand = Array.from({ length: 16 }, (_, m) => add((g) => {
    paintSandBase(g, 70 + m);
    carveEdges(g, m, '#d3ba85');
  }, { kind: 'sand' }));
  const flowers = [0, 1, 2].map((v) => add(paintFlowerTile(v), { kind: 'flowers' }));
  const tall = add(paintTallBase, { kind: 'tall-grass' });

  // Water is a ground tile, but it is solid: the solid flag blocks movement.
  const water = add((g) => paintWater(g, 0), { solid: true, kind: 'water' });
  const waterAlt = add((g) => paintWater(g, 1), { solid: true, kind: 'water' });
  metas[water].alt = waterAlt;

  const bridge = [0, 1, 4, 5].map((m) => add((g) => paintBridge(g, m), { kind: 'bridge' }));
  const ledgeDown = add(paintLedgeDown, { kind: 'ledge' });

  const treeLower = add(paintTreeLower, { solid: true, kind: 'tree' });
  const treeCrown = [0, 1].map((v) => add(paintTreeCrown(v), { kind: 'tree-crown' }));
  const treeTop = [0, 1].map((v) => add(paintTreeTop(v), { kind: 'tree-top' }));
  const bush = add(paintBush, { solid: true, kind: 'bush' });
  const rock = add(paintRock, { solid: true, kind: 'rock' });
  const fence = add(paintFence, { solid: true, kind: 'fence' });
  const hedge = add(paintHedge, { solid: true, kind: 'hedge' });

  primaryCache = { sheet, metas, grass, dirt, stone, sand, flowers, tall, water, bridge, ledgeDown, treeLower, treeCrown, treeTop, bush, rock, fence, hedge };
  return primaryCache;
}
