import type { WorldMap } from './types';
import { makeCanvas, metaFromRegion, penOf, SECONDARY_BASE, TileSheet, type MetatileDef } from './tileSheet';
import { getPrimaryTiles, groundMask } from './tilesetPrimary';
import { buildSecondaryPieces, paintFountainPixels } from './tilesetSecondary';
import { chimneyLayout, paintBuildingArt, paintEaveStrip } from './buildingArt';
import { hash } from './tiles';
import { drawItemIcon } from './gameArt';
import { installFireRedBuildings } from './fireRedBuildings';
import { fireRedTallFlatId, installFireRedGround } from './fireRedTiles';
import { compileFireRedLayoutMap } from './fireRedLayout';
import { BEHAVIOR, MOVE, type MovePermission, type TileBehavior } from './tilemeta';

/**
 * WORLD MAP COMPILER + RENDERER
 *
 * Every map is stored as three layers of 16x16 metatile ids:
 *   ground  - grass, paths, roads, water, bridges. Always under the player.
 *   objects - solid obstacles (trees, rocks, buildings, signs...).
 *   overlay - foreground tiles drawn AFTER sprites (tree tops, roof eaves,
 *             lamp heads), so the player walks behind them.
 * Collision comes from solid metatiles on either layer: objects (trees, rocks,
 * walls, signs) and the solid ground metatile (water). Bridges and door cells
 * are registered as non-solid, so they can be walked on.
 * Each map uses two tilesets: the shared primary sheet and its own secondary sheet.
 */
export const TILE = 16;
export const VIEW_W = 240;
export const VIEW_H = 160;
export const RENDER_SCALE = 4;

export type LayerName = 'ground' | 'objects' | 'overlay';

export interface WorldTiles {
  mapId: string;
  w: number;
  h: number;
  primary: TileSheet;
  secondary: TileSheet;
  metas: MetatileDef[];
  layers: Record<LayerName, Uint16Array>;
  /** Collision: 1 for any cell the player cannot walk straight into (solid, water, ledge). */
  solid: Uint8Array;
  /** Hidden tile data: movement permission per cell (MOVE.*). */
  perm: Uint8Array;
  /** Hidden tile data: behavior byte per cell (BEHAVIOR.*). */
  behavior: Uint8Array;
  tall: Uint8Array;
  lamps: Array<{ x: number; y: number }>;
  smokes: Array<{ x: number; y: number }>;
  beacons: Array<{ x: number; y: number }>;
  fountains: Array<{ x: number; y: number }>;
  primaryTiles: number;
  secondaryTiles: number;
  metatileCount: number;
  /** True when the terrain uses the FireRed ground tiles (General + Pallet Town). */
  fr: boolean;
  /** True when the map draws a real FireRed layout (see fireRedLayout.ts). */
  layout?: boolean;
}

// Cached per map object, so a changed map can never reuse stale tiles.
const worldCache = new WeakMap<WorldMap, WorldTiles>();

