/**
 * Pikachu follower: Ash's partner walks one tile behind him in the overworld
 * (Ash Gray style). This module holds the follower state and the step logic.
 * Adventure.tsx owns the frame timing, the trail of tiles Ash leaves and the
 * drawing (drawWorldPikachu in pixels.ts).
 */
import type { Dir, WorldMap } from './types';
import { BEHAVIOR, LEDGE_HOP, MOVE } from './tilemeta';
import { behaviorAt, movementAt } from './world';

export interface FollowerState {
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
  running: boolean;
  frame: number;
}

/** A tile Ash has just left; Pikachu walks onto it one step behind him. */
export interface FollowStep {
  x: number;
  y: number;
  duration: number;
  running: boolean;
}

const DIRS: Record<Dir, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

/** Longest trail kept before Pikachu restarts next to Ash (a ledge hop in a run). */
const MAX_TRAIL = 12;

function makeFollower(x: number, y: number, dir: Dir): FollowerState {
  return {
    x, y, px: x, py: y, dir,
    moving: false, fromX: x, fromY: y, toX: x, toY: y,
    elapsed: 0, duration: 150, jumping: false, running: false, frame: 0,
  };
}

/** Stops Pikachu at rest on a tile (default: the tile of his current step). */
export function settleFollower(k: FollowerState, x = k.toX, y = k.toY): void {
  k.x = x;
  k.y = y;
  k.px = x;
  k.py = y;
  k.fromX = x;
  k.fromY = y;
  k.toX = x;
  k.toY = y;
  k.moving = false;
  k.jumping = false;
  k.running = false;
  k.frame = 0;
  k.elapsed = 0;
}

/**
 * Puts Pikachu on the tile right behind Ash when Ash enters a map (new game,
 * continue, warp, blackout). A door tile is not used, so Pikachu never stands
 * in a doorway. Falls back to a free neighbour, then to Ash's own tile.
 */
export function placeFollower(map: WorldMap, x: number, y: number, dir: Dir): FollowerState {
  const [dx, dy] = DIRS[dir];
  const npcTiles = new Set(map.npcs.map((n) => `${n.x},${n.y}`));
  const free = (cx: number, cy: number): boolean =>
    cx >= 0 &&
    cy >= 0 &&
    cx < (map.rows[0]?.length ?? 0) &&
    cy < map.rows.length &&
    movementAt(map, cx, cy) === MOVE.WALK &&
    !npcTiles.has(`${cx},${cy}`);
  const behind: [number, number] = [x - dx, y - dy];
  const sides: Array<[number, number]> = [
    [x + dy, y + dx],
    [x - dy, y - dx],
  ];
  const front: [number, number] = [x + dx, y + dy];
  const behindOk = free(behind[0], behind[1]) && behaviorAt(map, behind[0], behind[1]) !== BEHAVIOR.DOOR;
  const order: Array<[number, number]> = behindOk ? [behind, ...sides, front] : [...sides, front, behind];
  for (const [cx, cy] of order) {
    if (free(cx, cy)) return makeFollower(cx, cy, dir);
  }
  return makeFollower(x, y, dir);
}

/**
 * Pikachu heads for the tile Ash just left, so he stays one step behind.
 * If the trail grows too long (a ledge hop during a run), Pikachu restarts on
 * the newest tile.
 */
export function pushFollow(trail: FollowStep[], k: FollowerState | null, fromX: number, fromY: number, duration: number, running: boolean): void {
  trail.push({ x: fromX, y: fromY, duration, running });
  if (trail.length > MAX_TRAIL) {
    const newest = trail[trail.length - 1];
    trail.length = 0;
    if (k) settleFollower(k, newest.x, newest.y);
  }
}

/** When Ash turns in place to face Pikachu, Pikachu turns to look at Ash. */
export function faceAsh(k: FollowerState, ashX: number, ashY: number, ashDir: Dir): void {
  if (k.moving) return;
  const [dx, dy] = DIRS[ashDir];
  if (k.x === ashX + dx && k.y === ashY + dy) k.dir = OPPOSITE[ashDir];
}

/**
 * Advances Pikachu along Ash's trail: one tile behind at the same pace, two
 * walk steps, faster legs while running. Pikachu hops the same one-way ledge
 * as Ash when the next trail tile lies two cells below over a ledge.
 */
export function stepFollower(k: FollowerState, trail: FollowStep[], map: WorldMap, dt: number): void {
  if (k.moving) {
    k.elapsed += dt * 1000;
    const t = Math.min(1, k.elapsed / k.duration);
    k.px = k.fromX + (k.toX - k.fromX) * t;
    k.py = k.fromY + (k.toY - k.fromY) * t;
    // Two walk steps; running legs cycle faster, like Ash's.
    k.frame = k.jumping ? 1 : Math.floor(k.elapsed / (k.running ? 46 : 70)) % 2 === 0 ? 1 : 2;
    if (t >= 1) {
      const { toX, toY } = k;
      settleFollower(k, toX, toY);
    }
    return;
  }
  if (!trail.length) return;
  const next = trail[0];
  const dx = next.x - k.x;
  const dy = next.y - k.y;
  if (dx === 0 && dy === 0) {
    trail.shift();
    return;
  }
  const sdx = Math.sign(dx);
  const sdy = Math.sign(dy);
  const hop = Math.abs(dx) + Math.abs(dy) === 2 ? LEDGE_HOP[movementAt(map, k.x + sdx, k.y + sdy)] : undefined;
  const ledgeHop = Boolean(hop && hop[0] === sdx && hop[1] === sdy);
  if (Math.abs(dx) + Math.abs(dy) !== 1 && !ledgeHop) {
    // Not one straight step (for example after a warp): appear on the tile instead.
    trail.shift();
    k.dir = dx !== 0 ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    settleFollower(k, next.x, next.y);
    return;
  }
  trail.shift();
  k.fromX = k.x;
  k.fromY = k.y;
  k.toX = next.x;
  k.toY = next.y;
  k.dir = dx !== 0 ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  k.moving = true;
  k.jumping = ledgeHop;
  k.running = next.running && !ledgeHop;
  k.elapsed = 0;
  k.duration = ledgeHop ? 300 : next.duration;
  k.frame = 1;
}
