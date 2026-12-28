import { useEffect, useReducer, useRef, useState } from 'react';
import { ABILITIES, ITEMS, ITEM_ORDER, MOVES, TACTICS, abilityOfSpecies, elementColor } from '../game/data';
import {
  STATUS_NAME,
  STATUS_TAG,
  abilityOf,
  addBond,
  applyMedicine,
  awardEvs,
  awardExp,
  bondCanHangOn,
  bondCritBonus,
  bondEvadeBonus,
  bondOf,
  canInflictStatus,
  catchChance,
  catchShakeCount,
  checkEvolution,
  cloneBag,
  cloneCreature,
  curesStatus,
  expToNext,
  firstAliveIndex,
  freshStages,
  heldOf,
  isBallItem,
  isStageKind,
  learnMove,
  medicineCheck,
  moveHitChance,
  partyHasAlive,
  shiftStage,
  speciesOf,
  stageMult,
  statusDamage,
  typeBoost,
  typeMultiplier,
  type PendingMove,
} from '../game/logic';
import { drawCreature, drawPokeball } from '../game/pixels';
import { artImg, drawItemIcon, drawMon } from '../game/gameArt';
import { drawBattleBackground } from '../game/scenes';
import type { AudioEngine } from '../game/audio';
import type { Bag, BallKind, BattleOutcome, BattleSetup, Creature, GameOptions, ItemId, MoveDef, Stages, StatusCondition, TacticId } from '../game/types';
import { PixelSprite } from './PixelSprite';
import { RigbyPikachu } from '../rigby/RigbyPikachu';

interface Props {
  setup: BattleSetup;
  party: Creature[];
  box: Creature[];
  bag: Bag;
  coins: number;
  seen: string[];
  caught: string[];
  /** Number of badges earned so far; gates the Field Tactics. */
  badgeCount: number;
  /** Rules chosen in Options (Exp. Share, move split, Fairy matchups), already resolved for Yellow Enhanced. */
  options: GameOptions;
  /** UID of the partner Pikachu that plays its Rigby2D rig in battle. */
  partnerUid?: string;
  audio: AudioEngine;
  onFinish: (outcome: BattleOutcome) => void;
}

type BPhase = 'intro' | 'menu' | 'fight' | 'bag' | 'target' | 'party' | 'tactic' | 'learn' | 'busy' | 'over';

interface BallFx {
  createdAt: number;
  shakes: number;
  success: boolean;
  /** Which Ball was thrown (Poké Ball, Great Ball or Ultra Ball), for its sprite. */
  item: BallKind;
}

interface Fx {
  playerHitAt: number;
  enemyHitAt: number;
  playerLungeAt: number;
  enemyLungeAt: number;
  /** Start of the mid-battle evolution pulse on the player's sprite, or -9999. */
  evolveAt: number;
  ball: BallFx | null;
}

interface BState {
  setup: BattleSetup;
  party: Creature[];
  activeIndex: number;
  box: Creature[];
  opp: Creature[];
  oppIndex: number;
  bag: Bag;
  coins: number;
  seen: Set<string>;
  caught: Set<string>;
  phase: BPhase;
  message: string;
  notice: string;
  busy: boolean;
  forcedSwitch: boolean;
  playerStages: Stages;
  oppStages: Stages;
  fx: Fx;
  turns: number;
  runAttempts: number;
  caughtSpecies?: string;
  bagHover: ItemId;
  /* Anime mechanics */
  tacticUsed: TacticId | null;
  counterTurnsLeft: number;
  switchMomentum: boolean;
  hangOnUsed: boolean;
  foeSignatureDone: boolean;
  /** Party indexes that have been on the field this battle (they earn full battle EXP). */
  participants: number[];
  /** Turns left asleep per Pokémon uid; the count is rolled when sleep starts. */
  sleepTurns: Record<string, number>;
  /** Page of the battle bag (6 items per page). */
  bagPage: number;
  /** Medicine item waiting for a target in the party picker. */
  targetItem: ItemId | null;
  /** New move waiting for the player to pick a move to forget. */
  learn: { uid: string; moveId: string } | null;
  /** Two-turn move being charged, per side (move id), or null. */
  charging: { player: string | null; foe: string | null };
  /** Turns of confusion left, per side. 0 means not confused. */
  confusion: { player: number; foe: number };
  /** Sides that have already moved this turn, and sides that flinched (a flinch loses the turn). */
  acted: { player: boolean; foe: boolean };
  flinched: { player: boolean; foe: boolean };
  /** Never Give Up! tactic: the next knockout hit on the player's active Pokémon leaves it at 1 HP. */
  tacticGuard: boolean;
  /** Focus Energy crit stages per side (each stage adds +50% critical-hit chance). */
  focus: { player: number; foe: number };
}

interface Focus {
  menu: number;
  moves: number;
  bag: number;
  party: number;
  tactic: number;
  target: number;
  learn: number;
}

const STRUGGLE: MoveDef = {
  id: 'struggle',
  name: 'Struggle',
  type: 'Normal',
  power: 40,
  accuracy: 100,
  pp: 1,
  description: 'A desperate tackle used when every move is out of PP.',
};

const rawPause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
const waitUntil = async (target: number) => {
  const ms = target - performance.now();
  if (ms > 0) await rawPause(ms);
};
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const now = () => performance.now();
const fmt = (n: number) => n.toLocaleString('en-US');

/** Poké Ball timing in ms: throw flight, first wobble, gap between wobbles, wobble length and lock delay. */
const BALL_FLIGHT_MS = 460;
const BALL_SHAKE_START = 650;
const BALL_SHAKE_GAP = 270;
const BALL_SHAKE_LEN = 230;
const BALL_LOCK_DELAY = 20;
/** Start time of wobble number i (0-based) after the throw. */
const ballShakeAt = (i: number) => BALL_SHAKE_START + i * BALL_SHAKE_GAP;
/** Time after the throw when a Ball that wobbled `shakes` times locks (success) or breaks free. */
const ballLockAt = (shakes: number) => ballShakeAt(shakes) + BALL_LOCK_DELAY;
/** A failed catch pops open at this time, after at most two wobbles. */
const BALL_BREAK_AT = 1440;
/** How long the evolution animation plays on the field sprite, and its slow white pulse period. */
const EVOLVE_MS = 1300;
const EVOLVE_PULSE_MS = 280;
/** Battle bag page size: one page is the 2 x 3 item grid. Held items are not used in battle. */
const BAG_PAGE_SIZE = 6;
/** Items that can be used from the bag during a battle: everything except held items. */
const BATTLE_ITEMS = ITEM_ORDER.filter((id) => !ITEMS[id].held);
const BAG_PAGES = Math.ceil(BATTLE_ITEMS.length / BAG_PAGE_SIZE);
/** A confused Pokémon hurts itself 1 turn in 3. Confusion lasts 2 to 4 turns; see inflictConfusion. */
const CONFUSION_SELF_HIT = 0.33;
/** How much faster messages and pauses play with the Fast battles option on. */
const FAST_BATTLE_PACE = 0.5;

// Paralysis halves Speed.
const effSpeed = (c: Creature, st: Stages): number => {
  const raw = c.spd * stageMult(st.spd);
  return c.status === 'paralysis' ? raw * 0.5 : raw;
};

/** Words for the five battle stages, used in battle messages. */
const STAT_LABEL: Record<keyof Stages, string> = { atk: 'attack', def: 'defense', spd: 'speed', acc: 'accuracy', eva: 'evasion' };

/** Battle text when a status condition starts. */
const STATUS_LINE: Record<StatusCondition, (label: string) => string> = {
  paralysis: (l) => `${l} was paralyzed! It may be unable to move!`,
  poison: (l) => `${l} was poisoned!`,
  burn: (l) => `${l} was burned!`,
  sleep: (l) => `${l} fell asleep!`,
  freeze: (l) => `${l} was frozen solid!`,
};

function findUsableMoves(c: Creature): Array<{ inst: Creature['moves'][number]; index: number }> {
  return c.moves
    .map((inst, index) => ({ inst, index }))
    .filter((x) => x.inst.pp > 0 && MOVES[x.inst.id]);
}

function labelFor(c: Creature, side: 'player' | 'foe'): string {
  return side === 'foe' ? `Foe ${speciesOf(c).name}` : speciesOf(c).name;
}

function isRockOrGround(defender: Creature): boolean {
  const sp = speciesOf(defender);
  return sp.element === 'Rock' || sp.element === 'Ground' || sp.secondary === 'Rock' || sp.secondary === 'Ground';
}

/** Effective type multiplier, including the Aim for the Horn tactic, Levitate and the optional Fairy chart. */
function effectiveMultiplier(moveType: MoveDef['type'], defender: Creature, hornActive: boolean, fairyMatchups: boolean): number {
  if (hornActive && moveType === 'Electric' && isRockOrGround(defender)) return 2;
  // Levitate makes its holder immune to Ground moves.
  if (moveType === 'Ground' && abilityOf(defender) === 'levitate') return 0;
  return typeMultiplier(moveType, speciesOf(defender), fairyMatchups);
}

/** Damage a confused Pokémon does to itself: a 40-power typeless physical hit with its own stats. */
function confusionSelfDamage(c: Creature): number {
  const base = Math.floor((((2 * c.level) / 5 + 2) * 40 * c.atk) / Math.max(1, c.def) / 50) + 2;
  return Math.max(1, Math.floor(base * (0.9 + Math.random() * 0.1)));
}

function calcDamage(
  attacker: Creature,
  defender: Creature,
  move: MoveDef,
  atkStage: number,
  defStage: number,
  crit: boolean,
  hornActive: boolean,
  fairyMatchups: boolean,
  special: boolean,
  boost: number,
): { damage: number; eff: number } {
  if (move.power <= 0) return { damage: 0, eff: 1 };
  const eff = effectiveMultiplier(move.type, defender, hornActive, fairyMatchups);
  if (eff <= 0) return { damage: 0, eff: 0 };
  // With the modern move split on, special moves use Sp. Atk and Sp. Def. Otherwise every move is physical.
  let attackStat = special ? attacker.spAtk ?? attacker.atk : attacker.atk;
  // Light Ball doubles both attacking stats for Pikachu.
  if (attacker.heldItem === 'lightball' && speciesOf(attacker).id === 'pikachu') attackStat *= 2;
  const defenceStat = special ? defender.spDef ?? defender.def : defender.def;
  // A burn halves the Attack stat of physical moves.
  const burned = attacker.status === 'burn' && !special ? 0.5 : 1;
  const atk = attackStat * stageMult(atkStage) * burned;
  const def = defenceStat * stageMult(defStage);
  const base = Math.floor((((2 * attacker.level) / 5 + 2) * move.power * atk) / def / 50) + 2;
  const stab = speciesOf(attacker).element === move.type ? 1.25 : 1;
  const critMult = crit ? 1.5 : 1;
  const rand = 0.85 + Math.random() * 0.15;
  return { damage: Math.max(1, Math.floor(base * stab * eff * critMult * rand * boost)), eff };
}

function chooseFoeMove(foe: Creature, target: Creature, foeStages: Stages, targetStages: Stages, fairyMatchups: boolean, targetConfused = false): MoveDef {
  const usable = findUsableMoves(foe);
  if (usable.length === 0) return STRUGGLE;
  let best: MoveDef = MOVES[usable[0].inst.id];
  let bestScore = -1;
  for (const { inst } of usable) {
    const move = MOVES[inst.id];
    let score: number;
    if (move.power > 0) {
      // Levitate makes Ground moves useless, so the foe scores them at zero.
      const immune = move.type === 'Ground' && abilityOf(target) === 'levitate';
      const eff = immune ? 0 : typeMultiplier(move.type, speciesOf(target), fairyMatchups);
      score = eff <= 0 ? 0 : move.power * eff * typeBoost(foe, move.type) * (0.75 + Math.random() * 0.5);
      if (speciesOf(foe).element === move.type) score *= 1.15;
    } else if (move.effect?.kind === 'heal') {
      score = foe.hp < foe.maxHp * 0.45 ? 90 : 8;
    } else if (move.effect && isStageKind(move.effect.kind)) {
      const kind = move.effect.kind;
      const own = move.effect.target === 'self';
      const st = own ? foeStages[kind] : targetStages[kind];
      // A self-buff is worth a turn until it is near the top; a foe debuff only while it can still fall.
      // 38 lets a 40-power STAB attack win most turns, while a stage move still shows up now and then.
      const useful = own ? st < 2 : st > -3;
      score = useful && foe.hp > foe.maxHp * 0.5 ? 38 : 4;
    } else if (move.effect?.kind === 'confuse') {
      // Confusion is worth a turn only when the target is not confused yet and can be hit by the move.
      const works = !targetConfused && typeMultiplier(move.type, speciesOf(target), fairyMatchups) > 0;
      score = works ? 42 * (0.75 + Math.random() * 0.5) : 0;
    } else if (move.effect?.kind === 'status' && move.effect.status) {
      // A status move is worth a turn only when it can actually affect the target.
      const status = move.effect.status;
      const works =
        !target.status &&
        canInflictStatus(speciesOf(target), status) &&
        typeMultiplier(move.type, speciesOf(target), fairyMatchups) > 0;
      score = works ? 42 * ((move.effect.chance ?? 100) / 100) * (0.75 + Math.random() * 0.5) : 0;
    } else {
      score = 20;
    }
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }
  return best;
}

