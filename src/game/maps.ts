import type { BuildingDef, Dir, MapExit, NpcDef, PickupDef, SignDef, TriggerDef, WorldMap } from './types';
import { applyKantoLayouts } from './kantoLayouts';

class MapBuilder {
  g: string[][];
  protectedCells = new Set<string>();

  constructor(public w: number, public h: number, fill = '.') {
    this.g = Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
  }

  put(x: number, y: number, ch: string): this {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.g[y][x] = ch;
    return this;
  }

  rect(x: number, y: number, w: number, h: number, ch: string): this {
    for (let yy = y; yy < y + h; yy += 1) {
      for (let xx = x; xx < x + w; xx += 1) this.put(xx, yy, ch);
    }
    return this;
  }

  border(ch = 'T'): this {
    this.rect(0, 0, this.w, 1, ch);
    this.rect(0, this.h - 1, this.w, 1, ch);
    this.rect(0, 0, 1, this.h, ch);
    this.rect(this.w - 1, 0, 1, this.h, ch);
    return this;
  }

  protect(x: number, y: number, w = 1, h = 1, margin = 1): this {
    for (let yy = y - margin; yy < y + h + margin; yy += 1) {
      for (let xx = x - margin; xx < x + w + margin; xx += 1) {
        this.protectedCells.add(`${xx},${yy}`);
      }
    }
    return this;
  }

  protectAround(x: number, y: number, margin = 2): this {
    return this.protect(x, y, 1, 1, margin);
  }

  /**
   * Fills plain grass cells with natural obstacles. It never touches a cell that is not '.'
   * and never touches a cell next to a path, building, item or tall-grass patch, so roads
   * and one-tile shoulders always stay open.
   */
  scatter(ch: string, density: number, seed: number): this {
    let s = seed >>> 0;
    const rand = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const blocked = new Set<string>(this.protectedCells);
    for (let y = 0; y < this.h; y += 1) {
      for (let x = 0; x < this.w; x += 1) {
        const cell = this.g[y][x];
        if (cell === '.') continue;
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) blocked.add(`${x + dx},${y + dy}`);
        }
      }
    }
    for (let y = 1; y < this.h - 1; y += 1) {
      for (let x = 1; x < this.w - 1; x += 1) {
        if (this.g[y][x] === '.' && !blocked.has(`${x},${y}`) && rand() < density) {
          this.g[y][x] = ch;
        }
      }
    }
    return this;
  }

  rows(): string[] {
    return this.g.map((r) => r.join(''));
  }
}

function baseExit(x: number, y: number, w: number, h: number, to: string, tx: number, ty: number, tdir: Dir): MapExit {
  return { x, y, w, h, to, tx, ty, tdir };
}

function protectAll(b: MapBuilder, buildings: BuildingDef[], npcs: NpcDef[], signs: SignDef[], pickups: PickupDef[]): void {
  for (const bl of buildings) b.protect(bl.x, bl.y, bl.w, bl.h, 1);
  for (const n of npcs) b.protectAround(n.x, n.y, 1);
  for (const s of signs) b.protect(s.x, s.y, 1, 1, 2);
  for (const p of pickups) b.protectAround(p.x, p.y, 2);
  for (const bl of buildings) b.protect(bl.door.x, bl.door.y + 1, 1, 1, 1);
}

function clearMarks(b: MapBuilder, signs: SignDef[], pickups: PickupDef[], npcs: NpcDef[]): void {
  for (const s of signs) b.put(s.x, s.y, '.');
  for (const p of pickups) b.put(p.x, p.y, '.');
  for (const n of npcs) if (b.g[n.y]?.[n.x] === '.') b.put(n.x, n.y, '.');
}

/* ------------------------------------------------------------------ */
/* PALLET TOWN                                                         */
/* ------------------------------------------------------------------ */

function makePallet(): WorldMap {
  const b = new MapBuilder(24, 18).border('T');
  b.rect(11, 0, 2, 13, ',');
  b.rect(5, 12, 14, 2, ',');
  b.rect(8, 14, 10, 1, ',');
  b.rect(4, 11, 7, 1, ',');
  b.rect(16, 11, 5, 1, ',');
  b.rect(11, 6, 9, 2, ':');
  b.rect(4, 3, 3, 2, 'f');
  b.rect(20, 13, 2, 2, 'f');
  b.rect(2, 14, 2, 2, 'f');
  b.put(21, 4, 'P');
  b.put(2, 6, 'P');

  const buildings: BuildingDef[] = [
    { id: 'lab', x: 14, y: 2, w: 6, h: 4, style: 'lab', door: { x: 16, y: 5 }, doorAction: 'lab', label: 'Oak Pokémon Lab' },
    { id: 'home', x: 4, y: 8, w: 4, h: 3, style: 'house', door: { x: 5, y: 10 }, doorAction: 'home', label: 'Your House' },
    { id: 'neighbor', x: 16, y: 8, w: 4, h: 3, style: 'house', door: { x: 17, y: 10 }, doorAction: 'neighbor', label: 'Rival\'s House' },
  ];
  const npcs: NpcDef[] = [
    {
      id: 'mom', x: 8, y: 13, dir: 'up', look: 'mom', name: 'Mom',
      lines: [
        'Mom: Ash! You woke up late again! Professor Oak and Gary already left.',
        'Mom: Pikachu is waiting at the Lab. Take care of each other, OK? Come home for a rest anytime!',
      ],
    },
    { id: 'oak', x: 14, y: 8, dir: 'down', look: 'prof', name: 'Professor Oak', lines: [], role: 'oak' },
    {
      id: 'mia', x: 10, y: 14, dir: 'left', look: 'girl', name: 'Mia',
      lines: ['Wild Pokémon hide in the tall grass on Route 1!', 'Weaken a wild Pokémon first, then throw a Poké Ball. It is much easier to catch that way.'],
    },
  ];
  const signs: SignDef[] = [
    { x: 12, y: 4, text: 'OAK POKEMON LAB\n"Observe. Befriend. Understand."' },
    { x: 13, y: 15, text: 'PALLET TOWN\nWhere every legend begins.' },
  ];
  const pickups: PickupDef[] = [
    { id: 'pallet_potion', x: 16, y: 14, item: 'potion', amount: 2, flag: 'pickup_pallet_potion', label: 'Potion' },
  ];
  const exits: MapExit[] = [baseExit(11, 0, 2, 1, 'route1', 11, 38, 'up')];

  protectAll(b, buildings, npcs, signs, pickups);
  b.scatter('T', 0.5, 1101);
  b.scatter('P', 0.2, 2203);
  b.scatter('f', 0.06, 3301);
  clearMarks(b, signs, pickups, npcs);

  return {
    id: 'pallet',
    name: 'Pallet Town',
    sub: 'A quiet town where every journey starts',
    music: 'pallet',
    tilesets: { primary: 'shared', secondary: 'meadow' },
    rows: b.rows(),
    buildings,
    npcs,
    signs,
    pickups,
    exits,
    battleBg: 'town',
  };
}

/* ------------------------------------------------------------------ */
/* ROUTE 1                                                             */
/* ------------------------------------------------------------------ */

