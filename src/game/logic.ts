import { BOND_CRIT, BOND_EVADE, BOND_HANG_ON, BOND_MAX, BOND_START, FAIRY_TYPE_CHART, ITEMS, ITEM_ORDER, MOVES, SPECIES, TYPE_CHART, abilityOfSpecies, specialBaseOf } from './data';
import {
  DEFAULT_OPTIONS,
  SAVE_KEY_PREFIX,
  SAVE_SLOT_COUNT,
  SAVE_VERSION,
  type AbilityId,
  type Bag,
  type BallKind,
  type Creature,
  type Element,
  type GameRun,
  type HeldEffect,
  type ItemId,
  type MoveEffect,
  type MoveInstance,
  type SpeciesDef,
  type Stages,
  type StatSpread,
  type StatusCondition,
} from './types';

let uidCounter = 0;
export function newUid(): string {
  uidCounter += 1;
  return `c${Date.now().toString(36)}${uidCounter}${Math.floor(Math.random() * 9999).toString(36)}`;
}

export const maxPartySize = 6;

export function expToNext(level: number): number {
  return Math.floor(8 + level * level * 2.5);
}

export const ZERO_STATS: StatSpread = { hp: 0, atk: 0, def: 0, spd: 0 };

/** Hidden potential: 0-31 in each stat, fixed when a Pokémon is created. */
export function rollIvs(): StatSpread {
  const r = () => Math.floor(Math.random() * 32);
  return { hp: r(), atk: r(), def: r(), spd: r() };
}

/** Fills in IV/EV spreads for Pokémon from older saves. */
export function ensureStatSpreads(c: Creature): void {
  if (!c.ivs) c.ivs = { ...ZERO_STATS };
  if (!c.evs) c.evs = { ...ZERO_STATS };
}

export function calcStats(
  species: SpeciesDef,
  level: number,
  ivs?: StatSpread,
  evs?: StatSpread,
  partner = false,
): { maxHp: number; atk: number; def: number; spAtk: number; spDef: number; spd: number } {
  const b = species.base;
  const iv = ivs ?? ZERO_STATS;
  const ev = evs ?? ZERO_STATS;
  const part = (base: number, key: keyof StatSpread): number =>
    Math.floor(((base * 2 + iv[key] + Math.floor(ev[key] / 4)) * level) / 100);
  const special = specialBaseOf(species);
  // Partner Pikachu in Yellow Enhanced gets a 10% partner buff to every stat.
  const buff = (n: number) => (partner ? Math.round(n * 1.1) : n);
  return {
    maxHp: buff(part(b.hp, 'hp') + level + 10),
    atk: buff(part(b.atk, 'atk') + 5),
    def: buff(part(b.def, 'def') + 5),
    // Special stats use the Attack IV/EV and the Defense IV/EV, so older saves need no new data.
    spAtk: buff(part(special.spAtk, 'atk') + 5),
    spDef: buff(part(special.spDef, 'def') + 5),
    spd: buff(part(b.spd, 'spd') + 5),
  };
}

/** Winning a battle trains the party: each healthy Pokémon gains 2 EVs in the foe's best stat. */
export function awardEvs(party: Creature[], foe: SpeciesDef): void {
  const key: keyof StatSpread =
    foe.base.atk >= foe.base.def && foe.base.atk >= foe.base.spd ? 'atk' : foe.base.def >= foe.base.spd ? 'def' : 'spd';
  for (const c of party) {
    if (c.hp <= 0) continue;
    ensureStatSpreads(c);
    c.evs![key] = Math.min(252, c.evs![key] + 2);
    const stats = calcStats(speciesOf(c), c.level, c.ivs, c.evs, Boolean(c.partner));
    const hpGain = Math.max(0, stats.maxHp - c.maxHp);
    c.maxHp = stats.maxHp;
    c.hp = Math.min(c.maxHp, c.hp + hpGain);
    c.atk = stats.atk;
    c.def = stats.def;
    c.spAtk = stats.spAtk;
    c.spDef = stats.spDef;
    c.spd = stats.spd;
  }
}