export function compileWorld(map: WorldMap): WorldTiles {
  const cached = worldCache.get(map);
  if (cached) return cached;

  const primary = getPrimaryTiles();
  const w = map.rows[0]?.length ?? 0;
  const h = map.rows.length;
  // Metatiles 0..N are the shared primary metatiles (0 = empty).
  const metas: MetatileDef[] = primary.metas.map((m) => ({ ...m }));
  // The map's own secondary tileset, with its own hardware tile sheet.
  const secondary = new TileSheet(`${map.id}:${map.tilesets.secondary}`);
  // FireRed layout maps: real FireRed metatiles, collision and behaviors (no procedural terrain).
  if (map.frLayout) {
    const lay = compileFireRedLayoutMap(map, primary.sheet, metas);
    if (lay) {
      const world: WorldTiles = {
        mapId: map.id,
        w,
        h,
        primary: primary.sheet,
        secondary,
        metas,
        layers: { ground: lay.ground, objects: lay.objects, overlay: lay.overlay },
        solid: lay.solid,
        perm: lay.perm,
        behavior: lay.behavior,
        tall: lay.tall,
        lamps: [],
        smokes: [],
        beacons: [],
        fountains: [],
        primaryTiles: primary.sheet.tileCount,
        secondaryTiles: secondary.tileCount,
        metatileCount: metas.length,
        fr: true,
        layout: true,
      };
      worldCache.set(map, world);
      return world;
    }
  }
  // FireRed terrain tiles (grass, paths, trees, ledges, water...). Null if data is missing.
  const fr = installFireRedGround(primary.sheet, metas);
  // Only build the procedural secondary pieces that this map actually places, and only when
  // the FireRed tiles are unavailable (in FireRed mode 'l', 'L' and 'r' draw FireRed tiles).
  const terrain = map.rows.join('');
  const pieces = buildSecondaryPieces(secondary, metas, map.tilesets.secondary, {
    lamp: !fr && terrain.includes('l'),
    log: !fr && terrain.includes('L'),
    crystalRock: !fr && map.tilesets.secondary === 'water' && terrain.includes('r'),
  });

  const ground = new Uint16Array(w * h);
  const objects = new Uint16Array(w * h);
  const overlay = new Uint16Array(w * h);
  const tall = new Uint8Array(w * h);
  // Hidden tile data: movement permission (how the player crosses a cell) and behavior byte.
  const perm = new Uint8Array(w * h);
  const behavior = new Uint8Array(w * h);
  const lamps: Array<{ x: number; y: number }> = [];
  const smokes: Array<{ x: number; y: number }> = [];
  const beacons: Array<{ x: number; y: number }> = [];
  const fountains: Array<{ x: number; y: number }> = [];

  const at = (x: number, y: number): string => (x < 0 || y < 0 || x >= w || y >= h ? 'T' : map.rows[y][x]);
  const ix = (x: number, y: number): number => y * w + x;
  // FireRed building + signpost metatiles, decoded into the shared primary tile sheet.
  const frb = installFireRedBuildings(primary.sheet, metas);

  /* 1. GROUND LAYER: terrain characters become ground metatiles (with edge variants).
   *    The same character sets the hidden tile data: movement permission + behavior byte. */
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const c = at(x, y);
      const i = ix(x, y);
      if (fr) {
        ground[i] = fr.ground(c, hash(x, y, 2) & 3, (dx, dy) => at(x + dx, y + dy), y);
        if (c === '~') perm[i] = MOVE.WATER;
        else if (c === '"') {
          tall[i] = 1;
          behavior[i] = BEHAVIOR.TALL_GRASS;
        } else if (c === 'j') {
          perm[i] = MOVE.LEDGE_DOWN;
          behavior[i] = BEHAVIOR.LEDGE_DOWN;
        }
        continue;
      }
      let id = primary.grass[hash(x, y, 2) & 1];
      if (c === ',') id = primary.dirt[groundMask(c, at, x, y)];
      else if (c === ':') id = primary.stone[groundMask(c, at, x, y)];
      else if (c === 's') id = primary.sand[groundMask(c, at, x, y)];
      else if (c === '~') { id = primary.water; perm[i] = MOVE.WATER; }
      else if (c === 'b') {
        const variant = (at(x, y - 1) === 'b' ? 1 : 0) + (at(x, y + 1) === 'b' ? 2 : 0);
        id = primary.bridge[variant];
      } else if (c === '"') {
        id = primary.tall;
        tall[i] = 1;
        behavior[i] = BEHAVIOR.TALL_GRASS;
      } else if (c === 'f') id = primary.flowers[hash(x, y, 9) % 3];
      else if (c === 'o') id = primary.stone[15];
      else if (c === 'j') { id = primary.ledgeDown; perm[i] = MOVE.LEDGE_DOWN; behavior[i] = BEHAVIOR.LEDGE_DOWN; }
      ground[i] = id;
    }
  }

  /* 2. OBJECTS + OVERLAY from terrain characters (trees, bushes, rocks, lamps, log). */
  const treeCells: Array<[number, number]> = [];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const c = at(x, y);
      const i = ix(x, y);
      if (fr) {
        if (c === 'L' && pieces.log) objects[i] = pieces.log;
        else if (c !== 'L') {
          const o = fr.object(c, hash(x, y, 33) & 1, (dx, dy) => at(x + dx, y + dy));
          if (o.obj) objects[i] = o.obj;
          if (o.top) overlay[i] = o.top;
        }
        continue;
      }
      if (c === 'T') {
        objects[i] = primary.treeLower;
        overlay[i] = primary.treeCrown[hash(x, y, 33) & 1];
        treeCells.push([x, y]);
      } else if (c === 'P') objects[i] = primary.bush;
      else if (c === 'r') objects[i] = map.tilesets.secondary === 'water' ? pieces.crystalRock : primary.rock;
      else if (c === 'F') objects[i] = primary.fence;
      else if (c === '=') objects[i] = primary.hedge;
      else if (c === 'L') objects[i] = pieces.log;
      else if (c === 'l') {
        objects[i] = pieces.lampPost;
        overlay[i] = pieces.lampHead;
        lamps.push({ x: x * TILE + 8, y: y * TILE + 5 });
      }
    }
  }

  /* 2b. FireRed terrain overlay: tree canopies one cell above each trunk (walk-behind).
   *     Tall grass needs no overlay tile: its legs-covering fringe is drawn over sprites. */
  if (fr) {
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (at(x, y) !== 'T') continue;
        const i = ix(x, y);
        const up = y > 0 ? ix(x, y - 1) : -1;
        // The crown sits one cell above the trunk, also over the trunk of a tree stacked
        // directly above (the two trees overlap, like FireRed's stacked trees).
        if (up >= 0 && overlay[up] === 0 && (objects[up] === 0 || at(x, y - 1) === 'T')) {
          overlay[up] = fr.treeTop(0);
        } else if (overlay[i] === 0) {
          // Tree on the top map row (or blocked above): draw its crown in place.
          overlay[i] = fr.treeTop(0);
        }
      }
    }
  }

  /* 3. Signs: stamped from the secondary tileset on the objects layer (solid). */
  for (const s of map.signs) {
    if (s.x < 0 || s.y < 0 || s.x >= w || s.y >= h) continue;
    objects[ix(s.x, s.y)] = (frb && frb.sign()) || pieces.sign;
    behavior[ix(s.x, s.y)] = BEHAVIOR.SIGN;
  }

  /* 4. Buildings: native-size facade -> 8x8 hardware tiles -> objects layer.
   *    A roof-cap strip of the same width goes on the overlay layer one row above. */
  for (const b of map.buildings) {
    // FireRed facades: real building metatiles (roof top row on the overlay one row above).
    const frGrid = frb ? frb.building(b) : null;
    if (frGrid) {
      for (let my = 0; my < b.h; my += 1) {
        for (let mx = 0; mx < b.w; mx += 1) {
          const bx = b.x + mx;
          const by = b.y + my;
          if (bx < 0 || by < 0 || bx >= w || by >= h) continue;
          const isDoor = bx === b.door.x && by === b.door.y;
          const id = frGrid[my + 1][mx];
          objects[ix(bx, by)] = isDoor ? frb!.walkable(id) : id;
          if (isDoor) behavior[ix(bx, by)] = BEHAVIOR.DOOR;
        }
      }
      for (let mx = 0; mx < b.w; mx += 1) {
        const bx = b.x + mx;
        const by = b.y - 1;
        if (bx < 0 || by < 0 || bx >= w || by >= h) continue;
        const oi = ix(bx, by);
        if (overlay[oi] === 0) overlay[oi] = frGrid[0][mx];
      }
      if (b.style === 'spire') beacons.push({ x: b.x * TILE + (b.door.x - b.x) * TILE + 8, y: b.y * TILE + 12 });
      continue;
    }
    const pw = b.w * TILE;
    const ph = b.h * TILE;
    const facade = makeCanvas(pw, ph);
    const fctx = facade.getContext('2d', { willReadFrequently: true })!;
    paintBuildingArt(fctx, b);
    for (let my = 0; my < b.h; my += 1) {
      for (let mx = 0; mx < b.w; mx += 1) {
        const bx = b.x + mx;
        const by = b.y + my;
        if (bx < 0 || by < 0 || bx >= w || by >= h) continue;
        const isDoor = bx === b.door.x && by === b.door.y;
        objects[ix(bx, by)] = metaFromRegion(secondary, true, metas, fctx, mx * TILE, my * TILE, { solid: !isDoor, kind: 'building' });
        // Door cells are walkable and carry the door behavior byte (fade/warp script).
        if (isDoor) behavior[ix(bx, by)] = BEHAVIOR.DOOR;
      }
    }
    const strip = makeCanvas(pw, TILE);
    const sctx = strip.getContext('2d', { willReadFrequently: true })!;
    paintEaveStrip(sctx, pw, b);
    for (let mx = 0; mx < b.w; mx += 1) {
      const bx = b.x + mx;
      const by = b.y - 1;
      if (bx < 0 || by < 0 || bx >= w || by >= h) continue;
      const oi = ix(bx, by);
      // Never overwrite a tree crown that is already on the overlay layer.
      if (overlay[oi] === 0) overlay[oi] = metaFromRegion(secondary, true, metas, sctx, mx * TILE, 0, { kind: 'eave' });
    }
    if (b.style === 'spire') {
      beacons.push({ x: b.x * TILE + (b.door.x - b.x) * TILE + 8, y: b.y * TILE + 12 });
    } else {
      const ch = chimneyLayout(b);
      smokes.push({ x: b.x * TILE + ch.x + ch.w / 2, y: b.y * TILE + 1 });
    }
  }

  /* 5. Plaza fountain: a 32x32 prop (2x2 metatiles) built from the secondary tileset. */
  if (map.tilesets.secondary === 'royal') {
    let fx = -1;
    let fy = -1;
    for (let y = 0; y < h && fx < 0; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (at(x, y) === 'o' && at(x - 1, y) !== 'o' && at(x, y - 1) !== 'o') {
          fx = x;
          fy = y;
          break;
        }
      }
    }
    if (fx >= 0) {
      const fc = makeCanvas(32, 32);
      const fctx = fc.getContext('2d', { willReadFrequently: true })!;
      paintFountainPixels(penOf(fctx));
      for (let my = 0; my < 2; my += 1) {
        for (let mx = 0; mx < 2; mx += 1) {
          const bx = fx + mx;
          const by = fy + my;
          if (bx >= w || by >= h) continue;
          objects[ix(bx, by)] = metaFromRegion(secondary, true, metas, fctx, mx * TILE, my * TILE, { solid: true, kind: 'fountain' });
        }
      }
      fountains.push({ x: fx * TILE + 16, y: fy * TILE + 4 });
    }
  }

  /* 6. Tree tops on the overlay layer one row above each trunk (walk-behind). */
  for (const [tx, ty] of treeCells) {
    if (ty === 0) continue;
    const up = ix(tx, ty - 1);
    if (overlay[up] !== 0 || objects[up] !== 0) continue;
    overlay[up] = primary.treeTop[hash(tx, ty, 71) & 1];
  }

  /* 6b. Warp cells (map exits) carry the warp behavior byte. */
  for (const e of map.exits) {
    for (let yy = e.y; yy < e.y + e.h; yy += 1) {
      for (let xx = e.x; xx < e.x + e.w; xx += 1) {
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        if (behavior[ix(xx, yy)] === BEHAVIOR.NONE) behavior[ix(xx, yy)] = BEHAVIOR.WARP;
      }
    }
  }

  /* 7. Movement permissions. Solid objects (trees, rocks, walls, signs, lamps) and the solid
   *    ground metatile (water) block. Water keeps its own permission so a Surf ability can
   *    use it later. One-way ledges are not walkable straight, but the movement code lets the
   *    player hop down over them. Bridges and door cells are non-solid. */
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) {
    const objId = objects[i];
    const groundId = ground[i];
    const blocked = (objId && metas[objId].solid) || (groundId && metas[groundId].solid);
    if (blocked) {
      if (perm[i] !== MOVE.WATER) perm[i] = MOVE.SOLID;
      solid[i] = 1;
    } else if (perm[i] !== MOVE.WALK) {
      solid[i] = 1;
    }
  }

  const world: WorldTiles = {
    mapId: map.id,
    w,
    h,
    primary: primary.sheet,
    secondary,
    metas,
    layers: { ground, objects, overlay },
    solid,
    perm,
    behavior,
    tall,
    lamps,
    smokes,
    beacons,
    fountains,
    primaryTiles: primary.sheet.tileCount,
    secondaryTiles: secondary.tileCount,
    metatileCount: metas.length,
    fr: Boolean(fr),
  };
  worldCache.set(map, world);
  return world;
}

