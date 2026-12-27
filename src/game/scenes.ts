import { drawCreature, drawPerson } from './pixels';
import { artImg, drawMon, drawPersonSheet, monImg, personSheet } from './gameArt';
import { fill, hash, mixColor, VIEW_H, VIEW_W } from './tiles';

function platform(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, fillA: string, edge: string, inner?: string): void {
  ctx.fillStyle = 'rgba(20, 28, 30, 0.18)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 5, rx + 3, ry + 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = edge;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx + 3, ry + 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = fillA;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  if (inner) {
    ctx.fillStyle = inner;
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.08, cy - 2, rx * 0.72, ry * 0.64, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, alpha: number): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(Math.round(x), Math.round(y), 46 * scale, 8 * scale);
  ctx.fillRect(Math.round(x + 10 * scale), Math.round(y - 6 * scale), 26 * scale, 7 * scale);
  ctx.fillRect(Math.round(x + 24 * scale), Math.round(y + 5 * scale), 30 * scale, 5 * scale);
  ctx.restore();
}

export function drawBattleBackground(ctx: CanvasRenderingContext2D, bg: 'field' | 'town' | 'city', time: number): void {
  const w = VIEW_W;

  const skies: Record<string, string[]> = {
    field: ['#4e9fdc', '#6bb7e8', '#91d0ee', '#c3e8ed', '#f2eec8'],
    town: ['#3a3d86', '#6d4a96', '#b85c8e', '#f08a7a', '#ffd08a'],
    city: ['#151438', '#28205c', '#4a2b7d', '#804080', '#d86a7a'],
  };
  const cols = skies[bg];
  const bandH = 150 / cols.length;
  for (let i = 0; i < cols.length; i += 1) {
    fill(ctx, 0, i * bandH, w, bandH + 1, cols[i]);
    if (i < cols.length - 1) {
      for (let x = (i % 2) * 4; x < w; x += 8) fill(ctx, x, (i + 1) * bandH - 2, 4, 2, mixColor(cols[i], cols[i + 1], 0.45));
    }
  }

  if (bg === 'field') {
    ctx.fillStyle = 'rgba(255, 244, 196, 0.35)';
    ctx.beginPath();
    ctx.arc(400, 38, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c2';
    ctx.beginPath();
    ctx.arc(400, 38, 18, 0, Math.PI * 2);
    ctx.fill();
    drawCloud(ctx, ((50 + time * 3) % 520) - 40, 34, 1, 0.85);
    drawCloud(ctx, ((260 + time * 2) % 560) - 30, 54, 0.7, 0.7);
    drawCloud(ctx, 140, 78, 0.5, 0.5);
    // Distant mountains.
    ctx.fillStyle = '#7398b8';
    ctx.beginPath();
    ctx.moveTo(-20, 155); ctx.lineTo(70, 88); ctx.lineTo(120, 132); ctx.lineTo(190, 72); ctx.lineTo(260, 138); ctx.lineTo(340, 94); ctx.lineTo(430, 144); ctx.lineTo(510, 104); ctx.lineTo(510, 170); ctx.lineTo(-20, 170); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a8c2d2';
    ctx.beginPath();
    ctx.moveTo(190, 72); ctx.lineTo(208, 90); ctx.lineTo(196, 94); ctx.lineTo(184, 86); ctx.lineTo(176, 92); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(70, 88); ctx.lineTo(86, 102); ctx.lineTo(76, 106); ctx.lineTo(64, 98); ctx.lineTo(56, 104); ctx.closePath(); ctx.fill();
    // Forest lines.
    ctx.fillStyle = '#3d7a6a';
    for (let x = -10; x < 500; x += 20) {
      const th = 16 + (hash(x, 3, 1) % 16);
      ctx.beginPath();
      ctx.moveTo(x, 168);
      ctx.lineTo(x + 10, 168 - th);
      ctx.lineTo(x + 20, 168);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#2e6a5e';
    for (let x = 0; x < 500; x += 26) {
      const th = 20 + (hash(x, 8, 2) % 18);
      ctx.beginPath();
      ctx.moveTo(x, 176);
      ctx.lineTo(x + 12, 176 - th);
      ctx.lineTo(x + 24, 176);
      ctx.closePath();
      ctx.fill();
    }
    fill(ctx, 0, 158, w, 170, '#68b85c');
    for (let i = 0; i < 6; i += 1) fill(ctx, 0, 164 + i * 22, w, 10, i % 2 === 0 ? '#70c062' : '#63b257');
    for (let i = 0; i < 44; i += 1) {
      const gx = hash(i, 11, 4) % w;
      const gy = 172 + (hash(i, 17, 8) % 140);
      fill(ctx, gx, gy, 2, 5, '#4f9f55');
      fill(ctx, gx + 2, gy + 2, 3, 2, '#4f9f55');
    }
    for (let i = 0; i < 12; i += 1) {
      const fx = 20 + (hash(i, 41, 2) % 440);
      const fy = 180 + (hash(i, 53, 7) % 120);
      fill(ctx, fx, fy, 4, 4, ['#ffd166', '#ff8fb3', '#fff3df'][i % 3]);
      fill(ctx, fx + 1, fy + 1, 2, 2, '#fff1c9');
    }
    platform(ctx, 335, 144, 88, 21, '#8ed778', '#3d8b52', '#9ee087');
    platform(ctx, 118, 226, 122, 30, '#83cf6e', '#3a844d', '#96da80');
    fill(ctx, 100, 247, 80, 5, '#68b65b');
    fill(ctx, 170, 236, 44, 4, '#68b65b');
  } else if (bg === 'town') {
    ctx.fillStyle = 'rgba(255, 220, 160, 0.3)';
    ctx.beginPath();
    ctx.arc(125, 128, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe2a0';
    ctx.beginPath();
    ctx.arc(125, 128, 23, 0, Math.PI * 2);
    ctx.fill();
    drawCloud(ctx, ((170 + time * 2.5) % 540) - 30, 42, 0.8, 0.45);
    drawCloud(ctx, 310, 66, 0.6, 0.35);
    ctx.fillStyle = '#3f4b7a';
    ctx.beginPath();
    ctx.ellipse(80, 170, 150, 40, 0, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(420, 172, 170, 46, 0, Math.PI, 0);
    ctx.fill();
    const houses = [[18, 122, 64, 48], [96, 116, 54, 54], [170, 128, 72, 42], [258, 112, 58, 58], [356, 126, 66, 44], [434, 118, 54, 52]];
    for (let i = 0; i < houses.length; i += 1) {
      const [hx, hy, hw, hh] = houses[i];
      ctx.fillStyle = i % 2 === 0 ? '#3a315c' : '#443866';
      ctx.beginPath();
      ctx.moveTo(hx - 6, hy + 14);
      ctx.lineTo(hx + hw / 2, hy - 12);
      ctx.lineTo(hx + hw + 6, hy + 14);
      ctx.closePath();
      ctx.fill();
      fill(ctx, hx, hy + 12, hw, hh, i % 2 === 0 ? '#3a315c' : '#443866');
      fill(ctx, hx + 10, hy + 24, 10, 12, '#ffd98a');
      fill(ctx, hx + hw - 22, hy + 24, 10, 12, '#ffd98a');
      fill(ctx, hx + hw / 2 - 6, hy + hh - 18, 12, 30, '#2a2445');
    }
    ctx.fillStyle = '#243a50';
    for (let x = -10; x < 500; x += 24) {
      const th = 16 + (hash(x, 9, 2) % 20);
      ctx.beginPath();
      ctx.moveTo(x, 182);
      ctx.lineTo(x + 12, 182 - th);
      ctx.lineTo(x + 24, 182);
      ctx.closePath();
      ctx.fill();
    }
    fill(ctx, 0, 168, w, 160, '#8c7a70');
    for (let row = 0; row < 6; row += 1) fill(ctx, 0, 172 + row * 24, w, 10, row % 2 === 0 ? '#94827a' : '#86746c');
    for (let i = 0; i < 50; i += 1) {
      const gx = hash(i, 21, 5) % w;
      const gy = 176 + (hash(i, 29, 6) % 132);
      fill(ctx, gx, gy, 12 + (i % 3) * 4, 2, '#7b6a64');
    }
    for (let i = 0; i < 30; i += 1) {
      const gx = hash(i, 31, 1) % w;
      const gy = 170 + (hash(i, 37, 3) % 18);
      fill(ctx, gx, gy, 3, 5, '#638a62');
    }
    platform(ctx, 335, 144, 88, 21, '#b3a38e', '#5e504b', '#c2b29c');
    platform(ctx, 118, 228, 122, 30, '#aa9a86', '#5b4d49', '#bbab96');
    for (let i = 0; i < 5; i += 1) fill(ctx, 64 + i * 22, 234 + (i % 2) * 6, 16, 2, '#958574');
  } else {
    for (let i = 0; i < 42; i += 1) {
      const sx = hash(i, 5, 1) % w;
      const sy = 8 + (hash(i, 9, 2) % 98);
      const tw = 0.35 + 0.55 * Math.abs(Math.sin(time * 1.6 + i));
      ctx.fillStyle = `rgba(255, 246, 214, ${tw})`;
      ctx.fillRect(sx, sy, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
    }
    ctx.fillStyle = 'rgba(215, 224, 255, 0.22)';
    ctx.beginPath();
    ctx.arc(402, 40, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2f0e4';
    ctx.beginPath();
    ctx.arc(402, 40, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d6d6e8';
    ctx.beginPath();
    ctx.arc(395, 34, 4, 0, Math.PI * 2);
    ctx.arc(410, 47, 3, 0, Math.PI * 2);
    ctx.fill();
    const towers = [[0, 122, 34, 58], [40, 136, 28, 44], [74, 116, 40, 64], [124, 104, 46, 76], [180, 130, 36, 50], [224, 112, 44, 68], [280, 124, 38, 56], [326, 100, 50, 80], [388, 128, 38, 52], [436, 112, 48, 68]];
    for (let i = 0; i < towers.length; i += 1) {
      const [tx, ty, tw, th] = towers[i];
      fill(ctx, tx, ty, tw, th, i % 2 === 0 ? '#221c50' : '#2a225e');
      fill(ctx, tx, ty, tw, 4, '#3f347a');
      for (let wy = ty + 12; wy < ty + th - 8; wy += 14) {
        for (let wx = tx + 7; wx < tx + tw - 6; wx += 12) {
          if (hash(wx, wy, 3) % 3 !== 0) fill(ctx, wx, wy, 5, 7, hash(wx, wy, 7) % 2 === 0 ? '#ffd98a' : '#f2b56b');
        }
      }
    }
    // Spire silhouette and beacon.
    const scx = 250;
    fill(ctx, scx - 26, 70, 52, 104, '#33245f');
    fill(ctx, scx - 20, 56, 40, 110, '#46348c');
    for (let r = 0; r < 34; r += 1) {
      const half = 2 + Math.floor(r * 1.0);
      fill(ctx, scx - half, 24 + r, half * 2, 1, '#5a3fa8');
    }
    fill(ctx, scx - 3, 10, 6, 22, '#ffd166');
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.2);
    const grd = ctx.createRadialGradient(scx, 46, 2, scx, 46, 70);
    grd.addColorStop(0, `rgba(255, 224, 120, ${0.55 * pulse})`);
    grd.addColorStop(1, 'rgba(255, 224, 120, 0)');
    ctx.fillStyle = grd;
    ctx.fillRect(scx - 80, 0, 160, 130);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(scx, 48, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff4c7';
    ctx.beginPath();
    ctx.arc(scx, 48, 13, 0, Math.PI * 2);
    ctx.fill();
    fill(ctx, scx - 8, 118, 16, 32, '#2a2154');
    fill(ctx, scx - 16, 96, 8, 22, '#85d7ef');
    fill(ctx, scx + 8, 96, 8, 22, '#85d7ef');
    for (let i = 0; i < 9; i += 1) {
      const lx = 30 + i * 54;
      const ly = 160 + (i % 2) * 6;
      const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 22);
      glow.addColorStop(0, 'rgba(255, 214, 120, 0.5)');
      glow.addColorStop(1, 'rgba(255, 214, 120, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lx - 22, ly - 22, 44, 44);
      fill(ctx, lx - 2, ly, 4, 16, '#3c3a52');
      fill(ctx, lx - 4, ly - 5, 8, 8, '#ffe38a');
    }
    fill(ctx, 0, 166, w, 160, '#5d5682');
    for (let row = 0; row < 6; row += 1) fill(ctx, 0, 170 + row * 24, w, 10, row % 2 === 0 ? '#645c8c' : '#585079');
    for (let i = 0; i < 48; i += 1) {
      const gx = hash(i, 61, 5) % w;
      const gy = 174 + (hash(i, 67, 6) % 136);
      fill(ctx, gx, gy, 14, 2, '#4c466c');
    }
    ctx.fillStyle = 'rgba(255, 214, 130, 0.16)';
    ctx.beginPath();
    ctx.ellipse(250, 220, 90, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    platform(ctx, 335, 144, 88, 21, '#a79cc2', '#4c4372', '#b9aed4');
    platform(ctx, 118, 228, 122, 30, '#9b90b8', '#463e6b', '#ada2ca');
    for (let i = 0; i < 6; i += 1) fill(ctx, 58 + i * 20, 234 + (i % 2) * 6, 15, 2, '#887ea7');
  }
}

/* ------------------------------------------------------------------ */
/* TITLE SCENE                                                         */
/* ------------------------------------------------------------------ */

/**
 * Ash Gray title screen (FireRed layout): the ROM's logo, Ash and Pikachu box art, the
 * copyright layer with a blinking PRESS START, and the rising flame sprites on top.
 */
function drawAshGrayTitle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  bg: HTMLImageElement,
  flames: HTMLImageElement,
  logo: HTMLImageElement | null,
  press: HTMLImageElement | null,
): void {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bg, 0, 0, w, h);
  if (logo && press) {
    // FireRed's title logo uses a lighten effect (BLDY 13) while the screen runs.
    ctx.drawImage(logo, 0, 0, w, 192);
    ctx.drawImage(press, 0, 0, w, h);
  }
  // Flame sprites: 22 slots, each looping from the bottom edge upward. Frames 0..7 of the
  // 16x160 strip are the warm yellow-to-orange fire (frames 8..9 are teal embers).
  for (let i = 0; i < 22; i += 1) {
    const period = 1.45 + ((i * 7) % 5) * 0.2;
    const u = (time / period + i * 0.381) % 1;
    if (u > 0.94) continue;
    const x = (((i * 53) % 240) + Math.round(Math.sin(time * 2.3 + i * 1.7) * 3)) * 2;
    const y = Math.round((134 - u * 44 + ((i % 3) - 1) * 3) * 2);
    const frame = Math.min(7, Math.floor(u * 9.4));
    ctx.drawImage(flames, 0, frame * 16, 16, 16, x, y, 32, 32);
  }
}

/** FireRed title backdrop: dark sky, Charizard box art and the scrolling flame tiles. */
function drawFireRedTitle(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, boxArt: HTMLImageElement, flames: HTMLImageElement): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#05081a');
  sky.addColorStop(0.55, '#0e1436');
  sky.addColorStop(1, '#1a1230');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Warm glow behind the box art.
  const glow = ctx.createRadialGradient(362, 176, 8, 362, 176, 190);
  glow.addColorStop(0, 'rgba(255, 120, 40, 0.34)');
  glow.addColorStop(0.5, 'rgba(255, 90, 30, 0.12)');
  glow.addColorStop(1, 'rgba(255, 90, 30, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Flame tiles: 15 columns of 32 px, each its own phase of the 16x160 strip. Only the
  // bright top rows (pale yellow to orange) are shown; each column bobs to flicker.
  const bandTop = 264;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, bandTop, w, h - bandTop);
  ctx.clip();
  ctx.imageSmoothingEnabled = false;
  // Warm backlight so the flame gaps glow instead of showing plain sky.
  const ember = ctx.createLinearGradient(0, bandTop - 8, 0, h);
  ember.addColorStop(0, 'rgba(255, 96, 24, 0)');
  ember.addColorStop(0.35, 'rgba(255, 96, 24, 0.42)');
  ember.addColorStop(1, 'rgba(140, 30, 8, 0.5)');
  ctx.fillStyle = ember;
  ctx.fillRect(0, bandTop - 8, w, h - bandTop + 8);
  // One shared vertical offset: the strip repeats seamlessly across the screen and the
  // whole wall of fire swells up and down through the bright part (source rows 0..100).
  const colW = 32;
  const off = 28 + 28 * Math.sin(time * 1.6);
  for (let i = 0; i * colW < w; i += 1) {
    ctx.drawImage(flames, 0, 0, 16, 160, i * colW, bandTop - off * 2, colW, 320);
  }
  // Blend the top of the fire into the sky.
  const fadeTop = ctx.createLinearGradient(0, bandTop, 0, bandTop + 14);
  fadeTop.addColorStop(0, 'rgba(15, 18, 48, 1)');
  fadeTop.addColorStop(1, 'rgba(15, 18, 48, 0)');
  ctx.fillStyle = fadeTop;
  ctx.fillRect(0, bandTop, w, 14);
  // Darken the bottom so the hint text and pills stay readable.
  const fadeBottom = ctx.createLinearGradient(0, 292, 0, h);
  fadeBottom.addColorStop(0, 'rgba(6, 8, 22, 0)');
  fadeBottom.addColorStop(0.5, 'rgba(6, 8, 22, 0.5)');
  fadeBottom.addColorStop(1, 'rgba(6, 8, 22, 0.72)');
  ctx.fillStyle = fadeBottom;
  ctx.fillRect(0, 292, w, h - 292);
  ctx.restore();

  // Box art Charizard, breathing in place over the flames.
  const float = Math.sin(time * 1.6) * 3;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(boxArt, 256, 66 + float, 111 * 2, 100 * 2);
}

export function drawTitleScene(ctx: CanvasRenderingContext2D, time: number, variant: 'title' | 'ending' = 'title'): void {
  const w = VIEW_W;
  const h = VIEW_H;
  const flames = artImg('title/flames');
  const agBg = artImg('title/ag-bg');
  if (agBg && flames) {
    const logo = artImg('title/ag-logo');
    const press = artImg(Math.floor(time / 0.5) % 2 === 0 ? 'title/ag-press-on' : 'title/ag-press-off');
    // The ending reuses the backdrop and fire, without the logo or copyright layer.
    if (variant === 'ending' || !logo || !press) drawAshGrayTitle(ctx, w, h, time, agBg, flames, null, null);
    else drawAshGrayTitle(ctx, w, h, time, agBg, flames, logo, press);
    return;
  }
  const boxArt = artImg('title/boxart');
  if (boxArt && flames) {
    drawFireRedTitle(ctx, w, h, time, boxArt, flames);
    return;
  }

  // Hand-drawn dawn overlook (only shown while the FireRed title art loads).
  // Dawn sky bands.
  const sky = ['#111334', '#1b1a4c', '#2c2266', '#4a2c7c', '#773a86', '#a84b80', '#dc6670', '#f5906b', '#ffc07c'];
  const skyH = 208;
  for (let i = 0; i < sky.length; i += 1) {
    const y0 = Math.floor((i * skyH) / sky.length);
    const y1 = Math.floor(((i + 1) * skyH) / sky.length);
    fill(ctx, 0, y0, w, y1 - y0 + 1, sky[i]);
    if (i < sky.length - 1) {
      for (let x = (i % 2) * 5; x < w; x += 10) fill(ctx, x, y1 - 3, 5, 3, mixColor(sky[i], sky[i + 1], 0.5));
    }
  }

  // Stars.
  for (let i = 0; i < 46; i += 1) {
    const sx = hash(i, 2, 1) % w;
    const sy = 4 + (hash(i, 7, 3) % 104);
    const tw = 0.3 + 0.7 * Math.abs(Math.sin(time * 1.3 + i * 0.7));
    ctx.fillStyle = `rgba(255, 246, 224, ${tw * (1 - sy / 160)})`;
    ctx.fillRect(sx, sy, i % 6 === 0 ? 2 : 1, i % 6 === 0 ? 2 : 1);
  }

  // Dawn sun with halo.
  const sunX = 352;
  const sunY = 148;
  const grd = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 95);
  grd.addColorStop(0, 'rgba(255, 232, 164, 0.7)');
  grd.addColorStop(0.45, 'rgba(255, 180, 122, 0.28)');
  grd.addColorStop(1, 'rgba(255, 180, 122, 0)');
  ctx.fillStyle = grd;
  ctx.fillRect(sunX - 100, sunY - 100, 200, 200);
  ctx.fillStyle = '#ffe2a1';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff2c4';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 28, 0, Math.PI * 2);
  ctx.fill();

  // Clouds striped across the sun.
  const clouds: Array<[number, number, number, number, number, boolean]> = [
    [262, 134, 0.8, 0.55, 92, true], [352, 158, 1.15, 0.62, 130, true], [424, 124, 0.65, 0.5, 70, true],
    [60, 54, 0.9, 0.22, 80, false], [190, 76, 0.7, 0.2, 60, false],
  ];
  for (let i = 0; i < clouds.length; i += 1) {
    const [cx, cy, sc, al, cw, warm] = clouds[i];
    const drift = Math.sin(time * 0.25 + i) * 9;
    ctx.save();
    ctx.globalAlpha = al;
    fill(ctx, cx + drift, cy, cw * sc * (warm ? 1.3 : 2.2), 7 * sc, warm ? '#ffcf9e' : '#8f6a9e');
    fill(ctx, cx + drift + 16 * sc, cy - 6 * sc, 46 * sc, 7 * sc, warm ? '#ffd9ac' : '#b48bb8');
    fill(ctx, cx + drift - 12 * sc, cy + 7 * sc, cw * sc * 1.5, 5 * sc, warm ? '#e9a488' : '#7a5a92');
    ctx.restore();
  }

  // Distant mountains.
  const mountains: Array<[number, number, string, string]> = [
    [-30, 206, '#3a3272', '#5a4d98'],
    [80, 190, '#332c68', '#564a8e'],
    [190, 204, '#3a3272', '#5a4d98'],
    [300, 186, '#2d2862', '#504488'],
    [420, 200, '#342d6c', '#574b92'],
  ];
  for (const [mx, baseY, col, hi] of mountains) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(mx, baseY);
    ctx.lineTo(mx + 62, baseY - 76);
    ctx.lineTo(mx + 104, baseY - 42);
    ctx.lineTo(mx + 150, baseY - 92);
    ctx.lineTo(mx + 250, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hi;
    ctx.beginPath();
    ctx.moveTo(mx + 150, baseY - 92);
    ctx.lineTo(mx + 168, baseY - 68);
    ctx.lineTo(mx + 154, baseY - 72);
    ctx.lineTo(mx + 142, baseY - 58);
    ctx.lineTo(mx + 132, baseY - 66);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(mx + 62, baseY - 76);
    ctx.lineTo(mx + 78, baseY - 54);
    ctx.lineTo(mx + 65, baseY - 58);
    ctx.lineTo(mx + 52, baseY - 44);
    ctx.closePath();
    ctx.fill();
  }

  // Far ridge forest and lake.
  fill(ctx, 0, 200, w, 30, '#263e68');
  for (let x = -12; x < 500; x += 16) {
    const th = 14 + (hash(x, 5, 1) % 16);
    ctx.fillStyle = x % 32 === 0 ? '#2c5864' : '#234a5a';
    ctx.beginPath();
    ctx.moveTo(x, 212);
    ctx.lineTo(x + 8, 212 - th);
    ctx.lineTo(x + 16, 212);
    ctx.closePath();
    ctx.fill();
  }
  fill(ctx, 0, 212, w, 44, '#2c5685');
  for (let i = 0; i < 6; i += 1) fill(ctx, 0, 214 + i * 7, w, 4, i % 2 === 0 ? '#356697' : '#2e5c8c');
  for (let i = 0; i < 10; i += 1) {
    const rw = 44 - i * 3 + Math.sin(time * 1.5 + i) * 4;
    const rx = sunX - rw / 2 + Math.sin(time * 0.8 + i * 0.7) * 5;
    ctx.fillStyle = `rgba(255, 214, 150, ${0.5 - i * 0.04})`;
    ctx.fillRect(Math.round(rx), 214 + i * 4, Math.round(rw), 2);
  }

  // Distant Spire on the right mountain.
  const sx = 424;
  const sy = 84;
  fill(ctx, sx - 10, sy + 34, 20, 88, '#2a2154');
  fill(ctx, sx - 7, sy + 30, 14, 92, '#3a2b70');
  for (let r = 0; r < 26; r += 1) {
    const half = 1 + Math.floor(r * 0.62);
    fill(ctx, sx - half, sy + 6 + r, half * 2, 1, r < 5 ? '#ffd166' : '#4b3796');
  }
  fill(ctx, sx - 1, sy - 6, 2, 14, '#ffd166');
  const sglow = ctx.createRadialGradient(sx, sy + 18, 1, sx, sy + 18, 34);
  sglow.addColorStop(0, 'rgba(255, 224, 140, 0.7)');
  sglow.addColorStop(1, 'rgba(255, 224, 140, 0)');
  ctx.fillStyle = sglow;
  ctx.fillRect(sx - 36, sy - 18, 72, 72);
  fill(ctx, sx - 6, sy + 16, 12, 12, '#ffd166');
  fill(ctx, sx - 3, sy + 19, 6, 6, '#fff4c7');

  // Foreground hill with a winding path.
  ctx.fillStyle = '#235c53';
  ctx.beginPath();
  ctx.ellipse(250, 310, 330, 110, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#2e7c5b';
  ctx.beginPath();
  ctx.ellipse(250, 316, 320, 102, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#3f9c68';
  ctx.beginPath();
  ctx.ellipse(252, 322, 300, 92, 0, Math.PI, 0);
  ctx.fill();
  // Path sweeping toward the lake.
  ctx.fillStyle = '#e3c186';
  ctx.beginPath();
  ctx.moveTo(250, 320);
  ctx.quadraticCurveTo(330, 286, 360, 258);
  ctx.quadraticCurveTo(372, 248, 386, 254);
  ctx.quadraticCurveTo(360, 282, 320, 320);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2d59e';
  ctx.beginPath();
  ctx.moveTo(266, 320);
  ctx.quadraticCurveTo(330, 290, 360, 260);
  ctx.lineTo(368, 262);
  ctx.quadraticCurveTo(338, 294, 292, 320);
  ctx.closePath();
  ctx.fill();

  // Grass tufts and flowers on the foreground.
  for (let i = 0; i < 34; i += 1) {
    const gx = hash(i, 13, 3) % w;
    const gy = 272 + (hash(i, 19, 7) % 46);
    if (gx > 300 && gx < 470 && gy > 250) continue;
    fill(ctx, gx, gy, 2, 6, '#2a7656');
    fill(ctx, gx + 3, gy + 2, 2, 4, '#53b178');
    if (i % 4 === 0) {
      fill(ctx, gx + 1, gy - 3, 4, 4, i % 8 === 0 ? '#ffd166' : '#ff9ac4');
      fill(ctx, gx + 2, gy - 2, 2, 2, '#fff3df');
    }
  }

  // Hero and three starter creatures on the overlook.
  const bounce = Math.sin(time * 1.7) * 1.6;
  ctx.fillStyle = 'rgba(16, 36, 40, 0.32)';
  ctx.beginPath();
  ctx.ellipse(355, 304, 34, 9, 0, 0, Math.PI * 2);
  ctx.ellipse(300, 306, 24, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(430, 306, 27, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // FireRed sprites on the overlook (the pixel-grid drawings stay as a fallback while they load).
  const redSheet = personSheet('player');
  if (monImg('pikachu', 'front') && monImg('bulbasaur', 'front') && monImg('pidgey', 'front')) {
    drawMon(ctx, 'pikachu', 'front', 298, 306 + bounce, 1.2);
    drawMon(ctx, 'bulbasaur', 'front', 430, 307 - bounce * 0.7, 1.2, { flip: true });
    drawMon(ctx, 'pidgey', 'front', 388, 309 + bounce * 0.5, 1.4, { flip: true });
  } else {
    drawCreature(ctx, 'pikachu', 298, 306 + bounce, 4, { shadow: false });
    drawCreature(ctx, 'bulbasaur', 430, 307 - bounce * 0.7, 4, { flip: true, shadow: false });
    drawCreature(ctx, 'pidgey', 388, 309 + bounce * 0.5, 3, { flip: true, shadow: false });
  }
  if (redSheet) drawPersonSheet(ctx, redSheet, 354, 304, 'up', 0, false, 2);
  else drawPerson(ctx, 338, 242, 'up', 0, 'player', { scale: 2 });

  // Foreground foliage corners for depth.
  for (let i = 0; i < 7; i += 1) fill(ctx, i * 10, 306 - i * 4, 16, 20 + i * 4, '#163f44');
  for (let i = 0; i < 6; i += 1) fill(ctx, w - 12 - i * 12, 300 - i * 4, 20, 30 + i * 4, '#163f44');
  // Soft vignette at the bottom to anchor the buttons.
  const vg = ctx.createLinearGradient(0, h - 90, 0, h);
  vg.addColorStop(0, 'rgba(14, 12, 36, 0)');
  vg.addColorStop(1, 'rgba(14, 12, 36, 0.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, h - 90, w, 90);
}
