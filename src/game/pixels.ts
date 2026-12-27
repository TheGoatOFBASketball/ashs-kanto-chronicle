/**
 * Overworld people for the Kanto Chronicle. FireRed overworld sprites are used
 * when they are loaded; the original pixel-art people stay as a fallback.
 * Creature sprites and the Poké Ball renderer live in ./creatures.
 */
import { drawPersonSheet, personSheet } from './gameArt';

export { SPRITES, drawCreature, drawPokeball } from './creatures';
export type { DrawCreatureOptions, SpriteDef } from './creatures';

export interface PersonStyle {
  skin: string;
  hair: string;
  hairShade: string;
  hat?: string;
  hatShade?: string;
  hatBand?: string;
  top: string;
  topShade: string;
  accent: string;
  pants: string;
  pantsShade: string;
  shoes: string;
  pack?: string;
  robe?: boolean;
  beard?: boolean;
  longHair?: boolean;
  crown?: string;
}

export const PERSON_STYLES: Record<string, PersonStyle> = {
  player: {
    skin: '#f2c18c', hair: '#4a2c1e', hairShade: '#2f1b13', hat: '#e8513f', hatShade: '#b8322e', hatBand: '#fff3d6',
    top: '#3d70d8', topShade: '#2a4fa6', accent: '#ffd166', pants: '#2d3658', pantsShade: '#1e2540', shoes: '#f1ead8', pack: '#f0bf4c',
  },
  rival: {
    skin: '#efbd8b', hair: '#7a5230', hairShade: '#4e321c',
    top: '#5a4a9a', topShade: '#3e3270', accent: '#e8c95a', pants: '#3a3a4a', pantsShade: '#262632', shoes: '#d94b4b',
  },
  prof: {
    skin: '#e8b58a', hair: '#a8a39c', hairShade: '#77726d', top: '#f4f1e6', topShade: '#cbc6b8', accent: '#6c4ab6',
    pants: '#4b4b5c', pantsShade: '#32323f', shoes: '#6b4d3a', robe: true,
  },
  girl: {
    skin: '#f4c79c', hair: '#a45a2a', hairShade: '#743b1b', hat: '#ffd84d', hatShade: '#d9a92b', hatBand: '#f07ba8',
    top: '#f07ba8', topShade: '#c45480', accent: '#fff1c9', pants: '#6e4aa8', pantsShade: '#4f327c', shoes: '#fff1d6', longHair: true,
  },
  boy: {
    skin: '#f0bf92', hair: '#2e2a3e', hairShade: '#1b1828', hat: '#f2a33c', hatShade: '#c67a1e', hatBand: '#fff1c9',
    top: '#f2a33c', topShade: '#c67a1e', accent: '#3d5a80', pants: '#3d5a80', pantsShade: '#2a3d57', shoes: '#e8e2d0',
  },
  oldman: {
    skin: '#e8b992', hair: '#d9d4cb', hairShade: '#a8a39c', top: '#9b7a64', topShade: '#725847', accent: '#f0d6a8',
    pants: '#5d4e46', pantsShade: '#40352f', shoes: '#3b2f28', beard: true,
  },
  hiker: {
    skin: '#e6b183', hair: '#4a3320', hairShade: '#2e2014', hat: '#c98b4b', hatShade: '#95602e', hatBand: '#7a4a24',
    top: '#5a8f4b', topShade: '#3c6932', accent: '#ffe08a', pants: '#6b4f3a', pantsShade: '#4c3728', shoes: '#4a3426', pack: '#b57a3e',
  },
  bugcatcher: {
    skin: '#f0c194', hair: '#5b3b24', hairShade: '#3c2516', hat: '#f2dea0', hatShade: '#c9ad68', hatBand: '#8fbf5a',
    top: '#f4e07a', topShade: '#c9b14a', accent: '#4e9e54', pants: '#4f7b4c', pantsShade: '#355735', shoes: '#6b4d3a', pack: '#6fae58',
  },
  elder: {
    skin: '#e6b98f', hair: '#e9e5dd', hairShade: '#b8b2a8', top: '#7a5ca8', topShade: '#553d7e', accent: '#e2b34a',
    pants: '#4c3a70', pantsShade: '#33264f', shoes: '#3b2f4a', robe: true, beard: true, longHair: true,
  },
  warden: {
    skin: '#eab890', hair: '#3a2b4f', hairShade: '#241935', crown: '#ffd166', top: '#3d2f86', topShade: '#281e5e', accent: '#ffd166',
    pants: '#2a2257', pantsShade: '#1b163b', shoes: '#e8c95a', robe: true, longHair: true,
  },
  /* Ash's gear variants for the Trainer Card. */
  player_rain: {
    skin: '#f2c18c', hair: '#4a2c1e', hairShade: '#2f1b13', hat: '#ffd23f', hatShade: '#d9a92b', hatBand: '#3a6ac8',
    top: '#ffd23f', topShade: '#d9a92b', accent: '#3a6ac8', pants: '#2d3658', pantsShade: '#1e2540', shoes: '#3a6ac8',
  },
  player_league: {
    skin: '#f2c18c', hair: '#4a2c1e', hairShade: '#2f1b13', hat: '#fff6e8', hatShade: '#d8d0c0', hatBand: '#e8513f',
    top: '#fff6e8', topShade: '#d0c8b8', accent: '#e8513f', pants: '#2d3658', pantsShade: '#1e2540', shoes: '#e8513f', pack: '#e8513f',
  },
  player_champ: {
    skin: '#f2c18c', hair: '#4a2c1e', hairShade: '#2f1b13', hat: '#ffd166', hatShade: '#c99a2e', hatBand: '#e8513f',
    top: '#2d3a6e', topShade: '#1e284e', accent: '#ffd166', pants: '#2d3658', pantsShade: '#1e2540', shoes: '#ffd166', pack: '#ffd166',
  },
  lass: {
    skin: '#f4c79c', hair: '#f0c05a', hairShade: '#c99832', top: '#f07ba8', topShade: '#c45480', accent: '#fff1c9',
    pants: '#f07ba8', pantsShade: '#c45480', shoes: '#fff1d6', longHair: true,
  },
  sailor: {
    skin: '#eab890', hair: '#3a2a20', hairShade: '#241812', hat: '#fff6e8', hatShade: '#d0c8b8', hatBand: '#3a5aa8',
    top: '#fff6e8', topShade: '#d0c8b8', accent: '#3a5aa8', pants: '#3a5aa8', pantsShade: '#26407a', shoes: '#3a2a20',
  },
  rocket: {
    skin: '#eab890', hair: '#2a2430', hairShade: '#18141e', hat: '#2a2430', hatShade: '#141018', hatBand: '#e85a4a',
    top: '#2a2430', topShade: '#141018', accent: '#e85a4a', pants: '#2a2430', pantsShade: '#141018', shoes: '#141018',
  },
  scientist: {
    skin: '#eab890', hair: '#5a4a3a', hairShade: '#3a2e22', top: '#f4f1e6', topShade: '#cbc6b8', accent: '#6c8ab6',
    pants: '#4b4b5c', pantsShade: '#32323f', shoes: '#3a2e22', robe: true,
  },
  channeler: {
    skin: '#e8c0a0', hair: '#5a3a6a', hairShade: '#3a2448', top: '#7a5aa8', topShade: '#543c7a', accent: '#e8e0f8',
    pants: '#4a3668', pantsShade: '#30224a', shoes: '#3a2a4a', robe: true, longHair: true,
  },
  mom: {
    skin: '#f2c18c', hair: '#8a5a3a', hairShade: '#5e3a22', top: '#7ab86a', topShade: '#55924a', accent: '#fff1c9',
    pants: '#7ab86a', pantsShade: '#55924a', shoes: '#8a5a3a', robe: true, longHair: true,
  },
  guard: {
    skin: '#eab890', hair: '#3a2a20', hairShade: '#241812', hat: '#3a6a8a', hatShade: '#264a66', hatBand: '#ffd166',
    top: '#4a7a9a', topShade: '#325a78', accent: '#ffd166', pants: '#2e3e5c', pantsShade: '#1e2c44', shoes: '#2a1c16',
  },
  /* Gym Leaders and the Elite Four. */
  brock: {
    skin: '#d89a64', hair: '#3a2a20', hairShade: '#20140c', hat: '#3a2a20', hatShade: '#20140c', hatBand: '#3a2a20',
    top: '#4a8a5a', topShade: '#326842', accent: '#c8c0b0', pants: '#6a5a3a', pantsShade: '#4a3e26', shoes: '#3a2a20',
  },
  misty: {
    skin: '#f4c79c', hair: '#f08a2c', hairShade: '#c4681a', top: '#f8e05a', topShade: '#d4b636', accent: '#e85a4a',
    pants: '#3a6ac8', pantsShade: '#2a4e98', shoes: '#e85a4a', longHair: true,
  },
  surge: {
    skin: '#e0a878', hair: '#f0d060', hairShade: '#c8a430', top: '#6a7a4a', topShade: '#4a5832', accent: '#ffd166',
    pants: '#56643c', pantsShade: '#3a4428', shoes: '#2e2a22',
  },
  erika: {
    skin: '#f4c79c', hair: '#2a2430', hairShade: '#141018', top: '#e85a5a', topShade: '#b83a44', accent: '#ffd166',
    pants: '#e85a5a', pantsShade: '#b83a44', shoes: '#fff1d6', robe: true, longHair: true,
  },
  koga: {
    skin: '#e8b890', hair: '#2a2430', hairShade: '#141018', top: '#5a3a8a', topShade: '#3e286a', accent: '#e85a4a',
    pants: '#4a2e78', pantsShade: '#32205a', shoes: '#2a2430', robe: true, longHair: true,
  },
  sabrina: {
    skin: '#f0c8a0', hair: '#a83a5a', hairShade: '#7a2640', top: '#3a2a4a', topShade: '#241a30', accent: '#e85a5a',
    pants: '#3a2a4a', pantsShade: '#241a30', shoes: '#e85a5a', robe: true, longHair: true,
  },
  blaine: {
    skin: '#e8b890', hair: '#e8e4dc', hairShade: '#b8b2a8', top: '#c85a3a', topShade: '#983e28', accent: '#ffd166',
    pants: '#5a4a3a', pantsShade: '#3e3226', shoes: '#3a2a20', robe: true, beard: true,
  },
  giovanni: {
    skin: '#e8b890', hair: '#2a2430', hairShade: '#141018', top: '#3a3a44', topShade: '#24242c', accent: '#e85a4a',
    pants: '#3a3a44', pantsShade: '#24242c', shoes: '#141018',
  },
  lorelei: {
    skin: '#f0c8a0', hair: '#d84a4a', hairShade: '#a02e36', top: '#f4f1e6', topShade: '#c8c2b4', accent: '#3a6ac8',
    pants: '#3a6ac8', pantsShade: '#2a4e98', shoes: '#e85a5a', longHair: true,
  },
  bruno: {
    skin: '#e0a878', hair: '#2a2430', hairShade: '#141018', top: '#d8a070', topShade: '#b07a50', accent: '#e85a4a',
    pants: '#3a3a4a', pantsShade: '#24242e', shoes: '#2a1c16',
  },
  agatha: {
    skin: '#e8c0a0', hair: '#c8c4d0', hairShade: '#9894a8', top: '#5a3a7a', topShade: '#3e2858', accent: '#e85a4a',
    pants: '#4a2e68', pantsShade: '#30204a', shoes: '#2a2430', robe: true, longHair: true,
  },
  lance: {
    skin: '#f0c090', hair: '#e85a2a', hairShade: '#b83e18', top: '#2a2a3a', topShade: '#181822', accent: '#ffd166',
    pants: '#2a2a3a', pantsShade: '#181822', shoes: '#ffd166', robe: true,
  },
};

