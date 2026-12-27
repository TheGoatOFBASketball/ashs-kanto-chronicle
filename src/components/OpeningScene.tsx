import { useEffect, useRef, useState } from 'react';
import { drawCreature, drawPokeball } from '../game/pixels';
import { hash } from '../game/tiles';
import type { AudioEngine } from '../game/audio';
import {
  drawGrid, GENGAR_BACK, GENGAR_FRONT, NIDORAN_F, NIDORINO, NIDORINO_CRY, OAK,
} from './openingArt';

interface Props {
  audio: AudioEngine;
  /** Called when the opening ends or the player skips it. */
  onFinish: () => void;
}

/* ------------------------------------------------------------------ */
/* Script                                                              */
/* ------------------------------------------------------------------ */

type PageStage = 'pikachu' | 'oak';

interface Page {
  stage: PageStage;
  text: string;
}

/**
 * FireRed-style new-game opening.
 * First the Gengar vs. Nidorino intro film (src/intro.c), then the Pikachu
 * guide and Professor Oak's speech (data/text/new_game_intro.inc,
 * src/oak_speech.c). Oak's last line hands over to the trainer setup panel,
 * which takes the player's name like FireRed's naming screen.
 */
const PAGES: Page[] = [
  /* Pikachu intro (gPikachuIntro_Text_Page1..3, one page per paragraph). */
  { stage: 'pikachu', text: 'In the world which you are about to enter, you will embark on a grand adventure with you as the hero.' },
  { stage: 'pikachu', text: 'Speak to people and check things wherever you go, be it towns, roads, or caves. Gather information and hints from every source.' },
  { stage: 'pikachu', text: 'New paths will open to you by helping people in need, overcoming challenges, and solving mysteries.' },
  { stage: 'pikachu', text: 'At times, you will be challenged by others and attacked by wild creatures. Be brave and keep pushing on.' },
  { stage: 'pikachu', text: 'Through your adventure, we hope that you will interact with all sorts of people and achieve personal growth. That is our biggest objective.' },
  { stage: 'pikachu', text: 'Press the Z Button, and let your adventure begin!' },

  /* Professor Oak's speech (gOakSpeech_Text_*, one page per FireRed text break). */
  { stage: 'oak', text: 'Hello, there!\nGlad to meet you!' },
  { stage: 'oak', text: 'Welcome to the world of Pokémon!' },
  { stage: 'oak', text: 'My name is Oak.' },
  { stage: 'oak', text: 'People affectionately refer to me as the Pokémon Professor.' },
  { stage: 'oak', text: 'This world…' },
  { stage: 'oak', text: '…is inhabited far and wide by creatures called Pokémon.' },
  { stage: 'oak', text: 'For some people, Pokémon are pets.\nOthers use them for battling.' },
  { stage: 'oak', text: 'As for myself…' },
  { stage: 'oak', text: 'I study Pokémon as a profession.' },
  { stage: 'oak', text: 'But first, tell me a little about yourself.' },
  { stage: 'oak', text: "Let's begin with your name.\nWhat is it?" },
];

const OAK_START = PAGES.findIndex((p) => p.stage === 'oak');

const FILM_CAPTIONS = [
  'Deep in the forest, two Pokémon are about to meet… Click or press Z, Enter or Space to skip the film.',
  'Gengar vs. Nidorino! The battle begins… Click or press Z, Enter or Space to skip the film.',
];

/* ------------------------------------------------------------------ */
/* Film timing (seconds; 60 fps beats from src/intro.c)                */
/* ------------------------------------------------------------------ */

const TAU = Math.PI * 2;
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v: number): number => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const easeOut = (v: number): number => {
  const t = clamp01(v);
  return 1 - (1 - t) * (1 - t);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const seg = (v: number, from: number, to: number): number => clamp01((v - from) / (to - from));

const S1_END = 1.05; // Scene 1: close-up of grass, zoom into the forest
const S2_END = 3.55; // Scene 2: forest pan, then Gengar and Nidorino close-up
const FIGHT_T0 = S2_END;

/* Scene 3 beats, relative to FIGHT_T0. */
const F = {
  enter: 0.95, // Nidorino slides in, Gengar bounces into view
  cry: 1.40, // Nidorino crouches, then cries
  gAtk: 2.65, // Gengar winds up, swipes, and lands the hit at 3.15
  hit: 3.15,
  recoilEnd: 4.15,
  hop1: 4.55, // two short hops back before the attack
  hop2: 4.90,
  leap: 5.55, // shake, wind up, then jump at Gengar
  impact: 6.25,
  white: 6.95, // fade to white
  zoom: 7.25, // both zoom in on white
  black: 8.15, // fade to black
  end: 9.0,
};
const FILM_LEN = FIGHT_T0 + F.end;

const FILM_CUES: Array<{ t: number; play: (a: AudioEngine) => void }> = [
  { t: FIGHT_T0 + F.cry + 0.13, play: (a) => a.cry() },
  { t: FIGHT_T0 + F.hit, play: (a) => a.hit(true) },
  { t: FIGHT_T0 + F.leap + 0.32, play: (a) => a.orbThrow() },
  { t: FIGHT_T0 + F.impact, play: (a) => a.hit(true) },
];

/* ------------------------------------------------------------------ */
/* Canvas helpers                                                      */
/* ------------------------------------------------------------------ */

function band(ctx: CanvasRenderingContext2D, y0: number, y1: number, top: string, bottom: string): void {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, 480, y1 - y0);
}