function initialState(props: Props): BState {
  const party = props.party.map(cloneCreature);
  const opp = props.setup.opponentParty.map(cloneCreature);
  const seen = new Set(props.seen);
  for (const o of opp) seen.add(o.speciesId);
  const activeIndex = firstAliveIndex(party);
  // A Pokémon that is still asleep when a battle starts gets a fresh sleep count.
  const sleepTurns: Record<string, number> = {};
  for (const c of [...party, ...opp]) if (c.status === 'sleep') sleepTurns[c.uid] = 2 + Math.floor(Math.random() * 3);
  return {
    setup: props.setup,
    party,
    activeIndex,
    participants: [activeIndex],
    box: props.box.map(cloneCreature),
    opp,
    oppIndex: 0,
    bag: cloneBag(props.bag),
    coins: props.coins,
    seen,
    caught: new Set(props.caught),
    phase: 'intro',
    message: '',
    notice: '',
    busy: true,
    forcedSwitch: false,
    playerStages: freshStages(),
    oppStages: freshStages(),
    fx: { playerHitAt: -9999, enemyHitAt: -9999, playerLungeAt: -9999, enemyLungeAt: -9999, evolveAt: -9999, ball: null },
    turns: 0,
    runAttempts: 0,
    caughtSpecies: undefined,
    bagHover: 'orb',
    tacticUsed: null,
    counterTurnsLeft: 0,
    switchMomentum: false,
    hangOnUsed: false,
    foeSignatureDone: false,
    sleepTurns,
    bagPage: 0,
    targetItem: null,
    learn: null,
    charging: { player: null, foe: null },
    confusion: { player: 0, foe: 0 },
    acted: { player: false, foe: false },
    flinched: { player: false, foe: false },
    tacticGuard: false,
    focus: { player: 0, foe: 0 },
  };
}

/** Rigby2D animation for a move: signature moves get their own animation, other moves use the lunge. */
function rigAnimFor(moveId: string, damaging: boolean): string {
  if (['quick_attack', 'iron_tail', 'volt_tackle', 'surf', 'fly'].includes(moveId)) return moveId;
  return damaging ? 'attack' : 'bond';
}