/**
 * Draws a person whose feet rest on the bottom edge of their tile.
 * (tileX, tileY) is the top-left corner of that tile in canvas units.
 */
export function drawPerson(
  ctx: CanvasRenderingContext2D,
  tileX: number,
  tileY: number,
  dir: 'up' | 'down' | 'left' | 'right',
  frame: number,
  look: string,
  opts: { scale?: number; moving?: boolean } = {},
): void {
  const st = PERSON_STYLES[look] ?? PERSON_STYLES.player;
  const s = opts.scale ?? 1;
  const moveFrame = opts.moving ? frame : 0;
  const u = 2 * s;
  const bob = moveFrame === 1 ? -1 * s : 0;

  ctx.save();
  ctx.translate(tileX + 16 * s, tileY + 31 * s);
  if (dir === 'right') ctx.scale(-1, 1);
  // Local space: (0,0) is the centre of the tile; feet end at y = 15 units.
  const R = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect((x - 4) * u, (y - 15) * u, w * u, h * u);
  };
  const Rb = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect((x - 4) * u, (y - 15) * u + bob, w * u, h * u);
  };

  // Shadow on the ground.
  ctx.fillStyle = 'rgba(24, 20, 40, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 0.15 * u, 4.2 * u, 1.2 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  const side = dir === 'left' || dir === 'right';
  const back = dir === 'up';

  if (side) {
    // Legs (back leg first).
    const backLift = moveFrame === 2 ? -1 : 0;
    const frontShift = moveFrame === 1 ? -1 : 0;
    R(4.6, 10.3, 2.2, 3.4, st.pantsShade);
    R(4.4 + backLift * 0.5, 13.4, 2.6, 1.3, st.shoes);
    R(2.6 + frontShift * 0.7, 10.3, 2.3, 3.7, st.pants);
    R(2.2 + frontShift * 0.7, 13.7, 2.8, 1.3, st.shoes);

    // Backpack / coat tails behind the body.
    if (st.pack) Rb(5.9 + frontShift * 0.3, 6.1, 2.0, 4.1, st.pack);
    if (st.robe) {
      R(4.6, 8.6, 2.4, 5.4, st.topShade);
      R(4.0, 13.4, 3.0, 1.0, st.topShade);
    }

    // Torso and front arm.
    Rb(2.4, 6.0, 3.9, 4.8, st.top);
    Rb(2.1, 6.0, 1.2, 3.8, st.topShade);
    Rb(3.6, 7.5, 1.5, 3.0, st.topShade);
    Rb(3.7, 9.0 + (moveFrame === 1 ? -0.6 : 0), 1.4, 1.4, st.skin);
    Rb(3.0, 8.1, 2.6, 0.7, st.accent);

    // Head.
    Rb(2.9, 2.6, 3.6, 3.9, st.skin);
    // Hair at the back of the head.
    Rb(5.7, 2.4, 1.3, 3.4, st.hair);
    if (st.longHair) {
      Rb(5.9, 4.7, 1.3, 4.0, st.hairShade);
      Rb(5.6, 5.0, 1.0, 2.6, st.hair);
    }
    // Eye.
    Rb(3.1, 4.2, 0.8, 0.9, '#2a1a2e');
    // Hat or hair cap.
    if (st.hat) {
      Rb(2.2, 1.1, 4.4, 1.7, st.hat);
      Rb(1.0, 2.3, 5.9, 0.8, st.hat);
      Rb(1.9, 2.6, 5.0, 0.4, st.hatShade ?? '#2a1f3d');
      Rb(2.9, 2.1, 3.6, 0.45, st.hatBand ?? st.accent ?? '#ffd166');
    } else {
      Rb(2.6, 1.4, 4.1, 1.7, st.hair);
      Rb(2.4, 2.8, 4.4, 0.7, st.hairShade);
    }
    if (st.crown) {
      Rb(2.6, 0.3, 4.2, 1.0, st.crown);
      Rb(2.6, -0.4, 0.9, 1.0, st.crown);
      Rb(4.0, -0.7, 1.0, 1.2, st.crown);
      Rb(5.4, -0.4, 0.9, 1.0, st.crown);
    }
    if (st.beard) {
      Rb(2.7, 5.2, 1.9, 2.0, st.hair);
      Rb(3.9, 6.2, 1.2, 1.2, st.hair);
    }
    ctx.restore();
    return;
  }

  // Front or back view.
  const leftLift = moveFrame === 1 ? -0.8 : 0;
  const rightLift = moveFrame === 2 ? -0.8 : 0;

  // Legs.
  R(1.6, 10.6 + leftLift * 0.4, 2.3, 3.3, st.pants);
  R(4.1, 10.6 + rightLift * 0.4, 2.3, 3.3, st.pantsShade);
  R(1.4, 13.7 + leftLift * 0.3, 2.6, 1.3, st.shoes);
  R(4.0, 13.7 + rightLift * 0.3, 2.6, 1.3, st.shoes);

  if (st.robe) {
    Rb(1.2, 8.2, 5.6, 5.3, st.topShade);
    Rb(1.0, 12.8, 6.0, 1.2, st.accent);
  }
  if (st.pack && !back) {
    Rb(0.5, 6.2, 1.1, 3.7, st.pack);
    Rb(6.4, 6.2, 1.1, 3.7, st.pack);
  }

  // Torso and arms.
  Rb(1.5, 5.9, 5.0, 4.8, st.top);
  Rb(1.2, 6.1, 1.2, 3.8, st.topShade);
  Rb(5.6, 6.1, 1.2, 3.8, st.topShade);
  Rb(1.2, 9.6, 1.2, 1.1, st.skin);
  Rb(5.6, 9.6, 1.2, 1.1, st.skin);
  Rb(2.0, 7.8, 4.0, 0.7, st.accent);
  if (st.robe) {
    Rb(3.6, 6.0, 0.8, 4.4, st.accent);
  }

  if (back) {
    // Backpack on the back.
    if (st.pack) {
      Rb(1.9, 6.3, 4.1, 3.7, st.pack);
      Rb(2.2, 7.3, 3.5, 0.8, st.topShade);
      Rb(2.6, 6.0, 2.7, 0.7, st.accent);
    }
    // Hair covers the back of the head.
    Rb(2.0, 2.7, 4.0, 3.8, st.hair);
    Rb(2.2, 5.6, 3.6, 0.9, st.hairShade);
    if (st.longHair) {
      Rb(1.7, 4.4, 4.6, 2.6, st.hairShade);
      Rb(2.1, 5.0, 3.8, 2.0, st.hair);
    }
  } else {
    // Face.
    Rb(2.0, 2.9, 4.0, 3.6, st.skin);
    Rb(2.1, 5.7, 3.8, 0.6, '#d99b6c');
    // Eyes and cheeks.
    Rb(2.3, 4.1, 0.8, 1.0, '#2a1a2e');
    Rb(4.9, 4.1, 0.8, 1.0, '#2a1a2e');
    Rb(2.4, 4.1, 0.3, 0.3, '#fffaf0');
    Rb(5.0, 4.1, 0.3, 0.3, '#fffaf0');
    Rb(1.7, 5.0, 0.7, 0.6, '#f2a48f');
    Rb(5.6, 5.0, 0.7, 0.6, '#f2a48f');
    // Hair fringe / sideburns.
    Rb(1.7, 2.7, 1.0, 2.0, st.hair);
    Rb(5.3, 2.7, 1.0, 2.0, st.hair);
    Rb(2.2, 2.7, 3.6, 0.8, st.hairShade);
  }

  if (st.beard) {
    Rb(2.1, 5.2, 3.8, 1.8, st.hair);
    Rb(2.8, 6.8, 2.4, 1.1, st.hair);
    if (!back) {
      Rb(2.9, 5.9, 2.2, 0.5, '#c78f86');
    }
  }

  // Hat or hair on top.
  if (st.hat) {
    Rb(1.9, 1.0, 4.2, 1.8, st.hat);
    Rb(1.1, 2.2, 5.8, 0.8, st.hat);
    Rb(1.9, 2.5, 4.9, 0.4, st.hatShade ?? '#2a1f3d');
    if (!back) {
      Rb(2.6, 2.0, 3.4, 0.5, st.hatBand ?? st.accent ?? '#ffd166');
      Rb(1.7, 1.5, 0.6, 0.7, st.hatShade ?? '#2a1f3d');
    } else {
      Rb(2.4, 2.0, 3.5, 0.5, st.hatBand ?? st.accent ?? '#ffd166');
    }
  } else {
    Rb(1.8, 1.4, 4.4, 1.7, st.hair);
    Rb(1.6, 1.2, 1.0, 2.0, st.hair);
    Rb(5.4, 1.2, 1.0, 2.0, st.hair);
    Rb(2.0, 2.7, 4.0, 0.6, st.hairShade);
  }
  if (st.crown) {
    Rb(1.9, 0.2, 4.3, 1.0, st.crown);
    Rb(1.9, -0.5, 0.9, 1.0, st.crown);
    Rb(3.5, -0.8, 1.1, 1.3, st.crown);
    Rb(5.3, -0.5, 0.9, 1.0, st.crown);
    Rb(3.1, 0.4, 0.8, 0.6, '#ff6b6b');
  }

  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* OVERWORLD PIXEL SPRITES (GBA scale)                                 */
