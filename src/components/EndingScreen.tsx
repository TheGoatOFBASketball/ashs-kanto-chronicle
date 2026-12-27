import { useEffect, useRef } from 'react';
import { EPISODES, GYMS, GYM_ORDER, SPECIES_LIST, elementColor } from '../game/data';
import { bondOf, speciesOf } from '../game/logic';
import { drawTitleScene } from '../game/scenes';
import { badgeUrl } from '../game/gameArt';
import type { GameRun } from '../game/types';
import type { AudioEngine } from '../game/audio';
import { PixelSprite } from './PixelSprite';

interface Props {
  run: GameRun;
  audio: AudioEngine;
  onKeepExploring: () => void;
  onTitle: () => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${String(r).padStart(2, '0')}s`;
}

export function EndingScreen({ run, audio, onKeepExploring, onTitle }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playedRef = useRef(false);

  useEffect(() => {
    if (playedRef.current) return;
    playedRef.current = true;
    audio.unlock();
    // The opening theme is for the title screen only, so the ending runs on its victory fanfare.
    // stopMusic() also fades out any fanfare, so it must run before victory().
    audio.stopMusic();
    audio.victory();
  }, [audio]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let alive = true;
    const draw = (t: number) => {
      if (!alive) return;
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.clearRect(0, 0, 480, 320);
      drawTitleScene(ctx, t / 1000, 'ending');
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => {
      alive = false;
      window.cancelAnimationFrame(raf);
    };
  }, []);

  const partner = run.party.find((c) => c.uid === run.partnerUid) ?? run.party[0];
  const doneEpisodes = run.episodes.length;

  return (
    <div className="ending-screen">
      <canvas ref={canvasRef} width={960} height={640} className="title-canvas" aria-hidden="true" />
      <div className="ending-shade" aria-hidden="true" />
      <div className="ending-sparkles" aria-hidden="true">
        {Array.from({ length: 14 }).map((_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}
      </div>

      <div className="ending-content">
        <div className="ending-crown" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <p className="ending-kicker">THE INDIGO PLATEAU</p>
        <h1 className="ending-title">KANTO CHAMPION</h1>
        <p className="ending-sub">
          You beat the Elite Four and Champion {run.rivalName}. {partner ? speciesOf(partner).name : 'Pikachu'} stands proud beside you, and all of Kanto knows your name, <b>{run.playerName}</b>.
        </p>

        <div className="ending-seals">
          {GYM_ORDER.map((id) => (
            <span key={id} className={`ending-seal ${run.badges.includes(id) ? 'is-earned' : ''}`}>
              <img className="seal-badge" src={badgeUrl(id)} alt="" /> {GYMS[id].badge}
            </span>
          ))}
        </div>

        <div className="ending-team">
          <div className="ending-team-head">
            <span>YOUR CHAMPION TEAM</span>
            <span>{run.party.length}/6 Pokémon · {doneEpisodes}/{EPISODES.length} Episodes</span>
          </div>
          <div className="ending-team-grid">
            {run.party.map((c) => {
              const sp = speciesOf(c);
              return (
                <div key={c.uid} className="ending-mon" style={{ ['--accent' as string]: elementColor(sp.element) }}>
                  <span className="ending-mon-glow" aria-hidden="true" />
                  <PixelSprite speciesId={c.speciesId} size={84} />
                  <b>{sp.name}</b>
                  <em>Lv.{c.level} · ♥ {bondOf(c)}</em>
                </div>
              );
            })}
          </div>
        </div>

        <div className="ending-stats">
          <div><em>BADGES</em><b>{run.badges.length}/8</b></div>
          <div><em>PARTNER BOND</em><b>♥ {partner ? bondOf(partner) : 0}</b></div>
          <div><em>PLAY TIME</em><b>{formatTime(run.playSeconds)}</b></div>
          <div><em>BATTLES WON</em><b>{run.wins}</b></div>
          <div><em>POKÉMON SEEN</em><b>{run.seen.length}/{SPECIES_LIST.length}</b></div>
          <div><em>POKÉMON CAUGHT</em><b>{run.caught.length}/{SPECIES_LIST.length}</b></div>
        </div>

        <div className="ending-actions">
          <button type="button" className="title-btn primary" onClick={() => { audio.confirm(); onKeepExploring(); }}>
            Keep Exploring ▶
          </button>
          <button type="button" className="title-btn" onClick={() => { audio.cancel(); onTitle(); }}>
            Title Screen
          </button>
        </div>
        <p className="ending-note">
          Your save is ready if you continue. Replay Gyms from your Trainer Card, wear the Champion gear, or catch the remaining Pokémon.
        </p>
      </div>
    </div>
  );
}