export function movesForLevel(speciesId: string, level: number): MoveInstance[] {
  const species = SPECIES[speciesId];
  const learned = species.learnset.filter((l) => l.level <= level).map((l) => l.move);
  const unique = Array.from(new Set(learned)).slice(-4);
  return unique.map((id) => ({ id, pp: MOVES[id].pp, maxPp: MOVES[id].pp }));
}

export function createCreature(
  speciesId: string,
  level: number,
  opts: { uid?: string; bond?: number; partner?: boolean } = {},
): Creature {
  const species = SPECIES[speciesId];
  const ivs = rollIvs();
  const evs = { ...ZERO_STATS };
  const stats = calcStats(species, level, ivs, evs, Boolean(opts.partner));
  return {
    uid: opts.uid ?? newUid(),
    speciesId,
    level,
    exp: 0,
    hp: stats.maxHp,
    ...stats,
    moves: movesForLevel(speciesId, level),
    ivs,
    evs,
    bond: Math.max(0, Math.min(BOND_MAX, opts.bond ?? BOND_START)),
    ...(opts.partner ? { partner: true } : {}),
  };
}

export function cloneCreature(c: Creature): Creature {
  return { ...c, moves: c.moves.map((m) => ({ ...m })) };
}

export function cloneBag(bag: Bag): Bag {
  return { ...bag };
}

/** A bag with every item at 0. */
export function emptyBag(): Bag {
  return Object.fromEntries(ITEM_ORDER.map((id) => [id, 0])) as Bag;
}

export function speciesOf(c: Creature): SpeciesDef {
  return SPECIES[c.speciesId] ?? SPECIES.pikachu;
}

export function effectiveness(attack: Element, defender: Element, fairyMatchups = false): number {
  if (fairyMatchups) {
    const modern = FAIRY_TYPE_CHART[attack]?.[defender];
    if (modern !== undefined) return modern;
  }
  return TYPE_CHART[attack]?.[defender] ?? 1;
}

export function typeMultiplier(attack: Element, defender: SpeciesDef, fairyMatchups = false): number {
  const first = effectiveness(attack, defender.element, fairyMatchups);
  const second = defender.secondary ? effectiveness(attack, defender.secondary, fairyMatchups) : 1;
  return first * second;
}

/** Stage multiplier for any battle stage (-3..+3): +1 gives 1.5x, -1 gives 0.67x. Used by stats, accuracy and evasion. */
export function stageMult(stage: number): number {
  return stage >= 0 ? (2 + stage) / 2 : 2 / (2 - stage);
}

/** Fresh battle stages: every stat, accuracy and evasion stage starts at 0. */
export function freshStages(): Stages {
  return { atk: 0, def: 0, spd: 0, acc: 0, eva: 0 };
}

/** The stage kinds a move effect can change (the keys of Stages). */
export const STAGE_KINDS: ReadonlyArray<keyof Stages> = ['atk', 'def', 'spd', 'acc', 'eva'];

/** True when a move effect kind changes one of the five battle stages. */
export function isStageKind(kind: MoveEffect['kind'] | undefined): kind is keyof Stages {
  return kind !== undefined && (STAGE_KINDS as ReadonlyArray<string>).includes(kind);
}

/** Moves a stage by delta within -3..+3. Returns false when it was already at the limit. */
export function shiftStage(stages: Stages, kind: keyof Stages, delta: number): boolean {
  const next = Math.max(-3, Math.min(3, stages[kind] + delta));
  if (next === stages[kind]) return false;
  stages[kind] = next;
  return true;
}

/**
 * Final hit chance in percent for a move: its accuracy, raised by the attacker's accuracy
 * stage and divided by the target's evasion stage. Always between 5 and 100.
 */
export function moveHitChance(accuracy: number, accStage: number, evaStage: number): number {
  const chance = (accuracy * stageMult(accStage)) / stageMult(evaStage);
  return Math.max(5, Math.min(100, chance));
}

/* ------------------------------ BOND ------------------------------ */

export const BOND_HEAL_GAIN = 5;

export function bondOf(c: Creature): number {
  if (typeof c.bond !== 'number') return BOND_START;
  return Math.max(0, Math.min(BOND_MAX, Math.round(c.bond)));
}