/* ------------------------------------------------------------------ */

/** Mix a #rrggbb colour toward black (t > 0) or white (t < 0). */
function tone(hex: string, t: number): string {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const num = parseInt(full, 16);
  const f = (v: number): number => Math.max(0, Math.min(255, Math.round(t >= 0 ? v * (1 - t) : v + (255 - v) * -t)));
  return `rgb(${f((num >> 16) & 255)},${f((num >> 8) & 255)},${f(num & 255)})`;
}

/**
 * Overworld person at native GBA scale: one canvas unit = one pixel.
 * The sprite is 16 px wide and 23 px tall (rows 0..22); its feet rest on the
 * bottom edge of the 16x16 metatile at (tileX, tileY). Rows 0..6 overlap the
 * cell above, like the handheld games.
 */
export function drawWorldPerson(
  ctx: CanvasRenderingContext2D,
  tileX: number,
  tileY: number,
  dir: 'up' | 'down' | 'left' | 'right',
  frame: number,
  look: string,
  opts: { moving?: boolean } = {},
): void {
  const sheet = personSheet(look);
  if (sheet) {
    // FireRed sheets put the feet on the line y, so pass the bottom edge of the tile.
    drawPersonSheet(ctx, sheet, tileX, tileY + 16, dir, frame, Boolean(opts.moving));
    return;
  }
  const st = PERSON_STYLES[look] ?? PERSON_STYLES.player;
  const moving = Boolean(opts.moving) && frame !== 0;
  const f = moving ? frame : 0;
  const x0 = Math.round(tileX);
  const y0 = Math.round(tileY);
  const sk = st.skin;
  const skd = tone(st.skin, 0.16);
  const hr = st.hair;
  const hrd = st.hairShade;
  const hasHat = Boolean(st.hat);
  const ht = st.hat ?? hr;
  const hts = st.hatShade ?? hrd;
  const htb = st.hatBand ?? st.accent;
  const tp = st.top;
  const tps = st.topShade;
  const ac = st.accent;
  const pt = st.pants;
  const pts = st.pantsShade;
  const sh = st.shoes;
  const pk = st.pack ?? '#e8b347';
  const pkl = tone(pk, -0.22);
  const pkd = tone(pk, 0.25);
  const eye = '#2a1a2e';

  ctx.save();
  if (dir === 'right') {
    ctx.translate(x0 + 16, y0 - 7);
    ctx.scale(-1, 1);
  } else {
    ctx.translate(x0, y0 - 7);
  }
  const P = (col: number, row: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(col, row, w, h);
  };

  // Shadow under the feet (cell rows 14-15).
  P(3, 22, 10, 1, 'rgba(20, 20, 44, 0.26)');
  P(5, 21, 6, 1, 'rgba(20, 20, 44, 0.16)');

  if (dir === 'left' || dir === 'right') {
    drawSidePerson();
  } else if (dir === 'up') {
    drawBackPerson();
  } else {
    drawFrontPerson();
  }

  function drawFrontPerson(): void {
    // Legs and shoes (one foot lifts while walking).
    const leftLift = f === 1 ? 2 : 0;
    const rightLift = f === 2 ? 2 : 0;
    if (st.robe) {
      P(3, 17, 10, 5, tp);
      P(3, 17, 1, 5, tps);
      P(12, 17, 1, 5, tps);
      P(3, 21, 10, 1, ac);
      P(4, 22, 3, 1, sh);
      P(9, 22, 3, 1, sh);
      P(4, 21, 3, 1, tps);
      P(9, 21, 3, 1, tps);
    } else {
      P(4, 17, 3, 4 - leftLift, pt);
      P(4, 17, 1, 4 - leftLift, pts);
      P(3, 21 - leftLift, 4, 2, sh);
      P(9, 17, 3, 4 - rightLift, pts);
      P(11, 17, 1, 4 - rightLift, pt);
      P(9, 21 - rightLift, 4, 2, sh);
    }

    // Torso.
    P(4, 12, 8, 5, tp);
    P(4, 12, 1, 5, tps);
    P(11, 12, 1, 5, tps);
    P(5, 12, 6, 1, ac);
    P(4, 16, 8, 1, tps);
    if (st.robe) {
      P(5, 13, 2, 1, ac);
      P(9, 13, 2, 1, ac);
    }

    // Arms swing while walking.
    const la = f === 1 ? 1 : f === 2 ? -1 : 0;
    const ra = -la;
    P(2, 12, 2, Math.max(2, 4 + la), tp);
    P(2, 16 + la, 2, 1, tps);
    P(2, 17 + la, 2, 2, sk);
    P(12, 12, 2, Math.max(2, 4 + ra), tp);
    P(12, 16 + ra, 2, 1, tps);
    P(12, 17 + ra, 2, 2, sk);

    // Backpack straps.
    if (st.pack) {
      P(5, 12, 1, 4, pk);
      P(10, 12, 1, 4, pk);
      P(5, 12, 1, 1, pkl);
    }

    // Head.
    P(4, 5, 8, 6, sk);
    P(4, 10, 8, 1, skd);
    P(3, 6, 1, 4, hr);
    P(12, 6, 1, 4, hr);
    if (st.longHair) {
      P(2, 7, 2, 7, hr);
      P(12, 7, 2, 7, hr);
      P(2, 13, 2, 1, hrd);
      P(12, 13, 2, 1, hrd);
    }
    P(5, 8, 1, 2, eye);
    P(10, 8, 1, 2, eye);
    P(4, 9, 1, 1, tone(sk, -0.16));
    P(11, 9, 1, 1, tone(sk, -0.16));
    if (st.beard) {
      P(4, 10, 8, 2, hr);
      P(5, 12, 6, 1, hr);
      P(6, 13, 4, 1, hrd);
    }

    // Hat or hair.
    if (hasHat) {
      P(4, 0, 8, 3, ht);
      P(5, 0, 3, 1, tone(ht, -0.25));
      P(10, 1, 2, 2, hts);
      P(4, 3, 8, 1, htb);
      P(3, 4, 10, 1, hts);
      P(4, 5, 2, 1, hts);
      P(10, 5, 2, 1, hts);
    } else {
      P(4, 1, 8, 3, hr);
      P(3, 3, 10, 2, hr);
      P(5, 1, 3, 1, tone(hr, -0.25));
      P(4, 5, 2, 1, hr);
      P(10, 5, 2, 1, hr);
      P(3, 5, 1, 1, hrd);
      P(12, 5, 1, 1, hrd);
    }
    if (st.crown) {
      P(4, 0, 8, 1, st.crown);
      P(4, 1, 2, 1, st.crown);
      P(10, 1, 2, 1, st.crown);
      P(5, 0, 1, 1, '#fff3c2');
      P(9, 0, 1, 1, '#fff3c2');
      P(7, 1, 2, 1, st.crown);
    }
  }

  function drawBackPerson(): void {
    const leftLift = f === 1 ? 2 : 0;
    const rightLift = f === 2 ? 2 : 0;
    if (st.robe) {
      P(3, 17, 10, 5, tp);
      P(3, 17, 1, 5, tps);
      P(12, 17, 1, 5, tps);
      P(3, 21, 10, 1, ac);
      P(4, 22, 3, 1, sh);
      P(9, 22, 3, 1, sh);
      P(4, 21, 3, 1, tps);
      P(9, 21, 3, 1, tps);
    } else {
      P(4, 17, 3, 4 - leftLift, pt);
      P(4, 17, 1, 4 - leftLift, pts);
      P(3, 21 - leftLift, 4, 2, sh);
      P(9, 17, 3, 4 - rightLift, pts);
      P(11, 17, 1, 4 - rightLift, pt);
      P(9, 21 - rightLift, 4, 2, sh);
    }

    // Torso and arms (swing in the opposite phase from the front view).
    P(4, 12, 8, 5, tp);
    P(4, 12, 1, 5, tps);
    P(11, 12, 1, 5, tps);
    P(4, 16, 8, 1, tps);
    const la = f === 2 ? 1 : f === 1 ? -1 : 0;
    const ra = -la;
    P(2, 12, 2, Math.max(2, 4 + la), tp);
    P(2, 16 + la, 2, 1, tps);
    P(2, 17 + la, 2, 2, sk);
    P(12, 12, 2, Math.max(2, 4 + ra), tp);
    P(12, 16 + ra, 2, 1, tps);
    P(12, 17 + ra, 2, 2, sk);

    // Backpack covers the back.
    if (st.pack) {
      P(3, 11, 10, 6, pk);
      P(3, 11, 10, 1, pkl);
      P(3, 16, 10, 1, pkd);
      P(5, 13, 6, 2, pkd);
      P(4, 12, 1, 4, pkd);
    } else {
      P(5, 12, 6, 1, ac);
      P(8, 13, 1, 4, tps);
      if (st.robe) P(7, 13, 2, 4, ac);
    }

    // Back of the head.
    P(4, 5, 8, 6, hr);
    P(4, 10, 8, 1, hrd);
    P(3, 6, 1, 4, hr);
    P(12, 6, 1, 4, hr);
    P(5, 5, 3, 1, tone(hr, -0.2));
    if (st.longHair) {
      P(3, 8, 10, 5, hr);
      P(3, 12, 10, 1, hrd);
      P(5, 9, 2, 2, tone(hr, -0.18));
    }
    if (hasHat) {
      P(4, 0, 8, 3, ht);
      P(5, 0, 3, 1, tone(ht, -0.25));
      P(10, 1, 2, 2, hts);
      P(4, 3, 8, 1, htb);
      P(3, 4, 10, 1, hts);
      P(4, 5, 8, 1, hr);
      P(4, 6, 1, 3, hr);
      P(11, 6, 1, 3, hr);
    } else {
      P(4, 1, 8, 4, hr);
      P(3, 3, 10, 3, hr);
      P(5, 1, 3, 1, tone(hr, -0.25));
      P(4, 6, 8, 1, hrd);
      P(3, 6, 1, 3, hr);
      P(12, 6, 1, 3, hr);
    }
    if (st.crown) {
      P(4, 0, 8, 1, st.crown);
      P(4, 1, 2, 1, st.crown);
      P(10, 1, 2, 1, st.crown);
      P(5, 0, 1, 1, '#fff3c2');
      P(9, 0, 1, 1, '#fff3c2');
      P(7, 1, 2, 1, st.crown);
    }
  }

  function drawSidePerson(): void {
    // Facing left. The right-facing sprite is mirrored by the transform above.
    const frontDx = f === 1 ? -1 : 0;
    const backDx = f === 1 ? 1 : f === 2 ? -1 : 0;
    const frontLift = f === 2 ? 1 : 0;
    const backLift = f === 1 ? 1 : 0;
    if (st.robe) {
      P(4, 17, 8, 5, tp);
      P(8, 18, 4, 4, tps);
      P(4, 21, 8, 1, ac);
      P(4 + frontDx, 22 - frontLift, 4, 1 + frontLift, sh);
      P(8 + backDx, 22 - backLift, 4, 1 + backLift, sh);
    } else {
      P(8 + backDx, 17, 3, 4 - backLift, pts);
      P(8 + backDx, 21 - backLift, 4, 2, tone(sh, 0.2));
      P(4 + frontDx, 17, 3, 4 - frontLift, pt);
      P(4 + frontDx, 17, 1, 4 - frontLift, pts);
      P(3 + frontDx, 21 - frontLift, 4, 2, sh);
    }

    // Backpack behind the torso.
    if (st.pack) {
      P(9, 11, 4, 6, pk);
      P(9, 11, 4, 1, pkl);
      P(11, 12, 2, 4, pkd);
    }

    // Torso.
    P(5, 12, 5, 5, tp);
    P(5, 12, 5, 1, ac);
    P(9, 12, 1, 5, tps);
    P(5, 16, 5, 1, tps);
    if (st.robe) P(5, 13, 1, 4, ac);
    const armDx = f === 1 ? 1 : f === 2 ? -1 : 0;
    P(6 + armDx, 13, 2, 4, tps);
    P(6 + armDx, 17, 2, 2, sk);

    // Head in profile.
    P(3, 5, 6, 6, sk);
    P(3, 10, 6, 1, skd);
    P(8, 5, 3, 5, hr);
    P(8, 10, 3, 1, hrd);
    P(4, 8, 1, 2, eye);
    P(2, 8, 1, 2, sk);
    P(3, 9, 1, 1, tone(sk, -0.12));
    if (st.longHair) {
      P(9, 8, 3, 6, hr);
      P(9, 13, 3, 1, hrd);
      P(10, 9, 1, 2, tone(hr, -0.18));
    }
    if (st.beard) {
      P(3, 10, 4, 2, hr);
      P(4, 12, 3, 1, hr);
    }
    if (hasHat) {
      P(5, 0, 5, 3, ht);
      P(6, 0, 3, 1, tone(ht, -0.25));
      P(8, 1, 2, 2, hts);
      P(5, 3, 5, 1, htb);
      P(2, 4, 9, 1, hts);
      P(4, 5, 5, 1, hts);
      P(8, 5, 3, 1, hr);
    } else {
      P(4, 1, 6, 3, hr);
      P(3, 3, 8, 2, hr);
      P(5, 1, 3, 1, tone(hr, -0.25));
      P(8, 4, 4, 4, hr);
      P(3, 5, 2, 1, hr);
    }
    if (st.crown) {
      P(5, 0, 5, 1, st.crown);
      P(5, 1, 2, 1, st.crown);
      P(6, 0, 1, 1, '#fff3c2');
    }
  }

  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* PIKACHU FOLLOWER (overworld walking sprite)                          */
/* ------------------------------------------------------------------ */

/**
 * Pikachu walks behind Ash, Ash Gray style. FireRed has no overworld walking
 * frames for Pikachu, so the sprite is drawn here in the FireRed overworld
 * style: 16 px wide, 20 px tall (rows 0..19), feet on the bottom of the tile,
 * four directions, and three frames: standing pose plus two walk steps.
 * Each frame is pixel art: rows of 16 characters, '.' = clear.
 */
const PIKA_COL: Record<string, string> = {
  k: '#2a1c14', // outline
  y: '#f8d030', // yellow body
  Y: '#fce88a', // light yellow
  o: '#d9a21b', // yellow shade
  b: '#9a6428', // brown tail base and back stripes
  B: '#3a2814', // ear tips
  r: '#e8482c', // red cheeks
  w: '#ffffff', // eye shine
};

// Front view (down). Rows 0..16 are shared; rows 17..19 are the feet.
const PIKA_DOWN_TOP = [
  '..kk........kk..',
  '.kBBk......kBBk.',
  '.kByk......kyBk.',
  '..kyyk....kyyk..',
  '..kyyykkkkyyyk..',
  '.kyyyyyyyyyyyyk.',
  '.kyywkyyyywkyyk.',
  '.kyykkyyyykkyyk.',
  '.krryyyyyyyyrrk.',
  '.krryyykkyyyrrk.',
  '..kyyyyyyyyyyk..',
  '..kyyyyyyyyyyk..',
  '...kyyyyyyyyk...',
  '...kyyyyyyyyk...',
  '...koyyyyyyok...',
  '...kyyyyyyyyk...',
  '...kkyyyyyykk...',
];

// Back view (up): no face, two brown stripes across the back.
const PIKA_UP_TOP = [
  '..kk........kk..',
  '.kBBk......kBBk.',
  '.kByk......kyBk.',
  '..kyyk....kyyk..',
  '..kyyykkkkyyyk..',
  '.kyyyyyyyyyyyyk.',
  '.kyyyyyyyyyyyyk.',
  '.kyyyyyyyyyyyyk.',
  '.koyyyyyyyyyyok.',
  '.koyyyyyyyyyyok.',
  '..kyyyyyyyyyyk..',
  '...kyyyyyyyyk...',
  '...kybbbbbbyk...',
  '...kyyyyyyyyk...',
  '...kybbbbbbyk...',
  '...kyyyyyyyyk...',
  '...kkyyyyyykk...',
];

// Side view (left; the right view is this one mirrored). Rows 0..16 are shared.
const PIKA_LEFT_TOP = [
  '.......kk.......',
  '......kBBk.kk...',
  '......kBBkkBBk..',
  '.....kbyykkbyk..',
  '....kyyyyyyyk...',
  '...kyyyyyyyyk...',
  '..kywkyyyyyyk...',
  '..kykkyyyyyyk...',
  '.krryyyyyyyyk...',
  '.krryyyyyyyyk...',
  '..kyyyyyyyyyk...',
  '...kyyyyyyyk....',
  '...kyyyyyyyk....',
  '...kyyyyyyyk....',
  '...koyyyyyok....',
  '...kyyyyyyyk....',
  '...kkyyyyykk....',
];

// Feet for the standing pose (0) and the two walk steps (1, 2).
const PIKA_FEET_FRONT: string[][] = [
  ['...kyyk..kyyk...', '..kyyyk..kyyyk..', '..kkkkk..kkkkk..'],
  ['...kyyk..kyyyk..', '...kkkk..kyyyk..', '.........kkkkk..'],
  ['..kyyyk..kyyk...', '..kyyyk..kkkk...', '..kkkkk.........'],
];
const PIKA_FEET_SIDE: string[][] = [
  ['...kyyk.kyyk....', '..kyyyk.kyyyk...', '..kkkkk.kkkkk...'],
  ['..kyyyk..kyyk...', '..kyyyk..kkkk...', '..kkkkk.........'],
  ['...kyyk..kyyyk..', '...kkkk..kyyyk..', '.........kkkkk..'],
];

// Zigzag tail (lightning-bolt shape) drawn over the back and side views.
const PIKA_TAIL = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '............kkk.',
  '...........kyyyk',
  '...........kyyyk',
  '..........kyyyk.',
  '..........kyyyk.',
  '.........kyyyk..',
  '.........kyyk...',
  '..........kkk...',
  '..........kbk...',
  '.........kbbbk..',
  '.........kbbbk..',
  '................',
  '................',
  '................',
];

