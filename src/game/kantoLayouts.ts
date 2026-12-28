/**
 * KANTO ON THE REAL FIRERED LAYOUTS
 *
 * Moves every map of the game onto its real FireRed layout (fireRedLayoutData.ts): doors sit on
 * the FireRed building doors, NPCs, signs, items and triggers on FireRed object / signpost
 * coordinates, and exits on the real FireRed map connections. Everything else (text, scripts,
 * encounters, buildings, music) stays as defined in maps.ts.
 *
 * Coordinates are a best match (anchors taken from the FireRed map.json files). At load time
 * nearestWalkable() settles each free-standing event on the nearest open cell, so an anchor
 * that lands on a wall or into water still ends up on solid ground.
 *
 * FireRed gatehouses (Route 2 forest gates, Route 12/16/18 gates, the Saffron gates, Route 7,
 * Route 11 and Diglett's Cave door rooms) are drawn as doors or stairs on the route layouts.
 * Their interiors are not part of the game, so the two door cells of each gate are wired to each
 * other directly (same-map exits, or a pair of exits between two maps).
 */
import type { Dir, MapExit, WorldMap } from './types';
import { layoutRows, nearestWalkable } from './fireRedLayout';

interface ExitPlan {
  /** Destination map id of the exit in maps.ts. */
  to: string;
  /** When a map has more than one exit to the same destination: which one (0-based, in exits order). */
  n?: number;
  /** Exit cells [x, y, w, h] on the layout; leave out to remove the exit (no FireRed tile for it). */
  cells?: [number, number, number, number];
  /** Arrival cell in the destination map (snapped to the nearest open cell). */
  tx?: number;
  ty?: number;
  /** Facing direction on arrival. */
  tdir?: Dir;
}

interface MapPlan {
  layout: string;
  /** Building id -> FireRed door (warp) tile. */
  doors?: Record<string, [number, number]>;
  /** NPC id -> FireRed object coordinate. */
  npcs?: Record<string, [number, number]>;
  /** Sign coordinates in map.signs order; null hides a sign (no FireRed signpost for it). */
  signs?: Array<[number, number] | null>;
  /** Pickup id -> coordinate. */
  pickups?: Record<string, [number, number]>;
  exits?: ExitPlan[];
  /** Trigger id -> coordinate. */
  triggers?: Record<string, [number, number]>;
}

