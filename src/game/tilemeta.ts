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
} as const;

export type MovePermission = (typeof MOVE)[keyof typeof MOVE];

export const MOVE_LABEL: Record<number, string> = {
  [MOVE.WALK]: 'walkable',
  [MOVE.SOLID]: 'solid',
  [MOVE.WATER]: 'water (needs Surf)',
  [MOVE.LEDGE_DOWN]: 'ledge (hop down only)',
};

export const BEHAVIOR = {
  NONE: 0,
  TALL_GRASS: 1,
  DOOR: 2,
  SIGN: 3,
  WARP: 4,
  LEDGE_DOWN: 5,
} as const;

export type TileBehavior = (typeof BEHAVIOR)[keyof typeof BEHAVIOR];

export const BEHAVIOR_LABEL: Record<number, string> = {
  [BEHAVIOR.NONE]: 'none',
  [BEHAVIOR.TALL_GRASS]: 'tall grass',
  [BEHAVIOR.DOOR]: 'door',
  [BEHAVIOR.SIGN]: 'sign',
  [BEHAVIOR.WARP]: 'warp',
  [BEHAVIOR.LEDGE_DOWN]: 'ledge',
};
