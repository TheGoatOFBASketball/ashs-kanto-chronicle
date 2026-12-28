/**
 * Builds the Rigby2D partner Pikachu project.
 *
 *   bun rigby/build-pikachu.mjs
 *
 * Output: rigby/pikachu-partner.rigby (ZIP with project.json + images/<name>.png).
 * Art is drawn on a 100x100 logical pixel grid (2 px per block, 200x200 output) and split
 * into one cropped PNG per body part, all laid out on the same canvas.
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const workDir = join(here, '.work', 'pikachu');
rmSync(workDir, { recursive: true, force: true });
mkdirSync(join(workDir, 'images'), { recursive: true });

const W = 100, H = 100, SCALE = 2;
const PAL = {
  '.': null,
  o: [58, 42, 28, 255],       // outline
  y: [248, 208, 44, 255],     // Pikachu yellow
  Y: [255, 230, 107, 255],    // highlight
  s: [217, 169, 28, 255],     // shade
  b: [138, 75, 30, 255],      // brown
  B: [107, 55, 22, 255],      // dark brown
  k: [38, 30, 24, 255],       // eye / ear tips
  w: [255, 252, 240, 255],    // white
  r: [232, 74, 60, 255],      // cheeks
  R: [255, 128, 102, 255],    // cheek shine
};

// Each layer is a 100x100 grid of palette keys ('.' = transparent).
const layerGrids = {};
const newGrid = () => Array.from({ length: H }, () => Array(W).fill('.'));
for (const name of ['tail', 'ear_l', 'ear_r', 'foot_l', 'foot_r', 'body', 'arm_l', 'arm_r', 'head']) {
  layerGrids[name] = newGrid();
}

function put(g, x, y, c) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  g[y][x] = c;
}

function ellipse(g, cx, cy, rx, ry, c, outline = null, outlineWidth = 1) {
  for (let y = Math.floor(cy - ry - outlineWidth); y <= Math.ceil(cy + ry + outlineWidth); y += 1) {
    for (let x = Math.floor(cx - rx - outlineWidth); x <= Math.ceil(cx + rx + outlineWidth); x += 1) {
      const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
      if (d <= 1) put(g, x, y, c);
      else if (outline && d <= (1 + outlineWidth / Math.min(rx, ry)) ** 2) put(g, x, y, outline);
    }
  }
}

function rect(g, x0, y0, x1, y1, c) {
  for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) put(g, x, y, c);
}

function poly(g, pts, c, outline = null, outlineWidth = 1) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const inside = (x, y) => {
    let hit = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };
  for (let y = Math.floor(Math.min(...ys)) - 2; y <= Math.ceil(Math.max(...ys)) + 2; y += 1) {
    for (let x = Math.floor(Math.min(...xs)) - 2; x <= Math.ceil(Math.max(...xs)) + 2; x += 1) {
      if (inside(x + 0.5, y + 0.5)) put(g, x, y, c);
    }
  }
  if (outline) {
    // Outline: any pixel within outlineWidth of the filled shape.
    for (let pass = 0; pass < outlineWidth; pass += 1) {
      const add = [];
      for (let y = Math.floor(Math.min(...ys)) - 2; y <= Math.ceil(Math.max(...ys)) + 2; y += 1) {
        for (let x = Math.floor(Math.min(...xs)) - 2; x <= Math.ceil(Math.max(...xs)) + 2; x += 1) {
          if (g[y]?.[x] !== '.') continue;
          let near = false;
          for (let dy = -1; dy <= 1 && !near; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
            if (g[y + dy]?.[x + dx] && g[y + dy][x + dx] !== '.' && g[y + dy][x + dx] !== outline) near = true;
          }
          if (near) add.push([x, y]);
        }
      }
      for (const [x, y] of add) put(g, x, y, outline);
    }
  }
}

/* ----------------------------- TAIL (right) ----------------------------- */
{
  const g = layerGrids.tail;
  // Lightning-bolt zig-zag, base near the body, tip high at the right.
  const bolt = [[64, 68], [73, 64], [71, 58], [79, 55], [81, 37], [90, 42], [87, 50], [94, 48], [89, 63], [80, 62], [79, 72], [69, 73], [67, 69]];
  poly(g, bolt, 'y', 'o', 1);
  // Brown base patch.
  for (let y = 63; y <= 73; y += 1) for (let x = 63; x <= 74; x += 1) {
    if (g[y][x] === 'y' || g[y][x] === 'o') {
      const inBase = x >= 65 && y >= 65 && x <= 72 && y <= 71;
      if (inBase) put(g, x, y, y >= 70 || x >= 71 ? 'B' : 'b');
    }
  }
  // Highlight stroke.
  for (const [x, y] of [[83, 40], [84, 41], [85, 42], [82, 45], [83, 46], [82, 52], [83, 53], [80, 59], [82, 60]]) {
    if (g[y][x] === 'y') put(g, x, y, 'Y');
  }
  // Shaded lower edge.
  for (const [x, y] of [[74, 68], [75, 69], [76, 70], [77, 69], [78, 68], [79, 66], [83, 63], [84, 63], [88, 57], [89, 55]]) {
    if (g[y][x] === 'y') put(g, x, y, 's');
  }
}