export function BattleView(props: Props) {
  const bRef = useRef<BState | null>(null);
  if (!bRef.current) bRef.current = initialState(props);

  const audio = props.audio;
  const badgeCount = props.badgeCount;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const aliveRef = useRef(true);
  const finishedRef = useRef(false);
  const leaveTimerRef = useRef<number | null>(null);
  const mountRef = useRef(now());
  const [, force] = useReducer((n: number) => n + 1, 0);
  const [leaving, setLeaving] = useState(false);
  const [focus, setFocus] = useState<Focus>({ menu: 0, moves: 0, bag: 0, party: 0, tactic: 0, target: 0, learn: 0 });
  const focusRef = useRef<Focus>(focus);
  // Rigby2D partner rig: animation cue and ready flag (the canvas falls back to the FireRed back sprite until loaded).
  const [rigAnim, setRigAnim] = useState('idle');
  const [rigCue, setRigCue] = useState(0);
  const rigReadyRef = useRef(false);
  const playRig = (name: string) => {
    setRigAnim(name === 'idle' ? 'idle' : name);
    setRigCue((n) => n + 1);
  };

  const syncFocus = (next?: Partial<Focus>) => {
    if (next) focusRef.current = { ...focusRef.current, ...next };
    setFocus({ ...focusRef.current });
  };

  const b = () => bRef.current as BState;

  // Fast battles: the same flow, with every message and pause in half the time.
  const speedRef = useRef(1);
  speedRef.current = props.options.fastBattles ? FAST_BATTLE_PACE : 1;
  const pause = (ms: number) => rawPause(ms * speedRef.current);

  const say = async (text: string, ms = 750): Promise<void> => {
    const st = b();
    st.message = text;
    force();
    await pause(ms);
  };

  const finish = (result: BattleOutcome['result']) => {
    if (finishedRef.current || !aliveRef.current) return;
    finishedRef.current = true;
    const st = b();
    st.phase = 'over';
    setLeaving(true);
    force();
    const outcome: BattleOutcome = {
      result,
      party: st.party.map(cloneCreature),
      box: st.box.map(cloneCreature),
      bag: cloneBag(st.bag),
      coins: st.coins,
      seen: Array.from(st.seen),
      caught: Array.from(st.caught),
      caughtSpecies: st.caughtSpecies,
      turns: st.turns,
      defeatReward: 0,
    };
    leaveTimerRef.current = window.setTimeout(() => {
      leaveTimerRef.current = null;
      if (aliveRef.current) props.onFinish(outcome);
    }, 380);
  };

  const menuMessage = () => `What will ${speciesOf(b().party[b().activeIndex]).name} do?`;

  const toMenu = () => {
    const st = b();
    st.phase = 'menu';
    st.busy = false;
    st.forcedSwitch = false;
    st.notice = '';
    st.message = menuMessage();
    syncFocus({ menu: 0 });
    force();
  };

  /* ------------------------- Signature phase ------------------------- */

  const maybeSignature = async (): Promise<void> => {
    const st = b();
    const sig = st.setup.signature;
    if (!sig || st.foeSignatureDone) return;
    // The signature phase belongs to the leader's ace: the last Pokémon on their team.
    if (st.oppIndex !== st.opp.length - 1) return;
    const foe = st.opp[st.oppIndex];
    if (foe.hp <= 0 || foe.hp > foe.maxHp * sig.atHpPct) return;
    st.foeSignatureDone = true;
    const foeName = speciesOf(foe).name;
    const me = st.party[st.activeIndex];
    audio.ui();
    await say(sig.quote, 1250);
    if (sig.foeBoosts) {
      const risen: string[] = [];
      (Object.keys(sig.foeBoosts) as Array<keyof Stages>).forEach((k) => {
        const add = sig.foeBoosts?.[k] ?? 0;
        if (add > 0) {
          st.oppStages[k] = clamp(st.oppStages[k] + add, -3, 3);
          risen.push(STAT_LABEL[k]);
        }
      });
      if (risen.length) await say(`${foeName}'s ${risen.join(' and ')} rose!`, 850);
    }
    if (sig.playerDrops) {
      const fallen: string[] = [];
      (Object.keys(sig.playerDrops) as Array<keyof Stages>).forEach((k) => {
        const drop = sig.playerDrops?.[k] ?? 0;
        if (drop > 0) {
          st.playerStages[k] = clamp(st.playerStages[k] - drop, -3, 3);
          fallen.push(STAT_LABEL[k]);
        }
      });
      if (fallen.length) await say(`${speciesOf(me).name}'s ${fallen.join(' and ')} fell!`, 850);
    }
    if (sig.healPct && foe.hp > 0) {
      const healed = Math.min(foe.maxHp - foe.hp, Math.floor(foe.maxHp * sig.healPct));
      if (healed > 0) {
        foe.hp += healed;
        audio.useItem();
        await say(`${foeName} recovered ${healed} HP!`, 800);
      }
    }
    force();
  };

  /* ------------------------- Move execution ------------------------- */

  /** Removes a status condition and any sleep count from a battler. */
  const clearStatus = (c: Creature): void => {
    c.status = undefined;
    delete b().sleepTurns[c.uid];
  };

  /** A status-cure berry (Cheri, Chesto, Pecha, Lum) cures its holder as soon as it can. */
  const cureWithBerry = async (c: Creature, side: 'player' | 'foe'): Promise<void> => {
    const item = c.heldItem ? ITEMS[c.heldItem] : undefined;
    if (!item?.held?.cures || !curesStatus(item.held.cures, c.status)) return;
    const status = c.status as StatusCondition;
    c.status = undefined;
    delete b().sleepTurns[c.uid];
    c.heldItem = undefined;
    audio.useItem();
    force();
    await say(`${labelFor(c, side)}'s ${item.name} cured its ${STATUS_NAME[status].toLowerCase()}!`, 850);
  };

  /** Sitrus Berry: heals its holder once when HP drops to half or less. */
  const checkHeldBerry = async (c: Creature, side: 'player' | 'foe'): Promise<void> => {
    const item = c.heldItem ? ITEMS[c.heldItem] : undefined;
    const healPct = item?.held?.healPct;
    if (!item || !healPct || c.hp <= 0 || c.hp > c.maxHp * 0.5) return;
    const healed = Math.min(c.maxHp - c.hp, Math.max(1, Math.floor(c.maxHp * healPct)));
    if (healed <= 0) return;
    c.hp += healed;
    c.heldItem = undefined;
    audio.useItem();
    force();
    await say(`${labelFor(c, side)} ate its ${item.name} and restored ${healed} HP!`, 850);
  };

  /** Intimidate and other abilities that trigger when a Pokémon enters the field. */
  const applyEntryAbility = async (entering: Creature, side: 'player' | 'foe'): Promise<void> => {
    const st = b();
    if (abilityOf(entering) !== 'intimidate') return;
    const other = side === 'player' ? 'foe' : 'player';
    const target = side === 'player' ? st.opp[st.oppIndex] : st.party[st.activeIndex];
    const stages = side === 'player' ? st.oppStages : st.playerStages;
    if (target.hp <= 0) return;
    audio.statDown();
    await say(`${speciesOf(entering).name}'s Intimidate!`, 700);
    if (shiftStage(stages, 'atk', -1)) {
      force();
      await say(`${labelFor(target, other)}'s attack fell!`, 700);
    } else {
      await say(`${labelFor(target, other)}'s attack won't go any lower!`, 700);
    }
  };

  /** Static and Poison Point: a physical hit can leave the attacker with a status condition. */
  const contactAbility = async (
    holder: Creature,
    holderSide: 'player' | 'foe',
    attacker: Creature,
    attackerSide: 'player' | 'foe',
  ): Promise<void> => {
    const ability = abilityOf(holder);
    if ((ability !== 'static' && ability !== 'poisonpoint') || holder.hp <= 0 || attacker.hp <= 0) return;
    if (attacker.status) return;
    const status: StatusCondition = ability === 'static' ? 'paralysis' : 'poison';
    if (Math.random() >= 0.3 || !canInflictStatus(speciesOf(attacker), status)) return;
    audio.statDown();
    force();
    await say(`${speciesOf(holder).name}'s ${ABILITIES[ability].name}!`, 650);
    await inflictStatus(attacker, attackerSide, status);
  };

  /** Puts a status condition on a battler. Returns true when it stuck. */
  const inflictStatus = async (
    target: Creature,
    targetSide: 'player' | 'foe',
    status: StatusCondition,
    loud = false,
  ): Promise<boolean> => {
    const st = b();
    if (target.hp <= 0) return false;
    const label = labelFor(target, targetSide);
    if (target.status) {
      if (loud) await say(`${label} already has a status condition!`, 750);
      return false;
    }
    if (!canInflictStatus(speciesOf(target), status)) {
      if (loud) await say(`It doesn't affect ${label}...`, 800);
      return false;
    }
    target.status = status;
    if (status === 'sleep') st.sleepTurns[target.uid] = 2 + Math.floor(Math.random() * 3);
    audio.statDown();
    force();
    await say(STATUS_LINE[status](label), 850);
    await cureWithBerry(target, targetSide);
    return true;
  };

  /** Confuses a battler for 2 to 4 turns. Returns true when it worked. */
  const inflictConfusion = async (target: Creature, targetSide: 'player' | 'foe', loud = false): Promise<boolean> => {
    const st = b();
    if (target.hp <= 0) return false;
    const label = labelFor(target, targetSide);
    if (st.confusion[targetSide] > 0) {
      if (loud) await say(`${label} is already confused!`, 700);
      return false;
    }
    // The counter runs down at the start of each turn, and the turn it reaches zero is the
    // snap-out turn. Starting at 3 to 5 therefore gives 2 to 4 real turns of confusion.
    st.confusion[targetSide] = 3 + Math.floor(Math.random() * 3);
    audio.statDown();
    force();
    await say(`${label} became confused!`, 800);
    return true;
  };

  const executeMove = async (side: 'player' | 'foe', moveId: string): Promise<void> => {
    const st = b();
    const other = side === 'player' ? 'foe' : 'player';
    const attacker = side === 'player' ? st.party[st.activeIndex] : st.opp[st.oppIndex];
    const defender = side === 'player' ? st.opp[st.oppIndex] : st.party[st.activeIndex];
    const move = MOVES[moveId] ?? STRUGGLE;
    const atkStages = side === 'player' ? st.playerStages : st.oppStages;
    const defStages = side === 'player' ? st.oppStages : st.playerStages;
    const attLabel = labelFor(attacker, side);
    const defLabel = labelFor(defender, other);
    const hornActive = side === 'player' && st.tacticUsed === 'horn';

    // Flinch: a hit earlier this turn makes this Pokémon lose its move.
    if (st.flinched[side]) {
      st.flinched[side] = false;
      await say(`${attLabel} flinched!`, 650);
      return;
    }

    // Yellow Enhanced partner perk: at Bond 60+ a partner can shake off a status condition at the start of its turn.
    if (side === 'player' && props.options.yellowEnhanced && attacker.partner && attacker.status && bondOf(attacker) >= 60 && Math.random() < 0.3) {
      const had = attacker.status;
      clearStatus(attacker);
      audio.statUp();
      force();
      await say(`${attLabel} shook off its ${STATUS_NAME[had].toLowerCase()}! Its bond with you burned bright!`, 900);
      playRig('bond');
    }

    // Status conditions can stop a move before it starts. A move that never happens costs no PP.
    if (attacker.status === 'sleep') {
      const left = (st.sleepTurns[attacker.uid] ?? 1) - 1;
      if (left > 0) {
        st.sleepTurns[attacker.uid] = left;
        await say(`${attLabel} is fast asleep.`, 750);
        return;
      }
      clearStatus(attacker);
      audio.ui();
      await say(`${attLabel} woke up!`, 650);
    } else if (attacker.status === 'freeze') {
      if (Math.random() >= 0.2) {
        await say(`${attLabel} is frozen solid!`, 750);
        return;
      }
      clearStatus(attacker);
      audio.ui();
      await say(`${attLabel} thawed out!`, 650);
    } else if (attacker.status === 'paralysis' && Math.random() < 0.25) {
      await say(`${attLabel} is fully paralyzed! It can't move!`, 800);
      return;
    }

    // Confusion: a confused Pokémon may hurt itself instead of moving. The count runs down each turn.
    if (st.confusion[side] > 0) {
      st.confusion[side] -= 1;
      if (st.confusion[side] <= 0) {
        st.confusion[side] = 0;
        audio.ui();
        await say(`${attLabel} snapped out of confusion!`, 650);
      } else {
        await say(`${attLabel} is confused!`, 420);
        if (Math.random() < CONFUSION_SELF_HIT) {
          const selfDmg = confusionSelfDamage(attacker);
          attacker.hp = Math.max(0, attacker.hp - selfDmg);
          if (side === 'player') st.fx.playerHitAt = now();
          else st.fx.enemyHitAt = now();
          audio.hit(false);
          force();
          await pause(260);
          await say('It hurt itself in its confusion!', 750);
          if (attacker.hp <= 0) {
            clearStatus(attacker);
            audio.faint();
            await say(`${attLabel} fainted!`, 800);
          } else {
            await checkHeldBerry(attacker, side);
          }
          return;
        }
      }
    }

    // A two-turn move spends its PP on the charge turn; the release turn is free.
    const releasing = st.charging[side] === moveId;
    if (releasing) {
      st.charging[side] = null;
    } else {
      const inst = attacker.moves.find((m) => m.id === moveId && m.pp > 0);
      if (inst) inst.pp = Math.max(0, inst.pp - 1);
    }

    await say(`${attLabel} used ${move.name}!`, 420);
    if (side === 'player') {
      st.fx.playerLungeAt = now();
      if (attacker.uid === props.partnerUid && attacker.speciesId === 'pikachu') playRig(rigAnimFor(move.id, move.power > 0));
    } else {
      st.fx.enemyLungeAt = now();
    }
    force();
    await pause(130);

    // Two-turn moves (Solar Beam, Sky Attack, Dig): the first turn charges up, the next releases.
    if (move.charge && !releasing) {
      st.charging[side] = move.id;
      force();
      await say(`${attLabel} ${move.charge}`, 800);
      return;
    }

    // A Pokémon that dug underground cannot be hit by most moves.
    if (move.power > 0 && !move.alwaysHit && st.charging[other] === 'dig') {
      await say(`${defLabel} is underground!`, 650);
      return;
    }

    // Moves that target the user (buffs, healing) always land.
    const selfTarget = move.effect?.target === 'self';
    // A status move that the target's type ignores (like Thunder Wave on a Ground type) never rolls to hit.
    const statusIgnored =
      move.power <= 0 &&
      move.effect?.kind === 'status' &&
      effectiveMultiplier(move.type, defender, hornActive, props.options.fairyMatchups) <= 0;

    // Bond perk: a partner with high bond can read a foe's move and dodge it. Moves that never miss cannot be dodged.
    if (side === 'foe' && !selfTarget && !move.alwaysHit) {
      const dodge = bondEvadeBonus(bondOf(defender));
      if (dodge > 0 && Math.random() < dodge) {
        audio.ui();
        await say(`${defLabel} read the move and dodged!`, 780);
        return;
      }
    }

    // Overcharge tactic: the player's Electric moves never miss.
    const overcharged = side === 'player' && st.tacticUsed === 'charge' && move.type === 'Electric';

    // Hit check: the move's accuracy, raised by the attacker's accuracy stage and divided
    // by the defender's evasion stage. Moves that never miss skip this roll.
    if (!selfTarget && !move.alwaysHit && !statusIgnored && !overcharged) {
      const hitChance = moveHitChance(move.accuracy, atkStages.acc, defStages.eva);
      if (Math.random() * 100 >= hitChance) {
        await say(`${attLabel}'s attack missed!`, 650);
        return;
      }
    }

    // Status moves: buffs, debuffs and healing.
    if (move.power <= 0 && move.effect) {
      const effect = move.effect;
      if (effect.kind === 'heal') {
        const healed = Math.min(attacker.maxHp - attacker.hp, Math.floor(attacker.maxHp * (effect.amount ?? 0.4)));
        attacker.hp += healed;
        if (side === 'player') audio.useItem();
        force();
        if (healed > 0) await say(`${attLabel} recovered ${healed} HP!`, 750);
        else await say(`${attLabel} is already at full health!`, 700);
        return;
      }
      if (effect.kind === 'status') {
        if (!effect.status) return;
        // A status move that the target's type ignores does nothing (for example Thunder Wave on a Ground type).
        if (statusIgnored) {
          await say(`It doesn't affect ${defLabel}...`, 800);
          return;
        }
        await inflictStatus(defender, side === 'player' ? 'foe' : 'player', effect.status, true);
        return;
      }
      if (effect.kind === 'confuse') {
        await inflictConfusion(defender, side === 'player' ? 'foe' : 'player', true);
        return;
      }
      if (effect.kind === 'focus') {
        // Focus Energy: a real crit-stage boost (each stage adds +50% critical-hit chance), not an Attack boost.
        if (st.focus[side] >= 3) {
          await say(`${attLabel} is already pumped up!`, 700);
          return;
        }
        st.focus[side] += 1;
        audio.statUp();
        force();
        await say(`${attLabel} is getting pumped! Its critical-hit ratio rose!`, 850);
        return;
      }
      const targetStages = effect.target === 'self' ? atkStages : defStages;
      if (!isStageKind(effect.kind)) return;
      const statName = STAT_LABEL[effect.kind];
      const delta = (effect.stages ?? 1) * (effect.target === 'self' ? 1 : -1);
      const owner = effect.target === 'self' ? attLabel : defLabel;
      if (!shiftStage(targetStages, effect.kind, delta)) {
        await say(`${owner}'s ${statName} won't go any ${delta > 0 ? 'higher' : 'lower'}!`, 700);
      } else {
        if (side === 'player') {
          if (delta > 0) audio.statUp();
          else audio.statDown();
        }
        force();
        await say(`${owner}'s ${statName} ${delta > 0 ? 'rose' : 'fell'}${Math.abs(delta) > 1 ? ' sharply' : ''}!`, 750);
      }
      return;
    }

    // Damaging moves. Multi-hit moves (Twineedle, Pin Missile) land 2 to 5 separate hits.
    const hitCount = move.hits ? move.hits[0] + Math.floor(Math.random() * (move.hits[1] - move.hits[0] + 1)) : 1;
    const boost = typeBoost(attacker, move.type);
    // Focus Energy stages add +50% critical-hit chance per stage (stage 1 = 1/2, stage 2 = 100%).
    const baseCrit = Math.min(1, 1 / 16 + (side === 'player' ? bondCritBonus(bondOf(attacker)) : 0) + (st.focus[side] ?? 0) * 0.5);
    // Overcharge tactic: Electric moves land critical hits 25% of the time.
    const critChance = overcharged ? Math.max(0.25, baseCrit) : baseCrit;
    // Yellow Enhanced difficulty: Casual boosts damage the player deals, Challenge boosts damage foes deal.
    const diffBoost = !props.options.yellowEnhanced || props.options.difficulty === 'balanced'
      ? 1
      : side === 'player'
        ? (props.options.difficulty === 'casual' ? 1.12 : 0.92)
        : (props.options.difficulty === 'challenge' ? 1.12 : 0.92);
    // Counter Shield: foe damage drops by 40% for 3 turns and some bounces back.
    const shieldActive = side === 'foe' && st.counterTurnsLeft > 0;
    let totalDamage = 0;
    let reflected = 0;
    let hitsDone = 0;
    let anyCrit = false;
    let lastEff = 1;
    let hungOn = false;
    let guarded = false;

    for (let h = 0; h < hitCount; h += 1) {
      if (defender.hp <= 0) break;
      const crit = Math.random() < critChance;
      const { damage, eff } = calcDamage(
        attacker,
        defender,
        move,
        atkStages.atk,
        defStages.def,
        crit,
        hornActive,
        props.options.fairyMatchups,
        props.options.physicalSpecialSplit && move.category === 'special',
        boost * diffBoost,
      );
      lastEff = eff;
      if (eff <= 0) {
        if (h === 0) {
          await say(`It doesn't affect ${defLabel}...`, 800);
          return;
        }
        break;
      }
      let finalDamage = damage;
      if (shieldActive) {
        finalDamage = Math.max(1, Math.floor(damage * 0.6));
        reflected += Math.max(1, Math.floor(finalDamage * 0.25));
      }
      // Bond perk: at bond 80+ a partner can hang on at 1 HP, once per battle.
      // The Never Give Up! tactic does the same for any partner, once per battle.
      if (side === 'foe' && defender.hp - finalDamage <= 0 && !hungOn && !guarded) {
        if (!st.hangOnUsed && (bondCanHangOn(bondOf(defender)) || (props.options.yellowEnhanced && defender.partner && bondOf(defender) >= 60))) {
          hungOn = true;
          st.hangOnUsed = true;
        } else if (st.tacticGuard) {
          guarded = true;
          st.tacticGuard = false;
        }
      }
      if (hungOn || guarded) defender.hp = 1;
      else defender.hp = Math.max(0, defender.hp - finalDamage);
      totalDamage += finalDamage;
      hitsDone += 1;
      anyCrit = anyCrit || crit;
      if (side === 'player') st.fx.enemyHitAt = now();
      else {
        st.fx.playerHitAt = now();
        if (h === 0 && defender.uid === props.partnerUid && defender.speciesId === 'pikachu') playRig('hurt');
      }
      force();
      audio.hit(hungOn || guarded || eff > 1 || crit);
      await pause(hitCount > 1 ? 190 : 260);
      if (hungOn || guarded) break;
      // Static and Poison Point: a physical hit can leave the attacker with a status condition.
      if (move.category !== 'special') await contactAbility(defender, other, attacker, side);
      // A Sitrus Berry triggers between hits, so a 2-hit move can still trigger it after the first hit.
      await checkHeldBerry(defender, other);
    }
    if (hitsDone === 0) return;

    if (anyCrit) await say('A critical hit!', 480);
    if (hitsDone > 1) await say(`Hit ${hitsDone} times!`, 600);
    if (lastEff > 1) await say(hornActive && move.type === 'Electric' && typeMultiplier(move.type, speciesOf(defender), props.options.fairyMatchups) <= 1 ? 'Aim for the Horn! It is super effective!' : "It's super effective!", 520);
    else if (lastEff < 1) await say("It's not very effective...", 500);
    else if (!anyCrit && hitsDone === 1) await pause(140);

    if (hungOn) {
      if (defender.uid === props.partnerUid) playRig('bond');
      await say(`${defLabel} hung on with 1 HP! Its bond with you kept it standing!`, 1150);
    } else if (guarded) {
      await say(`${defLabel} held on with 1 HP! It never gives up!`, 1050);
    } else if (defender.hp <= 0) {
      clearStatus(defender);
      audio.faint();
      await say(`${defLabel} fainted!`, 800);
    }

    // Drain moves heal the attacker for part of the damage dealt.
    if (move.effect?.kind === 'drain' && attacker.hp > 0 && attacker.hp < attacker.maxHp && !hungOn && !guarded) {
      const drained = Math.min(attacker.maxHp - attacker.hp, Math.max(1, Math.floor(totalDamage * (move.effect.amount ?? 0.5))));
      if (drained > 0) {
        attacker.hp += drained;
        if (side === 'player') audio.useItem();
        force();
        await say(`${attLabel} drained ${drained} HP!`, 650);
      }
    }

    // Flinch: a move like Hyper Fang can make a foe that has not moved yet lose its turn.
    if (move.flinch && defender.hp > 0 && !st.acted[other] && Math.random() * 100 < move.flinch) {
      st.flinched[other] = true;
    }

    // Secondary effects: some damaging moves leave a status condition or change a stat.
    // A damaging move only triggers its effect when its data gives an explicit chance;
    // drain effects are handled above.
    const secondary = defender.hp > 0 ? move.effect : undefined;
    if (secondary && Math.random() * 100 < (secondary.chance ?? 0)) {
      const targetSide = side === 'player' ? 'foe' : 'player';
      if (secondary.kind === 'status' && secondary.status) {
        await inflictStatus(defender, targetSide, secondary.status);
      } else if (secondary.kind === 'confuse') {
        await inflictConfusion(defender, targetSide);
      } else if (isStageKind(secondary.kind)) {
        const kind = secondary.kind;
        const own = secondary.target === 'self';
        const owner = own ? attacker : defender;
        const stages = own ? atkStages : defStages;
        const delta = (secondary.stages ?? 1) * (own ? 1 : -1);
        if (shiftStage(stages, kind, delta)) {
          if (side === 'player') {
            if (delta > 0) audio.statUp();
            else audio.statDown();
          }
          force();
          await say(
            `${labelFor(owner, own ? side : targetSide)}'s ${STAT_LABEL[kind]} ${delta > 0 ? 'rose' : 'fell'}${Math.abs(delta) > 1 ? ' sharply' : ''}!`,
            750,
          );
        }
      }
    }

    // Recoil moves (Take Down) hurt the user for a share of the damage dealt.
    if (move.recoil && totalDamage > 0 && attacker.hp > 0) {
      const recoil = Math.max(1, Math.floor(totalDamage * move.recoil));
      attacker.hp = Math.max(0, attacker.hp - recoil);
      if (side === 'player') st.fx.playerHitAt = now();
      else st.fx.enemyHitAt = now();
      audio.hit(false);
      force();
      await pause(220);
      await say(`${attLabel} is hit by the recoil!`, 750);
      if (attacker.hp <= 0) {
        clearStatus(attacker);
        audio.faint();
        await say(`${attLabel} fainted!`, 800);
      } else {
        await checkHeldBerry(attacker, side);
      }
    }

    // The shield only spins and reflects while its partner is still standing.
    if (shieldActive && defender.hp > 0) {
      st.counterTurnsLeft = Math.max(0, st.counterTurnsLeft - 1);
      const foe = st.opp[st.oppIndex];
      if (reflected > 0 && foe.hp > 0) {
        foe.hp = Math.max(0, foe.hp - reflected);
        st.fx.enemyHitAt = now();
        audio.hit(false);
        force();
        await say(`Counter Shield bounced ${reflected} damage back at ${speciesOf(foe).name}!`, 900);
        if (foe.hp <= 0) {
          clearStatus(foe);
          audio.faint();
          await say(`Foe ${speciesOf(foe).name} fainted!`, 800);
        }
      }
      await say(st.counterTurnsLeft > 0 ? `Counter Shield holds for ${st.counterTurnsLeft} more turn${st.counterTurnsLeft > 1 ? 's' : ''}.` : 'Counter Shield faded.', 650);
    }
  };

  /* ------------------------- Status end of turn ------------------------- */

  /**
   * Leftover status damage at the end of a turn: poison takes 1/8 max HP and a
   * burn takes 1/16. The player's Pokémon is checked first and the loop stops
   * when a Pokémon faints, so both active Pokémon never faint from status in
   * the same turn and the caller can hand the faint to its usual handler.
   */
  const endOfTurn = async (): Promise<void> => {
    const st = b();
    for (const side of ['player', 'foe'] as const) {
      const target = side === 'player' ? st.party[st.activeIndex] : st.opp[st.oppIndex];
      const dmg = statusDamage(target);
      if (target.hp <= 0 || dmg <= 0) continue;
      const label = labelFor(target, side);
      const poison = target.status === 'poison';
      target.hp = Math.max(0, target.hp - dmg);
      if (side === 'player') st.fx.playerHitAt = now();
      else st.fx.enemyHitAt = now();
      audio.hit(false);
      force();
      await say(poison ? `${label} is hurt by poison!` : `${label} is hurt by its burn!`, 800);
      if (target.hp <= 0) {
        clearStatus(target);
        audio.faint();
        await say(`${label} fainted!`, 800);
        return;
      }
      // A Sitrus Berry can trigger after poison or burn damage.
      await checkHeldBerry(target, side);
    }
  };

  /* ------------------------- Faint handling ------------------------- */

  const handlePlayerFaint = async (): Promise<void> => {
    const st = b();
    st.counterTurnsLeft = 0;
    // Switching out or fainting ends two-turn charges and confusion.
    st.charging.player = null;
    st.confusion.player = 0;
    st.flinched.player = false;
    if (partyHasAlive(st.party)) {
      st.phase = 'party';
      st.busy = false;
      st.forcedSwitch = true;
      st.message = 'Choose your next Pokémon.';
      syncFocus({ party: firstAliveIndex(st.party) });
      force();
      return;
    }
    st.phase = 'busy';
    st.busy = true;
    force();
    audio.defeat();
    await say(`${speciesOf(st.party[st.activeIndex]).name} is out of energy...`, 800);
    await say('You have no Pokémon left that can battle!', 900);
    await say('You hurry back to the last Pokémon Center...', 1000);
    finish('lose');
  };

  /**
   * Gives one defeated foe's EXP to the party, then evolves any Pokémon that reached its
   * evolution level. Called as soon as each foe faints, so a Pokémon can level up and
   * evolve in the middle of a trainer battle.
   */
  const awardFaintExp = async (fallen: Creature): Promise<void> => {
    const st = b();
    const sp = speciesOf(fallen);
    const totalExp = Math.floor(sp.expYield * fallen.level * 0.45 * (st.setup.kind === 'trainer' ? 1.5 : 1));
    if (totalExp > 0) {
      const active = st.party[st.activeIndex];
      const msgs: string[] = [];
      const pending: PendingMove[] = [];
      if (active.hp > 0) {
        const gain = awardExp(active, totalExp);
        msgs.push(...gain.messages);
        pending.push(...gain.pending);
      }
      // Exp. Share is off by default (Options): then only the Pokémon that battled gain EXP.
      const battlers = new Set(st.participants.filter((i) => i !== st.activeIndex));
      const receivers = new Set<number>(battlers);
      if (props.options.expShare) {
        st.party.forEach((c, i) => {
          if (i !== st.activeIndex && c.hp > 0) receivers.add(i);
        });
      }
      let shared = false;
      for (const i of receivers) {
        const c = st.party[i];
        if (!c || c.hp <= 0) continue;
        if (!battlers.has(i)) shared = true;
        const gain = awardExp(c, Math.floor(totalExp * (battlers.has(i) ? 0.5 : 0.25)));
        msgs.push(...gain.messages);
        pending.push(...gain.pending);
      }
      if (shared) msgs.push('Exp. Share spread EXP to the whole party!');
      for (const msg of msgs) {
        if (msg.includes('grew to')) audio.levelUp();
        force();
        await say(msg, msg.includes('grew to') || msg.includes('learned') ? 900 : 620);
      }
      // New moves: the player picks which move to forget, so no move is lost on its own.
      for (const p of pending) {
        const mon = st.party.find((c) => c.uid === p.uid);
        const move = MOVES[p.moveId];
        if (!mon || mon.hp <= 0 || !move || mon.moves.some((m) => m.id === p.moveId)) continue;
        if (mon.moves.length < 4) {
          force();
          await say(learnMove(mon, p.moveId, null), 900);
          continue;
        }
        const forget = await chooseMoveToForget(mon, p.moveId);
        force();
        await say(learnMove(mon, p.moveId, forget), 950);
      }
    }
    // Evolution happens right away, so Pokémon can evolve in the middle of a battle.
    // Fainted Pokémon wait; a big EXP gain can cross two levels at once (Caterpie -> Metapod -> Butterfree).
    for (const c of st.party) {
      if (c.hp <= 0) continue;
      // Partner Pikachu refuses to evolve in Yellow Enhanced, just like Ash's Pikachu.
      if (c.partner && props.options.yellowEnhanced) continue;
      for (let stage = 0; stage < 3; stage += 1) {
        const cs = speciesOf(c);
        if (!cs.evolvesTo || !cs.evolveLevel || c.level < cs.evolveLevel) break;
        const onField = c === st.party[st.activeIndex];
        if (onField) st.fx.evolveAt = now();
        st.message = `What? ${cs.name} is evolving!`;
        force();
        audio.evolve();
        // The glow on the sprite runs in real time, so its wait is not shortened by Fast battles.
        await (onField ? rawPause(EVOLVE_MS) : pause(900));
        const evoMsg = checkEvolution(c);
        if (onField) st.fx.evolveAt = -9999;
        if (!evoMsg) break;
        const evolved = speciesOf(c);
        st.seen.add(evolved.id);
        st.caught.add(evolved.id);
        force();
        await say(evoMsg, 1100);
      }
    }
  };

  /* ------------------------- Move learning ------------------------- */

  const learnRef = useRef<((forget: number | null) => void) | null>(null);

  /** Opens the move-learning picker for a Pokémon with four moves and waits for the player's choice. */
  const chooseMoveToForget = (mon: Creature, moveId: string): Promise<number | null> =>
    new Promise((resolve) => {
      const st = b();
      learnRef.current = resolve;
      st.learn = { uid: mon.uid, moveId };
      st.phase = 'learn';
      st.busy = false;
      st.notice = '';
      syncFocus({ learn: 0 });
      force();
    });

  /** Applies the player's choice: the index of the move to forget, or null to skip the new move. */
  const resolveLearn = (forget: number | null): void => {
    const st = b();
    if (st.phase !== 'learn' || !learnRef.current) return;
    audio.confirm();
    const done = learnRef.current;
    learnRef.current = null;
    st.learn = null;
    st.phase = 'busy';
    st.busy = true;
    force();
    done(forget);
  };

  const handleOppFaint = async (): Promise<void> => {
    const st = b();
    // EXP, level-ups and evolution happen the moment a foe faints (FireRed style).
    await awardFaintExp(st.opp[st.oppIndex]);
    // The next foe enters fresh: no leftover charge or confusion from the last one.
    st.charging.foe = null;
    st.confusion.foe = 0;
    st.flinched.foe = false;
    const next = st.opp.findIndex((c, i) => i > st.oppIndex && c.hp > 0);
    if (next >= 0) {
      st.oppIndex = next;
      st.oppStages = freshStages();
      force();
      await pause(250);
      await say(`${st.setup.opponentName} sent out ${speciesOf(st.opp[next]).name}!`, 700);
      await applyEntryAbility(st.opp[next], 'foe');
      toMenu();
      return;
    }

    // Victory!
    st.phase = 'busy';
    st.busy = true;
    force();
    audio.victory(st.setup.isGym ? 'gym' : st.setup.kind === 'wild' ? 'wild' : 'trainer');
    await say('You won the battle!', 900);
    const active = st.party[st.activeIndex];
    if (st.setup.reward > 0) {
      st.coins += st.setup.reward;
      force();
      await say(`You received ${fmt(st.setup.reward)} coins for the win!`, 800);
    }
    for (const fallen of st.opp) awardEvs(st.party, speciesOf(fallen));

    // Bond growth: alive +1, active +1, Gym or Rival +2 extra, League +1 more.
    const bonus = (st.setup.isGym || st.setup.isRival ? 2 : 0) + (st.setup.isLeague ? 1 : 0);
    let activeGain = 0;
    let activeBond = 0;
    st.party.forEach((c, i) => {
      if (c.hp <= 0) return;
      const gain = 1 + (i === st.activeIndex ? 1 : 0) + bonus;
      addBond(c, gain);
      if (i === st.activeIndex) {
        activeGain = gain;
        activeBond = bondOf(c);
      }
    });
    if (active.hp > 0 && activeGain > 0) {
      audio.save();
      await say(`${speciesOf(active).name}'s bond with you grew! (+${activeGain}, now Bond ${activeBond})`, 1000);
    }
    finish('win');
  };

  /**
   * Handles fainted battlers after a turn. A fainted foe is resolved first (EXP, the next foe
   * or victory), then a fainted partner. This keeps recoil double knockouts in the right order:
   * a fainted foe never stays on the field, and a victory is never replaced by a faint.
   */
  const resolveFaints = async (): Promise<void> => {
    const st = b();
    if (st.opp[st.oppIndex].hp <= 0) await handleOppFaint();
    if (st.phase === 'over') return;
    if (st.party[st.activeIndex].hp <= 0) await handlePlayerFaint();
  };

  /** The foe's next move: a charged two-turn move is released, otherwise AI picks the best move. */
  const foeNextMove = (st: BState, foe: Creature, me: Creature): MoveDef => {
    if (st.charging.foe && MOVES[st.charging.foe]) return MOVES[st.charging.foe];
    return chooseFoeMove(foe, me, st.oppStages, st.playerStages, props.options.fairyMatchups, st.confusion.player > 0);
  };

  const enemyFreeHit = async (): Promise<void> => {
    const st = b();
    const foe = st.opp[st.oppIndex];
    const me = st.party[st.activeIndex];
    if (foe.hp <= 0) {
      await handleOppFaint();
      return;
    }
    // A free hit is a new turn for flinch purposes.
    st.acted = { player: false, foe: false };
    st.flinched = { player: false, foe: false };
    const foeMove = foeNextMove(st, foe, me);
    await executeMove('foe', foeMove.id);
    if (foe.hp <= 0 || me.hp <= 0) {
      await resolveFaints();
      return;
    }
    await endOfTurn();
    if (st.party[st.activeIndex].hp <= 0 || st.opp[st.oppIndex].hp <= 0) {
      await resolveFaints();
      return;
    }
    st.turns += 1;
    toMenu();
  };

  /* --------------------------- Player turns -------------------------- */

  /** Ends a normal player turn: a charged two-turn move releases right away, otherwise the menu opens. */
  const endPlayerTurn = (): void => {
    const st = b();
    const me = st.party[st.activeIndex];
    if (st.charging.player && me.hp > 0) {
      // The PP was spent on the charge turn, so the release goes ahead even when PP is now 0.
      const inst = me.moves.find((m) => m.id === st.charging.player);
      if (inst) {
        st.phase = 'fight';
        st.busy = false;
        st.notice = '';
        force();
        void playerUseMove(-1);
        return;
      }
      st.charging.player = null;
    }
    toMenu();
  };

  const playerUseMove = async (moveIndex: number): Promise<void> => {
    const st = b();
    if (st.busy || st.phase !== 'fight') return;
    st.phase = 'busy';
    st.busy = true;
    force();

    const me = st.party[st.activeIndex];
    const foe = st.opp[st.oppIndex];
    // A Pokémon that is charging a two-turn move must release it before it can pick another move.
    const charged = st.charging.player;
    const myMove: MoveDef = charged && MOVES[charged] ? MOVES[charged] : moveIndex >= 0 ? MOVES[me.moves[moveIndex].id] : STRUGGLE;
    const foeMove = foeNextMove(st, foe, me);

    const myPriority = myMove.priority ?? 0;
    const foePriority = foeMove.priority ?? 0;
    const mySpeed = effSpeed(me, st.playerStages);
    const foeSpeed = effSpeed(foe, st.oppStages);
    const foeFirst = foePriority > myPriority || (foePriority === myPriority && foeSpeed > mySpeed);

    // New turn: nobody has flinched yet.
    st.acted = { player: false, foe: false };
    st.flinched = { player: false, foe: false };

    const order: Array<'player' | 'foe'> = foeFirst ? ['foe', 'player'] : ['player', 'foe'];
    for (const side of order) {
      if (st.opp[st.oppIndex].hp <= 0 || st.party[st.activeIndex].hp <= 0) break;
      if (side === 'player') {
        await executeMove('player', myMove.id);
        // The signature phase only answers a damaging hit that actually landed.
        if (myMove.power > 0 && st.opp[st.oppIndex].hp > 0) await maybeSignature();
      } else {
        await executeMove('foe', foeMove.id);
      }
      st.acted[side] = true;
    }

    // Poison and burn hurt at the end of the turn, unless the battle just ended.
    if (st.opp[st.oppIndex].hp > 0 && st.party[st.activeIndex].hp > 0) await endOfTurn();
    if (st.party[st.activeIndex].hp <= 0 || st.opp[st.oppIndex].hp <= 0) {
      await resolveFaints();
      return;
    }
    st.turns += 1;
    endPlayerTurn();
  };

  const openFight = () => {
    const st = b();
    if (st.busy || st.phase !== 'menu') return;
    audio.ui();
    st.phase = 'fight';
    st.notice = '';
    syncFocus({ moves: 0 });
    force();
  };

  const openBag = () => {
    const st = b();
    if (st.busy || st.phase !== 'menu') return;
    audio.ui();
    st.phase = 'bag';
    st.notice = '';
    st.bagPage = 0;
    st.bagHover = BATTLE_ITEMS[0];
    syncFocus({ bag: 0 });
    force();
  };

  /** Flips the battle bag to another page of the 2 x 3 item grid. */
  const turnBagPage = (delta: number) => {
    const st = b();
    const next = clamp(st.bagPage + delta, 0, BAG_PAGES - 1);
    if (next === st.bagPage) return;
    st.bagPage = next;
    st.notice = '';
    st.bagHover = BATTLE_ITEMS[next * BAG_PAGE_SIZE];
    syncFocus({ bag: 0 });
    audio.ui();
    force();
  };

  const openParty = () => {
    const st = b();
    if (st.busy || st.phase !== 'menu') return;
    audio.ui();
    st.phase = 'party';
    st.forcedSwitch = false;
    st.message = 'Choose a Pokémon to switch in.';
    const idx = st.party.findIndex((c, i) => c.hp > 0 && i !== st.activeIndex);
    syncFocus({ party: idx >= 0 ? idx : st.activeIndex });
    force();
  };

  const openTactic = () => {
    const st = b();
    if (st.busy || st.phase !== 'menu') return;
    if (st.tacticUsed) {
      audio.cancel();
      st.notice = 'You already used your Field Tactic this battle.';
      force();
      window.setTimeout(() => {
        const cur = bRef.current;
        if (cur && cur.phase === 'menu') {
          cur.notice = '';
          force();
        }
      }, 1400);
      return;
    }
    audio.ui();
    st.phase = 'tactic';
    st.notice = '';
    syncFocus({ tactic: 0 });
    force();
  };

  const pickTactic = async (id: TacticId): Promise<void> => {
    const st = b();
    if (st.busy || st.phase !== 'tactic' || st.tacticUsed) return;
    const def = TACTICS.find((t) => t.id === id);
    if (!def) return;
    if (def.unlockBadges > badgeCount) {
      audio.cancel();
      st.notice = `${def.name} is locked. ${def.hint}.`;
      force();
      return;
    }
    st.tacticUsed = id;
    st.phase = 'busy';
    st.busy = true;
    st.notice = '';
    audio.confirm();
    force();
    const me = st.party[st.activeIndex];
    if (id === 'horn') {
      await say('Aim for the Horn! Pikachu will target weak points - Electric moves now hit Rock and Ground Pokémon hard!', 1250);
    } else if (id === 'counter') {
      st.counterTurnsLeft = 3;
      await say('Counter Shield! Pikachu spins an electric shield. Foe damage drops for 3 turns, and some damage bounces back!', 1250);
    } else if (id === 'switch') {
      st.switchMomentum = true;
      await say('Fast-Switch Momentum! Your next switch will be fast and free, and your partner will get a Speed boost!', 1250);
    } else if (id === 'charge') {
      await say(`${speciesOf(me).name} is overcharged! Electric moves cannot miss and land critical hits 25% of the time!`, 1300);
    } else if (id === 'guard') {
      st.tacticGuard = true;
      await say('Never Give Up! Your partner will hold on with 1 HP the first time a hit would knock it out!', 1300);
    } else {
      // Champion's Aura: cure the active Pokémon and raise all five of its stages by 1.
      if (me.status) clearStatus(me);
      (Object.keys(STAT_LABEL) as Array<keyof Stages>).forEach((k) => shiftStage(st.playerStages, k, 1));
      force();
      await say(`Champion's Aura! ${speciesOf(me).name}'s attack, defense, speed, accuracy and evasion rose!`, 1400);
    }
    toMenu();
  };

  const backToMenu = () => {
    const st = b();
    if (st.phase === 'party' && st.forcedSwitch) return;
    if (st.phase === 'fight' || st.phase === 'bag' || st.phase === 'party' || st.phase === 'tactic') {
      audio.cancel();
      toMenu();
    }
  };

  const switchTo = async (index: number): Promise<void> => {
    const st = b();
    if (st.busy || st.phase !== 'party') return;
    const target = st.party[index];
    const oldIndex = st.activeIndex;
    if (!target) return;
    if (index === oldIndex) {
      if (!st.forcedSwitch) {
        audio.cancel();
        toMenu();
      }
      return;
    }
    if (target.hp <= 0) {
      audio.cancel();
      st.message = `${speciesOf(target).name} has no energy left!`;
      force();
      await pause(700);
      st.message = st.forcedSwitch ? 'Choose your next Pokémon.' : 'Choose a Pokémon to switch in.';
      force();
      return;
    }
    const forced = st.forcedSwitch;
    audio.confirm();
    st.forcedSwitch = false;
    st.playerStages = freshStages();
    st.counterTurnsLeft = 0;
    // Switching out clears two-turn charges, confusion and flinch.
    st.charging.player = null;
    st.confusion.player = 0;
    st.flinched.player = false;

    if (forced) {
      st.busy = true;
      st.phase = 'busy';
      st.activeIndex = index;
      if (!st.participants.includes(index)) st.participants.push(index);
      st.message = `Go! ${speciesOf(target).name}!`;
      force();
      await pause(650);
      await applyEntryAbility(target, 'player');
      toMenu();
      return;
    }

    st.busy = true;
    st.phase = 'busy';
    st.message = `Come back, ${speciesOf(st.party[oldIndex]).name}!`;
    force();
    await pause(500);
    st.activeIndex = index;
    if (!st.participants.includes(index)) st.participants.push(index);

    if (st.switchMomentum) {
      st.switchMomentum = false;
      st.playerStages = { ...freshStages(), spd: 1 };
      await say(`Go! ${speciesOf(target).name}! Fast-Switch Momentum!`, 800);
      await say(`No free hit for the foe, and ${speciesOf(target).name}'s speed rose!`, 950);
      await applyEntryAbility(target, 'player');
      st.turns += 1;
      toMenu();
      return;
    }

    await say(`Go! ${speciesOf(target).name}!`, 600);
    await applyEntryAbility(target, 'player');
    await enemyFreeHit();
  };

  /** Opens the party picker for a medicine item from the battle bag. */
  const selectBagItem = (itemId: ItemId): void => {
    const st = b();
    if (st.busy || st.phase !== 'bag' || st.bag[itemId] <= 0) return;
    if (isBallItem(itemId)) {
      void useItem(itemId);
      return;
    }
    audio.ui();
    st.phase = 'target';
    st.targetItem = itemId;
    st.notice = '';
    const idx = st.party.findIndex((c) => medicineCheck(c, itemId) === null);
    syncFocus({ target: idx >= 0 ? idx : 0 });
    force();
  };

  /** Back from the target picker to the bag page the player came from. */
  const closeTargetPicker = (): void => {
    const st = b();
    if (st.phase !== 'target') return;
    audio.cancel();
    st.phase = 'bag';
    st.targetItem = null;
    st.notice = '';
    force();
  };

  /** Uses a medicine item from the battle bag on the chosen party member. It costs the turn. */
  const useBattleItem = async (itemId: ItemId, targetIndex: number): Promise<void> => {
    const st = b();
    if (st.busy || st.phase !== 'target' || !st.targetItem) return;
    const target = st.party[targetIndex];
    if (!target || st.bag[itemId] <= 0) return;
    const problem = medicineCheck(target, itemId);
    if (problem) {
      audio.cancel();
      st.notice = problem;
      force();
      return;
    }
    const item = ITEMS[itemId];
    st.bag[itemId] -= 1;
    st.targetItem = null;
    st.notice = '';
    st.phase = 'busy';
    st.busy = true;
    const text = applyMedicine(target, itemId);
    audio.useItem();
    force();
    // "a Potion" and "a Full Restore", but "an Antidote" and "an Awakening".
    const article = /^[aeiou]/i.test(item.name) ? 'an' : 'a';
    await say(`You used ${article} ${item.name}. ${text}`, 950);
    await enemyFreeHit();
  };

  /** Uses a Ball on a wild Pokémon. Trainers cannot be caught. */
  const useItem = async (itemId: ItemId): Promise<void> => {
    const st = b();
    if (st.busy || st.phase !== 'bag') return;
    if (st.bag[itemId] <= 0) return;
    if (!isBallItem(itemId)) {
      selectBagItem(itemId);
      return;
    }
    if (st.setup.kind === 'trainer') {
      audio.cancel();
      st.notice = 'You cannot catch another trainer\'s Pokémon!';
      force();
      await pause(1100);
      if (b().phase === 'bag') st.notice = '';
      force();
      return;
    }
    await throwOrb(itemId);
  };

  const throwOrb = async (ballId: ItemId): Promise<void> => {
    const st = b();
    const foe = st.opp[st.oppIndex];
    const sp = speciesOf(foe);
    const ballItem = ITEMS[ballId];
    if (!isBallItem(ballId) || st.bag[ballId] <= 0) return;
    st.phase = 'busy';
    st.busy = true;
    st.bag[ballId] -= 1;
    force();
    audio.orbThrow();
    // "a Poké Ball" and "a Great Ball", but "an Ultra Ball".
    const article = /^[aeiou]/i.test(ballItem.name) ? 'an' : 'a';
    await say(`You threw ${article} ${ballItem.name}!`, 560);

    // A Great Ball catches 1.5 times as often as a Poké Ball, and an Ultra Ball twice as often.
    const chance = catchChance(sp.catchRate, foe.hp, foe.maxHp, foe.status, ballId);
    const roll = Math.random();
    const success = roll < chance;
    // A strong roll makes the Ball wobble longer before it locks (4 or 5 shakes).
    // A failed catch spends one more roll on its shake count; a successful one does not.
    const shakes = catchShakeCount(success, roll, chance, success ? 0 : Math.random());
    const createdAt = now();
    st.fx.ball = { createdAt, shakes, success, item: ballId };
    force();

    await waitUntil(createdAt + BALL_SHAKE_START - 10);
    for (let i = 0; i < shakes; i += 1) {
      audio.catchShake();
      await waitUntil(createdAt + ballShakeAt(i + 1) - 12);
    }
    // A successful Ball locks after its last wobble; a failed one always pops at BALL_BREAK_AT.
    await waitUntil(createdAt + (success ? ballLockAt(shakes) : BALL_BREAK_AT + 40));

    if (success) {
      audio.catchSuccess();
      st.caught.add(sp.id);
      st.caughtSpecies = sp.id;
      force();
      await say(`Gotcha! ${sp.name} was caught!`, 800);
      const caught = cloneCreature(foe);
      caught.hp = Math.max(1, caught.hp);
      if (st.party.length < 6) {
        st.party.push(caught);
        await say(`${sp.name} joined your team!`, 850);
      } else {
        st.box.push(caught);
        await say(`${sp.name} was sent to the PC Box.`, 900);
      }
      finish('caught');
      return;
    }

    st.fx.ball = null;
    audio.catchBreak();
    force();
    await say(`Oh no! ${sp.name} broke free!`, 760);
    await enemyFreeHit();
  };

  const tryRun = async (): Promise<void> => {
    const st = b();
    if (st.busy || st.phase !== 'menu') return;
    if (st.setup.kind === 'trainer') {
      audio.cancel();
      st.phase = 'busy';
      st.busy = true;
      await say("You can't run from a trainer battle!", 850);
      toMenu();
      return;
    }
    st.phase = 'busy';
    st.busy = true;
    st.runAttempts += 1;
    const me = st.party[st.activeIndex];
    const foe = st.opp[st.oppIndex];
    // Paralysis and Speed stages change the escape chance too, just as they change who moves first.
    const odds = clamp(0.55 + (st.runAttempts - 1) * 0.16 + (effSpeed(me, st.playerStages) - effSpeed(foe, st.oppStages)) * 0.01, 0.35, 0.95);
    force();
    if (Math.random() < odds) {
      audio.confirm();
      await say('You got away safely!', 750);
      finish('run');
      return;
    }
    audio.cancel();
    await say("Couldn't get away!", 700);
    await enemyFreeHit();
  };

  /* ----------------------------- Focus UI ---------------------------- */

  const usableMoves = () => {
    const st = b();
    return findUsableMoves(st.party[st.activeIndex]);
  };

  const moveGrid = (dir: 'up' | 'down' | 'left' | 'right', key: 'menu' | 'moves' | 'party' | 'bag' | 'target' | 'learn', cols: number, total: number) => {
    if (total <= 0) return;
    let i = focusRef.current[key];
    if (dir === 'left') i = i % cols === 0 ? i : i - 1;
    else if (dir === 'right') i = i % cols === cols - 1 || i + 1 >= total ? i : i + 1;
    else if (dir === 'up') i = i - cols >= 0 ? i - cols : i;
    else if (dir === 'down') i = i + cols < total ? i + cols : i;
    if (i === focusRef.current[key]) return;
    focusRef.current = { ...focusRef.current, [key]: i };
    setFocus({ ...focusRef.current });
    if (key === 'menu') audio.ui();
  };

  const setMenuFocus = (i: number) => {
    if (focusRef.current.menu === i) return;
    focusRef.current = { ...focusRef.current, menu: i };
    setFocus({ ...focusRef.current });
  };
  const setMoveFocus = (i: number) => {
    if (focusRef.current.moves === i) return;
    focusRef.current = { ...focusRef.current, moves: i };
    setFocus({ ...focusRef.current });
  };
  const setPartyFocus = (i: number) => {
    if (focusRef.current.party === i) return;
    focusRef.current = { ...focusRef.current, party: i };
    setFocus({ ...focusRef.current });
  };
  const setBagFocus = (i: number) => {
    const st = b();
    focusRef.current = { ...focusRef.current, bag: i };
    setFocus({ ...focusRef.current });
    const id = BATTLE_ITEMS[st.bagPage * BAG_PAGE_SIZE + i];
    if (id && st.bagHover !== id) {
      st.bagHover = id;
      force();
    }
  };
  const setTacticFocus = (i: number) => {
    if (focusRef.current.tactic === i) return;
    focusRef.current = { ...focusRef.current, tactic: i };
    setFocus({ ...focusRef.current });
  };
  const setTargetFocus = (i: number) => {
    if (focusRef.current.target === i) return;
    focusRef.current = { ...focusRef.current, target: i };
    setFocus({ ...focusRef.current });
  };
  const setLearnFocus = (i: number) => {
    if (focusRef.current.learn === i) return;
    focusRef.current = { ...focusRef.current, learn: i };
    setFocus({ ...focusRef.current });
  };

  const activateMenu = (i: number) => {
    if (i === 0) openFight();
    else if (i === 1) openBag();
    else if (i === 2) openParty();
    else if (i === 3) void tryRun();
  };

  const confirmAction = () => {
    const st = b();
    const f = focusRef.current;
    if (st.phase === 'menu') {
      activateMenu(f.menu);
    } else if (st.phase === 'fight') {
      const usable = usableMoves();
      if (usable.length === 0) void playerUseMove(-1);
      else {
        const target = usable[clamp(f.moves, 0, usable.length - 1)];
        if (target) void playerUseMove(target.index);
      }
    } else if (st.phase === 'bag') {
      const pageItems = BATTLE_ITEMS.slice(st.bagPage * BAG_PAGE_SIZE, st.bagPage * BAG_PAGE_SIZE + BAG_PAGE_SIZE);
      const itemId = pageItems[clamp(f.bag, 0, pageItems.length - 1)];
      if (itemId && b().bag[itemId] > 0) selectBagItem(itemId);
    } else if (st.phase === 'target') {
      if (st.targetItem) void useBattleItem(st.targetItem, clamp(f.target, 0, st.party.length - 1));
    } else if (st.phase === 'party') {
      void switchTo(clamp(f.party, 0, st.party.length - 1));
    } else if (st.phase === 'tactic') {
      const t = TACTICS[clamp(f.tactic, 0, TACTICS.length - 1)];
      if (t) void pickTactic(t.id);
    } else if (st.phase === 'learn') {
      // 0-3 forget that move; 4 is "Don't learn".
      resolveLearn(f.learn < 4 ? f.learn : null);
    }
  };

  const handlersRef = useRef<(e: KeyboardEvent) => void>(() => {});
  handlersRef.current = (e: KeyboardEvent) => {
    const st = b();
    const k = e.key.toLowerCase();
    const isUp = k === 'arrowup' || k === 'w';
    const isDown = k === 'arrowdown' || k === 's';
    const isLeft = k === 'arrowleft' || k === 'a';
    const isRight = k === 'arrowright' || k === 'd';
    const isConfirm = k === 'z' || k === 'enter' || k === ' ';
    const isCancel = k === 'x' || k === 'escape' || k === 'backspace';
    // T opens the Field Tactics list from the command box or the move list.
    if (k === 't') {
      if (st.phase === 'menu' || st.phase === 'fight') {
        e.preventDefault();
        if (st.phase === 'fight') toMenu();
        openTactic();
      }
      return;
    }
    // Q and E flip pages in the battle bag.
    if ((k === 'q' || k === 'e') && st.phase === 'bag') {
      e.preventDefault();
      turnBagPage(k === 'q' ? -1 : 1);
      return;
    }
    if (!isUp && !isDown && !isLeft && !isRight && !isConfirm && !isCancel) return;
    const inGrid = st.phase === 'menu' || st.phase === 'fight' || st.phase === 'party' || st.phase === 'tactic' || st.phase === 'target' || st.phase === 'learn';
    if (inGrid) {
      if (isCancel) {
        e.preventDefault();
        if (st.phase === 'target') closeTargetPicker();
        // In the move-learning picker the player must forget a move or pick "Don't learn".
        else if (st.phase !== 'menu' && st.phase !== 'learn') backToMenu();
        return;
      }
      e.preventDefault();
      const dir = isUp ? 'up' : isDown ? 'down' : isLeft ? 'left' : isRight ? 'right' : null;
      if (dir) {
        if (st.phase === 'menu') moveGrid(dir, 'menu', 2, 4);
        else if (st.phase === 'fight') {
          if (usableMoves().length === 0) return;
          moveGrid(dir, 'moves', 2, usableMoves().length);
        } else if (st.phase === 'tactic') {
          const cur = focusRef.current.tactic;
          let ni = cur;
          if (dir === 'left' || dir === 'up') ni = Math.max(0, cur - 1);
          else if (dir === 'right' || dir === 'down') ni = Math.min(TACTICS.length - 1, cur + 1);
          if (ni !== cur) {
            setTacticFocus(ni);
            audio.ui();
          }
        } else if (st.phase === 'party') {
          const cols = 2;
          const total = st.party.length;
          const f = focusRef.current;
          const idx = f.party;
          let ni = idx;
          if (dir === 'left') ni = idx % cols === 0 ? idx : idx - 1;
          else if (dir === 'right') ni = idx % cols === cols - 1 || idx + 1 >= total ? idx : idx + 1;
          else if (dir === 'up') ni = idx - cols >= 0 ? idx - cols : idx;
          else if (dir === 'down') ni = idx + cols < total ? idx + cols : idx;
          if (ni !== idx) {
            setPartyFocus(ni);
            audio.ui();
          }
        } else if (st.phase === 'target') {
          const before = focusRef.current.target;
          moveGrid(dir, 'target', 2, st.party.length);
          if (focusRef.current.target !== before) audio.ui();
        } else if (st.phase === 'learn') {
          const before = focusRef.current.learn;
          moveGrid(dir, 'learn', 2, 5);
          if (focusRef.current.learn !== before) audio.ui();
        }
        return;
      }
      if (isConfirm) {
        e.preventDefault();
        // The target and move-learning pickers play their own confirm sounds.
        if (st.phase !== 'target' && st.phase !== 'learn') audio.ui();
        confirmAction();
      }
      return;
    }
    if (st.phase === 'bag') {
      e.preventDefault();
      const dir = isUp ? 'up' : isDown ? 'down' : isLeft ? 'left' : isRight ? 'right' : null;
      if (dir) {
        // The bag is a two-column grid: left/right move one item, up/down move one row.
        const pageItems = BATTLE_ITEMS.slice(st.bagPage * BAG_PAGE_SIZE, st.bagPage * BAG_PAGE_SIZE + BAG_PAGE_SIZE);
        const before = focusRef.current.bag;
        moveGrid(dir, 'bag', 2, pageItems.length);
        if (focusRef.current.bag !== before) {
          const id = pageItems[focusRef.current.bag];
          if (id) st.bagHover = id;
          audio.ui();
          force();
        }
        return;
      }
      if (isConfirm) {
        const pageItems = BATTLE_ITEMS.slice(st.bagPage * BAG_PAGE_SIZE, st.bagPage * BAG_PAGE_SIZE + BAG_PAGE_SIZE);
        const itemId = pageItems[clamp(focusRef.current.bag, 0, pageItems.length - 1)];
        if (itemId && b().bag[itemId] > 0) selectBagItem(itemId);
        else audio.cancel();
      } else if (isCancel) {
        audio.cancel();
        toMenu();
      }
    }
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => handlersRef.current(e);
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  /* --------------------------- Battle intro -------------------------- */

  useEffect(() => {
    aliveRef.current = true;
    const run = async () => {
      const st = b();
      audio.encounter();
      const foeLead = st.opp[0];
      if (st.setup.kind === 'trainer') {
        await say(`${st.setup.title} ${st.setup.opponentName} wants to battle!`, 950);
        await say(`${st.setup.opponentName} sent out ${speciesOf(foeLead).name}!`, 700);
      } else {
        await say(`A wild ${speciesOf(foeLead).name} appeared!`, 900);
      }
      await say(`Go! ${speciesOf(st.party[st.activeIndex]).name}!`, 650);
      // Intimidate and other entry abilities trigger as soon as both leads are on the field.
      await applyEntryAbility(st.party[st.activeIndex], 'player');
      await applyEntryAbility(foeLead, 'foe');
      st.busy = false;
      st.message = `What will ${speciesOf(st.party[st.activeIndex]).name} do?`;
      st.phase = 'menu';
      focusRef.current = { menu: 0, moves: 0, bag: 0, party: 0, tactic: 0, target: 0, learn: 0 };
      setFocus({ ...focusRef.current });
      force();
    };
    void run();
    return () => {
      aliveRef.current = false;
      if (leaveTimerRef.current !== null) {
        window.clearTimeout(leaveTimerRef.current);
        leaveTimerRef.current = null;
      }
    };
    // This sequence starts exactly once when the battle opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --------------------------- Canvas loop --------------------------- */

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    const draw = (t: number) => {
      if (!aliveRef.current) return;
      const st = bRef.current;
      if (!st) return;
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 480, 320);
      const terrain = artImg(`battle/${st.setup.background}`);
      if (terrain) ctx.drawImage(terrain, 0, 0, 480, 320);
      else drawBattleBackground(ctx, st.setup.background, t / 1000);

      const mount = mountRef.current;
      const intro = t - mount;
      const enemyEnter = 1 - clamp((intro - 120) / 480, 0, 1);
      const allyEnter = 1 - clamp((intro - 480) / 480, 0, 1);

      const foe = st.opp[st.oppIndex];
      const me = st.party[st.activeIndex];
      const fx = st.fx;

      // Enemy sprite.
      const ball = fx.ball;
      let hideEnemy = foe.hp <= 0;
      if (ball) {
        const bt = t - ball.createdAt;
        // The target vanishes into the Ball at launch and only comes back if the Ball breaks open.
        if (bt >= BALL_FLIGHT_MS && (ball.success || bt < BALL_BREAK_AT + 30)) hideEnemy = true;
      }
      if (!hideEnemy) {
        const age = t - fx.enemyHitAt;
        const flash = age >= 0 && age < 150;
        const shake = age >= 0 && age < 280 ? Math.sin(age / 22) * 6 * (1 - age / 280) : 0;
        const lungeAge = t - fx.enemyLungeAt;
        const lunge = lungeAge >= 0 && lungeAge < 190 ? Math.sin((lungeAge / 190) * Math.PI) : 0;
        const slide = enemyEnter * 220;
        const ex = 335 + slide + shake + lunge * 24;
        const ey = 150 + lunge * 16;
        // FireRed front sprite (64x64 at 2x, like the handheld screen); the pixel grid is the fallback while it loads.
        if (!drawMon(ctx, foe.speciesId, 'front', ex, ey, 2, { flash, shadow: true })) {
          drawCreature(ctx, foe.speciesId, ex, ey, 6, { flash, flip: false, shadow: true });
        }
      }

      // Ally sprite (with Counter Shield ring while active).
      if (me.hp > 0) {
        const age = t - fx.playerHitAt;
        // Mid-battle evolution: the sprite pulses white and grows while the fanfare plays.
        const evolveAge = t - fx.evolveAt;
        const evolving = evolveAge >= 0 && evolveAge < EVOLVE_MS;
        const evolvePulse = evolving && Math.floor(evolveAge / EVOLVE_PULSE_MS) % 2 === 0;
        const grow = evolving ? 1 + 0.22 * (evolveAge / EVOLVE_MS) : 1;
        const flash = (age >= 0 && age < 150) || evolvePulse;
        const shake = age >= 0 && age < 280 ? Math.sin(age / 22) * 6 * (1 - age / 280) : 0;
        const lungeAge = t - fx.playerLungeAt;
        const lunge = lungeAge >= 0 && lungeAge < 190 ? Math.sin((lungeAge / 190) * Math.PI) : 0;
        const slide = allyEnter * 260;
        const scale = speciesOf(me).evolvesTo ? 8 : 7;
        const ax = 122 - slide + shake + lunge * 30;
        const ay = 234 - lunge * 18 + (speciesOf(me).evolvesTo ? 6 : 0);
        if (evolving) {
          const glow = 1 - evolveAge / EVOLVE_MS;
          ctx.fillStyle = `rgba(255, 250, 220, ${0.45 * glow})`;
          ctx.beginPath();
          ctx.ellipse(ax, ay - 34, 46 + 10 * (1 - glow), 48 + 8 * (1 - glow), 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (st.counterTurnsLeft > 0) {
          const spin = t / 240;
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 224, 102, 0.85)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(ax, ay - 30, 52, 16, 0, spin, spin + Math.PI * 1.4);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(ax, ay - 30, 44, 12, 0, spin + Math.PI, spin + Math.PI * 1.7);
          ctx.stroke();
          ctx.restore();
        }
        // FireRed back sprite for the player's Pokémon. The partner Pikachu uses the Rigby2D rig overlay once loaded.
        const rigHere = rigReadyRef.current && me.uid === props.partnerUid && me.speciesId === 'pikachu';
        if (!rigHere) {
          if (!drawMon(ctx, me.speciesId, 'back', ax, ay, 2 * grow, { flash, shadow: true })) {
            drawCreature(ctx, me.speciesId, ax, ay, scale * grow, { flash, flip: true, shadow: true });
          }
        }
      }

      // Poké Ball flight and wobble. A long catch (4 or 5 shakes) keeps the Ball on screen longer.
      if (ball) {
        const bt = t - ball.createdAt;
        const ballShownUntil = ball.success ? ballLockAt(ball.shakes) + 20 : BALL_BREAK_AT + 60;
        if (bt >= 0 && bt < ballShownUntil) {
          if (bt < BALL_FLIGHT_MS) {
            const p = bt / BALL_FLIGHT_MS;
            const x = 76 + (335 - 76) * p;
            const y = 204 + (124 - 204) * p - Math.sin(p * Math.PI) * 86;
            ctx.fillStyle = 'rgba(255, 246, 210, 0.35)';
            ctx.beginPath();
            ctx.arc(x - 6, y + 4, 12, 0, Math.PI * 2);
            ctx.fill();
            if (!drawItemIcon(ctx, ball.item, x, y, 24, p * 9)) drawPokeball(ctx, x, y, 10, p * 9, ball.item);
          } else {
            let rot = 0;
            for (let i = 0; i < ball.shakes; i += 1) {
              const st0 = ballShakeAt(i);
              if (bt >= st0 && bt < st0 + BALL_SHAKE_LEN) {
                rot = Math.sin(((bt - st0) / BALL_SHAKE_LEN) * Math.PI * 2) * 0.5;
              }
            }
            if (!ball.success && bt > BALL_BREAK_AT) {
              const p = clamp((bt - BALL_BREAK_AT) / 40, 0, 1);
              ctx.fillStyle = `rgba(255, 246, 210, ${1 - p})`;
              ctx.beginPath();
              ctx.arc(335, 126, 18 + p * 26, 0, Math.PI * 2);
              ctx.fill();
            } else {
              if (!drawItemIcon(ctx, ball.item, 335, 130, 26, rot)) drawPokeball(ctx, 335, 130, 11, rot, ball.item);
              // Sparkles start right after the last wobble of a successful catch.
              const sparkleAt = ballShakeAt(Math.max(0, ball.shakes - 1)) + 10;
              if (ball.success && bt >= sparkleAt) {
                const sp = clamp((bt - sparkleAt) / 280, 0, 1);
                ctx.strokeStyle = `rgba(255, 228, 120, ${1 - sp})`;
                ctx.lineWidth = 2;
                for (let i = 0; i < 8; i += 1) {
                  const a = (i * Math.PI) / 4;
                  const r0 = 20 + sp * 22;
                  const r1 = r0 + 10 * (1 - sp * 0.4);
                  ctx.beginPath();
                  ctx.moveTo(335 + Math.cos(a) * r0, 130 + Math.sin(a) * r0);
                  ctx.lineTo(335 + Math.cos(a) * r1, 130 + Math.sin(a) * r1);
                  ctx.stroke();
                }
              }
            }
          }
        }
      }

      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  /* ------------------------------ Render ----------------------------- */

  const st = b();
  const me = st.party[st.activeIndex];
  const foe = st.opp[st.oppIndex];
  const mySpecies = speciesOf(me);
  const foeSpecies = speciesOf(foe);
  const hpPct = clamp((me.hp / Math.max(1, me.maxHp)) * 100, 0, 100);
  const expPct = clamp((me.exp / Math.max(1, expToNext(me.level))) * 100, 0, 100);
  const hpClass = (pct: number) => (pct > 50 ? 'hp-green' : pct > 20 ? 'hp-yellow' : 'hp-red');
  const foeHpPct = clamp((foe.hp / Math.max(1, foe.maxHp)) * 100, 0, 100);
  const usable = usableMoves();
  const curMove: MoveDef =
    st.phase === 'fight'
      ? usable.length > 0
        ? MOVES[usable[clamp(focus.moves, 0, usable.length - 1)].inst.id]
        : STRUGGLE
      : STRUGGLE;
  const bagItem = ITEMS[st.bagHover];
  const curTactic = TACTICS[clamp(focus.tactic, 0, TACTICS.length - 1)];
  const bond = bondOf(me);
  const hangReady = bondCanHangOn(bond) && !st.hangOnUsed;
  // Chips show only what is still active: long tactics last the battle, the shield has turns, momentum lasts until the switch.
  const tacticUsedLabel =
    st.tacticUsed === 'horn' ? 'HORN AIM'
      : st.tacticUsed === 'charge' ? 'OVERCHARGE'
        : st.tacticUsed === 'aura' ? 'AURA'
          : st.tacticGuard ? 'NEVER GIVE UP'
            : st.tacticUsed === 'switch' && st.switchMomentum ? 'MOMENTUM'
              : null;
  const allyAbilityId = abilityOfSpecies(mySpecies.id);
  const foeAbilityId = abilityOfSpecies(foeSpecies.id);
  // Battle bag: one page holds six items (the 2 x 3 grid). Held items are given from the Pause menu.
  const bagPage = clamp(st.bagPage, 0, BAG_PAGES - 1);
  const bagPageItems = BATTLE_ITEMS.slice(bagPage * BAG_PAGE_SIZE, bagPage * BAG_PAGE_SIZE + BAG_PAGE_SIZE);
  // Catch chance preview for the hovered Ball during a wild battle.
  const catchPct =
    isBallItem(bagItem.id) && st.setup.kind === 'wild'
      ? Math.round(catchChance(foeSpecies.catchRate, foe.hp, foe.maxHp, foe.status, bagItem.id) * 100)
      : null;
  // Move-learning picker: the Pokémon and the new move it wants to learn.
  const learnMon = st.learn ? st.party.find((c) => c.uid === st.learn!.uid) ?? null : null;
  const learnNewMove = st.learn ? MOVES[st.learn.moveId] ?? null : null;
  const targetItem = st.targetItem ? ITEMS[st.targetItem] : null;

  const statusBadge = (c: Creature) =>
    c.status ? (
      <span className={`status-badge is-${c.status}`} title={STATUS_NAME[c.status]}>
        {STATUS_TAG[c.status]}
      </span>
    ) : null;

  // Chips for every stat stage that is not zero, e.g. ATK+1, DEF-1, SPD+2, ACC-2 or EVA+1.
  const stageBadges = (stages: Stages) =>
    ([
      ['ATK', 'attack', stages.atk],
      ['DEF', 'defense', stages.def],
      ['SPD', 'speed', stages.spd],
      ['ACC', 'accuracy', stages.acc],
      ['EVA', 'evasion', stages.eva],
    ] as const).map(([tag, name, value]) =>
      value === 0 ? null : (
        <span
          key={tag}
          className={`status-badge stage-badge ${value > 0 ? 'is-stage-up' : 'is-stage-down'}`}
          title={`${name} ${value > 0 ? 'raised' : 'lowered'} (${value > 0 ? '+' : ''}${value})`}
        >
          {tag}
          {value > 0 ? '+' : ''}
          {value}
        </span>
      ),
    );

  const menuLabels = ['FIGHT', 'BAG', 'POKéMON', 'RUN'];
  const options = props.options;
  const splitOn = options.physicalSpecialSplit;
  const showStatus = Boolean(tacticUsedLabel || st.counterTurnsLeft > 0 || st.switchMomentum || hangReady || me.hp <= 0 || me.heldItem || allyAbilityId || st.charging.player);
  const rigActive = Boolean(props.partnerUid && me.uid === props.partnerUid && me.speciesId === 'pikachu');

  return (
    <div className="battle-view" aria-label="Battle screen">
      <canvas ref={canvasRef} width={960} height={640} className="battle-canvas" aria-hidden="true" />
      {rigActive && me.hp > 0 && (
        <RigbyPikachu
          animation={rigAnim}
          cue={rigCue}
          wrapClassName="rigby-pika-battle"
          size={230}
          onReady={() => { rigReadyRef.current = true; }}
        />
      )}
      <div className="battle-ui">
        {/* Enemy status plate: name, level and HP bar, like FireRed. */}
        <div className="battle-plate enemy-plate">
          <div className="plate-head">
            <span className="plate-name">{foeSpecies.name}</span>
            <span className="plate-right">
              {stageBadges(st.oppStages)}
              {statusBadge(foe)}
              <span className="plate-level">Lv{foe.level}</span>
            </span>
          </div>
          <div className="hp-row">
            <span className="hp-label">HP</span>
            <div className="hp-track" aria-label={`${foeSpecies.name} HP`}>
              <div className={`hp-fill ${hpClass(foeHpPct)}`} style={{ width: `${foeHpPct}%` }} />
            </div>
          </div>
          {st.setup.kind === 'trainer' && (
            <span className="foe-party-count" aria-label="Foe team">
              {st.opp.map((c, i) => (
                <i key={i} className={i === st.oppIndex ? 'is-active' : c.hp > 0 ? 'is-alive' : 'is-fainted'} />
              ))}
            </span>
          )}
        </div>

        {/* Player status plate: name, level, HP bar, numeric HP and EXP bar. */}
        <div className="ally-plate-wrap">
          {showStatus && (
            <div className="battle-status" aria-label="Active battle effects">
              {hangReady && <span className="bond-chip is-clutch" title="Partner bond">♥ BOND HANG ON</span>}
              {allyAbilityId && <span className="status-chip is-ability" title={ABILITIES[allyAbilityId].description}>{ABILITIES[allyAbilityId].name.toUpperCase()}</span>}
              {me.heldItem && <span className="status-chip is-held" title={ITEMS[me.heldItem].description}>{ITEMS[me.heldItem].name.toUpperCase()}</span>}
              {tacticUsedLabel && <span className="status-chip is-tactic">{tacticUsedLabel}</span>}
              {st.counterTurnsLeft > 0 && <span className="status-chip is-tactic">SHIELD {st.counterTurnsLeft}</span>}
              {st.switchMomentum && <span className="status-chip is-tactic">SWITCH +1</span>}
              {st.charging.player && <span className="status-chip is-tactic">{MOVES[st.charging.player]?.name.toUpperCase() ?? 'CHARGING'}</span>}
              {me.hp <= 0 && <span className="status-chip">FAINTED</span>}
            </div>
          )}
          <div className="battle-plate ally-plate">
            <div className="plate-head">
              <span className="plate-name">{mySpecies.name}</span>
              <span className="plate-right">
                {stageBadges(st.playerStages)}
                {statusBadge(me)}
                <span className="plate-level">Lv{me.level}</span>
              </span>
            </div>
            <div className="hp-row">
              <span className="hp-label">HP</span>
              <div className="hp-track" aria-label={`${mySpecies.name} HP`}>
                <div className={`hp-fill ${hpClass(hpPct)}`} style={{ width: `${hpPct}%` }} />
              </div>
            </div>
            <div className="hp-numbers">
              <span>HP</span>
              <b>{me.hp}</b>
              <span className="hp-sep">/</span>
              {me.maxHp}
            </div>
            <div className="exp-row">
              <span className="exp-label">EXP</span>
              <div className="exp-track" aria-label="Experience to next level">
                <div className="exp-fill" style={{ width: `${expPct}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom text box */}
        {st.phase !== 'party' && st.phase !== 'target' && st.phase !== 'learn' && (
          <div className={`battle-box ${st.phase === 'menu' || st.phase === 'fight' || st.phase === 'bag' || st.phase === 'tactic' ? 'with-menu' : ''}`}>
            {st.phase === 'menu' && (
              <>
                <div className="battle-prompt">
                  <span className="battle-prompt-text">{st.notice || st.message}</span>
                  <span className="battle-prompt-hint">Z: Select · T: Tactic · X: Back</span>
                </div>
                <div className="command-box">
                  <button
                    type="button"
                    className={`tactic-tab ${st.tacticUsed ? 'is-used' : ''}`}
                    onClick={() => { audio.ui(); openTactic(); }}
                    title="Field Tactics (T)"
                  >
                    TACTIC <small>T</small>{st.tacticUsed ? ' ✓' : ''}
                  </button>
                  <div className="action-grid" role="group" aria-label="Battle actions">
                    {menuLabels.map((label, i) => (
                      <button
                        key={label}
                        type="button"
                        className={`battle-btn action-btn ${focus.menu === i ? 'is-focus' : ''}`}
                        onMouseEnter={() => setMenuFocus(i)}
                        onClick={() => {
                          audio.ui();
                          activateMenu(i);
                        }}
                      >
                        <span className="cursor" aria-hidden="true">▶</span>
                        <span className="action-label">{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {st.phase === 'fight' && (
              <>
                <div className="move-grid" role="group" aria-label="Moves">
                  {usable.length === 0 ? (
                    <button
                      type="button"
                      className="battle-btn move-btn is-focus"
                      onClick={() => void playerUseMove(-1)}
                    >
                      <span className="cursor" aria-hidden="true">▶</span>
                      <span className="move-name">Struggle</span>
                      <span className="move-pp">No PP left</span>
                    </button>
                  ) : (
                    usable.map((u, i) => {
                      const mv = MOVES[u.inst.id];
                      return (
                        <button
                          key={u.inst.id}
                          type="button"
                          className={`battle-btn move-btn ${focus.moves === i ? 'is-focus' : ''} ${u.inst.pp <= 0 ? 'is-empty' : ''}`}
                          onMouseEnter={() => setMoveFocus(i)}
                          onClick={() => {
                            audio.ui();
                            void playerUseMove(u.index);
                          }}
                        >
                          <span className="cursor" aria-hidden="true">▶</span>
                          <span className="move-name">{mv.name}</span>
                          <span className="move-pp">PP {u.inst.pp}/{u.inst.maxPp}</span>
                        </button>
                      );
                    })
                  )}
                </div>
                <div className="battle-info">
                  <div className="info-row">
                    <span className="type-chip" style={{ background: elementColor(curMove.type) }}>{curMove.type}</span>
                    {splitOn && curMove.power > 0 && (
                      <span className="info-stat">{curMove.category === 'special' ? 'SPECIAL' : 'PHYSICAL'}</span>
                    )}
                    <span className="info-stat">PWR {curMove.power > 0 ? curMove.power : '—'}</span>
                    <span className="info-stat">
                      ACC{' '}
                      {curMove.effect?.target === 'self' || curMove.alwaysHit || (st.tacticUsed === 'charge' && curMove.type === 'Electric')
                        ? '—'
                        : Math.round(moveHitChance(curMove.accuracy, st.playerStages.acc, st.oppStages.eva))}
                    </span>
                    {st.tacticUsed === 'horn' && curMove.type === 'Electric' && (
                      <span className="info-stat info-tactic">HORN AIM +</span>
                    )}
                  </div>
                  <div className="info-row info-foe">
                    <span className="info-foe-label">FOE</span>
                    <span className="type-chip" style={{ background: elementColor(foeSpecies.element) }}>{foeSpecies.element}</span>
                    {foeSpecies.secondary && (
                      <span className="type-chip" style={{ background: elementColor(foeSpecies.secondary) }}>{foeSpecies.secondary}</span>
                    )}
                    <span className={`bond-chip ${hangReady ? 'is-clutch' : ''}`} title="Partner bond">♥ Bond {bond}</span>
                    {foeAbilityId && <span className="ability-chip" title={ABILITIES[foeAbilityId].description}>{ABILITIES[foeAbilityId].name}</span>}
                  </div>
                  <p className="info-desc">{curMove.description}</p>
                  <div className="info-hint">Z / Enter: choose · X / Esc: back · T: Tactic</div>
                </div>
              </>
            )}

            {st.phase === 'bag' && (
              <>
                <div className="bag-pane">
                  <div className="bag-list" role="group" aria-label="Bag">
                    {bagPageItems.map((id, i) => (
                      <button
                        key={id}
                        type="button"
                        className={`battle-btn bag-btn ${focus.bag === i ? 'is-focus' : ''} ${st.bag[id] <= 0 ? 'is-empty' : ''}`}
                        onMouseEnter={() => setBagFocus(i)}
                        onClick={() => {
                          setBagFocus(i);
                          if (st.bag[id] > 0) selectBagItem(id);
                          else audio.cancel();
                        }}
                      >
                        <span>{ITEMS[id].name}</span>
                        <b>×{st.bag[id]}</b>
                      </button>
                    ))}
                  </div>
                  {BAG_PAGES > 1 && (
                    <div className="bag-pager">
                      <button type="button" className="mini-btn" disabled={bagPage <= 0} onClick={() => turnBagPage(-1)} aria-label="Previous bag page">◀ Q</button>
                      <span>Page {bagPage + 1}/{BAG_PAGES}</span>
                      <button type="button" className="mini-btn" disabled={bagPage >= BAG_PAGES - 1} onClick={() => turnBagPage(1)} aria-label="Next bag page">E ▶</button>
                    </div>
                  )}
                </div>
                <div className="battle-info">
                  <div className="info-row">
                    <span className="info-bag-title">{bagItem.name}</span>
                    {catchPct !== null && <span className="info-stat info-catch">CATCH {catchPct}%</span>}
                    {isBallItem(bagItem.id) && st.setup.kind === 'trainer' && <span className="info-stat info-locked">NO CATCH</span>}
                  </div>
                  <p className="info-desc">{st.notice || bagItem.description}</p>
                  <div className="info-hint">Enter: use · Q / E: page · X / Esc: back</div>
                </div>
              </>
            )}

            {st.phase === 'tactic' && (
              <>
                <div className="tactic-list" role="group" aria-label="Field Tactics">
                  {TACTICS.map((t, i) => {
                    const locked = t.unlockBadges > badgeCount;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={`battle-btn tactic-btn ${focus.tactic === i ? 'is-focus' : ''} ${locked ? 'is-empty' : ''}`}
                        onMouseEnter={() => setTacticFocus(i)}
                        onClick={() => {
                          setTacticFocus(i);
                          if (!locked) void pickTactic(t.id);
                        }}
                      >
                        <span className="tactic-name">{t.name}</span>
                        <span className="tactic-tag">{locked ? `LOCKED · ${t.hint}` : t.tag}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="battle-info">
                  <div className="info-row">
                    <span className="info-bag-title">{curTactic.name}</span>
                    <span className={`info-stat ${curTactic.unlockBadges > badgeCount ? 'info-locked' : 'info-tactic'}`}>
                      {curTactic.unlockBadges > badgeCount ? `LOCKED · ${curTactic.hint}` : 'READY'}
                    </span>
                  </div>
                  <p className="info-desc">{st.notice || curTactic.description}</p>
                  <div className="info-hint">One Field Tactic per battle · Enter: use · X / Esc: back</div>
                </div>
              </>
            )}

            {(st.phase === 'intro' || st.phase === 'busy' || st.phase === 'over') && (
              <div className="battle-message">
                <span>{st.message}</span>
                <span className="battle-caret">▼</span>
              </div>
            )}
          </div>
        )}

        {/* Party overlay, used for switching and forced switches */}
        {st.phase === 'party' && (
          <div className="battle-party-panel" role="group" aria-label="Party">
            <div className="party-panel-head">
              <span>{st.message}</span>
              {!st.forcedSwitch && (
                <button type="button" className="mini-btn" onClick={backToMenu}>Back (X)</button>
              )}
            </div>
            <div className="party-panel-grid">
              {st.party.map((c, i) => {
                const sp = speciesOf(c);
                const pct = clamp((c.hp / Math.max(1, c.maxHp)) * 100, 0, 100);
                return (
                  <button
                    key={c.uid}
                    type="button"
                    className={`party-card ${focus.party === i ? 'is-focus' : ''} ${c.hp <= 0 ? 'is-fainted' : ''} ${i === st.activeIndex ? 'is-active' : ''}`}
                    onMouseEnter={() => setPartyFocus(i)}
                    onClick={() => void switchTo(i)}
                  >
                    <PixelSprite speciesId={c.speciesId} size={42} />
                    <span className="party-card-body">
                      <span className="party-card-top">
                        <b>{sp.name}</b>
                        <em>Lv.{c.level}</em>
                      </span>
                      <span className="party-card-mid">
                        <span className="type-chip" style={{ background: elementColor(sp.element) }}>{sp.element}</span>
                        {i === st.activeIndex && <span className="active-chip">ON FIELD</span>}
                        <span className="bond-chip">♥ {bondOf(c)}</span>
                        {c.hp > 0 && statusBadge(c)}
                        {c.hp <= 0 && <span className="status-chip">FAINTED</span>}
                      </span>
                      <span className="hp-track small">
                        <span className={`hp-fill ${hpClass(pct)}`} style={{ width: `${pct}%` }} />
                      </span>
                      <span className="party-card-hp">{c.hp} / {c.maxHp} HP</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="party-panel-hint">
              Arrows / WASD: move · Z / Enter: choose{!st.forcedSwitch ? ' · X / Esc: back' : ''}
              {st.switchMomentum ? ' · Fast-Switch Momentum ready: free switch + Speed!' : ''}
            </div>
          </div>
        )}

        {/* Target picker: choose who gets a Potion, a cure or a Revive from the battle bag */}
        {st.phase === 'target' && st.targetItem && targetItem && (
          <div className="battle-party-panel target-panel" role="group" aria-label="Choose a Pokémon">
            <div className="party-panel-head">
              <span>{st.notice || `${/^[aeiou]/i.test(targetItem.name) ? 'an' : 'a'} ${targetItem.name} on which Pokémon?`}</span>
              <button type="button" className="mini-btn" onClick={closeTargetPicker}>Back (X)</button>
            </div>
            <div className="party-panel-grid">
              {st.party.map((c, i) => {
                const sp = speciesOf(c);
                const pct = clamp((c.hp / Math.max(1, c.maxHp)) * 100, 0, 100);
                const problem = medicineCheck(c, st.targetItem as ItemId);
                return (
                  <button
                    key={c.uid}
                    type="button"
                    className={`party-card target-card ${focus.target === i ? 'is-focus' : ''} ${c.hp <= 0 ? 'is-fainted' : ''} ${problem ? 'is-unavailable' : ''}`}
                    title={problem ?? `Use ${targetItem.name} on ${sp.name}`}
                    onMouseEnter={() => setTargetFocus(i)}
                    onClick={() => void useBattleItem(st.targetItem as ItemId, i)}
                  >
                    <PixelSprite speciesId={c.speciesId} size={42} />
                    <span className="party-card-body">
                      <span className="party-card-top">
                        <b>{sp.name}</b>
                        <em>Lv.{c.level}</em>
                      </span>
                      <span className="party-card-mid">
                        {c.hp > 0 && statusBadge(c)}
                        {c.heldItem && <span className="held-chip">{ITEMS[c.heldItem].name}</span>}
                      </span>
                      {problem && <span className="target-note">{problem}</span>}
                      <span className="hp-track small">
                        <span className={`hp-fill ${hpClass(pct)}`} style={{ width: `${pct}%` }} />
                      </span>
                      <span className="party-card-hp">{c.hp} / {c.maxHp} HP</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="party-panel-hint">Arrows / WASD: move · Z / Enter: use · X / Esc: back</div>
          </div>
        )}

        {/* Move-learning picker: choose a move to forget, or skip the new move */}
        {st.phase === 'learn' && st.learn && learnMon && learnNewMove && (
          <div className="battle-party-panel learn-panel" role="group" aria-label="Learn a move">
            <div className="party-panel-head">
              <span>{speciesOf(learnMon).name} wants to learn {learnNewMove.name}! Choose a move to forget.</span>
            </div>
            <div className="party-panel-grid">
              {learnMon.moves.map((inst, i) => {
                const mv = MOVES[inst.id];
                return (
                  <button
                    key={inst.id}
                    type="button"
                    className={`party-card learn-card ${focus.learn === i ? 'is-focus' : ''}`}
                    onMouseEnter={() => setLearnFocus(i)}
                    onClick={() => resolveLearn(i)}
                  >
                    <span className="party-card-body">
                      <span className="party-card-top">
                        <b>{mv.name}</b>
                        <em>PP {inst.pp}/{inst.maxPp}</em>
                      </span>
                      <span className="party-card-mid">
                        <span className="type-chip" style={{ background: elementColor(mv.type) }}>{mv.type}</span>
                        <span className="mon-stat">PWR {mv.power > 0 ? mv.power : '—'}</span>
                        <span className="mon-stat">ACC {mv.accuracy}</span>
                      </span>
                      <span className="party-card-note">{mv.description}</span>
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                className={`party-card learn-card learn-skip ${focus.learn === 4 ? 'is-focus' : ''}`}
                onMouseEnter={() => setLearnFocus(4)}
                onClick={() => resolveLearn(null)}
              >
                <span className="party-card-body">
                  <span className="party-card-top">
                    <b>Don't learn {learnNewMove.name}</b>
                  </span>
                  <span className="party-card-note">Keep the four moves {speciesOf(learnMon).name} knows now. {learnNewMove.name}: {learnNewMove.description}</span>
                </span>
              </button>
            </div>
            <div className="party-panel-hint">Arrows / WASD: move · Z / Enter: choose · Pick a move to forget or skip</div>
          </div>
        )}
      </div>
      {leaving && <div className="battle-fade" aria-hidden="true" />}
    </div>
  );
}
