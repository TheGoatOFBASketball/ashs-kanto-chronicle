/**
 * Generates src/game/fireRedLayoutData.ts from a pret/pokefirered checkout.
 *
 *   POKEFIRERED_DIR=C:/Users/chris/pokefirered bun run tools/gen-fire-red-layouts.ts
 *
 * The output embeds, for the 40 Kanto overworld maps of this game:
 *   - the raw map.bin block grid of the matching FireRed layout (size, metatile id, collision)
 *   - the metatile attribute table and the metatile -> tile map (metatiles.bin) of the General
 *     primary tileset and of every secondary tileset those layouts use
 *   - the secondary tileset graphics (tiles.4bpp) and the 6 palettes (07-12) of each tileset
 *     that FireRed loads into palette banks 7-12 (see LoadTilesetPalette in src/fieldmap.c)
 *   - the animated tile strips of FireRed (src/tileset_anims.c): General water and flowers,
 *     Celadon City fountain
 * The primary General graphics and palettes already live in fireRedTilesData.ts.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireRedDir, REPO_ROOT } from './fire-red-common';

const ROOT = fireRedDir('gen-fire-red-layouts.ts');
const OUT = join(REPO_ROOT, 'src', 'game', 'fireRedLayoutData.ts');

/** Our map id -> FireRed layout name. */
const MAPS: Record<string, string> = {
  PalletTown: 'PalletTown_Layout',
  Route1: 'Route1_Layout',
  ViridianCity: 'ViridianCity_Layout',
  ViridianForest: 'ViridianForest_Layout',
  PewterCity: 'PewterCity_Layout',
  Route3: 'Route3_Layout',
  CeruleanCity: 'CeruleanCity_Layout',
  Route24: 'Route24_Layout',
  Route6: 'Route6_Layout',
  VermilionCity: 'VermilionCity_Layout',
  CeladonCity: 'CeladonCity_Layout',
  SaffronCity: 'SaffronCity_Layout',
  LavenderTown: 'LavenderTown_Layout',
  FuchsiaCity: 'FuchsiaCity_Layout',
  CinnabarIsland: 'CinnabarIsland_Layout',
  IndigoPlateau_Exterior: 'IndigoPlateau_Exterior_Layout',
  Route2: 'Route2_Layout',
  Route4: 'Route4_Layout',
  Route5: 'Route5_Layout',
  Route7: 'Route7_Layout',
  Route8: 'Route8_Layout',
  Route9: 'Route9_Layout',
  Route10: 'Route10_Layout',
  Route11: 'Route11_Layout',
  Route12: 'Route12_Layout',
  Route13: 'Route13_Layout',
  Route14: 'Route14_Layout',
  Route15: 'Route15_Layout',
  Route16: 'Route16_Layout',
  Route17: 'Route17_Layout',
  Route18: 'Route18_Layout',
  Route25: 'Route25_Layout',
  MtMoon_1F: 'MtMoon_1F_Layout',
  MtMoon_B1F: 'MtMoon_B1F_Layout',
  MtMoon_B2F: 'MtMoon_B2F_Layout',
  RockTunnel_1F: 'RockTunnel_1F_Layout',
  RockTunnel_B1F: 'RockTunnel_B1F_Layout',
  DiglettsCave_B1F: 'DiglettsCave_B1F_Layout',
  DiglettsCave_NorthEntrance: 'DiglettsCave_NorthEntrance_Layout',
  DiglettsCave_SouthEntrance: 'DiglettsCave_SouthEntrance_Layout',
};

const SECS = [
  'pallet_town', 'viridian_city', 'viridian_forest', 'pewter_city', 'cerulean_city', 'vermilion_city',
  'celadon_city', 'saffron_city', 'lavender_town', 'fuchsia_city', 'cinnabar_island', 'indigo_plateau',
  'cave', 'rock_tunnel', 'digletts_cave',
];

const layouts = JSON.parse(readFileSync(join(ROOT, 'data/layouts/layouts.json'), 'utf8'));
const list: any[] = Array.isArray(layouts) ? layouts : layouts.layouts;
const secDirOf = (lay: any): string => String(lay.secondary_tileset).replace('gTileset_', '').replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
const b64 = (buf: Buffer): string => buf.toString('base64');