/* ------------------------------- EARS ---------------------------------- */
function ear(g, pts, tipY) {
  poly(g, pts, 'y', 'o', 1);
  // Black tips on the upper part.
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    if (g[y][x] === 'y' && y <= tipY) put(g, x, y, 'k');
  }
  // Soft highlight along the inner edge.
  const ys = pts.map((p) => p[1]);
  const midY = Math.round((Math.min(...ys) + tipY) / 2) + 1;
  for (let x = 0; x < W; x += 1) if (g[midY][x] === 'y' && g[midY + 1][x] === 'y') put(g, x, midY, 'Y');
}
ear(layerGrids.ear_l, [[38, 22], [31, 4], [42, 9], [44, 22]], 10);
ear(layerGrids.ear_r, [[53, 21], [59, 3], [69, 10], [60, 23]], 9);

/* ------------------------------- FEET ---------------------------------- */
{
  const foot = (g, cx) => {
    ellipse(g, cx, 84, 8, 4.6, 'y', 'o', 1);
    for (let y = 86; y <= 88; y += 1) for (let x = Math.round(cx - 7); x <= Math.round(cx + 7); x += 1) {
      if (g[y]?.[x] === 'y') put(g, x, y, 's');
    }
    for (let x = Math.round(cx - 6); x <= Math.round(cx + 4); x += 1) if (g[81]?.[x] === 'y') put(g, x, 81, 'Y');
    // Toe lines.
    for (const dx of [-3, 2]) {
      for (let y = 86; y <= 87; y += 1) if (g[y]?.[Math.round(cx + dx)] === 's' || g[y]?.[Math.round(cx + dx)] === 'y') put(g, Math.round(cx + dx), y, 'o');
    }
  };
  foot(layerGrids.foot_l, 40);
  foot(layerGrids.foot_r, 57);
}

/* ------------------------------- BODY ---------------------------------- */
{
  const g = layerGrids.body;
  ellipse(g, 48, 63, 17, 19, 'y', 'o', 1);
  // Side shade.
  for (let y = 44; y <= 82; y += 1) for (let x = 56; x <= 66; x += 1) {
    if (g[y]?.[x] === 'y' && (x >= 61 || (x >= 58 && y >= 68))) put(g, x, y, 's');
  }
  // Belly highlight.
  for (let y = 47; y <= 58; y += 1) for (let x = 43; x <= 50; x += 1) {
    if (g[y]?.[x] === 'y' && ((x - 47) / 6) ** 2 + ((y - 53) / 8) ** 2 <= 1) put(g, x, y, 'Y');
  }
  // Two small brown back stripes peeking out at the sides (a nod to Pikachu's back).
  for (const [x0, x1, y] of [[31, 34, 58], [31, 33, 63], [62, 65, 58], [63, 65, 63]]) {
    for (let x = x0; x <= x1; x += 1) if (g[y]?.[x] === 'y' || g[y]?.[x] === 's') put(g, x, y, 'b');
  }
  // Bottom shade above the feet.
  for (let x = 36; x <= 60; x += 1) if (g[80]?.[x] === 'y') put(g, x, 80, 's');
}