function makeRoute1(): WorldMap {
  const b = new MapBuilder(24, 40).border('T');
  b.rect(10, 0, 3, 40, ',');
  b.rect(4, 8, 7, 2, ',');
  b.rect(5, 22, 12, 2, ',');
  b.rect(13, 30, 6, 2, ',');
  b.rect(3, 16, 6, 4, '"');
  b.rect(3, 31, 6, 3, '"');
  b.rect(14, 6, 6, 3, '"');
  b.rect(14, 25, 6, 4, '"');
  b.rect(14, 12, 5, 3, '"');
  b.rect(2, 3, 3, 3, 'f');
  b.rect(17, 20, 3, 2, 'f');
  // FireRed ledges: one-way drops right below the tall grass patches.
  b.rect(14, 15, 5, 1, 'j');
  b.rect(14, 29, 5, 1, 'j');

  const npcs: NpcDef[] = [
    {
      id: 'ben', x: 7, y: 23, dir: 'right', look: 'boy', name: 'Youngster Ben',
      lines: [
        'Youngster Ben: Viridian City is just north of here!',
        'Youngster Ben: Wild Pokémon live in the tall grass. Pidgey and Rattata are easy to find early on.',
      ],
    },
  ];
  const signs: SignDef[] = [
    { x: 9, y: 36, text: 'ROUTE 1\nPallet Town - Viridian City' },
    { x: 13, y: 21, text: 'ROUTE 1\nWild Pokémon live in the tall grass.' },
  ];
  const pickups: PickupDef[] = [
    { id: 'r1_potion', x: 15, y: 22, item: 'potion', amount: 1, flag: 'pickup_r1_potion', label: 'Potion' },
    { id: 'r1_orb', x: 5, y: 23, item: 'orb', amount: 2, flag: 'pickup_r1_orb', label: 'Poké Ball' },
  ];
  const exits: MapExit[] = [
    baseExit(10, 39, 3, 1, 'pallet', 11, 1, 'down'),
    baseExit(10, 0, 3, 1, 'viridian', 12, 22, 'up'),
  ];

  protectAll(b, [], npcs, signs, pickups);
  b.scatter('T', 0.5, 1201);
  b.scatter('P', 0.25, 2401);
  b.scatter('f', 0.06, 3601);
  clearMarks(b, signs, pickups, npcs);

  return {
    id: 'route1',
    name: 'Route 1',
    sub: 'A winding path of tall grass between Pallet and Viridian',
    music: 'route1',
    tilesets: { primary: 'shared', secondary: 'trail' },
    rows: b.rows(),
    buildings: [],
    npcs,
    signs,
    pickups,
    exits,
    encounters: [
      { species: 'pidgey', min: 2, max: 4, weight: 40 },
      { species: 'rattata', min: 2, max: 4, weight: 35 },
      { species: 'caterpie', min: 2, max: 3, weight: 15 },
      { species: 'spearow', min: 3, max: 4, weight: 10 },
    ],
    encounterRate: 0.14,
    battleBg: 'field',
  };
}

/* ------------------------------------------------------------------ */
/* VIRIDIAN CITY                                                       */
/* ------------------------------------------------------------------ */

function makeViridian(): WorldMap {
  const b = new MapBuilder(26, 24).border('T');
  b.rect(11, 0, 3, 24, ',');
  b.rect(4, 12, 18, 2, ',');
  b.put(0, 12, ',').put(0, 13, ',').put(1, 12, ',').put(1, 13, ',');
  b.rect(2, 1, 1, 22, 'F');
  b.put(2, 12, ',');
  b.rect(11, 2, 1, 6, '=');
  b.rect(13, 2, 1, 6, '=');
  b.put(6, 11, ',').put(18, 11, ',');
  b.rect(13, 19, 7, 1, ',');
  b.rect(5, 18, 5, 1, ',');
  b.rect(9, 14, 1, 5, ',');
  b.rect(22, 5, 2, 2, 'f');
  b.rect(5, 4, 2, 2, 'f');
  b.put(9, 21, 'l').put(15, 21, 'l');

  const buildings: BuildingDef[] = [
    { id: 'rest', x: 4, y: 7, w: 5, h: 4, style: 'rest', door: { x: 6, y: 10 }, doorAction: 'rest', label: 'Viridian Pokémon Center' },
    { id: 'shop', x: 16, y: 7, w: 5, h: 4, style: 'shop', door: { x: 18, y: 10 }, doorAction: 'shop', label: 'Viridian Poké Mart' },
    { id: 'gym', x: 16, y: 15, w: 5, h: 4, style: 'gym', door: { x: 18, y: 18 }, doorAction: 'viridian_gym', label: 'Viridian Gym' },
    { id: 'house', x: 4, y: 15, w: 4, h: 3, style: 'house', door: { x: 5, y: 17 }, doorAction: 'home', label: 'Viridian House' },
  ];
  const npcs: NpcDef[] = [
    { id: 'rival', x: 12, y: 4, dir: 'down', look: 'rival', name: 'Gary', lines: [], role: 'rival:1', hideFlag: 'rival1', sight: 4 },
    {
      id: 'gate_west', x: 2, y: 12, dir: 'right', look: 'guard', name: 'Gate Guard', lines: [], role: 'guard_west', hideFlag: 'badge_earth',
    },
    {
      id: 'elder', x: 14, y: 20, dir: 'down', look: 'oldman', name: 'Old Man',
      lines: [
        'The Viridian Gym Leader vanished years ago. They say the Gym opens only for a trainer with seven badges.',
        'The road west of town leads to Indigo Plateau. The gate guard only lets trainers with all eight badges pass.',
      ],
    },
    {
      id: 'girl', x: 8, y: 14, dir: 'down', look: 'girl', name: 'Girl',
      lines: ['Pikachu is a partner that chooses its trainer. It seems to like you!', 'Rest at the Pokémon Center to heal your team and raise your bond.'],
    },
    {
      id: 'boy', x: 20, y: 12, dir: 'down', look: 'boy', name: 'Boy',
      lines: ['Gary went north into Viridian Forest a moment ago. He said he would wait for you on the road.', 'He looked sure that his team can beat yours!'],
    },
  ];
  const signs: SignDef[] = [
    { x: 10, y: 14, text: 'VIRIDIAN CITY\nEternal green, ever pursuing new challenges.' },
    { x: 15, y: 16, text: 'VIRIDIAN GYM\nLeader: ??? (opens for trainers with 7 badges)' },
  ];
  const pickups: PickupDef[] = [
    { id: 'vir_potion', x: 4, y: 13, item: 'potion', amount: 2, flag: 'pickup_vir_potion', label: 'Potion' },
    { id: 'vir_orb', x: 21, y: 13, item: 'orb', amount: 2, flag: 'pickup_vir_orb', label: 'Poké Ball' },
  ];
  const exits: MapExit[] = [
    baseExit(11, 23, 3, 1, 'route1', 11, 1, 'down'),
    baseExit(11, 0, 3, 1, 'forest', 13, 36, 'up'),
    baseExit(0, 12, 1, 2, 'indigo', 22, 12, 'left'),
  ];

  protectAll(b, buildings, npcs, signs, pickups);
  b.scatter('T', 0.42, 1301);
  b.scatter('P', 0.2, 2601);
  b.scatter('f', 0.05, 3901);
  clearMarks(b, signs, pickups, npcs);

  return {
    id: 'viridian',
    name: 'Viridian City',
    sub: 'Eternal green, ever pursuing new challenges',
    music: 'pewter',
    tilesets: { primary: 'shared', secondary: 'metro' },
    rows: b.rows(),
    buildings,
    npcs,
    signs,
    pickups,
    exits,
    healMap: true,
    battleBg: 'town',
  };
}

/* ------------------------------------------------------------------ */
/* VIRIDIAN FOREST                                                     */
/* ------------------------------------------------------------------ */

function makeForest(): WorldMap {
  const b = new MapBuilder(28, 38).border('T');
  b.rect(12, 30, 3, 8, ',');
  b.rect(12, 28, 12, 3, ',');
  b.rect(21, 18, 3, 11, ',');
  b.rect(12, 17, 12, 3, ',');
  b.rect(12, 10, 3, 8, ',');
  b.rect(6, 8, 9, 3, ',');
  b.rect(6, 0, 3, 11, ',');
  b.rect(9, 14, 3, 2, ',');
  b.rect(17, 20, 2, 1, ',');
  b.rect(18, 15, 3, 2, ',');
  // Tall grass patches.
  b.rect(4, 13, 5, 5, '"');
  b.rect(15, 21, 6, 5, '"');
  b.rect(24, 20, 3, 6, '"');
  b.rect(16, 32, 6, 3, '"');
  b.rect(15, 12, 3, 4, '"');
  b.rect(3, 3, 3, 4, '"');
  b.rect(16, 3, 6, 4, '"');
  b.rect(3, 25, 4, 3, 'f');
  b.rect(25, 12, 2, 2, 'f');

  const npcs: NpcDef[] = [
    { id: 'rocket_forest', x: 18, y: 20, dir: 'down', look: 'rocket', name: 'Jessie & James', lines: [], role: 'trainer:rocket_forest', sight: 0 },
    { id: 'bug_rick', x: 18, y: 18, dir: 'left', look: 'bugcatcher', name: 'Bug Catcher Rick', lines: [], role: 'trainer:bugcatcher', sight: 4 },
    { id: 'bug_doug', x: 22, y: 21, dir: 'down', look: 'bugcatcher', name: 'Bug Catcher Doug', lines: [], role: 'trainer:bugcatcher2', sight: 3 },
    {
      id: 'sam', x: 15, y: 35, dir: 'left', look: 'bugcatcher', name: 'Bug Catcher Sam',
      lines: ['Bug Catcher Sam: This forest is full of Bug Pokémon! Did you see a Pikachu? They are very rare here.', 'Bug Catcher Sam: Caterpie and Weedle evolve quickly. A Butterfree or Beedrill can stay with you for a long time!'],
    },
  ];
  const signs: SignDef[] = [
    { x: 15, y: 31, text: 'VIRIDIAN FOREST\nA natural maze! Watch out for Bug Catchers.' },
    { x: 10, y: 3, text: 'VIRIDIAN FOREST\nNorth exit: Pewter City. South exit: Viridian City.' },
  ];
  const pickups: PickupDef[] = [
    { id: 'for_potion', x: 10, y: 14, item: 'potion', amount: 2, flag: 'pickup_for_potion', label: 'Potion' },
    { id: 'for_orb', x: 17, y: 29, item: 'orb', amount: 3, flag: 'pickup_for_orb', label: 'Poké Ball' },
  ];
  const exits: MapExit[] = [
    baseExit(12, 37, 3, 1, 'viridian', 12, 1, 'down'),
    baseExit(6, 0, 3, 1, 'pewter', 12, 18, 'up'),
  ];
  const triggers: TriggerDef[] = [
    { id: 'forest_lookout', x: 13, y: 29, w: 1, h: 1, flag: 'trg_forest_lookout', script: 'trigger:forest-lookout' },
  ];

  protectAll(b, [], npcs, signs, pickups);
  b.scatter('T', 0.52, 1401);
  b.scatter('P', 0.24, 2801);
  b.scatter('f', 0.05, 4201);
  clearMarks(b, signs, pickups, npcs);

  return {
    id: 'forest',
    name: 'Viridian Forest',
    sub: 'A natural maze of tall grass and Bug Catchers',
    music: 'forest',
    tilesets: { primary: 'shared', secondary: 'trail' },
    rows: b.rows(),
    buildings: [],
    npcs,
    signs,
    pickups,
    exits,
    triggers,
    encounters: [
      { species: 'caterpie', min: 3, max: 5, weight: 35 },
      { species: 'weedle', min: 3, max: 5, weight: 35 },
      { species: 'metapod', min: 4, max: 5, weight: 8 },
      { species: 'pidgey', min: 4, max: 5, weight: 14 },
      { species: 'pikachu', min: 4, max: 6, weight: 8 },
    ],
    encounterRate: 0.16,
    battleBg: 'field',
  };
}

