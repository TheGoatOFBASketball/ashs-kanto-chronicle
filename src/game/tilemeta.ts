/**
 * TILE ATTRIBUTES
 *
 * Every 16x16 metatile cell on a map carries hidden data:
 *   permission - how the player may cross it (walk, solid, water, one-way ledge)
 *   behavior   - a "behavior byte" with a special rule (tall grass, door, sign, warp)
 *
 * The compiler in world.ts derives both tables for every map cell.
 */
export const MOVE = {
  WALK: 0,
  SOLID: 1,
  WATER: 2,
  LEDGE_DOWN: 3,
  LEDGE_UP: 4,
  LEDGE_LEFT: 5,
  LEDGE_RIGHT: 6,
} as const;

export type MovePermission = (typeof MOVE)[keyof typeof MOVE];

/** Step (dx, dy) of a hop across each ledge type: the player jumps over the ledge tile in that direction. */
export const LEDGE_HOP: Record<number, readonly [number, number]> = {
  [MOVE.LEDGE_DOWN]: [0, 1],
  [MOVE.LEDGE_UP]: [0, -1],
  [MOVE.LEDGE_LEFT]: [-1, 0],
  [MOVE.LEDGE_RIGHT]: [1, 0],
};

export const MOVE_LABEL: Record<number, string> = {
  [MOVE.WALK]: 'walkable',
  [MOVE.SOLID]: 'solid',
  [MOVE.WATER]: 'water (needs Surf)',
  [MOVE.LEDGE_DOWN]: 'ledge (hop down only)',
  [MOVE.LEDGE_UP]: 'ledge (hop up only)',
  [MOVE.LEDGE_LEFT]: 'ledge (hop left only)',
  [MOVE.LEDGE_RIGHT]: 'ledge (hop right only)',
};

export const BEHAVIOR = {
  NONE: 0,
  TALL_GRASS: 1,
  DOOR: 2,
  SIGN: 3,
  WARP: 4,
  LEDGE_DOWN: 5,
  LEDGE_UP: 6,
  LEDGE_LEFT: 7,
  LEDGE_RIGHT: 8,
} as const;

export type TileBehavior = (typeof BEHAVIOR)[keyof typeof BEHAVIOR];

export const BEHAVIOR_LABEL: Record<number, string> = {
  [BEHAVIOR.NONE]: 'none',
  [BEHAVIOR.TALL_GRASS]: 'tall grass',
  [BEHAVIOR.DOOR]: 'door',
  [BEHAVIOR.SIGN]: 'sign',
  [BEHAVIOR.WARP]: 'warp',
  [BEHAVIOR.LEDGE_DOWN]: 'ledge',
  [BEHAVIOR.LEDGE_UP]: 'ledge',
  [BEHAVIOR.LEDGE_LEFT]: 'ledge',
  [BEHAVIOR.LEDGE_RIGHT]: 'ledge',
};