export function addBond(c: Creature, amount: number): number {
  const before = bondOf(c);
  c.bond = Math.max(0, Math.min(BOND_MAX, before + amount));
  return c.bond - before;
}

export interface BondTier {
  label: string;
  min: number;
  perks: string[];
}

export function bondTier(bond: number): BondTier {
  if (bond >= BOND_HANG_ON) return { label: 'Soulbound', min: BOND_HANG_ON, perks: ['Crit boost', 'Dodge boost', 'Hang on at 1 HP'] };
  if (bond >= BOND_EVADE) return { label: 'In Sync', min: BOND_EVADE, perks: ['Crit boost', 'Dodge boost'] };
  if (bond >= BOND_CRIT) return { label: 'Warming Up', min: BOND_CRIT, perks: ['Crit boost'] };
  return { label: 'New Partner', min: 0, perks: ['Grow bond in battle'] };
}

/** Extra critical-hit chance from bond (0.1% per bond point above 30, at bond 40+). */
export function bondCritBonus(bond: number): number {
  return bond >= BOND_CRIT ? (bond - 30) * 0.001 : 0;
}

/** Chance to dodge a foe move (0.3% per bond point above 50, at bond 60+). */
export function bondEvadeBonus(bond: number): number {
  return bond >= BOND_EVADE ? (bond - 50) * 0.003 : 0;
}

/** A partner at bond 80+ can hang on at 1 HP once per battle. */
export function bondCanHangOn(bond: number): boolean {
  return bond >= BOND_HANG_ON;
}

/* ------------------------------ STATUS ------------------------------ */

export const STATUS_NAME: Record<StatusCondition, string> = {
  paralysis: 'Paralysis',
  poison: 'Poison',
  burn: 'Burn',
  sleep: 'Sleep',
  freeze: 'Freeze',
};

/** Three-letter tag shown on battle plates and party cards. */
export const STATUS_TAG: Record<StatusCondition, string> = {
  paralysis: 'PAR',
  poison: 'PSN',
  burn: 'BRN',
  sleep: 'SLP',
  freeze: 'FRZ',
};

/**
 * Whether a status condition can be put on a species: Fire types cannot be burned,
 * Poison types cannot be poisoned, Ice types cannot be frozen and Electric types
 * cannot be paralyzed. A Pokémon that already has a status keeps it instead.
 */
export function canInflictStatus(species: SpeciesDef, status: StatusCondition): boolean {
  if (status === 'burn') return species.element !== 'Fire' && species.secondary !== 'Fire';
  if (status === 'poison') return species.element !== 'Poison' && species.secondary !== 'Poison';
  if (status === 'freeze') return species.element !== 'Ice' && species.secondary !== 'Ice';
  if (status === 'paralysis') return species.element !== 'Electric' && species.secondary !== 'Electric';
  return true;
}

/** Catch-rate multiplier from a status condition: sleep and freeze help most. */
export function statusCatchBonus(status?: StatusCondition): number {
  if (status === 'sleep' || status === 'freeze') return 2;
  if (status) return 1.5;
  return 1;
}

/** True for the items that are thrown to catch wild Pokémon. */
export function isBallItem(itemId: ItemId): itemId is BallKind {
  return itemId === 'orb' || itemId === 'greatball' || itemId === 'ultraball';
}

/**
 * Chance (0..1) that a thrown Ball catches a wild Pokémon. A weaker foe, a status
 * condition and a better Ball all raise it. The chance stays between 6% and the
 * Ball's own ceiling: 95% for a Poké Ball, 98% for a Great Ball, 99% for an Ultra Ball.
 */
export function catchChance(
  catchRate: number,
  hp: number,
  maxHp: number,
  status: StatusCondition | undefined,
  ball: BallKind,
): number {
  const item = ITEMS[ball];
  const hpFactor = 1 - 0.65 * (hp / Math.max(1, maxHp));
  const chance = catchRate * hpFactor * statusCatchBonus(status) * (item.catchBonus ?? 1);
  return Math.max(0.06, Math.min(item.catchMax ?? 0.95, chance));
}

