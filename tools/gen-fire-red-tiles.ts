// Rebuilds src/game/fireRedTilesData.ts from the FireRed tilesets (pret/pokefirered):
// General, Pallet Town and Cerulean City. See tools/README.md for how to run it.
import { readFileSync, writeFileSync } from 'node:fs';
import { REPO_ROOT, fireRedDir, readMeta } from './fire-red-common';

const P = fireRedDir('gen-fire-red-tiles.ts');
const OUT = `${REPO_ROOT}/src/game/fireRedTilesData.ts`;

// Tiles and palettes: the General primary tileset (7 colour banks) and the Pallet Town secondary
// tileset (8 colour banks). The Cerulean City tiles are added further down for the bridge.
const genTiles = readFileSync(P + 'data/tilesets/primary/general/tiles.4bpp');
const secTiles = readFileSync(P + 'data/tilesets/secondary/pallet_town/tiles.4bpp');
const palBufs: Buffer[] = [];
for (const f of ['00', '01', '02', '03', '04', '05', '06']) palBufs.push(readFileSync(P + `data/tilesets/primary/general/palettes/${f}.gbapal`));
for (const f of ['00', '01', '02', '03', '04', '05', '06', '07']) palBufs.push(readFileSync(P + `data/tilesets/secondary/pallet_town/palettes/${f}.gbapal`));
const pals = Buffer.concat(palBufs);
const gmt = readFileSync(P + 'data/tilesets/primary/general/metatiles.bin');
const smt = readFileSync(P + 'data/tilesets/secondary/pallet_town/metatiles.bin');

// General metatiles the game uses:
//   flowers 4, bush 5, grass 8/9/16/17, tall grass 13, trees 28/29 crown + 36/37 base
//   (spliced into one-cell trees), ledges 135 with end caps 176/177,
//   sand path set 211/212/213/219/220/221/227/228/229/258/259/260/261,
//   grey rail fence: horizontal body 223 + end 231, vertical top cap 236 + post 244 + bottom cap 252,
//   water set 288/289/290/291/292/298/299/300, grass bank below water 307,
//   wooden bridge (Bond Bridge, Three Island): 445/446/447 top row, 453/454/455 deck row,
//   461/462 bottom beam and shadow over water.
const USED = [4, 5, 8, 9, 13, 16, 17, 28, 29, 36, 37, 135, 176, 177, 211, 212, 213, 219, 220, 221, 223, 227, 228, 229, 231, 236, 244, 252, 258, 259, 260, 261, 288, 289, 290, 291, 292, 298, 299, 300, 307, 445, 446, 447, 453, 454, 455, 461, 462];
const meta: Record<number, number[]> = {};
for (const id of USED) meta[id] = readMeta(id >= 640 ? smt : gmt, id >= 640 ? id - 640 : id);

// FireRed General water animation: 8 frames replacing VRAM tiles 416..463. Every water metatile
// here uses tiles 416..419 (0x1a0..0x1a3), so keep the first 4 tiles (128 bytes) of each frame.
const anim: string[] = [];
for (let f = 0; f < 8; f += 1) {
  const buf = readFileSync(P + `data/tilesets/primary/general/anim/water_current_landwatersedge/${f}.4bpp`);
  anim.push(buf.subarray(0, 4 * 32).toString('base64'));
}

// Cerulean City secondary tileset: the wooden bridge pieces of Route 24 / Route 25 (Nugget Bridge).
// Metatiles: 69/70/71 entry posts and grey beam, 77/79/101/110/111 deck planks and rail posts.
// They only use General colour banks (0, 2, 5), so no extra palette data is needed.
const cerTiles = readFileSync(P + 'data/tilesets/secondary/cerulean_city/tiles.4bpp');
const cerMt = readFileSync(P + 'data/tilesets/secondary/cerulean_city/metatiles.bin');
const CER_USED = [69, 70, 71, 77, 79, 101, 110, 111];
const cerMeta: Record<number, number[]> = {};
for (const id of CER_USED) cerMeta[id] = readMeta(cerMt, id);

const ts = [
  '/* Generated from pret/pokefirered tilesets (FireRed General + Pallet Town + Cerulean City). Do not edit by hand. */',
  `export const FR_PRIM_B64 = '${genTiles.toString('base64')}';`,
  `export const FR_SEC_B64 = '${secTiles.toString('base64')}';`,
  `export const FR_PALS_B64 = '${pals.toString('base64')}';`,
  `export const FR_META: Record<number, number[]> = ${JSON.stringify(meta)};`,
  `export const FR_CER_B64 = '${cerTiles.toString('base64')}';`,
  `export const FR_CER_META: Record<number, number[]> = ${JSON.stringify(cerMeta)};`,
  `export const FR_WATER_ANIM: string[] = ${JSON.stringify(anim)};`,
  '',
].join('\n');
writeFileSync(OUT, ts);
console.log('wrote', OUT, ts.length, 'bytes; metas', USED.length, 'cer metas', CER_USED.length, 'anim frames', anim.length);
