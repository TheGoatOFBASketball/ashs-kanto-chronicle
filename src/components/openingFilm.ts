/**
 * Port of the FireRed intro film (scenes 1-3 of src/intro.c), stepped at 60 fps.
 *
 * Every timer, scroll register, sine table lookup, palette fade and animation
 * table below mirrors the game code so the film plays with the real FireRed
 * timing. Rendering is done in the 240x160 logical screen space (the caller
 * scales it 4x with smoothing off). The whole film sits inside the theatrical
 * band rows 32..127 because window 1 from the Game Freak logo scene stays on
 * for the entire intro; scene 3's entrance additionally opens window 0
 * (x < 120, no Gengar background layer) until Gengar has slid past x = 128.
 */
import type { OpeningArt } from './openingArt';

const FILM_W = 240;
const FILM_H = 160;
export const FILM_FPS = 60;

const BAND_Y = 32;
const BAND_H = 96;
const RAND_MULT = 1103515245;

/** gSineTable[x] = sin(x * PI / 128) in Q8.8 (src/trig.c). */
const SINE = new Int16Array(320);
for (let i = 0; i < 320; i += 1) SINE[i] = Math.round(Math.sin((i * Math.PI) / 128) * 256);

export type FilmCue = 'cry' | 'swipe' | 'leap' | 'impact';

/* ------------------------------------------------------------------ */
/* Palette fade (src/palette.c BeginNormalPaletteFade)                 */
/* ------------------------------------------------------------------ */

type FadeColor = 'white' | 'black';

class PalFade {
  active = false;
  y = 0;
  targetY = 0;
  deltaY = 2;
  delay = 0;
  delayCounter = 0;
  yDec = false;
  toggle = false;
  finishing = false;
  color: FadeColor = 'white';

  begin(delay: number, startY: number, targetY: number, color: FadeColor): void {
    this.deltaY = 2;
    let d = delay;
    if (d < 0) {
      this.deltaY += -d;
      d = 0;
    }
    this.delay = d;
    this.delayCounter = d;
    this.y = startY;
    this.targetY = targetY;
    this.yDec = !(startY < targetY);
    this.color = color;
    this.toggle = false;
    this.finishing = false;
    this.active = true;
    this.update();
  }

  update(): void {
    if (!this.active) return;
    if (this.finishing) {
      this.active = false;
      return;
    }
    if (!this.toggle) {
      if (this.delayCounter < this.delay) {
        this.delayCounter += 1;
        return;
      }
      this.delayCounter = 0;
    }
    this.toggle = !this.toggle;
    if (!this.toggle) {
      if (this.y === this.targetY) {
        this.finishing = true;
      } else {
        let v = this.y + (this.yDec ? -this.deltaY : this.deltaY);
        if (this.yDec ? v < this.targetY : v > this.targetY) v = this.targetY;
        this.y = v;
      }
    }
  }

  get alpha(): number {
    return this.y / 16;
  }
}

/* ------------------------------------------------------------------ */
/* Scene state                                                         */
/* ------------------------------------------------------------------ */

const NID_NORMAL = 0;
const NID_CRY = 1;
const NID_CROUCH = 2;
const NID_HOP = 3;
const NID_ATTACK = 4;

type NidCb = 'dummy' | 'enter' | 'cry' | 'recoil' | 'hop' | 'attack';

interface Nid {
  x: number;
  y: number;
  x2: number;
  y2: number;
  anim: number;
  cb: NidCb;
  /** The sprite's data[] array (same indices as the macros in intro.c). */
  d: number[];
}

const freshNid = (): Nid => ({ x: 0, y: 0, x2: 0, y2: 0, anim: NID_NORMAL, cb: 'dummy', d: [0, 0, 0, 0, 0, 0, 0, 0] });

interface Scene1 {
  state: number;
  timer: number;
  bgFrame: number;
  zoomTimer: number;
  zoomOn: boolean;
  grassFrame: number;
  grassTimer: number;
  exiting: boolean;
  tScroll: number;
}

interface Scene2 {
  state: number;
  timer: number;
  wideBgX: number;
  plantsX: number;
  gengarY: number;
  nidorinoY: number;
  panForest: boolean;
  panMons: boolean;
  closeUp: boolean;
}

interface Piece {
  img: 's3-gengar-tl' | 's3-gengar-tr' | 's3-gengar-bl' | 's3-gengar-br';
  cx: number;
  cy: number;
  /** OAM box size used for the centre-to-corner placement and affine anchor. */
  bw: number;
  bh: number;
  ax: number;
  ay: number;
}

interface Swipe {
  top: boolean;
  t: number;
  vis: boolean;
  alive: boolean;
}

interface Dust {
  x: number;
  y: number;
  sx: number;
  sy: number;
  spdx: number;
  spdy: number;
  invT: number;
  vis: boolean;
  state: number;
  animT: number;
  alive: boolean;
}