export function tileChar(map: WorldMap, x: number, y: number): string {
  return map.rows[y]?.[x] ?? 'T';
}

/** Layer-driven collision: solid metatiles (objects, and water on the ground layer) block movement. */
export function isSolidAt(map: WorldMap, x: number, y: number): boolean {
  const world = compileWorld(map);
  if (x < 0 || y < 0 || x >= world.w || y >= world.h) return true;
  return world.solid[y * world.w + x] === 1;
}

/** Hidden tile data: movement permission of a cell (walkable, solid, water or one-way ledge). */
export function movementAt(map: WorldMap, x: number, y: number): MovePermission {
  const world = compileWorld(map);
  if (x < 0 || y < 0 || x >= world.w || y >= world.h) return MOVE.SOLID;
  return world.perm[y * world.w + x] as MovePermission;
}

/** Hidden tile data: behavior byte of a cell (tall grass, door, sign, warp, ledge). */
export function behaviorAt(map: WorldMap, x: number, y: number): TileBehavior {
  const world = compileWorld(map);
  if (x < 0 || y < 0 || x >= world.w || y >= world.h) return BEHAVIOR.NONE;
  return world.behavior[y * world.w + x] as TileBehavior;
}

function drawMetatile(
  ctx: CanvasRenderingContext2D,
  world: WorldTiles,
  id: number,
  dx: number,
  dy: number,
  time: number,
  tx: number,
  ty: number,
): void {
  let def = world.metas[id];
  if (def.alt) {
    const phase = Math.floor(time * 2.2 + tx * 0.45 + ty * 0.31) & 1;
    if (phase) def = world.metas[def.alt];
  } else if (def.anim && def.anim.length) {
    // FireRed water animation: a new frame every 16 ticks at 60 fps, all cells in step.
    def = world.metas[def.anim[Math.floor((time * 60) / 16) % def.anim.length]];
  }
  const tiles = def.tiles;
  for (let q = 0; q < 4; q += 1) {
    const ref = tiles[q];
    const isSecondary = ref >= SECONDARY_BASE;
    const sheet = isSecondary ? world.secondary : world.primary;
    const local = isSecondary ? ref - SECONDARY_BASE : ref;
    const sx = (local % sheet.cols) * 8;
    const sy = Math.floor(local / sheet.cols) * 8;
    ctx.drawImage(sheet.canvas, sx, sy, 8, 8, dx + (q & 1) * 8, dy + (q >> 1) * 8, 8, 8);
  }
}

