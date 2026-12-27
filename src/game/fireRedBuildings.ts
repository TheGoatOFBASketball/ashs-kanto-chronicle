/**
 * FIRERED BUILDINGS + SIGNS
 *
 * Real FireRed building and sign metatiles (Pallet Town houses, Oak's Lab, Pokemon
 * Centers, Poke Marts, Gyms, Safari Zone gate, Silph Co, Pokemon Tower, the Indigo
 * Plateau gate, the harbor terminal and the wooden signpost), decoded into the shared
 * primary tile sheet. Data comes from fireRedBuildingData.ts (pokefirered tilesets).
 */
import type { BuildingDef } from './types';
import { TileSheet, type MetatileDef } from './tileSheet';
import { FRB_KITS, FRB_META, FRB_SIGN, FRB_TS } from './fireRedBuildingData';
import { FR_PALS_B64, FR_PRIM_B64 } from './fireRedTilesData';

export interface FireRedBuildings {
  /** Metatile ids for a building: row 0 = roof top row (overlay, one cell above), rows 1..h = facade. */
  building(b: BuildingDef): number[][] | null;
  /** A non-solid twin of a facade metatile (the door cell must stay walkable). */
  walkable(id: number): number;
  /** The FireRed signpost metatile. */
  sign(): number;
  /** True once the building data decoded without errors. */
  ready: boolean;
}

const PRIMARY_TILES = 0x280;
const GENERAL_PALS = 7;

interface Tables {
  prim: Uint8Array;
  genPals: Uint8Array;
  towns: Record<string, { tiles: Uint8Array; pals: Uint8Array }>;
}
let tables: Tables | null | undefined;

function bytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function getTables(): Tables | null {
  if (tables !== undefined) return tables;
  try {
    const genPals = bytes(FR_PALS_B64).slice(0, GENERAL_PALS * 32);
    const towns: Tables['towns'] = {};
    for (const name of Object.keys(FRB_TS)) towns[name] = { tiles: bytes(FRB_TS[name].t), pals: bytes(FRB_TS[name].p) };
    tables = { prim: bytes(FR_PRIM_B64), genPals, towns };
  } catch {
    tables = null;
  }
  return tables;
}

/** Which kit (if any) draws a building on the FireRed overworld. */
export function fireRedKitFor(b: BuildingDef): string {
  if (b.id === 'gamecorner') return 'corner';
  switch (b.style) {
    case 'house': return 'house';
    case 'lab': return 'lab';
    case 'rest': return 'rest';
    case 'shop':
      if (b.w === 4 && b.h === 3) return 'mart4';
      if (b.w === 6) return 'mart6';
      return 'mart5';
    case 'gym': return b.w >= 6 ? 'gym6' : 'gym5';
    case 'elder': return b.w >= 6 ? 'safari6' : 'safari5';
    case 'ship': return 'anne';
    case 'spire': return b.id === 'tower' ? 'tower' : b.id === 'league' ? 'league' : 'silph';
    default: return '';
  }
}

export function installFireRedBuildings(sheet: TileSheet, metas: MetatileDef[]): FireRedBuildings | null {
  const t = getTables();
  if (!t) return null;
  const tileCache = new Map<string, number>();
  const metaCache = new Map<string, number>();
  const walkCache = new Map<number, number>();

  const tileOf = (tsName: string, e: number): number => {
    const ts = t.towns[tsName];
    const bank = (e >> 12) & 15;
    const key = `${tsName}|${bank}|${e & 0xfff}`;
    const hit = tileCache.get(key);
    if (hit !== undefined) return hit;
    const tile = e & 0x3ff;
    const hf = (e & 0x400) !== 0;
    const vf = (e & 0x800) !== 0;
    const src = tile < PRIMARY_TILES || !ts ? t.prim : ts.tiles;
    const ti = tile < PRIMARY_TILES ? tile : tile - PRIMARY_TILES;
    const px = new Uint8ClampedArray(8 * 8 * 4);
    const pal = bank < GENERAL_PALS ? t.genPals : ts ? ts.pals : null;
    const pbank = bank < GENERAL_PALS ? bank : bank - GENERAL_PALS;
    if (pal) {
      for (let py = 0; py < 8; py += 1) {
        for (let x = 0; x < 8; x += 1) {
          const sx = hf ? 7 - x : x;
          const sy = vf ? 7 - py : py;
          const off = ti * 32 + sy * 4 + (sx >> 1);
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
    }
    const idx = sheet.addPixels(px);
    tileCache.set(key, idx);
    return idx;
  };

  /** Flat 16x16 metatile (both layers painted, top layer over bottom) for a FireRed key. */
  const metaFor = (key: string, solid: boolean): number => {
    const ck = `${key}:${solid ? 1 : 0}`;
    const hit = metaCache.get(ck);
    if (hit !== undefined) return hit;
    const entries = FRB_META[key];
    if (!entries) return 0;
    const tsName = key.startsWith('g:') ? '' : key.slice(0, key.indexOf(':'));
    const img = new Uint8ClampedArray(16 * 16 * 4);
    for (let layer = 0; layer < 2; layer += 1) {
      for (let q = 0; q < 4; q += 1) {
        const e = entries[layer * 4 + q];
        const tile = e & 0x3ff;
        if (!e || tile === 0 || tile === 0x3ff) continue;
        const ti = tileOf(tsName, e);
        const data = sheet.readTile((ti % sheet.cols) * 8, Math.floor(ti / sheet.cols) * 8);
        const ox = (q & 1) * 8;
        const oy = (q >> 1) * 8;
        for (let y = 0; y < 8; y += 1) {
          for (let x = 0; x < 8; x += 1) {
            const si = (y * 8 + x) * 4;
            if (!data[si + 3]) continue;
            const di = ((oy + y) * 16 + ox + x) * 4;
            img[di] = data[si];
            img[di + 1] = data[si + 1];
            img[di + 2] = data[si + 2];
            img[di + 3] = 255;
          }
        }
      }
    }
    const tiles: [number, number, number, number] = [0, 0, 0, 0];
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
    const id = metas.length;
    metas.push({ tiles, solid, kind: 'building' });
    metaCache.set(ck, id);
    return id;
  };

  return {
    building(b) {
      const kit = FRB_KITS[fireRedKitFor(b)];
      if (!kit || kit.length !== b.h + 1 || kit.some((row) => row.length !== b.w)) {
        console.warn(`[fireRedBuildings] no matching FireRed kit for building "${b.id}" (${b.style} ${b.w}x${b.h})`);
        return null;
      }
      const grid = kit.map((row) => row.map((key) => metaFor(key, true)));
      if (grid.some((row) => row.some((id) => !id))) return null;
      return grid;
    },
    walkable(id) {
      const hit = walkCache.get(id);
      if (hit !== undefined) return hit;
      const def = metas[id];
      if (!def || !def.solid) return id;
      const next = metas.length;
      metas.push({ ...def, solid: false });
      walkCache.set(id, next);
      return next;
    },
    sign() {
      return metaFor(FRB_SIGN, true);
    },
    ready: true,
  };
}
