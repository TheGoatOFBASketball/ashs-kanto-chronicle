/**
 * FIRERED GROUND TILES
 *
 * Builds the shared tile sheet and metatiles for outdoor terrain from the FireRed
 * tilesets (General + Pallet Town + Cerulean City): grass, paths, tall grass, flowers,
 * water, wooden bridges, ledges, bushes, rail fences and the trees. The raw FireRed
 * data lives in fireRedTilesData.ts.
 */
import { TileSheet, type MetatileDef } from './tileSheet';
import { FR_CER_B64, FR_CER_META, FR_META, FR_PALS_B64, FR_PRIM_B64, FR_SEC_B64, FR_WATER_ANIM } from './fireRedTilesData';

export interface FireRedGround {
  /**
   * Flat ground metatile for a terrain character (0 = none).
   * nb(dx, dy) returns the terrain character of a neighbour cell, for edge autotiling.
   * variant is a 0..3 hash for grass tufts; y is the cell row (bridges alternate their deck rows by it).
   */
  ground(ch: string, variant: number, nb: (dx: number, dy: number) => string, y: number): number;
  /** Solid object metatile for a terrain character (0 = none) and its overlay top part. */
  object(ch: string, variant: number, nb: (dx: number, dy: number) => string): { obj: number; top: number };
  /** Overlay metatile for the top half of a tree, drawn one cell above the trunk. */
  treeTop(variant: number): number;
}

/** FireRed grass tiles: the two pairs (8/9 tufts, 16/17 plain), picked per cell by the terrain hash. */
const GRASS = [8, 9, 16, 17];

const PRIMARY_TILES = 0x280; // FireRed lays the secondary tileset right after the 640 primary tiles

let raw: { prim: Uint8Array; sec: Uint8Array; pals: Uint8Array; anim: Uint8Array[]; cer: Uint8Array } | null | undefined;
let ready = false;
let tallFlatId = 0;

function bytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function rawTiles(): { prim: Uint8Array; sec: Uint8Array; pals: Uint8Array; anim: Uint8Array[]; cer: Uint8Array } | null {
  if (raw !== undefined) return raw;
  try {
    raw = { prim: bytes(FR_PRIM_B64), sec: bytes(FR_SEC_B64), pals: bytes(FR_PALS_B64), anim: FR_WATER_ANIM.map(bytes), cer: bytes(FR_CER_B64) };
  } catch {
    raw = null;
  }
  return raw;
}