function orb(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x - r), Math.round(y), Math.round(r * 2 + 1), 2);
  ctx.fillRect(Math.round(x), Math.round(y - r), 2, Math.round(r * 2 + 1));
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, alpha: number): void {
  const g = ctx.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** One tapered grass blade built from short pixel steps. */
function blade(ctx: CanvasRenderingContext2D, x: number, baseY: number, h: number, bend: number, color: string, width = 4): void {
  ctx.fillStyle = color;
  const step = 3;
  const steps = Math.max(1, Math.round(h / step));
  for (let i = 0; i < steps; i += 1) {
    const p = i / steps;
    const bx = x + bend * p * p * 12;
    const w = Math.max(1, Math.round(width - (width - 1) * p));
    ctx.fillRect(Math.round(bx - w / 2), Math.round(baseY - (i + 1) * (h / steps)), w, step + 1);
  }
}

/** Round leafy tree mass. */
function treeBlob(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.5, h * 0.5, 0, 0, TAU);
  ctx.ellipse(x - w * 0.28, y + h * 0.16, w * 0.34, h * 0.36, 0, 0, TAU);
  ctx.ellipse(x + w * 0.3, y + h * 0.12, w * 0.36, h * 0.34, 0, 0, TAU);
  ctx.fill();
  ctx.fillRect(Math.round(x - w * 0.42), Math.round(y), Math.round(w * 0.84), Math.round(h * 0.4));
}