const genAttrs = readFileSync(join(ROOT, 'data/tilesets/primary/general/metatile_attributes.bin'));
const genMetas = readFileSync(join(ROOT, 'data/tilesets/primary/general/metatiles.bin'));
const ts: Record<string, { t: string; p: string; m: string }> = {};
const secAttrs: Record<string, string> = {};
for (const sec of SECS) {
  const dir = join(ROOT, 'data/tilesets/secondary', sec);
  const tiles = readFileSync(join(dir, 'tiles.4bpp'));
  // Secondary tilesets load their palette files 07..12 into palette banks 7..12
  // (LoadTilesetPalette: tileset->palettes[NUM_PALS_IN_PRIMARY], 6 palettes).
  const pal: Buffer[] = [];
  for (let i = 7; i < 13; i += 1) pal.push(readFileSync(join(dir, 'palettes', `${String(i).padStart(2, '0')}.gbapal`)));
  ts[sec] = { t: b64(tiles), p: b64(Buffer.concat(pal)), m: b64(readFileSync(join(dir, 'metatiles.bin'))) };
  secAttrs[sec] = b64(readFileSync(join(dir, 'metatile_attributes.bin')));
}
const metaCount = (buf: Buffer, name: string): void => {
  if (buf.length % 16 !== 0) throw new Error(`${name}: metatiles.bin size ${buf.length} is not a multiple of 16`);
  console.log(`${name}: ${buf.length / 16} metatiles`);
};
metaCount(genMetas, 'general');

const maps: Record<string, { w: number; h: number; sec: string; blocks: string }> = {};
for (const [key, layName] of Object.entries(MAPS)) {
  const lay = list.find((l: any) => l.name === layName);
  if (!lay) throw new Error(`layout not found: ${layName}`);
  const blocks = readFileSync(join(ROOT, lay.blockdata_filepath));
  const w: number = lay.width;
  const h: number = lay.height;
  if (blocks.length !== w * h * 2) throw new Error(`${layName}: block size ${blocks.length} != ${w}x${h}`);
  const sec = secDirOf(lay);
  if (!ts[sec]) throw new Error(`${layName}: tileset ${sec} not embedded`);
  maps[key] = { w, h, sec, blocks: b64(blocks) };
  console.log(`${key}: ${w}x${h} sec=${sec} blocks=${blocks.length}`);
}

// Tileset animations played by FireRed (src/tileset_anims.c). Each strip replaces the tiles
// [start, start + count) of the General tileset (0..639) or of a secondary tileset (640..1023):
//   general      : water    (tiles 416..463, 8 frames), flowers (tiles 508..511, 5 frames)
//   celadon_city : fountain (tiles 744..751 = local tiles 104..111, 5 frames)
const animStrip = (dir: string, start: number, frames: number): { start: number; frames: string[] } => {
  const out: string[] = [];
  let size = Infinity;
  for (let f = 0; f < frames; f += 1) {
    const buf = readFileSync(join(dir, `${f}.4bpp`));
    if (buf.length % 32 !== 0) throw new Error(`${dir}/${f}.4bpp: size ${buf.length} is not a whole number of tiles`);
    if (buf.length < size) size = buf.length; // a shorter frame drops only unused tail tiles
    out.push(b64(buf));
  }
  console.log(`anim ${dir}: start=${start} tiles=${size / 32} frames=${frames}`);
  return { start, frames: out };
};
const anims: Record<string, Array<{ start: number; frames: string[] }>> = {
  general: [
    animStrip(join(ROOT, 'data/tilesets/primary/general/anim/water_current_landwatersedge'), 416, 8),
    animStrip(join(ROOT, 'data/tilesets/primary/general/anim/flower'), 508, 5),
  ],
  celadon_city: [animStrip(join(ROOT, 'data/tilesets/secondary/celadon_city/anim/fountain'), 744, 5)],
};

const lines: string[] = [];
lines.push('// Generated by tools/gen-fire-red-layouts.ts from pret/pokefirered. Do not edit by hand.');
lines.push('// FireRed General + secondary tileset graphics, palettes, animated tile strips, metatile');
lines.push('// attributes and the raw block grid (base64 u16: 10-bit metatile id, 2-bit collision,');
lines.push('// 4-bit elevation) of 40 layouts.');
lines.push(`export const FRL_GEN_ATTRS = '${b64(genAttrs)}';`);
lines.push('');
lines.push(`export const FRL_GEN_METAS = '${b64(genMetas)}';`);
lines.push('');
lines.push('export const FRL_TS: Record<string, { t: string; p: string; m: string }> = {');
for (const [k, v] of Object.entries(ts)) lines.push(`  ${k}: { t: '${v.t}', p: '${v.p}', m: '${v.m}' },`);
lines.push('};');
lines.push('');
lines.push('export const FRL_SEC_ATTRS: Record<string, string> = {');
for (const [k, v] of Object.entries(secAttrs)) lines.push(`  ${k}: '${v}',`);
lines.push('};');
lines.push('');
lines.push(`export const FRL_ANIM: Record<string, Array<{ start: number; frames: string[] }>> = ${JSON.stringify(anims)};`);
lines.push('');
lines.push('export const FRL_MAPS: Record<string, { w: number; h: number; sec: string; blocks: string }> = {');
for (const [k, v] of Object.entries(maps)) lines.push(`  ${k}: { w: ${v.w}, h: ${v.h}, sec: '${v.sec}', blocks: '${v.blocks}' },`);
lines.push('};');
lines.push('');
writeFileSync(OUT, lines.join('\n'));
console.log(`wrote ${OUT} (${lines.join('\n').length} bytes)`);
