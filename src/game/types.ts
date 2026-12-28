export type Element =
  | 'Normal'
  | 'Fire'
  | 'Water'
  | 'Ice'
  | 'Electric'
  | 'Grass'
  | 'Flying'
  | 'Bug'
  | 'Poison'
  | 'Rock'
  | 'Ground'
  | 'Psychic'
  | 'Ghost'
  | 'Fighting'
  | 'Dragon'
  | 'Fairy'
  | 'Dark'
  | 'Steel';

export type Dir = 'up' | 'down' | 'left' | 'right';

/** The three kinds of Ball that can be thrown in a wild battle. */
export type BallKind = 'orb' | 'greatball' | 'ultraball';

/** Items a Pokémon can hold. Berries trigger once, and boosters raise one move type. */
export type HeldItemId = 'cheriberry' | 'chestoberry' | 'pechaberry' | 'sitrusberry' | 'lumberry' | 'magnet' | 'charcoal' | 'mysticwater' | 'miracleseed' | 'lightball';

export type ItemId =
  | BallKind
  | 'potion'
  | 'superpotion'
  | 'revive'
  | 'fullrestore'
  | 'fullheal'
  | 'antidote'
  | 'paralyzeheal'
  | 'burnheal'
  | 'iceheal'
  | 'awakening'
  | HeldItemId;

export type Bag = Record<ItemId, number>;

/** Abilities in the game. Each species has at most one. */
export type AbilityId = 'static' | 'poisonpoint' | 'blaze' | 'torrent' | 'overgrow' | 'swarm' | 'intimidate' | 'levitate';

/** A berry that cures a status condition when its holder gets one. */
export interface HeldEffect {
  /** Status conditions this berry cures. 'all' cures any status condition. */
  cures?: StatusCondition[] | 'all';
  /** Heals this share of max HP once, when the holder's HP drops to half or less (Sitrus Berry). */
  healPct?: number;
  /** Boosts moves of this type while the item is held. */
  element?: Element;
  /** Damage multiplier for the boosted type (1.2 = 20% more damage). */
  multiplier?: number;
  /** Light Ball: doubles Attack and Sp. Atk for a Pikachu that holds it. */
  pikachuBoost?: number;
}

/** Major status conditions. A Pokémon can have only one at a time. */
export type StatusCondition = 'paralysis' | 'poison' | 'burn' | 'sleep' | 'freeze';

export interface MoveEffect {
  /** The five stage kinds match the keys of Stages. 'heal', 'drain', 'status' and 'confuse' are handled separately. */
  kind: 'atk' | 'def' | 'spd' | 'acc' | 'eva' | 'heal' | 'drain' | 'status' | 'confuse' | 'focus';
  target: 'self' | 'foe';
  stages?: number;
  amount?: number;
  /** Status condition to inflict when kind is 'status'. */
  status?: StatusCondition;
  /** Percent chance for a damaging move's secondary effect. Damaging moves must set it; status moves ignore it. */
  chance?: number;
}

export interface MoveDef {
  id: string;
  name: string;
  type: Element;
  power: number;
  accuracy: number;
  pp: number;
  priority?: number;
  description: string;
  effect?: MoveEffect;
  /** Gen 4+ move category. Damaging moves are physical unless marked special. */
  category?: 'physical' | 'special';
  /** Moves like Swift always hit, even when the user's accuracy is low or the foe's evasion is high. */
  alwaysHit?: boolean;
  /** Number of hits for a multi-hit move: [min, max]. Undefined means one hit. */
  hits?: [number, number];
  /** Percent chance to make the target flinch, when this move hits before the target moves. */
  flinch?: number;
  /** Share of the damage dealt that the user takes back as recoil (0.25 = a quarter). */
  recoil?: number;
  /** Text after the user's name on the charge turn of a two-turn move, e.g. "took in sunlight!". */
  charge?: string;
}

export interface LearnEntry {
  level: number;
  move: string;
}

export interface SpeciesDef {
  id: string;
  dex: number;
  name: string;
  element: Element;
  secondary?: Element;
  height: string;
  weight: string;
  base: { hp: number; atk: number; def: number; spd: number };
  catchRate: number;
  expYield: number;
  evolvesTo?: string;
  evolveLevel?: number;
  learnset: LearnEntry[];
  description: string;
  flavor: string;
  cry: [number, number];
}

export interface MoveInstance {
  id: string;
  pp: number;
  maxPp: number;
}

export interface StatSpread {
  hp: number;
  atk: number;
  def: number;
  spd: number;
}

export interface Stages {
  atk: number;
  def: number;
  spd: number;
  /** Accuracy stage: raises the user's own hit chance. */
  acc: number;
  /** Evasion stage: lowers the foe's hit chance against the user. */
  eva: number;
}