/**
 * Number of wobbles a Ball makes. A successful catch with a strong roll wobbles longer:
 * 5 shakes when the roll is 15% of the catch chance or less, 4 when it is half the chance or
 * less, and 3 otherwise. `failRoll` (0..1) picks 0-2 shakes for a catch that fails.
 */
export function catchShakeCount(success: boolean, roll: number, chance: number, failRoll: number): number {
  if (!success) return Math.min(2, Math.floor(failRoll * 3));
  if (roll <= chance * 0.15) return 5;
  if (roll <= chance * 0.5) return 4;
  return 3;
}

/** Leftover damage at the end of a turn: poison takes 1/8 max HP, a burn takes 1/16. */
export function statusDamage(c: Creature): number {
  if (c.status === 'poison') return Math.max(1, Math.floor(c.maxHp / 8));
  if (c.status === 'burn') return Math.max(1, Math.floor(c.maxHp / 16));
  return 0;
}

/** True when a cure list removes this status condition. */
export function curesStatus(cures: StatusCondition[] | 'all' | undefined, status: StatusCondition | undefined): boolean {
  if (!cures || !status) return false;
  return cures === 'all' || cures.includes(status);
}

/* ------------------------------ ABILITIES & HELD ITEMS ------------------------------ */

/** Ability of a Pokémon, or undefined when its species has none. */
export function abilityOf(c: Creature): AbilityId | undefined {
  return abilityOfSpecies(c.speciesId);
}

/** Held item effect of a Pokémon, or undefined when it holds nothing. */
export function heldOf(c: Creature): HeldEffect | undefined {
  return c.heldItem ? ITEMS[c.heldItem]?.held : undefined;
}

/** Move types raised by the low-HP abilities (Blaze, Torrent, Overgrow, Swarm). */
const LOW_HP_ABILITY_TYPE: Partial<Record<AbilityId, Element>> = {
  blaze: 'Fire',
  torrent: 'Water',
  overgrow: 'Grass',
  swarm: 'Bug',
};

/** Damage multiplier for one move type from the attacker's held item and low-HP ability. */
export function typeBoost(c: Creature, moveType: Element): number {
  let mult = 1;
  const held = heldOf(c);
  if (held?.element === moveType) mult *= held.multiplier ?? 1.2;
  const ability = abilityOf(c);
  if (ability && LOW_HP_ABILITY_TYPE[ability] === moveType && c.hp <= c.maxHp / 3) mult *= 1.5;
  return mult;
}

/* ------------------------------ MEDICINE & HELD ITEMS IN THE BAG ------------------------------ */

/** Error text for a medicine item on one Pokémon, or null when the item can be used on it. */
export function medicineCheck(c: Creature, id: ItemId): string | null {
  const item = ITEMS[id];
  const name = speciesOf(c).name;
  if (item.held) return `${item.name} is a held item. Give it to a Pokémon instead.`;
  if (item.revives) return c.hp > 0 ? `${name} has not fainted. Save the ${item.name} for later.` : null;
  if (!item.full && !item.heal && !item.cures) return `${item.name} cannot be used on a Pokémon.`;
  if (c.hp <= 0) return `${name} has fainted. Wake it with a Revive first.`;
  if (item.full) return c.hp >= c.maxHp && !c.status ? `${name} is already at full HP and healthy!` : null;
  if (item.heal) return c.hp >= c.maxHp ? `${name} is already at full HP!` : null;
  if (!c.status) return `${name} has no status condition.`;
  if (!curesStatus(item.cures, c.status)) return `${item.name} does not cure ${STATUS_NAME[c.status].toLowerCase()}.`;
  return null;
}

/** Uses a medicine item on one Pokémon and returns the result text. Call medicineCheck first. */
export function applyMedicine(c: Creature, id: ItemId): string {
  const item = ITEMS[id];
  const name = speciesOf(c).name;
  if (item.revives) {
    c.hp = Math.max(1, Math.floor(c.maxHp / 2));
    return `${name} woke up with ${c.hp} HP!`;
  }
  if (item.full) {
    const had = c.status;
    c.hp = c.maxHp;
    c.status = undefined;
    return had
      ? `${name} recovered to full HP and its ${STATUS_NAME[had].toLowerCase()} was cured!`
      : `${name} recovered to full HP!`;
  }
  if (item.heal) return `${name} recovered ${healCreature(c, item.heal)} HP!`;
  const had = c.status;
  if (had) c.status = undefined;
  return `${name}'s ${had ? STATUS_NAME[had].toLowerCase() : 'status condition'} was cured!`;
}

