/**
 * Pixel-art sprites for Pokémon: Ash's Kanto Chronicle.
 *
 * Every creature is authored here as a 16px-wide pixel grid. Rows are written in
 * groups of four so they are easy to read and edit. Letters map to colours in
 * each species palette. Shared templates are reused with new palettes and
 * evolution extras.
 */
import type { BallKind } from './types';

export type Extras = Array<[number, number, number, number, string]>;

export interface SpriteDef {
  grid: string[];
  palette: Record<string, string>;
  extras: Extras;
  evolved: boolean;
}

const grid = (art: string): string[] =>
  art
    .split('\n')
    .map((r) => r.replace(/\s+/g, ''))
    .filter((r) => r.length > 0);

const BASE_PALETTE: Record<string, string> = {
  o: '#281a2c',
  e: '#fffaf0',
  p: '#281a2c',
  w: '#ffffff',
};

/* ------------------------------ Templates ------------------------------ */

const PIKA_GRID = grid(`
.o.. .o.. ..o. ..o.
.oa. .ao. .oa. .ao.
.oa. .ao. .oa. .ao.
..o. ao.. ..oa .o..
..oo .ooo ooo. oo..
.oaa apea aape aao.
.oaa aaaa aaaa aao.
..oa aaaa aaga ao..
...o aacc ccaa o...
..oa accc ccca ao..
..oa accc ccca ao..
..oa aacc ccaa ao..
...o aao. .oaa o...
...o ao.. ..oa o...
.... o... ...o ....
`);

const BULB_GRID = grid(`
.... .oo. .oo. ....
...o aaaa aaaa o...
..oa apea aape ao..
..oa aaaa aaga ao..
..oo aabb bbaa oo..
.oaa abbb bbba aao.
.oaa aabb bbaa aao.
..oo aacc ccaa oo..
..oa accc ccca ao..
.oaa accc ccca aao.
.oaa aacc ccaa aao.
..oa aaaa aaaa ao..
..oa aao. .oaa o...
..oa aao. .oaa o...
..oo o... ..oo o...
`);

const CHAR_GRID = grid(`
.... .... .... ....
..o. .... .... .o..
..oa o... .... ao..
..oa ao.. ..oa ao..
...o aao. .oaa o...
..oa aaaa aaaa ao..
..oa apea aape ao..
..oa aaaa aaga ao..
...o aacc ccaa o...
..oa accc ccca ao..
..oa accc ccca ao..
...o aacc ccaa o...
..oa aao. .oaa ao..
..oa aao. .oaa ao..
..oo o... ..oo o...
`);

const TURTLE_GRID = grid(`
.... .... .... ....
.... .oo. .oo. ....
...o aaaa aaaa o...
..oa apea aape ao..
..oa aaaa aaga ao..
...o abbb bbba o...
..oa bbbb bbbb ao..
.oaa bccc cccb aao.
.oaa bccc cccb aao.
.oaa bbbb bbbb aao.
..oa abbb bbba ao..
...o aacc ccaa o...
..oa aao. .oaa ao..
..oo o... ..oo o...
`);

const BUG_GRID = grid(`
.... .... .... ....
..o. .o.. ..o. .o..
..oa ao.. ..oa ao..
...o aao. .oaa o...
..oo aaaa aaaa oo..
.oaa apea aape aao.
.oaa aaaa aaaa aao.
..oa aacc ccaa ao..
...o aacc ccaa o...
..oa accc ccca ao..
...o aacc ccaa o...
..oa accc ccca ao..
..oo aaaa aaaa oo..
...o ao.. ..oa o...
`);

const COCOON_GRID = grid(`
.... .... .... ....
.... ..oo oo.. ....
...o abbb bbba o...
..oa bbbb bbbb ao..
..oa bccc cccb ao..
..oa bcbc cbcb ao..
..oa bccc cccb ao..
..oa bbcc ccbb ao..
..oa bbbb bbbb ao..
...o abbb bbba o...
.... oaaa aaao ....
.... oaaa aaao ....
.... .oo. .oo. ....
`);