export interface Creature {
  uid: string;
  speciesId: string;
  level: number;
  exp: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  /** Speed. */
  spd: number;
  /** Special Attack, used by special moves when the modern move split is on. */
  spAtk?: number;
  /** Special Defense, used by special moves when the modern move split is on. */
  spDef?: number;
  moves: MoveInstance[];
  /** Hidden potential, 0-31 per stat (fixed when the Pokémon is created). */
  ivs?: StatSpread;
  /** Training values, 0-252 per stat (raised by winning battles). */
  evs?: StatSpread;
  /** Partner bond, 0-100. Grows through battles, Gym wins, and healing. */
  bond?: number;
  /** Major status condition. Absent when healthy; a Pokémon Center heal or a faint clears it. */
  status?: StatusCondition;
  /** Held item. Berries trigger once and are used up; boosters stay held. */
  heldItem?: HeldItemId;
  /** Partner Pikachu: gets a small stat buff and its own partner perks in Yellow Enhanced. */
  partner?: boolean;
}

export interface EquippedGear {
  cap: string;
  jacket: string;
}

export type TacticId = 'horn' | 'counter' | 'switch' | 'charge' | 'guard' | 'aura';

export interface SignaturePhase {
  name: string;
  /** Triggers once when the leader's ace (last Pokémon on their team) drops to this HP fraction or below. */
  atHpPct: number;
  quote: string;
  foeBoosts?: Partial<Stages>;
  playerDrops?: Partial<Stages>;
  healPct?: number;
}

export type DifficultyId = 'casual' | 'balanced' | 'challenge';

export interface GameOptions {
  /** When on, the whole party shares battle EXP. Off by default (classic: only battlers gain EXP). */
  expShare: boolean;
  /** When on, special moves use Sp. Atk and Sp. Def instead of Attack and Defense. */
  physicalSpecialSplit: boolean;
  /** When on, Fairy moves use the Gen 6+ type chart. */
  fairyMatchups: boolean;
  /** When on, battle messages and pauses play in half the time. */
  fastBattles: boolean;
  /** Yellow Enhanced journey: partner overhaul, modern rules and the new Kanto features. */
  yellowEnhanced: boolean;
  /** Yellow Enhanced difficulty: Casual, Balanced or Challenge. */
  difficulty: DifficultyId;
  /** Pikachu follower in the overworld. */
  follower: boolean;
  /** Yellow Enhanced day/night tint and night badge on the overworld. */
  dayNight: boolean;
  /** Nuzlocke run: fainted Pokémon are released after a won battle. */
  nuzlocke: boolean;
}

export const DEFAULT_OPTIONS: GameOptions = {
  expShare: false,
  physicalSpecialSplit: false,
  fairyMatchups: false,
  fastBattles: false,
  yellowEnhanced: false,
  difficulty: 'balanced',
  follower: true,
  dayNight: false,
  nuzlocke: false,
};

/** Fresh Yellow Enhanced journeys start with these rules. */
export const YELLOW_OPTIONS: GameOptions = {
  expShare: true,
  physicalSpecialSplit: true,
  fairyMatchups: true,
  fastBattles: false,
  yellowEnhanced: true,
  difficulty: 'balanced',
  follower: true,
  dayNight: true,
  nuzlocke: false,
};

/** The rules a battle actually uses: Yellow Enhanced always runs the modern split and Fairy chart. */
export function effectiveOptions(options?: GameOptions): GameOptions {
  const merged = { ...DEFAULT_OPTIONS, ...(options ?? {}) };
  if (merged.yellowEnhanced) {
    merged.physicalSpecialSplit = true;
    merged.fairyMatchups = true;
  }
  return merged;
}

/** Choices made on the New Journey setup screen. */
export interface NewGameConfig {
  mode: 'yellow' | 'classic';
  difficulty: DifficultyId;
  nuzlocke: boolean;
  follower: boolean;
  dayNight: boolean;
}

export interface GameRun {
  version: number;
  /** Save slot number, 1-3. */
  slot: number;
  playerName: string;
  rivalName: string;
  starterId: string;
  /** UID of the partner Pikachu that chose the player. */
  partnerUid?: string;
  /** Lab partner picked from Oak's bonus (optional). */
  labStarterId?: string;
  mapId: string;
  x: number;
  y: number;
  dir: Dir;
  party: Creature[];
  box: Creature[];
  bag: Bag;
  coins: number;
  flags: Record<string, boolean>;
  seen: string[];
  caught: string[];
  /** Gym leader ids whose badge the player has earned. */
  badges: string[];
  /** Completed episode ids. */
  episodes: string[];
  /** Unlocked Trainer Card gear ids. */
  cosmetics: string[];
  equipped: EquippedGear;
  restMap: string;
  restX?: number;
  restY?: number;
  playSeconds: number;
  wins: number;
  turns: number;
  startedAt: number;
  /** Time of the last save. Used to sort save slots by most recent play. */
  lastSavedAt?: number;
  /** Optional modern battle rules. Older saves load with DEFAULT_OPTIONS. */
  options?: GameOptions;
  ended?: boolean;
}