/* ------------------------------------------------------------------ */
/* PEWTER CITY                                                         */
/* ------------------------------------------------------------------ */

function makePewter(): WorldMap {
  const b = new MapBuilder(26, 20).border('T');
  b.rect(11, 0, 3, 20, ',');
  b.rect(4, 10, 18, 2, ',');
  b.rect(21, 10, 5, 2, ',');
  b.rect(15, 6, 6, 3, ':');
  b.rect(4, 8, 1, 3, ',');
  b.rect(6, 18, 6, 1, ',');
  b.rect(13, 18, 6, 1, ',');
  b.rect(2, 12, 2, 2, 'f');
  b.rect(22, 13, 2, 2, 'f');
  b.rect(14, 2, 1, 1, 'P');
  b.put(21, 2, 'r').put(22, 8, 'r').put(2, 17, 'r');

  const buildings: BuildingDef[] = [
    { id: 'museum', x: 3, y: 4, w: 5, h: 4, style: 'elder', door: { x: 4, y: 7 }, doorAction: 'museum', label: 'Pewter Museum' },
    { id: 'gym', x: 15, y: 3, w: 6, h: 4, style: 'gym', door: { x: 17, y: 6 }, doorAction: 'gym:brock', label: 'Pewter Gym' },
    { id: 'rest', x: 4, y: 14, w: 5, h: 4, style: 'rest', door: { x: 6, y: 17 }, doorAction: 'rest', label: 'Pewter Pokémon Center' },
    { id: 'shop', x: 16, y: 14, w: 5, h: 4, style: 'shop', door: { x: 18, y: 17 }, doorAction: 'shop', label: 'Pewter Poké Mart' },
  ];
  const npcs: NpcDef[] = [
    { id: 'brock', x: 17, y: 8, dir: 'down', look: 'brock', name: 'Brock', lines: [], role: 'gym:brock' },
    {
      id: 'hint', x: 8, y: 10, dir: 'down', look: 'oldman', name: 'Old Man',
      lines: [
        'Old Man: Brock uses Rock-type Pokémon. Electric moves should not work on them...',
        'Old Man: But in battle, open the TACTIC menu and try "Aim for the Horn"! Then your Electric moves hit Rock and Ground Pokémon hard!',
      ],
    },
    {
      id: 'scientist', x: 9, y: 8, dir: 'down', look: 'scientist', name: 'Researcher',
      lines: ['Researcher: The Pewter Museum shows fossils found on Route 3 and in Mt. Moon.', 'Researcher: Gym Leader Brock is strong, but he is kind. He even runs the Pokémon Center for lost Pokémon!'],
    },
    {
      id: 'kid', x: 19, y: 11, dir: 'left', look: 'boy', name: 'Boy',
      lines: ['I saw a trainer with a Pikachu aim for Onix\'s horn once. It was amazing!', 'The Gym is right there on the plaza. Brock waits in front of the doors.'],
    },
  ];
  const signs: SignDef[] = [
    { x: 10, y: 12, text: 'PEWTER CITY\nA city of gray stone and sturdy hearts.' },
    { x: 21, y: 7, text: 'PEWTER GYM\nLeader: Brock. The Rock-Solid Trainer.' },
  ];
  const pickups: PickupDef[] = [
    { id: 'pew_potion', x: 20, y: 11, item: 'potion', amount: 2, flag: 'pickup_pew_potion', label: 'Potion' },
  ];
  const exits: MapExit[] = [
    baseExit(11, 19, 3, 1, 'forest', 7, 1, 'down'),
    baseExit(25, 10, 1, 2, 'route3', 1, 10, 'right'),
  ];

  protectAll(b, buildings, npcs, signs, pickups);
  b.scatter('T', 0.36, 1501);
  b.scatter('P', 0.16, 3001);
  b.scatter('r', 0.06, 4501);
  clearMarks(b, signs, pickups, npcs);

  return {
    id: 'pewter',
    name: 'Pewter City',
    sub: 'A city of gray stone and sturdy hearts',
    music: 'pewter',
    tilesets: { primary: 'shared', secondary: 'metro' },
    rows: b.rows(),
    buildings,
    npcs,
    signs,
    pickups,
    exits,
    healMap: true,
    battleBg: 'town',
  };
}

/* ------------------------------------------------------------------ */
/* ROUTE 3                                                             */
/* ------------------------------------------------------------------ */

function makeRoute3(): WorldMap {
  const b = new MapBuilder(36, 22).border('T');
  b.rect(16, 0, 1, 22, 's');
  b.rect(17, 0, 4, 22, '~');
  b.rect(21, 0, 1, 22, 's');
  b.rect(0, 10, 36, 2, ',');
  b.rect(17, 10, 4, 2, 'b');
  b.rect(4, 3, 6, 4, '"');
  b.rect(6, 7, 2, 3, ',');
  b.rect(8, 14, 6, 4, '"');
  b.rect(11, 12, 2, 2, ',');
  b.rect(24, 4, 6, 4, '"');
  b.rect(26, 8, 2, 2, ',');
  b.rect(26, 14, 6, 4, '"');
  b.rect(28, 12, 2, 2, ',');
  b.rect(11, 6, 4, 3, '"');
  b.rect(12, 9, 2, 1, ',');
  b.rect(2, 4, 2, 2, 'f');
  b.rect(31, 8, 2, 2, 'f');
  b.put(3, 16, 'r').put(24, 18, 'r').put(33, 4, 'r').put(2, 8, 'r');

  const npcs: NpcDef[] = [
    { id: 'lass', x: 8, y: 10, dir: 'right', look: 'lass', name: 'Lass Robin', lines: [], role: 'trainer:lass', sight: 4 },
    { id: 'hiker', x: 27, y: 11, dir: 'left', look: 'hiker', name: 'Hiker Clark', lines: [], role: 'trainer:hiker', sight: 4 },
    {
      id: 'camper', x: 23, y: 9, dir: 'down', look: 'boy', name: 'Camper',
      lines: ['Cerulean City is east, just across the river bridge.', 'Cerulean Gym Leader Misty is tough! Her Starmie is very fast.'],
    },
  ];
  const signs: SignDef[] = [
    { x: 2, y: 12, text: 'ROUTE 3\nPewter City - Cerulean City. Cross the river bridge.' },
    { x: 23, y: 12, text: 'ROUTE 3\nWatch for wild Pokémon in the tall grass.' },
  ];
  const pickups: PickupDef[] = [
    { id: 'r3_super', x: 11, y: 13, item: 'superpotion', amount: 1, flag: 'pickup_r3_super', label: 'Super Potion' },
    { id: 'r3_orb', x: 33, y: 11, item: 'orb', amount: 3, flag: 'pickup_r3_orb', label: 'Poké Ball' },
    { id: 'r3_coins', x: 12, y: 9, item: 'coins', amount: 250, flag: 'pickup_r3_coins', label: '250 coins' },
  ];
  const exits: MapExit[] = [
    baseExit(0, 10, 1, 2, 'pewter', 24, 10, 'left'),
    baseExit(35, 10, 1, 2, 'cerulean', 1, 10, 'right'),
  ];

  protectAll(b, [], npcs, signs, pickups);
  b.scatter('T', 0.3, 1601);
  b.scatter('P', 0.18, 3201);
  b.scatter('r', 0.07, 4801);
  b.scatter('f', 0.05, 5001);
  clearMarks(b, signs, pickups, npcs);

  return {
    id: 'route3',
    name: 'Route 3',
    sub: 'A river bridge on the road to Cerulean City',
    music: 'route3',
    tilesets: { primary: 'shared', secondary: 'trail' },
    rows: b.rows(),
    buildings: [],
    npcs,
    signs,
    pickups,
    exits,
    encounters: [
      { species: 'spearow', min: 8, max: 10, weight: 30 },
      { species: 'rattata', min: 8, max: 10, weight: 25 },
      { species: 'ekans', min: 9, max: 11, weight: 15 },
      { species: 'sandshrew', min: 9, max: 11, weight: 15 },
      { species: 'oddish', min: 9, max: 11, weight: 15 },
    ],
    encounterRate: 0.15,
    battleBg: 'field',
  };
}

