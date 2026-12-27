// Shared setup for the FireRed data generators in this folder.
// They read pret/pokefirered, the decompilation project whose data builds the FireRed ROM.
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Repository root: the folder that holds src/ and tools/. */
export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Folder of the pret/pokefirered checkout, with a trailing slash.
 * Uses the first plain argument, else POKEFIRERED_DIR, else a pokefirered folder next to this repo.
 * Prints help for -h/--help. Stops with a usage note when the folder cannot be used.
 */
export function fireRedDir(script: string): string {
  const args = process.argv.slice(2);
  if (args.includes('-h') || args.includes('--help')) {
    console.log(`Usage: bun tools/${script} <path-to-pokefirered-checkout>`);
    console.log('   or: set POKEFIRERED_DIR to the pokefirered folder');
    console.log('       (without either, a pokefirered folder next to this repo is used)');
    process.exit(0);
  }
  const arg = args.find((a) => !a.startsWith('-'));
  const dir = resolve(arg ?? process.env.POKEFIRERED_DIR ?? resolve(REPO_ROOT, '..', 'pokefirered'));
  const run = `Run: bun tools/${script} <path-to-pokefirered-checkout>   (or set POKEFIRERED_DIR)`;
  // Files that git stores in pokefirered: layouts, metatile lists.
  const tracked = [
    'data/layouts/layouts.json',
    'data/tilesets/primary/general/metatiles.bin',
    'data/tilesets/secondary/pallet_town/metatiles.bin',
    'data/tilesets/secondary/cerulean_city/metatiles.bin',
  ];
  if (!tracked.every((f) => existsSync(`${dir}/${f}`))) {
    console.error(`pret/pokefirered checkout not found in: ${dir}`);
    console.error(run);
    process.exit(1);
  }
  // Files the pokefirered build makes from PNG and PAL sources; git does not store them.
  const built = [
    'data/tilesets/primary/general/tiles.4bpp',
    'data/tilesets/primary/general/palettes/00.gbapal',
    'data/tilesets/secondary/pallet_town/tiles.4bpp',
  ];
  if (!built.every((f) => existsSync(`${dir}/${f}`))) {
    console.error(`The pokefirered build files (.4bpp tiles, .gbapal palettes) are missing in: ${dir}`);
    console.error('Git does not store them. Run `make` once in the pokefirered folder to make them,');
    console.error('then run this script again. ' + run);
    process.exit(1);
  }
  return `${dir}/`;
}

/** Read one metatile entry (8 16-bit values) from a pokefirered metatiles.bin buffer. */
export function readMeta(buf: Buffer, id: number): number[] {
  const e: number[] = [];
  for (let k = 0; k < 8; k += 1) e.push(buf.readUInt16LE(id * 16 + k * 2));
  return e;
}
