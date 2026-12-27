/**
 * Original pixel art used only by the FireRed-style opening:
 * Gengar, Nidorino, Nidoran♀ and Professor Oak (plus a small grid renderer).
 * Gameplay sprites live in ../game/creatures.ts; these grids are larger
 * so they stay readable in the big intro shots.
 */

export interface GridDef {
  rows: string[];
  pal: Record<string, string>;
  width: number;
  height: number;
}

// Rows may be shorter than the widest row; the missing cells stay transparent.
const def = (rows: string[], pal: Record<string, string>): GridDef => ({
  rows,
  pal,
  width: Math.max(...rows.map((r) => r.length)),
  height: rows.length,
});

const GENGAR_PAL: Record<string, string> = {
  o: '#241436', p: '#7a4fa8', P: '#5a3784', h: '#a274d0', e: '#432668',
  r: '#e8483a', R: '#ff9a7a', k: '#2a1220', w: '#f6f2ff', W: '#c4bcdc', m: '#2a1238',
};

/** Gengar from the front: red eyes and a wide white grin. */
export const GENGAR_FRONT = def([
  '.....oo..........oo.....',
  '....oppo........oppo....',
  '...oppPpo......oppPpo...',
  '...opPePpo....oppePpo...',
  '..oppPePPpo..oppPePppo..',
  '..oppPPPPppooppPPPPppo..',
  '.oppPPppppppppppppppPPppo',
  '.opphpooooooooooooopohppo',
  '.opppoRrroPPPPPPorrRopppo',
  '.opppoRkroPPPPPPorkRopppo',
  '.oppppoorrppppppprroopppo',
  '.oppppppppppppppppppppppo',
  '.oppppooooooooooooooppppo',
  '.opppoRwkwkwkwkwkwkwRoppo',
  '.opppoWkwkwkwkwkwkwWRoppo',
  '.opppppokwkwkwkwkwopppppo',
  '..oppppPPoooooooPPpppppo.',
  '..opppPPpppppppppppPPppo.',
  '...opppPPPPPPPPPPPppppo..',
  '...opppoppppppppppppppo..',
  '...oppo.oppppppppppo.oppo',
  '..oooo..oooooooooooo..ooo',
  '........................',
], GENGAR_PAL);

/** Gengar from behind: spiky purple back for the fight shot. */
export const GENGAR_BACK = def([
  '....o...oo....oo...o....',
  '...opo..oPpo.oPpo.opo...',
  '...oppo.opPpooPPpo.oppo.',
  '..oppPpoopPPppPPpoopPppo',
  '.oppPPpppPPPPPPPPpppPPppo',
  '.oppPppppPPPPPPPPppppPppo',
  '.opPppppppPPPPPPppppppPpo',
  '.opPppppppppppppppppppPpo',
  '.opPppPppppppppppppPppPpo',
  '.oppPPPppppppppppppPPPppo',
  '..oppPPPppppppppppPPPppo.',
  '..opppPPPpppppppppPPPppo.',
  '...opppPPPpppppppPPPppo..',
  '...oppppPPpppppppPPppppo.',
  '..oppppppPpppppppPppppppo',
  '..opppppppppppppppppppppo',
  '..opppPppppppppppppppPppo',
  '..opppPPpppppppppppPPpppo',
  '...oppppPppppppppPpppppo.',
  '...opppo.oppppppppo.oppo.',
  '...oppo...oooooooo...opo.',
  '..opppo..oppo..oppo..oppo',
  '..oooo...ooo....ooo...ooo',
], GENGAR_PAL);

const NIDO_PAL: Record<string, string> = {
  o: '#2f1c50', p: '#9c6ad4', P: '#7646ac', h: '#c79af2', e: '#d45c7c',
  r: '#e8483a', R: '#ff9a7a', k: '#2a1220', g: '#f2e2b0', G: '#c8aa6a',
  w: '#f6f2ff', m: '#3a1638', M: '#e06a8a',
};

/** Nidorino facing left: horn, big ears and red eye. */
export const NIDORINO = def([
  '.......oooo...oooo..........',
  '......oppepo.oppepo.........',
  '.....opPePpoopPePppo........',
  '...gGoppPePPppPePPpoo.opo...',
  '..gGGGoppPPPPPPPPPPppooppPo..',
  '.gGGGGoppPPPPPPPPPPpppPPppo..',
  '..oooooopPPPPPPPPPPppppPppPo.',
  '...opphpoRrroPPPPPPpppPpPpo..',
  '..opphporRkroPPPPPPppPpPppo..',
  '..opppporrrrpooPPPPppPpPppo..',
  '.oppPpooooppPPPPPPPppPpPppo..',
  '..oppPPppppppPPPPPPppPpPppo..',
  '...oppPPpppppPPPPPPppPpPpo...',
  '...oppoopppppooooPPppooooo...',
  '...oppo.opppo....oppo.oppo...',
  '...oppo.opppo....oppo.oppo...',
  '...oppo.oppoo....oppo.oppoo..',
  '...oooo.ooooo....oooo.ooooo..',
], NIDO_PAL);

/** Nidorino with its mouth open for the cry. */
export const NIDORINO_CRY = def(
  NIDORINO.rows.map((row, y) => {
    if (y === 9) return '..oppppoMmmMooPPPPppPpPppo...';
    if (y === 10) return '.oppPpoMmmMmpPPPPPPppPpPppo..';
    if (y === 11) return '..oppPPoMMmoPPPPPPPppPpPppo..';
    if (y === 12) return '...oppPPooopPPPPPPPppPpPpo...';
    return row;
  }),
  NIDO_PAL,
);