const WING_GRID = grid(`
.o.. .... .... ..o.
..o. .oo. .oo. .o..
.odo aaaa aaaa odo.
oddo apea aape oddo
odd. aaaa aaga .ddo
.o.o aacc ccao o.do
..oo accc ccco oo..
...o accc ccco o...
..oo accc ccco oo..
.o.o aacc ccao o.do
odd. aaaa aaaa .ddo
oddo aao. .oaa oddo
.odo ao.. ..oa odo.
..o. o... ...o .o..
.... .... .... ....
`);

const SNAKE_GRID = grid(`
.... .... ..oo oo..
.... .... .oaa aao.
.... ..oo oaaa aao.
.... .oaa aaaa ao..
..oo oaaa aape ao..
.oaa aaaa aagg ao..
.oaa aaaa aaaa ao..
..oo aaaa aaaa oo..
...o aabb bbaa o...
...o aabb bbaa o...
..oo aaaa aaaa oo..
.oaa aabb bbaa aao.
.oaa aaaa aaaa aao.
..oo aabb bbao oo..
.... oooo oooo ....
`);

const BAT_GRID = grid(`
.... .... .... ....
.o.. .... .... ..o.
.oo. .o.. ..o. .oo.
..oo ao.. ..oa oo..
...o aao. .oaa o...
..oa aaaa aaaa ao..
.ooa apea aape aoo.
.ooa aaaa aaga aoo.
..oo aacc ccaa oo..
...o accc ccco o...
.... aacc ccaa ....
.... .oaa aao. ....
.... ..o. .o.. ....
.... .... .... ....
`);

const PLANT_GRID = grid(`
.... ..oo oo.. ....
...o aloo oola o...
..oa aaaa aaaa ao..
..oa apea aape ao..
..oa aaaa aaga ao..
...o aacc ccaa o...
..oa aacc ccaa ao..
.oaa accc ccca aao.
.oaa accc ccca aao.
..oa aacc ccaa ao..
...o aacc ccaa o...
.... aao. .oaa ....
.... ao.. ..oa ....
.... o... ...o ....
`);

const STAR_GRID = grid(`
.... ...o o... ....
.... ..oo oo.. ....
...o .oaa aao. o...
..oo aaaa aaaa oo..
.oaa aaaa aaaa aao.
oaaa aape epea aaao
oaaa aaaa aaaa aaao
.oaa aaaa aaaa aao.
..oo aacc ccaa oo..
...o aacc ccaa o...
..oo oaaa aaao oo..
.o.. .oaa aao. ..o.
.... ..oo oo.. ....
`);

const ORB_GRID = grid(`
.... ..oo oo.. ....
...o aaaa aaaa o...
..oa aaaa aaaa ao..
.oaa aaaa aaaa aao.
.oaa apea aape aao.
oaaa aaaa aaaa aaao
oaaa aaaa aaga aaao
oaaa aaaa aaaa aaao
.oaa aaaa aaaa aao.
.oaa accc ccca aao.
..oa aaaa aaaa ao..
...o aaaa aaaa o...
.... oooo oooo ....
`);

const PSY_GRID = grid(`
.o.. .o.. ..o. ..o.
.oa. .ao. .oa. .ao.
..oa aao. .oaa ao..
..oa aaaa aaaa ao..
..oa apea aape ao..
..oa aaaa aaga ao..
...o aacc ccaa o...
..oa aacc ccaa ao..
.oaa accc ccca aao.
.oaa accc ccca aao.
..oa aacc ccaa ao..
...o aaaa aaaa o...
..oa aao. .oaa ao..
..oo o... ...o oo..
`);

const HUMAN_GRID = grid(`
.... ..oo oo.. ....
...o aaaa aaaa o...
..oa aaaa aaaa ao..
..oa apea aape ao..
..oa aaaa aaga ao..
...o aaaa aaaa o...
..oo aaaa aaaa oo..
.oaa aaaa aaaa aao.
.oaa aaaa aaaa aao.
..oa aaaa aaaa ao..
...o aaaa aaaa o...
...o aao. .oaa o...
...o aao. .oaa o...
..oo ao.. ..oa oo..
.... o... ...o ....
`);

const GHOST_GRID = grid(`
...o oooo oooo o...
..oa bbbb bbbb ao..
..oa bpea aape bo..
..oa bbbb bbbb ao..
...o bbbb bbbb o...
...o bbcc ccbb o...
.... obbb bbbo ....
.... .oaa aao. ....
...o .oaa aao. o...
.... ..oo oo.. ....
.... .... .... ....
.... .... .... ....
`);