interface Scene3 {
  phase: 'entrance' | 'fight';
  state: number;
  timer: number;
  win0: boolean;
  white: boolean;
  treeX: number;
  slowScroll: boolean;
  scrollOn: boolean;
  gx: number;
  gy: number;
  gengarBgVisible: boolean;
  bounceOn: boolean;
  bouncePaused: boolean;
  bounceTimer: number;
  bounceState: number;
  enterOn: boolean;
  enterSpeed: number;
  enterMoves: number;
  landed: boolean;
  atkOn: boolean;
  atkState: number;
  atkTimer: number;
  atkSinIdx: number;
  atkBaseX: number;
  atkFrame: number;
  atkMultY: number;
  atkMultX: number;
  zooming: boolean;
  zoomStep: number;
  nidZoom: { x: number; y: number } | null;
  whiteBg: boolean;
  nid: Nid;
  grass: { x: number; y: number; baseX: number; veloc: number; state: number; alive: boolean };
  swipes: Swipe[];
  dust: Dust[];
  pieces: Piece[];
}

/* ------------------------------------------------------------------ */
/* Drawing helpers (240x160 logical pixels)                            */
/* ------------------------------------------------------------------ */

/** Draws a BG layer image scrolled by (scrollX, scrollY), wrapped like GBA BG maps, clipped to a rect. */
function drawWrapped(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  scrollX: number,
  scrollY: number,
  clipX: number,
  clipY: number,
  clipW: number,
  clipH: number,
): void {
  if (clipW <= 0 || clipH <= 0) return;
  const iw = img.width;
  const ih = img.height;
  // The layer is tiled over the whole 240x160 screen and anchored at the screen origin (BG scroll registers).
  const mod = (v: number, m: number): number => ((Math.floor(v) % m) + m) % m;
  const dx0 = clipX - mod(clipX + scrollX, iw);
  const dy0 = clipY - mod(clipY + scrollY, ih);
  ctx.save();
  ctx.beginPath();
  ctx.rect(clipX, clipY, clipW, clipH);
  ctx.clip();
  for (let dy = dy0; dy < clipY + clipH; dy += ih) {
    for (let dx = dx0; dx < clipX + clipW; dx += iw) ctx.drawImage(img, dx, dy);
  }
  ctx.restore();
}

function fillBand(ctx: CanvasRenderingContext2D, color: string, alpha = 1): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = color;
  ctx.fillRect(0, BAND_Y, FILM_W, BAND_H);
  ctx.restore();
}

/** OAM sprite: centre at (cx, cy), top-left at centre minus half the sprite size. */
function drawSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  frameX: number,
  frameY: number,
  fw: number,
  fh: number,
  cx: number,
  cy: number,
): void {
  ctx.drawImage(img, frameX, frameY, fw, fh, Math.floor(cx - fw / 2), Math.floor(cy - fh / 2), fw, fh);
}