const pikaFrameSet = (top: string[], feet: string[][], tail: boolean): string[][] =>
  feet.map((legs) => {
    const rows = [...top, ...legs];
    if (!tail) return rows;
    return rows.map((row, r) => {
      const t = PIKA_TAIL[r] ?? '';
      let out = '';
      for (let c = 0; c < 16; c += 1) {
        const tc = t[c] ?? '.';
        out += tc !== '.' ? tc : row[c] ?? '.';
      }
      return out;
    });
  });

const PIKA_FRAMES: Record<'down' | 'up' | 'left', string[][]> = {
  down: pikaFrameSet(PIKA_DOWN_TOP, PIKA_FEET_FRONT, false),
  up: pikaFrameSet(PIKA_UP_TOP, PIKA_FEET_FRONT, true),
  left: pikaFrameSet(PIKA_LEFT_TOP, PIKA_FEET_SIDE, true),
};

/**
 * Draws the following Pikachu at native GBA scale with its feet on the bottom
 * edge of the 16x16 tile at (tileX, tileY). `frame` is 0 (standing), 1 or 2
 * (the two walk steps). `lift` raises the sprite while it hops a ledge; the
 * shadow stays on the ground.
 */
export function drawWorldPikachu(
  ctx: CanvasRenderingContext2D,
  tileX: number,
  tileY: number,
  dir: 'up' | 'down' | 'left' | 'right',
  frame: number,
  opts: { lift?: number } = {},
): void {
  const x0 = Math.round(tileX);
  const y0 = Math.round(tileY);
  const lift = Math.round(opts.lift ?? 0);
  const art = (dir === 'right' ? PIKA_FRAMES.left : PIKA_FRAMES[dir])[Math.max(0, Math.min(2, frame))] ?? PIKA_FRAMES.down[0];

  // Soft shadow on the tile floor.
  ctx.fillStyle = 'rgba(20, 20, 44, 0.24)';
  ctx.fillRect(x0 + 3, y0 + 15, 10, 1);
  ctx.fillRect(x0 + 5, y0 + 16, 6, 1);

  ctx.save();
  if (dir === 'right') {
    ctx.translate(x0 + 16, 0);
    ctx.scale(-1, 1);
  } else {
    ctx.translate(x0, 0);
  }
  const oy = y0 - 4 - lift;
  for (let r = 0; r < art.length; r += 1) {
    const row = art[r];
    let c = 0;
    while (c < row.length) {
      const ch = row[c];
      if (ch === '.') {
        c += 1;
        continue;
      }
      const col = PIKA_COL[ch];
      let run = 1;
      while (c + run < row.length && row[c + run] === ch) run += 1;
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(c, oy + r, run, 1);
      }
      c += run;
    }
  }
  ctx.restore();
}