/** Builds the FireRed ground tile table on the shared primary tile sheet. */
export function installFireRedGround(sheet: TileSheet, metas: MetatileDef[]): FireRedGround | null {
  // Every map compiles its own metatile list, so the FireRed ground metatiles must be
  // appended to THIS map's list on every call (only the decoded tile pixels are cached).
  const r = rawTiles();
  if (!r) return null;
  try {
    const { prim, sec, pals, anim, cer } = r;
    const tileCache = new Map<number, number>();
    const defCache = new Map<string, number>();

    /**
     * Pixel signature -> tile index in `sheet` for one hardware tile of a FireRed metatile entry.
     * fi = -1 uses the base tileset; fi >= 0 swaps tiles 416..463 (0x1a0..0x1cf) for FireRed
     * General water animation frame fi (the frames are 48 tiles long, we keep tiles 0..3).
     * cerSrc reads tiles 640+ from the Cerulean City secondary tileset (Nugget Bridge) instead of Pallet Town.
     */
    const tileOf = (e: number, fi = -1, cerSrc = false): number => {
      const tile = e & 0x3ff;
      const hf = (e & 0x400) !== 0;
      const vf = (e & 0x800) !== 0;
      const bank = (e >> 12) & 15;
      const key = (bank << 16) | (e & 0xfff) | ((fi + 1) << 20) | (cerSrc ? 1 << 28 : 0);
      const hit = tileCache.get(key);
      if (hit !== undefined) return hit;
      const useAnim = fi >= 0 && fi < anim.length && tile >= 0x1a0 && tile < 0x1e0;
      const src = useAnim ? anim[fi] : tile < PRIMARY_TILES ? prim : cerSrc ? cer : sec;
      const t = useAnim ? tile - 0x1a0 : tile < PRIMARY_TILES ? tile : tile - PRIMARY_TILES;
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

    /** Copies the pixels of one RGBA picture rectangle into another (sw/dw = source and destination row width in pixels). */
    const blit = (dst: Uint8ClampedArray, dw: number, src: Uint8ClampedArray, sw: number, sx: number, sy: number, dx: number, dy: number, w: number, h: number): void => {
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const si = ((sy + y) * sw + sx + x) * 4;
          if (!src[si + 3]) continue;
          const di = ((dy + y) * dw + dx + x) * 4;
          dst[di] = src[si];
          dst[di + 1] = src[si + 1];
          dst[di + 2] = src[si + 2];
          dst[di + 3] = 255;
        }
      }
    };

    /** 16x16 pixels of a metatile: bottom layer, then the top layer over it. */
    const pixelsOf = (entries: number[], fi: number, cerSrc: boolean): Uint8ClampedArray => {
      const img = new Uint8ClampedArray(16 * 16 * 4);
      for (let layer = 0; layer < 2; layer += 1) {
        for (let q = 0; q < 4; q += 1) {
          const e = entries[layer * 4 + q];
          if (!e || (e & 0x3ff) === 0 || (e & 0x3ff) === 0x3ff) continue;
          const ti = tileOf(e, fi, cerSrc);
          const data = sheet.readTile((ti % sheet.cols) * 8, Math.floor(ti / sheet.cols) * 8);
          blit(img, 16, data, 8, 0, 0, (q & 1) * 8, (q >> 1) * 8, 8, 8);
        }
      }
      return img;
    };

    /** Cuts a 16x16 picture into its four 8x8 hardware tiles on the shared sheet. */
    const tilesOf = (img: Uint8ClampedArray): [number, number, number, number] => {
      const out: [number, number, number, number] = [0, 0, 0, 0];
      for (let q = 0; q < 4; q += 1) {
        const px = new Uint8ClampedArray(8 * 8 * 4);
        blit(px, 8, img, 16, (q & 1) * 8, (q >> 1) * 8, 0, 0, 8, 8);
        out[q] = sheet.addPixels(px);
      }
      return out;
    };

    /** Metatile made of one layer (part 0 = bottom, 1 = top) or both flattened. */
    const def = (id: number, part: 0 | 1 | 2, solid = false, fi = -1): number => {
      const entries = FR_META[id];
      if (!entries) return 0;
      const useBottom = part !== 1;
      const useTop = part !== 0;
      if (!useBottom && !useTop) return 0;
      if (part !== 2 && entries.every((e, k) => k < part * 4 || k >= part * 4 + 4 || (e & 0x3ff) === 0 || (e & 0x3ff) === 0x3ff)) return 0;
      const key = `${id}:${part}:${solid ? 1 : 0}:${fi}`;
      const hit = defCache.get(key);
      if (hit !== undefined) return hit;
      // A flattened metatile (part 2) paints the top layer over the bottom layer, so both
      // layers become pixels of the same 16x16 picture.
      let tiles: [number, number, number, number];
      if (part === 2) {
        tiles = tilesOf(pixelsOf(entries, fi, false));
      } else {
        tiles = [0, 0, 0, 0];
        for (let q = 0; q < 4; q += 1) {
          const e = entries[part * 4 + q];
          tiles[q] = e && (e & 0x3ff) !== 0 && (e & 0x3ff) !== 0x3ff ? tileOf(e, fi) : tileOf(0, fi);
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

    /**
     * Builds one metatile from four quadrants of existing FireRed metatiles (src = the metatile
     * to take quadrant 0..3 from: top-left, top-right, bottom-left, bottom-right). Used for the
     * shapes a single FireRed path piece cannot cover: 1-wide strips, dead ends, single tiles and
     * junctions with more than one grass corner. Every 8x8 tile is a FireRed tile, unchanged.
     */
    const compCache = new Map<string, number>();
    const compose = (src: [number, number, number, number]): number => {
      const key = src.join(',');
      const hit = compCache.get(key);
      if (hit !== undefined) return hit;
      const tiles: [number, number, number, number] = [0, 0, 0, 0];
      for (let q = 0; q < 4; q += 1) {
        const e = FR_META[src[q]]?.[q] ?? 0;
        tiles[q] = e && (e & 0x3ff) !== 0 && (e & 0x3ff) !== 0x3ff ? tileOf(e) : tileOf(0);
      }
      const out = metas.length;
      metas.push({ tiles, solid: false });
      compCache.set(key, out);
      return out;
    };

    /* ---- FireRed edge autotiling, taken from the real FireRed maps ---- */
    // Sand path, stone road, sand beach, bridge and fountain plaza cells belong to one
    // connected path. Water counts as path too, so sand meets water without a grass fringe.
    const isPath = (c: string): boolean => c === ',' || c === ':' || c === 's' || c === 'b' || c === 'o' || c === '~';
    // A bridge counts as water here, so the river flows beside and under it with no earth bank against the deck.
    const isWater = (c: string): boolean => c === '~' || c === 'b';

    /** Final sand path metatile for a cell from its 8 neighbours (General 211..229, 258..261). */
    const sandFor = (nb: (dx: number, dy: number) => string): number => {
      const one = (id: number): number => def(id, 2);
      const n = isPath(nb(0, -1));
      const e = isPath(nb(1, 0));
      const s = isPath(nb(0, 1));
      const w = isPath(nb(-1, 0));
      const card = (n ? 1 : 0) | (e ? 2 : 0) | (s ? 4 : 0) | (w ? 8 : 0);
      if (card === 15) {
        // Path interior; each missing diagonal shows a grass corner (inner corner tile 258..261).
        const nw = !isPath(nb(-1, -1)), ne = !isPath(nb(1, -1)), sw = !isPath(nb(-1, 1)), se = !isPath(nb(1, 1));
        if (!nw && !ne && !sw && !se) return one(220);
        return compose([nw ? 258 : 220, ne ? 259 : 220, sw ? 260 : 220, se ? 261 : 220]);
      }
      switch (card) {
        case 14: return one(212); // top edge (no path to the north)
        case 11: return one(228); // bottom edge
        case 7: return one(219); // left edge
        case 13: return one(221); // right edge
        case 6: return one(211); // top-left outer corner (path runs east and south)
        case 12: return one(213); // top-right outer corner
        case 3: return one(227); // bottom-left outer corner
        case 9: return one(229); // bottom-right outer corner
        case 5: return compose([219, 221, 219, 221]); // 1-wide vertical strip: fringe left and right
        case 10: return compose([212, 212, 228, 228]); // 1-wide horizontal strip: fringe top and bottom
        case 1: return compose([219, 221, 227, 229]); // dead end pointing north
        case 4: return compose([211, 213, 219, 221]); // dead end pointing south
        case 2: return compose([211, 212, 227, 228]); // dead end pointing east
        case 8: return compose([212, 213, 228, 229]); // dead end pointing west
        default: return compose([211, 213, 227, 229]); // single isolated tile: fringe on all sides
      }
    };

    /** Water metatile from the neighbours: earth banks on the top, left and right sides (General 288..300). */
    const waterFor = (nb: (dx: number, dy: number) => string): number => {
      const n = isWater(nb(0, -1));
      const w = isWater(nb(-1, 0));
      const e = isWater(nb(1, 0));
      if (!n) return !w ? 288 : !e ? 289 : 291; // top row: corner / corner / top bank
      if (!w) return 298; // left bank
      if (!e) return 300; // right bank
      return 299; // open water
    };

    // FireRed water animation: metatile 299 and its bank edges all use tiles 416..419 (0x1a0..0x1a3),
    // which the game swaps for the 8 frames of the General water animation. Build all frames
    // once; drawWorldLayer picks the frame from the clock and every water cell stays in sync.
    const waterAnims = new Map<number, number>();
    const waterDef = (id: number): number => {
      const hit = waterAnims.get(id);
      if (hit !== undefined) return hit;
      const frames: number[] = [];
      for (let f = 0; f < anim.length; f += 1) {
        const mid = def(id, 2, false, f);
        if (!mid) return 0;
        frames.push(mid);
      }
      if (!frames.length) return 0;
      metas[frames[0]].anim = frames;
      waterAnims.set(id, frames[0]);
      return frames[0];
    };

    /* ---- Wooden bridges, taken from the real FireRed maps ---- */
    // North-south bridge: the FireRed Nugget Bridge (Route 24) planks, rails and entry beam from
    // the Cerulean City secondary tileset. A FireRed bridge is five cells wide with grass on its
    // outer halves; bridgeCell stitches the wooden middle into 16 px cells, so a one-cell-wide
    // bridge still shows the real FireRed rail posts, planks and white entry posts.
    const cerPx = new Map<number, Uint8ClampedArray>();
    const cerPiece = (sid: number): Uint8ClampedArray => {
      let px = cerPx.get(sid);
      if (!px) {
        px = pixelsOf(FR_CER_META[sid] ?? [], -1, true);
        cerPx.set(sid, px);
      }
      return px;
    };
    const bridgeCells = new Map<string, number>();
    const bridgeCell = (key: string, parts: Array<[number, number, number]>): number => {
      const hit = bridgeCells.get(key);
      if (hit !== undefined) return hit;
      const img = new Uint8ClampedArray(16 * 16 * 4);
      let dx = 0;
      for (const [sid, sx, w] of parts) {
        blit(img, 16, cerPiece(sid), 16, sx, 0, dx, 0, w, 16);
        dx += w;
      }
      const idOut = metas.length;
      metas.push({ tiles: tilesOf(img), solid: false, kind: 'bridge' });
      bridgeCells.set(key, idOut);
      return idOut;
    };

    /**
     * Ground metatile for a bridge cell (terrain 'b'). Everything is built on first use, so maps
     * without bridges add no bridge tiles. Maps today only have straight spans.
     * - North-south spans (Nugget Bridge): white entry posts + grey beam at the north end, then
     *   rail + planks + rail rows that alternate so the rail posts repeat. Column crops from the
     *   Cerulean pieces: entry = S69 post + S70 beam + S71 post; even = S110 + S101 + S111;
     *   odd = S77 + S101 + S79.
     * - East-west spans (Bond Bridge): General 445/446/447 top row (dark upper edge and dark
     *   end edges) then 453/454/455 woven plank rows, with end pieces where the bridge stops.
     */
    const bridgeFor = (nb: (dx: number, dy: number) => string, y: number): number => {
      const across = nb(-1, 0) === 'b' || nb(1, 0) === 'b';
      const along = nb(0, -1) === 'b' || nb(0, 1) === 'b';
      if (along && !across) {
        if (nb(0, -1) !== 'b') return bridgeCell('ns-top', [[69, 9, 6], [70, 6, 4], [71, 1, 6]]);
        return y & 1
          ? bridgeCell('ns-even', [[110, 8, 4], [101, 4, 8], [111, 4, 4]])
          : bridgeCell('ns-odd', [[77, 8, 4], [101, 4, 8], [79, 4, 4]]);
      }
      const left = nb(-1, 0) !== 'b';
      const right = nb(1, 0) !== 'b';
      if (nb(0, -1) !== 'b') return def(left ? 445 : right ? 447 : 446, 2);
      return def(left ? 453 : right ? 455 : 454, 2);
    };

    /**
     * Water right below an east-west bridge draws the bridge's lower beam and shadow instead of
     * open water: General 461 at the left end, 462 along the rest (0 for any other water). The
     * water inside them is the General water animation, so they play the same 8 frames.
     */
    const bridgeShadow = (nb: (dx: number, dy: number) => string): number => {
      if (nb(0, -1) !== 'b' || (nb(-1, -1) !== 'b' && nb(1, -1) !== 'b')) return 0;
      return waterDef(nb(-1, -1) === 'b' ? 462 : 461);
    };

    /* ---- One-cell trees, cut from the FireRed tree art ---- */
    // FireRed draws a round tree as a 2x2 block of metatiles: crown top 28/29 and crown base
    // with the trunk 36/37 (left/right halves of the same tree). Our maps place trees one cell
    // apart, so splice() cuts the middle 16 pixels out of the crown top and out of the crown
    // base: right half of 28 + left half of 29 is the 16 px crown, right half of 36 + left
    // half of 37 is the 16 px cell with the trunk. Every pixel is FireRed's own tree art.
    const spliceCache = new Map<string, number>();
    const splice = (a: number, b: number, solid = false): number => {
      const key = `${a}|${b}|${solid ? 1 : 0}`;
      const hit = spliceCache.get(key);
      if (hit !== undefined) return hit;
      const ea = FR_META[a];
      const eb = FR_META[b];
      if (!ea || !eb) return 0;
      const pa = pixelsOf(ea, -1, false);
      const pb = pixelsOf(eb, -1, false);
      const img = new Uint8ClampedArray(16 * 16 * 4);
      for (let y = 0; y < 16; y += 1) {
        for (let x = 0; x < 8; x += 1) {
          const li = (y * 16 + 8 + x) * 4; // right half of a
          const ri = (y * 16 + x) * 4; // left half of b
          for (let k = 0; k < 4; k += 1) {
            img[(y * 16 + x) * 4 + k] = pa[li + k];
            img[(y * 16 + 8 + x) * 4 + k] = pb[ri + k];
          }
        }
      }
      const out = metas.length;
      metas.push({ tiles: tilesOf(img), solid });
      spliceCache.set(key, out);
      return out;
    };
    const treeCrown = (): number => splice(28, 29);
    const treeBase = (): number => splice(36, 37, true);

    const table: FireRedGround = {
      ground(ch, variant, nb, y) {
        switch (ch) {
          case ',':
          case ':':
          case 's':
          case 'o':
            return sandFor(nb);
          case 'b':
            return bridgeFor(nb, y);
          case '~': {
            const shadow = bridgeShadow(nb);
            return shadow || waterDef(waterFor(nb));
          }
          case '"':
            return def(13, 2); // FireRed tall grass
          case 'f':
            return def(4, 2); // FireRed flowers
          case 'j':
            // FireRed ledge: end caps 176/177, middle 135.
            return def(nb(-1, 0) !== 'j' ? 176 : nb(1, 0) !== 'j' ? 177 : 135, 2);
          default:
            // Grass right below a water body carries the FireRed earth bank along its top.
            if (nb(0, -1) === '~') return def(307, 2);
            return def(GRASS[variant & 3], 2);
        }
      },
      object(ch, variant, nb) {
        if (ch === 'T') return { obj: treeBase(), top: 0 };
        // Round bush (General 5): bushes, rocks, hedges and the old lamp spots.
        if (ch === 'P' || ch === 'r' || ch === '=' || ch === 'l') return { obj: def(5, 2, true), top: 0 };
        if (ch === 'F') {
          // FireRed grey rail fence: a vertical run uses top cap 236, post 244, bottom cap 252;
          // a horizontal run uses body 223 and end 231 (as on FireRed Cerulean City).
          const up = nb(0, -1) === 'F';
          const down = nb(0, 1) === 'F';
          if (up || down) return { obj: def(!up ? 236 : !down ? 252 : 244, 2, true), top: 0 };
          const right = nb(1, 0) === 'F';
          if (nb(-1, 0) === 'F' || right) return { obj: def(right ? 223 : 231, 2, true), top: 0 };
          return { obj: def(236, 2, true), top: 0 };
        }
        return { obj: 0, top: 0 };
      },
      treeTop() {
        return treeCrown();
      },
    };
    tallFlatId = def(13, 2);
    ready = true;
    return table;
  } catch {
    ready = false;
    return null;
  }
}

/** True once the FireRed ground tiles have been installed. */
export function fireRedGroundReady(): boolean {
  return ready;
}

/** Flat metatile id of the FireRed tall grass (0 when unavailable). */
export function fireRedTallFlatId(): number {
  return tallFlatId;
}