/* ------------------------------- ARMS ---------------------------------- */
function arm(g, cx, cy, side) {
  ellipse(g, cx, cy, 5.6, 6.2, 'y', 'o', 1);
  for (let y = Math.round(cy - 4); y <= Math.round(cy + 4); y += 1) for (let x = Math.round(cx - 4); x <= Math.round(cx + 4); x += 1) {
    if (g[y]?.[x] === 'y' && (side < 0 ? x >= cx + 2 : x <= cx - 2)) put(g, x, y, 's');
  }
  for (let y = Math.round(cy - 4); y <= Math.round(cy - 2); y += 1) if (g[y]?.[Math.round(cx - 1)] === 'y') put(g, Math.round(cx - 1), y, 'Y');
  // Tiny finger line.
  if (g[Math.round(cy + 1)]?.[Math.round(cx + side)] === 'y') put(g, Math.round(cx + side), Math.round(cy + 1), 'o');
}
arm(layerGrids.arm_l, 31, 61, -1);
arm(layerGrids.arm_r, 65, 61, 1);

/* ------------------------------- HEAD ---------------------------------- */
{
  const g = layerGrids.head;
  // Round head.
  ellipse(g, 48, 31, 18, 15.5, 'y', 'o', 1);
  // Lower/side shade.
  for (let y = 20; y <= 47; y += 1) for (let x = 30; x <= 68; x += 1) {
    if (g[y]?.[x] === 'y' && (x >= 61 || (x >= 58 && y >= 38) || (y >= 44 && (x < 38 || x > 57)))) put(g, x, y, 's');
  }
  // Forehead highlight.
  for (let y = 19; y <= 25; y += 1) for (let x = 39; x <= 49; x += 1) {
    if (g[y]?.[x] === 'y' && ((x - 43) / 6) ** 2 + ((y - 22) / 4) ** 2 <= 1) put(g, x, y, 'Y');
  }
  // Cheeks.
  ellipse(g, 34, 37, 4.2, 4.2, 'r');
  ellipse(g, 62, 37, 4.2, 4.2, 'r');
  for (const [x, y] of [[32, 35], [33, 34], [60, 35], [61, 34]]) if (g[y]?.[x] === 'r') put(g, x, y, 'R');
  // Eyes: black with a white highlight.
  ellipse(g, 41, 28, 2.6, 3.0, 'k');
  ellipse(g, 55, 28, 2.6, 3.0, 'k');
  put(g, 42, 26, 'w'); put(g, 56, 26, 'w');
  put(g, 42, 27, 'w'); put(g, 56, 27, 'w');
  // Nose and mouth.
  put(g, 48, 33, 'k');
  for (const [x, y] of [[46, 36], [47, 37], [48, 37], [49, 37], [50, 36], [45, 35], [51, 35]]) put(g, x, y, 'o');
}

/* --------------------------- Rasterise layers --------------------------- */
function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n += 1) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

function rasterLayer(grid) {
  // Bounding box of visible logical pixels.
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    if (grid[y][x] !== '.') { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  }
  const w = (x1 - x0 + 1) * SCALE, h = (y1 - y0 + 1) * SCALE;
  const rgba = Buffer.alloc(w * h * 4);
  for (let gy = 0; gy < y1 - y0 + 1; gy += 1) for (let gx = 0; gx < x1 - x0 + 1; gx += 1) {
    const col = PAL[grid[y0 + gy][x0 + gx]];
    if (!col) continue;
    for (let sy = 0; sy < SCALE; sy += 1) for (let sx = 0; sx < SCALE; sx += 1) {
      const px = gx * SCALE + sx, py = gy * SCALE + sy;
      const off = (py * w + px) * 4;
      rgba[off] = col[0]; rgba[off + 1] = col[1]; rgba[off + 2] = col[2]; rgba[off + 3] = col[3];
    }
  }
  return { png: encodePng(w, h, rgba), width: w, height: h, left: x0, top: y0, right: x1, bottom: y1 };
}