function groundShadow(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, alpha = 0.24): void {
  ctx.fillStyle = `rgba(12, 24, 34, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function whiteFade(ctx: CanvasRenderingContext2D, alpha: number): void {
  if (alpha <= 0) return;
  ctx.fillStyle = `rgba(248, 252, 250, ${clamp01(alpha).toFixed(3)})`;
  ctx.fillRect(0, 0, 480, 320);
}

/* ------------------------------------------------------------------ */
/* Film: Scene 1 — close-up of tall grass (intro.c Scene 1)            */
/* ------------------------------------------------------------------ */

function drawGrassFilm(ctx: CanvasRenderingContext2D, s: number): void {
  const zoom = ease(seg(s, 0.62, 1.0));
  ctx.save();
  ctx.translate(240, 170);
  ctx.scale(1 + zoom * 0.45, 1 + zoom * 0.45);
  ctx.translate(-240, -170 + zoom * 70);

  // Daylight showing through the dark forest behind the grass.
  band(ctx, 0, 320, '#a9c6de', '#dceef2');

  // Dark trunks and branches.
  ctx.fillStyle = '#1c2a58';
  const trunks: Array<[number, number]> = [[24, 34], [128, 24], [298, 30], [400, 38], [462, 20]];
  for (let i = 0; i < trunks.length; i += 1) {
    const [tx, tw] = trunks[i];
    ctx.fillRect(tx, 0, tw, 236);
    ctx.fillRect(tx - 8, 222, tw + 16, 16);
    ctx.fillRect(tx + tw * 0.5, 28 + i * 16, tw * 1.8, 8);
  }
  // Canopy across the top, with a bush line closing off the sky below it.
  treeBlob(ctx, 20, 6, 96, 58, '#1c2a58');
  treeBlob(ctx, 118, 10, 104, 64, '#1c2a58');
  treeBlob(ctx, 212, 2, 112, 60, '#1c2a58');
  treeBlob(ctx, 308, 12, 112, 62, '#1c2a58');
  treeBlob(ctx, 404, 4, 104, 58, '#1c2a58');
  treeBlob(ctx, 478, 16, 70, 60, '#1c2a58');
  treeBlob(ctx, 60, 150, 128, 92, '#1c2a58');
  treeBlob(ctx, 190, 164, 118, 84, '#1c2a58');
  treeBlob(ctx, 318, 150, 132, 96, '#1c2a58');
  treeBlob(ctx, 438, 166, 126, 90, '#1c2a58');
  // Dark base under the grass.
  band(ctx, 172, 320, '#1f5e40', '#2a7a4a');

  // Three animation frames cycling every 0.1 s (6 frames in intro.c).
  const frame = Math.floor(s / 0.1) % 3;
  const sway = [-1, 0, 1][frame];
  const rows: Array<[number, number, number, string, number]> = [
    [30, 192, 334, '#22633f', 3],
    [28, 160, 340, '#2c834c', 11],
    [26, 132, 346, '#339a56', 19],
    [22, 106, 352, '#46b566', 27],
    [20, 82, 360, '#63d078', 35],
    [16, 58, 366, '#8ee590', 43],
    [10, 36, 370, '#b8f2a0', 51],
  ];
  for (const [count, height, baseY, color, seed] of rows) {
    for (let i = 0; i < count; i += 1) {
      const x = (i + 0.5) * (492 / count) + ((hash(i, seed, 5) % 30) - 15);
      const h = height * (0.74 + (hash(i, seed, 9) % 38) / 100);
      const bend = sway + ((hash(i, seed, 2) % 5) - 2) * 0.7;
      blade(ctx, x, baseY, h, bend, color, 7);
    }
  }
  ctx.restore();

  // Fade in from white, then fade back to white as the forest zooms in.
  whiteFade(ctx, Math.max(1 - clamp01(s / 0.26), seg(s, 0.84, 1.04)));
}

/* ------------------------------------------------------------------ */
/* Film: Scene 2 — wide forest pan, then close-up of the two Pokémon   */
/* ------------------------------------------------------------------ */

function drawForestWide(ctx: CanvasRenderingContext2D, p: number): void {
  band(ctx, 0, 320, '#b4e0d6', '#e8f6e8');
  glow(ctx, 240, 142, 210, '255, 250, 214', 0.9);

  // Far tree line, panned left.
  const offFar = p * 70;
  for (let i = 0; i < 11; i += 1) {
    const x = (((i * 56 - offFar) % 616) + 616) % 616 - 60;
    treeBlob(ctx, x, 160 - (i % 3) * 6, 82, 60, '#6aa890');
  }

  // Mid trees with trunks, panned left a little faster.
  const offMid = p * 118;
  for (let i = 0; i < 9; i += 1) {
    const x = (((i * 86 - offMid) % 700) + 700) % 700 - 110;
    const h = (i * 37) % 23;
    ctx.fillStyle = '#1f5a62';
    ctx.fillRect(Math.round(x - 7), 148 + h, 14, 92 - h);
    treeBlob(ctx, x, 118 + h - (i % 2) * 8, 112, 82, i % 2 ? '#2a6874' : '#235e6c');
  }

  // Grass field.
  ctx.fillStyle = '#3f9c6a';
  ctx.fillRect(0, 206, 480, 114);
  ctx.fillStyle = '#48aa76';
  ctx.fillRect(0, 206, 480, 10);
  const offGround = (p * 40) % 56;
  for (let i = 0; i < 12; i += 1) {
    const x = i * 56 - offGround;
    ctx.fillStyle = i % 2 === 0 ? '#398f61' : '#44a370';
    ctx.fillRect(Math.round(x), 232, 40, 5);
    ctx.fillRect(Math.round(x + 14), 268, 46, 5);
  }
  for (let i = 0; i < 26; i += 1) {
    const gx = (((hash(i, 11, 4) % 480) - offGround * 2) % 480 + 480) % 480;
    const gy = 224 + (hash(i, 17, 8) % 84);
    ctx.fillStyle = '#2f8256';
    ctx.fillRect(gx, gy, 2, 6);
    ctx.fillRect(gx + 3, gy + 2, 3, 2);
  }
  for (let i = 0; i < 9; i += 1) {
    const fx = 20 + (hash(i, 41, 2) % 440);
    const fy = 240 + (hash(i, 53, 7) % 64);
    ctx.fillStyle = ['#ffd166', '#ff9bb6', '#fff4e2'][i % 3];
    ctx.fillRect(fx, fy, 4, 4);
  }

  // Gengar (left) and Nidorino (right) face each other on the path.
  groundShadow(ctx, 150, 268, 46, 10);
  groundShadow(ctx, 328, 270, 50, 10);
  drawGrid(ctx, GENGAR_BACK, 150, 266, 3.9);
  drawGrid(ctx, NIDORINO, 328, 268, 3.7);

  // Foreground plants drifting right.
  const offFg = p * 150;
  for (let i = 0; i < 7; i += 1) {
    const x = (((i * 108 + offFg) % 760) + 760) % 760 - 150;
    for (let k = 0; k < 5; k += 1) {
      blade(ctx, x + k * 9, 326, 66 - k * 8, (k - 2) * 0.8, k % 2 ? '#1c5a56' : '#236b60');
    }
  }
}

function drawForestClose(ctx: CanvasRenderingContext2D, p: number): void {
  band(ctx, 0, 320, '#20606a', '#163f4a');
  glow(ctx, 250, 148, 220, '190, 244, 216', 0.42);

  // Far trunks and canopy.
  ctx.fillStyle = '#143840';
  for (const [tx, tw] of [[26, 36], [120, 24], [252, 22], [360, 30], [446, 28]] as Array<[number, number]>) {
    ctx.fillRect(tx, 0, tw, 320);
  }
  treeBlob(ctx, 56, 28, 190, 104, '#1b4c54');
  treeBlob(ctx, 424, 24, 200, 112, '#1b4c54');
  treeBlob(ctx, 250, -8, 250, 92, '#173f4b');

  // Dark forest floor.
  ctx.fillStyle = '#12363a';
  ctx.fillRect(0, 252, 480, 68);
  for (let i = 0; i < 16; i += 1) {
    const gx = hash(i, 21, 3) % 480;
    const gy = 258 + (hash(i, 27, 5) % 54);
    blade(ctx, gx, gy + 14, 26, (i % 5) - 2, i % 2 ? '#173f43' : '#1b4a4c');
  }

  // Gengar pans up, Nidorino pans down (Scene2_Task_PanMons).
  groundShadow(ctx, 128, 316, 112, 18, 0.3);
  drawGrid(ctx, GENGAR_FRONT, 126, 356 - p * 16, 10.6);
  drawGrid(ctx, NIDORINO, 356, 334 + p * 16, 8.8);
}

function drawForestFilm(ctx: CanvasRenderingContext2D, s: number): void {
  if (s < 1.35) drawForestWide(ctx, clamp01((s - 0.35) / 1.0));
  else drawForestClose(ctx, clamp01((s - 1.35) / 1.0));
  whiteFade(ctx, Math.max(1 - clamp01(s / 0.35), seg(s, 2.32, 2.5)));
}

/* ------------------------------------------------------------------ */
/* Film: Scene 3 — Gengar vs. Nidorino (intro.c Scene 3)               */
/* ------------------------------------------------------------------ */

function drawSwipe(ctx: CanvasRenderingContext2D, strength: number): void {
  if (strength <= 0.12) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let k = 0; k < 3; k += 1) {
    const a = clamp01((strength - k * 0.18) / 0.7);
    if (a <= 0) continue;
    ctx.strokeStyle = `rgba(246, 250, 255, ${(a * 0.92).toFixed(3)})`;
    ctx.lineWidth = 5;
    const ax = 196 + k * 16 - strength * 12;
    const ay = 150 + k * 24;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(ax + 40, ay - 30 + k * 10, ax + 84, ay + 14 + k * 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFightFilm(ctx: CanvasRenderingContext2D, u: number): void {
  // After the fight: white screen, both Pokémon zoom in, then fade to black.
  if (u >= F.zoom) {
    ctx.fillStyle = '#f6fbf8';
    ctx.fillRect(0, 0, 480, 320);
    const z = ease(seg(u, F.zoom, F.black));
    ctx.save();
    ctx.strokeStyle = 'rgba(150, 184, 200, 0.4)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * TAU + 0.2;
      const r0 = 150 + z * 30;
      ctx.beginPath();
      ctx.moveTo(236 + Math.cos(a) * r0, 176 + Math.sin(a) * r0 * 0.7);
      ctx.lineTo(236 + Math.cos(a) * (r0 + 70), 176 + Math.sin(a) * (r0 + 70) * 0.7);
      ctx.stroke();
    }
    ctx.restore();
    drawGrid(ctx, GENGAR_FRONT, 196, 342, 11 + z * 5);
    drawGrid(ctx, NIDORINO, 398, 336, 6.2 + z * 3.2);
    const b = seg(u, F.black, F.black + 0.4);
    if (b > 0) {
      ctx.fillStyle = `rgba(6, 5, 15, ${b.toFixed(3)})`;
      ctx.fillRect(0, 0, 480, 320);
    }
    return;
  }

  /* Background: evening forest that scrolls fast during the entrance. */
  const pan = u < F.enter ? u * 240 : 240 * F.enter + (u - F.enter) * 13;
  band(ctx, 0, 320, '#2a6f6a', '#1c4a52');
  glow(ctx, 250, 128, 200, '218, 248, 220', 0.5);
  for (let i = 0; i < 10; i += 1) {
    const x = ((((i * 64 - pan * 0.55) % 640) + 640) % 640) - 70;
    treeBlob(ctx, x, 118 - (i % 3) * 8, 104, 82, '#1e585c');
  }
  ctx.fillStyle = '#154348';
  for (let i = 0; i < 8; i += 1) {
    const x = ((((i * 88 - pan) % 704) + 704) % 704) - 100;
    const th = 90 + (i % 3) * 16;
    ctx.fillRect(Math.round(x), 0, th > 95 ? 22 : 16, 240);
    ctx.fillRect(Math.round(x - 6), 0, 32, 14);
  }
  // Grass field.
  ctx.fillStyle = '#2f8a5c';
  ctx.fillRect(0, 226, 480, 94);
  ctx.fillStyle = '#379e66';
  ctx.fillRect(0, 226, 480, 9);
  for (let i = 0; i < 22; i += 1) {
    const x = ((((hash(i, 3, 1) % 520) - pan * 1.2) % 520) + 520) % 520 - 20;
    const y = 244 + (hash(i, 7, 2) % 68);
    ctx.fillStyle = i % 2 === 0 ? '#267a50' : '#3a9d64';
    ctx.fillRect(Math.round(x), y, 3, 8);
    ctx.fillRect(Math.round(x + 4), y + 3, 4, 3);
  }

  /* Gengar (back view, left). */
  const bounce = -Math.abs(Math.sin((u / 0.5) * Math.PI)) * 3;
  let gdx = 0;
  let gRise = 0;
  let swipe = 0;
  const ga = u - F.gAtk;
  if (ga >= 0 && ga <= 0.7) {
    if (ga < 0.25) {
      const p = ease(ga / 0.25);
      gdx = -16 * p;
      gRise = -8 * p;
    } else if (ga < 0.4) {
      gdx = -16;
      gRise = -8;
    } else if (ga < 0.52) {
      const p = ease((ga - 0.4) / 0.12);
      gdx = lerp(-16, 44, p);
      gRise = lerp(-8, 0, p);
      swipe = p;
    } else {
      const p = ease((ga - 0.52) / 0.18);
      gdx = lerp(44, 0, p);
      swipe = 1 - p;
    }
  }

  /* Nidorino (right, facing left). */
  const NX = 320;
  let ndx = 0;
  let ndy = 0;
  let nCrouch = 0;
  let nCry = false;
  let nTilt = 0;
  if (u < F.enter) {
    ndx = lerp(-430, 0, easeOut(u / F.enter));
    ndy = -Math.abs(Math.sin(u * 22)) * 9;
    nCrouch = 0.3 + Math.abs(Math.sin(u * 11)) * 0.5;
  } else if (u < F.cry) {
    nCrouch = 0.5 * (1 - seg(u, F.enter, F.enter + 0.25));
  } else if (u < F.hit) {
    const c = u - F.cry;
    if (c < 0.13) {
      nCrouch = 0.8;
    } else if (c < 0.95) {
      nCry = true;
      nCrouch = 0.8 * (1 - seg(c, 0.13, 0.24));
      ndy = -Math.abs(Math.sin((c - 0.13) * 12)) * 3;
      ndx = Math.sin(c * 60) * 1.2;
    }
  } else if (u < F.recoilEnd) {
    const r = u - F.hit;
    if (r < 0.32) {
      const p = r / 0.32;
      ndx = 64 * easeOut(p);
      ndy = -Math.sin(Math.PI * p) * 30;
      nTilt = 0.2 * Math.sin(Math.PI * p);
      nCry = true;
    } else if (r < 0.52) {
      ndx = 64 + 22 * ((r - 0.32) / 0.2);
      nCrouch = 0.8;
    } else if (r < 0.7) {
      ndx = 86;
      nCrouch = 0.8;
    } else {
      const p = ease((r - 0.7) / 0.3);
      ndx = 86 * (1 - p);
      ndy = -Math.sin(Math.PI * p) * 22;
    }
  } else if (u < F.leap) {
    if (u >= F.hop1) {
      const h1 = seg(u, F.hop1, F.hop1 + 0.24);
      ndx += 14 * easeOut(h1);
      if (h1 < 1) ndy = -Math.sin(Math.PI * h1) * 13;
      nCrouch = 0.6;
    }
    if (u >= F.hop2) {
      const h2 = seg(u, F.hop2, F.hop2 + 0.24);
      ndx += 14 * easeOut(h2);
      if (h2 < 1) ndy = -Math.sin(Math.PI * h2) * 13;
      nCrouch = 0.8;
    }
  } else if (u < F.impact) {
    if (u < F.leap + 0.2) {
      ndx = 28 + Math.sin(u * 90) * 2;
      nCrouch = 0.8;
    } else if (u < F.leap + 0.32) {
      ndx = 28;
      nCrouch = 1;
    } else {
      const p = seg(u, F.leap + 0.32, F.impact);
      ndx = lerp(28, -70, easeOut(p));
      ndy = -Math.sin(Math.PI * p) * 46;
      nTilt = -0.22 * Math.sin(Math.PI * p);
      nCry = true;
    }
  } else {
    // Knocked back to the right as Gengar looms in.
    const r = seg(u, F.impact, F.impact + 0.2);
    ndx = lerp(-70, 72, easeOut(r));
    ndy = -Math.sin(Math.PI * r) * 26;
    nCrouch = 0.6;
  }

  const nHeroX = NX + ndx;
  const nHeroY = 288 + ndy;
  groundShadow(ctx, nHeroX, 288 + Math.max(0, ndy) * 0.35, 50 - nCrouch * 6, 10, 0.22);
  groundShadow(ctx, 150 + gdx, 286 + gRise, 44, 9, 0.24);

  // Gengar's bouncing back (replaced by the looming face at the impact).
  if (u < F.impact) {
    drawGrid(ctx, GENGAR_BACK, 150 + gdx, 286 + bounce + gRise, 5.8, {
      sx: 1 + (gRise < -3 ? 0.04 : 0),
      sy: 1 - (gRise < -3 ? 0.05 : 0),
    });
    drawSwipe(ctx, swipe);
  }

  // Recoil dust while Nidorino slides on the ground.
  const slide = u - F.hit;
  if (slide > 0.32 && slide < 0.66) {
    const dp = (slide - 0.32) / 0.34;
    for (let i = 0; i < 3; i += 1) {
      const px = nHeroX - 34 - i * 20 - dp * 18;
      const py = 284 - (i % 2) * 5;
      orb(ctx, px, py, 9 + (i % 2) * 3, `rgba(240, 246, 232, ${(0.75 * (1 - dp)).toFixed(3)})`);
    }
  }

  // Nidorino.
  const nScale = 5.6;
  drawGrid(ctx, nCry ? NIDORINO_CRY : NIDORINO, nHeroX, nHeroY, nScale, {
    sx: 1 + nCrouch * 0.05,
    sy: 1 - nCrouch * 0.11,
    rotate: nTilt,
  });
  // Hit flash when Gengar's swipe lands.
  if (u >= F.hit && u < F.hit + 0.14) {
    const a = 1 - (u - F.hit) / 0.14;
    drawGrid(ctx, NIDORINO, nHeroX, nHeroY, nScale, {
      silhouette: `rgba(255, 255, 255, ${(a * 0.9).toFixed(3)})`,
    });
  }
  if (u >= F.hit && u < F.hit + 0.2) {
    const q = (u - F.hit) / 0.2;
    sparkle(ctx, nHeroX - 10, nHeroY - 62, 12 + q * 22, `rgba(255, 250, 200, ${(1 - q).toFixed(3)})`);
  }

  // Impact: Gengar looms in as its front face, then everything fades to white.
  if (u >= F.impact) {
    const lz = ease(seg(u, F.impact, F.white));
    glow(ctx, 206, 190, 190, '255, 240, 200', 0.35);
    drawGrid(ctx, GENGAR_FRONT, 206, 326, 8 + lz * 3.5, { alpha: clamp01((u - F.impact) / 0.12) });
    const q = (u - F.impact) / 0.24;
    if (q < 1) {
      ctx.strokeStyle = `rgba(255, 250, 214, ${(0.85 * (1 - q)).toFixed(3)})`;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(214, 222, 30 + q * 120, 0, TAU);
      ctx.stroke();
    }
  }
  whiteFade(ctx, seg(u, F.white, F.zoom));
}

function drawFilm(ctx: CanvasRenderingContext2D, t: number): void {
  if (t < S1_END) drawGrassFilm(ctx, t);
  else if (t < S2_END) drawForestFilm(ctx, t - S1_END);
  else drawFightFilm(ctx, t - FIGHT_T0);
}

/* ------------------------------------------------------------------ */
/* Page scenes: Pikachu guide and Professor Oak's speech               */
/* ------------------------------------------------------------------ */

function drawPikachuScene(ctx: CanvasRenderingContext2D, t: number, pageAge: number): void {
  // Cream paper with a blue frame and navy top band, echoing FireRed's new-game guide screen.
  ctx.fillStyle = '#e9e0c8';
  ctx.fillRect(0, 0, 480, 320);
  band(ctx, 0, 26, '#2a3568', '#1c2752');
  ctx.fillStyle = '#3c62b4';
  ctx.fillRect(0, 26, 480, 7);
  ctx.fillStyle = '#f4eedc';
  ctx.fillRect(0, 33, 480, 3);

  // Paper panel.
  ctx.fillStyle = '#eef6f4';
  ctx.fillRect(10, 46, 460, 262);
  ctx.strokeStyle = '#7db8d8';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 46, 460, 262);

  // Faint diagonal stripes and Poké Ball watermarks.
  ctx.save();
  ctx.beginPath();
  ctx.rect(14, 50, 452, 254);
  ctx.clip();
  ctx.fillStyle = '#e2efee';
  const scroll = (t * 7) % 28;
  for (let i = -4; i < 22; i += 1) {
    const x = i * 28 + scroll;
    ctx.beginPath();
    ctx.moveTo(x, 50);
    ctx.lineTo(x + 14, 50);
    ctx.lineTo(x - 146, 304);
    ctx.lineTo(x - 160, 304);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(150, 196, 214, 0.5)';
  ctx.fillStyle = 'rgba(150, 196, 214, 0.5)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i += 1) {
    const bx = 58 + ((i * 137) % 386);
    const by = 90 + ((i * 83) % 164);
    ctx.beginPath();
    ctx.arc(bx, by, 22, 0, TAU);
    ctx.stroke();
    ctx.fillRect(bx - 22, by - 3, 44, 6);
    ctx.beginPath();
    ctx.arc(bx, by, 8, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // Pikachu hops when the page changes, then breathes and twitches its cheeks.
  const hopIn = pageAge < 0.45 ? -Math.sin((pageAge / 0.45) * Math.PI) * 22 : 0;
  const idle = -Math.abs(Math.sin(t * 3.1)) * 5 - (t % 2.6 < 0.12 ? 3 : 0);
  const bob = hopIn + idle;
  groundShadow(ctx, 240, 294, 86 - bob * 0.7, 15, 0.16);
  drawCreature(ctx, 'pikachu', 240, 292 + bob, 12);
  const zap = Math.max(0, Math.sin(t * 4.2) - 0.72);
  if (zap > 0) {
    const a = Math.min(1, zap * 3).toFixed(3);
    sparkle(ctx, 264, 214 + bob, 7 + zap * 9, `rgba(255, 222, 96, ${a})`);
    sparkle(ctx, 316, 250 + bob, 5 + zap * 5, `rgba(255, 244, 170, ${a})`);
  }
  if (pageAge < 0.5) {
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU + pageAge * 2;
      const r = 86 + pageAge * 70;
      sparkle(ctx, 240 + Math.cos(a) * r, 208 + Math.sin(a) * r * 0.62, 5, `rgba(255, 214, 96, ${(1 - pageAge / 0.5).toFixed(3)})`);
    }
  }
}

function drawOakScene(ctx: CanvasRenderingContext2D, oakIdx: number, t: number, pageAge: number): void {
  // Mint-to-teal gradient from FireRed's Oak speech palette (bg_tiles.gbapal, palette 0).
  const g = ctx.createLinearGradient(0, 0, 0, 320);
  g.addColorStop(0, '#e0f0e8');
  g.addColorStop(0.42, '#b8d8d0');
  g.addColorStop(0.72, '#86b6ae');
  g.addColorStop(1, '#408888');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 480, 320);

  // Faint ring watermark behind Nidoran's spot.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(356, 196, 104, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(252, 190, 208, 12);

  // Platform and Professor Oak.
  ctx.fillStyle = 'rgba(28, 74, 72, 0.32)';
  ctx.beginPath();
  ctx.ellipse(150, 304, 108, 21, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2f7a72';
  ctx.beginPath();
  ctx.ellipse(150, 298, 104, 20, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e8d9a0';
  ctx.beginPath();
  ctx.ellipse(150, 294, 97, 17, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f6eec6';
  ctx.beginPath();
  ctx.ellipse(142, 288, 64, 10, 0, 0, TAU);
  ctx.fill();

  const greet = pageAge < 0.32 ? -Math.sin((pageAge / 0.32) * Math.PI) * 7 : 0;
  const bob = Math.sin(t * 1.7) * 1.8 + greet;
  groundShadow(ctx, 150, 282, 44 - bob, 6, 0.2);
  drawGrid(ctx, OAK, 150, 297 + bob, 3.9);

  // Nidoran♀ and its Poké Ball (oak_speech.c: out at "This world…", back at "But first…").
  const NX = 356;
  const NY = 292;
  const NS = 7.2;
  if (oakIdx === 4) {
    if (pageAge >= 0.12) {
      if (pageAge < 0.55) {
        const p = seg(pageAge, 0.12, 0.55);
        drawPokeball(ctx, NX, lerp(-26, 260, easeOut(p)), 17, (1 - p) * 0.4);
      } else {
        const q = seg(pageAge, 0.55, 0.98);
        if (q < 0.35) orb(ctx, NX, NY - 62, 26 + q * 100, `rgba(255, 255, 255, ${((1 - q / 0.35) * 0.9).toFixed(3)})`);
        if (q < 0.24) drawPokeball(ctx, NX, 260, 17, 0.5);
        const pop = easeOut(q);
        groundShadow(ctx, NX, NY, 48 * pop, 8 * pop, 0.22);
        drawGrid(ctx, NIDORAN_F, NX, NY + (1 - pop) * 14, NS * (0.25 + pop * 0.75));
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * TAU + q * 3;
          const r = 44 + q * 40;
          sparkle(ctx, NX + Math.cos(a) * r, NY - 52 + Math.sin(a) * r * 0.7, 5, `rgba(255, 250, 210, ${(1 - q).toFixed(3)})`);
        }
      }
    }
  } else if (oakIdx >= 5 && oakIdx <= 9) {
    if (oakIdx === 9) {
      // "But first…" — the ball pulls Nidoran back in.
      const q = seg(pageAge, 0.15, 0.62);
      if (q < 0.55) {
        const p = q / 0.55;
        drawGrid(ctx, NIDORAN_F, NX, NY - p * 42, NS * (1 - p * 0.82), { alpha: 1 - p * 0.55 });
      } else if (q < 0.95) {
        const a = 1 - (q - 0.55) / 0.4;
        orb(ctx, NX, 258, 34, `rgba(255, 255, 255, ${(a * 0.9).toFixed(3)})`);
        drawPokeball(ctx, NX, 260, 17, Math.sin((q - 0.55) * 34) * 0.28);
      }
    } else {
      // Nidoran waits beside Oak and calls out at "…is inhabited far and wide…".
      let hop = 0;
      let call = 0;
      if (oakIdx === 5) {
        call = seg(pageAge, 0.45, 1.0);
        hop = Math.sin(clamp01((pageAge - 0.45) / 0.55) * Math.PI) * 13;
      }
      const idle = -Math.abs(Math.sin(t * 3.2)) * 4;
      groundShadow(ctx, NX, NY, 48 - idle, 8, 0.22);
      drawGrid(ctx, NIDORAN_F, NX, NY + idle - hop, NS);
      if (call > 0 && call < 1) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.8 * Math.sin(call * Math.PI)).toFixed(3)})`;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        for (let k = 0; k < 3; k += 1) {
          const sx = NX - 10 - k * 16 - call * 16;
          const sy = NY - 78 - k * 10;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - 14, sy - 12);
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - 18, sy + 2);
          ctx.stroke();
        }
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export function OpeningScene({ audio, onFinish }: Props) {
  const [phase, setPhase] = useState<'film' | 'pages'>('film');
  const [page, setPage] = useState(0);
  const [chars, setChars] = useState(0);
  const [filmBeat, setFilmBeat] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const phaseRef = useRef(phase);
  const pageRef = useRef(page);
  const filmTRef = useRef(0);
  const filmBeatRef = useRef(0);
  const pagesAtRef = useRef(performance.now());
  const pageAtRef = useRef(performance.now());
  const oakCueRef = useRef({ page: -1, drop: false, call: false, back: false });
  // Pages the player has already read: going back to one shows its text at once.
  const seenRef = useRef<Set<number>>(new Set());
  phaseRef.current = phase;
  pageRef.current = page;

  const film = phase === 'film';
  const current = film ? null : PAGES[page];
  const instant = !current || current.stage === 'pikachu';
  const complete = instant || chars >= (current?.text.length ?? 0);

  // Typewriter reveal for Oak's pages (the Pikachu guide pages print at once, as in FireRed).
  useEffect(() => {
    if (phase !== 'pages' || !current || current.stage !== 'oak') return;
    const len = current.text.length;
    if (chars >= len) return;
    const id = window.setTimeout(() => setChars((c) => Math.min(len, c + 1)), 26);
    return () => window.clearTimeout(id);
  }, [chars, phase, current]);

  const startPages = (p: number): void => {
    const now = performance.now();
    pagesAtRef.current = now;
    pageAtRef.current = now;
    phaseRef.current = 'pages';
    pageRef.current = p;
    oakCueRef.current = { page: -1, drop: false, call: false, back: false };
    seenRef.current = new Set([p]);
    setChars(PAGES[p].stage === 'pikachu' ? PAGES[p].text.length : 0);
    setPage(p);
    setPhase('pages');
  };

  const goPage = (p: number): void => {
    seenRef.current.add(pageRef.current);
    pageAtRef.current = performance.now();
    pageRef.current = p;
    oakCueRef.current = { page: -1, drop: false, call: false, back: false };
    const read = PAGES[p].stage === 'pikachu' || seenRef.current.has(p);
    setChars(read ? PAGES[p].text.length : 0);
    setPage(p);
  };

  const advanceRef = useRef<() => void>(() => {});
  advanceRef.current = () => {
    if (phaseRef.current === 'film') {
      audio.confirm();
      startPages(0);
      return;
    }
    const cur = PAGES[pageRef.current];
    const isInstant = cur.stage === 'pikachu';
    const isComplete = isInstant || chars >= cur.text.length;
    if (!isComplete) {
      audio.ui();
      setChars(cur.text.length);
      return;
    }
    if (pageRef.current < PAGES.length - 1) {
      audio.confirm();
      goPage(pageRef.current + 1);
      return;
    }
    audio.confirm();
    onFinish();
  };

  const backRef = useRef<() => void>(() => {});
  backRef.current = () => {
    if (phaseRef.current !== 'pages' || pageRef.current === 0) return;
    audio.cancel();
    goPage(pageRef.current - 1);
  };

  const skipRef = useRef<() => void>(() => {});
  skipRef.current = () => {
    audio.confirm();
    onFinish();
  };

  const finishFilmRef = useRef<() => void>(() => {});
  finishFilmRef.current = () => {
    if (phaseRef.current === 'film') startPages(0);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'z' || k === 'enter' || k === ' ') {
        e.preventDefault();
        if (!e.repeat) advanceRef.current();
      } else if (k === 'x' || k === 'backspace') {
        e.preventDefault();
        if (!e.repeat) backRef.current();
      } else if (k === 'escape') {
        e.preventDefault();
        if (!e.repeat) skipRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Film clock, page scenes and sound cues.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let alive = true;
    let last = performance.now();

    const draw = (now: number) => {
      if (!alive) return;
      // Slow frames still play in real time; a gap over 0.5 s (hidden tab) pauses the film.
      const gap = Math.max(0, (now - last) / 1000);
      const dt = gap > 0.5 ? 0 : Math.min(0.12, gap);
      last = now;
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, 480, 320);

      if (phaseRef.current === 'film') {
        const prev = filmTRef.current;
        const cur = prev + dt;
        filmTRef.current = cur;
        for (const cue of FILM_CUES) {
          if (prev < cue.t && cur >= cue.t) cue.play(audio);
        }
        const beat = cur >= FIGHT_T0 ? 1 : 0;
        if (beat !== filmBeatRef.current) {
          filmBeatRef.current = beat;
          setFilmBeat(beat);
        }
        drawFilm(ctx, cur);
        if (cur >= FILM_LEN) finishFilmRef.current();
      } else {
        const p = pageRef.current;
        const pageAge = (now - pageAtRef.current) / 1000;
        if (PAGES[p].stage === 'pikachu') {
          drawPikachuScene(ctx, now / 1000, pageAge);
        } else {
          const oakIdx = p - OAK_START;
          drawOakScene(ctx, oakIdx, now / 1000, pageAge);
          const cue = oakCueRef.current;
          if (cue.page !== oakIdx) oakCueRef.current = { page: oakIdx, drop: false, call: false, back: false };
          const c = oakCueRef.current;
          if (oakIdx === 4 && pageAge >= 0.62 && !c.drop) {
            c.drop = true;
            audio.orbThrow();
            audio.cry();
          } else if (oakIdx === 5 && pageAge >= 0.5 && !c.call) {
            c.call = true;
            audio.cry();
          } else if (oakIdx === 9 && pageAge >= 0.12 && !c.back) {
            c.back = true;
            audio.orbThrow();
          }
        }
        // Fade up from the film's black while the story pages begin.
        const fade = 1 - clamp01((now - pagesAtRef.current) / 320);
        if (fade > 0) {
          ctx.fillStyle = `rgba(6, 5, 15, ${fade.toFixed(3)})`;
          ctx.fillRect(0, 0, 480, 320);
        }
      }
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => {
      alive = false;
      window.cancelAnimationFrame(raf);
    };
  }, [audio]);

  const stageLabel = film
    ? 'OPENING FILM · GENGAR vs. NIDORINO'
    : current!.stage === 'pikachu'
      ? 'THE WORLD OF POKéMON'
      : 'PROFESSOR OAK';
  const boxText = film ? FILM_CAPTIONS[filmBeat] : current!.text;
  const shown = film ? boxText : boxText.slice(0, chars);
  const ready = film || complete;
  const speaker = film ? 'OPENING FILM' : current!.stage === 'oak' ? 'PROF. OAK' : null;
  const liveLabel = film ? 'Opening film' : current!.stage === 'oak' ? 'Professor Oak' : 'Pokémon guide';
  const lastPage = !film && page === PAGES.length - 1;

  return (
    <div className="opening-layer" onClick={() => advanceRef.current()}>
      <div className="opening-frame">
        <div className="opening-top">
          <span className="opening-kicker">{stageLabel}</span>
          <button
            type="button"
            className="mini-btn opening-skip"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              skipRef.current();
            }}
          >
            Skip Opening ✕
          </button>
        </div>

        <div className="opening-screen">
          <canvas ref={canvasRef} width={960} height={640} className="opening-canvas" aria-hidden="true" />
        </div>

        <div className="opening-box" role="dialog" aria-label="Opening story">
          {speaker && <div className="opening-speaker" aria-hidden="true">{speaker}</div>}
          {/* The typewriter is visual only; screen readers get the full page text once per page. */}
          <p className="opening-text" aria-hidden="true">
            {shown}
            <span className={`opening-caret ${ready ? 'is-ready' : ''}`}>▼</span>
          </p>
          <p className="sr-only" aria-live="polite">{liveLabel}: {boxText}</p>
          <div className="opening-foot">
            <div className="opening-dots" aria-hidden="true">
              <span className={film ? 'is-on' : 'is-done'} />
              {PAGES.map((_, i) => (
                <span key={i} className={!film && i === page ? 'is-on' : !film && i < page ? 'is-done' : ''} />
              ))}
            </div>
            <span className="opening-hint">
              Click or tap anywhere · <kbd>Z</kbd> / <kbd>Enter</kbd> / <kbd>Space</kbd> next · <kbd>X</kbd> back · <kbd>Esc</kbd> skip
            </span>
            <button
              type="button"
              className="title-btn primary small opening-next"
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                advanceRef.current();
              }}
            >
              {lastPage ? 'Start ▶' : 'Next ▶'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