/** Sprite (or OAM piece) scaled about its affine anchor; (cx, cy) is the OAM box centre. */
function drawAnchored(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  frameX: number,
  frameY: number,
  fw: number,
  fh: number,
  boxW: number,
  boxH: number,
  cx: number,
  cy: number,
  ax: number,
  ay: number,
  scale: number,
): void {
  const left = Math.floor(cx - boxW / 2);
  const top = Math.floor(cy - boxH / 2);
  if (scale === 1) {
    ctx.drawImage(img, frameX, frameY, fw, fh, left, top, fw, fh);
    return;
  }
  const px = left + ax;
  const py = top + ay;
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(scale, scale);
  ctx.drawImage(img, frameX, frameY, fw, fh, -ax, -ay, fw, fh);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Film simulator                                                      */
/* ------------------------------------------------------------------ */

export class FilmSim {
  done = false;
  private scene: 1 | 2 | 3 = 1;
  private white = false;
  /** True once the fight's background-only white fade has started; the background palettes stay white until CpuFill16 repaints them. */
  private bgWhite = false;
  private fade = new PalFade();
  private s1: Scene1 = { state: 0, timer: 0, bgFrame: 0, zoomTimer: 0, zoomOn: false, grassFrame: 0, grassTimer: 0, exiting: false, tScroll: 0 };
  private s2: Scene2 = { state: 0, timer: 0, wideBgX: 0, plantsX: 0, gengarY: 0x1ce00, nidorinoY: 0x2800, panForest: false, panMons: false, closeUp: false };
  private s3: Scene3 = this.freshScene3();
  /* Shared globals of the scene 3 fight sprites. */
  private recoilReturnTime = 16;
  private recoilJumpMult = 3;
  private recoilJumpDiv = 5;
  private recoilAnimDelay = 0;

  constructor(
    private readonly art: OpeningArt,
    private readonly cue: (c: FilmCue) => void = () => {},
  ) {}

  /** Caption beat: 0 for the forest build-up (scenes 1-2), 1 for the fight (scene 3). */
  get beat(): number {
    return this.scene === 3 ? 1 : 0;
  }

  private freshScene3(): Scene3 {
    return {
      phase: 'entrance',
      state: 0,
      timer: 0,
      win0: true,
      white: false,
      treeX: 0,
      slowScroll: false,
      scrollOn: false,
      gx: 0x1800,
      gy: 0x1f000,
      gengarBgVisible: false,
      bounceOn: false,
      bouncePaused: false,
      bounceTimer: 0,
      bounceState: 0,
      enterOn: false,
      enterSpeed: 0x400,
      enterMoves: 0,
      landed: false,
      atkOn: false,
      atkState: 0,
      atkTimer: 0,
      atkSinIdx: 64,
      atkBaseX: 0,
      atkFrame: 0,
      atkMultY: 6,
      atkMultX: 32,
      zooming: false,
      zoomStep: 0,
      nidZoom: null,
      whiteBg: false,
      nid: freshNid(),
      grass: { x: 296, y: 112, baseX: 0, veloc: 0, state: 0, alive: false },
      swipes: [],
      dust: [],
      pieces: [],
    };
  }

  /* ---------------------------- tick ---------------------------- */

  /** Advances the film by one frame (1/60 s). */
  tick(): void {
    if (this.done) return;
    const sc = this.scene;
    if (sc === 1) this.stepScene1();
    else if (sc === 2) this.stepScene2();
    else this.stepScene3();
    if (this.scene === sc && !this.done) {
      if (sc === 1) this.tasksScene1();
      else if (sc === 2) this.tasksScene2();
      else this.tasksScene3();
    }
    this.fade.update();
  }

  /* --------------------------- scene 1 --------------------------- */

  private stepScene1(): void {
    const s = this.s1;
    switch (s.state) {
      case 0: // palettes faded to white, background tiles queued
        this.white = true;
        s.state = 1;
        break;
      case 1: // grass tiles and map loaded
        s.state = 2;
        break;
      case 2: // show grass, start tasks, fade in from white
        s.state = 3;
        this.white = false;
        this.fade.begin(-2, 16, 0, 'white');
        break;
      case 3:
        if (!this.fade.active) {
          s.timer = 0;
          s.state = 4;
        }
        break;
      case 4:
        s.timer += 1;
        if (s.timer === 20) {
          // Scene1_Task_BgZoom + Scene1_StartGrassScrolling
          s.zoomOn = true;
          s.exiting = true;
        }
        if (s.timer >= 30) {
          // BlendPalettes(PALETTES_ALL & ~1, 16, RGB_WHITE), then scene 2
          this.white = true;
          this.scene = 2;
          this.s2.state = 0;
          this.s2.timer = 0;
        }
        break;
      default:
        break;
    }
  }

  private tasksScene1(): void {
    const s = this.s1;
    if (s.state < 2) return;
    // Scene1_Task_AnimateGrass
    s.grassTimer += 1;
    if (s.grassTimer > 5) {
      s.grassTimer = 0;
      s.grassFrame = (s.grassFrame + 1) % 3;
    }
    if (s.exiting) s.tScroll += 0x120;
    // Scene1_Task_BgZoom
    if (s.zoomOn) {
      s.zoomTimer += 1;
      if (s.zoomTimer > 3) {
        s.zoomTimer = 0;
        if (s.bgFrame < 2) s.bgFrame += 1;
      }
    }
  }

  /* --------------------------- scene 2 --------------------------- */

  private stepScene2(): void {
    const s = this.s2;
    switch (s.state) {
      case 0: // BlendPalettes white, background tiles queued
        this.white = true;
        s.state = 1;
        break;
      case 1: // background, plants and close-up tiles loaded; tasks and sprites created
        this.white = true;
        s.panForest = true;
        s.state = 2;
        break;
      case 2:
        this.white = false;
        this.fade.begin(-2, 16, 0, 'white');
        s.state = 3;
        break;
      case 3:
        if (!this.fade.active) {
          s.timer = 0;
          s.state = 4;
        }
        break;
      case 4:
        s.timer += 1;
        if (s.timer >= 60) {
          // Switch the background to its lower half (close-up) and pan Gengar and Nidorino
          s.timer = 0;
          s.panForest = false;
          s.closeUp = true;
          s.panMons = true;
          s.state = 5;
        }
        break;
      case 5:
        s.timer = 0;
        s.state = 6;
        break;
      case 6:
        s.timer += 1;
        if (s.timer >= 60) {
          s.panMons = false;
          this.scene = 3;
          // First scene 3 frame is the white flash (entrance state 0 sets this too).
          const s3 = this.freshScene3();
          s3.white = true;
          this.s3 = s3;
        }
        break;
      default:
        break;
    }
  }

  private tasksScene2(): void {
    const s = this.s2;
    // Scene2_Task_PanForest
    if (s.panForest) {
      s.wideBgX -= 0x0e0;
      s.plantsX += 0x110;
    }
    // Scene2_Task_PanMons
    if (s.panMons) {
      s.gengarY += 0x020;
      s.nidorinoY -= 0x024;
    }
  }

  /* --------------------------- scene 3 --------------------------- */

  private stepScene3(): void {
    if (this.s3.phase === 'entrance') this.entranceStep();
    else this.fightStep();
  }

  private entranceStep(): void {
    const s = this.s3;
    switch (s.state) {
      case 0: // palettes white, BG templates reset, window 0 opened
        s.white = true;
        s.win0 = true;
        s.treeX = 0;
        s.state = 1;
        break;
      case 1: // Gengar bounce layer loaded; Gengar background starts off-screen left
        s.gx = 0x1800;
        s.gy = 0x1f000;
        s.state = 2;
        break;
      case 2: // BlendPalettes(..., 0, white): show the scene and start everything sliding in
        s.white = false;
        s.gengarBgVisible = true;
        s.bounceOn = true;
        s.bouncePaused = false;
        s.bounceTimer = 0;
        s.bounceState = 0;
        s.nid = freshNid();
        this.startNidEntrance(0, 180, 52);
        s.enterOn = true;
        s.enterSpeed = 0x400;
        s.enterMoves = 0;
        s.scrollOn = true;
        s.timer = 0;
        s.state = 3;
        break;
      case 3:
        s.timer += 1;
        if (s.timer === 16) this.createGrass();
        if (s.nid.cb !== 'enter' && !s.enterOn) {
          s.phase = 'fight';
          s.state = 0;
          s.timer = 0;
        }
        break;
      default:
        break;
    }
  }

  private fightStep(): void {
    const s = this.s3;
    switch (s.state) {
      case 0:
        s.timer = 0;
        s.state += 1;
        break;
      case 1:
        s.timer += 1;
        if (s.timer > 30) {
          this.startNidCry();
          s.state += 1;
        }
        break;
      case 2:
        if (s.nid.cb === 'dummy') {
          s.timer = 0;
          s.state += 1;
        }
        break;
      case 3:
        s.timer += 1;
        if (s.timer > 30) {
          s.bouncePaused = true;
          this.startGengarAttack();
          s.timer = 0;
          s.state += 1;
        }
        break;
      case 4:
        if (s.landed) {
          this.startNidRecoil();
          s.state += 1;
        }
        break;
      case 5:
        if (s.nid.cb === 'dummy') {
          s.bouncePaused = false;
          s.timer = 0;
          s.state += 1;
        }
        break;
      case 6:
        s.timer += 1;
        if (s.timer > 16) {
          this.startNidHop(8, 12, 5);
          s.state += 1;
        }
        break;
      case 7:
        if (s.nid.cb === 'dummy') {
          this.startNidHop(8, 12, 5);
          s.state += 1;
        }
        break;
      case 8:
        if (s.nid.cb === 'dummy') {
          s.timer = 0;
          s.state += 1;
        }
        break;
      case 9:
        s.timer += 1;
        if (s.timer > 20) {
          this.startNidAttack();
          s.timer = 0;
          s.state += 1;
        }
        break;
      case 10:
        if (s.bounceState === 0) {
          s.bouncePaused = true;
          this.createPieces();
          s.state += 1;
        }
        break;
      case 11:
        s.gengarBgVisible = false;
        s.timer = 0;
        s.state += 1;
        break;
      case 12:
        s.timer += 1;
        if (s.timer === 48) {
          this.bgWhite = true;
          this.fade.begin(2, 0, 16, 'white'); // BG palettes 1 and 2 fade to white
        }
        if (s.timer > 120) {
          this.startZoom();
          s.state += 1;
          s.timer = 0;
        }
        break;
      case 13:
        s.timer += 1;
        if (s.timer > 8) {
          s.whiteBg = true; // CpuFill16(RGB_WHITE, BG palettes 1 and 2)
          this.fade.begin(-2, 0, 16, 'black');
          s.state += 1;
        }
        break;
      case 14:
        if (!this.fade.active) {
          s.timer = 0;
          s.state += 1;
        }
        break;
      case 15:
        s.timer += 1;
        if (s.timer > 60) this.done = true;
        break;
      default:
        break;
    }
  }

  private tasksScene3(): void {
    const s = this.s3;
    // Scene3_Task_BgScroll
    if (s.scrollOn) s.treeX -= s.slowScroll ? 0x020 : 0x400;
    // Scene3_Task_GengarBounce
    if (s.bounceOn && !s.bouncePaused) {
      s.bounceTimer += 1;
      if (s.bounceTimer >= 30) {
        s.bounceTimer = 0;
        s.bounceState ^= 1;
        s.gy = (s.bounceState << 15) + 0x1f000;
      }
    }
    // Scene3_Task_GengarEnter
    if (s.enterOn) {
      s.enterMoves += 1;
      if (s.enterMoves >= 40 && s.enterSpeed > 16) s.enterSpeed -= 16;
      s.gx += s.enterSpeed;
      if (s.gx >= 0x8000) s.win0 = false;
      if (s.gx >= 0xef00) {
        s.gx = 0xef00;
        s.enterOn = false;
      }
    }
    // Scene3_Task_GengarAttack
    if (s.atkOn) this.updateGengarAttack();
    // Nidorino sprite callback
    if (s.nid.cb !== 'dummy') this.updateNid();
    // Grass sprite
    if (s.grass.alive) this.updateGrass();
    // Recoil dust sprites
    for (const d of s.dust) if (d.alive) this.updateDust(d);
    if (s.dust.some((d) => !d.alive)) s.dust = s.dust.filter((d) => d.alive);
    // Swipe sprites
    for (const w of s.swipes) if (w.alive) this.updateSwipe(w);
    if (s.swipes.some((w) => !w.alive)) s.swipes = s.swipes.filter((w) => w.alive);
    // Zoom affine animation (AFFINEANIMCMD_FRAME(32, 32, 0, 8))
    if (s.zooming) s.zoomStep = Math.min(8, s.zoomStep + 1);
  }

  /* --------------------- scene 3: Nidorino ---------------------- */

  private startNidEntrance(xStart: number, xEnd: number, time: number): void {
    const n = this.s3.nid;
    n.d[0] = xStart << 4; // sX
    n.d[1] = Math.trunc(((xEnd - xStart) << 4) / time); // sSpeed
    n.d[2] = time; // sTime
    n.d[3] = xEnd; // sTargetX
    n.d[4] = 0; // sTimer
    n.x = xStart;
    n.y = 100;
    n.cb = 'enter';
  }

  private startNidCry(): void {
    const n = this.s3.nid;
    n.anim = NID_CROUCH;
    n.d[0] = 0; // sState
    n.d[1] = 0; // sStateTimer
    n.y2 = 3;
    n.cb = 'cry';
  }

  private startNidRecoil(): void {
    const n = this.s3.nid;
    this.recoilReturnTime = 16;
    this.recoilJumpMult = 3;
    this.recoilJumpDiv = 5;
    this.recoilAnimDelay = 0;
    n.anim = NID_CROUCH;
    n.d[0] = 0; // sState
    n.d[1] = 0; // sStateTimer
    n.d[2] = 0; // sOffsetX
    n.d[3] = 0; // sSinIdx
    n.d[4] = 0; // sLandTimer
    n.d[5] = 0; // sSlowdownTimer
    n.d[7] = 40; // sSpeedX
    n.cb = 'recoil';
  }

  private startNidHop(time: number, targetX: number, heightShift: number): void {
    const n = this.s3.nid;
    n.d[0] = 0; // sState
    n.d[1] = time; // sAirTime
    n.d[2] = n.x2 << 4; // sOffsetX
    n.d[3] = Math.trunc((targetX << 4) / time); // sSpeedX
    n.d[4] = 0; // sSinIdx
    n.d[5] = Math.trunc(0x800 / time); // sSpeedY
    n.d[6] = 0; // sTimer
    n.d[7] = heightShift;
    n.anim = NID_CROUCH;
    n.cb = 'hop';
  }

  private startNidAttack(): void {
    const n = this.s3.nid;
    n.d[0] = 0; // sState
    n.d[1] = 0; // sTimer
    n.d[2] = 0; // sShakeTimer
    n.d[3] = 0;
    n.d[4] = 0;
    n.d[5] = 0;
    n.x += n.x2;
    n.x2 = 0;
    this.recoilAnimDelay = 40;
    this.recoilJumpMult = 3;
    this.recoilJumpDiv = 4;
    n.d[7] = 36; // sSpeed
    n.anim = NID_CROUCH;
    n.cb = 'attack';
  }

  private updateNid(): void {
    const n = this.s3.nid;
    const d = n.d;
    switch (n.cb) {
      case 'enter': // Scene3_SpriteCB_NidorinoEnter
        d[4] += 1;
        if (d[4] >= 40 && d[1] > 1) d[1] -= 1;
        d[0] += d[1];
        n.x = d[0] >> 4;
        if (n.x >= d[3]) {
          n.x = d[3];
          n.cb = 'dummy';
        }
        break;
      case 'cry': // SpriteCB_NidorinoCry
        if (d[0] === 0) {
          d[1] += 1;
          if (d[1] > 8) {
            n.anim = NID_CRY;
            n.y2 = 0;
            d[0] += 1;
          }
        } else if (d[0] === 1) {
          this.cue('cry');
          d[1] = 0;
          d[0] += 1;
        } else {
          d[2] += 1;
          if (d[2] > 1) {
            d[2] = 0;
            n.y2 = n.y2 === 0 ? 1 : 0;
          }
          d[1] += 1;
          if (d[1] > 48) {
            n.anim = NID_NORMAL;
            n.y2 = 0;
            n.cb = 'dummy';
          }
        }
        break;
      case 'recoil': // SpriteCB_NidorinoRecoil
        if (d[0] === 0) {
          d[1] += 1;
          if (d[1] > 4) {
            n.anim = NID_HOP;
            d[0] += 1;
          }
        } else if (d[0] === 1) {
          d[2] += d[7];
          d[3] += 8;
          n.x2 = d[2] >> 4;
          n.y2 = -((SINE[(d[3] + 256) % 256] * this.recoilJumpMult) >> this.recoilJumpDiv);
          d[5] += 1;
          if (d[5] > this.recoilAnimDelay) {
            d[5] = 0;
            d[7] -= 1;
          }
          d[4] += 1;
          if (d[4] > 15) {
            n.anim = NID_CROUCH;
            d[1] = 0;
            d[6] = 0x4757; // sRandSeed
            d[7] = 28;
            d[0] += 1;
          }
        } else if (d[0] === 2) {
          d[2] += d[7];
          n.x2 = d[2] >> 4;
          d[1] += 1;
          if (d[1] > 6) {
            this.createDust(n.x + n.x2, n.y + n.y2, d[6]);
            d[6] = (Math.imul(d[6], RAND_MULT) << 16) >> 16;
          }
          if (d[1] > 12) {
            n.anim = NID_NORMAL;
            d[1] = 0;
            d[0] += 1;
          }
        } else {
          d[1] += 1;
          if (d[1] > 16) this.startNidHop(this.recoilReturnTime, -n.x2, 4);
        }
        break;
      case 'hop': // SpriteCB_NidorinoHop
        if (d[0] === 0) {
          d[6] += 1;
          if (d[6] > 4) {
            n.anim = NID_HOP;
            d[6] = 0;
            d[0] += 1;
          }
        } else if (d[0] === 1) {
          d[1] -= 1;
          if (d[1] !== 0) {
            d[2] += d[3];
            d[4] += d[5];
            n.x2 = d[2] >> 4;
            n.y2 = -(SINE[d[4] >> 4] >> d[7]);
          } else {
            n.x2 = (((d[2] << 16) >> 16) >> 4);
            n.y2 = 0;
            n.anim = NID_CROUCH;
            if (d[7] === 5) {
              n.cb = 'dummy';
            } else {
              d[6] = 0;
              d[0] += 1;
            }
          }
        } else {
          d[6] += 1;
          if (d[6] > 4) {
            n.anim = NID_NORMAL;
            n.cb = 'dummy';
          }
        }
        break;
      case 'attack': // SpriteCB_NidorinoAttack
        if (d[0] === 0) {
          d[1] += 1;
          if (d[1] & 1) {
            d[2] += 1;
            if (d[2] & 1) n.x2 += 1;
            else n.x2 -= 1;
          }
          if (d[1] > 17) {
            d[1] = 0;
            d[0] += 1;
          }
        } else if (d[0] === 1) {
          d[1] += 1;
          if (d[1] >= this.recoilAnimDelay) {
            n.anim = NID_ATTACK;
            d[1] = 0;
            d[2] = 0;
            d[0] += 1;
            this.cue('leap');
          }
        } else {
          d[1] += d[7];
          n.x2 = -(d[1] >> 4);
          n.y2 = -((SINE[d[1] >> 4] * this.recoilJumpMult) >> this.recoilJumpDiv);
          d[2] += 1;
          if (d[7] > 12) d[7] -= 1;
          if (d[1] >> 4 > 63) {
            n.cb = 'dummy';
            this.cue('impact');
          }
        }
        break;
      default:
        break;
    }
  }

  /* ------------------ scene 3: grass, dust, swipes -------------- */

  private createGrass(): void {
    this.s3.grass = { x: 296, y: 112, baseX: 0, veloc: 0, state: 0, alive: true };
  }

  private updateGrass(): void {
    const g = this.s3.grass;
    if (g.state === 0) {
      g.baseX = g.x << 5;
      g.veloc = 160;
      g.state = 1;
    }
    if (g.state === 1) {
      g.baseX -= g.veloc;
      g.x = g.baseX >> 5;
      if (g.x <= 52) {
        this.s3.slowScroll = true;
        g.state = 2;
      }
    } else {
      g.baseX -= 32;
      g.x = g.baseX >> 5;
      if (g.x <= -32) g.alive = false;
    }
  }

  private createDust(x: number, y: number, seed: number): void {
    let s16 = seed;
    for (let i = 0; i < 2; i += 1) {
      this.s3.dust.push({
        x: x - 22,
        y: y + 24,
        sx: 0,
        sy: 0,
        spdx: (s16 % 13) + 8,
        spdy: s16 % 3,
        invT: i,
        vis: true,
        state: 0,
        animT: 0,
        alive: true,
      });
      s16 = (Math.imul(s16, RAND_MULT) << 16) >> 16;
    }
  }

  private updateDust(d: Dust): void {
    if (d.state === 0) {
      d.sx = d.x << 4;
      d.sy = d.y << 4;
      d.state = 1;
    }
    d.sx -= d.spdx;
    d.sy += d.spdy;
    d.x = d.sx >> 4;
    d.y = d.sy >> 4;
    d.animT += 1;
    if (d.animT >= 38) {
      d.alive = false;
      return;
    }
    d.invT += 1;
    if (d.invT > 1) {
      d.invT = 0;
      d.vis = !d.vis;
    }
  }

  private updateSwipe(w: Swipe): void {
    w.t += 1;
    if (w.t >= 12) {
      w.alive = false;
      return;
    }
    w.vis = w.t % 2 === 0;
  }

  /* -------------------- scene 3: Gengar ------------------------- */

  private startGengarAttack(): void {
    const s = this.s3;
    s.landed = false;
    s.atkOn = true;
    s.atkState = 0;
    s.atkTimer = 0;
    s.atkSinIdx = 64;
    s.atkBaseX = s.gx;
    s.atkFrame = 0;
    s.atkMultY = 6;
    s.atkMultX = 32;
  }

  private updateGengarAttack(): void {
    const s = this.s3;
    switch (s.atkState) {
      case 0:
        s.atkFrame = 2; // Gengar raises its arm
        s.atkTimer = 0;
        s.atkMultY = 6;
        s.atkMultX = 32;
        s.atkState += 1;
        break;
      case 1:
        s.atkSinIdx -= 2;
        s.atkTimer += 1;
        if (s.atkTimer > 15) {
          s.atkTimer = 0;
          s.atkState += 1;
        }
        break;
      case 2:
        s.atkTimer += 1;
        if (s.atkTimer === 14) {
          s.landed = true;
          this.cue('swipe');
        }
        if (s.atkTimer > 15) {
          s.atkTimer = 0;
          s.atkState += 1;
        }
        break;
      case 3:
        s.atkSinIdx += 8;
        s.atkTimer += 1;
        if (s.atkTimer === 4) {
          this.createSwipes();
          s.atkMultY = 32;
          s.atkMultX = 48;
          s.atkFrame = 3; // Gengar swipes its arm down
        }
        if (s.atkTimer > 7) {
          s.atkTimer = 0;
          s.atkState += 1;
        }
        break;
      case 4:
        s.atkSinIdx -= 8;
        s.atkTimer += 1;
        if (s.atkTimer > 3) {
          s.atkFrame = 0;
          s.atkSinIdx = 64;
          s.atkTimer = 0;
          s.atkState += 1;
        }
        break;
      default:
        s.atkOn = false;
        return;
    }
    const sinIdx = s.atkSinIdx;
    const xSub = -((SINE[sinIdx + 64] * s.atkMultX) >> 8);
    const ySub = s.atkMultY - ((SINE[sinIdx] * s.atkMultY) >> 8);
    // Scene3_ApplyGengarAnim
    s.gy = (s.atkFrame << 15) + 0x1f000;
    s.gx = s.atkBaseX;
    s.gx -= xSub << 8;
    s.gy -= ySub << 8;
  }

  private createSwipes(): void {
    this.s3.swipes = [
      { top: true, t: 0, vis: false, alive: true },
      { top: false, t: 0, vis: false, alive: true },
    ];
  }

  private createPieces(): void {
    this.s3.pieces = [
      { img: 's3-gengar-tl', cx: 49, cy: 72, bw: 64, bh: 64, ax: 63, ay: 63 },
      { img: 's3-gengar-tr', cx: 97, cy: 72, bw: 32, bh: 64, ax: 0, ay: 63 },
      { img: 's3-gengar-bl', cx: 49, cy: 136, bw: 64, bh: 64, ax: 63, ay: 0 },
      { img: 's3-gengar-br', cx: 97, cy: 136, bw: 32, bh: 64, ax: 0, ay: 0 },
    ];
  }

  private startZoom(): void {
    const s = this.s3;
    const n = s.nid;
    n.x += n.x2;
    n.y += n.y2;
    n.cb = 'dummy';
    s.nidZoom = { x: n.x, y: n.y };
    s.zooming = true;
    s.zoomStep = 0;
  }

  /* ---------------------------- render --------------------------- */

  /** Draws the current film frame in 240x160 screen pixels. */
  draw(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, FILM_W, FILM_H);
    ctx.beginPath();
    ctx.rect(0, 0, FILM_W, FILM_H);
    ctx.clip();
    if (this.scene === 1) this.drawScene1(ctx);
    else if (this.scene === 2) this.drawScene2(ctx);
    else this.drawScene3(ctx);
    ctx.restore();
  }

  private drawScene1(ctx: CanvasRenderingContext2D): void {
    const s = this.s1;
    drawWrapped(ctx, this.art['s1-bg'], 0, s.bgFrame * 128, 0, BAND_Y, FILM_W, BAND_H);
    const grassY = Math.floor(((s.grassFrame << 15) - s.tScroll) / 256);
    drawWrapped(ctx, this.art['s1-grass'], 0, grassY, 0, BAND_Y, FILM_W, BAND_H);
    if (this.white) fillBand(ctx, '#fff');
    else if (this.fade.active) fillBand(ctx, '#fff', this.fade.alpha);
  }

  private drawScene2(ctx: CanvasRenderingContext2D): void {
    const s = this.s2;
    if (!s.closeUp) {
      drawWrapped(ctx, this.art['s2-bg'], Math.floor(s.wideBgX / 256), 0, 0, BAND_Y, FILM_W, BAND_H);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, BAND_Y, FILM_W, BAND_H);
      ctx.clip();
      drawSprite(ctx, this.art['s2-nidorino'], 0, 0, 64, 64, 168, 80);
      drawSprite(ctx, this.art['s2-gengar'], 0, 0, 64, 64, 72, 80);
      ctx.restore();
      drawWrapped(ctx, this.art['s2-plants'], Math.floor(s.plantsX / 256), 0, 0, BAND_Y, FILM_W, BAND_H);
    } else {
      drawWrapped(ctx, this.art['s2-bg'], 0, 256, 0, BAND_Y, FILM_W, BAND_H);
      drawWrapped(ctx, this.art['s2-gengar-close'], 0, Math.floor(s.gengarY / 256), 0, BAND_Y, FILM_W, BAND_H);
      drawWrapped(ctx, this.art['s2-nidorino-close'], 0, Math.floor(s.nidorinoY / 256), 0, BAND_Y, FILM_W, BAND_H);
    }
    if (this.white) fillBand(ctx, '#fff');
    else if (this.fade.active) fillBand(ctx, '#fff', this.fade.alpha);
  }

  private drawScene3(ctx: CanvasRenderingContext2D): void {
    const s = this.s3;
    if (s.white) {
      fillBand(ctx, '#fff');
      return;
    }
    // Background trees (BG1, palette slot 1)
    if (s.whiteBg) {
      fillBand(ctx, '#fff');
    } else {
      drawWrapped(ctx, this.art['s3-bg'], Math.floor(s.treeX / 256), 0, 0, BAND_Y, FILM_W, BAND_H);
      if (this.bgWhite) fillBand(ctx, '#fff', this.fade.alpha);
    }
    // Gengar bounce layer (BG0, palette slot 5); hidden in the left half while window 0 is open
    if (s.gengarBgVisible) {
      const clipX = s.win0 ? 120 : 0;
      drawWrapped(
        ctx,
        this.art['s3-gengar-bg'],
        Math.floor(s.gx / 256),
        Math.floor(s.gy / 256),
        clipX,
        BAND_Y,
        FILM_W - clipX,
        BAND_H,
      );
    }
    // Sprites
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, BAND_Y, FILM_W, BAND_H);
    ctx.clip();
    const n = s.nid;
    if (s.zooming || s.nidZoom) {
      const scale = (256 + 32 * s.zoomStep) / 256;
      const pos = s.nidZoom ?? { x: n.x + n.x2, y: n.y + n.y2 };
      drawAnchored(ctx, this.art['s3-nidorino'], 0, n.anim * 64, 64, 64, 64, 64, pos.x, pos.y, 0, 42, scale);
    } else {
      drawSprite(ctx, this.art['s3-nidorino'], 0, n.anim * 64, 64, 64, n.x + n.x2, n.y + n.y2);
    }
    // Grass clump (in front of everything)
    if (s.grass.alive) drawSprite(ctx, this.art['s3-grass'], 0, 0, 64, 32, s.grass.x, s.grass.y);
    // Gengar's swipe
    for (const w of s.swipes) {
      if (!w.vis) continue;
      const frameY = w.t <= 8 ? 0 : 64;
      if (w.top) drawSprite(ctx, this.art['s3-swipe'], 0, frameY, 32, 64, 132, 78);
      else drawSprite(ctx, this.art['s3-swipe'], 0, 128 + (w.t <= 8 ? 0 : 16), 32, 16, 132, 118);
    }
    // Recoil dust
    for (const d of s.dust) {
      if (!d.alive || !d.vis) continue;
      const frameY = Math.min(3, Math.floor((d.animT - 1) / 10)) * 16;
      drawSprite(ctx, this.art['s3-dust'], 0, frameY, 16, 16, d.x, d.y);
    }
    // Gengar's front pieces (swipe follow-up and the final zoom)
    if (s.pieces.length > 0) {
      const scale = s.zooming ? (256 + 32 * s.zoomStep) / 256 : 1;
      for (const p of s.pieces) {
        const img = this.art[p.img];
        drawAnchored(ctx, img, 0, 0, img.width, img.height, p.bw, p.bh, p.cx, p.cy, p.ax, p.ay, scale);
      }
    }
    ctx.restore();
    // Final fade to black (after the background palettes were painted white)
    if (s.whiteBg) {
      const a = this.fade.active ? this.fade.alpha : 1;
      fillBand(ctx, '#000', a);
    }
  }
}
