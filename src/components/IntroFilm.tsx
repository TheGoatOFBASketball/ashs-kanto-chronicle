import { useCallback, useEffect, useRef } from 'react';
import type { AudioEngine } from '../game/audio';
import { loadOpeningArt } from './openingArt';
import { FILM_FPS, FilmSim, type FilmCue } from './openingFilm';

interface Props {
  audio: AudioEngine;
  /** Called when the film ends or the player skips it. */
  onFinish: () => void;
}

/**
 * FireRed boot film: Gengar and Nidorino meet in the forest and fight. It
 * plays before the title screen with no dialogue box or captions, then the
 * title screen comes up on its own. It plays the FireRed opening movie music:
 * the cue starts at the film's current time as soon as sound is on (browsers
 * block sound before the first click or key press), so the music stays in step
 * with the picture. The small Skip button (or Enter, Space,
 * Z, X or Esc) goes to the title at once; a plain click on the film does not,
 * so a click for focus or sound cannot lose the opening.
 */
export function IntroFilm({ audio, onFinish }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const finishedRef = useRef(false);
  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinishRef.current();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    let raf = 0;
    let alive = true;
    let last = performance.now();
    let acc = 0;
    let filmTicks = 0;
    let musicStarted = false;
    let sim: FilmSim | null = null;

    const cue = (c: FilmCue): void => {
      if (c === 'cry') audio.cry();
      else if (c === 'leap') audio.orbThrow();
      else audio.hit(true);
    };

    // Load the FireRed art, then start the film simulator (src/intro.c scenes 1-3).
    loadOpeningArt()
      .then((art) => {
        if (alive) sim = new FilmSim(art, cue);
      })
      .catch(() => {
        // Never leave a dead black screen: go on to the title.
        if (alive) finish();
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
      if (sim) {
        acc += dt;
        let steps = Math.floor(acc * FILM_FPS);
        acc -= steps / FILM_FPS;
        if (steps > 8) steps = 8;
        while (steps > 0 && !sim.done) {
          sim.tick();
          filmTicks += 1;
          steps -= 1;
        }
        sim.draw(ctx);
        if (sim.done) {
          finish();
          return;
        }
        // Start the FireRed cue at the film's current time as soon as sound is on,
        // so the music stays in step with the picture after the first click or key.
        if (!musicStarted && audio.unlocked) {
          musicStarted = true;
          audio.playMusic('intro', filmTicks / FILM_FPS);
        }
      }
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => {
      alive = false;
      window.cancelAnimationFrame(raf);
    };
  }, [audio, finish]);

  // Game keys skip the film.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'enter' || k === ' ' || k === 'z' || k === 'x' || k === 'escape') {
        e.preventDefault();
        if (!e.repeat) {
          audio.unlock();
          finish();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [audio, finish]);

  const skip = () => {
    audio.unlock();
    finish();
  };

  return (
    <div className="intro-film">
      <canvas ref={canvasRef} width={960} height={640} className="title-canvas" role="img" aria-label="Opening film: Gengar and Nidorino battle" />
      <button type="button" className="mini-btn opening-skip intro-skip" onClick={skip}>
        Skip ✕
      </button>
    </div>
  );
}