const NIDORAN_PAL: Record<string, string> = {
  o: '#33295e', p: '#9d9ce8', P: '#7a77cc', h: '#c6c4f8', e: '#e06a8a',
  r: '#e8483a', R: '#ff9a7a', k: '#2a1220', w: '#f6f2ff',
};

/** Nidoran♀, the Pokémon Oak lets out of its Poké Ball during the speech. */
export const NIDORAN_F = def([
  '....oo.....oo...',
  '...oppo...oppo..',
  '..opePpo.oppePo.',
  '..oppPpopppPppo.',
  '.oohppppppppppo.',
  '.ohpprRppprRppo.',
  '.oppprkpppkrppo.',
  '..opPppppppppPo.',
  '..opppppppppPPo.',
  '...oppppppPPpo..',
  '..opPppppPo.o...',
  '....oopppoPo....',
  '....opppppo.....',
  '....opooopo.....',
], NIDORAN_PAL);

const OAK_PAL: Record<string, string> = {
  o: '#2a2a4a', h: '#e2dcb8', H: '#b9b08e', s: '#ffe6cd', S: '#e2c1a0', w: '#ffffff', W: '#ccd5ea',
  p: '#ac94de', P: '#8373ac', k: '#cdbd73', K: '#a89858', b: '#8a5a3e', B: '#5a3a28', e: '#3a2a3c', m: '#9c5f48',
};

/** Professor Oak: lab coat, purple shirt, khaki trousers, one hand held out. */
export const OAK = def([
  '................ooo.............',
  '..............oohhhoo...........',
  '...........ooohhhhhhhoo.........',
  '..........ohHHhhhhhhhhhoo.......',
  '.........ohhhhhhhhhHHHhhho......',
  '........ohhhhhhhhhhHHHhhhho.....',
  '........ohHHhhhHHhhhhhHHHho.....',
  '........ohHHhhhhhhhhhhHHHho.....',
  '........ohhhshhsssshhssshho.....',
  '........ohhhseeesssseeeshho.....',
  '........ohhhseessssseesshho.....',
  '.........oooseessSSseeSsoo......',
  '...........osssssmmmssSso.......',
  '...........osssssssssssso.......',
  '...........oosSSSSSSSSsoo.......',
  '.........oowwwoSSSSSSowwwoo.....',
  '........owwwwwpsssssspwwwwwoo...',
  '.......ooWwwwwWpppppPWwwwwwWwo..',
  '.....oowwwwwwwWpppppPWwwwwwWwo..',
  '.oooowwwwwwwwwWpppppPWwwwwwWwo..',
  'ossWWwwwwWwwwwWpppppPWwwwwwWwo..',
  'sssWWwwwwWwwwwWppppppWwwwwwWwo..',
  'sSSWWwwwwWwwwwWeekkeessswwwWwo..',
  'ooSSoWWWWWwwwwWkkkkkKssswwwWwo..',
  '..oo.ooooWwwwwWkkkkkKWSSwwwwwo..',
  '........oWwwwwWkkkkkKWwwwwwwwo..',
  '........oWwwwwWkkkkkKWwwwwWoo...',
  '........oWwwwwWkkkkkKWwwwwWo....',
  '........oWWWWWWkkkkkKWWWWWWo....',
  '.........ookkkkkkkkkkkKKKoo.....',
  '..........okkkkkkkkkkkKKKo......',
  '..........okkkkkkkkkkkKKKo......',
  '..........okkkkkkkkkkkKKKo......',
  '..........okkkkkkkkkkkkkko......',
  '..........okkkkkKKkkkkkkKo......',
  '..........okkkkkKKkkkkkkKo......',
  '..........okkkkkKKkkkkkkKo......',
  '..........okkkkkKKkkkkkkKo......',
  '..........okkkkkKKkkkkkkKo......',
  '..........okkkkkKKokkkkkKo......',
  '..........okkkkkKKokkkkkKo......',
  '..........okkkkkKKokkkkkKo......',
  '..........okkkkkKKokkkkkKo......',
  '..........okkkkkKKokkkkkKo......',
  '..........okkkkkkookkkkkko......',
  '.........obbbbbbbbobbbbbbbo.....',
  '........obbbbbbbbbobbbbbbbo.....',
  '.........oBBBBBBBBoBBBBBBBo.....',
], OAK_PAL);

export interface GridDrawOptions {
  /** Horizontal and vertical scale around the feet anchor. */
  sx?: number;
  sy?: number;
  /** Rotation in radians around the feet anchor. */
  rotate?: number;
  alpha?: number;
  /** Draw the whole shape in one colour (hit flashes). */
  silhouette?: string;
}

/**
 * Draws a grid with the bottom centre of its box at (cx, bottomY).
 * `scale` is the size of one art pixel in logical canvas units (480x320 space).
 */
export function drawGrid(
  ctx: CanvasRenderingContext2D,
  grid: GridDef,
  cx: number,
  bottomY: number,
  scale: number,
  opts: GridDrawOptions = {},
): void {
  const { sx = 1, sy = 1, rotate = 0, alpha = 1, silhouette } = opts;
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, bottomY);
  if (rotate !== 0) ctx.rotate(rotate);
  ctx.scale(sx, sy);
  const left = -(grid.width * scale) / 2;
  const top = -(grid.height * scale);
  const size = Math.ceil(scale);
  for (let y = 0; y < grid.height; y += 1) {
    const row = grid.rows[y];
    for (let x = 0; x < row.length; x += 1) {
      const ch = row[x];
      if (ch === '.') continue;
      ctx.fillStyle = silhouette ?? grid.pal[ch] ?? '#ff00ff';
      ctx.fillRect(Math.round(left + x * scale), Math.round(top + y * scale), size, size);
    }
  }
  ctx.restore();
}