/** Error text for giving a held item to one Pokémon, or null when it can hold it. */
export function heldGiftCheck(c: Creature, id: ItemId): string | null {
  const item = ITEMS[id];
  if (!item.held) return `${item.name} is not a held item.`;
  if (c.heldItem) return `${speciesOf(c).name} already holds ${ITEMS[c.heldItem].name}. Take it back first.`;
  return null;
}

/* ------------------------------ HEALING ------------------------------ */

export function healCreature(c: Creature, amount: number): number {
  const before = c.hp;
  c.hp = Math.min(c.maxHp, c.hp + amount);
  return c.hp - before;
}

/** Full heal at a Pokémon Center: HP, PP, status conditions and a bond boost for the whole party. */
export function healParty(party: Creature[], bondGain = 0): void {
  for (const c of party) {
    c.hp = c.maxHp;
    c.status = undefined;
    for (const m of c.moves) m.pp = m.maxPp;
    if (bondGain > 0) addBond(c, bondGain);
  }
}

export function partyHasAlive(party: Creature[]): boolean {
  return party.some((c) => c.hp > 0);
}

export function firstAliveIndex(party: Creature[]): number {
  const i = party.findIndex((c) => c.hp > 0);
  return i >= 0 ? i : 0;
}

/** A move a Pokémon wants to learn, waiting for the player to pick a move to forget. */
export interface PendingMove {
  uid: string;
  moveId: string;
}

export interface ExpGain {
  messages: string[];
  /** New moves that need the player's choice because the Pokémon already knows four moves. */
  pending: PendingMove[];
}

/**
 * Adds exp to one creature. Returns short messages for the battle log and the moves that
 * need a choice. A Pokémon with four moves no longer loses a move on its own: the caller
 * asks the player with learnMove.
 */
export function awardExp(c: Creature, amount: number): ExpGain {
  const messages: string[] = [];
  const pending: PendingMove[] = [];
  const name = speciesOf(c).name;
  c.exp += amount;
  messages.push(`${name} gained ${amount} EXP.`);
  let safety = 0;
  while (c.exp >= expToNext(c.level) && c.level < 60 && safety < 12) {
    safety += 1;
    c.exp -= expToNext(c.level);
    c.level += 1;
    const species = speciesOf(c);
    const stats = calcStats(species, c.level, c.ivs, c.evs, Boolean(c.partner));
    const hpGain = stats.maxHp - c.maxHp;
    c.maxHp = stats.maxHp;
    c.hp = Math.min(c.maxHp, c.hp + hpGain);
    c.atk = stats.atk;
    c.def = stats.def;
    c.spAtk = stats.spAtk;
    c.spDef = stats.spDef;
    c.spd = stats.spd;
    messages.push(`${name} grew to Lv. ${c.level}!`);
    const newMoves = species.learnset.filter((l) => l.level === c.level);
    for (const entry of newMoves) {
      if (c.moves.some((m) => m.id === entry.move)) continue;
      const move = MOVES[entry.move];
      if (!move) continue;
      if (c.moves.length < 4) {
        c.moves.push({ id: entry.move, pp: move.pp, maxPp: move.pp });
        messages.push(`${name} learned ${move.name}!`);
      } else {
        pending.push({ uid: c.uid, moveId: entry.move });
      }
    }
  }
  return { messages, pending };
}

/**
 * Teaches a move by replacing the move at forgetIndex. A null index means the Pokémon
 * skips the move (or simply learns it when it has a free slot).
 */