const images = [];
const layers = {};
for (const [name, grid] of Object.entries(layerGrids)) {
  const r = rasterLayer(grid);
  layers[name] = r;
  writeFileSync(join(workDir, 'images', `${name}.png`), r.png);
  images.push({ name, width: r.width, height: r.height });
}

/* ------------------------------ Rigby bones ----------------------------- */
// Rigby world: Y is up, units are logical pixels (2 px in the PNG). Logical (px, py) -> world (px - 50, 50 - py).
const world = (px, py) => [px - 50, 50 - py];
const bones = [
  { name: 'root' },
  { name: 'body', parent: 0, x: -2, y: -28 },             // pivot logical (48,78)
  { name: 'head', parent: 1, x: 0, y: 30 },               // pivot logical (48,48)
  { name: 'ear_l', parent: 2, x: -9, y: 27 },             // pivot logical (39,21)
  { name: 'ear_r', parent: 2, x: 11, y: 27 },             // pivot logical (59,21)
  { name: 'arm_l', parent: 1, x: -15, y: 20 },            // pivot logical (33,58)
  { name: 'arm_r', parent: 1, x: 16, y: 20 },             // pivot logical (65,58)
  { name: 'tail', parent: 1, x: 18, y: 10 },              // pivot logical (66,68)
  { name: 'foot_l', parent: 0, x: -10, y: -34 },          // pivot logical (40,84)
  { name: 'foot_r', parent: 0, x: 7, y: -34 },            // pivot logical (57,84)
];
const boneWorld = {
  body: world(48, 78), head: world(48, 48), ear_l: world(39, 21), ear_r: world(59, 21),
  arm_l: world(33, 58), arm_r: world(65, 58), tail: world(66, 68), foot_l: world(40, 84), foot_r: world(57, 84),
};

// Draw order back to front. head is on top so the ear roots sit behind it.
const slotPlan = [
  ['tail', 'tail'], ['ear_l', 'ear_l'], ['ear_r', 'ear_r'], ['foot_l', 'foot_l'], ['foot_r', 'foot_r'],
  ['body', 'body'], ['arm_l', 'arm_l'], ['arm_r', 'arm_r'], ['head', 'head'],
];
const slots = slotPlan.map(([slotName, imgName]) => {
  const r = layers[imgName];
  const centerLogical = [(r.left + r.right + 1) / 2, (r.top + r.bottom + 1) / 2];
  const [cx, cy] = world(centerLogical[0], centerLogical[1]);
  const [bx, by] = boneWorld[imgName];
  return {
    name: slotName,
    bone: bones.findIndex((b) => b.name === imgName),
    attachment: imgName,
    attachments: [{ name: imgName, image: imgName, x: +(cx - bx).toFixed(2), y: +(cy - by).toFixed(2), width: r.width, height: r.height }],
  };
});

/* ------------------------------ Animations ------------------------------ */
const EASE = { bezier: [0.42, 0, 0.58, 1] };
const EASE_OUT = { bezier: [0, 0, 0.58, 1] };
const k = (time, value, curve) => (curve ? { time, value, curve } : { time, value });

// Helper: bone timeline with one channel, keys as [time, value, curve?].
const rot = (bone, keys) => ({ bone, rotate: keys.map(([t, v, c]) => k(t, v, c)) });
const mov = (bone, keys) => ({ bone, translate: keys.map(([t, x, y, c]) => k(t, [x, y], c)) });
const scl = (bone, keys) => ({ bone, scale: keys.map(([t, x, y, c]) => k(t, [x, y], c)) });