export interface MapExit {
  x: number;
  y: number;
  w: number;
  h: number;
  to: string;
  tx: number;
  ty: number;
  tdir: Dir;
}

export type BuildingStyle = 'house' | 'lab' | 'rest' | 'shop' | 'elder' | 'spire' | 'gym' | 'ship';

export interface BuildingDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  style: BuildingStyle;
  door: { x: number; y: number };
  doorAction: string;
  label?: string;
}

export interface NpcDef {
  id: string;
  x: number;
  y: number;
  dir: Dir;
  look: string;
  name: string;
  lines: string[];
  flag?: string;
  /** Gym leader id, trainer id, 'oak', or a flavor role. */
  role?: string;
  hideFlag?: string;
  wander?: boolean;
  /** Trainer line of sight: how many tiles in front this NPC can spot the player. */
  sight?: number;
  /** Script pointer: id of the script that runs when the player talks to this NPC. */
  script?: string;
}

export interface TriggerDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Once this flag is set, the hidden trigger never fires again. */
  flag: string;
  /** Script pointer: id of the script that runs when the player steps on the trigger. */
  script: string;
}

export interface SignDef {
  x: number;
  y: number;
  text: string;
}

export interface PickupDef {
  id: string;
  x: number;
  y: number;
  item: ItemId | 'coins';
  amount: number;
  flag: string;
  label: string;
}

export type SecondaryTilesetId = 'meadow' | 'trail' | 'water' | 'metro' | 'royal';

/** FireRed overworld themes (rendered from the ROM, see audio.ts). */
export type MapMusic =
  | 'pallet'
  | 'route1'
  | 'route24'
  | 'route3'
  | 'forest'
  | 'pewter'
  | 'cerulean'
  | 'vermilion'
  | 'celadon'
  | 'lavender'
  | 'cinnabar'
  | 'victoryRoad';

export interface WorldMap {
  id: string;
  name: string;
  sub: string;
  music: MapMusic;
  /** Every map is drawn with two tilesets: the shared primary tileset and its own secondary tileset. */
  tilesets: { primary: 'shared'; secondary: SecondaryTilesetId };
  /** FireRed layout key (fireRedLayoutData.ts). When set, the map draws this real FireRed layout. */
  frLayout?: string;
  rows: string[];
  buildings: BuildingDef[];
  npcs: NpcDef[];
  signs: SignDef[];
  pickups: PickupDef[];
  exits: MapExit[];
  /** Hidden trigger tiles: stepping on them runs a script once. */
  triggers?: TriggerDef[];
  encounters?: { species: string; min: number; max: number; weight: number }[];
  encounterRate?: number;
  battleBg: 'field' | 'town' | 'city';
  healMap?: boolean;
}

export interface BattleSetup {
  kind: 'wild' | 'trainer';
  title: string;
  subtitle: string;
  opponentName: string;
  opponentParty: Creature[];
  intro: string;
  winText: string;
  loseText: string;
  reward: number;
  canRun: boolean;
  background: 'field' | 'town' | 'city';
  trainerId?: string;
  /** Gym battle: bond grows faster and the leader has a signature phase. */
  isGym?: boolean;
  /** Rival battle: bond grows faster. */
  isRival?: boolean;
  /** Pokémon League battle: bond grows even faster. */
  isLeague?: boolean;
  /** A gym rematch from the Trainer Card: no badge or story change. */
  rematch?: boolean;
  signature?: SignaturePhase;
}

export interface TacticDef {
  id: TacticId;
  name: string;
  tag: string;
  description: string;
  unlockBadges: number;
  hint: string;
}

export interface EpisodeDef {
  id: string;
  number: number;
  title: string;
  goal: string;
  flag: string;
  optional?: boolean;
}

export interface CosmeticDef {
  id: string;
  name: string;
  kind: 'cap' | 'jacket';
  description: string;
  unlock: string;
}

export interface BattleOutcome {
  result: 'win' | 'lose' | 'run' | 'caught';
  party: Creature[];
  box: Creature[];
  bag: Bag;
  coins: number;
  seen: string[];
  caught: string[];
  caughtSpecies?: string;
  turns: number;
  defeatReward: number;
}

export const SAVE_VERSION = 3;
export const SAVE_SLOT_COUNT = 3;
export const SAVE_KEY_PREFIX = 'ash-kanto-chronicle-save-v2-slot-';
export const MUTE_KEY = 'ash-kanto-chronicle-muted-v1';