export const KANTO_PLANS: Record<string, MapPlan> = {
  pallet: {
    layout: 'PalletTown',
    doors: { lab: [16, 13], home: [6, 7], neighbor: [15, 7] },
    npcs: { mom: [10, 8], oak: [13, 17], mia: [3, 10] },
    signs: [[9, 11], [16, 16]],
    pickups: { pallet_potion: [8, 16] },
    exits: [{ to: 'route1', cells: [12, 0, 2, 1], tx: 12, ty: 38 }],
  },
  route1: {
    layout: 'Route1',
    npcs: { ben: [19, 16] },
    signs: [[9, 31], null],
    pickups: { r1_potion: [6, 28], r1_orb: [6, 10] },
    exits: [
      { to: 'pallet', cells: [12, 39, 2, 1], tx: 12, ty: 1 },
      { to: 'viridian', cells: [10, 0, 4, 1], tx: 23, ty: 38 },
    ],
  },
  viridian: {
    layout: 'ViridianCity',
    doors: { rest: [26, 26], shop: [36, 19], gym: [36, 10], house: [25, 11] },
    npcs: { rival: [34, 11], gate_west: [2, 18], elder: [20, 12], girl: [33, 26], boy: [16, 22] },
    signs: [[20, 16], [20, 31]],
    pickups: { vir_potion: [17, 5], vir_orb: [14, 28] },
    exits: [
      { to: 'route1', cells: [22, 39, 4, 1], tx: 11, ty: 1, tdir: 'down' },
      { to: 'route2', cells: [19, 0, 5, 1], tx: 9, ty: 77, tdir: 'up' },
      { to: 'indigo', cells: [0, 16, 1, 4], tx: 11, ty: 18, tdir: 'up' },
    ],
  },
  route2: {
    layout: 'Route2',
    npcs: { youngster: [16, 17], bugcatcher: [6, 58] },
    signs: [[14, 12], [7, 73]],
    pickups: { r2_paralyze: [17, 54], r2_potion: [17, 64] },
    exits: [
      { to: 'viridian', cells: [7, 79, 5, 1], tx: 21, ty: 1, tdir: 'down' },
      { to: 'forest', cells: [5, 51, 2, 1], tx: 29, ty: 61, tdir: 'up' },
      { to: 'forest', n: 1, cells: [5, 13, 2, 1], tx: 5, ty: 11, tdir: 'up' },
      { to: 'pewter', cells: [8, 0, 4, 1], tx: 21, ty: 38, tdir: 'up' },
      { to: 'diglettsn', cells: [17, 11, 1, 1], tx: 4, ty: 6, tdir: 'down' },
    ],
  },
  forest: {
    layout: 'ViridianForest',
    npcs: { bug_rick: [47, 29], bug_doug: [47, 45], sam: [45, 58], rocket_forest: [29, 53] },
    signs: [[39, 59], [9, 29]],
    pickups: { for_potion: [5, 41], for_orb: [40, 21] },
    exits: [
      { to: 'route2', cells: [28, 62, 3, 1], tx: 5, ty: 51, tdir: 'down' },
      { to: 'route2', n: 1, cells: [4, 9, 3, 1], tx: 5, ty: 13, tdir: 'up' },
    ],
    triggers: { forest_lookout: [29, 55] },
  },
  pewter: {
    layout: 'PewterCity',
    doors: { museum: [17, 6], gym: [15, 16], rest: [17, 25], shop: [28, 18] },
    npcs: { brock: [16, 17], hint: [6, 15], scientist: [46, 20], kid: [42, 20] },
    signs: [[19, 7], [11, 16]],
    pickups: { pew_potion: [21, 28] },
    exits: [
      { to: 'route2', cells: [20, 39, 4, 1], tx: 9, ty: 1 },
      { to: 'route3', cells: [47, 20, 1, 4], tx: 1, ty: 10 },
    ],
  },
  route3: {
    layout: 'Route3',
    npcs: { lass: [40, 11], hiker: [32, 6], camper: [70, 13] },
    signs: [[72, 11], null],
    pickups: { r3_super: [22, 11], r3_orb: [60, 11], r3_coins: [76, 12] },
    exits: [
      { to: 'pewter', cells: [0, 9, 1, 4], tx: 45, ty: 21 },
      { to: 'route4', cells: [68, 0, 8, 1], tx: 11, ty: 18, tdir: 'up' },
    ],
  },
  route4: {
    layout: 'Route4',
    doors: { rest: [12, 5] },
    npcs: { woman: [9, 8], lass: [75, 3] },
    signs: [[18, 7], [34, 7]],
    pickups: { r4_super: [67, 5] },
    exits: [
      { to: 'route3', cells: [8, 19, 8, 1], tx: 72, ty: 1, tdir: 'down' },
      { to: 'cerulean', cells: [107, 10, 1, 3], tx: 1, ty: 21, tdir: 'right' },
      { to: 'mtmoon1', cells: [19, 5, 1, 1], tx: 18, ty: 37, tdir: 'up' },
      { to: 'mtmoonb1', cells: [32, 5, 1, 1], tx: 45, ty: 4, tdir: 'up' },
    ],
  },
  mtmoon1: {
    layout: 'MtMoon_1F',
    npcs: { hiker: [7, 10], lass: [20, 26] },
    signs: [[19, 26]],
    pickups: { mm1_potion: [3, 2], mm1_super: [11, 35], mm1_orb: [26, 32] },
    exits: [
      { to: 'route4', cells: [18, 37, 1, 1], tx: 19, ty: 5, tdir: 'down' },
      { to: 'mtmoonb1', cells: [5, 6, 1, 1], tx: 3, ty: 3, tdir: 'down' },
      { to: 'mtmoonb1', n: 1, cells: [19, 14, 1, 1], tx: 25, ty: 4, tdir: 'down' },
      { to: 'mtmoonb1', n: 2, cells: [31, 16, 1, 1], tx: 43, ty: 21, tdir: 'down' },
    ],
  },
  mtmoonb1: {
    layout: 'MtMoon_B1F',
    exits: [
      { to: 'mtmoon1', cells: [3, 3, 1, 1], tx: 5, ty: 6, tdir: 'up' },
      { to: 'mtmoon1', n: 1, cells: [25, 4, 1, 1], tx: 19, ty: 14, tdir: 'up' },
      { to: 'mtmoon1', n: 2, cells: [43, 21, 1, 1], tx: 31, ty: 16, tdir: 'up' },
      { to: 'mtmoonb2', cells: [22, 18, 1, 1], tx: 25, ty: 21, tdir: 'down' },
      { to: 'mtmoonb2', n: 1, cells: [17, 5, 1, 1], tx: 31, ty: 11, tdir: 'down' },
      { to: 'mtmoonb2', n: 2, cells: [26, 36, 1, 1], tx: 17, ty: 31, tdir: 'down' },
      { to: 'mtmoonb2', n: 3, cells: [39, 4, 1, 1], tx: 5, ty: 10, tdir: 'down' },
      { to: 'route4', cells: [45, 4, 1, 1], tx: 32, ty: 5, tdir: 'up' },
    ],
  },
  mtmoonb2: {
    layout: 'MtMoon_B2F',
    npcs: { scientist: [13, 11], grunt_a: [12, 20], grunt_b: [18, 27] },
    pickups: { mm2_revive: [35, 5], mm2_orb: [24, 6], mm2_super: [3, 11], mm2_potion: [30, 26] },
    exits: [
      { to: 'mtmoonb1', cells: [25, 21, 1, 1], tx: 22, ty: 18, tdir: 'up' },
      { to: 'mtmoonb1', n: 1, cells: [31, 11, 1, 1], tx: 17, ty: 5, tdir: 'up' },
      { to: 'mtmoonb1', n: 2, cells: [17, 31, 1, 1], tx: 26, ty: 36, tdir: 'up' },
      { to: 'mtmoonb1', n: 3, cells: [5, 10, 1, 1], tx: 39, ty: 4, tdir: 'up' },
    ],
  },
  cerulean: {
    layout: 'CeruleanCity',
    doors: { gym: [31, 21], shop: [29, 28], rest: [22, 19], house: [15, 17] },
    npcs: { misty: [34, 22], gate_east: [2, 21], girl: [33, 29], oldman: [9, 23] },
    signs: [[20, 25], [27, 21], [11, 28]],
    pickups: { cer_orb: [16, 21], cer_potion: [12, 30] },
    exits: [
      { to: 'route4', cells: [0, 20, 1, 3], tx: 106, ty: 11, tdir: 'left' },
      { to: 'nugget', cells: [22, 0, 3, 1], tx: 11, ty: 38 },
      { to: 'route5', cells: [15, 39, 18, 1], tx: 23, ty: 1, tdir: 'down' },
      { to: 'route9', cells: [47, 18, 1, 2], tx: 1, ty: 9, tdir: 'right' },
    ],
  },
  nugget: {
    layout: 'Route24',
    npcs: { duel1: [12, 19], duel2: [10, 22], duel3: [12, 25], gary: [12, 15], camper: [5, 21] },
    signs: [null],
    pickups: { nug_super: [11, 4] },
    exits: [
      { to: 'cerulean', cells: [10, 39, 3, 1], tx: 23, ty: 1 },
      { to: 'route25', cells: [23, 3, 1, 7], tx: 1, ty: 8, tdir: 'right' },
    ],
    triggers: { nugget_lookout: [12, 17] },
  },
  route25: {
    layout: 'Route25',
    doors: { cottage: [51, 4] },
    npcs: { hiker: [11, 4], camper: [28, 4], beauty: [49, 10] },
    signs: [[48, 4]],
    pickups: { r25_super: [26, 2] },
    exits: [{ to: 'nugget', cells: [0, 3, 1, 7], tx: 22, ty: 8, tdir: 'left' }],
  },
  route5: {
    layout: 'Route5',
    npcs: { camper: [23, 26] },
    signs: [[32, 32]],
    exits: [
      { to: 'cerulean', cells: [15, 0, 18, 1], tx: 23, ty: 38, tdir: 'up' },
      { to: 'saffron', cells: [24, 32, 2, 1], tx: 35, ty: 6, tdir: 'down' },
    ],
  },
  saffron: {
    layout: 'SaffronCity',
    doors: { silph: [33, 30], rest: [24, 38], mart: [40, 21], gym: [46, 12] },
    npcs: { sabrina: [44, 13], man: [39, 16], girl: [32, 39] },
    signs: [[29, 14], [42, 14], [49, 22]],
    pickups: { saf_super: [21, 23], saf_revive: [37, 32], saf_coins: [45, 22] },
    exits: [
      { to: 'route7', cells: [8, 27, 1, 1], tx: 14, ty: 10, tdir: 'left' },
      { to: 'route8', cells: [58, 27, 1, 1], tx: 8, ty: 10, tdir: 'right' },
      { to: 'route5', cells: [34, 5, 2, 1], tx: 24, ty: 31, tdir: 'up' },
      { to: 'route6', cells: [34, 46, 2, 1], tx: 12, ty: 6, tdir: 'down' },
    ],
  },
  route7: {
    layout: 'Route7',
    npcs: { camper: [12, 10] },
    signs: [[5, 14]],
    pickups: { r7_super: [16, 15] },
    exits: [
      { to: 'celadon', cells: [0, 2, 1, 4], tx: 58, ty: 13, tdir: 'left' },
      { to: 'saffron', cells: [15, 10, 1, 1], tx: 9, ty: 27, tdir: 'right' },
    ],
  },
  route8: {
    layout: 'Route8',
    npcs: { oldman: [55, 15], scientist: [51, 6] },
    signs: [[16, 5]],
    exits: [
      { to: 'saffron', cells: [7, 10, 1, 1], tx: 57, ty: 27, tdir: 'left' },
      { to: 'lavender', cells: [71, 9, 1, 3], tx: 1, ty: 10, tdir: 'right' },
    ],
  },
  route6: {
    layout: 'Route6',
    npcs: { gate_west: [3, 16], dana: [12, 21], marco: [13, 21], walker: [20, 25] },
    signs: [[21, 15], null],
    pickups: { r6_orb: [13, 32], r6_super: [13, 33] },
    exits: [
      { to: 'saffron', cells: [12, 5, 2, 1], tx: 34, ty: 46, tdir: 'up' },
      { to: 'vermilion', cells: [10, 39, 3, 1], tx: 23, ty: 1 },
    ],
    triggers: { route6_fork: [12, 24] },
  },
  vermilion: {
    layout: 'VermilionCity',
    doors: { anne: [23, 34], rest: [15, 6], mart: [29, 17], gym: [14, 25] },
    npcs: { surge: [16, 26], deckhand: [31, 30], oldman: [17, 9], girl: [22, 11] },
    signs: [[10, 17], [34, 18]],
    pickups: { ver_super: [25, 7], ver_orb: [26, 32] },
    exits: [
      { to: 'route6', cells: [22, 0, 3, 1], tx: 11, ty: 38 },
      { to: 'route11', cells: [47, 16, 1, 5], tx: 1, ty: 9, tdir: 'right' },
    ],
  },
  route11: {
    layout: 'Route11',
    npcs: { youngster: [19, 8], oldman: [16, 17] },
    signs: [[3, 7]],
    pickups: { r11_orb: [42, 12], r11_super: [63, 13] },
    exits: [
      { to: 'vermilion', cells: [0, 6, 1, 5], tx: 46, ty: 18, tdir: 'left' },
      { to: 'route12', cells: [71, 9, 1, 3], tx: 1, ty: 70, tdir: 'right' },
      { to: 'diglettss', cells: [6, 7, 1, 1], tx: 4, ty: 6, tdir: 'down' },
      { to: 'route11', cells: [58, 10, 1, 1], tx: 66, ty: 10, tdir: 'right' },
      { to: 'route11', n: 1, cells: [65, 10, 1, 1], tx: 57, ty: 10, tdir: 'left' },
    ],
  },
  route12: {
    layout: 'Route12',
    npcs: { camper: [10, 99], rocker: [13, 92] },
    signs: [[17, 13], [15, 69]],
    pickups: { r12_orb: [9, 101] },
    exits: [
      { to: 'lavender', cells: [11, 0, 2, 1], tx: 12, ty: 18, tdir: 'up' },
      { to: 'route11', cells: [0, 69, 1, 3], tx: 70, ty: 10, tdir: 'left' },
      { to: 'route13', cells: [14, 119, 2, 1], tx: 63, ty: 1, tdir: 'down' },
      { to: 'route12', cells: [14, 15, 2, 1], tx: 14, ty: 22, tdir: 'down' },
      { to: 'route12', n: 1, cells: [14, 21, 1, 1], tx: 14, ty: 14, tdir: 'up' },
    ],
  },
  route13: {
    layout: 'Route13',
    npcs: { picnicker: [35, 10], rocker: [16, 5] },
    signs: [[41, 12]],
    exits: [
      { to: 'route12', cells: [62, 0, 2, 1], tx: 15, ty: 118, tdir: 'down' },
      { to: 'route14', cells: [0, 5, 1, 7], tx: 22, ty: 9, tdir: 'left' },
    ],
  },
  route14: {
    layout: 'Route14',
    npcs: { biker: [7, 31], girl: [12, 51] },
    signs: [[17, 12]],
    exits: [
      { to: 'route13', cells: [23, 5, 1, 7], tx: 1, ty: 9, tdir: 'right' },
      { to: 'route15', cells: [0, 47, 1, 8], tx: 70, ty: 11, tdir: 'left' },
    ],
  },
  route15: {
    layout: 'Route15',
    npcs: { picnicker: [31, 12], biker: [59, 12] },
    signs: [[41, 11]],
    pickups: { r15_orb: [20, 6] },
    exits: [
      { to: 'route14', cells: [71, 7, 1, 8], tx: 1, ty: 50, tdir: 'right' },
      { to: 'fuchsia', cells: [0, 10, 1, 3], tx: 46, ty: 21, tdir: 'left' },
    ],
  },
  diglettsn: {
    layout: 'DiglettsCave_NorthEntrance',
    exits: [
      { to: 'route2', cells: [4, 6, 1, 1], tx: 17, ty: 11, tdir: 'down' },
      { to: 'digletts', cells: [6, 4, 1, 1], tx: 3, ty: 3, tdir: 'down' },
    ],
  },
  diglettss: {
    layout: 'DiglettsCave_SouthEntrance',
    exits: [
      { to: 'digletts', cells: [6, 4, 1, 1], tx: 82, ty: 71, tdir: 'down' },
      { to: 'route11', cells: [4, 6, 1, 1], tx: 6, ty: 7, tdir: 'down' },
    ],
  },
  digletts: {
    layout: 'DiglettsCave_B1F',
    pickups: { dig_orb: [78, 72] },
    exits: [
      { to: 'diglettsn', cells: [3, 3, 1, 1], tx: 6, ty: 4, tdir: 'up' },
      { to: 'diglettss', cells: [82, 71, 1, 1], tx: 6, ty: 4, tdir: 'down' },
    ],
  },
  route9: {
    layout: 'Route9',
    npcs: { picnicker: [14, 10], hiker: [61, 16] },
    signs: [[29, 7]],
    pickups: { r9_orb: [12, 17], r9_super: [65, 17] },
    exits: [
      { to: 'cerulean', cells: [0, 8, 1, 2], tx: 46, ty: 19, tdir: 'left' },
      { to: 'route10', cells: [71, 8, 1, 3], tx: 1, ty: 9, tdir: 'right' },
    ],
  },
  route10: {
    layout: 'Route10',
    doors: { rest: [13, 20] },
    npcs: { picnicker: [9, 27], hiker: [4, 62] },
    signs: [[7, 21], [15, 59]],
    exits: [
      { to: 'route9', cells: [0, 8, 1, 3], tx: 70, ty: 9, tdir: 'left' },
      { to: 'lavender', cells: [8, 79, 5, 1], tx: 10, ty: 1, tdir: 'down' },
      { to: 'rocktunnel1', cells: [8, 19, 1, 1], tx: 17, ty: 2, tdir: 'up' },
      { to: 'rocktunnel1', n: 1, cells: [8, 57, 1, 1], tx: 18, ty: 37, tdir: 'up' },
    ],
  },
  rocktunnel1: {
    layout: 'RockTunnel_1F',
    npcs: { hiker: [5, 20], picnicker: [26, 28] },
    signs: [[14, 33]],
    pickups: { rt1_orb: [37, 5], rt1_super: [22, 22] },
    exits: [
      { to: 'route10', cells: [17, 2, 1, 1], tx: 8, ty: 19, tdir: 'down' },
      { to: 'route10', n: 1, cells: [18, 37, 1, 1], tx: 8, ty: 57, tdir: 'down' },
      { to: 'rocktunnelb1', cells: [45, 2, 1, 1], tx: 38, ty: 28, tdir: 'down' },
      { to: 'rocktunnelb1', n: 1, cells: [4, 2, 1, 1], tx: 33, ty: 3, tdir: 'down' },
      { to: 'rocktunnelb1', n: 2, cells: [20, 13, 1, 1], tx: 27, ty: 12, tdir: 'down' },
      { to: 'rocktunnelb1', n: 3, cells: [45, 21, 1, 1], tx: 2, ty: 3, tdir: 'down' },
    ],
  },
  rocktunnelb1: {
    layout: 'RockTunnel_B1F',
    npcs: { hiker: [36, 11], picnicker: [11, 15] },
    pickups: { rtb1_orb: [2, 37], rtb1_super: [9, 2] },
    exits: [
      { to: 'rocktunnel1', cells: [38, 28, 1, 1], tx: 45, ty: 2, tdir: 'up' },
      { to: 'rocktunnel1', n: 1, cells: [33, 3, 1, 1], tx: 4, ty: 2, tdir: 'up' },
      { to: 'rocktunnel1', n: 2, cells: [27, 12, 1, 1], tx: 20, ty: 13, tdir: 'up' },
      { to: 'rocktunnel1', n: 3, cells: [2, 3, 1, 1], tx: 45, ty: 21, tdir: 'up' },
    ],
  },
  celadon: {
    layout: 'CeladonCity',
    doors: { gamecorner: [34, 21], gym: [11, 30], rest: [48, 11], mart: [11, 14] },
    npcs: { erika: [13, 31], nina: [18, 22], man: [30, 24], girl: [11, 18], oldman: [9, 30] },
    signs: [[26, 11], [33, 23], [16, 31]],
    pickups: { cel_super: [5, 3], cel_revive: [43, 15], cel_coins: [52, 22] },
    exits: [
      { to: 'route16', cells: [0, 22, 1, 3], tx: 46, ty: 13, tdir: 'left' },
      { to: 'route7', cells: [59, 12, 1, 4], tx: 1, ty: 3, tdir: 'right' },
    ],
  },
  route16: {
    layout: 'Route16',
    npcs: { biker: [12, 12], beauty: [30, 5] },
    signs: [[6, 17], [33, 11]],
    pickups: { r16_orb: [31, 13] },
    exits: [
      { to: 'celadon', cells: [47, 12, 1, 3], tx: 1, ty: 23, tdir: 'right' },
      { to: 'route17', cells: [2, 19, 13, 1], tx: 8, ty: 1, tdir: 'down' },
      { to: 'route16', cells: [27, 13, 1, 1], tx: 19, ty: 13, tdir: 'left' },
      { to: 'route16', n: 1, cells: [20, 13, 1, 1], tx: 28, ty: 13, tdir: 'right' },
      { to: 'route16', n: 2, cells: [27, 6, 1, 1], tx: 19, ty: 13, tdir: 'left' },
    ],
  },
  route17: {
    layout: 'Route17',
    npcs: { biker: [11, 15], biker2: [7, 38] },
    signs: [[12, 53], [12, 97]],
    pickups: { r17_orb: [18, 41] },
    exits: [
      { to: 'route16', cells: [2, 0, 13, 1], tx: 8, ty: 18, tdir: 'up' },
      { to: 'route18', cells: [8, 159, 9, 1], tx: 12, ty: 1, tdir: 'down' },
    ],
  },
  route18: {
    layout: 'Route18',
    npcs: { rocker: [46, 14] },
    signs: [[37, 7], [52, 7]],
    exits: [
      { to: 'route17', cells: [8, 0, 9, 1], tx: 12, ty: 158, tdir: 'up' },
      { to: 'fuchsia', cells: [59, 8, 1, 3], tx: 46, ty: 20, tdir: 'right' },
      { to: 'route18', cells: [41, 9, 1, 1], tx: 49, ty: 9, tdir: 'right' },
      { to: 'route18', n: 1, cells: [48, 9, 1, 1], tx: 40, ty: 9, tdir: 'left' },
    ],
  },
  lavender: {
    layout: 'LavenderTown',
    doors: { tower: [18, 6], mart: [20, 15], rest: [6, 5] },
    npcs: { oldman: [12, 12], girl: [19, 10], channeler: [10, 7] },
    signs: [[12, 4], [15, 11]],
    pickups: { lav_super: [13, 13], lav_revive: [4, 12] },
    exits: [
      { to: 'route8', cells: [0, 9, 1, 3], tx: 70, ty: 10, tdir: 'left' },
      { to: 'route10', cells: [8, 0, 5, 1], tx: 10, ty: 78, tdir: 'up' },
      { to: 'route12', cells: [11, 19, 2, 1], tx: 12, ty: 1, tdir: 'down' },
    ],
  },
  fuchsia: {
    layout: 'FuchsiaCity',
    doors: { gym: [9, 32], safari: [24, 5], mart: [11, 15], rest: [25, 31] },
    npcs: { koga: [11, 33], girl: [14, 15], oldman: [36, 20] },
    signs: [[22, 7], [26, 18], [5, 32]],
    pickups: { fuc_revive: [30, 21], fuc_super: [15, 20], fuc_coins: [38, 21] },
    exits: [
      { to: 'route15', cells: [47, 20, 1, 4], tx: 1, ty: 11, tdir: 'right' },
      { to: 'route18', cells: [0, 18, 1, 3], tx: 58, ty: 9, tdir: 'left' },
      { to: 'cinnabar', cells: [19, 39, 10, 1], tx: 12, ty: 1, tdir: 'down' },
    ],
  },
  cinnabar: {
    layout: 'CinnabarIsland',
    doors: { rest: [14, 11], gym: [20, 4], mart: [19, 11] },
    npcs: { blaine: [18, 5], sailor: [23, 7], scientist: [14, 6] },
    signs: [[12, 3], [10, 9]],
    pickups: { cin_super: [11, 11], cin_orb: [4, 12] },
    exits: [
      { to: 'fuchsia', cells: [12, 0, 4, 1], tx: 20, ty: 38, tdir: 'up' },
      { to: 'viridian' },
    ],
  },
  indigo: {
    layout: 'IndigoPlateau_Exterior',
    doors: { league: [11, 6], rest: [10, 6] },
    npcs: { fan: [14, 9], guide: [9, 8] },
    signs: [null],
    pickups: { ind_super: [8, 12], ind_revive: [14, 12], ind_coins: [12, 9] },
    exits: [{ to: 'viridian', cells: [10, 19, 3, 1], tx: 2, ty: 18 }],
  },
};