/* ------------------------------------------------------------------ */
/* CERULEAN CITY                                                       */
/* ------------------------------------------------------------------ */

function makeCerulean(): WorldMap {
  const b = new MapBuilder(26, 24).border('T');
  b.rect(0, 10, 26, 2, ',');
  b.rect(11, 0, 3, 10, ',');
  b.rect(11, 12, 3, 11, ',');
  b.rect(13, 13, 8, 6, ':');
  b.rect(16, 12, 2, 1, ':');
  b.put(16, 15, 'o').put(17, 15, 'o').put(16, 16, 'o').put(17, 16, 'o');
  b.rect(23, 1, 1, 22, 'F');
  b.put(23, 10, ',');
  b.rect(5, 8, 3, 2, ',');
  b.rect(5, 19, 7, 1, ',');
  b.put(18, 9, ',');
  b.rect(13, 22, 5, 1, ',');
  b.rect(21, 3, 2, 2, 'f');
  b.rect(8, 14, 2, 2, 'f');

  const buildings: BuildingDef[] = [
    { id: 'gym', x: 3, y: 4, w: 6, h: 4, style: 'gym', door: { x: 5, y: 7 }, doorAction: 'gym:misty', label: 'Cerulean Gym' },
    { id: 'shop', x: 16, y: 5, w: 5, h: 4, style: 'shop', door: { x: 18, y: 8 }, doorAction: 'shop', label: 'Cerulean Poké Mart' },
    { id: 'rest', x: 3, y: 15, w: 5, h: 4, style: 'rest', door: { x: 5, y: 18 }, doorAction: 'rest', label: 'Cerulean Pokémon Center' },
    { id: 'house', x: 16, y: 19, w: 4, h: 3, style: 'house', door: { x: 17, y: 21 }, doorAction: 'home', label: 'Cerulean House' },
  ];
  const npcs: NpcDef[] = [
    { id: 'misty', x: 6, y: 9, dir: 'down', look: 'misty', name: 'Misty', lines: [], role: 'gym:misty' },
    { id: 'gate_east', x: 23, y: 10, dir: 'left', look: 'guard', name: 'Gate Guard', lines: [], role: 'guard_cerulean', hideFlag: 'badge_cascade' },
    {
      id: 'girl', x: 15, y: 14, dir: 'down', look: 'girl', name: 'Girl',
      lines: ['Nugget Bridge is north of town. Only the strong reach the top!', 'The east gate to Route 6 and Vermilion City is guarded. The guard wants to see the Cascade Badge.'],
    },
    {
      id: 'oldman', x: 19, y: 17, dir: 'down', look: 'oldman', name: 'Old Man',
      lines: ['A grand ship called the S.S. Anne is docked in Vermilion City.', 'The crew loves visitors. I hear they are short on helpers after a big storm!'],
    },
  ];
  const signs: SignDef[] = [
    { x: 10, y: 12, text: 'CERULEAN CITY\nA beautiful city with a sky-blue aura.' },
    { x: 14, y: 9, text: 'NUGGET BRIDGE\nNorth of Cerulean. Brave duelists gather there.' },
    { x: 21, y: 12, text: 'CERULEAN GYM\nLeader: Misty. The Tomboyish Mermaid.' },
  ];
  const pickups: PickupDef[] = [
    { id: 'cer_orb', x: 9, y: 11, item: 'orb', amount: 2, flag: 'pickup_cer_orb', label: 'Poké Ball' },
    { id: 'cer_potion', x: 14, y: 13, item: 'potion', amount: 2, flag: 'pickup_cer_potion', label: 'Potion' },
  ];
  const exits: MapExit[] = [
    baseExit(0, 10, 1, 2, 'route3', 34, 10, 'left'),
    baseExit(11, 0, 3, 1, 'nugget', 7, 22, 'up'),
    baseExit(25, 10, 1, 2, 'route6', 9, 1, 'down'),
  ];

  protectAll(b, buildings, npcs, signs, pickups);
  b.scatter('T', 0.36, 1701);
  b.scatter('P', 0.16, 3401);
  b.scatter('f', 0.05, 5101);
  clearMarks(b, signs, pickups, npcs);

  return {
    id: 'cerulean',
    name: 'Cerulean City',
    sub: 'A beautiful city with a sky-blue aura',
    music: 'cerulean',
    tilesets: { primary: 'shared', secondary: 'water' },
    rows: b.rows(),
    buildings,
    npcs,
    signs,
    pickups,
    exits,
    healMap: true,
    battleBg: 'town',
  };
}

/* ------------------------------------------------------------------ */
/* NUGGET BRIDGE                                                       */
/* ------------------------------------------------------------------ */

function makeNugget(): WorldMap {
  const b = new MapBuilder(15, 24).border('T');
  b.rect(0, 12, 15, 4, '~');
  b.rect(7, 0, 1, 24, ',');
  b.rect(7, 12, 1, 4, 'b');
  b.rect(5, 2, 5, 9, ',');
  b.rect(6, 16, 1, 7, 'F');
  b.rect(8, 16, 1, 7, 'F');
  b.put(5, 3, 'l').put(9, 3, 'l');
  b.rect(4, 2, 1, 3, 'f');
  b.rect(10, 7, 1, 2, 'f');

  const npcs: NpcDef[] = [
    { id: 'duel1', x: 7, y: 20, dir: 'down', look: 'boy', name: 'Bridge Duelist Timmy', lines: [], role: 'trainer:nugget1', hideFlag: 't_nugget1', sight: 4 },
    { id: 'duel2', x: 7, y: 17, dir: 'down', look: 'lass', name: 'Bridge Duelist Ethan', lines: [], role: 'trainer:nugget2', hideFlag: 't_nugget2', sight: 3 },
    { id: 'duel3', x: 7, y: 13, dir: 'down', look: 'hiker', name: 'Bridge Duelist Nora', lines: [], role: 'trainer:nugget3', hideFlag: 't_nugget3', sight: 3 },
    { id: 'gary', x: 7, y: 4, dir: 'down', look: 'rival', name: 'Gary', lines: [], role: 'rival:2', hideFlag: 'rival2', sight: 3 },
    {
      id: 'camper', x: 5, y: 8, dir: 'right', look: 'boy', name: 'Camper',
      lines: ['Wow, you made it past every duelist!', 'The view from Nugget Bridge is the best in Kanto. Take a moment to enjoy it!'],
    },
  ];
  const signs: SignDef[] = [
    { x: 8, y: 2, text: 'NUGGET BRIDGE\nA famous bridge where trainers test each other.' },
  ];
  const pickups: PickupDef[] = [
    { id: 'nug_super', x: 9, y: 9, item: 'superpotion', amount: 1, flag: 'pickup_nug_super', label: 'Super Potion' },
  ];
  const exits: MapExit[] = [baseExit(7, 23, 1, 1, 'cerulean', 12, 1, 'down')];
  const triggers: TriggerDef[] = [
    { id: 'nugget_lookout', x: 7, y: 11, w: 1, h: 1, flag: 'trg_nugget_lookout', script: 'trigger:nugget-lookout' },
  ];

  protectAll(b, [], npcs, signs, pickups);
  b.scatter('T', 0.42, 1801);
  b.scatter('P', 0.15, 3601);
  clearMarks(b, signs, pickups, npcs);
  b.put(6, 16, 'F').put(8, 16, 'F');
  for (let y = 17; y <= 22; y += 1) {
    b.put(6, y, 'F');
    b.put(8, y, 'F');
  }

  return {
    id: 'nugget',
    name: 'Nugget Bridge',
    sub: 'A famous bridge where trainers test each other',
    music: 'route24',
    tilesets: { primary: 'shared', secondary: 'water' },
    rows: b.rows(),
    buildings: [],
    npcs,
    signs,
    pickups,
    exits,
    triggers,
    battleBg: 'field',
  };
}

