/**
 * FIRERED OVERWORLD LAYOUTS
 *
 * Draws the real FireRed map layouts (data/layouts/<Name>/map.bin): every cell is a FireRed
 * metatile from the General primary tileset or from the map's own secondary tileset (Pallet
 * Town, Cerulean City, ...). Metatiles are split by FireRed layer type:
 *   NORMAL / SPLIT : bottom layer on the ground layer, top layer on the overlay (over sprites)
 *   COVERED        : both layers flattened on the ground layer (sprites walk in front)
 * Movement permissions, tall grass, one-way ledges (hop east, west, north or south), water and
 * collision come straight from the FireRed metatile attributes and block grid.
 * Animated tile strips (water, flowers, Celadon fountain) replay FireRed's tileset animations.
 * The raw data lives in fireRedLayoutData.ts (tools/gen-fire-red-layouts.ts).
 */
import { TileSheet, type MetatileDef } from './tileSheet';
import { FR_PALS_B64, FR_PRIM_B64 } from './fireRedTilesData';
import { FRL_ANIM, FRL_GEN_ATTRS, FRL_GEN_METAS, FRL_MAPS, FRL_SEC_ATTRS, FRL_TS } from './fireRedLayoutData';
import { BEHAVIOR, MOVE, type MovePermission } from './tilemeta';
import type { WorldMap } from './types';

const PRIMARY_TILES = 0x280;
/** Primary (General) palette banks 0-6; secondary tileset palettes 07-12 fill banks 7-12. */
const GENERAL_PALS = 7;

/** FireRed metatile behaviors that block walking: pond, fast, deep, waterfall, ocean, puddle, shallow, ... */
const WATER = new Set([0x10, 0x11, 0x12, 0x13, 0x15, 0x16, 0x17, 0x19, 0x1a, 0x1b]);
/** One-way ledges: MB_JUMP_EAST / _WEST / _NORTH / _SOUTH -> the direction the player hops across. */
const JUMP: Record<number, MovePermission> = {
  0x38: MOVE.LEDGE_RIGHT,
  0x39: MOVE.LEDGE_LEFT,
  0x3a: MOVE.LEDGE_UP,
  0x3b: MOVE.LEDGE_DOWN,
};
const LEDGE_BEHAVIOR: Record<number, number> = {
  [MOVE.LEDGE_DOWN]: BEHAVIOR.LEDGE_DOWN,
  [MOVE.LEDGE_UP]: BEHAVIOR.LEDGE_UP,
  [MOVE.LEDGE_LEFT]: BEHAVIOR.LEDGE_LEFT,
  [MOVE.LEDGE_RIGHT]: BEHAVIOR.LEDGE_RIGHT,
};

interface TsData {
  tiles: Uint8Array;
  pals: Uint8Array;
  attrs: Uint8Array;
  metas: Uint8Array;
}
/** An animated tile strip: FireRed swaps tiles [start, start + count) for another frame. */
interface AnimStrip {
  start: number;
  count: number;
  frames: Uint8Array[];
}
interface LayoutData {
  prim: Uint8Array;
  genPals: Uint8Array;
  anims: Record<string, AnimStrip[]>;
  genAttrs: Uint8Array;
  genMetas: Uint8Array;
  ts: Record<string, TsData>;
  maps: Record<string, { w: number; h: number; sec: string; blocks: Uint8Array }>;
}

let raw: LayoutData | null | undefined;

function bytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function data(): LayoutData | null {
  if (raw !== undefined) return raw;
  try {
    const ts: Record<string, TsData> = {};
    for (const name of Object.keys(FRL_TS)) {
      ts[name] = { tiles: bytes(FRL_TS[name].t), pals: bytes(FRL_TS[name].p), attrs: bytes(FRL_SEC_ATTRS[name] ?? ''), metas: bytes(FRL_TS[name].m) };
    }
    const maps: LayoutData['maps'] = {};
    for (const name of Object.keys(FRL_MAPS)) {
      const m = FRL_MAPS[name];
      maps[name] = { w: m.w, h: m.h, sec: m.sec, blocks: bytes(m.blocks) };
    }
    const anims: Record<string, AnimStrip[]> = {};
    for (const name of Object.keys(FRL_ANIM)) {
      anims[name] = FRL_ANIM[name].map((a) => {
        const frames = a.frames.map(bytes);
        const size = frames.reduce((n, f) => Math.min(n, f.length), Infinity);
        return { start: a.start, count: Number.isFinite(size) ? size >> 5 : 0, frames };
      });
    }
    raw = {
      prim: bytes(FR_PRIM_B64),
      genPals: bytes(FR_PALS_B64).slice(0, GENERAL_PALS * 32),
      anims,
      genAttrs: bytes(FRL_GEN_ATTRS),
      genMetas: bytes(FRL_GEN_METAS),
      ts,
      maps,
    };
  } catch {
    raw = null;
  }
  return raw;
}