/** Draws one layer of metatiles for the camera window. */
export function drawWorldLayer(
  ctx: CanvasRenderingContext2D,
  map: WorldMap,
  layer: LayerName,
  camX: number,
  camY: number,
  time: number,
): void {
  const world = compileWorld(map);
  const buf = world.layers[layer];
  const x0 = Math.max(0, Math.floor(camX / TILE));
  const y0 = Math.max(0, Math.floor(camY / TILE));
  const x1 = Math.min(world.w - 1, Math.floor((camX + VIEW_W - 1) / TILE));
  const y1 = Math.min(world.h - 1, Math.floor((camY + VIEW_H - 1) / TILE));
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      const id = buf[ty * world.w + tx];
      if (!id) continue;
      drawMetatile(ctx, world, id, tx * TILE - camX, ty * TILE - camY, time, tx, ty);
    }
  }
}

function drawBlades(ctx: CanvasRenderingContext2D, sx: number, sy: number, tx: number, ty: number, time: number): void {
  const lean = Math.round(Math.sin(time * 2.2 + tx * 0.9 + ty * 0.55) * 1.2);
  const blades: Array<[number, number, number]> = [[0, 10, 0], [4, 13, 1], [8, 10, 2], [12, 12, 3]];
  for (const [bx, bh, k] of blades) {
    const x = sx + bx;
    ctx.fillStyle = '#1f6b3f';
    ctx.fillRect(x + 1, sy + 16 - bh + 4, 2, bh - 4);
    ctx.fillStyle = '#2e8b4f';
    ctx.fillRect(x + 2, sy + 16 - bh + 3, 1, bh - 6);
    const tipX = x + (k === 1 || k === 3 ? 1 : 0) + lean;
    ctx.fillStyle = '#3fa65a';
    ctx.fillRect(tipX, sy + 16 - bh, 2, 5);
    ctx.fillStyle = '#8fe07a';
    ctx.fillRect(tipX, sy + 16 - bh, 1, 2);
    ctx.fillStyle = '#2e8b4f';
    ctx.fillRect(tipX + (k % 2 === 0 ? 2 : -2), sy + 16 - bh + 4, 2, 1);
  }
  ctx.fillStyle = 'rgba(22, 72, 44, 0.35)';
  ctx.fillRect(sx, sy + 15, 16, 1);
}