export function learnMove(c: Creature, moveId: string, forgetIndex: number | null): string {
  const move = MOVES[moveId];
  const name = speciesOf(c).name;
  if (!move) return `${name} did not learn the move.`;
  if (c.moves.some((m) => m.id === moveId)) return `${name} already knows ${move.name}.`;
  if (forgetIndex === null || forgetIndex < 0 || forgetIndex >= c.moves.length) {
    if (c.moves.length < 4) {
      c.moves.push({ id: moveId, pp: move.pp, maxPp: move.pp });
      return `${name} learned ${move.name}!`;
    }
    return `${name} did not learn ${move.name}.`;
  }
  const forgotten = c.moves[forgetIndex];
  c.moves[forgetIndex] = { id: moveId, pp: move.pp, maxPp: move.pp };
  return `${name} forgot ${MOVES[forgotten.id].name} and learned ${move.name}!`;
}

/** Moves a Pokémon can remember at its current level: its species learnset up to that level. */
export function relearnableMoves(c: Creature): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const entry of speciesOf(c).learnset) {
    if (entry.level > c.level || seen.has(entry.move) || !MOVES[entry.move]) continue;
    seen.add(entry.move);
    list.push(entry.move);
  }
  return list;
}

/** Move Reminder: teaches a move from the Pokémon's own learnset, replacing a chosen move. */
export function relearnMove(c: Creature, moveId: string, forgetIndex: number | null): string {
  const move = MOVES[moveId];
  const name = speciesOf(c).name;
  if (!move) return 'That move does not exist.';
  if (!relearnableMoves(c).includes(moveId)) return `${name} cannot remember ${move.name} yet.`;
  if (c.moves.some((m) => m.id === moveId)) return `${name} already knows ${move.name}.`;
  if (forgetIndex === null || forgetIndex < 0 || forgetIndex >= c.moves.length) {
    if (c.moves.length >= 4) return `${name} already knows four moves. Choose one to forget.`;
    c.moves.push({ id: moveId, pp: move.pp, maxPp: move.pp });
    return `${name} remembered ${move.name}!`;
  }
  const forgotten = c.moves[forgetIndex];
  c.moves[forgetIndex] = { id: moveId, pp: move.pp, maxPp: move.pp };
  return `${name} forgot ${MOVES[forgotten.id].name} and remembered ${move.name}!`;
}

/**
 * Evolves a creature if it has reached its evolution level. Returns a message or null.
 */
export function checkEvolution(c: Creature): string | null {
  const species = speciesOf(c);
  if (!species.evolvesTo || !species.evolveLevel) return null;
  if (c.level < species.evolveLevel) return null;
  const next = SPECIES[species.evolvesTo];
  if (!next) return null;
  const oldName = species.name;
  const oldMax = c.maxHp;
  c.speciesId = next.id;
  const stats = calcStats(next, c.level, c.ivs, c.evs, Boolean(c.partner));
  c.maxHp = stats.maxHp;
  c.hp = Math.min(c.maxHp, c.hp + Math.max(0, stats.maxHp - oldMax));
  c.atk = stats.atk;
  c.def = stats.def;
  c.spAtk = stats.spAtk;
  c.spDef = stats.spDef;
  c.spd = stats.spd;
  // Make sure the new form's natural moves are available, up to four.
  for (const entry of next.learnset) {
    if (entry.level > c.level) continue;
    if (c.moves.some((m) => m.id === entry.move)) continue;
    if (c.moves.length < 4) {
      const move = MOVES[entry.move];
      c.moves.push({ id: entry.move, pp: move.pp, maxPp: move.pp });
    }
  }
  return `${oldName} evolved into ${next.name}!`;
}

/* ------------------------------ SAVE SLOTS ------------------------------ */

function slotKey(slot: number): string {
  return `${SAVE_KEY_PREFIX}${slot}`;
}