/** Metatile attribute word of a metatile id (u32, see src/fieldmap.c): bits 0-8 behavior, bits 29-30 layer type. */
function attrOf(d: LayoutData, sec: string, id: number): number {
  const secondary = id >= PRIMARY_TILES;
  const a = secondary ? d.ts[sec]?.attrs : d.genAttrs;
  if (!a) return 0;
  const off = (secondary ? id - PRIMARY_TILES : id) * 4;
  return off + 3 < a.length ? (a[off] | (a[off + 1] << 8) | (a[off + 2] << 16) | (a[off + 3] << 24)) >>> 0 : 0;
}
function blockAt(lay: { w: number; blocks: Uint8Array }, x: number, y: number): number {
  const o = (y * lay.w + x) * 2;
  return lay.blocks[o] | (lay.blocks[o + 1] << 8);
}

export function layoutSize(key: string): { w: number; h: number } | null {
  const m = data()?.maps[key];
  return m ? { w: m.w, h: m.h } : null;
}

/** Plain walkable check (no doors, exits or events): collision 0, not water, not a ledge. */
export function layoutWalkable(key: string, x: number, y: number): boolean {
  const d = data();
  const lay = d?.maps[key];
  if (!d || !lay || x < 0 || y < 0 || x >= lay.w || y >= lay.h) return false;
  const word = blockAt(lay, x, y);
  if (((word >> 10) & 3) !== 0) return false;
  const beh = attrOf(d, lay.sec, word & 0x3ff) & 0x1ff;
  return !WATER.has(beh) && !JUMP[beh];
}

/**
 * Nearest walkable cell to (x, y). When (x, y) is open ground the search stays inside its
 * connected walkable area; when (x, y) is a wall or water it finds the closest open cell in
 * plain geometric distance. Cells whose "x,y" key is in `avoid` are skipped (exit cells,
 * doors, signs, other events).
 */
export function nearestWalkable(key: string, x: number, y: number, avoid?: Set<string>): { x: number; y: number } | null {
  const size = layoutSize(key);
  if (!size) return null;
  if (x < 0 || y < 0 || x >= size.w || y >= size.h) {
    x = Math.max(0, Math.min(size.w - 1, x));
    y = Math.max(0, Math.min(size.h - 1, y));
  }
  const fromGround = layoutWalkable(key, x, y);
  const seen = new Uint8Array(size.w * size.h);
  const qx: number[] = [x];
  const qy: number[] = [y];
  seen[y * size.w + x] = 1;
  for (let qi = 0; qi < qx.length; qi += 1) {
    const cx = qx[qi];
    const cy = qy[qi];
    if (layoutWalkable(key, cx, cy) && !avoid?.has(`${cx},${cy}`)) return { x: cx, y: cy };
    const nb: Array<[number, number]> = [[cx, cy - 1], [cx - 1, cy], [cx + 1, cy], [cx, cy + 1]];
    for (const [nx, ny] of nb) {
      if (nx < 0 || ny < 0 || nx >= size.w || ny >= size.h) continue;
      const ni = ny * size.w + nx;
      if (seen[ni]) continue;
      seen[ni] = 1;
      if (!fromGround || layoutWalkable(key, nx, ny)) {
        qx.push(nx);
        qy.push(ny);
      }
    }
  }
  return null;
}