/** Animated tall grass blades, drawn over sprites so grass wraps around their legs. */
export function drawTallGrassFringe(ctx: CanvasRenderingContext2D, map: WorldMap, camX: number, camY: number, time: number): void {
  const world = compileWorld(map);
  const x0 = Math.max(0, Math.floor(camX / TILE));
  const y0 = Math.max(0, Math.floor(camY / TILE));
  const x1 = Math.min(world.w - 1, Math.floor((camX + VIEW_W - 1) / TILE));
  const y1 = Math.min(world.h - 1, Math.floor((camY + VIEW_H - 1) / TILE));
  if (world.fr) {
    // Layout maps draw the FireRed tall grass tiles themselves (no extra fringe).
    if (world.layout) return;
    // FireRed style: the leafy grass tile overlaps the lower body. Redraw the bottom half of
    // the tall-grass metatile over whatever stands in the cell, with a small wind sway.
    const flat = fireRedTallFlatId();
    const def = flat > 0 ? world.metas[flat] : undefined;
    if (!def) return;
    const sheet = world.primary;
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        if (!world.tall[ty * world.w + tx]) continue;
        const sway = Math.round(Math.sin(time * 2.2 + tx * 0.9 + ty * 0.55) * 1.1);
        for (let q = 2; q < 4; q += 1) {
          const local = def.tiles[q];
          const sx = (local % sheet.cols) * 8;
          const sy = Math.floor(local / sheet.cols) * 8;
          ctx.drawImage(sheet.canvas, sx, sy, 8, 8, tx * TILE - camX + (q & 1) * 8 + sway, ty * TILE - camY + 8, 8, 8);
        }
      }
    }
    return;
  }
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      if (!world.tall[ty * world.w + tx]) continue;
      drawBlades(ctx, tx * TILE - camX, ty * TILE - camY, tx, ty, time);
    }
  }
}