function repairRun(parsed: GameRun, slot: number): GameRun | null {
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.party) || !parsed.party.length) return null;
  const run = parsed;
  run.version = SAVE_VERSION;
  // The storage key is the source of truth for the slot number, so a copied save never shows the wrong slot.
  run.slot = slot;
  if (typeof run.startedAt !== 'number' || !Number.isFinite(run.startedAt) || run.startedAt <= 0) {
    run.startedAt =
      typeof run.lastSavedAt === 'number' && Number.isFinite(run.lastSavedAt) && run.lastSavedAt > 0 ? run.lastSavedAt : Date.now();
  }
  if (typeof run.lastSavedAt !== 'number' || !Number.isFinite(run.lastSavedAt) || run.lastSavedAt <= 0) {
    run.lastSavedAt = run.startedAt;
  }
  // Older saves load with the classic rules until the player changes an option.
  run.options = { ...DEFAULT_OPTIONS, ...(run.options ?? {}) };
  run.box = run.box ?? [];
  // Every item starts at 0 in an older save, so new items work without a save reset.
  run.bag = { ...emptyBag(), ...(run.bag as Partial<GameRun['bag']> | undefined) };
  run.flags = run.flags ?? {};
  run.seen = run.seen ?? [];
  run.caught = run.caught ?? [];
  run.badges = run.badges ?? [];
  run.episodes = run.episodes ?? [];
  run.cosmetics = run.cosmetics ?? ['cap_kanto', 'jacket_kanto'];
  if (!run.cosmetics.includes('cap_kanto')) run.cosmetics.push('cap_kanto');
  if (!run.cosmetics.includes('jacket_kanto')) run.cosmetics.push('jacket_kanto');
  run.equipped = { cap: run.equipped?.cap || 'cap_kanto', jacket: run.equipped?.jacket || 'jacket_kanto' };
  for (const c of [...run.party, ...run.box]) {
    ensureStatSpreads(c);
    if (c.heldItem && !ITEMS[c.heldItem]?.held) delete c.heldItem;
    if (typeof c.bond !== 'number') c.bond = run.partnerUid && c.uid === run.partnerUid ? 40 : BOND_START;
    if (run.partnerUid && c.uid === run.partnerUid) c.partner = true;
    // Saves written before the modern move split have no special stats: fill them in from level and IVs.
    if (typeof c.spAtk !== 'number' || typeof c.spDef !== 'number') {
      const st = calcStats(speciesOf(c), c.level, c.ivs, c.evs, Boolean(c.partner));
      c.spAtk = st.spAtk;
      c.spDef = st.spDef;
    }
  }
  run.wins = run.wins ?? 0;
  run.turns = run.turns ?? 0;
  run.coins = run.coins ?? 0;
  run.playSeconds = run.playSeconds ?? 0;
  run.rivalName = run.rivalName ?? 'Gary';
  run.starterId = run.starterId ?? run.party[0]?.speciesId ?? 'pikachu';
  run.restMap = run.restMap ?? run.mapId ?? 'pallet';
  return run;
}

export function loadRun(slot = 1): GameRun | null {
  try {
    const raw = localStorage.getItem(slotKey(slot));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameRun;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.party) || !parsed.party.length) return null;
    return repairRun(parsed, slot);
  } catch {
    return null;
  }
}

export function saveRun(run: GameRun): void {
  // Stamp the save time so slots sort by the most recent play, not by when the journey started.
  run.lastSavedAt = Date.now();
  try {
    localStorage.setItem(slotKey(run.slot || 1), JSON.stringify(run));
  } catch {
    // The game still works when storage is blocked; progress just won't persist.
  }
}

export function clearSavedRun(slot = 1): void {
  try {
    localStorage.removeItem(slotKey(slot));
  } catch {
    // ignore
  }
}

export interface SaveSlotInfo {
  slot: number;
  run: GameRun | null;
}

/** Lists the three save slots with their saved runs (or null for an empty slot). */
export function listSaveSlots(): SaveSlotInfo[] {
  const slots: SaveSlotInfo[] = [];
  for (let slot = 1; slot <= SAVE_SLOT_COUNT; slot += 1) {
    slots.push({ slot, run: loadRun(slot) });
  }
  return slots;
}

/** Recency of a save: its last save time, or the start time for saves written before lastSavedAt existed. */
export function saveRecency(run: GameRun | null | undefined): number {
  if (!run) return 0;
  return run.lastSavedAt ?? run.startedAt ?? 0;
}

/** Returns the most recently played occupied slot, or null. */
export function latestSaveSlot(): SaveSlotInfo | null {
  let best: SaveSlotInfo | null = null;
  for (const s of listSaveSlots()) {
    if (!s.run) continue;
    if (!best || !best.run || saveRecency(s.run) > saveRecency(best.run)) best = s;
  }
  return best;
}
