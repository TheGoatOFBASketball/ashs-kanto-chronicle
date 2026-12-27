/**
 * GBA-style tile pipeline primitives.
 *
 * Hardware tile : 8x8 pixels, the smallest square the graphics hardware draws.
 * Metatile      : 2x2 hardware tiles = 16x16 pixels = one player step.
 * Tile index    : 0..4095 = primary tileset, 4096+ = secondary tileset
 *                 (refs at or above SECONDARY_BASE belong to the map's own secondary sheet).
 */
export const HARD_TILE = 8;
export const SHEET_COLS = 16;
export const SECONDARY_BASE = 4096;

export interface Pen {
  px(x: number, y: number, color: string): void;
  rect(x: number, y: number, w: number, h: number, color: string): void;
}

export function penOf(ctx: CanvasRenderingContext2D): Pen {
  return {
    px(x, y, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    },
    rect(x, y, w, h, color) {
      if (w <= 0 || h <= 0) return;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    },
  };
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** A tileset graphic: a sheet of 8x8 hardware tiles. Identical tiles are stored once. */
export class TileSheet {
  readonly cols = SHEET_COLS;
  canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rows = 16;
  private count = 0;
  private lookup = new Map<string, number>();

  constructor(readonly name: string) {
    this.canvas = makeCanvas(this.cols * HARD_TILE, this.rows * HARD_TILE);
    this.ctx = this.canvas.getContext('2d')!;
  }

  get tileCount(): number {
    return this.count;
  }

  private grow(): void {
    this.rows *= 2;
    const next = makeCanvas(this.cols * HARD_TILE, this.rows * HARD_TILE);
    const nctx = next.getContext('2d')!;
    nctx.imageSmoothingEnabled = false;
    nctx.drawImage(this.canvas, 0, 0);
    this.canvas = next;
    this.ctx = nctx;
  }

  addPixels(data: Uint8ClampedArray): number {
    let sig = '';
    for (let i = 0; i < data.length; i += 1) sig += String.fromCharCode(data[i]);
    const hit = this.lookup.get(sig);
    if (hit !== undefined) return hit;
    if (this.count >= this.rows * this.cols) this.grow();
    const idx = this.count;
    this.count += 1;
    const img = new ImageData(new Uint8ClampedArray(data), HARD_TILE, HARD_TILE);
    this.ctx.putImageData(img, (idx % this.cols) * HARD_TILE, Math.floor(idx / this.cols) * HARD_TILE);
    this.lookup.set(sig, idx);
    return idx;
  }

  /** Reads the 8x8 RGBA pixels of the tile stored at sheet position (sx, sy). */
  readTile(sx: number, sy: number): Uint8ClampedArray {
    return this.ctx.getImageData(sx, sy, HARD_TILE, HARD_TILE).data;
  }
}

export interface MetatileDef {
  /** Four hardware tile indices: [top-left, top-right, bottom-left, bottom-right]. */
  tiles: [number, number, number, number];
  solid: boolean;
  /** Optional alternate metatile for animation (legacy water). */
  alt?: number;
  /** Optional ordered animation frames (FireRed water): metatile ids played on a timer. */
  anim?: number[];
  kind?: string;
}

export interface MetaOpts {
  solid?: boolean;
  kind?: string;
}

let scratch: CanvasRenderingContext2D | null = null;

function scratchCtx(): CanvasRenderingContext2D {
  if (!scratch) {
    const c = makeCanvas(16, 16);
    scratch = c.getContext('2d', { willReadFrequently: true })!;
  }
  scratch.clearRect(0, 0, 16, 16);
  return scratch;
}

/** Cuts a 16x16 source region into four 8x8 hardware tiles and registers one metatile. */
export function metaFromRegion(
  sheet: TileSheet,
  isSecondary: boolean,
  metas: MetatileDef[],
  src: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  opts: MetaOpts = {},
): number {
  const tiles: [number, number, number, number] = [0, 0, 0, 0];
  for (let q = 0; q < 4; q += 1) {
    const img = src.getImageData(sx + (q & 1) * HARD_TILE, sy + (q >> 1) * HARD_TILE, HARD_TILE, HARD_TILE);
    const local = sheet.addPixels(img.data);
    tiles[q] = isSecondary ? SECONDARY_BASE + local : local;
  }
  const id = metas.length;
  metas.push({ tiles, solid: Boolean(opts.solid), kind: opts.kind });
  return id;
}

/** Paints a 16x16 metatile on a scratch canvas, then stores its four hardware tiles. */
export function addMetatile(
  sheet: TileSheet,
  isSecondary: boolean,
  metas: MetatileDef[],
  draw: (g: Pen) => void,
  opts: MetaOpts = {},
): number {
  const ctx = scratchCtx();
  draw(penOf(ctx));
  return metaFromRegion(sheet, isSecondary, metas, ctx, 0, 0, opts);
}
