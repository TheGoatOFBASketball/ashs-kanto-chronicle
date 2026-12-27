/**
 * FIRERED GROUND TILES
 *
 * Builds the shared tile sheet and metatiles for outdoor terrain from the FireRed
 * tilesets (General + Pallet Town): grass, paths, tall grass, flowers, water, ledges
 * and the two-cell trees. The raw FireRed data lives in fireRedTilesData.ts.
 */
import { TileSheet, type MetatileDef } from './tileSheet';
import { FR_META, FR_PALS_B64, FR_PRIM_B64, FR_SEC_B64 } from './fireRedTilesData';

export interface FireRedGround {
  /** Flat ground metatile for a terrain character (0 = none). */
  ground(ch: string, variant: number): number;
  /** Solid object metatile for a terrain character (0 = none) and its overlay top part. */
  object(ch: string, variant: number): { obj: number; top: number };
  /** Overlay metatile for the top half of a tree, drawn one cell above the trunk. */
  treeTop(variant: number): number;
  /** Overlay metatile covering the lower legs: tall grass blades. */
  tallTop(): number;
}

const PRIMARY_TILES = 0x280; // FireRed lays the secondary tileset right after the 640 primary tiles

let cached: FireRedGround | null | undefined;
let tallFlatId = 0;

function bytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

/** Builds the FireRed ground tile table on the shared primary tile sheet. */
export function installFireRedGround(sheet: TileSheet, metas: MetatileDef[]): FireRedGround | null {
  if (cached !== undefined) return cached;
  try {
    const prim = bytes(FR_PRIM_B64);
    const sec = bytes(FR_SEC_B64);
    const pals = bytes(FR_PALS_B64);
    const tileCache = new Map<number, number>();
    const defCache = new Map<string, number>();

    /** Pixel signature -> tile index in `sheet` for one hardware tile of a FireRed metatile entry. */
    const tileOf = (e: number): number => {
      const tile = e & 0x3ff;
      const hf = (e & 0x400) !== 0;
      const vf = (e & 0x800) !== 0;
      const bank = (e >> 12) & 15;
      const key = (bank << 16) | (e & 0xfff);
      const hit = tileCache.get(key);
      if (hit !== undefined) return hit;
      const src = tile < PRIMARY_TILES ? prim : sec;
      const t = tile < PRIMARY_TILES ? tile : tile - PRIMARY_TILES;
      const px = new Uint8ClampedArray(8 * 8 * 4);
      for (let py = 0; py < 8; py += 1) {
        for (let x = 0; x < 8; x += 1) {
          const sx = hf ? 7 - x : x;
          const sy = vf ? 7 - py : py;
          const off = t * 32 + sy * 4 + (sx >> 1);
          const b = off < src.length ? src[off] : 0;
          const ci = sx & 1 ? b >> 4 : b & 15;
          if (!ci) continue;
          const pi = (bank * 16 + ci) * 2;
          if (pi + 1 >= pals.length) continue;
          const v = pals[pi] | (pals[pi + 1] << 8);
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

    /** Metatile made of one layer (part 0 = bottom, 1 = top) or both flattened. */
    const def = (id: number, part: 0 | 1 | 2, solid = false): number => {
      const entries = FR_META[id];
      if (!entries) return 0;
      const useBottom = part !== 1;
      const useTop = part !== 0;
      if (!useBottom && !useTop) return 0;
      if (part !== 2 && entries.every((e, k) => k < part * 4 || k >= part * 4 + 4 || (e & 0x3ff) === 0 || (e & 0x3ff) === 0x3ff)) return 0;
      const key = `${id}:${part}:${solid ? 1 : 0}`;
      const hit = defCache.get(key);
      if (hit !== undefined) return hit;
      // A flattened metatile (part 2) paints the top layer over the bottom layer, so both
      // layers become pixels of the same 16x16 picture.
      let tiles: [number, number, number, number];
      if (part === 2) {
        const img = new Uint8ClampedArray(16 * 16 * 4);
        for (let layer = 0; layer < 2; layer += 1) {
          for (let q = 0; q < 4; q += 1) {
            const e = entries[layer * 4 + q];
            if (!e || (e & 0x3ff) === 0 || (e & 0x3ff) === 0x3ff) continue;
            const ti = tileOf(e);
            const sx0 = (ti % sheet.cols) * 8;
            const sy0 = Math.floor(ti / sheet.cols) * 8;
            const data = sheet.readTile(sx0, sy0);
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
        tiles = [0, 0, 0, 0];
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
        tiles = [0, 0, 0, 0];
        for (let q = 0; q < 4; q += 1) {
          const e = entries[part * 4 + q];
          tiles[q] = e && (e & 0x3ff) !== 0 && (e & 0x3ff) !== 0x3ff ? tileOf(e) : tileOf(0);
        }
        // An all-transparent layer needs no metatile.
        let any = false;
        for (let q = 0; q < 4 && !any; q += 1) {
          const e = entries[part * 4 + q];
          if (e && (e & 0x3ff) !== 0 && (e & 0x3ff) !== 0x3ff) any = true;
        }
        if (!any) return 0;
      }
      const idOut = metas.length;
      metas.push({ tiles, solid });
      defCache.set(key, idOut);
      return idOut;
    };

    const groundMap: Record<string, number[]> = {
      '.': [8, 9],
      ',': [13],
      ':': [13],
      s: [13],
      b: [13],
      o: [13],
      '~': [299],
      '"': [212],
      f: [132],
      j: [135],
    };

    const table: FireRedGround = {
      ground(ch, variant) {
        const ids = groundMap[ch] ?? [8, 9];
        const pick = ids[variant % ids.length];
        return def(pick, 2);
      },
      object(ch, variant) {
        if (ch === 'T') {
          const lower = 20 + (variant & 1);
          return { obj: def(lower, 0, true) || def(lower, 2, true), top: def(lower, 1) };
        }
        if (ch === 'P' || ch === 'r' || ch === '=') {
          const lower = 20;
          return { obj: def(lower, 2, true), top: 0 };
        }
        return { obj: 0, top: 0 };
      },
      treeTop(variant) {
        return def(28 + (variant & 1), 2);
      },
      tallTop() {
        return def(212, 1);
      },
    };
    cached = table;
    tallFlatId = def(212, 2);
    return table;
  } catch {
    cached = null;
    return null;
  }
}

/** True once the FireRed ground tiles have been installed. */
export function fireRedGroundReady(): boolean {
  return Boolean(cached);
}

/** Flat metatile id of the FireRed tall grass (0 when unavailable). */
export function fireRedTallFlatId(): number {
  return tallFlatId;
}