/* ------------------------------------------------------------------ */
/* ROUTE 6                                                             */
/* ------------------------------------------------------------------ */

function makeRoute6(): WorldMap {
  const b = new MapBuilder(20, 28).border('T');
  b.rect(8, 0, 3, 28, ',');
  b.rect(0, 12, 9, 2, ',');
  b.rect(2, 1, 1, 26, 'F');
  b.put(2, 12, ',');
  b.rect(3, 5, 4, 4, '"');
  b.rect(12, 7, 5, 4, '"');
  b.rect(3, 17, 4, 4, '"');
  b.rect(12, 18, 5, 4, '"');
  b.rect(17, 3, 2, 3, 'f');
  b.rect(2, 23, 3, 2, 'f');
  b.put(5, 22, 'r').put(15, 24, 'r').put(17, 14, 'r').put(4, 2, 'r');

  const npcs: NpcDef[] = [
    { id: 'gate_west', x: 2, y: 12, dir: 'right', look: 'guard', name: 'Gate Guard', lines: [], role: 'guard_route6', hideFlag: 'badge_thunder' },
    { id: 'dana', x: 9, y: 9, dir: 'down', look: 'lass', name: 'Picnicker Dana', lines: [], role: 'trainer:route6a', sight: 4 },
    { id: 'marco', x: 10, y: 19, dir: 'down', look: 'hiker', name: 'Camper Marco', lines: [], role: 'trainer:route6b', sight: 3 },
    {
      id: 'walker', x: 5, y: 15, dir: 'down', look: 'hiker', name: 'Traveller',
      lines: ['Vermilion City is south, and Cerulean City is north.', 'The west gate leads to Celadon City. The guard there only opens it for trainers with the Thunder Badge!'],
    },
  ];
  const signs: SignDef[] = [
    { x: 7, y: 24, text: 'ROUTE 6\nVermilion City is south. The west gate leads to Celadon City.' },
    { x: 11, y: 4, text: 'ROUTE 6\nTall grass ahead. Trainers from both cities meet here.' },
  ];
  const pickups: PickupDef[] = [
    { id: 'r6_orb', x: 9, y: 15, item: 'orb', amount: 2, flag: 'pickup_r6_orb', label: 'Poké Ball' },
    { id: 'r6_super', x: 11, y: 20, item: 'superpotion', amount: 1, flag: 'pickup_r6_super', label: 'Super Potion' },
  ];
  const exits: MapExit[] = [
    baseExit(8, 0, 3, 1, 'cerulean', 24, 10, 'left'),
    baseExit(8, 27, 3, 1, 'vermilion', 11, 1, 'down'),
    baseExit(0, 12, 1, 2, 'celadon', 26, 12, 'left'),
  ];
  const triggers: TriggerDef[] = [
    { id: 'route6_fork', x: 8, y: 14, w: 1, h: 1, flag: 'trg_route6_fork', script: 'trigger:route6-fork' },
  ];

  protectAll(b, [], npcs, signs, pickups);
  b.scatter('T', 0.32, 1901);
  b.scatter('P', 0.18, 3801);
  b.scatter('r', 0.07, 5701);
  b.scatter('f', 0.05, 7601);
  clearMarks(b, signs, pickups, npcs);

  return {
    id: 'route6',
    name: 'Route 6',
    sub: 'The road between Cerulean City and Vermilion City',
    music: 'route3',
    tilesets: { primary: 'shared', secondary: 'trail' },
    rows: b.rows(),
    buildings: [],
    npcs,
    signs,
    pickups,
    exits,
    triggers,
    encounters: [
      { species: 'pidgey', min: 13, max: 15, weight: 22 },
      { species: 'rattata', min: 13, max: 15, weight: 20 },
      { species: 'oddish', min: 13, max: 15, weight: 20 },
      { species: 'psyduck', min: 14, max: 16, weight: 14 },
      { species: 'growlithe', min: 14, max: 16, weight: 12 },
      { species: 'sandshrew', min: 14, max: 16, weight: 12 },
    ],
    encounterRate: 0.15,
    battleBg: 'field',
  };
}

/* ------------------------------------------------------------------ */
/* VERMILION CITY                                                      */
/* ------------------------------------------------------------------ */

function makeVermilion(): WorldMap {
  const b = new MapBuilder(26, 20).border('T');
  b.rect(10, 0, 3, 19, ',');
  b.rect(4, 10, 18, 2, ',');
  b.rect(6, 17, 5, 1, ',');
  b.rect(10, 18, 7, 1, ',');
  b.rect(19, 8, 1, 2, ',');
  b.rect(6, 8, 1, 2, ',');
  b.rect(2, 12, 2, 3, 's');
  b.rect(2, 13, 2, 2, '~');
  b.rect(22, 4, 2, 2, 'f');
  b.put(23, 13, 'l').put(9, 6, 'l');

  const buildings: BuildingDef[] = [
    { id: 'anne', x: 16, y: 3, w: 7, h: 5, style: 'ship', door: { x: 19, y: 7 }, doorAction: 'anne', label: 'S.S. Anne' },
    { id: 'rest', x: 4, y: 13, w: 5, h: 4, style: 'rest', door: { x: 6, y: 16 }, doorAction: 'rest', label: 'Vermilion Pokémon Center' },
    { id: 'mart', x: 4, y: 4, w: 5, h: 4, style: 'shop', door: { x: 6, y: 7 }, doorAction: 'shop', label: 'Vermilion Poké Mart' },
    { id: 'gym', x: 14, y: 14, w: 6, h: 4, style: 'gym', door: { x: 16, y: 17 }, doorAction: 'gym:surge', label: 'Vermilion Gym' },
  ];
  const npcs: NpcDef[] = [
    { id: 'surge', x: 17, y: 12, dir: 'down', look: 'surge', name: 'Lt. Surge', lines: [], role: 'gym:surge' },
    {
      id: 'deckhand', x: 21, y: 8, dir: 'down', look: 'sailor', name: 'Deckhand',
      lines: ['Deckhand: The S.S. Anne is docked at the pier! The crew needs a hand after that big storm.', 'Deckhand: Go on in through the ship door. Sailor Finn will meet you on deck!'],
    },
    {
      id: 'oldman', x: 20, y: 11, dir: 'down', look: 'oldman', name: 'Old Man',
      lines: ['Lt. Surge uses Electric Pokémon too. A Pikachu versus Raichu duel is a sight to see!', 'When his Raichu gets powered up, stay calm and use your bond.'],
    },
    {
      id: 'girl', x: 13, y: 12, dir: 'down', look: 'girl', name: 'Girl',
      lines: ['Vermilion Gym is just south. Lt. Surge\'s Raichu hits very hard!', 'Heal at the Pokémon Center before you go in. A full team and a high bond win battles!'],
    },
  ];
  const signs: SignDef[] = [
    { x: 9, y: 12, text: 'VERMILION CITY\nThe port of exquisite sunsets.' },
    { x: 20, y: 18, text: 'VERMILION GYM\nLeader: Lt. Surge. The Lightning Lieutenant.' },
  ];
  const pickups: PickupDef[] = [
    { id: 'ver_super', x: 21, y: 11, item: 'superpotion', amount: 1, flag: 'pickup_ver_super', label: 'Super Potion' },
    { id: 'ver_orb', x: 5, y: 11, item: 'orb', amount: 3, flag: 'pickup_ver_orb', label: 'Poké Ball' },
  ];
  const exits: MapExit[] = [baseExit(10, 0, 3, 1, 'route6', 9, 26, 'up')];

  protectAll(b, buildings, npcs, signs, pickups);
  b.scatter('T', 0.3, 2001);
  b.scatter('P', 0.15, 4001);
  clearMarks(b, signs, pickups, npcs);

  return {
    id: 'vermilion',
    name: 'Vermilion City',
    sub: 'The port of exquisite sunsets',
    music: 'vermilion',
    tilesets: { primary: 'shared', secondary: 'metro' },
    rows: b.rows(),
    buildings,
    npcs,
    signs,
    pickups,
    exits,
    healMap: true,
    battleBg: 'town',
  };
}