const animations = [
  {
    name: 'idle', duration: 2.4, bones: [
      mov('body', [[0, 0, 0], [0.6, 0, -1.2, EASE], [1.2, 0, 0, EASE], [1.8, 0, -0.8, EASE], [2.4, 0, 0, EASE]]),
      scl('body', [[0, 1, 1], [0.6, 1.02, 0.985, EASE], [1.2, 1, 1, EASE], [1.8, 1.015, 0.99, EASE], [2.4, 1, 1, EASE]]),
      rot('head', [[0, -1.5], [0.65, 2.2, EASE], [1.3, -1, EASE], [1.95, 1.6, EASE], [2.4, -1.5]]),
      rot('ear_l', [[0, 0], [0.35, 4, EASE], [0.95, -3, EASE], [1.55, 3, EASE], [2.15, -2, EASE], [2.4, 0]]),
      rot('ear_r', [[0, 0], [0.45, -4, EASE], [1.05, 3, EASE], [1.65, -3, EASE], [2.25, 2, EASE], [2.4, 0]]),
      rot('tail', [[0, 0], [0.4, 5, EASE], [1.0, -4, EASE], [1.6, 5, EASE], [2.2, -3, EASE], [2.4, 0]]),
      rot('arm_l', [[0, 0], [0.8, 5, EASE], [1.6, -2, EASE], [2.4, 0]]),
      rot('arm_r', [[0, 0], [0.9, -5, EASE], [1.7, 2, EASE], [2.4, 0]]),
    ],
  },
  {
    name: 'attack', duration: 0.55, bones: [
      mov('body', [[0, 0, 0], [0.14, -5, 2, EASE_OUT], [0.3, 18, -3, EASE], [0.55, 0, 0, EASE]]),
      rot('body', [[0, 0], [0.14, 7, EASE_OUT], [0.3, -11, EASE], [0.55, 0, EASE]]),
      rot('head', [[0, 0], [0.16, -6, EASE], [0.32, 8, EASE], [0.55, 0, EASE]]),
      rot('tail', [[0, 0], [0.14, -22, EASE], [0.32, 18, EASE], [0.55, 0, EASE]]),
      rot('arm_l', [[0, 0], [0.14, -18, EASE], [0.3, 24, EASE], [0.55, 0, EASE]]),
      rot('arm_r', [[0, 0], [0.14, 18, EASE], [0.3, -24, EASE], [0.55, 0, EASE]]),
      rot('ear_l', [[0, 0], [0.2, -12, EASE], [0.4, 5, EASE], [0.55, 0]]),
      rot('ear_r', [[0, 0], [0.2, 12, EASE], [0.4, -5, EASE], [0.55, 0]]),
    ],
  },
  {
    name: 'quick_attack', duration: 0.5, bones: [
      mov('body', [[0, 0, 0], [0.08, -8, 1, EASE_OUT], [0.22, 32, 0, { bezier: [0.1, 0.8, 0.3, 1] }], [0.38, 32, 0], [0.5, 0, 0, EASE]]),
      rot('body', [[0, 0], [0.08, 8, EASE_OUT], [0.22, -18, EASE_OUT], [0.38, -16], [0.5, 0, EASE]]),
      rot('head', [[0, 0], [0.1, -8], [0.24, 10], [0.5, 0, EASE]]),
      rot('tail', [[0, 0], [0.1, -30], [0.25, 26], [0.4, -18], [0.5, 0]]),
      rot('ear_l', [[0, 0], [0.16, -24], [0.34, -16], [0.46, -6], [0.5, 0]]),
      rot('ear_r', [[0, 0], [0.16, -24], [0.34, -16], [0.46, -6], [0.5, 0]]),
      mov('foot_l', [[0, 0, 0], [0.12, 5, 1], [0.3, 4, 0], [0.5, 0, 0]]),
      mov('foot_r', [[0, 0, 0], [0.12, -5, 1], [0.3, -4, 0], [0.5, 0, 0]]),
    ],
  },
  {
    name: 'iron_tail', duration: 0.95, bones: [
      mov('body', [[0, 0, 0], [0.22, -6, 8, EASE], [0.48, 14, 14, EASE], [0.66, 18, -2, EASE], [0.95, 0, 0, EASE]]),
      rot('body', [[0, 0], [0.22, 10, EASE], [0.5, -14, EASE], [0.68, 9, EASE], [0.95, 0, EASE]]),
      rot('tail', [[0, 0], [0.18, -25, EASE], [0.5, 210, { bezier: [0.3, 0, 0.7, 1] }], [0.72, 360], [0.95, 360]]),
      rot('head', [[0, 0], [0.24, -8], [0.52, 10], [0.72, -5], [0.95, 0, EASE]]),
      rot('ear_l', [[0, 0], [0.3, -20, EASE], [0.6, 12, EASE], [0.95, 0, EASE]]),
      rot('ear_r', [[0, 0], [0.3, -20, EASE], [0.6, 12, EASE], [0.95, 0, EASE]]),
      rot('arm_l', [[0, 0], [0.3, 35, EASE], [0.62, -15, EASE], [0.95, 0, EASE]]),
      rot('arm_r', [[0, 0], [0.3, -35, EASE], [0.62, 15, EASE], [0.95, 0, EASE]]),
      mov('foot_l', [[0, 0, 0], [0.25, -2, 8, EASE], [0.5, -3, 12, EASE], [0.66, 0, 0, EASE], [0.95, 0, 0]]),
      mov('foot_r', [[0, 0, 0], [0.25, 2, 8, EASE], [0.5, 3, 12, EASE], [0.66, 0, 0, EASE], [0.95, 0, 0]]),
    ],
  },
  {
    name: 'volt_tackle', duration: 0.8, bones: [
      mov('body', [[0, 0, 0], [0.12, -10, 4, EASE_OUT], [0.28, 10, -12, EASE], [0.42, 34, -4, EASE_OUT], [0.58, 20, 0, EASE], [0.8, 0, 0, EASE]]),
      rot('body', [[0, 0], [0.12, 12, EASE_OUT], [0.26, -22, EASE], [0.42, -30, EASE_OUT], [0.58, -8, EASE], [0.8, 0, EASE]]),
      rot('head', [[0, 0], [0.12, 9], [0.3, -12], [0.45, 8], [0.8, 0, EASE]]),
      rot('tail', [[0, 0], [0.1, -30, EASE], [0.2, 34, EASE], [0.3, -34, EASE], [0.4, 36, EASE], [0.5, -26, EASE], [0.6, 18, EASE], [0.8, 0, EASE]]),
      rot('ear_l', [[0, 0], [0.1, -26], [0.2, 16], [0.3, -24], [0.42, 14], [0.55, -10], [0.8, 0, EASE]]),
      rot('ear_r', [[0, 0], [0.1, -26], [0.2, 16], [0.3, -24], [0.42, 14], [0.55, -10], [0.8, 0, EASE]]),
      rot('arm_l', [[0, 0], [0.15, -40, EASE], [0.4, -60, EASE], [0.6, -20], [0.8, 0, EASE]]),
      rot('arm_r', [[0, 0], [0.15, 40, EASE], [0.4, 60, EASE], [0.6, 20], [0.8, 0, EASE]]),
      mov('foot_l', [[0, 0, 0], [0.3, -4, 10, EASE], [0.46, 4, 4, EASE], [0.8, 0, 0, EASE]]),
      mov('foot_r', [[0, 0, 0], [0.3, 4, 10, EASE], [0.46, -4, 4, EASE], [0.8, 0, 0, EASE]]),
    ],
  },
  {
    name: 'surf', duration: 0.95, bones: [
      mov('body', [[0, 0, 0], [0.2, -6, 6, EASE], [0.5, 10, -5, EASE], [0.7, 12, 3, EASE], [0.95, 0, 0, EASE]]),
      rot('body', [[0, 0], [0.2, 10, EASE], [0.48, -12, EASE], [0.72, 7, EASE], [0.95, 0, EASE]]),
      rot('head', [[0, 0], [0.24, -7, EASE], [0.52, 8, EASE], [0.95, 0, EASE]]),
      rot('tail', [[0, 0], [0.18, 24, EASE], [0.45, -20, EASE], [0.7, 22, EASE], [0.95, 0, EASE]]),
      rot('arm_l', [[0, 0], [0.2, 38, EASE], [0.55, -24, EASE], [0.95, 0, EASE]]),
      rot('arm_r', [[0, 0], [0.2, -38, EASE], [0.55, 24, EASE], [0.95, 0, EASE]]),
      rot('ear_l', [[0, 0], [0.2, -12, EASE], [0.5, 10, EASE], [0.95, 0, EASE]]),
      rot('ear_r', [[0, 0], [0.2, -12, EASE], [0.5, 10, EASE], [0.95, 0, EASE]]),
      mov('foot_l', [[0, 0, 0], [0.4, -3, 4, EASE], [0.7, 2, -2, EASE], [0.95, 0, 0, EASE]]),
      mov('foot_r', [[0, 0, 0], [0.4, 3, 4, EASE], [0.7, -2, -2, EASE], [0.95, 0, 0, EASE]]),
    ],
  },
  {
    name: 'fly', duration: 0.95, bones: [
      mov('body', [[0, 0, 0], [0.16, 0, -16, EASE_OUT], [0.5, 4, 26, EASE], [0.72, 2, 10, EASE], [0.95, 0, 0, EASE]]),
      rot('body', [[0, 0], [0.16, -6], [0.5, 8, EASE], [0.72, -4], [0.95, 0, EASE]]),
      rot('head', [[0, 0], [0.2, 8], [0.55, -6], [0.95, 0, EASE]]),
      rot('ear_l', [[0, 0], [0.14, -34, EASE], [0.3, 18, EASE], [0.46, -30, EASE], [0.62, 16, EASE], [0.8, -8], [0.95, 0]]),
      rot('ear_r', [[0, 0], [0.14, -34, EASE], [0.3, 18, EASE], [0.46, -30, EASE], [0.62, 16, EASE], [0.8, -8], [0.95, 0]]),
      rot('arm_l', [[0, 0], [0.16, -48, EASE], [0.4, -20], [0.55, 24, EASE], [0.78, 0, EASE], [0.95, 0]]),
      rot('arm_r', [[0, 0], [0.16, 48, EASE], [0.4, 20], [0.55, -24, EASE], [0.78, 0, EASE], [0.95, 0]]),
      rot('tail', [[0, 0], [0.2, -24, EASE], [0.5, 18, EASE], [0.95, 0, EASE]]),
      mov('foot_l', [[0, 0, 0], [0.3, 0, 14, EASE], [0.6, 0, 8, EASE], [0.95, 0, 0, EASE]]),
      mov('foot_r', [[0, 0, 0], [0.3, 0, 14, EASE], [0.6, 0, 8, EASE], [0.95, 0, 0, EASE]]),
    ],
  },
  {
    name: 'hurt', duration: 0.45, bones: [
      mov('body', [[0, 0, 0], [0.08, -8, 1, EASE_OUT], [0.2, -18, 0, EASE], [0.34, -6, 0, EASE], [0.45, 0, 0, EASE]]),
      rot('body', [[0, 0], [0.08, 12, EASE_OUT], [0.22, 14], [0.36, -5], [0.45, 0]]),
      rot('head', [[0, 0], [0.1, 12, EASE_OUT], [0.24, 10], [0.45, 0]]),
      rot('ear_l', [[0, 0], [0.12, 24, EASE], [0.3, 8], [0.45, 0]]),
      rot('ear_r', [[0, 0], [0.12, -24, EASE], [0.3, -8], [0.45, 0]]),
      rot('tail', [[0, 0], [0.12, -22, EASE], [0.3, 10], [0.45, 0]]),
      rot('arm_l', [[0, 0], [0.12, 28, EASE], [0.32, 6], [0.45, 0]]),
      rot('arm_r', [[0, 0], [0.12, -28, EASE], [0.32, -6], [0.45, 0]]),
    ],
  },
  {
    name: 'bond', duration: 1.2, bones: [
      mov('body', [[0, 0, 0], [0.2, 0, 7, EASE_OUT], [0.45, 0, -3, EASE], [0.7, 0, 6, EASE_OUT], [1.2, 0, 0, EASE]]),
      scl('body', [[0, 1, 1], [0.2, 1.06, 1.05, EASE], [0.45, 0.97, 0.96, EASE], [0.7, 1.04, 1.04, EASE], [1.2, 1, 1, EASE]]),
      rot('head', [[0, 0], [0.2, 9, EASE_OUT], [0.45, -8, EASE], [0.7, 7, EASE_OUT], [1.2, 0, EASE]]),
      rot('tail', [[0, 0], [0.18, 26, EASE_OUT], [0.42, -16, EASE], [0.68, 24, EASE_OUT], [0.9, -8], [1.2, 0]]),
      rot('ear_l', [[0, 0], [0.16, 14, EASE], [0.4, -10, EASE], [0.66, 12, EASE], [1.2, 0]]),
      rot('ear_r', [[0, 0], [0.16, 14, EASE], [0.4, -10, EASE], [0.66, 12, EASE], [1.2, 0]]),
      rot('arm_l', [[0, 0], [0.2, -46, EASE_OUT], [0.45, -20], [0.7, -46, EASE_OUT], [1.2, 0, EASE]]),
      rot('arm_r', [[0, 0], [0.2, 46, EASE_OUT], [0.45, 20], [0.7, 46, EASE_OUT], [1.2, 0, EASE]]),
      mov('foot_l', [[0, 0, 0], [0.3, -2, 5, EASE], [0.55, 0, 0, EASE], [0.8, -2, 4, EASE], [1.2, 0, 0]]),
      mov('foot_r', [[0, 0, 0], [0.3, 2, 5, EASE], [0.55, 0, 0, EASE], [0.8, 2, 4, EASE], [1.2, 0, 0]]),
    ],
  },
];

