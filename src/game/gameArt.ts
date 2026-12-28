/**
 * FireRed sprite art for the whole game: Pokémon front and back sprites,
 * overworld people, item icons and Gym badges. Every PNG comes from the
 * FireRed graphics (see src/assets/game) and is preloaded when this module is
 * first imported. Game and save data only store ids (species, looks, items),
 * so existing save files keep working with the new art.
 */
import type { Dir } from './types';

const FILES = import.meta.glob('../assets/game/**/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const urls: Record<string, string> = {};
for (const [path, url] of Object.entries(FILES)) {
  urls[path.replace('../assets/game/', '').replace(/\.png$/, '')] = url;
}

const images = new Map<string, HTMLImageElement>();
const ready = new Set<string>();
const listeners = new Set<() => void>();

if (typeof Image !== 'undefined') {
  for (const [key, url] of Object.entries(urls)) {
    const img = new Image();
    img.onload = () => {
      ready.add(key);
      for (const cb of listeners) cb();
    };
    img.src = url;
    images.set(key, img);
  }
}

/** Bundled URL of an art file (for <img> elements), or undefined when it does not exist. */
export function artUrl(key: string): string | undefined {
  return urls[key];
}

/** Loaded image for a key such as "mon/pikachu-front", or null while it is still loading. */
export function artImg(key: string): HTMLImageElement | null {
  return ready.has(key) ? images.get(key) ?? null : null;
}

/** Calls cb each time another sprite finishes loading. Returns an unsubscribe function. */
export function onArtReady(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/* ------------------------------------------------------------------ */
/* Pokémon                                                             */
/* ------------------------------------------------------------------ */

/** FireRed front (the foe, facing the viewer) or back (the player's side) sprite of a species. */
export function monImg(speciesId: string, side: 'front' | 'back'): HTMLImageElement | null {
  return artImg(`mon/${speciesId}-${side}`) ?? artImg(`mon/pikachu-${side}`);
}

const silhouettes = new Map<string, HTMLCanvasElement>();

function whiteSilhouette(key: string, img: HTMLImageElement): HTMLCanvasElement {
  let c = silhouettes.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    if (g) {
      g.drawImage(img, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 64, 64);
    }
    silhouettes.set(key, c);
  }
  return c;
}

export interface DrawMonOptions {
  flip?: boolean;
  /** White hit flash. */
  flash?: boolean;
  shadow?: boolean;
}

/**
 * Draws a 64x64 FireRed battle sprite with its feet at (cx, bottomY).
 * `scale` is the size of one sprite pixel in canvas units.
 * Returns false while the sprite is still loading, so callers can use a fallback.
 */
export function drawMon(
  ctx: CanvasRenderingContext2D,
  speciesId: string,
  side: 'front' | 'back',
  cx: number,
  bottomY: number,
  scale: number,
  opts: DrawMonOptions = {},
): boolean {
  const img = monImg(speciesId, side);
  if (!img) return false;
  const size = 64 * scale;
  const left = Math.round(cx - size / 2);
  const top = Math.round(bottomY - size);
  ctx.save();
  if (opts.shadow) {
    ctx.fillStyle = 'rgba(20, 18, 40, 0.2)';
    ctx.beginPath();
    ctx.ellipse(cx, bottomY - scale * 1.5, scale * 17, scale * 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (opts.flip) {
    ctx.translate(cx * 2, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, left, top, size, size);
  if (opts.flash) {
    ctx.globalAlpha = 0.75;
    ctx.drawImage(whiteSilhouette(`mon/${speciesId}-${side}`, img), left, top, size, size);
  }
  ctx.restore();
  return true;
}

/* ------------------------------------------------------------------ */
/* Overworld people                                                    */
/* ------------------------------------------------------------------ */

/** Game person look -> FireRed overworld sprite file. */
const PERSON_FILE: Record<string, string> = {
  player: 'ash',
  player_rain: 'ash',
  player_league: 'ash',
  player_champ: 'ash',
  rival: 'blue',
  prof: 'prof_oak',
  mom: 'mom',
  girl: 'crush_girl',
  lass: 'lass',
  boy: 'youngster',
  oldman: 'old_man_1',
  elder: 'old_man_2',
  warden: 'old_man_2',
  hiker: 'hiker',
  bugcatcher: 'bug_catcher',
  sailor: 'sailor',
  rocket: 'rocket_m',
  scientist: 'scientist',
  channeler: 'channeler',
  guard: 'policeman',
  brock: 'brock',
  misty: 'misty',
  surge: 'lt_surge',
  erika: 'erika',
  koga: 'koga',
  sabrina: 'sabrina',
  blaine: 'blaine',
  giovanni: 'giovanni',
  lorelei: 'lorelei',
  bruno: 'bruno',
  agatha: 'agatha',
  lance: 'lance',
};

export interface PersonSheet {
  img: HTMLImageElement;
  /** 3 = standing poses only (down, up, left). 9 or 10 = full walk sheet. */
  frames: number;
}

/** FireRed overworld sheet for a person look, or null while it is still loading. */
export function personSheet(look: string): PersonSheet | null {
  const file = PERSON_FILE[look] ?? PERSON_FILE.player;
  const img = artImg(`people/${file}`);
  if (!img) return null;
  return { img, frames: Math.floor(img.naturalHeight / 32) };
}

/**
 * Draws one FireRed overworld frame (16x32 px) at `scale` with its feet on the
 * line y (pass the bottom edge of the tile it stands on) and its left edge at
 * x. Frame 0 is the standing pose; frames 1 and 2 are the two walk steps.
 * Sheets with only 3 frames hold down, up and left.
 */
export function drawPersonSheet(
  ctx: CanvasRenderingContext2D,
  sheet: PersonSheet,
  x: number,
  y: number,
  dir: Dir,
  frame: number,
  moving: boolean,
  scale = 1,
): void {
  const step = moving && frame !== 0 ? (frame === 1 ? 0 : 1) : -1;
  let index: number;
  if (sheet.frames < 9) {
    index = dir === 'down' ? 0 : dir === 'up' ? 1 : 2;
  } else if (dir === 'down') index = step < 0 ? 0 : 3 + step;
  else if (dir === 'up') index = step < 0 ? 1 : 5 + step;
  else index = step < 0 ? 2 : 7 + step;
  const w = 16 * scale;
  const h = 32 * scale;
  const dx = Math.round(x);
  const dy = Math.round(y) - h;
  ctx.save();
  if (dir === 'right') {
    ctx.translate(dx + w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(sheet.img, 0, index * 32, 16, 32, 0, dy, w, h);
  } else {
    ctx.drawImage(sheet.img, 0, index * 32, 16, 32, dx, dy, w, h);
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Items                                                               */
/* ------------------------------------------------------------------ */

const ITEM_FILE: Record<string, string> = {
  orb: 'orb',
  greatball: 'greatball',
  ultraball: 'ultraball',
  potion: 'potion',
  superpotion: 'superpotion',
  revive: 'revive',
  coin: 'coin',
  coins: 'coin',
  fullrestore: 'fullrestore',
  fullheal: 'fullheal',
  antidote: 'antidote',
  paralyzeheal: 'paralyzeheal',
  burnheal: 'burnheal',
  iceheal: 'iceheal',
  awakening: 'awakening',
  cheriberry: 'cheriberry',
  chestoberry: 'chestoberry',
  pechaberry: 'pechaberry',
  sitrusberry: 'sitrusberry',
  lumberry: 'lumberry',
  magnet: 'magnet',
  charcoal: 'charcoal',
  mysticwater: 'mysticwater',
  miracleseed: 'miracleseed',
};

/** FireRed item icon key for a game item or pickup kind. */
export function itemKey(kind: string): string {
  return ITEM_FILE[kind] ?? 'orb';
}

/** FireRed badge image URL for a gym id. */
export function badgeUrl(gymId: string): string | undefined {
  return artUrl(`badges/${gymId}`);
}

/**
 * Draws a FireRed item icon (24x24 px) centred at (cx, cy). Returns false while
 * the icon is still loading.
 */
export function drawItemIcon(ctx: CanvasRenderingContext2D, key: string, cx: number, cy: number, size: number, rot = 0): boolean {
  const img = artImg(`items/${itemKey(key)}`);
  if (!img) return false;
  ctx.save();
  ctx.translate(cx, cy);
  if (rot) ctx.rotate(rot);
  ctx.drawImage(img, -size / 2, -size / 2, size, size);
  ctx.restore();
  return true;
}