/** Extra foreground life above the overlay layer: chimney smoke, lamp glow, beacon, fountain spray. */
export function drawWorldLights(ctx: CanvasRenderingContext2D, map: WorldMap, camX: number, camY: number, time: number): void {
  const world = compileWorld(map);
  const visible = (x: number, y: number, m = 40): boolean => x > -m && x < VIEW_W + m && y > -m && y < VIEW_H + m;

  for (const s of world.smokes) {
    const sx = s.x - camX;
    const sy = s.y - camY;
    if (!visible(sx, sy)) continue;
    for (let i = 0; i < 3; i += 1) {
      const st = (time * 0.32 + i * 0.33) % 1;
      const px = Math.round(sx + Math.sin(time * 1.6 + i * 2.1) * 2.5);
      const py = Math.round(sy - st * 20);
      const sz = 2 + Math.round(st * 2);
      ctx.fillStyle = `rgba(255, 250, 240, ${(0.6 * (1 - st)).toFixed(3)})`;
      ctx.fillRect(px - (sz >> 1), py, sz, sz);
    }
  }

  for (const l of world.lamps) {
    const sx = l.x - camX;
    const sy = l.y - camY;
    if (!visible(sx, sy, 30)) continue;
    const pulse = 0.75 + 0.25 * Math.sin(time * 3 + l.x * 0.05);
    const grd = ctx.createRadialGradient(sx, sy, 1, sx, sy, 20);
    grd.addColorStop(0, `rgba(255, 226, 140, ${(0.42 * pulse).toFixed(3)})`);
    grd.addColorStop(1, 'rgba(255, 226, 140, 0)');
    ctx.fillStyle = grd;
    ctx.fillRect(sx - 20, sy - 20, 40, 40);
  }

  for (const b of world.beacons) {
    const sx = b.x - camX;
    const sy = b.y - camY;
    if (!visible(sx, sy, 40)) continue;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
    const grd = ctx.createRadialGradient(sx, sy, 2, sx, sy, 26);
    grd.addColorStop(0, `rgba(255, 224, 130, ${(0.45 + pulse * 0.25).toFixed(3)})`);
    grd.addColorStop(1, 'rgba(255, 224, 130, 0)');
    ctx.fillStyle = grd;
    ctx.fillRect(sx - 26, sy - 26, 52, 52);
    ctx.fillStyle = 'rgba(255, 246, 214, 0.9)';
    for (let r = 0; r < 4; r += 1) {
      const ang = time * 0.6 + (r * Math.PI) / 2;
      ctx.fillRect(Math.round(sx + Math.cos(ang) * 14) - 1, Math.round(sy + Math.sin(ang) * 14) - 1, 2, 2);
    }
  }

  for (const f of world.fountains) {
    const sx = f.x - camX;
    const sy = f.y - camY;
    if (!visible(sx, sy, 30)) continue;
    for (let i = 0; i < 5; i += 1) {
      const st = (time * 1.4 + i * 0.2) % 1;
      const px = Math.round(sx + Math.sin(i * 1.9 + time * 2) * (4 + st * 6));
      const py = Math.round(sy + 4 + st * 12);
      ctx.fillStyle = `rgba(220, 246, 255, ${(0.9 * (1 - st)).toFixed(3)})`;
      ctx.fillRect(px, py, 1, st > 0.5 ? 2 : 1);
    }
  }
}