const DRAGON_GRID = grid(`
..o. .... .... .o..
.odo .oo. .oo. odo.
.oaa aaaa aaaa aao.
odoa apea aape odo.
.oaa aaaa aaga aao.
..oa aaaa aaaa o...
...o aaaa aaaa o...
..oo aaaa aaaa oo..
.oaa aacc ccaa aao.
.oaa accc ccca aao.
..oa accc ccca ao..
...o aacc ccaa o...
..oa aao. .oaa ao..
..oa aao. .oaa ao..
..oo o... ...o oo..
`);

const CUB_GRID = grid(`
.... oo.. ..oo ....
...o aaoo ooaa o...
...o aaaa aaaa o...
..oa peaa aape ao..
..oa aaaa aaga ao..
..oa aaaa aaaa ao..
...o aaac ccaa o...
..oo aacc ccaa oo..
.oaa accc ccca aao.
.oaa accc ccca aFF.
.oaa accc ccca aFF.
..oa aao. .oaa o...
..oa aao. .oaa o...
..oo o... ..oo o...
`);

const FAWN_GRID = grid(`
.... .... .... ....
...o o... .... o...
..oo aaoo ooaa oo..
..oa aaaa aaaa ao..
..oa peaa aape ao..
..oa aaaa aaga ao..
...o aacc ccaa o...
..oo aacc ccaa oo..
.oaa accc ccca aao.
.oaa accc ccca aao.
.oaa aacc ccaa aao.
..oa aaaa aaaa ao..
..oa aao. .oaa o...
..oa aao. .oaa o...
..oo o... ..oo o...
`);

const OTTER_GRID = grid(`
.... .... .... ....
.... oo.. ..oo ....
...o aaoo ooaa o...
...o aaaa aaaa o...
..oa peaa aape ao..
..oa aaaa aaga ao..
...o aacc ccaa o...
..oo aacc ccaa oo..
.oaa accc ccca aao.
.oaa accc ccca aao.
.oaa aacc ccaa aao.
..oa aaao oaaa ao..
..oa aao. .oaa o...
..oa aao. .oaa o...
..oo o... ..oo o...
`);

const BIRD_GRID = grid(`
.... .... .... ....
.... .oo. .oo. ....
...o aaaa aaaa o...
...o aape aaaa hh..
...o aaaa aagg h...
.... oaaa aacc o...
...o oaaa accc ao..
..oa aaaa accc aao.
..oa aaaa accc aao.
...o aaaa accc ao..
.... oaaa accc o...
.... .oaa aao. ....
.... ..oo oo.. ....
.... .oo. .oo. ....
`);

const ROCK_GRID = grid(`
.... .... .... ....
.... .... .... ....
.... ..oo oo.. ....
...o aaaa aao. ....
..oa aaaa aaaa o...
..oa apea aape ao..
..oa aaaa aaaa ao..
..oa aaab baaa ao..
..oa aabb bbaa ao..
..oa aaab baaa ao..
.ooa aaaa aaaa aoo.
..oa aabb bbaa ao..
...o aabb bbaa o...
...o oo.. ..oo o...
`);

const def = (
  art: string[],
  palette: Record<string, string>,
  extras: Extras = [],
  evolved = false,
): SpriteDef => ({ grid: art, palette: { ...BASE_PALETTE, ...palette }, extras, evolved });