/** Terrain characters derived from the layout (for map size and non-layout fallbacks). */
export function layoutRows(key: string): string[] | null {
  const d = data();
  const lay = d?.maps[key];
  if (!d || !lay) return null;
  const rows: string[] = [];
  for (let y = 0; y < lay.h; y += 1) {
    let r = '';
    for (let x = 0; x < lay.w; x += 1) {
      const word = blockAt(lay, x, y);
      const beh = attrOf(d, lay.sec, word & 0x3ff) & 0x1ff;
      if (WATER.has(beh)) r += '~';
      else if (beh === 0x02) r += '"';
      else if (JUMP[beh]) r += 'j';
      else if (((word >> 10) & 3) !== 0) r += 'T';
      else r += '.';
    }
    rows.push(r);
  }
  return rows;
}

export interface LayoutLayers {
  ground: Uint16Array;
  objects: Uint16Array;
  overlay: Uint16Array;
  perm: Uint8Array;
  behavior: Uint8Array;
  tall: Uint8Array;
  solid: Uint8Array;
}

/**
 * Compiles one layout map: paints bottom/top layers into metatiles on `sheet` (the shared
 * primary sheet) and returns the layer, permission and behavior arrays of every cell.
 */
export function compileFireRedLayoutMap(map: WorldMap, sheet: TileSheet, metas: MetatileDef[]): LayoutLayers | null {
  const d = data();
  const lay = map.frLayout ? d?.maps[map.frLayout] : undefined;
  if (!d || !lay) return null;
  const { w, h, sec } = lay;
  const ts = d.ts[sec];
  if (!ts) return null;

  const tileCache = new Map<string, number>();
  /** The animated strip that replaces this tile (General for primary metatiles, the map's secondary otherwise). */
  const stripOf = (tsName: string, tile: number): AnimStrip | undefined => {
    const list = tsName ? d.anims[tsName] : d.anims.general;
    if (!list) return undefined;
    for (const s of list) if (tile >= s.start && tile < s.start + s.count) return s;
    return undefined;
  };
  const tileOf = (tsName: string, bank: number, tile: number, hf: boolean, vf: boolean, fi: number): number => {
    const hit0 = fi >= 0 ? stripOf(tsName, tile) : undefined;
    const anim = hit0 && hit0.frames.length ? hit0 : undefined;
    const useFi = anim ? fi % anim.frames.length : -1;
    const key = `${tsName}|${bank}|${tile}|${hf ? 1 : 0}${vf ? 1 : 0}|${useFi}`;
    const hit = tileCache.get(key);
    if (hit !== undefined) return hit;
    const src = anim ? anim.frames[useFi] : tile < PRIMARY_TILES ? d.prim : ts.tiles;
    const t = anim ? tile - anim.start : tile < PRIMARY_TILES ? tile : tile - PRIMARY_TILES;
    const pal = bank < GENERAL_PALS ? d.genPals : ts.pals;
    const pbank = bank < GENERAL_PALS ? bank : bank - GENERAL_PALS;
    const px = new Uint8ClampedArray(8 * 8 * 4);
    for (let py = 0; py < 8; py += 1) {
      for (let x = 0; x < 8; x += 1) {
        const sx = hf ? 7 - x : x;
        const sy = vf ? 7 - py : py;
        const off = t * 32 + sy * 4 + (sx >> 1);
        const b = off < src.length ? src[off] : 0;
        const ci = sx & 1 ? b >> 4 : b & 15;
        if (!ci) continue;
        const pi = pbank * 32 + ci * 2;
        if (pi + 1 >= pal.length) continue;
        const v = pal[pi] | (pal[pi + 1] << 8);
        const di = (py * 8 + x) * 4;
        px[di] = (v & 31) << 3;
        px[di + 1] = ((v >> 5) & 31) << 3;
        px[di + 2] = ((v >> 10) & 31) << 3;
        px[di + 3] = 255;
      }
    }
    const idx = sheet.addPixels(px);
    tileCache.set(key, idx);
    return idx;
  };

  const entryCache = new Map<number, number[]>();
  const entriesOf = (id: number): number[] => {
    const hit = entryCache.get(id);
    if (hit) return hit;
    const secondary = id >= PRIMARY_TILES;
    // Metatile definitions (metatiles.bin): 8 u16 entries = bottom layer tiles 0-3, top layer tiles 4-7.
    const src = secondary ? ts.metas : d.genMetas;
    const base = (secondary ? id - PRIMARY_TILES : id) * 16;
    const out: number[] = [];
    for (let k = 0; k < 8; k += 1) out.push(base + k * 2 + 1 < src.length ? src[base + k * 2] | (src[base + k * 2 + 1] << 8) : 0);
    entryCache.set(id, out);
    return out;
  };

  const blank = sheet.addPixels(new Uint8ClampedArray(8 * 8 * 4));
  const tpix = new Map<number, Uint8ClampedArray>();
  const pixelsOfTile = (ti: number): Uint8ClampedArray => {
    let p = tpix.get(ti);
    if (!p) {
      p = sheet.readTile((ti % sheet.cols) * 8, Math.floor(ti / sheet.cols) * 8);
      tpix.set(ti, p);
    }
    return p;
  };
  const tileIdOf = (tsName: string, e: number, fi: number): number => {
    const tile = e & 0x3ff;
    if (!e || tile === 0 || tile === 0x3ff) return blank;
    return tileOf(tsName, (e >> 12) & 15, tile, (e & 0x400) !== 0, (e & 0x800) !== 0, fi);
  };

  const defCache = new Map<string, number>();
  /** Metatile id for one layer (part 0 = bottom, 1 = top) or both flattened (part 2). */
  const buildDef = (id: number, part: 0 | 1 | 2, fi: number): number => {
    const key = `${id}|${part}|${fi}`;
    const hit = defCache.get(key);
    if (hit !== undefined) return hit;
    const entries = entriesOf(id);
    const tsName = id >= PRIMARY_TILES ? sec : '';
    const has = (layer: number): boolean => {
      for (let q = 0; q < 4; q += 1) {
        const e = entries[layer * 4 + q];
        const t = (e ?? 0) & 0x3ff;
        if (e && t !== 0 && t !== 0x3ff) return true;
      }
      return false;
    };
    if ((part === 0 || part === 1) && !has(part)) {
      defCache.set(key, 0);
      return 0;
    }
    let tiles: [number, number, number, number];
    if (part === 2) {
      // Flattened: bottom layer pixels with the top layer painted over them.
      const img = new Uint8ClampedArray(16 * 16 * 4);
      for (let layer = 0; layer < 2; layer += 1) {
        if (layer === 1 && !has(1)) break;
        for (let q = 0; q < 4; q += 1) {
          const ti = tileIdOf(tsName, entries[layer * 4 + q], fi);
          const data2 = pixelsOfTile(ti);
          const ox = (q & 1) * 8;
          const oy = (q >> 1) * 8;
          for (let y = 0; y < 8; y += 1) {
            for (let x = 0; x < 8; x += 1) {
              const si = (y * 8 + x) * 4;
              if (!data2[si + 3]) continue;
              const di = ((oy + y) * 16 + ox + x) * 4;
              img[di] = data2[si];
              img[di + 1] = data2[si + 1];
              img[di + 2] = data2[si + 2];
              img[di + 3] = 255;
            }
          }
        }
      }
      tiles = [blank, blank, blank, blank];
      for (let q = 0; q < 4; q += 1) {
        const px = new Uint8ClampedArray(8 * 8 * 4);
        const ox = (q & 1) * 8;
        const oy = (q >> 1) * 8;
        for (let y = 0; y < 8; y += 1) {
          for (let x = 0; x < 8; x += 1) {
            const si = ((oy + y) * 16 + ox + x) * 4;
            if (!img[si + 3]) continue;
            const di = (y * 8 + x) * 4;
            px[di] = img[si];
            px[di + 1] = img[si + 1];
            px[di + 2] = img[si + 2];
            px[di + 3] = 255;
          }
        }
        tiles[q] = sheet.addPixels(px);
      }
    } else {
      tiles = [blank, blank, blank, blank];
      for (let q = 0; q < 4; q += 1) tiles[q] = tileIdOf(tsName, entries[part * 4 + q], fi);
    }
    const out = metas.length;
    metas.push({ tiles, solid: false, kind: 'layout' });
    defCache.set(key, out);
    return out;
  };

  /** [ground, overlay] metatile ids of a cell for one animation frame (fi = -1: base tiles). */
  const cellDefs = (id: number, layer: number, fi: number): [number, number] => {
    if (layer === 1) return [buildDef(id, 2, fi), 0]; // COVERED: both layers on the ground
    const g = buildDef(id, 0, fi);
    const t = buildDef(id, 1, fi);
    if (!g && t) return [t, 0];
    return [g, t];
  };

  const cellCache = new Map<string, [number, number]>();
  const animCache = new Map<string, [number, number]>();
  const getDefs = (id: number, layer: number, frames: number): [number, number] => {
    if (frames <= 1) {
      const key = `${id}|${layer}`;
      const hit = cellCache.get(key);
      if (hit) return hit;
      const v = cellDefs(id, layer, -1);
      cellCache.set(key, v);
      return v;
    }
    const key = `${id}|${layer}|${frames}`;
    const hit = animCache.get(key);
    if (hit) return hit;
    const gs: number[] = [];
    const os: number[] = [];
    for (let f = 0; f < frames; f += 1) {
      const [g, o] = cellDefs(id, layer, f);
      gs.push(g);
      os.push(o);
    }
    const out: [number, number] = [gs[0] || 0, os[0] || 0];
    if (gs.every((v) => v !== 0) && new Set(gs).size > 1) metas[gs[0]].anim = gs;
    if (os.every((v) => v !== 0) && new Set(os).size > 1) metas[os[0]].anim = os;
    animCache.set(key, out);
    return out;
  };

  const ground = new Uint16Array(w * h);
  const objects = new Uint16Array(w * h);
  const overlay = new Uint16Array(w * h);
  const perm = new Uint8Array(w * h);
  const behavior = new Uint8Array(w * h);
  const tall = new Uint8Array(w * h);
  const solid = new Uint8Array(w * h);

  for (let i = 0; i < w * h; i += 1) {
    const word = lay.blocks[i * 2] | (lay.blocks[i * 2 + 1] << 8);
    const id = word & 0x3ff;
    const coll = (word >> 10) & 3;
    const a = attrOf(d, sec, id);
    const beh = a & 0x1ff;
    const layer = (a >>> 29) & 3;
    const entries = entriesOf(id);
    const tsName = id >= PRIMARY_TILES ? sec : '';
    let frames = 1;
    for (let k = 0; k < 8; k += 1) {
      const t = entries[k] & 0x3ff;
      if (!entries[k] || t === 0 || t === 0x3ff) continue;
      const strip = stripOf(tsName, t);
      if (strip && strip.frames.length > frames) frames = strip.frames.length;
    }
    const [g, o] = getDefs(id, layer, frames);
    ground[i] = g;
    overlay[i] = o;
    if (WATER.has(beh)) perm[i] = MOVE.WATER;
    else if (JUMP[beh]) {
      perm[i] = JUMP[beh];
      behavior[i] = LEDGE_BEHAVIOR[JUMP[beh]];
    } else if (coll !== 0) perm[i] = MOVE.SOLID;
    else perm[i] = MOVE.WALK;
    if (beh === 0x02) {
      tall[i] = 1;
      behavior[i] = BEHAVIOR.TALL_GRASS;
    }
  }

  const ix = (x: number, y: number): number => y * w + x;
  // Signs sit on the layout's own signpost tiles (text lives in map.signs).
  for (const s of map.signs) {
    if (s.x < 0 || s.y < 0 || s.x >= w || s.y >= h) continue;
    behavior[ix(s.x, s.y)] = BEHAVIOR.SIGN;
  }
  // Our building doors: FireRed door tiles stay walkable and open the building panel.
  for (const b of map.buildings) {
    if (b.door.x < 0 || b.door.y < 0 || b.door.x >= w || b.door.y >= h) continue;
    behavior[ix(b.door.x, b.door.y)] = BEHAVIOR.DOOR;
    perm[ix(b.door.x, b.door.y)] = MOVE.WALK;
  }
  // Map exits: the connection cells carry the warp behavior byte and are always steppable
  // (some FireRed exit tiles, e.g. stairs and gate warps, have collision 1 in the layout).
  for (const e of map.exits) {
    for (let yy = e.y; yy < e.y + e.h; yy += 1) {
      for (let xx = e.x; xx < e.x + e.w; xx += 1) {
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        if (behavior[ix(xx, yy)] === BEHAVIOR.NONE) behavior[ix(xx, yy)] = BEHAVIOR.WARP;
        perm[ix(xx, yy)] = MOVE.WALK;
      }
    }
  }
  for (let i = 0; i < w * h; i += 1) solid[i] = perm[i] === MOVE.WALK ? 0 : 1;

  return { ground, objects, overlay, perm, behavior, tall, solid };
}