/* ------------------------------------------------------------------ */
/* CELADON CITY                                                        */
/* ------------------------------------------------------------------ */

function makeCeladon(): WorldMap {
  const b = new MapBuilder(28, 22).border('T');
  b.rect(0, 12, 28, 2, ',');
  b.rect(12, 4, 3, 17, ',');
  b.rect(14, 19, 10, 1, ',');
  b.rect(15, 7, 7, 3, ':');
  b.rect(18, 10, 2, 2, ',');
  b.rect(5, 8, 1, 4, ',');
  b.rect(4, 18, 4, 1, ',');
  b.rect(7, 14, 1, 5, ',');
  b.rect(10, 3, 2, 2, 'f');
  b.rect(26, 15, 1, 3, 'f');
  b.rect(1, 5, 1, 3, 'f');
  b.put(10, 8, 'l').put(20, 12 - 1, 'l').put(25, 14, 'l');

  const buildings: BuildingDef[] = [
    { id: 'gamecorner', x: 3, y: 4, w: 6, h: 4, style: 'shop', door: { x: 5, y: 7 }, doorAction: 'gamecorner', label: 'Celadon Game Corner' },
    { id: 'gym', x: 16, y: 3, w: 6, h: 4, style: 'gym', door: { x: 18, y: 6 }, doorAction: 'gym:erika', label: 'Celadon Gym' },
    { id: 'rest', x: 2, y: 14, w: 5, h: 4, style: 'rest', door: { x: 4, y: 17 }, doorAction: 'rest', label: 'Celadon Pokémon Center' },
    { id: 'mart', x: 21, y: 15, w: 5, h: 4, style: 'shop', door: { x: 23, y: 18 }, doorAction: 'shop', label: 'Celadon Poké Mart' },
  ];
  const npcs: NpcDef[] = [
    { id: 'erika', x: 18, y: 8, dir: 'down', look: 'erika', name: 'Erika', lines: [], role: 'gym:erika' },
    { id: 'nina', x: 10, y: 12, dir: 'down', look: 'girl', name: 'Collector Nina', lines: [], role: 'trade' },
    {
      id: 'man', x: 9, y: 8, dir: 'down', look: 'boy', name: 'Man',
      lines: ['The Game Corner hides a secret door behind the poster... Team Rocket is back, I tell you!', 'Only the brave should go in there. Stock up on Potions first!'],
    },
    {
      id: 'girl', x: 16, y: 13, dir: 'up', look: 'girl', name: 'Girl',
      lines: ['Gym Leader Erika loves Grass-type Pokémon. Pikachu has an easy time... but her Gloom has a sweet trick!', 'The Gym is on the north side of town, behind the plaza.'],
    },
    {
      id: 'oldman', x: 26, y: 14, dir: 'down', look: 'oldman', name: 'Old Man',
      lines: ['Saffron City is west, through the gate. Silph Co. is there, in the middle of the city.', 'Lavender Town lies east of Saffron City. They say Pokémon Tower is haunted... or cursed!'],
    },
  ];
  const signs: SignDef[] = [
    { x: 11, y: 14, text: 'CELADON CITY\nThe city of rainbow dreams.' },
    { x: 15, y: 10, text: 'CELADON GYM\nLeader: Erika. Nature\'s gentle beauty.' },
    { x: 9, y: 10, text: 'GAME CORNER\nPlay for fun. Win big!' },
  ];
  const pickups: PickupDef[] = [
    { id: 'cel_super', x: 26, y: 12, item: 'superpotion', amount: 2, flag: 'pickup_cel_super', label: 'Super Potion' },
    { id: 'cel_revive', x: 1, y: 13, item: 'revive', amount: 1, flag: 'pickup_cel_revive', label: 'Revive' },
    { id: 'cel_coins', x: 11, y: 13, item: 'coins', amount: 400, flag: 'pickup_cel_coins', label: '400 coins' },
  ];
  const exits: MapExit[] = [
    baseExit(27, 12, 1, 2, 'route6', 1, 12, 'right'),
    baseExit(0, 12, 1, 2, 'saffron', 1, 10, 'right'),
  ];

  protectAll(b, buildings, npcs, signs, pickups);
  b.scatter('T', 0.3, 2101);
  b.scatter('P', 0.15, 4201);
  b.scatter('f', 0.06, 6301);
  clearMarks(b, signs, pickups, npcs);

  return {
    id: 'celadon',
    name: 'Celadon City',
    sub: 'The city of rainbow dreams',
    music: 'celadon',
    tilesets: { primary: 'shared', secondary: 'metro' },
    rows: b.rows(),
    buildings,
    npcs,
    signs,
    pickups,
    exits,
    healMap: true,
    battleBg: 'city',
  };
}

/* ------------------------------------------------------------------ */
/* SAFFRON CITY                                                        */
/* ------------------------------------------------------------------ */

function makeSaffron(): WorldMap {
  const b = new MapBuilder(26, 22).border('T');
  b.rect(0, 10, 26, 2, ',');
  b.rect(12, 8, 3, 11, ',');
  b.rect(5, 18, 9, 1, ',');
  b.rect(5, 7, 1, 3, ',');
  b.rect(15, 17, 9, 2, ':');
  b.rect(2, 17, 2, 2, 'f');
  b.rect(23, 4, 2, 2, 'f');
  b.rect(21, 15, 2, 1, 'f');
  b.put(11, 12, 'l').put(15, 12, 'l');

  const buildings: BuildingDef[] = [
    { id: 'silph', x: 9, y: 3, w: 8, h: 5, style: 'spire', door: { x: 12, y: 7 }, doorAction: 'silph', label: 'Silph Co.' },
    { id: 'rest', x: 3, y: 3, w: 5, h: 4, style: 'rest', door: { x: 5, y: 6 }, doorAction: 'rest', label: 'Saffron Pokémon Center' },
    { id: 'mart', x: 3, y: 14, w: 5, h: 4, style: 'shop', door: { x: 5, y: 17 }, doorAction: 'shop', label: 'Saffron Poké Mart' },
    { id: 'gym', x: 17, y: 13, w: 6, h: 4, style: 'gym', door: { x: 19, y: 16 }, doorAction: 'gym:sabrina', label: 'Saffron Gym' },
  ];
  const npcs: NpcDef[] = [
    { id: 'sabrina', x: 20, y: 18, dir: 'down', look: 'sabrina', name: 'Sabrina', lines: [], role: 'gym:sabrina' },
    {
      id: 'man', x: 7, y: 11, dir: 'down', look: 'boy', name: 'Man',
      lines: ['Silph Co. has been taken over by Team Rocket! Their grunts are everywhere!', 'The Gym Leader Sabrina is strong, but Silph Co. must be saved first.'],
    },
    {
      id: 'girl', x: 16, y: 11, dir: 'left', look: 'girl', name: 'Girl',
      lines: ['Sabrina can see the future. She says a trainer with a Pikachu will free Silph Co.!', 'I think she means you. Good luck!'],
    },
  ];
  const signs: SignDef[] = [
    { x: 8, y: 9, text: 'SAFFRON CITY\nShining golden in the heart of Kanto.' },
    { x: 8, y: 7, text: 'SILPH CO.\nThe biggest company in Kanto.' },
    { x: 16, y: 19, text: 'SAFFRON GYM\nLeader: Sabrina. The Master of Psychic Pokémon.' },
  ];
  const pickups: PickupDef[] = [
    { id: 'saf_super', x: 23, y: 11, item: 'superpotion', amount: 2, flag: 'pickup_saf_super', label: 'Super Potion' },
    { id: 'saf_revive', x: 2, y: 10, item: 'revive', amount: 1, flag: 'pickup_saf_revive', label: 'Revive' },
    { id: 'saf_coins', x: 13, y: 17, item: 'coins', amount: 500, flag: 'pickup_saf_coins', label: '500 coins' },
  ];
  const exits: MapExit[] = [
    baseExit(0, 10, 1, 2, 'celadon', 26, 12, 'left'),
    baseExit(25, 10, 1, 2, 'lavender', 1, 10, 'right'),
  ];

  protectAll(b, buildings, npcs, signs, pickups);
  b.scatter('T', 0.3, 2201);
  b.scatter('P', 0.15, 4401);
  b.scatter('f', 0.05, 6601);
  clearMarks(b, signs, pickups, npcs);

  return {
    id: 'saffron',
    name: 'Saffron City',
    sub: 'Shining golden in the heart of Kanto',
    music: 'pewter',
    tilesets: { primary: 'shared', secondary: 'metro' },
    rows: b.rows(),
    buildings,
    npcs,
    signs,
    pickups,
    exits,
    healMap: true,
    battleBg: 'city',
  };
}