export const SPRITES: Record<string, SpriteDef> = {
  /* Grass starters */
  bulbasaur: def(BULB_GRID, { a: '#6fc0a4', b: '#4a9a6a', c: '#a8e0c8', g: '#e85a4a' }),
  ivysaur: def(BULB_GRID, { a: '#5aa890', b: '#e86a9a', c: '#9cd8c0', g: '#e85a4a' }, [[5, 0, 6, 2, 'b'], [4, 1, 1, 2, 'b'], [11, 1, 1, 2, 'b']], true),

  /* Fire starters */
  charmander: def(CHAR_GRID, { a: '#f08a3c', c: '#ffe0a8', g: '#e85a3a', f: '#ff9a3c', F: '#ffd85a' }, [[12, 8, 3, 3, 'f'], [13, 6, 2, 2, 'F']]),
  charmeleon: def(CHAR_GRID, { a: '#e0602f', c: '#ffd08a', g: '#e85a3a', f: '#ff7a2c', F: '#ffe05a' }, [[12, 7, 4, 4, 'f'], [13, 5, 2, 2, 'F'], [6, 0, 1, 3, 'g'], [9, 0, 1, 3, 'g']], true),

  /* Water starters */
  squirtle: def(TURTLE_GRID, { a: '#7fc8f0', b: '#b9793c', c: '#ffe3a8', g: '#3a5a8a' }, [[12, 10, 3, 3, 'a']]),
  wartortle: def(TURTLE_GRID, { a: '#5a9ce0', b: '#9a6230', c: '#e8f4ff', g: '#3a5a8a' }, [[11, 7, 2, 3, 'c'], [13, 9, 2, 2, 'c'], [12, 11, 3, 2, 'a']], true),

  /* Bugs */
  caterpie: def(BUG_GRID, { a: '#7ac84a', c: '#f2e8a0', g: '#e8c83a' }, [[7, 0, 2, 2, 'g']]),
  metapod: def(COCOON_GRID, { a: '#8fd05a', b: '#6aa840', c: '#c8e88a' }),
  butterfree: def(WING_GRID, { a: '#8a8ae8', c: '#e8e0ff', d: '#b8b0f0', g: '#e85a5a' }, [], true),
  weedle: def(BUG_GRID, { a: '#e0b040', c: '#f8e8a0', g: '#e85a4a' }, [[7, 0, 2, 3, 'c']]),
  kakuna: def(COCOON_GRID, { a: '#e8c84a', b: '#d0a830', c: '#f8e890' }),
  beedrill: def(WING_GRID, { a: '#e8b83a', c: '#3a2a20', d: '#f8e8b0', g: '#e85a4a' }, [[7, 13, 1, 2, 'c'], [8, 13, 1, 2, 'c']], true),

  /* Birds */
  pidgey: def(BIRD_GRID, { a: '#c8a070', c: '#f0e0c0', g: '#e8a030', h: '#e8a030' }),
  pidgeotto: def(BIRD_GRID, { a: '#b8875a', c: '#f4e4c4', g: '#e8a030', h: '#e8a030' }, [[6, 0, 4, 2, 'g'], [13, 7, 3, 4, 'c']], true),
  pidgeot: def(BIRD_GRID, { a: '#a87850', c: '#f4e8cc', g: '#e8a030', h: '#e85a4a' }, [[5, 0, 6, 3, 'g'], [13, 6, 3, 5, 'c'], [12, 5, 2, 1, 'g']], true),
  spearow: def(BIRD_GRID, { a: '#c07a4a', c: '#f0d8b0', g: '#e85a3a', h: '#e8a030' }, [[8, 0, 5, 1, 'g'], [9, 0, 3, 2, 'g']]),
  fearow: def(BIRD_GRID, { a: '#a8623a', c: '#f0d0a0', g: '#e85a3a', h: '#e85a3a' }, [[7, 0, 6, 2, 'g'], [13, 6, 3, 5, 'c']], true),

  /* Small mammals */
  rattata: def(CUB_GRID, { a: '#9a78c8', b: '#7a58a8', c: '#e8d8f4', d: '#c8b0e8', g: '#e85a8a', f: '#7a58a8', F: '#f4ecfc' }, [[12, 10, 4, 2, 'a'], [13, 12, 2, 2, 'a']]),
  sandshrew: def(CUB_GRID, { a: '#f0d060', b: '#d8b040', c: '#fff0b8', d: '#ffe890', g: '#3a3a4a', f: '#d8b040', F: '#fff0b8' }),
  sandslash: def(CUB_GRID, { a: '#e8c040', b: '#c09a28', c: '#fff0b8', d: '#ffe890', g: '#3a3a4a', f: '#c09a28', F: '#fff0b8' }, [[4, 0, 2, 1, 'c'], [10, 0, 2, 1, 'c'], [5, 1, 1, 1, 'c'], [10, 1, 1, 1, 'c'], [1, 7, 2, 1, 'c'], [13, 7, 2, 1, 'c'], [1, 9, 2, 1, 'c'], [13, 9, 2, 1, 'c']], true),
  growlithe: def(CUB_GRID, { a: '#f08a3c', b: '#d06a24', c: '#ffe0a8', d: '#ffc57a', g: '#3a2a2a', f: '#3a2a2a', F: '#ffe0a8', h: '#ffe0a8' }),
  arcanine: def(CUB_GRID, { a: '#ee7a2a', b: '#c85a1a', c: '#ffe0a8', d: '#ffc57a', g: '#3a2a2a', f: '#3a2a2a', F: '#ffe0a8', h: '#ffe0a8' }, [[3, 1, 1, 3, 'f'], [12, 1, 1, 3, 'f'], [2, 6, 1, 3, 'f'], [13, 6, 1, 3, 'f'], [4, 0, 2, 1, 'f'], [10, 0, 2, 1, 'f']], true),
  ponyta: def(FAWN_GRID, { a: '#f8e8b0', b: '#e8c878', c: '#fff8e0', d: '#fff0c8', g: '#3a6ac8', v: '#ff9a3a', l: '#ffcf5a', f: '#ff8a3a', F: '#ffd85a', h: '#ffe9b8' }, [[4, 1, 2, 4, 'f'], [7, 0, 3, 2, 'f'], [10, 1, 2, 3, 'F'], [13, 11, 3, 3, 'f'], [12, 13, 3, 2, 'F']]),
  psyduck: def(OTTER_GRID, { a: '#f0d060', c: '#fff0b8', d: '#ffe890', g: '#e8a030', f: '#ffe890', F: '#fff0b8', h: '#e85a3a' }, []),

  /* Pikachu line */
  pikachu: def(PIKA_GRID, { a: '#f8d43c', b: '#d9a420', c: '#ffec94', g: '#e84a3a' }, [[12, 9, 4, 1, 'b'], [14, 10, 2, 1, 'b'], [12, 11, 4, 1, 'b'], [7, 6, 1, 1, 'g'], [8, 6, 1, 1, 'g']]),
  raichu: def(PIKA_GRID, { a: '#f0b030', b: '#c88820', c: '#ffe08a', g: '#e84a3a' }, [[12, 9, 4, 1, 'b'], [14, 10, 2, 1, 'b'], [12, 11, 4, 1, 'b'], [5, 0, 2, 2, 'b'], [9, 0, 2, 2, 'b']], true),

  /* Snakes, bats, plants */
  ekans: def(SNAKE_GRID, { a: '#a868c8', b: '#7a48a0', c: '#e0c8f0', g: '#f0e05a' }),
  arbok: def(SNAKE_GRID, { a: '#8a58b8', b: '#5a3a88', c: '#e0c8f0', g: '#e85a4a' }, [[7, 2, 2, 2, 'g'], [11, 10, 2, 2, 'c']], true),
  zubat: def(BAT_GRID, { a: '#7a78d8', b: '#5a58b0', c: '#c8c8f0', g: '#e85a8a' }),
  golbat: def(BAT_GRID, { a: '#5a58b8', b: '#3a3888', c: '#b8b8e8', g: '#e85a8a' }, [[7, 9, 2, 3, 'c'], [6, 11, 4, 1, 'c']], true),
  oddish: def(PLANT_GRID, { a: '#6a8ad8', c: '#a8c0f0', g: '#e85a4a', l: '#5ab84a' }, [[5, 0, 2, 1, 'l'], [9, 0, 2, 1, 'l']]),
  gloom: def(PLANT_GRID, { a: '#5a78c8', c: '#a8c0f0', g: '#e85a4a', l: '#4aa84a' }, [[5, 0, 2, 2, 'g'], [9, 0, 2, 2, 'g'], [7, 0, 2, 1, 'c'], [3, 1, 1, 2, 'l'], [12, 1, 1, 2, 'l']], true),

  /* Psychic, fighting, rock, ghost, electric, poison */
  abra: def(PSY_GRID, { a: '#e8c85a', b: '#c8a030', c: '#8a5a3a', g: '#3a2a3a' }, [[2, 0, 2, 2, 'b'], [12, 0, 2, 2, 'b']]),
  alakazam: def(PSY_GRID, { a: '#e8c040', b: '#c09828', c: '#7a4a2a', g: '#3a2a3a' }, [[3, 5, 4, 1, 'b'], [9, 5, 4, 1, 'b'], [1, 0, 2, 2, 'b'], [13, 0, 2, 2, 'b'], [15, 6, 1, 5, 'c']], true),
  machop: def(HUMAN_GRID, { a: '#a8b8c8', c: '#d8e0e8', g: '#e85a4a' }, [[6, 0, 1, 2, 'c'], [9, 0, 1, 2, 'c']]),
  machoke: def(HUMAN_GRID, { a: '#98a8b8', c: '#c8d4e0', g: '#e85a4a' }, [[6, 0, 1, 2, 'c'], [9, 0, 1, 2, 'c'], [0, 7, 2, 3, 'a'], [14, 7, 2, 3, 'a'], [2, 12, 1, 2, 'g'], [13, 12, 1, 2, 'g']], true),
  geodude: def(ROCK_GRID, { a: '#a8a090', b: '#787068', c: '#d8d0c0', d: '#c8c0b0', g: '#5a5248', l: '#8a8478', h: '#d8d0c0', f: '#787068', F: '#d8d0c0' }, [[0, 8, 2, 1, 'a'], [14, 8, 2, 1, 'a'], [1, 9, 1, 1, 'a'], [14, 9, 1, 1, 'a']]),
  graveler: def(ROCK_GRID, { a: '#989080', b: '#686058', c: '#c8c0b0', d: '#b8b0a0', g: '#4a4238', l: '#7a7468', h: '#c8c0b0', f: '#686058', F: '#c8c0b0' }, [[0, 7, 2, 4, 'a'], [14, 7, 2, 4, 'a'], [1, 10, 1, 2, 'b'], [14, 10, 1, 2, 'b'], [3, 1, 2, 1, 'l'], [11, 1, 2, 1, 'l']], true),
  onix: def(SNAKE_GRID, { a: '#b0a898', b: '#80786c', c: '#d8d0c0', g: '#8a8478' }, [[7, 0, 2, 2, 'c'], [11, 3, 2, 2, 'c'], [11, 9, 2, 2, 'c']]),
  gastly: def(GHOST_GRID, { a: '#9a78d0', b: '#6a48a0', c: '#3a2a4a', g: '#e85a8a' }, [[0, 3, 2, 2, 'b'], [14, 3, 2, 2, 'b']]),
  haunter: def(GHOST_GRID, { a: '#7a58b8', b: '#4a3888', c: '#e8e0f8', g: '#e85a8a' }, [[0, 5, 3, 2, 'a'], [13, 5, 3, 2, 'a'], [0, 8, 2, 1, 'b'], [14, 8, 2, 1, 'b'], [6, 0, 1, 2, 'b'], [9, 0, 1, 2, 'b']], true),
  voltorb: def(ORB_GRID, { a: '#e85a4a', c: '#fff6df', g: '#e85a4a' }),
  magnemite: def(ORB_GRID, { a: '#b8c0c8', c: '#e0e8f0', g: '#3a4a8a' }, [[0, 5, 3, 2, 'g'], [13, 5, 3, 2, 'g'], [7, 0, 2, 2, 'c'], [6, 0, 1, 2, 'g'], [9, 0, 1, 2, 'g']]),
  koffing: def(ORB_GRID, { a: '#9a78c0', b: '#7a58a0', c: '#5a3a80', g: '#e8e0f8' }, [[0, 2, 2, 2, 'b'], [14, 2, 2, 2, 'b'], [2, 1, 2, 1, 'b'], [12, 1, 2, 1, 'b']]),
  weezing: def(ORB_GRID, { a: '#8a68b0', b: '#6a4890', c: '#5a3a80', g: '#e8e0f8' }, [[0, 2, 2, 2, 'b'], [14, 2, 2, 2, 'b'], [7, 0, 2, 1, 'c'], [3, 1, 1, 1, 'g'], [12, 1, 1, 1, 'g']], true),

  /* Sea and dragon */
  staryu: def(STAR_GRID, { a: '#c8a868', c: '#8a5a3a', g: '#e85a4a' }),
  starmie: def(STAR_GRID, { a: '#9a78d8', c: '#ffd166', g: '#e8d0f8' }, [[7, 5, 2, 2, 'g']], true),
  lapras: def(TURTLE_GRID, { a: '#6ab0e8', b: '#4a80c0', c: '#f8f0d0', g: '#3a4a6a' }, [[7, 0, 2, 2, 'c'], [4, 5, 1, 2, 'c'], [11, 5, 1, 2, 'c']]),
  dragonite: def(DRAGON_GRID, { a: '#f0a040', c: '#ffe0a0', g: '#3a5a9a', d: '#7ab8e8' }, [[6, 0, 1, 2, 'a'], [9, 0, 1, 2, 'a'], [13, 6, 3, 4, 'd']], true),
};