const namedBones = new Set(bones.map((b) => b.name));
for (const anim of animations) anim.bones = anim.bones.map((t) => ({ ...t, bone: bones.findIndex((b) => b.name === t.bone) }));
const project = {
  format: 'rigby-snapshot/1',
  name: 'Partner Pikachu',
  textureFilter: 'nearest',
  settings: { fps: 30, width: 480, height: 320, background: null, frame: null },
  bones: bones.map((b, i) => ({ name: b.name, length: 0, x: 0, y: 0, rotation: 0, scale_x: 1, scale_y: 1, ...(i === 0 ? {} : { parent: b.parent }), ...b })),
  slots,
  images,
  animations,
};

writeFileSync(join(workDir, 'project.json'), JSON.stringify(project, null, 2));

/* ----------------------------- ZIP (stored) ----------------------------- */
function zipStore(entries) {
  const localParts = [], centralParts = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8); local.writeUInt16LE(0, 10); local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26); local.writeUInt16LE(0, 28);
    localParts.push(local, nameBuf, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8); central.writeUInt16LE(0, 10); central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14); central.writeUInt32LE(crc, 16); central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24); central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBuf);
    offset += local.length + nameBuf.length + data.length;
  }
  const centralSize = centralParts.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, ...centralParts, end]);
}

const entries = [
  { name: 'project.json', data: Buffer.from(JSON.stringify(project, null, 2), 'utf8') },
  ...images.map((img) => ({ name: `images/${img.name}.png`, data: layers[img.name].png })),
];
const outPath = join(here, 'pikachu-partner.rigby');
writeFileSync(outPath, zipStore(entries));
writeFileSync(join(root, 'src/assets/rigby/pikachu-partner.rigby'), zipStore(entries));
console.log(`Wrote ${outPath} (${images.length} parts, ${animations.length} animations)`);
console.log(animations.map((a) => a.name).join(', '));
