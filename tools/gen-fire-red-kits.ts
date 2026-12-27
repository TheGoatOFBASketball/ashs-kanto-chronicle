// Rebuilds src/game/fireRedBuildingData.ts from pret/pokefirered: building and sign metatile kits
// cut (door-aligned) from the real FireRed town layouts, plus the tileset pixels and palettes
// those kits use. See tools/README.md for how to run it.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { REPO_ROOT, fireRedDir, readMeta } from './fire-red-common';

const P = fireRedDir('gen-fire-red-kits.ts');
const OUT = `${REPO_ROOT}/src/game/fireRedBuildingData.ts`;

// --- town layouts (maps): layouts.json gives the map size, block data file and secondary tileset ---
const L = JSON.parse(readFileSync(P + 'data/layouts/layouts.json', 'utf8')); const layouts: any[] = Array.isArray(L) ? L : (L.layouts ?? Object.values(L));
const gmt = readFileSync(P + 'data/tilesets/primary/general/metatiles.bin');
const layoutOf = (town: string) => layouts.find((x: any) => x.name === `${town}_Layout` || x.name === `${town}_Exterior_Layout` || (town === 'IslandHarbor' && x.name === 'Island_Harbor_Layout'));
const secDirOf = (town: string) => layoutOf(town).secondary_tileset.replace('gTileset_', '').replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase();

interface Src { town: string; x: number; y: number; w: number; h: number; door: number; grid: number[][]; sec: string; }
const srcCache: Record<string, Src> = {};
/** Copy the metatile grid of the w x h block rectangle at (x, y) on a FireRed town map. */
function source(town: string, x: number, y: number, w: number, h: number, door: number): Src {
  const k = `${town}:${x},${y},${w},${h}`;
  if (srcCache[k]) return srcCache[k];
  const l = layoutOf(town);
  const map = readFileSync(P + l.blockdata_filepath); const W = l.width;
  const grid: number[][] = [];
  for (let ry = 0; ry < h; ry += 1) { const row: number[] = []; for (let rx = 0; rx < w; rx += 1) row.push(map.readUInt16LE(((y + ry) * W + x + rx) * 2) & 0x3ff); grid.push(row); }
  const s: Src = { town, x, y, w, h, door, grid, sec: secDirOf(town) };
  srcCache[k] = s;
  return s;
}

/** Pick which source columns to keep when a kit is narrower or wider than the building on the map. */
function fitCols(sw: number, srcDoor: number, dw: number, dstDoor: number): number[] {
  const left = Array.from({ length: srcDoor }, (_, i) => i);
  const right = Array.from({ length: sw - srcDoor - 1 }, (_, i) => srcDoor + 1 + i);
  const pick = (pool: number[], n: number, outerFirst: boolean): number[] => {
    if (n <= 0) return [];
    if (pool.length === 0) return Array(n).fill(srcDoor);
    if (n === pool.length) return pool.slice();
    if (n === 1) return [outerFirst ? pool[0] : pool[pool.length - 1]];
    if (n < pool.length) {
      const out: number[] = [];
      for (let i = 0; i < n; i += 1) out.push(pool[Math.round((i * (pool.length - 1)) / (n - 1))]);
      return out;
    }
    const out: number[] = [];
    for (let i = 0; i < n; i += 1) {
      if (outerFirst) out.push(i === 0 ? pool[0] : pool[(i - 1) % pool.length]);
      else out.push(i === n - 1 ? pool[pool.length - 1] : pool[i % pool.length]);
    }
    return out;
  };
  return [...pick(left, dstDoor, true), srcDoor, ...pick(right, dw - dstDoor - 1, false)];
}

interface KitDef { name: string; src: Src; rows: number[]; w: number; h: number; door: number; }
const KITS: KitDef[] = [];
const add = (name: string, s: Src, rows: number[], w: number, h: number, door: number) => KITS.push({ name, src: s, rows, w, h, door });

// --- source blocks measured from the real FireRed town layouts ---
const HOUSE = source('PalletTown', 5, 3, 5, 5, 1);        // player's house, orange roof; cols x5..9, door x6
const LAB = source('PalletTown', 13, 9, 7, 5, 3);        // Oak's lab; door x16 (index 3)
const CENTER = source('PewterCity', 15, 21, 5, 5, 2);    // Pokemon Center, red roof; door x17 (index 2)
const MART = source('ViridianCity', 34, 16, 4, 4, 2);    // Poke Mart, blue roof; door x36 (index 2)
const GYM5 = source('ViridianCity', 33, 6, 6, 5, 3);     // Viridian Gym (6 wide), door x36 (index 3)
const GYM6 = source('PewterCity', 12, 12, 7, 5, 3);      // Pewter Gym (7 wide), door x15 (index 3)
const SAFARI = source('FuchsiaCity', 22, 1, 6, 5, 2);    // Safari Zone entrance, door x24 (index 2)
const SILPH = source('SaffronCity', 29, 24, 9, 7, 4);    // Silph Co base, door x33 (index 4)
const TOWER = source('LavenderTown', 15, 0, 7, 7, 3);    // Pokemon Tower, door x18 (index 3)
const LEAGUE = source('IndigoPlateau', 6, 0, 11, 7, 5);  // Indigo Plateau gate, door x11 (index 5)
const ANNE = source('IslandHarbor', 0, 0, 17, 5, 8);     // harbor terminal (Island Harbor), door x8 (index 8)
const CORNER = source('CeladonCity', 31, 17, 7, 5, 3);    // Game Corner, Celadon City; door x34 (index 3)