// Fail loudly during development if a sprite row is not exactly 16 pixels wide.
for (const [id, s] of Object.entries(SPRITES)) {
  if (s.grid.length < 12 || s.grid.length > 16) {
    throw new Error(`Sprite ${id} has ${s.grid.length} rows`);
  }
  for (const row of s.grid) {
    if (row.length !== 16) throw new Error(`Sprite ${id} has a row with ${row.length} pixels: "${row}"`);
  }
}

export interface DrawCreatureOptions {
  flip?: boolean;
  flash?: boolean;
  alpha?: number;
  silhouette?: string;
  shadow?: boolean;
  /** Draw only the body without evolution extras. */
  plain?: boolean;
}

/**
 * Draws a creature with its feet at (cx, bottomY).
 * `scale` is the size of one sprite pixel in canvas units.
 */
export function drawCreature(
  ctx: CanvasRenderingContext2D,
  speciesId: string,
  cx: number,
  bottomY: number,
  scale: number,
  opts: DrawCreatureOptions = {},
): void {
  const sprite = SPRITES[speciesId] ?? SPRITES.pikachu;
  const left = Math.round(cx - 8 * scale);
  const top = Math.round(bottomY - sprite.grid.length * scale);
  ctx.save();
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;

  if (opts.shadow) {
    ctx.fillStyle = 'rgba(20, 18, 40, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, bottomY - scale * 0.45, 6.2 * scale, 1.7 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (opts.flip) {
    ctx.translate(cx * 2, 0);
    ctx.scale(-1, 1);
  }

  if (!opts.plain && !opts.silhouette) {
    for (const [ex, ey, ew, eh, key] of sprite.extras) {
      ctx.fillStyle = sprite.palette[key] ?? '#ff00ff';
      ctx.fillRect(left + ex * scale, top + ey * scale, ew * scale, eh * scale);
    }
  }

  for (let y = 0; y < sprite.grid.length; y += 1) {
    const row = sprite.grid[y];
    for (let x = 0; x < 16; x += 1) {
      const ch = row[x];
      if (!ch || ch === '.') continue;
      let color: string;
      if (opts.silhouette) color = opts.silhouette;
      else if (opts.flash) color = ch === 'o' || ch === 'p' ? '#fff7d6' : '#ffffff';
      else color = sprite.palette[ch] ?? '#ff00ff';
      ctx.fillStyle = color;
      ctx.fillRect(left + x * scale, top + y * scale, scale, scale);
    }
  }
  ctx.restore();
}