/* ------------------------------------------------------------------ */
/* LAVENDER TOWN                                                       */
/* ------------------------------------------------------------------ */

function makeLavender(): WorldMap {
  const b = new MapBuilder(24, 22).border('T');
  b.rect(0, 10, 23, 2, ',');
  b.rect(11, 1, 2, 21, ',');
  b.rect(12, 17, 6, 1, ',');
  b.rect(5, 17, 8, 1, ',');
  b.rect(2, 3, 3, 3, 'f');
  b.rect(20, 14, 2, 3, 'f');
  b.put(9, 4, 'l').put(14, 4, 'l').put(2, 9, 'l').put(21, 12, 'l');

  const buildings: BuildingDef[] = [
    { id: 'tower', x: 8, y: 2, w: 8, h: 6, style: 'spire', door: { x: 11, y: 7 }, doorAction: 'tower', label: 'Pokémon Tower' },
    { id: 'mart', x: 3, y: 13, w: 5, h: 4, style: 'shop', door: { x: 5, y: 16 }, doorAction: 'shop', label: 'Lavender Poké Mart' },
    { id: 'rest', x: 15, y: 13, w: 5, h: 4, style: 'rest', door: { x: 17, y: 16 }, doorAction: 'rest', label: 'Lavender Pokémon Center' },
  ];
  const npcs: NpcDef[] = [
    {
      id: 'oldman', x: 14, y: 9, dir: 'down', look: 'oldman', name: 'Old Man',
      lines: ['The spirits in Pokémon Tower are restless. They hide from plain sight.', 'Only the Silph Scope can show their true shape. Team Rocket stole one... I heard they hid it in Celadon City.'],
    },
    {
      id: 'girl', x: 9, y: 12, dir: 'down', look: 'girl', name: 'Girl',
      lines: ['Fuchsia City lies south through the tall grass. The Safari Zone is there!', 'The Gym Leader Koga uses Poison-type Pokémon. Be ready for sneaky tricks!'],
    },
    {
      id: 'channeler', x: 13, y: 18, dir: 'up', look: 'channeler', name: 'Channeler',
      lines: ['Channeler: I can hear the spirits calling from the top of the tower.', 'Channeler: If you have the Silph Scope, go inside and help them find peace.'],
    },
  ];
  const signs: SignDef[] = [
    { x: 10, y: 8, text: 'POKEMON TOWER\nA monument to the Pokémon that left us.' },
    { x: 13, y: 12, text: 'LAVENDER TOWN\nThe noble purple town at the foot of the tower.' },
  ];
  const pickups: PickupDef[] = [
    { id: 'lav_super', x: 20, y: 10, item: 'superpotion', amount: 2, flag: 'pickup_lav_super', label: 'Super Potion' },
    { id: 'lav_revive', x: 2, y: 11, item: 'revive', amount: 1, flag: 'pickup_lav_revive', label: 'Revive' },
  ];
  const exits: MapExit[] = [
    baseExit(0, 10, 1, 2, 'saffron', 24, 10, 'left'),
    baseExit(11, 21, 2, 1, 'fuchsia', 12, 1, 'down'),
  ];

  protectAll(b, buildings, npcs, signs, pickups);
  b.scatter('T', 0.34, 2301);
  b.scatter('P', 0.18, 4601);
  b.scatter('f', 0.05, 6901);
  clearMarks(b, signs, pickups, npcs);

  return {
    id: 'lavender',
    name: 'Lavender Town',
    sub: 'The noble purple town at the foot of Pokémon Tower',
    music: 'lavender',
    tilesets: { primary: 'shared', secondary: 'royal' },
    rows: b.rows(),
    buildings,
    npcs,
    signs,
    pickups,
    exits,
    healMap: true,
    battleBg: 'town',
  };
}

/* ------------------------------------------------------------------ */
/* FUCHSIA CITY                                                        */
/* ------------------------------------------------------------------ */

function makeFuchsia(): WorldMap {
  const b = new MapBuilder(26, 20).border('T');
  b.rect(11, 0, 3, 19, ',');
  b.rect(11, 10, 15, 2, ',');
  b.rect(6, 17, 6, 1, ',');
  b.rect(13, 18, 5, 1, ',');
  b.rect(6, 7, 3, 3, ',');
  b.rect(18, 7, 1, 3, ',');
  b.rect(2, 8, 2, 2, 'f');
  b.rect(22, 16, 2, 2, 'f');
  b.put(22, 6, 'r').put(3, 11, 'r').put(23, 16, 'P');

  const buildings: BuildingDef[] = [
    { id: 'gym', x: 4, y: 3, w: 6, h: 4, style: 'gym', door: { x: 6, y: 6 }, doorAction: 'gym:koga', label: 'Fuchsia Gym' },
    { id: 'safari', x: 16, y: 3, w: 6, h: 4, style: 'elder', door: { x: 18, y: 6 }, doorAction: 'safari', label: 'Safari Zone' },
    { id: 'mart', x: 4, y: 13, w: 5, h: 4, style: 'shop', door: { x: 6, y: 16 }, doorAction: 'shop', label: 'Fuchsia Poké Mart' },
    { id: 'rest', x: 15, y: 14, w: 5, h: 4, style: 'rest', door: { x: 17, y: 17 }, doorAction: 'rest', label: 'Fuchsia Pokémon Center' },
  ];
  const npcs: NpcDef[] = [
    { id: 'koga', x: 7, y: 8, dir: 'down', look: 'koga', name: 'Koga', lines: [], role: 'gym:koga' },
    {
      id: 'girl', x: 14, y: 12, dir: 'down', look: 'girl', name: 'Girl',
      lines: ['The Safari Zone is north of town. Wild Pokémon roam free there!', 'East of Fuchsia is the sea road to Cinnabar Island. The ferry dock is at the far end.'],
    },
    {
      id: 'oldman', x: 22, y: 13, dir: 'left', look: 'oldman', name: 'Old Man',
      lines: ['Cinnabar Island is across the sea to the east. Gym Leader Blaine loves Fire-types!', 'His Arcanine roars when its HP drops low. Keep your cool and use Super Potions!'],
    },
  ];
  const signs: SignDef[] = [
    { x: 10, y: 11, text: 'FUCHSIA CITY\nBeauty in the heart of nature.' },
    { x: 14, y: 9, text: 'FUCHSIA GYM\nLeader: Koga. The Poisonous Ninja Master.' },
    { x: 15, y: 8, text: 'SAFARI ZONE\nCatch wild Pokémon in the great park!' },
  ];
  const pickups: PickupDef[] = [
    { id: 'fuc_revive', x: 23, y: 10, item: 'revive', amount: 1, flag: 'pickup_fuc_revive', label: 'Revive' },
    { id: 'fuc_super', x: 14, y: 18, item: 'superpotion', amount: 2, flag: 'pickup_fuc_super', label: 'Super Potion' },
    { id: 'fuc_coins', x: 12, y: 5, item: 'coins', amount: 600, flag: 'pickup_fuc_coins', label: '600 coins' },
  ];
  const exits: MapExit[] = [
    baseExit(11, 0, 3, 1, 'lavender', 11, 20, 'up'),
    baseExit(25, 10, 1, 2, 'cinnabar', 1, 10, 'right'),
  ];

  protectAll(b, buildings, npcs, signs, pickups);
  b.scatter('T', 0.3, 2401);
  b.scatter('P', 0.16, 4801);
  b.scatter('f', 0.05, 7201);
  clearMarks(b, signs, pickups, npcs);

  return {
    id: 'fuchsia',
    name: 'Fuchsia City',
    sub: 'Beauty in the heart of nature',
    music: 'cerulean',
    tilesets: { primary: 'shared', secondary: 'metro' },
    rows: b.rows(),
    buildings,
    npcs,
    signs,
    pickups,
    exits,
    healMap: true,
    battleBg: 'city',
  };
}

/* ------------------------------------------------------------------ */
/* CINNABAR ISLAND                                                     */
/* ------------------------------------------------------------------ */