// name, source block, source rows to keep, kit size (w x h tiles) and door column in the kit
add('house', HOUSE, [0, 1, 3, 4], 4, 3, 1);
add('lab', LAB, [0, 1, 2, 3, 4], 6, 4, 2);
add('rest', CENTER, [0, 1, 2, 3, 4], 5, 4, 2);
add('mart4', MART, [0, 1, 2, 3], 4, 3, 2);
add('mart5', MART, [0, 1, 1, 2, 3], 5, 4, 2);
add('mart6', MART, [0, 1, 1, 2, 3], 6, 4, 2);
add('gym5', GYM5, [0, 1, 2, 3, 4], 5, 4, 2);
add('gym6', GYM6, [0, 1, 2, 3, 4], 6, 4, 2);
add('safari6', SAFARI, [0, 1, 2, 3, 4], 6, 4, 2);
add('safari5', SAFARI, [0, 1, 2, 3, 4], 5, 4, 1);
add('silph', SILPH, [0, 1, 2, 4, 5, 6], 8, 5, 3);
add('tower', TOWER, [0, 1, 2, 3, 4, 5, 6], 8, 6, 3);
add('league', LEAGUE, [0, 1, 2, 3, 4, 5, 6], 8, 6, 3);
add('anne', ANNE, [0, 1, 1, 1, 2, 2], 7, 5, 3);
add('corner', CORNER, [0, 1, 2, 3, 4], 6, 4, 2);

// --- build kit grids: each cell is "g:<id>" for a General metatile or "<secondary tileset>:<id>" ---
const kits: Record<string, string[][]> = {};
const usedKeys = new Set<string>();
const keyOf = (s: Src, id: number) => (id < 640 ? `g:${id}` : `${s.sec}:${id - 640}`);
for (const k of KITS) {
  const cols = fitCols(k.src.w, k.src.door, k.w, k.door);
  const grid: string[][] = [];
  for (const r of k.rows) {
    const row: string[] = [];
    for (const c of cols) {
      const id = k.src.grid[r][c];
      const key = keyOf(k.src, id);
      usedKeys.add(key);
      row.push(key);
    }
    grid.push(row);
  }
  kits[k.name] = grid;
}

// --- metatile entries for every referenced FireRed metatile (plus the wooden signpost) ---
const secMetas: Record<string, Buffer> = {};
const metaOut: Record<string, number[]> = {};
usedKeys.add('g:3'); // wooden signpost metatile
for (const key of [...usedKeys].sort()) {
  const [t, n] = key.split(':');
  const id = +n;
  let mt: Buffer; let local: number;
  if (t === 'g') { mt = gmt; local = id; } else { if (!secMetas[t]) secMetas[t] = readFileSync(`${P}data/tilesets/secondary/${t}/metatiles.bin`); mt = secMetas[t]; local = id; }
  metaOut[key] = readMeta(mt, local);
}

// --- tileset data (tiles + palettes 00..09) for the secondary tilesets the kits use ---
const TS_NAMES = ['pallet_town', 'viridian_city', 'fuchsia_city', 'lavender_town', 'saffron_city', 'indigo_plateau', 'island_harbor', 'celadon_city'];
const tsData: Record<string, { t: string; p: string }> = {};
for (const ts of TS_NAMES) {
  const d = `${P}data/tilesets/secondary/${ts}/`;
  const tiles = readFileSync(d + 'tiles.4bpp');
  const palBufs: Buffer[] = [];
  for (let i = 0; i < 10; i += 1) { const f = `${d}palettes/0${i}.gbapal`; if (existsSync(f)) palBufs.push(readFileSync(f)); }
  tsData[ts] = { t: tiles.toString('base64'), p: Buffer.concat(palBufs).toString('base64') };
}

const out = [
  '/* Generated from pret/pokefirered tilesets and town layouts (buildings + sign). Do not edit by hand. */',
  `export const FRB_TS: Record<string, { t: string; p: string }> = ${JSON.stringify(tsData)};`,
  `export const FRB_META: Record<string, number[]> = ${JSON.stringify(metaOut)};`,
  `export const FRB_KITS: Record<string, string[][]> = ${JSON.stringify(kits)};`,
  `export const FRB_SIGN = 'g:3';`,
  '',
].join('\n');
writeFileSync(OUT, out);
console.log('wrote', OUT, out.length, 'bytes; kits', Object.keys(kits).length, 'meta', Object.keys(metaOut).length);