/** Pickups are sprites (they vanish when collected), drawn at native 16 px scale. */
export function drawPickupProp(ctx: CanvasRenderingContext2D, sx: number, sy: number, kind: string, time: number): void {
  const bob = Math.round(Math.sin(time * 3 + sx * 0.08) * 1.4);
  const cx = sx + 8;
  const base = sy + 14;
  const R = (x: number, y: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(cx + x, base + y, w, h);
  };
  ctx.fillStyle = 'rgba(20, 20, 40, 0.24)';
  ctx.fillRect(cx - 4, base, 8, 1);
  ctx.fillRect(cx - 2, base + 1, 4, 1);
  // FireRed item icon (Poké Ball, Potion, Revive, Nugget for coins).
  if (drawItemIcon(ctx, kind, cx, base - 10 + bob, 22)) return;
  if (kind === 'coins') {
    R(-4, -7 + bob, 8, 7, '#7a5b2b');
    R(-3, -6 + bob, 6, 5, '#ffd166');
    R(-2, -8 + bob, 4, 2, '#d9a13d');
    R(-3, -7 + bob, 2, 2, '#ffe9a8');
    R(-2, -9 + bob, 4, 1, '#e8b347');
    R(-4, -2 + bob, 8, 1, '#b9842f');
  } else if (kind === 'revive') {
    R(-1, -11 + bob, 2, 10, '#ffd166');
    R(-5, -7 + bob, 10, 2, '#ffd166');
    R(-3, -9 + bob, 6, 6, '#ffe9a8');
    R(-1, -6 + bob, 2, 2, '#fff8dc');
    R(-3, -3 + bob, 6, 1, '#e09a1f');
  } else if (kind === 'orb') {
    R(-3, -9 + bob, 6, 1, '#281a2c');
    R(-4, -8 + bob, 8, 6, '#281a2c');
    R(-3, -2 + bob, 6, 1, '#281a2c');
    R(-3, -8 + bob, 6, 3, '#f2543d');
    R(-3, -5 + bob, 6, 2, '#fff6df');
    R(-4, -6 + bob, 1, 2, '#ffd166');
    R(3, -6 + bob, 1, 2, '#ffd166');
    R(-1, -6 + bob, 2, 2, '#281a2c');
    R(-3, -8 + bob, 2, 1, '#ff8a76');
  } else {
    const liquid = kind === 'superpotion' ? '#68c8f2' : '#8fe0b0';
    R(-2, -11 + bob, 4, 2, '#8a5a3a');
    R(-1, -9 + bob, 2, 2, '#d8f3ff');
    R(-4, -7 + bob, 8, 7, '#281a2c');
    R(-3, -6 + bob, 6, 5, liquid);
    R(-3, -6 + bob, 2, 3, '#e8fbff');
    R(-3, -2 + bob, 6, 1, '#281a2c');
    R(2, -6 + bob, 1, 5, '#281a2c');
  }
}