function makeCinnabar(): WorldMap {
  const b = new MapBuilder(24, 18).border('T');
  b.rect(0, 10, 23, 2, ',');
  b.put(23, 10, ',').put(23, 11, ',');
  b.rect(6, 8, 1, 2, ',');
  b.rect(14, 7, 3, 3, ',');
  b.rect(20, 7, 1, 3, ',');
  b.rect(11, 12, 4, 3, 's');
  b.rect(12, 13, 2, 2, '~');
  b.rect(2, 3, 2, 2, 'f');
  b.rect(21, 13, 2, 2, 'f');
  b.put(12, 3, 'r').put(22, 2, 'l').put(1, 9, 'l');

  const buildings: BuildingDef[] = [
    { id: 'rest', x: 4, y: 4, w: 5, h: 4, style: 'rest', door: { x: 6, y: 7 }, doorAction: 'rest', label: 'Cinnabar Pokémon Center' },
    { id: 'gym', x: 12, y: 3, w: 6, h: 4, style: 'gym', door: { x: 14, y: 6 }, doorAction: 'gym:blaine', label: 'Cinnabar Gym' },
    { id: 'mart', x: 19, y: 4, w: 4, h: 3, style: 'shop', door: { x: 21, y: 6 }, doorAction: 'shop', label: 'Cinnabar Poké Mart' },
  ];
  const npcs: NpcDef[] = [
    { id: 'blaine', x: 15, y: 8, dir: 'down', look: 'blaine', name: 'Blaine', lines: [], role: 'gym:blaine' },
    {
      id: 'sailor', x: 21, y: 10, dir: 'down', look: 'sailor', name: 'Ferry Sailor',
      lines: ['Ferry Sailor: The ferry is ready to sail to Viridian City whenever you are!', 'Ferry Sailor: Step onto the dock at the east end of town. It is the quickest way back to the mainland.'],
    },
    {
      id: 'scientist', x: 9, y: 11, dir: 'down', look: 'scientist', name: 'Scientist',
      lines: ['Scientist: The volcano under Cinnabar heats our hot springs and powers the Pokémon Lab.', 'Scientist: Gym Leader Blaine loves a fiery quiz. His Arcanine is his strongest partner!'],
    },
  ];
  const signs: SignDef[] = [
    { x: 11, y: 9, text: 'CINNABAR ISLAND\nA volcanic island of hot springs and research labs.' },
    { x: 18, y: 8, text: 'CINNABAR GYM\nLeader: Blaine. The Hot-Headed Quiz Master.' },
  ];
  const pickups: PickupDef[] = [
    { id: 'cin_super', x: 2, y: 11, item: 'superpotion', amount: 2, flag: 'pickup_cin_super', label: 'Super Potion' },
    { id: 'cin_orb', x: 12, y: 10, item: 'orb', amount: 3, flag: 'pickup_cin_orb', label: 'Poké Ball' },
  ];
  const exits: MapExit[] = [
    baseExit(0, 10, 1, 2, 'fuchsia', 24, 11, 'left'),
    baseExit(23, 10, 1, 2, 'viridian', 4, 12, 'right'),
  ];

  protectAll(b, buildings, npcs, signs, pickups);
  b.scatter('T', 0.28, 2501);
  b.scatter('P', 0.15, 5001);
  clearMarks(b, signs, pickups, npcs);

  return {
    id: 'cinnabar',
    name: 'Cinnabar Island',
    sub: 'A volcanic island of hot springs and research labs',
    music: 'cinnabar',
    tilesets: { primary: 'shared', secondary: 'water' },
    rows: b.rows(),
    buildings,
    npcs,
    signs,
    pickups,
    exits,
    healMap: true,
    battleBg: 'town',
  };
}

/* ------------------------------------------------------------------ */
/* INDIGO PLATEAU                                                      */
/* ------------------------------------------------------------------ */

function makeIndigo(): WorldMap {
  const b = new MapBuilder(24, 18).border('T');
  b.rect(1, 10, 22, 2, ',');
  b.put(23, 10, ',').put(23, 11, ',');
  b.rect(9, 12, 14, 2, ',');
  b.rect(9, 14, 1, 3, ',');
  b.rect(11, 8, 3, 2, ',');
  b.rect(5, 16, 5, 1, ',');
  b.rect(2, 8, 2, 2, 'f');
  b.rect(18, 4, 3, 2, 'f');
  b.put(19, 8, 'l').put(6, 14, 'l').put(18, 15, 'l');

  const buildings: BuildingDef[] = [
    { id: 'league', x: 8, y: 2, w: 8, h: 6, style: 'spire', door: { x: 11, y: 7 }, doorAction: 'league', label: 'Indigo Plateau League' },
    { id: 'rest', x: 3, y: 12, w: 5, h: 4, style: 'rest', door: { x: 5, y: 15 }, doorAction: 'rest', label: 'Indigo Pokémon Center' },
  ];
  const npcs: NpcDef[] = [
    {
      id: 'fan', x: 17, y: 11, dir: 'down', look: 'boy', name: 'League Fan',
      lines: ['Beyond those great doors wait the Elite Four and the Champion.', 'Heal at the Pokémon Center first! And get your bond high - it can save you in a clutch moment!'],
    },
    {
      id: 'guide', x: 19, y: 13, dir: 'down', look: 'oldman', name: 'League Guide',
      lines: ['Welcome to Indigo Plateau, the home of the Pokémon League.', 'The Elite Four use Ice, Fighting, Ghost and Dragon Pokémon. Build a team that can handle every type!'],
    },
  ];
  const signs: SignDef[] = [
    { x: 10, y: 9, text: 'INDIGO PLATEAU\nPokémon League Headquarters. Victory waits inside.' },
  ];
  const pickups: PickupDef[] = [
    { id: 'ind_super', x: 2, y: 10, item: 'superpotion', amount: 2, flag: 'pickup_ind_super', label: 'Super Potion' },
    { id: 'ind_revive', x: 2, y: 11, item: 'revive', amount: 1, flag: 'pickup_ind_revive', label: 'Revive' },
    { id: 'ind_coins', x: 20, y: 13, item: 'coins', amount: 800, flag: 'pickup_ind_coins', label: '800 coins' },
  ];
  const exits: MapExit[] = [baseExit(23, 10, 1, 2, 'viridian', 4, 12, 'left')];

  protectAll(b, buildings, npcs, signs, pickups);
  b.scatter('T', 0.3, 2601);
  b.scatter('P', 0.15, 5201);
  b.scatter('f', 0.05, 7801);
  clearMarks(b, signs, pickups, npcs);

  return {
    id: 'indigo',
    name: 'Indigo Plateau',
    sub: 'Home of the Pokémon League and the Elite Four',
    music: 'victoryRoad',
    tilesets: { primary: 'shared', secondary: 'royal' },
    rows: b.rows(),
    buildings,
    npcs,
    signs,
    pickups,
    exits,
    healMap: true,
    battleBg: 'city',
  };
}

/* ------------------------------------------------------------------ */
/* EXPORTS                                                             */
/* ------------------------------------------------------------------ */

export const MAPS: Record<string, WorldMap> = {
  pallet: makePallet(),
  route1: makeRoute1(),
  viridian: makeViridian(),
  forest: makeForest(),
  pewter: makePewter(),
  route3: makeRoute3(),
  cerulean: makeCerulean(),
  nugget: makeNugget(),
  route6: makeRoute6(),
  vermilion: makeVermilion(),
  celadon: makeCeladon(),
  saffron: makeSaffron(),
  lavender: makeLavender(),
  fuchsia: makeFuchsia(),
  cinnabar: makeCinnabar(),
  indigo: makeIndigo(),
};

export const MAP_ORDER = [
  'pallet', 'route1', 'viridian', 'forest', 'pewter', 'route3', 'cerulean', 'nugget',
  'route6', 'vermilion', 'celadon', 'saffron', 'lavender', 'fuchsia', 'cinnabar', 'indigo',
];

export const START_POSITION = { mapId: 'pallet', x: 6, y: 11, dir: 'up' as Dir };

// Move all 16 maps onto the real FireRed layouts and coordinates (see kantoLayouts.ts).
applyKantoLayouts(MAPS, START_POSITION);

export const TALL_GRASS = '"';

export const DOOR_ACTION_LABEL: Record<string, string> = {
  rest: 'Pokémon Center',
  shop: 'Poké Mart',
  lab: 'Oak Pokémon Lab',
  tower: 'Pokémon Tower',
  silph: 'Silph Co.',
  league: 'Indigo Plateau League',
  anne: 'S.S. Anne',
  gamecorner: 'Game Corner',
  home: 'House',
  neighbor: 'Rival\'s House',
  museum: 'Pewter Museum',
  safari: 'Safari Zone',
  viridian_gym: 'Viridian Gym',
};
