import { useEffect, useRef, useState } from 'react';
import type { AudioEngine } from '../game/audio';
import { loadOpeningArt, type OpeningArt } from './openingArt';
import { FILM_FPS, FilmSim } from './openingFilm';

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
 * FireRed-style new-game opening, drawn with the real FireRed art.
 * First the Gengar vs. Nidorino intro film (src/intro.c, scenes 1-3), then the
 * Pikachu guide and Professor Oak's speech (data/text/new_game_intro.inc,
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
/* Canvas helpers (all drawing happens in the 240x160 GBA screen)      */
/* ------------------------------------------------------------------ */

const TAU = Math.PI * 2;
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** OAM sprite: centre at (cx, cy), top-left at centre minus half the sprite size. */
function drawFrame(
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

function orb(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  if (r <= 0) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** Expanding white burst used when a Poké Ball opens or closes (q = 0..1). */
function burst(ctx: CanvasRenderingContext2D, cx: number, cy: number, q: number): void {
  if (q <= 0 || q >= 1) return;
  orb(ctx, cx, cy, 12 + q * 40, `rgba(255, 255, 255, ${(0.8 * (1 - q)).toFixed(3)})`);
  ctx.strokeStyle = `rgba(255, 255, 255, ${(0.9 * (1 - q)).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 8 + q * 44, 0, TAU);
  ctx.stroke();
}

/** Poké Ball sprite (16x16 frames drawn at 2x like the affine-scaled GBA sprite). */
function drawBall(ctx: CanvasRenderingContext2D, art: OpeningArt, x: number, y: number, frame: number): void {
  ctx.drawImage(art.pokeball, 0, frame * 16, 16, 16, Math.round(x) - 16, Math.round(y) - 16, 32, 32);
}

/* ------------------------------------------------------------------ */
/* Pikachu guide pages (src/oak_speech.c sprite anims)                 */
/* ------------------------------------------------------------------ */

/** sPikachuIntro_PikachuEars_Anim: frame index + duration in frames. */
const EARS_SEQ: Array<[number, number]> = [
  [0, 60], [0, 60], [0, 60], [0, 60], [0, 60], [0, 60], [1, 12], [0, 12], [1, 12],
  [0, 60], [0, 60], [0, 60], [1, 12], [0, 12], [1, 12],
];
/** sPikachuIntro_PikachuEyes_Anim. */
const EYES_SEQ: Array<[number, number]> = [
  [0, 60], [0, 60], [0, 60], [0, 60], [0, 60], [1, 8], [0, 8], [1, 8],
  [0, 60], [0, 60], [0, 60], [1, 8], [0, 8], [1, 8],
];
const seqLen = (seq: Array<[number, number]>): number => seq.reduce((n, [, d]) => n + d, 0);
const EARS_LEN = seqLen(EARS_SEQ);
const EYES_LEN = seqLen(EYES_SEQ);

function seqFrame(seq: Array<[number, number]>, len: number, tick: number): number {
  let t = ((tick % len) + len) % len;
  for (const [frame, dur] of seq) {
    if (t < dur) return frame;
    t -= dur;
  }
  return seq[0][0];
}

/** Pikachu peeks over the page at top-left; body, ears and eyes are three sprites. */
function drawPikachuPage(ctx: CanvasRenderingContext2D, art: OpeningArt, tick: number): void {
  ctx.drawImage(art['pika-bg'], 0, 0);
  const body = Math.floor(tick / 30) % 2; // 30 frames per body frame
  const ears = seqFrame(EARS_SEQ, EARS_LEN, tick);
  const eyes = seqFrame(EYES_SEQ, EYES_LEN, tick);
  drawFrame(ctx, art['pika-body'], 0, body * 32, 32, 32, 16, 17);
  // SpriteCB_Pikachu: the ears and eyes bob with the body frame.
  drawFrame(ctx, art['pika-ears'], 0, ears * 16, 32, 16, 16, 9 + body);
  drawFrame(ctx, art['pika-eyes'], eyes * 16, 0, 16, 8, 24, 13 + body);
}

/* ------------------------------------------------------------------ */
/* Professor Oak's speech pages (src/oak_speech.c)                     */
/* ------------------------------------------------------------------ */

const NIDORAN_X = 96; // sprite centre (oak_speech.c: CreateSprite(..., 96, 96, 1))
const NIDORAN_Y = 96;

// Seconds after the page appears. Shared by the drawing and the sound cues.
const REL_ORB = 0.5; // page 5: ball flies in
const REL_OPEN = 0.92; // page 5: ball opens, Nidoran♀ appears
const REL_CALL = REL_OPEN + 0.55; // page 5: call ticks start, cry sound
const RET_ORB = 0.1; // page 9: ball flies in

/**
 * Oak's page scene: mint background, Oak's portrait at (88, 16), the three
 * platform sprites at y = 112 and Nidoran♀ at (96, 96).
 * Nidoran♀ comes out of its Poké Ball on page 5 ("…is inhabited far and wide…")
 * and is called back on page 9 ("But first…").
 */
function drawOakPage(ctx: CanvasRenderingContext2D, art: OpeningArt, oakIdx: number, age: number): void {
  ctx.drawImage(art['oak-bg'], 0, 0);
  ctx.drawImage(art['oak-pic'], 88, 16);
  for (let i = 0; i < 3; i += 1) drawFrame(ctx, art.platform, 0, i * 32, 32, 32, i * 32 + 88, 112);

  const drawNidoran = (alpha = 1, dy = 0): void => {
    ctx.save();
    ctx.globalAlpha = alpha;
    drawFrame(ctx, art['nidoran-f'], 0, 0, 64, 64, NIDORAN_X, NIDORAN_Y + dy);
    ctx.restore();
  };

  if (oakIdx === 5) {
    // Release: ball arc in, opens in a white burst, Nidoran♀ appears with a small call.
    if (age >= REL_OPEN) {
      const t = age - REL_OPEN;
      const appear = clamp01(t / 0.3);
      drawNidoran(appear);
      if (t < 0.32) burst(ctx, NIDORAN_X, NIDORAN_Y, t / 0.32);
      if (t < 0.4) drawBall(ctx, art, NIDORAN_X, 100 + (t / 0.4) * 24, 1);
      // Little white call ticks beside Nidoran♀ after it settles.
      if (age >= REL_CALL && age < REL_CALL + 0.4) {
        const q = (age - REL_CALL) / 0.4;
        const a = Math.sin(Math.PI * q);
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.85 * a).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        for (let k = 0; k < 3; k += 1) {
          const sx = NIDORAN_X - 20 - k * 4;
          const sy = NIDORAN_Y - 22 - k * 6;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - 6, sy - 5);
          ctx.moveTo(sx, sy + 2);
          ctx.lineTo(sx - 7, sy + 3);
          ctx.stroke();
        }
      }
    } else if (age >= REL_ORB) {
      const p = (age - REL_ORB) / (REL_OPEN - REL_ORB);
      const bx = lerp(68, NIDORAN_X, p);
      const by = lerp(154, 100, p) - Math.sin(Math.PI * p) * 30;
      drawBall(ctx, art, bx, by, Math.floor(age * 20) % 2);
    }
  } else if (oakIdx > 5 && oakIdx < 9) {
    drawNidoran();
  } else if (oakIdx === 9) {
    // Return: ball comes in, Nidoran♀ is drawn into it, the ball tumbles away.
    const T0 = RET_ORB;
    const T1 = 0.38;
    const T2 = 0.72;
    const T3 = 1.12;
    if (age < T1) {
      drawNidoran();
      if (age >= T0) {
        const p = (age - T0) / (T1 - T0);
        const bx = lerp(68, NIDORAN_X, p);
        const by = lerp(154, 100, p) - Math.sin(Math.PI * p) * 26;
        drawBall(ctx, art, bx, by, Math.floor(age * 20) % 2);
      }
    } else if (age < T2) {
      const q = (age - T1) / (T2 - T1);
      drawNidoran(1 - q, -q * 12);
      drawBall(ctx, art, NIDORAN_X, 100, 1);
      burst(ctx, NIDORAN_X, NIDORAN_Y, q * 0.8);
    } else if (age < T3) {
      const q = (age - T2) / (T3 - T2);
      drawBall(ctx, art, NIDORAN_X - q * 26, 100 + q * q * 70, Math.floor(age * 20) % 2);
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
  const filmBeatRef = useRef(0);
  const pagesAtRef = useRef(performance.now());
  const pageAtRef = useRef(performance.now());
  const oakCueRef = useRef({ page: -1, drop: false, call: false, back: false });
  const artRef = useRef<OpeningArt | null>(null);
  const simRef = useRef<FilmSim | null>(null);
  const animRef = useRef({ acc: 0 });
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

    const cue = (c: 'cry' | 'swipe' | 'leap' | 'impact'): void => {
      if (c === 'cry') audio.cry();
      else if (c === 'leap') audio.orbThrow();
      else audio.hit(true);
    };

    // Load the FireRed art, then build the film simulator around it.
    loadOpeningArt()
      .then((art) => {
        if (!alive) return;
        artRef.current = art;
        simRef.current = new FilmSim(art, cue);
      })
      .catch(() => {
        // Never leave a dead black canvas: skip the film and go to the story pages.
        if (alive) finishFilmRef.current();
      });

    const draw = (now: number) => {
      if (!alive) return;
      // Slow frames still play in real time; a gap over 0.5 s (hidden tab) pauses the film.
      const gap = Math.max(0, (now - last) / 1000);
      const dt = gap > 0.5 ? 0 : Math.min(0.12, gap);
      last = now;
      // The canvas is 960x640 device pixels: 4x the 240x160 GBA screen.
      ctx.setTransform(4, 0, 0, 4, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, 240, 160);

      const art = artRef.current;
      if (phaseRef.current === 'film') {
        const sim = simRef.current;
        if (sim && art) {
          animRef.current.acc += dt;
          let steps = Math.floor(animRef.current.acc * FILM_FPS);
          animRef.current.acc -= steps / FILM_FPS;
          if (steps > 8) steps = 8;
          while (steps > 0 && !sim.done) {
            sim.tick();
            steps -= 1;
          }
          const beat = sim.beat;
          if (beat !== filmBeatRef.current) {
            filmBeatRef.current = beat;
            setFilmBeat(beat);
          }
          sim.draw(ctx);
          if (sim.done) finishFilmRef.current();
        }
      } else {
        const p = pageRef.current;
        const pageAge = (now - pageAtRef.current) / 1000;
        if (art) {
          if (PAGES[p].stage === 'pikachu') {
            const tick = Math.floor(((now - pagesAtRef.current) / 1000) * FILM_FPS);
            drawPikachuPage(ctx, art, tick);
          } else {
            const oakIdx = p - OAK_START;
            drawOakPage(ctx, art, oakIdx, pageAge);
            const cueState = oakCueRef.current;
            if (cueState.page !== oakIdx) oakCueRef.current = { page: oakIdx, drop: false, call: false, back: false };
            const c = oakCueRef.current;
            if (oakIdx === 5 && pageAge >= REL_ORB && !c.drop) {
              c.drop = true;
              audio.orbThrow();
            } else if (oakIdx === 5 && pageAge >= REL_CALL && !c.call) {
              c.call = true;
              audio.cry();
            } else if (oakIdx === 9 && pageAge >= RET_ORB && !c.back) {
              c.back = true;
              audio.orbThrow();
            }
          }
        }
        // Fade up from the film's black while the story pages begin.
        const fade = 1 - clamp01((now - pagesAtRef.current) / 320);
        if (fade > 0) {
          ctx.fillStyle = `rgba(0, 0, 0, ${fade.toFixed(3)})`;
          ctx.fillRect(0, 0, 240, 160);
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