const keyOf = (x: number, y: number): string => `${x},${y}`;

/** Puts every map on its FireRed layout and moves its events onto the FireRed coordinates. */
export function applyKantoLayouts(maps: Record<string, WorldMap>, start: { mapId: string; x: number; y: number; dir: Dir }): void {
  const avoid = new Map<string, Set<string>>();
  const active: string[] = [];

  // Pass 1: layout, rows, doors, signs, exit cells.
  for (const map of Object.values(maps)) {
    const plan = KANTO_PLANS[map.id];
    if (!plan) continue;
    const rows = layoutRows(plan.layout);
    if (!rows) continue;
    active.push(map.id);
    map.frLayout = plan.layout;
    map.rows = rows;
    const av = new Set<string>();
    avoid.set(map.id, av);

    if (plan.exits) {
      const drop = new Set<MapExit>();
      const seen = new Map<string, number>();
      for (const e of map.exits) {
        const n = seen.get(e.to) ?? 0;
        seen.set(e.to, n + 1);
        const ep = plan.exits.find((x) => x.to === e.to && (x.n ?? 0) === n);
        if (!ep || !ep.cells) {
          drop.add(e);
          continue;
        }
        [e.x, e.y, e.w, e.h] = ep.cells;
        if (ep.tdir) e.tdir = ep.tdir;
        for (let y = e.y; y < e.y + e.h; y += 1) for (let x = e.x; x < e.x + e.w; x += 1) av.add(keyOf(x, y));
      }
      map.exits = map.exits.filter((e) => !drop.has(e));
    }
    for (const b of map.buildings) {
      const d = plan.doors?.[b.id];
      if (!d) continue;
      b.x += d[0] - b.door.x;
      b.y += d[1] - b.door.y;
      b.door = { x: d[0], y: d[1] };
      av.add(keyOf(d[0], d[1]));
    }
    map.signs.forEach((s, i) => {
      const p = plan.signs ? plan.signs[i] : undefined;
      if (p === undefined) return;
      if (p === null) {
        s.x = -100;
        s.y = -100;
        return;
      }
      s.x = p[0];
      s.y = p[1];
      av.add(keyOf(p[0], p[1]));
    });
  }

  // Pass 2: exit arrival cells (skipping the destination's exit, door and sign cells).
  for (const id of active) {
    const map = maps[id];
    const plan = KANTO_PLANS[id];
    const seen = new Map<string, number>();
    for (const e of map.exits) {
      const n = seen.get(e.to) ?? 0;
      seen.set(e.to, n + 1);
      const ep = plan.exits?.find((x) => x.to === e.to && (x.n ?? 0) === n);
      const dest = maps[e.to];
      if (!ep || !dest || !dest.frLayout) continue;
      const p = nearestWalkable(dest.frLayout, ep.tx ?? e.tx, ep.ty ?? e.ty, avoid.get(e.to));
      if (!p) continue;
      e.tx = p.x;
      e.ty = p.y;
      avoid.get(e.to)!.add(keyOf(p.x, p.y));
    }
  }

  // Pass 3: NPCs, pickups and triggers, settled on the nearest open cell.
  for (const id of active) {
    const map = maps[id];
    const plan = KANTO_PLANS[id];
    const av = avoid.get(id)!;
    const settle = (x: number, y: number): [number, number] => {
      const p = nearestWalkable(map.frLayout!, x, y, av);
      if (!p) return [x, y];
      av.add(keyOf(p.x, p.y));
      return [p.x, p.y];
    };
    for (const n of map.npcs) {
      const c = plan.npcs?.[n.id];
      if (!c) continue;
      [n.x, n.y] = settle(c[0], c[1]);
    }
    for (const p of map.pickups) {
      const c = plan.pickups?.[p.id];
      if (!c) continue;
      [p.x, p.y] = settle(c[0], c[1]);
    }
    for (const t of map.triggers ?? []) {
      const c = plan.triggers?.[t.id];
      if (!c) continue;
      [t.x, t.y] = settle(c[0], c[1]);
      t.w = 1;
      t.h = 1;
    }
  }

  // Start cell: in front of the player's house in Pallet Town.
  const home = maps[start.mapId];
  if (home?.frLayout) {
    const p = nearestWalkable(home.frLayout, 6, 8, avoid.get(start.mapId));
    if (p) {
      start.x = p.x;
      start.y = p.y;
      start.dir = 'up';
    }
  }
}