export function drawPokeball(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, wobble = 0, kind: BallKind = 'orb'): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(wobble);
  ctx.fillStyle = 'rgba(20, 12, 36, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, r + 2, r * 0.9, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#281a2c';
  ctx.beginPath();
  ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
  ctx.fill();
  // Top half: orange for a Poké Ball, blue with red stripes for a Great Ball, black with yellow marks for an Ultra Ball.
  ctx.fillStyle = kind === 'greatball' ? '#3f8ee8' : kind === 'ultraball' ? '#33334a' : '#f2543d';
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  if (kind !== 'orb') {
    ctx.fillStyle = kind === 'greatball' ? '#ec5444' : '#f2c63a';
    ctx.fillRect(-r, -r * 0.62, r * 0.34, r * 0.62);
    ctx.fillRect(r * 0.66, -r * 0.62, r * 0.34, r * 0.62);
    if (kind === 'ultraball') ctx.fillRect(-r, -r * 0.42, r * 2, r * 0.26);
  }
  ctx.fillStyle = '#fff6df';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-r, -r * 0.22, r * 2, r * 0.44);
  ctx.fillStyle = '#281a2c';
  ctx.fillRect(-r * 0.28, -r * 0.28, r * 0.56, r * 0.56);
  ctx.fillStyle = '#fff6df';
  ctx.fillRect(-r * 0.14, -r * 0.14, r * 0.28, r * 0.28);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(-r * 0.55, -r * 0.72, r * 0.34, r * 0.22);
  ctx.restore();
}
