# Data generators

These scripts rebuild the generated FireRed data files in `src/game/` from the decompilation
project [pret/pokefirered](https://github.com/pret/pokefirered). Run them only when you want to
change those data files. The game does not need them to build.

| Script | Writes | Reads from pokefirered |
| --- | --- | --- |
| `gen-fire-red-tiles.ts` | `src/game/fireRedTilesData.ts` | `data/tilesets/` (General, Pallet Town, Cerulean City) |
| `gen-fire-red-kits.ts` | `src/game/fireRedBuildingData.ts` | the town maps in `data/layouts/` and `data/tilesets/` |
| `gen-fire-red-layouts.ts` | `src/game/fireRedLayoutData.ts` | `data/layouts/` (the 16 overworld maps) and `data/tilesets/` (General + the 12 town and route tilesets) |

## Before you run

1. Install [Bun](https://bun.sh). The scripts run with `bun`.
2. Get a pret/pokefirered checkout, for example `git clone https://github.com/pret/pokefirered`.
3. Make the files the scripts read. Git does not store the `.4bpp` tile files, the `.gbapal`
   palette files or the water animation `.4bpp` frames in that tree; the pokefirered build
   makes them from its PNG and PAL sources. Run `make` once in the pokefirered folder. Follow
   the pret/pokefirered README for the tools it needs (for example devkitARM). The scripts do
   not use the ROM itself, only the data files that the build leaves in `data/`.

If these files are missing, the scripts stop with a note that says so.

## Run

From the repository root, pass the path to your pokefirered folder:

    bun tools/gen-fire-red-tiles.ts C:/path/to/pokefirered
    bun tools/gen-fire-red-kits.ts C:/path/to/pokefirered
    bun tools/gen-fire-red-layouts.ts C:/path/to/pokefirered

You can set the folder once with the `POKEFIRERED_DIR` environment variable instead.
Without either, the scripts look for a `pokefirered` folder next to this repository.
Use the form for your shell:

    # Git Bash
    POKEFIRERED_DIR=C:/path/to/pokefirered bun tools/gen-fire-red-tiles.ts
    # PowerShell
    $env:POKEFIRERED_DIR="C:/path/to/pokefirered"; bun tools/gen-fire-red-tiles.ts

Add `--help` to see this usage from the script itself.

Each script prints the file it wrote. After that, run `bun install` (first time only) and
`bun run build` to check that the game still compiles, and commit the changed data file.

## What the scripts do

- `gen-fire-red-tiles.ts` copies the General, Pallet Town and Cerulean City tiles and palettes,
  the metatiles the game uses (grass, sand paths, water, ledges with their end caps, tree crown
  and tree base pieces, flowers, bushes, the grey rail fence, tall grass and the wooden bridge
  pieces) and the 8 frames of the General water animation.
- `gen-fire-red-kits.ts` reads the FireRed town maps block by block. The `KITS` list names, for
  each kit, a town and the block coordinates of a building on that map. The script cuts the
  building out (door-aligned), copies its metatiles, and adds the tileset pixels and palettes
  the kits need. To add a kit, look up the building's block coordinates on the FireRed town map
  (the layouts are plain grids in `data/layouts/`, shown by any Pokémon map viewer) and add a
  line to `KITS`.
- `gen-fire-red-layouts.ts` copies the real FireRed overworld layouts of the 16 maps in this
  game (the raw block grid of `data/layouts/<Name>/map.bin` with size), the metatile -> tile
  map (`metatiles.bin`) and metatile attributes (behavior, layer type) of the General tileset
  and of every secondary tileset those layouts use, plus the secondary tileset graphics, the
  palettes 07-12 that FireRed loads into colour banks 7-12, and the animated tile strips of
  the General tileset (water, flowers) and Celadon City (fountain). `src/game/fireRedLayout.ts`
  draws the maps from this data.

The scripts share the folder lookup and metatile reader in `fire-red-common.ts`.
