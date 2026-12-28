import { useEffect, useReducer, useRef, useState } from 'react';
import { COSMETIC_BY_ID, EPISODES, GYMS, ITEMS, ITEM_ORDER, LAB_STARTERS, MOVES, SPECIES, elementColor } from '../game/data';
import { AudioEngine } from '../game/audio';
import { MAPS, START_POSITION } from '../game/maps';
import { nearestWalkable } from '../game/fireRedLayout';
import {
  BOND_HEAL_GAIN,
  applyMedicine,
  createCreature,
  healParty,
  heldGiftCheck,
  isBallItem,
  medicineCheck,
  relearnMove,
  speciesOf,
} from '../game/logic';
import { drawWorldPerson, drawWorldPikachu } from '../game/pixels';
import { faceAsh, placeFollower, pushFollow, stepFollower, type FollowStep, type FollowerState } from '../game/follower';
import {
  RENDER_SCALE,
  TILE,
  VIEW_H,
  VIEW_W,
  drawPickupProp,
  drawTallGrassFringe,
  drawWorldLayer,
  drawWorldLights,
  behaviorAt,
  movementAt,
} from '../game/world';
import { BEHAVIOR, LEDGE_HOP, MOVE } from '../game/tilemeta';
import { badgeFlag, buildScript, objectiveFor, runScript, type ScriptContext, type ScriptHost } from '../game/scripts';
import { buildGymRematch, buildTrainerSetup, buildWildSetup } from '../game/trainers';
import { doorEntityAt, signEntityAt, triggerEntityAt, warpEntityAt } from '../game/entities';
import { DEFAULT_OPTIONS, effectiveOptions, type BattleOutcome, type BattleSetup, type BuildingDef, type Creature, type Dir, type EpisodeDef, type GameOptions, type GameRun, type HeldItemId, type ItemId, type NpcDef, type PickupDef, type TriggerDef, type WorldMap } from '../game/types';
import { BattleView } from './BattleView';
import { PauseMenu } from './PauseMenu';
import { PixelSprite } from './PixelSprite';
import { ShopPanel } from './ShopPanel';

type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';

