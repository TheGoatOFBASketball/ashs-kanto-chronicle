import type { BuildingDef, Dir, MapExit, NpcDef, PickupDef, SignDef, TriggerDef, WorldMap } from './types';

/**
 * ENTITY LAYER
 *
 * Characters, items, signs, doors, warps and hidden triggers sit on top of the tile grid.
 * Every entity has an id, a sprite, a movement pattern and a pointer to a script.
 */
export type EntityKind = 'npc' | 'item' | 'sign' | 'door' | 'warp' | 'trigger';
export type MovementPattern = 'still' | 'wander';

export interface MapEntity {
  id: string;
  kind: EntityKind;
  x: number;
  y: number;
  /** Footprint in tiles (1x1 for everything except warps and triggers). */
  w: number;
  h: number;
  dir: Dir;
  /** Sprite key used when the entity is drawn. */
  look: string;
  movement: MovementPattern;
  /** Trainer line of sight in tiles. 0 = this NPC does not spot the player. */
  sight: number;
  /** Pointer to the script that runs when the entity is used or crossed. */
  script: string;
  /** The entity disappears once this flag is set (picked-up items, spent triggers). */
  flag?: string;
  /** An NPC with this flag set is removed from the map (defeated rival, champion Warden). */
  hideFlag?: string;
  npc?: NpcDef;
  pickup?: PickupDef;
  sign?: SignDef;
  building?: BuildingDef;
  exit?: MapExit;
  trigger?: TriggerDef;
}

const entityCache = new WeakMap<WorldMap, MapEntity[]>();

/** Builds (and caches) the entity list of a map from its NPC, sign, item, door, warp and trigger data. */
export function compileEntities(map: WorldMap): MapEntity[] {
  const hit = entityCache.get(map);
  if (hit) return hit;
  const list: MapEntity[] = [];

  for (const n of map.npcs) {
    list.push({
      id: `npc:${n.id}`,
      kind: 'npc',
      x: n.x,
      y: n.y,
      w: 1,
      h: 1,
      dir: n.dir,
      look: n.look,
      movement: n.wander ? 'wander' : 'still',
      sight: n.sight ?? 0,
      script: n.script ?? `npc:${n.id}`,
      hideFlag: n.hideFlag,
      npc: n,
    });
  }
  map.signs.forEach((s, i) => {
    list.push({
      id: `sign:${i}`,
      kind: 'sign',
      x: s.x,
      y: s.y,
      w: 1,
      h: 1,
      dir: 'down',
      look: 'sign',
      movement: 'still',
      sight: 0,
      script: `sign:${i}`,
      sign: s,
    });
  });
  for (const p of map.pickups) {
    list.push({
      id: `item:${p.id}`,
      kind: 'item',
      x: p.x,
      y: p.y,
      w: 1,
      h: 1,
      dir: 'down',
      look: p.item,
      movement: 'still',
      sight: 0,
      script: `item:${p.id}`,
      flag: p.flag,
      pickup: p,
    });
  }
  for (const b of map.buildings) {
    list.push({
      id: `door:${b.id}`,
      kind: 'door',
      x: b.door.x,
      y: b.door.y,
      w: 1,
      h: 1,
      dir: 'down',
      look: 'door',
      movement: 'still',
      sight: 0,
      script: `door:${b.doorAction}:${map.id}`,
      building: b,
    });
  }
  map.exits.forEach((e, i) => {
    list.push({
      id: `warp:${i}`,
      kind: 'warp',
      x: e.x,
      y: e.y,
      w: e.w,
      h: e.h,
      dir: e.tdir,
      look: 'warp',
      movement: 'still',
      sight: 0,
      script: `warp:${e.to}`,
      exit: e,
    });
  });
  for (const t of map.triggers ?? []) {
    list.push({
      id: `trigger:${t.id}`,
      kind: 'trigger',
      x: t.x,
      y: t.y,
      w: t.w,
      h: t.h,
      dir: 'down',
      look: 'trigger',
      movement: 'still',
      sight: 0,
      script: t.script,
      flag: t.flag,
      trigger: t,
    });
  }

  entityCache.set(map, list);
  return list;
}

/** Finds a door entity on a cell (door behavior byte). */
export function doorEntityAt(map: WorldMap, x: number, y: number): MapEntity | undefined {
  return compileEntities(map).find((e) => e.kind === 'door' && e.x === x && e.y === y);
}

/** Finds an unspent hidden trigger on a cell. */
export function triggerEntityAt(map: WorldMap, x: number, y: number, flags: Record<string, boolean>): MapEntity | undefined {
  return compileEntities(map).find(
    (e) =>
      e.kind === 'trigger' &&
      !(e.flag && flags[e.flag]) &&
      x >= e.x &&
      x < e.x + e.w &&
      y >= e.y &&
      y < e.y + e.h,
  );
}

/** Finds a warp (map exit) entity on a cell. */
export function warpEntityAt(map: WorldMap, x: number, y: number): MapEntity | undefined {
  return compileEntities(map).find(
    (e) => e.kind === 'warp' && x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h,
  );
}

/** Finds a sign entity on a cell. */
export function signEntityAt(map: WorldMap, x: number, y: number): MapEntity | undefined {
  return compileEntities(map).find((e) => e.kind === 'sign' && e.x === x && e.y === y);
}
