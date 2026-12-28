import { useEffect, useRef, useState } from 'react';
import skeletonJson from '../assets/rigby/pikachu-partner.json';
import atlasText from '../assets/rigby/pikachu-partner.atlas?raw';
import atlasPng from '../assets/rigby/pikachu-partner.png';
import { parseAtlas } from './core/atlas.js';
import { readSkeletonJson } from './core/interop.js';
import { Pose } from './core/pose.js';
import { AnimationState } from './core/state.js';
import { WebGLRenderer } from './webgl/renderer.js';

/** Animation names in the Rigby2D partner rig, with their duration in seconds. */
export const RIGBY_PIKA_DURATIONS: Record<string, number> = {
  idle: 2.4,
  attack: 0.55,
  quick_attack: 0.5,
  iron_tail: 0.95,
  volt_tackle: 0.8,
  surf: 0.95,
  fly: 0.95,
  hurt: 0.45,
  bond: 1.2,
};

interface Props {
  /** One-shot animation to play. Change `cue` to replay the same animation. */
  animation?: string;
  cue?: number;
  /** Size of the square stage in CSS pixels. */
  size?: number;
  className?: string;
  /** Called once the Rigby2D skeleton is loaded and drawing. */
  onReady?: () => void;
  /** Extra class for the wrapper, e.g. for battle placement. */
  wrapClassName?: string;
}

/**
 * Plays the exported Rigby2D partner Pikachu skeleton (idle + move animations).
 * It uses Rigby2D's JavaScript runtime and reference WebGL renderer directly.
 */
export function RigbyPikachu({ animation = 'idle', cue = 0, size = 180, className, onReady, wrapClassName }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playRef = useRef<((name: string, loop?: boolean) => void) | null>(null);
  const animRef = useRef(animation);
  const readyRef = useRef(false);
  const [ready, setReady] = useState(false);

  // Load the skeleton and atlas once, then run the Rigby2D playback loop.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true })
      ?? canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true });
    if (!gl) return undefined;
    let alive = true;
    let raf = 0;
    let renderer: WebGLRenderer | null = null;
    let sk: any = null;
    let pose: any = null;
    let textures: any = null;
    let state: AnimationState | null = null;
    let camera = { x: 2, y: 0, zoom: 2 };
    let current = 'idle';
    let currentIsLoop = true;
    let returnAt = 0;
    let returnTimer: number | null = null;
    let last = performance.now();

    const startIdle = (mix = 0.12) => {
      if (!sk || !state) return;
      current = 'idle';
      currentIsLoop = true;
      state.setAnimation(sk, 0, 'idle', true, mix);
    };
    const play = (name: string, loop = false) => {
      if (!sk || !state) return;
      const known = RIGBY_PIKA_DURATIONS[name] ? name : 'attack';
      current = known;
      currentIsLoop = loop;
      state.setAnimation(sk, 0, known, loop, 0.06);
      if (returnTimer !== null) window.clearTimeout(returnTimer);
      if (!loop) {
        // Crossfade back to idle a little before the one-shot ends, so the return looks clean.
        const ms = Math.max(180, (RIGBY_PIKA_DURATIONS[known] ?? 0.6) * 1000 - 70);
        returnAt = performance.now() + ms;
        returnTimer = window.setTimeout(() => {
          if (alive && sk && state && current === known && !currentIsLoop) startIdle(0.16);
        }, ms);
      }
    };
    playRef.current = play;

    const load = async () => {
      try {
        const { skeleton } = readSkeletonJson(skeletonJson, 'pikachu-partner.json');
        const atlas = parseAtlas(atlasText);
        const img = new Image();
        img.src = atlasPng;
        await img.decode();
        if (!alive) return;
        const bitmap = await createImageBitmap(img, { premultiplyAlpha: 'none' });
        if (!alive) return;
        renderer = new WebGLRenderer(gl);
        const pages = new Map<string, ImageBitmap>();
        for (const page of atlas.pages) if (page.name === 'pikachu-partner.png') pages.set(page.name, bitmap);
        textures = renderer.atlasTextures(atlas, pages);
        sk = skeleton;
        pose = new Pose(sk);
        pose.setToSetup(sk);
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const q of pose.quads(sk)) {
          for (const [x, y] of q.positions) {
            x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
          }
        }
        if (Number.isFinite(x0)) {
          camera = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 + 1.5, zoom: 0.94 };
        }
        state = new AnimationState();
        startIdle(0);
        // Play whatever cue arrived while the sprite was loading.
        if (animRef.current && animRef.current !== 'idle') play(animRef.current, false);
        readyRef.current = true;
        setReady(true);
        onReady?.();
      } catch {
        // If WebGL or the atlas fails, BattleView keeps its FireRed sprite as the fallback.
      }
    };
    void load();

    const frame = (now: number) => {
      if (!alive) return;
      raf = window.requestAnimationFrame(frame);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (!sk || !state || !pose || !renderer || !textures) return;
      if (!currentIsLoop && now >= returnAt && returnAt > 0) startIdle(0.16);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = canvas.clientWidth || size;
      const cssH = canvas.clientHeight || size;
      const w = Math.max(1, Math.round(cssW * dpr));
      const h = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      state.update(sk, dt);
      state.apply(sk, pose);
      const fit = (Math.min(w, h) / 108) * camera.zoom;
      renderer.begin(w, h, { x: camera.x, y: camera.y, zoom: fit });
      renderer.drawSkeleton(sk, pose, textures);
      renderer.end();
    };
    raf = window.requestAnimationFrame(frame);

    return () => {
      alive = false;
      window.cancelAnimationFrame(raf);
      if (returnTimer !== null) window.clearTimeout(returnTimer);
      playRef.current = null;
      try {
        renderer?.dispose();
      } catch {
        // ignore WebGL teardown errors on unmount
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // React to parent cues: one-shots play once, "idle" loops.
  useEffect(() => {
    animRef.current = animation;
    const play = playRef.current;
    if (!play || !readyRef.current) return;
    if (animation === 'idle') play('idle', true);
    else play(animation, false);
  }, [animation, cue]);

  return (
    <span
      className={`rigby-pika ${wrapClassName ?? ''}`}
      style={{ width: size, height: size }}
      data-rigby-ready={ready ? 'true' : 'false'}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className={`rigby-pika-canvas ${className ?? ''}`} />
    </span>
  );
}