/** Local clock time of day used by the Yellow Enhanced overworld tint. */
function timeOfDayNow(): TimeOfDay {
  const h = new Date().getHours();
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

interface Props {
  initialRun: GameRun;
  audio: AudioEngine;
  onSave: (run: GameRun) => void;
  onTitle: () => void;
  onChampion: (run: GameRun) => void;
}

type Mode = 'walk' | 'dialog' | 'battle' | 'menu' | 'shop' | 'transition';

interface DirEntry {
  src: string;
  dir: Dir;
}

interface PlayerState {
  x: number;
  y: number;
  px: number;
  py: number;
  dir: Dir;
  moving: boolean;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  elapsed: number;
  duration: number;
  jumping: boolean;
  /** True while the current step is a FireRed run step (hold B). */
  running: boolean;
}

interface NpcMove {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  px: number;
  py: number;
  elapsed: number;
  duration: number;
  dir: Dir;
}

interface WorldSnapshot {
  mapId: string;
  x: number;
  y: number;
  dir: Dir;
  camX: number;
  camY: number;
}

interface DialogState {
  pages: string[];
  page: number;
  speaker?: string;
}

interface ToastState {
  key: number;
  title: string;
  sub: string;
  /** 'place' = blue area-name banner; 'event' = dark notice (item found, story update...). */
  kind: 'place' | 'event';
}

interface TransitionState {
  key: number;
  label: string;
  sub: string;
}

const DIRS: Record<Dir, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

const KEY_DIRS: Record<string, Dir> = {
  arrowup: 'up',
  w: 'up',
  arrowdown: 'down',
  s: 'down',
  arrowleft: 'left',
  a: 'left',
  arrowright: 'right',
  d: 'right',
};

/** FireRed tap-to-turn: a direction must be held this long before the player takes a step. */
const TURN_HOLD_MS = 85;

const deepClone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
const mapW = (m: WorldMap) => m.rows[0]?.length ?? 0;
const mapH = (m: WorldMap) => m.rows.length;
const pad2 = (n: number) => String(n).padStart(2, '0');

const hpClass = (pct: number) => (pct > 50 ? 'hp-green' : pct > 20 ? 'hp-yellow' : 'hp-red');

/** Player overworld look from the equipped cap and jacket. */
function playerLook(run: GameRun): string {
  const cap = run.equipped?.cap ?? '';
  const jacket = run.equipped?.jacket ?? '';
  const has = (suffix: string) => cap.endsWith(suffix) || jacket.endsWith(suffix);
  if (has('champ')) return 'player_champ';
  if (has('league')) return 'player_league';
  if (has('rain')) return 'player_rain';
  return 'player';
}

function makePlayer(map: WorldMap, x: number, y: number, dir: Dir): PlayerState {
  return { x, y, px: x, py: y, dir, moving: false, fromX: x, fromY: y, toX: x, toY: y, elapsed: 0, duration: 150, jumping: false, running: false };
}

function cameraTarget(map: WorldMap, tx: number, ty: number): { x: number; y: number } {
  return {
    x: clamp(tx * TILE + TILE / 2 - VIEW_W / 2, 0, Math.max(0, mapW(map) * TILE - VIEW_W)),
    y: clamp(ty * TILE + TILE / 2 - VIEW_H / 2, 0, Math.max(0, mapH(map) * TILE - VIEW_H)),
  };
}

export function Adventure(props: Props) {
  const propsRef = useRef(props);
  propsRef.current = props;
  const audio = props.audio;

  const runRef = useRef<GameRun | null>(null);
  const mapRef = useRef<WorldMap | null>(null);
  const playerRef = useRef<PlayerState | null>(null);
  const pikaRef = useRef<FollowerState | null>(null);
  const pikaTrailRef = useRef<FollowStep[]>([]);

  if (!runRef.current) {
    const run = deepClone(props.initialRun);
    if (!run.starterId) run.starterId = 'pikachu';
    if (!run.rivalName) run.rivalName = 'Gary';
    if (!run.restMap) run.restMap = 'pallet';
    if (!run.flags) run.flags = {};
    if (!Array.isArray(run.badges)) run.badges = [];
    if (!Array.isArray(run.episodes)) run.episodes = [];
    if (!Array.isArray(run.cosmetics)) run.cosmetics = [];
    if (!Array.isArray(run.seen)) run.seen = [];
    if (!Array.isArray(run.caught)) run.caught = [];
    if (!run.equipped) run.equipped = { cap: 'cap_kanto', jacket: 'jacket_kanto' };
    if (!run.options) run.options = { ...DEFAULT_OPTIONS };
    let map = MAPS[run.mapId] ?? MAPS[START_POSITION.mapId];
    if (!MAPS[run.mapId]) {
      run.mapId = map.id;
      run.x = START_POSITION.x;
      run.y = START_POSITION.y;
      run.dir = START_POSITION.dir;
    }
    if (!Number.isFinite(run.x) || !Number.isFinite(run.y) || run.x < 0 || run.y < 0 || run.x >= mapW(map) || run.y >= mapH(map)) {
      run.x = START_POSITION.x;
      run.y = START_POSITION.y;
      run.dir = START_POSITION.dir;
    }
    // Old saves keep the coordinates of the older, smaller maps. When the saved cell is no
    // longer open ground on the FireRed layout (a wall, water or a building), step the player
    // to the nearest open cell so the save cannot get stuck.
    if (map.frLayout && movementAt(map, run.x, run.y) !== MOVE.WALK) {
      const p = nearestWalkable(map.frLayout, run.x, run.y);
      if (p) {
        run.x = p.x;
        run.y = p.y;
      }
    }
    runRef.current = run;
    mapRef.current = map;
    playerRef.current = makePlayer(map, run.x, run.y, run.dir ?? 'down');
    pikaRef.current = placeFollower(map, run.x, run.y, run.dir ?? 'down');
    pikaTrailRef.current = [];
    map = mapRef.current as WorldMap;
  }

  const getRun = () => runRef.current as GameRun;
  const getMap = () => mapRef.current as WorldMap;
  const getPlayer = () => playerRef.current as PlayerState;

  const worldCanvasRef = useRef<HTMLCanvasElement>(null);
  const camRef = useRef({ x: 0, y: 0 });
  const camReadyRef = useRef(false);
  // Carry play time over from the save so the Trainer Card clock keeps counting across sessions.
  const timeRef = useRef(runRef.current?.playSeconds ?? 0);
  const aliveRef = useRef(true);
  const modeRef = useRef<Mode>('walk');
  const dialogRef = useRef<DialogState | null>(null);
  const dialogDoneRef = useRef<(() => void) | null>(null);
  const pressedRef = useRef<Set<string>>(new Set());
  const dirStackRef = useRef<DirEntry[]>([]);
  const turnRef = useRef<{ dir: Dir; since: number } | null>(null);
  const npcFacingRef = useRef<Record<string, Dir>>({});
  const npcPosRef = useRef<Record<string, { x: number; y: number }>>({});
  const npcMoveRef = useRef<Record<string, NpcMove>>({});
  const emoteRef = useRef<{ id: string; kind: '!' | '?'; until: number } | null>(null);
  const scriptBusyRef = useRef(false);
  const scriptLockRef = useRef(false);
  const battleResolverRef = useRef<((outcome: BattleOutcome) => void) | null>(null);
  const rematchRef = useRef<string | null>(null);
  const worldSnapshotRef = useRef<WorldSnapshot | null>(null);
  const encounterCooldownRef = useRef(2);
  const bumpAtRef = useRef(0);
  const transitionKeyRef = useRef(0);
  const battleKeyRef = useRef(0);
  const toastKeyRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const labResolveRef = useRef<(() => void) | null>(null);

  const [mode, setMode] = useState<Mode>('walk');
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [battle, setBattle] = useState<{ setup: BattleSetup; key: number } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [shopTitle, setShopTitle] = useState('Poké Mart');
  const [transition, setTransition] = useState<TransitionState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [returnFade, setReturnFade] = useState(0);
  const [labBonusOpen, setLabBonusOpen] = useState(false);
  const [, force] = useReducer((n: number) => n + 1, 0);

  /* --------------------------- Small helpers -------------------------- */

  function applyMode(next: Mode) {
    modeRef.current = next;
    setMode(next);
  }

  const getActiveNpcs = (): Array<{ npc: NpcDef; dir: Dir; x: number; y: number; px: number; py: number; moving: boolean; elapsed: number }> => {
    const run = getRun();
    return getMap()
      .npcs.filter((n) => !(n.hideFlag && run.flags[n.hideFlag]))
      .map((npc) => {
        const pos = npcPosRef.current[npc.id] ?? { x: npc.x, y: npc.y };
        const mv = npcMoveRef.current[npc.id];
        return {
          npc,
          dir: npcFacingRef.current[npc.id] ?? npc.dir,
          x: pos.x,
          y: pos.y,
          px: mv ? mv.px : pos.x,
          py: mv ? mv.py : pos.y,
          moving: Boolean(mv),
          elapsed: mv ? mv.elapsed : 0,
        };
      });
  };

  function clearDirs() {
    dirStackRef.current = [];
    turnRef.current = null;
    pressedRef.current.delete('shift');
    pressedRef.current.delete('b');
    pressedRef.current.delete('touchrun');
  }

  /** Puts Pikachu behind Ash again after a map change, warp or blackout. */
  function resetPikachu(map: WorldMap, x: number, y: number, dir: Dir) {
    pikaRef.current = placeFollower(map, x, y, dir);
    pikaTrailRef.current = [];
  }

  function showToast(title: string, sub: string, kind: 'place' | 'event' = 'event') {
    toastKeyRef.current += 1;
    setToast({ key: toastKeyRef.current, title, sub, kind });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      if (aliveRef.current) setToast(null);
    }, 3400);
  }

  function hideToast() {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setToast(null);
  }

  function saveNow() {
    const run = getRun();
    const p = getPlayer();
    run.playSeconds = Math.floor(timeRef.current);
    run.x = p.x;
    run.y = p.y;
    run.dir = p.dir;
    propsRef.current.onSave(deepClone(run));
  }

  /** Checks every episode flag and records the newly finished episodes. */
  function detectEpisodes(): EpisodeDef[] {
    const run = getRun();
    const completed: EpisodeDef[] = [];
    for (const ep of EPISODES) {
      if (run.episodes.includes(ep.id)) continue;
      if (run.flags[ep.flag]) {
        run.episodes.push(ep.id);
        completed.push(ep);
      }
    }
    return completed;
  }

  function announceEpisode(ep: EpisodeDef) {
    audio.save();
    showToast('EPISODE COMPLETE', `Ep. ${pad2(ep.number)}: ${ep.title}`);
  }

  function openDialog(pages: string[], speaker?: string, onDone?: () => void) {
    if (!pages.length) {
      onDone?.();
      return;
    }
    dialogDoneRef.current = onDone ?? null;
    // The speaker tab already shows the name, so drop a matching "Name: " prefix from each page.
    const shown = speaker ? pages.map((p) => (p.startsWith(`${speaker}: `) ? p.slice(speaker.length + 2) : p)) : pages;
    const d: DialogState = { pages: shown, page: 0, speaker };
    dialogRef.current = d;
    setDialog(d);
    applyMode('dialog');
    force();
  }

  function advanceDialog() {
    const d = dialogRef.current;
    if (!d) return;
    audio.ui();
    if (d.page < d.pages.length - 1) {
      const next = { ...d, page: d.page + 1 };
      dialogRef.current = next;
      setDialog(next);
      return;
    }
    dialogRef.current = null;
    setDialog(null);
    const cb = dialogDoneRef.current;
    dialogDoneRef.current = null;
    applyMode('walk');
    if (cb) cb();
  }

  /* --------------------------- Items / shop --------------------------- */

  /**
   * Uses a medicine on one party Pokémon (uid), or on the one that needs it most when no
   * Pokémon is picked. Held items are given to the picked Pokémon instead.
   */
  function useItemOutside(id: ItemId, uid?: string): string {
    const run = getRun();
    const item = ITEMS[id];
    if (run.bag[id] <= 0) return `You have no ${item.name} left.`;
    if (isBallItem(id)) return `${item.name} can only be used in a wild battle.`;
    const picked = uid ? run.party.find((c) => c.uid === uid) : undefined;
    if (uid && !picked) return 'That Pokémon is not in your party.';

    if (item.held) {
      if (!picked) return `${item.name} is a held item. Pick a Pokémon to hold it.`;
      const problem = heldGiftCheck(picked, id);
      if (problem) return problem;
      run.bag[id] -= 1;
      picked.heldItem = id as HeldItemId;
      audio.useItem();
      saveNow();
      force();
      const effect = item.description.replace(/^A held item\.\s*/i, '');
      return `${speciesOf(picked).name} now holds the ${item.name}. ${effect}`;
    }

    let target = picked;
    if (!target) {
      const usable = run.party.filter((c) => medicineCheck(c, id) === null);
      if (usable.length === 0) {
        // Nothing can use it: explain why with the Pokémon that most likely needs it.
        const sample = run.party.find((c) => c.hp <= 0) ?? run.party[0];
        return (sample && medicineCheck(sample, id)) || `${item.name} cannot be used now.`;
      }
      // The most tired Pokémon that the item can help.
      target = usable.reduce((best, c) => (c.hp / Math.max(1, c.maxHp) < best.hp / Math.max(1, best.maxHp) ? c : best), usable[0]);
    }
    const problem = medicineCheck(target, id);
    if (problem) return problem;
    run.bag[id] -= 1;
    const msg = applyMedicine(target, id);
    audio.useItem();
    saveNow();
    force();
    return msg;
  }

  /** Takes a held item back from a party Pokémon and puts it in the bag. */
  function takeHeldItem(uid: string): string {
    const run = getRun();
    const target = run.party.find((c) => c.uid === uid);
    if (!target) return 'That Pokémon is not in your party.';
    if (!target.heldItem) return `${speciesOf(target).name} is not holding an item.`;
    const heldId = target.heldItem;
    delete target.heldItem;
    run.bag[heldId] += 1;
    audio.ui();
    saveNow();
    force();
    return `Took the ${ITEMS[heldId].name} back from ${speciesOf(target).name}.`;
  }

  /** Move Reminder: teaches a Pokémon a move from its own learnset in place of one of its moves. */
  function rememberMove(uid: string, moveId: string, forgetIndex: number | null): string {
    const run = getRun();
    const target = run.party.find((c) => c.uid === uid);
    if (!target) return 'That Pokémon is not in your party.';
    const before = target.moves.map((m) => m.id).join(',');
    const msg = relearnMove(target, moveId, forgetIndex);
    // A changed move list means the lesson worked: save and refresh the menu.
    if (target.moves.map((m) => m.id).join(',') !== before) {
      audio.confirm();
      saveNow();
      force();
    }
    return msg;
  }

  function setLead(index: number): string {
    const run = getRun();
    const c = run.party[index];
    if (!c) return 'That Pokémon is not in your party.';
    if (index === 0) return `${speciesOf(c).name} already leads your team.`;
    if (c.hp <= 0) return `${speciesOf(c).name} has fainted and cannot lead right now.`;
    run.party.splice(index, 1);
    run.party.unshift(c);
    saveNow();
    force();
    return `${speciesOf(c).name} now leads your team.`;
  }

  function buyItem(id: ItemId): string {
    const run = getRun();
    const item = ITEMS[id];
    if (run.coins < item.price) {
      // "a Poké Ball", "a Great Ball", but "an Ultra Ball".
      const article = /^[aeiou]/i.test(item.name) ? 'an' : 'a';
      return `Not enough coins! You need ${item.price - run.coins} more for ${article} ${item.name}.`;
    }
    run.coins -= item.price;
    run.bag[id] += 1;
    saveNow();
    force();
    return `Bought 1 ${item.name} for ${item.price} coins. It is in your bag now.`;
  }

  function openShop(title: string) {
    setShopTitle(title);
    setShopOpen(true);
    applyMode('shop');
    audio.ui();
  }

  function closeShop() {
    setShopOpen(false);
    applyMode('walk');
    audio.cancel();
  }

  function openMenu() {
    if (modeRef.current !== 'walk' || getPlayer().moving || scriptBusyRef.current || scriptLockRef.current) return;
    setMenuOpen(true);
    applyMode('menu');
    audio.ui();
  }

  function closeMenu() {
    setMenuOpen(false);
    applyMode('walk');
    audio.cancel();
  }

  /* ---------------------- Trainer Card gear / Replay Gym ---------------- */

  function equipGear(cap: string, jacket: string) {
    const run = getRun();
    if (!run.cosmetics.includes(cap) || !run.cosmetics.includes(jacket)) return;
    run.equipped = { cap, jacket };
    saveNow();
    force();
  }

  /** Options tab: modern battle rules and Yellow Enhanced settings are saved with the journey. */
  function setOption<K extends keyof GameOptions>(key: K, value: GameOptions[K]) {
    const run = getRun();
    run.options = { ...DEFAULT_OPTIONS, ...(run.options ?? {}), [key]: value };
    saveNow();
    force();
  }

  /** Move Deleter: forget one move, as long as the Pokémon keeps at least one. */
  function forgetMove(uid: string, index: number): string {
    const run = getRun();
    const target = run.party.find((c) => c.uid === uid);
    if (!target) return 'That Pokémon is not in your party.';
    if (target.moves.length <= 1) return `${speciesOf(target).name} must keep at least one move.`;
    if (index < 0 || index >= target.moves.length) return 'That move could not be found.';
    const [removed] = target.moves.splice(index, 1);
    saveNow();
    force();
    return `${speciesOf(target).name} forgot ${MOVES[removed.id]?.name ?? 'the move'}.`;
  }

  /** Partner field move: Fly to the last Pokémon Center or back to Pallet Town (no HM needed). */
  function partnerFly(target: 'rest' | 'pallet') {
    const run = getRun();
    const current = getMap();
    let mapId = START_POSITION.mapId;
    let tx = START_POSITION.x;
    let ty = START_POSITION.y;
    if (target === 'rest' && run.restMap && MAPS[run.restMap]) {
      mapId = run.restMap;
      tx = run.restX ?? START_POSITION.x;
      ty = run.restY ?? START_POSITION.y;
    }
    let dest = MAPS[mapId];
    if (!dest) {
      mapId = START_POSITION.mapId;
      dest = MAPS[mapId];
      tx = START_POSITION.x;
      ty = START_POSITION.y;
    }
    // Settle on a walkable tile near the target if a saved coordinate is blocked.
    if (movementAt(dest, tx, ty) !== MOVE.WALK) {
      let found = false;
      for (let r = 1; r <= 6 && !found; r += 1) {
        for (let dy = -r; dy <= r && !found; dy += 1) {
          for (let dx = -r; dx <= r && !found; dx += 1) {
            if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
            if (movementAt(dest, tx + dx, ty + dy) === MOVE.WALK) {
              tx += dx;
              ty += dy;
              found = true;
            }
          }
        }
      }
    }
    setMenuOpen(false);
    if (modeRef.current === 'menu') applyMode('walk');
    if (mapId === run.mapId && Math.abs(tx - run.x) <= 1 && Math.abs(ty - run.y) <= 1) {
      showToast('FLY', `Pikachu is already in ${dest.name}!`, 'event');
      return;
    }
    audio.confirm();
    void travel(mapId, tx, ty, 'down');
    showToast('FLY', `Pikachu soared to ${dest.name}!`, 'event');
  }

  function withdrawFromBox(uid: string): string {
    const run = getRun();
    if (run.party.length >= 6) return 'Your party is full (6 Pokémon).';
    const idx = run.box.findIndex((c) => c.uid === uid);
    if (idx < 0) return 'That Pokémon is not in the PC Box.';
    const mon = run.box[idx];
    run.box.splice(idx, 1);
    run.party.push(mon);
    saveNow();
    force();
    return `${speciesOf(mon).name} joined your party!`;
  }

  /** PC Box: swaps one party Pokémon with one boxed Pokémon. */
  function swapBoxPokemon(partyUid: string, boxUid: string): string {
    const run = getRun();
    const pi = run.party.findIndex((c) => c.uid === partyUid);
    const bi = run.box.findIndex((c) => c.uid === boxUid);
    if (pi < 0 || bi < 0) return 'That Pokémon could not be found.';
    const out = run.party[pi];
    const inn = run.box[bi];
    // Never leave the trainer with no Pokémon that can battle.
    if (run.party.length === 1 && out.hp > 0 && inn.hp <= 0) {
      return `${speciesOf(out).name} is your last healthy Pokémon. Keep it in your party.`;
    }
    run.party[pi] = inn;
    run.box[bi] = out;
    saveNow();
    force();
    return `${speciesOf(out).name} went to the PC Box. ${speciesOf(inn).name} joined your party!`;
  }

  function replayGym(gymId: string) {
    if (!GYMS[gymId] || !getRun().badges.includes(gymId)) return;
    setMenuOpen(false);
    applyMode('walk');
    startRematch(gymId);
  }

  /* ------------------------- World interactions ----------------------- */

  function blockedAt(nx: number, ny: number): boolean {
    const map = getMap();
    if (nx < 0 || ny < 0 || nx >= mapW(map) || ny >= mapH(map)) return true;
    // Movement permission byte: only WALK tiles can be entered. Solid objects, water
    // (needs Surf) and ledges (hop down only) all block a normal step.
    if (movementAt(map, nx, ny) !== MOVE.WALK) return true;
    if (getActiveNpcs().some((a) => a.x === nx && a.y === ny)) return true;
    return false;
  }

  /* ---------------------- Script engine (host side) ------------------- */

  function resetNpcRuntime() {
    npcPosRef.current = {};
    npcMoveRef.current = {};
    npcFacingRef.current = {};
    emoteRef.current = null;
  }

  function npcRuntimePos(id: string): { x: number; y: number } {
    const hit = npcPosRef.current[id];
    if (hit) return hit;
    const def = getMap().npcs.find((n) => n.id === id);
    const pos = def ? { x: def.x, y: def.y } : { x: 0, y: 0 };
    npcPosRef.current[id] = pos;
    return pos;
  }

  /** Moves one NPC one tile over the grid (animated). Returns false when blocked. */
  async function moveNpcStep(npcId: string, dir: Dir): Promise<boolean> {
    const map = getMap();
    const pos = npcRuntimePos(npcId);
    const [dx, dy] = DIRS[dir];
    const nx = pos.x + dx;
    const ny = pos.y + dy;
    const p = getPlayer();
    if (movementAt(map, nx, ny) !== MOVE.WALK) return false;
    if (nx === p.x && ny === p.y) return false;
    if (getActiveNpcs().some((a) => a.npc.id !== npcId && a.x === nx && a.y === ny)) return false;
    npcFacingRef.current[npcId] = dir;
    npcPosRef.current[npcId] = { x: nx, y: ny };
    npcMoveRef.current[npcId] = {
      fromX: pos.x, fromY: pos.y, toX: nx, toY: ny, px: pos.x, py: pos.y, elapsed: 0, duration: 150, dir,
    };
    force();
    await wait(165);
    return aliveRef.current;
  }

  function updateNpcMoves(dt: number) {
    const moves = npcMoveRef.current;
    for (const id of Object.keys(moves)) {
      const mv = moves[id];
      mv.elapsed += dt * 1000;
      const t = Math.min(1, mv.elapsed / mv.duration);
      mv.px = mv.fromX + (mv.toX - mv.fromX) * t;
      mv.py = mv.fromY + (mv.toY - mv.fromY) * t;
      if (t >= 1) delete moves[id];
    }
  }

  function fallbackOutcome(): BattleOutcome {
    const run = getRun();
    return {
      result: 'run',
      party: run.party,
      box: run.box,
      bag: run.bag,
      coins: run.coins,
      seen: run.seen,
      caught: run.caught,
      turns: 0,
      defeatReward: 0,
    };
  }

  function startTrainerBattle(role: string): Promise<BattleOutcome> {
    const run = getRun();
    const map = getMap();
    const p = getPlayer();
    const setup = buildTrainerSetup(role, run);
    if (!setup) return Promise.resolve(fallbackOutcome());
    // Save the overworld state so the battle drops the player back on this exact tile.
    worldSnapshotRef.current = { mapId: map.id, x: p.x, y: p.y, dir: p.dir, camX: camRef.current.x, camY: camRef.current.y };
    clearDirs();
    p.moving = false;
    p.jumping = false;
    applyMode('battle');
    audio.playMusic(setup.isGym ? 'battleGym' : 'battleTrainer');
    battleKeyRef.current += 1;
    setBattle({ setup, key: battleKeyRef.current });
    force();
    return new Promise<BattleOutcome>((resolve) => {
      battleResolverRef.current = resolve;
    });
  }

  function startRematch(gymId: string) {
    const run = getRun();
    const map = getMap();
    const p = getPlayer();
    const setup = buildGymRematch(gymId, run);
    if (!setup) return;
    rematchRef.current = gymId;
    battleResolverRef.current = null;
    worldSnapshotRef.current = { mapId: map.id, x: p.x, y: p.y, dir: p.dir, camX: camRef.current.x, camY: camRef.current.y };
    clearDirs();
    p.moving = false;
    p.jumping = false;
    applyMode('battle');
    audio.playMusic('battleGym');
    battleKeyRef.current += 1;
    setBattle({ setup, key: battleKeyRef.current });
    force();
  }

  function makeScriptHost(): ScriptHost {
    const run = getRun();
    return {
      run,
      lock() {
        scriptLockRef.current = true;
        clearDirs();
      },
      unlock() {
        scriptLockRef.current = false;
        clearDirs();
      },
      say: (pages, speaker) =>
        new Promise<void>((resolve) => {
          openDialog(pages, speaker, resolve);
        }),
      facePlayer(npcId) {
        const pos = npcRuntimePos(npcId);
        const p = getPlayer();
        const dx = p.x - pos.x;
        const dy = p.y - pos.y;
        const facing: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
        npcFacingRef.current[npcId] = facing;
        force();
      },
      async moveNpc(npcId, dir, steps) {
        for (let i = 0; i < steps; i += 1) {
          if (!(await moveNpcStep(npcId, dir))) break;
        }
      },
      emote(npcId, kind) {
        emoteRef.current = { id: npcId, kind, until: performance.now() + 1200 };
        force();
      },
      wait: (ms) => wait(ms),
      setFlag(flag) {
        run.flags[flag] = true;
        const completed = detectEpisodes();
        force();
        if (completed.length) announceEpisode(completed[completed.length - 1]);
      },
      badge(gymId) {
        const gym = GYMS[gymId];
        if (gym && !run.badges.includes(gymId)) run.badges.push(gymId);
        const flag = badgeFlag(gymId);
        if (!run.flags[flag]) {
          run.flags[flag] = true;
          detectEpisodes();
        }
        let leagueGear = false;
        if (run.badges.length >= 8 && !run.cosmetics.includes('cap_league')) {
          run.cosmetics.push('cap_league', 'jacket_league');
          leagueGear = true;
        }
        saveNow();
        audio.save();
        if (gym) showToast('BADGE EARNED', `${gym.badge} · ${run.badges.length}/8 badges`);
        force();
        if (leagueGear) {
          window.setTimeout(() => {
            if (aliveRef.current) showToast('LEAGUE FINALS GEAR UNLOCKED', 'Equip the new look on your Trainer Card.');
          }, 1900);
        }
      },
      cosmetic(cap, jacket) {
        for (const id of [cap, jacket]) {
          if (!run.cosmetics.includes(id)) run.cosmetics.push(id);
        }
        audio.item();
        const name = COSMETIC_BY_ID[cap]?.name ?? 'New gear';
        showToast('GEAR UNLOCKED', `${name} is ready on your Trainer Card.`);
        force();
      },
      give(item, amount) {
        if (item === 'coins') run.coins += amount;
        else run.bag[item] += amount;
        audio.item();
        force();
      },
      heal() {
        healParty(run.party, BOND_HEAL_GAIN);
        const p = getPlayer();
        const map = getMap();
        const door = doorEntityAt(map, p.x, p.y);
        run.restMap = map.id;
        if (door?.building) {
          run.restX = door.building.door.x;
          run.restY = door.building.door.y + 1;
        } else {
          run.restX = p.x;
          run.restY = p.y;
        }
        audio.heal();
        saveNow();
        force();
      },
      trade() {
        const fromParty = run.party.length > 1 ? run.party.findIndex((c) => c.speciesId === 'gloom') : -1;
        let gloom: Creature | undefined;
        if (fromParty >= 0) gloom = run.party.splice(fromParty, 1)[0];
        else {
          const bi = run.box.findIndex((c) => c.speciesId === 'gloom');
          if (bi >= 0) gloom = run.box.splice(bi, 1)[0];
        }
        if (!gloom) return false;
        run.flags.traded = true;
        const lapras = createCreature('lapras', 24, { bond: 15 });
        if (run.party.length < 6) run.party.push(lapras);
        else run.box.push(lapras);
        if (!run.seen.includes('lapras')) run.seen.push('lapras');
        if (!run.caught.includes('lapras')) run.caught.push('lapras');
        audio.item();
        force();
        return true;
      },
      labBonus() {
        return new Promise<void>((resolve) => {
          labResolveRef.current = resolve;
          setLabBonusOpen(true);
          audio.ui();
          force();
        });
      },
      toast(title, sub) {
        showToast(title, sub, 'event');
      },
      save() {
        saveNow();
        audio.save();
      },
      shop(title) {
        openShop(title);
      },
      battle: (role) => startTrainerBattle(role),
      champion() {
        run.ended = true;
        run.flags.champion = true;
        const completed = detectEpisodes();
        saveNow();
        audio.save();
        if (completed.length) announceEpisode(completed[completed.length - 1]);
        propsRef.current.onChampion(deepClone(run));
      },
    };
  }

  /* ----------------------- Lab bonus picker --------------------------- */

  function pickLabPartner(speciesId: string) {
    const run = getRun();
    if (run.flags.lab_bonus || !LAB_STARTERS.includes(speciesId)) return;
    const mon = createCreature(speciesId, 12, { bond: 15 });
    if (run.party.length < 6) run.party.push(mon);
    else run.box.push(mon);
    run.labStarterId = speciesId;
    run.flags.lab_bonus = true;
    if (!run.seen.includes(speciesId)) run.seen.push(speciesId);
    if (!run.caught.includes(speciesId)) run.caught.push(speciesId);
    const completed = detectEpisodes();
    setLabBonusOpen(false);
    audio.confirm();
    audio.item();
    saveNow();
    showToast('LAB PARTNER JOINED', `${speciesOf(mon).name} joined your team!`);
    if (completed.length) {
      const ep = completed[completed.length - 1];
      window.setTimeout(() => {
        if (aliveRef.current) announceEpisode(ep);
      }, 1900);
    }
    const resolve = labResolveRef.current;
    labResolveRef.current = null;
    if (resolve) resolve();
    force();
  }

  /** Starts a script from the entity layer: NPC talk, sign, item, door, trigger or sight line. */
  function runEntityScript(
    scriptId: string,
    opts: { building?: BuildingDef; pickup?: PickupDef; sign?: string; trigger?: TriggerDef; npc?: NpcDef } = {},
  ) {
    if (scriptBusyRef.current || modeRef.current !== 'walk') return;
    const p = getPlayer();
    if (p.moving) return;
    const ctx: ScriptContext = {
      map: getMap(),
      run: getRun(),
      player: { x: p.x, y: p.y, dir: p.dir },
      npcs: getActiveNpcs().map((a) => ({ id: a.npc.id, x: a.x, y: a.y, dir: a.dir, npc: a.npc })),
      ...opts,
    };
    const cmds = buildScript(scriptId, ctx);
    if (!cmds || !cmds.length) return;
    scriptBusyRef.current = true;
    clearDirs();
    const host = makeScriptHost();
    void (async () => {
      try {
        await runScript(cmds, host);
      } finally {
        scriptBusyRef.current = false;
        scriptLockRef.current = false;
        clearDirs();
        if (aliveRef.current) {
          if (modeRef.current === 'dialog') {
            dialogRef.current = null;
            setDialog(null);
            applyMode('walk');
          }
          force();
        }
      }
    })();
  }

  async function travel(toId: string, tx: number, ty: number, dir: Dir) {
    const nextMap = MAPS[toId];
    if (!nextMap) return;
    const run = getRun();
    clearDirs();
    hideToast();
    applyMode('transition');
    transitionKeyRef.current += 1;
    setTransition({ key: transitionKeyRef.current, label: nextMap.name, sub: nextMap.sub });
    audio.ui();
    await wait(300);
    if (!aliveRef.current) return;

    run.mapId = toId;
    run.x = tx;
    run.y = ty;
    run.dir = dir;
    run.flags[`visited_${toId}`] = true;
    const completed = detectEpisodes();
    if (completed.length) announceEpisode(completed[completed.length - 1]);
    mapRef.current = nextMap;
    resetNpcRuntime();
    playerRef.current = makePlayer(nextMap, tx, ty, dir);
    resetPikachu(nextMap, tx, ty, dir);
    const cam = cameraTarget(nextMap, tx, ty);
    camRef.current = cam;
    camReadyRef.current = true;
    encounterCooldownRef.current = 2;
    audio.playMusic(nextMap.music);
    saveNow();
    force();

    await wait(460);
    if (!aliveRef.current) return;
    setTransition(null);
    applyMode('walk');
    force();
  }

  async function respawnAfterBlackout() {
    const run = getRun();
    healParty(run.party);
    const destId = run.restMap && MAPS[run.restMap] ? run.restMap : 'pallet';
    const dest = MAPS[destId];
    let rx = run.restX;
    let ry = run.restY;
    if (
      rx === undefined ||
      ry === undefined ||
      rx < 0 ||
      ry < 0 ||
      rx >= mapW(dest) ||
      ry >= mapH(dest) ||
      movementAt(dest, rx, ry) !== MOVE.WALK
    ) {
      rx = START_POSITION.x;
      ry = START_POSITION.y;
      if (dest.id !== START_POSITION.mapId) {
        outer: for (let y = 1; y < mapH(dest) - 1; y += 1) {
          for (let x = 1; x < mapW(dest) - 1; x += 1) {
            if (movementAt(dest, x, y) === MOVE.WALK) {
              rx = x;
              ry = y;
              break outer;
            }
          }
        }
      }
    }
    run.restX = rx;
    run.restY = ry;
    run.restMap = destId;
    clearDirs();
    hideToast();
    applyMode('transition');
    transitionKeyRef.current += 1;
    setTransition({ key: transitionKeyRef.current, label: dest.name, sub: 'You wake up safe and rested.' });
    await wait(300);
    if (!aliveRef.current) return;

    run.mapId = destId;
    run.x = rx;
    run.y = ry;
    run.dir = 'down';
    run.flags[`visited_${destId}`] = true;
    mapRef.current = dest;
    resetNpcRuntime();
    playerRef.current = makePlayer(dest, rx, ry, 'down');
    resetPikachu(dest, rx, ry, 'down');
    const cam = cameraTarget(dest, rx, ry);
    camRef.current = cam;
    camReadyRef.current = true;
    encounterCooldownRef.current = 3;
    audio.playMusic(dest.music);
    saveNow();
    force();

    await wait(460);
    if (!aliveRef.current) return;
    setTransition(null);
    openDialog([
      `You wake up outside the ${dest.name} Pokémon Center.`,
      'Your Pokémon are fully rested and ready to travel again. Take a breath, Trainer. The road is still waiting!',
    ], 'Pokémon Center');
    showToast(dest.name, dest.sub, 'place');
    force();
  }

  function interact() {
    if (modeRef.current !== 'walk' || scriptBusyRef.current || scriptLockRef.current) return;
    const p = getPlayer();
    if (p.moving) return;
    const map = getMap();
    const run = getRun();
    const [dx, dy] = DIRS[p.dir];
    const tx = p.x + dx;
    const ty = p.y + dy;
    const npcEntry = getActiveNpcs().find((a) => a.x === tx && a.y === ty);
    if (npcEntry) {
      runEntityScript(npcEntry.npc.script ?? `npc:${npcEntry.npc.id}`, { npc: npcEntry.npc });
      return;
    }
    const signEnt = signEntityAt(map, tx, ty);
    if (signEnt?.sign) {
      runEntityScript(signEnt.script, { sign: signEnt.sign.text });
      return;
    }
    const pickup = map.pickups.find((p2) => p2.x === tx && p2.y === ty && !run.flags[p2.flag]);
    if (pickup) {
      runEntityScript(`item:${pickup.id}`, { pickup });
      return;
    }
    const here = map.pickups.find((p2) => p2.x === p.x && p2.y === p.y && !run.flags[p2.flag]);
    if (here) runEntityScript(`item:${here.id}`, { pickup: here });
  }

  /** Trainer line of sight: the player stands on a trainer's facing line, in range, with no blocker between. */
  function inLineOfSight(
    map: WorldMap,
    a: { npc: NpcDef; x: number; y: number; dir: Dir },
    px: number,
    py: number,
    others: Array<{ npc: NpcDef; x: number; y: number }>,
  ): boolean {
    const [dx, dy] = DIRS[a.dir];
    const ddx = px - a.x;
    const ddy = py - a.y;
    if (dx !== 0) {
      if (ddy !== 0 || ddx * dx <= 0) return false;
    } else if (ddx !== 0 || ddy * dy <= 0) return false;
    const dist = Math.abs(ddx) + Math.abs(ddy);
    if (dist > (a.npc.sight ?? 0)) return false;
    for (let i = 1; i < dist; i += 1) {
      const cx = a.x + dx * i;
      const cy = a.y + dy * i;
      if (movementAt(map, cx, cy) !== MOVE.WALK) return false;
      if (others.some((o) => o.npc.id !== a.npc.id && o.x === cx && o.y === cy)) return false;
    }
    return true;
  }

  function startWildBattle(map: WorldMap, chosen: { species: string; min: number; max: number }) {
    if (!map.encounters || !map.encounters.length) return;
    const level = chosen.min + Math.floor(Math.random() * (chosen.max - chosen.min + 1));
    const setup = buildWildSetup(map, chosen.species, level, getRun());
    if (!setup) return;
    const p = getPlayer();
    // Save the overworld state before the battle engine takes over.
    worldSnapshotRef.current = { mapId: map.id, x: p.x, y: p.y, dir: p.dir, camX: camRef.current.x, camY: camRef.current.y };
    battleResolverRef.current = null;
    rematchRef.current = null;
    clearDirs();
    p.moving = false;
    p.jumping = false;
    applyMode('battle');
    audio.playMusic('battleWild');
    battleKeyRef.current += 1;
    setBattle({ setup, key: battleKeyRef.current });
    force();
  }

  function onStepComplete() {
    const run = getRun();
    const map = getMap();
    const p = getPlayer();
    audio.step();
    run.x = p.x;
    run.y = p.y;
    run.dir = p.dir;
    if (encounterCooldownRef.current > 0) encounterCooldownRef.current -= 1;

    const pickup = map.pickups.find((pk) => pk.x === p.x && pk.y === p.y && !run.flags[pk.flag]);
    if (pickup) {
      runEntityScript(`item:${pickup.id}`, { pickup });
      return;
    }

    const exit = warpEntityAt(map, p.x, p.y)?.exit;
    if (exit) {
      void travel(exit.to, exit.tx, exit.ty, exit.tdir);
      return;
    }

    // Door behavior byte: step on the door tile to run the building's door script.
    if (behaviorAt(map, p.x, p.y) === BEHAVIOR.DOOR) {
      const door = doorEntityAt(map, p.x, p.y);
      if (door?.building) {
        runEntityScript(door.script, { building: door.building });
        return;
      }
    }

    // Hidden trigger tile: runs its script once.
    const trig = triggerEntityAt(map, p.x, p.y, run.flags);
    if (trig?.trigger) {
      runEntityScript(trig.trigger.script, { trigger: trig.trigger });
      return;
    }

    // Trainer line of sight: crossing a trainer's line starts their challenge.
    const active = getActiveNpcs();
    for (const a of active) {
      if (!a.npc.sight || !a.npc.role) continue;
      if (run.flags[a.npc.role]) continue;
      if (!inLineOfSight(map, a, p.x, p.y, active)) continue;
      runEntityScript(`sight:${a.npc.id}`);
      return;
    }

    // Tall grass behavior byte: wild encounter check.
    if (behaviorAt(map, p.x, p.y) === BEHAVIOR.TALL_GRASS && encounterCooldownRef.current <= 0 && map.encounters && Math.random() < (map.encounterRate ?? 0.16)) {
      const total = map.encounters.reduce((sum, e) => sum + e.weight, 0);
      let roll = Math.random() * total;
      let chosen = map.encounters[0];
      for (const e of map.encounters) {
        roll -= e.weight;
        if (roll <= 0) {
          chosen = e;
          break;
        }
      }
      encounterCooldownRef.current = 5;
      startWildBattle(map, chosen);
    }
  }

  function handleBattleFinish(outcome: BattleOutcome) {
    const run = getRun();
    const map = getMap();
    const rematch = rematchRef.current;
    rematchRef.current = null;
    setBattle(null);
    setReturnFade((n) => n + 1);
    run.party = outcome.party;
    run.box = outcome.box;
    run.bag = outcome.bag;
    run.coins = outcome.coins;
    run.seen = outcome.seen;
    run.caught = outcome.caught;
    run.turns += outcome.turns;
    run.wins += outcome.result === 'win' ? 1 : 0;
    // Yellow Enhanced Nuzlocke: fainted party members are released after a battle you did not lose.
    if (outcome.result !== 'lose' && run.options?.yellowEnhanced && run.options?.nuzlocke) {
      const fallen = run.party.filter((c) => c.hp <= 0);
      if (fallen.length > 0 && run.party.some((c) => c.hp > 0)) {
        run.party = run.party.filter((c) => c.hp > 0);
        const names = fallen.map((c) => speciesOf(c).name).join(', ');
        window.setTimeout(() => showToast('NUZLOCKE', `${names} fainted and left the party.`, 'event'), 420);
      }
    }
    encounterCooldownRef.current = 4;
    clearDirs();
    audio.playMusic(map.music);
    // Drop the player back on the exact map tile (and camera) saved before the battle.
    const snap = worldSnapshotRef.current;
    if (snap && snap.mapId === map.id) {
      const p = getPlayer();
      p.x = snap.x;
      p.y = snap.y;
      p.dir = snap.dir;
      p.px = snap.x;
      p.py = snap.y;
      p.moving = false;
      p.jumping = false;
      camRef.current = { x: snap.camX, y: snap.camY };
    }
    worldSnapshotRef.current = null;
    force();

    const resolve = battleResolverRef.current;
    battleResolverRef.current = null;

    if (outcome.result === 'lose') {
      resolve?.(outcome);
      void respawnAfterBlackout();
      return;
    }

    if (resolve) {
      // A script started this battle: it continues with its win branch.
      applyMode('walk');
      force();
      resolve(outcome);
      return;
    }

    if (rematch) {
      if (outcome.result === 'win') {
        showToast('REMATCH WON', `${GYMS[rematch]?.name ?? 'Gym Leader'} was beaten again!`);
        audio.save();
      }
      saveNow();
      applyMode('walk');
      force();
      return;
    }

    // Wild wins, catches and escapes return to the map.
    if (outcome.result === 'caught' && outcome.caughtSpecies) {
      const sp = SPECIES[outcome.caughtSpecies];
      showToast('POKÉMON CAUGHT', `${sp?.name ?? 'A new friend'} joined your team!`);
      audio.save();
    }
    saveNow();
    applyMode('walk');
    force();
  }

  /* ----------------------------- Main loop ---------------------------- */

  /** FireRed run: hold B (or Shift) on the keyboard, or the touch RUN button, while moving. */
  const isRunning = (src: string): boolean => {
    if (src.startsWith('k:')) return pressedRef.current.has('shift') || pressedRef.current.has('b');
    return pressedRef.current.has('touchrun');
  };

  function update(dt: number) {
    if (modeRef.current !== 'walk' || scriptBusyRef.current || scriptLockRef.current) return;
    const p = getPlayer();
    const map = getMap();

    if (p.moving) {
      p.elapsed += dt * 1000;
      const t = Math.min(1, p.elapsed / p.duration);
      p.px = p.fromX + (p.toX - p.fromX) * t;
      p.py = p.fromY + (p.toY - p.fromY) * t;
      if (t >= 1) {
        p.moving = false;
        p.jumping = false;
        p.running = false;
        p.x = p.toX;
        p.y = p.toY;
        p.px = p.x;
        p.py = p.y;
        onStepComplete();
      }
      return;
    }

    const held = dirStackRef.current;
    const top = held.length ? held[held.length - 1] : null;
    if (!top) {
      turnRef.current = null;
      return;
    }
    const dir = top.dir;
    if (p.dir !== dir) {
      // FireRed controls: a quick tap of a direction turns in place. Hold it down to walk.
      p.dir = dir;
      turnRef.current = { dir, since: performance.now() };
      // When Ash turns to face Pikachu, Pikachu turns to look at Ash.
      if (pikaRef.current) faceAsh(pikaRef.current, p.x, p.y, dir);
      return;
    }
    const turn = turnRef.current;
    if (turn && turn.dir === dir) {
      if (performance.now() - turn.since < TURN_HOLD_MS) return;
      turnRef.current = null;
    }
    const running = isRunning(top.src);
    const [dx, dy] = DIRS[dir];
    const nx = p.x + dx;
    const ny = p.y + dy;
    // One-way ledge: pressing into a ledge hops over the ledge tile and lands two cells
    // beyond it (down, up, left or right), when the landing tile is walkable and free.
    const hop = LEDGE_HOP[movementAt(map, nx, ny)];
    if (hop && hop[0] === dx && hop[1] === dy) {
      const landX = nx + dx;
      const landY = ny + dy;
      if (!blockedAt(landX, landY)) {
        audio.jump();
        p.fromX = p.x;
        p.fromY = p.y;
        p.toX = landX;
        p.toY = landY;
        p.moving = true;
        p.jumping = true;
        p.running = running;
        p.elapsed = 0;
        p.duration = running ? 230 : 300;
        pushFollow(pikaTrailRef.current, pikaRef.current, p.fromX, p.fromY, p.duration, running);
        return;
      }
    }
    if (blockedAt(nx, ny)) {
      const nowMs = performance.now();
      if (nowMs - bumpAtRef.current > 280) {
        bumpAtRef.current = nowMs;
        audio.bump();
      }
      return;
    }
    p.fromX = p.x;
    p.fromY = p.y;
    p.toX = nx;
    p.toY = ny;
    p.moving = true;
    p.running = running;
    p.elapsed = 0;
    p.duration = running ? 92 : 150;
    pushFollow(pikaTrailRef.current, pikaRef.current, p.fromX, p.fromY, p.duration, running);
  }

  function renderWorld(ctx: CanvasRenderingContext2D, time: number) {
    const map = getMap();
    const p = getPlayer();
    const run = getRun();
    const camX = Math.round(camRef.current.x);
    const camY = Math.round(camRef.current.y);

    // 240x160 native pixels (15x10 metatiles) drawn at 4x on the 960x640 canvas.
    ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);

    // Layer 0 (ground) and layer 1 (objects: trees, rocks, buildings, signs).
    drawWorldLayer(ctx, map, 'ground', camX, camY, time);
    drawWorldLayer(ctx, map, 'objects', camX, camY, time);

    // Sprites (pickups, NPCs, player) go between the objects layer and the overlay layer.
    const entities: Array<{ sortY: number; draw: () => void }> = [];
    for (const pk of map.pickups) {
      if (run.flags[pk.flag]) continue;
      entities.push({
        sortY: pk.y * TILE + 14,
        draw: () => drawPickupProp(ctx, pk.x * TILE - camX, pk.y * TILE - camY, pk.item === 'coins' ? 'coins' : pk.item, time + pk.x),
      });
    }
    for (const a of getActiveNpcs()) {
      const npcFrame = a.moving ? (Math.floor(a.elapsed / 70) % 2 === 0 ? 1 : 2) : 0;
      entities.push({
        sortY: a.py * TILE + 14,
        draw: () => drawWorldPerson(ctx, a.px * TILE - camX, a.py * TILE - camY, a.dir, npcFrame, a.npc.look),
      });
    }
    // Pikachu follows one tile behind Ash; he hops ledges and walks through tall grass too.
    // Yellow Enhanced can hide the follower in Options.
    const pika = run.options?.follower === false ? null : pikaRef.current;
    if (pika) {
      const kMoving = pika.moving;
      const kFrame = kMoving ? pika.frame : 0;
      const kLift = pika.jumping ? Math.round(Math.sin(Math.min(1, pika.elapsed / pika.duration) * Math.PI) * 6) : 0;
      entities.push({
        sortY: pika.py * TILE + 14,
        draw: () => drawWorldPikachu(ctx, pika.px * TILE - camX, pika.py * TILE - camY, pika.dir, kFrame, { lift: kLift }),
      });
    }
    const moving = p.moving;
    // Running legs cycle faster than walking legs.
    const frameRate = p.running ? 46 : 70;
    const frame = moving ? (Math.floor(p.elapsed / frameRate) % 2 === 0 ? 1 : 2) : 0;
    const jumpOff = p.jumping ? -Math.round(Math.sin(Math.min(1, p.elapsed / p.duration) * Math.PI) * 6) : 0;
    const look = playerLook(run);
    entities.push({
      sortY: p.py * TILE + 14,
      draw: () => drawWorldPerson(ctx, p.px * TILE - camX, p.py * TILE + jumpOff - camY, p.dir, frame, look, { moving }),
    });
    entities.sort((a, b) => a.sortY - b.sortY);
    for (const e of entities) e.draw();

    // Layer 2 (overlay: tree tops, roof eaves, lamp heads) draws over the sprites,
    // so the player walks behind foreground tiles. Tall grass wraps around the legs.
    drawWorldLayer(ctx, map, 'overlay', camX, camY, time);
    drawTallGrassFringe(ctx, map, camX, camY, time);
    drawWorldLights(ctx, map, camX, camY, time);

    // Emote bubble ("!" or "?") floats above an NPC's head during a script.
    const em = emoteRef.current;
    if (em) {
      if (performance.now() >= em.until) {
        emoteRef.current = null;
      } else {
        const who = getActiveNpcs().find((a) => a.npc.id === em.id);
        if (who) {
          const bx = Math.round(who.px * TILE - camX) + 2;
          const by = Math.round(who.py * TILE - camY) - 23;
          ctx.fillStyle = '#1a1430';
          ctx.fillRect(bx, by, 12, 12);
          ctx.fillRect(bx + 4, by + 12, 4, 2);
          ctx.fillRect(bx + 5, by + 14, 2, 1);
          ctx.fillStyle = '#fffdf4';
          ctx.fillRect(bx + 1, by + 1, 10, 10);
          ctx.fillRect(bx + 4, by + 11, 4, 1);
          ctx.fillStyle = '#d6402f';
          ctx.fillRect(bx + 5, by + 2, 2, 5);
          ctx.fillRect(bx + 5, by + 8, 2, 2);
        }
      }
    }
  }

  /* ---------------------------- Input wiring -------------------------- */

  function handlePrimary() {
    const m = modeRef.current;
    if (m === 'walk') interact();
    else if (m === 'dialog') advanceDialog();
    else if (m === 'menu') closeMenu();
    else if (m === 'shop') closeShop();
  }

  function handleSecondary() {
    const m = modeRef.current;
    if (m === 'walk') openMenu();
    else if (m === 'dialog') advanceDialog();
    else if (m === 'menu') closeMenu();
    else if (m === 'shop') closeShop();
  }

  function setTouchDir(dir: Dir, down: boolean) {
    const src = `t:${dir}`;
    if (down) {
      dirStackRef.current = dirStackRef.current.filter((d) => d.src !== src);
      dirStackRef.current.push({ src, dir });
    } else {
      dirStackRef.current = dirStackRef.current.filter((d) => d.src !== src);
    }
  }

  /** Touch RUN button: held down with a direction, the player runs. */
  function setTouchRun(down: boolean) {
    if (down) pressedRef.current.add('touchrun');
    else pressedRef.current.delete('touchrun');
  }

  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandlerRef.current = (e: KeyboardEvent) => {
    const m = modeRef.current;
    if (m === 'battle') return; // BattleView owns the keyboard while a battle is open.
    const k = e.key.toLowerCase();
    const dirKey = KEY_DIRS[k];

    // B is FireRed's run button; Shift does the same on keyboards that prefer it.
    if (k === 'shift' || k === 'b') {
      pressedRef.current.add(k);
      return;
    }

    if (dirKey) {
      if (m === 'walk') {
        e.preventDefault();
        const src = `k:${dirKey}`;
        if (!e.repeat) {
          dirStackRef.current = dirStackRef.current.filter((d) => d.src !== src);
          dirStackRef.current.push({ src, dir: dirKey });
        }
      }
      return;
    }

    const isConfirm = k === 'z' || k === 'enter' || k === ' ';
    const isCancel = k === 'x' || k === 'escape' || k === 'backspace';

    if (isConfirm) {
      if (e.repeat) return;
      if (m === 'walk') {
        e.preventDefault();
        interact();
      } else if (m === 'dialog') {
        e.preventDefault();
        advanceDialog();
      } else if (m === 'menu' && k === ' ') {
        e.preventDefault();
      }
      return;
    }

    if (isCancel && !e.repeat) {
      if (m === 'walk') {
        e.preventDefault();
        openMenu();
      } else if (m === 'menu') {
        e.preventDefault();
        closeMenu();
      } else if (m === 'shop') {
        e.preventDefault();
        closeShop();
      } else if (m === 'dialog' && k === 'escape') {
        e.preventDefault();
        advanceDialog();
      }
    }
  };

  const keyUpRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyUpRef.current = (e: KeyboardEvent) => {
    const up = e.key.toLowerCase();
    if (up === 'shift' || !e.shiftKey) pressedRef.current.delete('shift');
    if (up === 'b') pressedRef.current.delete('b');
    const dir = KEY_DIRS[up];
    if (dir) dirStackRef.current = dirStackRef.current.filter((d) => d.src !== `k:${dir}`);
  };

  useEffect(() => {
    aliveRef.current = true;
    const canvas = worldCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const onKeyDown = (e: KeyboardEvent) => keyHandlerRef.current(e);
    const onKeyUp = (e: KeyboardEvent) => keyUpRef.current(e);
    const onBlur = () => {
      dirStackRef.current = [];
      turnRef.current = null;
      pressedRef.current.clear();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      if (!aliveRef.current) return;
      const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
      last = t;
      if (modeRef.current === 'walk' || modeRef.current === 'dialog') timeRef.current += dt;

      update(dt);
      updateNpcMoves(dt);
      if (pikaRef.current && mapRef.current) stepFollower(pikaRef.current, pikaTrailRef.current, mapRef.current, dt);

      const p = playerRef.current;
      const map = mapRef.current;
      if (p && map) {
        const target = cameraTarget(map, p.px, p.py);
        if (!camReadyRef.current) {
          camRef.current = target;
          camReadyRef.current = true;
        } else {
          const k = 1 - Math.exp(-dt * 14);
          camRef.current.x += (target.x - camRef.current.x) * k;
          camRef.current.y += (target.y - camRef.current.y) * k;
        }
      }
      if (modeRef.current !== 'battle') renderWorld(ctx, t / 1000);
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);

    return () => {
      aliveRef.current = false;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    audio.playMusic(getMap().music);
    const run = getRun();
    run.flags[`visited_${run.mapId}`] = true;
    detectEpisodes();
    const t = window.setTimeout(() => {
      if (aliveRef.current) showToast(getMap().name, getMap().sub, 'place');
    }, 380);
    return () => {
      window.clearTimeout(t);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
    // Welcome banner and music start once when the adventure opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ------------------------------ Render ------------------------------ */

  const run = getRun();
  const map = getMap();
  const objective = objectiveFor(run);
  const battleOptions = effectiveOptions(run.options);
  const enhancedView = run.options?.yellowEnhanced === true && run.options.dayNight !== false;
  const tod = timeOfDayNow();

  return (
    <div className="adventure">
      <div className="game-screen">
        {/* The overworld screen shows only the game world, like a GBA Pokémon game.
            The area name pops up briefly on entry (map-toast); party, coins, objective
            and save live in the Trainer Menu (X). */}
        <canvas ref={worldCanvasRef} width={960} height={640} className="world-canvas" aria-label={`${map.name} game world`} />
        {enhancedView && !battle && tod !== 'day' && <div className={`daynight-overlay is-${tod}`} aria-hidden="true" />}
        {enhancedView && !battle && (
          <div className={`tod-chip is-${tod}`} aria-label={`Time of day: ${tod}`}>
            {tod === 'night' ? '☾' : tod === 'day' ? '☀' : '◐'} {tod.toUpperCase()}
          </div>
        )}

        {/* The battle screen fades to black on exit; this fades the overworld back in. */}
        {returnFade > 0 && <div key={`return-fade-${returnFade}`} className="battle-return-fade" aria-hidden="true" />}

        {dialog && (
          <div className="dialog-layer" role="dialog" aria-label={dialog.speaker ? `${dialog.speaker} dialogue` : 'Dialogue'}>
            <div className="dialog-box" onClick={advanceDialog}>
              {dialog.speaker && <div className="dialog-speaker">{dialog.speaker}</div>}
              <p className="dialog-text">{dialog.pages[dialog.page]}</p>
              <div className="dialog-foot">
                <span className="dialog-count">{dialog.page + 1}/{dialog.pages.length}</span>
                <span className="dialog-next">{dialog.page < dialog.pages.length - 1 ? 'Next' : 'Close'} <kbd>Z</kbd> / <kbd>Enter</kbd> <i>▼</i></span>
              </div>
            </div>
          </div>
        )}

        {battle && (
          <BattleView
            key={`battle-${battle.key}`}
            setup={battle.setup}
            party={run.party}
            box={run.box}
            bag={run.bag}
            coins={run.coins}
            seen={run.seen}
            caught={run.caught}
            badgeCount={run.badges.length}
            options={battleOptions}
            partnerUid={run.partnerUid}
            audio={audio}
            onFinish={handleBattleFinish}
          />
        )}

        {menuOpen && mode !== 'battle' && (
          <PauseMenu
            run={run}
            mapName={map.name}
            objective={objective}
            audio={audio}
            onClose={closeMenu}
            onSave={saveNow}
            onExit={() => {
              saveNow();
              setMenuOpen(false);
              propsRef.current.onTitle();
            }}
            onUseItem={useItemOutside}
            onSetLead={setLead}
            onEquip={equipGear}
            onReplayGym={replayGym}
            onWithdraw={withdrawFromBox}
            onSwapBox={swapBoxPokemon}
            onRememberMove={rememberMove}
            onForgetMove={forgetMove}
            onTakeItem={takeHeldItem}
            onPartnerFly={partnerFly}
            onToggleOption={setOption}
          />
        )}

        {shopOpen && mode !== 'battle' && (
          <ShopPanel
            title={shopTitle}
            coins={run.coins}
            bag={run.bag}
            audio={audio}
            onBuy={buyItem}
            onClose={closeShop}
          />
        )}

        {labBonusOpen && (
          <div className="lab-layer" role="dialog" aria-label="Choose a lab partner">
            <div className="lab-panel">
              <div className="lab-head">
                <span className="intro-kicker">PROFESSOR OAK'S BONUS</span>
                <h2>Choose a bonus partner</h2>
                <p>The Boulder Badge opened Oak's Lab. Pick one partner to join your team.</p>
              </div>
              <div className="lab-grid">
                {LAB_STARTERS.map((id) => {
                  const sp = SPECIES[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      className="lab-card"
                      style={{ ['--accent' as string]: elementColor(sp.element) }}
                      onClick={() => pickLabPartner(id)}
                    >
                      <PixelSprite speciesId={id} size={84} />
                      <b>{sp.name}</b>
                      <span className="type-chip" style={{ background: elementColor(sp.element) }}>{sp.element}</span>
                      <small>Lv. 12 · Bond 15</small>
                    </button>
                  );
                })}
              </div>
              <p className="lab-hint">Gary adapts his team to the partner you pick here.</p>
            </div>
          </div>
        )}

        {transition && (
          <div className="map-transition" key={`transition-${transition.key}`} aria-live="polite">
            <div className="transition-card">
              <span className="transition-sun" aria-hidden="true" />
              <b>{transition.label}</b>
              <em>{transition.sub}</em>
            </div>
          </div>
        )}

        {toast && mode !== 'battle' && (
          <div className={`map-toast is-${toast.kind}`} key={`toast-${toast.key}`} role="status">
            <b>{toast.title}</b>
            <span>{toast.sub}</span>
          </div>
        )}
      </div>

      <TouchControls onDir={setTouchDir} onRun={setTouchRun} onPrimary={handlePrimary} onSecondary={handleSecondary} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Touch controls                                                      */
/* ------------------------------------------------------------------ */

interface TouchProps {
  onDir: (dir: Dir, down: boolean) => void;
  onRun: (down: boolean) => void;
  onPrimary: () => void;
  onSecondary: () => void;
}

function TouchControls({ onDir, onRun, onPrimary, onSecondary }: TouchProps) {
  /** Shared hold-button handler: captures the pointer and reports press and release. */
  const hold = (send: (down: boolean) => void) => (down: boolean) => (e: { preventDefault: () => void; currentTarget: HTMLButtonElement; pointerId: number }) => {
    e.preventDefault();
    if (down) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Some browsers do not allow capture on every element. Holding still works.
      }
    }
    send(down);
  };
  const pressDir = (dir: Dir, down: boolean) => hold((d) => onDir(dir, d))(down);
  const pressRun = hold(onRun);

  return (
    <div className="touch-controls" aria-label="Touch controls">
      <div className="touch-dpad">
        <button type="button" className="dpad-btn up" aria-label="Move up" onPointerDown={pressDir('up', true)} onPointerUp={pressDir('up', false)} onPointerCancel={pressDir('up', false)} onLostPointerCapture={() => onDir('up', false)}>▲</button>
        <button type="button" className="dpad-btn left" aria-label="Move left" onPointerDown={pressDir('left', true)} onPointerUp={pressDir('left', false)} onPointerCancel={pressDir('left', false)} onLostPointerCapture={() => onDir('left', false)}>◀</button>
        <span className="dpad-center" aria-hidden="true" />
        <button type="button" className="dpad-btn right" aria-label="Move right" onPointerDown={pressDir('right', true)} onPointerUp={pressDir('right', false)} onPointerCancel={pressDir('right', false)} onLostPointerCapture={() => onDir('right', false)}>▶</button>
        <button type="button" className="dpad-btn down" aria-label="Move down" onPointerDown={pressDir('down', true)} onPointerUp={pressDir('down', false)} onPointerCancel={pressDir('down', false)} onLostPointerCapture={() => onDir('down', false)}>▼</button>
      </div>
      <div className="touch-actions">
        <button type="button" className="touch-btn b" aria-label="Menu or back" onPointerDown={(e) => { e.preventDefault(); onSecondary(); }}><b>B</b><small>Menu</small></button>
        <button type="button" className="touch-btn run" aria-label="Hold to run" onPointerDown={pressRun(true)} onPointerUp={pressRun(false)} onPointerCancel={pressRun(false)} onLostPointerCapture={() => onRun(false)}><b>R</b><small>Run</small></button>
        <button type="button" className="touch-btn a" aria-label="Talk or confirm" onPointerDown={(e) => { e.preventDefault(); onPrimary(); }}><b>A</b><small>Talk</small></button>
      </div>
    </div>
  );
}
