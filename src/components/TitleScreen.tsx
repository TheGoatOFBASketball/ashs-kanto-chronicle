import { useEffect, useRef, useState } from 'react';
import { drawTitleScene } from '../game/scenes';
import type { AudioEngine } from '../game/audio';
import { saveRecency, type SaveSlotInfo } from '../game/logic';
import { PixelSprite } from './PixelSprite';
import { RigbyPikachu } from '../rigby/RigbyPikachu';
import type { DifficultyId, NewGameConfig } from '../game/types';
import { OpeningScene } from './OpeningScene';

interface Props {
  audio: AudioEngine;
  slots: SaveSlotInfo[];
  latestSlot: number | null;
  onContinue: (slot: number) => void;
  onNewGame: (playerName: string, slot: number, config: NewGameConfig) => void;
}

type Stage = 'title' | 'menu' | 'opening' | 'setup';

function slotSummary(info: SaveSlotInfo): string {
  if (!info.run) return 'Empty slot';
  const r = info.run;
  return `${r.playerName} · ${r.party.length} Pokémon · ${r.badges?.length ?? 0}/8 badges${r.ended ? ' · Champion' : ''}`;
}

export function TitleScreen({ audio, slots, latestSlot, onContinue, onNewGame }: Props) {
  const [stage, setStage] = useState<Stage>('title');
  const [name, setName] = useState('Ash');
  const [slot, setSlot] = useState(1);
  const [overwriteArmed, setOverwriteArmed] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [menuIndex, setMenuIndex] = useState(0);
  // New Journey setup: Yellow Enhanced is the default concept mode; Classic keeps the FireRed rules.
  const [mode, setMode] = useState<'yellow' | 'classic'>('yellow');
  const [difficulty, setDifficulty] = useState<DifficultyId>('balanced');
  const [nuzlocke, setNuzlocke] = useState(false);
  const [follower, setFollower] = useState(true);
  const [dayNight, setDayNight] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    // The opening covers the title art, so its animation loop rests during the opening.
    if (stage === 'opening') return;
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
      drawTitleScene(ctx, t / 1000);
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => {
      alive = false;
      window.cancelAnimationFrame(raf);
    };
  }, [stage]);

  // The title theme belongs to the title screen (title art and main menu). NEW JOURNEY
  // opens Professor Oak's story pages, which have no background music, so the theme
  // stops there; Back from trainer setup returns to the title art and starts it again.
  useEffect(() => {
    if (stage === 'opening') audio.stopMusic();
    else if (stage === 'title') audio.playMusic('opening');
  }, [audio, stage]);

  // New journeys get Professor Oak's introduction before trainer setup; the film already played at boot.
  const startNew = () => {
    audio.unlock();
    audio.confirm();
    setOverwriteArmed(false);
    setStage('opening');
  };

  const finishOpening = () => {
    setOverwriteArmed(false);
    setStage('setup');
  };

  const continueSlot = (s: number) => {
    audio.unlock();
    audio.confirm();
    onContinue(s);
  };

  const chosen = slots.find((s) => s.slot === slot);
  const occupied = Boolean(chosen?.run);

  // FireRed-style main menu, shown after PRESS START.
  const openMenu = () => {
    if (stage !== 'title') return;
    audio.unlock();
    audio.confirm();
    setMenuIndex(0);
    setStage('menu');
  };
  // Continue list: most recently saved journey first, so an older slot you played today is not buried.
  const usedSlots = slots
    .filter((s) => s.run)
    .sort((a, b) => {
      const diff = saveRecency(b.run) - saveRecency(a.run);
      if (diff !== 0) return diff;
      if (a.slot === latestSlot) return -1;
      if (b.slot === latestSlot) return 1;
      return a.slot - b.slot;
    });
  const menuOptions: Array<{ id: string; label: string; sub?: string; run: () => void }> = [
    ...usedSlots.map((s) => ({
      id: `slot-${s.slot}`,
      label: `CONTINUE · SLOT ${s.slot}`,
      sub: slotSummary(s),
      run: () => continueSlot(s.slot),
    })),
    { id: 'new', label: 'NEW JOURNEY', sub: 'Wake up in Pallet Town with Pikachu', run: startNew },
    {
      id: 'help',
      label: 'HOW TO PLAY',
      sub: 'Controls, battle tips and saving',
      run: () => { audio.unlock(); audio.ui(); setShowHelp(true); },
    },
  ];
  // Save slots can change while the menu is open; keep the cursor on a real option.
  const activeMenu = menuOptions.length ? Math.min(menuIndex, menuOptions.length - 1) : 0;

  // Title and menu keys: Enter / Space / Z confirm, arrows move the cursor, Esc goes back.
  useEffect(() => {
    if (stage !== 'title' && stage !== 'menu') return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key;
      if (stage === 'title') {
        if (k === 'Enter' || k === ' ' || k === 'z' || k === 'Z') {
          e.preventDefault();
          openMenu();
        }
        return;
      }
      if (showHelp) return;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') {
        e.preventDefault();
        audio.ui();
        setMenuIndex((i) => (i - 1 + menuOptions.length) % menuOptions.length);
      } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
        e.preventDefault();
        audio.ui();
        setMenuIndex((i) => (i + 1) % menuOptions.length);
      } else if (k === 'Enter' || k === ' ' || k === 'z' || k === 'Z') {
        e.preventDefault();
        menuOptions[activeMenu]?.run();
      } else if (k === 'Escape' || k === 'x' || k === 'X' || k === 'Backspace') {
        e.preventDefault();
        audio.cancel();
        setShowHelp(false);
        setStage('title');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const selectSlot = (s: number) => {
    audio.unlock();
    audio.ui();
    setSlot(s);
    setOverwriteArmed(false);
  };

  const begin = () => {
    audio.unlock();
    if (occupied && !overwriteArmed) {
      audio.ui();
      setOverwriteArmed(true);
      return;
    }
    audio.confirm();
    onNewGame(name.trim().slice(0, 12) || 'Ash', slot, {
      mode,
      difficulty: mode === 'yellow' ? difficulty : 'balanced',
      nuzlocke: mode === 'yellow' ? nuzlocke : false,
      follower: mode === 'yellow' ? follower : true,
      dayNight: mode === 'yellow' ? dayNight : false,
    });
  };

  return (
    <div className={`title-screen${stage === 'title' ? ' title-art' : ''}`}>
      <canvas ref={canvasRef} width={960} height={640} className="title-canvas" aria-hidden="true" />

      {stage === 'title' && (
        <button type="button" className="frt-start" onClick={openMenu} aria-label="Press Start to open the main menu">
          <span className="frt-start-hint" aria-hidden="true">Enter, Space or click: PRESS START</span>
        </button>
      )}

      {stage === 'menu' && (
        <div className="frt-menu-wrap">
          <div className="frt-menu" role="menu" aria-label="Main menu">
            <p className="frt-menu-title">MAIN MENU</p>
            {menuOptions.map((o, i) => (
              <button
                key={o.id}
                type="button"
                role="menuitem"
                className={`frt-opt ${i === activeMenu ? 'is-active' : ''}`}
                onMouseEnter={() => setMenuIndex(i)}
                onFocus={() => setMenuIndex(i)}
                onClick={o.run}
              >
                <span className="frt-cursor" aria-hidden="true">▶</span>
                <span className="frt-opt-main">{o.label}</span>
                {o.sub && <small>{o.sub}</small>}
              </button>
            ))}
          </div>
          <p className="frt-menu-note">↑ ↓ choose · Enter / Z select · Esc back</p>
        </div>
      )}

      {stage === 'opening' && <OpeningScene audio={audio} onFinish={finishOpening} />}

      {stage === 'setup' && (
        <div className="setup-layer">
          <div className="setup-panel">
            <div className="setup-head">
              <div>
                <p className="intro-kicker">TRAINER SETUP</p>
                <h2>Begin your Kanto journey</h2>
              </div>
              <label className="name-field">
                <span>Trainer name</span>
                <input
                  value={name}
                  maxLength={12}
                  onChange={(e) => setName(e.target.value)}
                  aria-label="Trainer name"
                  spellCheck={false}
                />
              </label>
            </div>
            <p className="setup-sub">
              You wake up late with a stubborn partner Pikachu at Lv. 7 and Bond 40. Gary takes the lab partner that counters your bonus
              pick from Oak's Lab. Pick Yellow Enhanced for the new partner, battle rules and Kanto features, or Classic for FireRed rules.
            </p>

            <div className="enh-setup" role="group" aria-label="Journey mode">
              <div className="enh-modes">
                <button
                  type="button"
                  className={`enh-mode ${mode === 'yellow' ? 'is-chosen' : ''}`}
                  aria-pressed={mode === 'yellow'}
                  onClick={() => { audio.ui(); setMode('yellow'); }}
                >
                  <b>⚡ YELLOW ENHANCED</b>
                  <span>Partner Pikachu with Rigby2D animation, Light Ball, Volt Tackle, Iron Tail, Surf and Fly. Modern battle rules, difficulty, Jessie &amp; James, day/night, and Fly from the Partner tab.</span>
                </button>
                <button
                  type="button"
                  className={`enh-mode ${mode === 'classic' ? 'is-chosen' : ''}`}
                  aria-pressed={mode === 'classic'}
                  onClick={() => { audio.ui(); setMode('classic'); }}
                >
                  <b>FIRERED CLASSIC</b>
                  <span>The original Ash's Kanto Chronicle rules. Battle options stay off by default and can be switched on in the Trainer Menu.</span>
                </button>
              </div>
              {mode === 'yellow' && (
                <div className="enh-choices">
                  <div className="enh-choice">
                    <span className="enh-label">DIFFICULTY</span>
                    <div className="enh-pills" role="group" aria-label="Difficulty">
                      {([
                        ['casual', 'Casual', 'Foes -2 Lv · you deal +12% damage'],
                        ['balanced', 'Balanced', 'Standard Kanto challenge'],
                        ['challenge', 'Challenge', 'Foes +2 Lv · they deal +12% damage'],
                      ] as Array<[DifficultyId, string, string]>).map(([id, label, desc]) => (
                        <button
                          key={id}
                          type="button"
                          className={`enh-pill ${difficulty === id ? 'is-chosen' : ''}`}
                          aria-pressed={difficulty === id}
                          title={desc}
                          onClick={() => { audio.ui(); setDifficulty(id); }}
                        >
                          <b>{label}</b>
                          <small>{desc}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="enh-toggles">
                    <button type="button" className={`enh-toggle ${nuzlocke ? 'is-chosen' : ''}`} aria-pressed={nuzlocke} onClick={() => { audio.ui(); setNuzlocke((v) => !v); }}>
                      <b>Nuzlocke</b><span>Fainted Pokémon are released after a won battle.</span>
                    </button>
                    <button type="button" className={`enh-toggle ${follower ? 'is-chosen' : ''}`} aria-pressed={follower} onClick={() => { audio.ui(); setFollower((v) => !v); }}>
                      <b>Pikachu follower</b><span>Partner walks behind you in the overworld.</span>
                    </button>
                    <button type="button" className={`enh-toggle ${dayNight ? 'is-chosen' : ''}`} aria-pressed={dayNight} onClick={() => { audio.ui(); setDayNight((v) => !v); }}>
                      <b>Day/night cycle</b><span>Overworld light changes with the local clock.</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="slot-grid" role="group" aria-label="Save slots">
              {slots.map((s) => {
                const sel = slot === s.slot;
                return (
                  <button
                    key={s.slot}
                    type="button"
                    className={`slot-card ${sel ? 'is-chosen' : ''} ${s.run ? 'is-used' : ''}`}
                    onClick={() => selectSlot(s.slot)}
                    aria-pressed={sel}
                  >
                    <span className="slot-num">SLOT {s.slot}</span>
                    {s.run ? (
                      <>
                        <b>{s.run.playerName}</b>
                        <span className="slot-line">{s.run.party.length} Pokémon · {s.run.badges?.length ?? 0}/8 badges</span>
                        <span className="slot-line">{s.run.mapId ? 'Journey in progress' : ''}{s.run.ended ? ' · Champion' : ''}</span>
                        <span className="slot-warn">Has a save</span>
                      </>
                    ) : (
                      <>
                        <b>Empty</b>
                        <span className="slot-line">Start a new journey here.</span>
                        <span className="slot-free">Ready</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>

            {occupied && (
              <p className="setup-warning" role="status">
                {overwriteArmed
                  ? `Slot ${slot} will be replaced when you press Confirm. Click again to start.`
                  : `Slot ${slot} already holds a saved journey. Starting here replaces it.`}
              </p>
            )}

            <div className="setup-foot">
              <button
                type="button"
                className="title-btn ghost small"
                onClick={() => { audio.cancel(); setStage('title'); }}
              >
                ◀ Back
              </button>
              <div className="setup-preview">
                {mode === 'yellow' ? <RigbyPikachu size={64} /> : <PixelSprite speciesId="pikachu" size={54} />}
                <div>
                  <b>Partner: Pikachu · {mode === 'yellow' ? 'Yellow Enhanced' : 'FireRed Classic'}</b>
                  <span>
                    {mode === 'yellow'
                      ? `Lv. 7 · Light Ball · Volt Tackle · ${difficulty}${nuzlocke ? ' · Nuzlocke' : ''} · 5 Poké Balls · 3 Potions · 750 coins`
                      : 'Lv. 7 · Electric · Bond 40 · 5 Poké Balls · 3 Potions · 750 coins'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className={`title-btn small ${occupied && overwriteArmed ? 'is-danger' : 'primary'}`}
                onClick={begin}
              >
                {occupied ? (overwriteArmed ? `Confirm: replace Slot ${slot} ▶` : `Replace Slot ${slot}`) : `Start in Slot ${slot} ▶`}
              </button>
            </div>
            <p className="setup-note">Only one partner is chosen for you: Pikachu. Bulbasaur, Charmander and Squirtle wait at Oak's Lab after the Boulder Badge.</p>
          </div>
        </div>
      )}

      {showHelp && (
        <div className="help-layer" role="dialog" aria-label="How to play">
          <div className="help-card">
            <div className="help-head">
              <h2>How to Play</h2>
              <button type="button" className="mini-btn" onClick={() => { audio.ui(); setShowHelp(false); }}>Close ✕</button>
            </div>
            <div className="help-grid">
              <section>
                <h3>Explore</h3>
                <ul>
                  <li><kbd>W A S D</kbd> or <kbd>Arrows</kbd> move one tile. A quick tap only turns in place</li>
                  <li>Hold <kbd>B</kbd> while moving to run (<kbd>Shift</kbd> works too)</li>
                  <li>On touch screens, hold the <kbd>R</kbd> button with the D-pad to run</li>
                  <li><kbd>Z</kbd> / <kbd>Enter</kbd> / <kbd>Space</kbd> talk, read, confirm</li>
                  <li><kbd>X</kbd> / <kbd>Esc</kbd> open the Trainer Menu or go back</li>
                </ul>
              </section>
              <section>
                <h3>Battle</h3>
                <ul>
                  <li>Weaken wild Pokémon, then throw a <b>Poké Ball</b></li>
                  <li>Press <b>T</b> in battle (or the <b>TACTIC</b> tab) to use one Field Tactic per match</li>
                  <li><b>Aim for the Horn</b>: Electric moves hit Rock and Ground Pokémon hard</li>
                  <li><b>Counter Shield</b> and <b>Fast-Switch Momentum</b> unlock with more badges</li>
                </ul>
              </section>
              <section>
                <h3>Partner Bond</h3>
                <ul>
                  <li>Pikachu gains Bond in battles, at Pokémon Centers and for Gym and Rival wins</li>
                  <li>Bond 40+: higher critical-hit chance</li>
                  <li>Bond 60+: a chance to dodge</li>
                  <li>Bond 80+: hang on at 1 HP once per battle</li>
                </ul>
              </section>
              <section>
                <h3>Journey Beats</h3>
                <ul>
                  <li>Episodes guide you from Pallet Town to the Indigo Plateau</li>
                  <li>Beat a Gym to earn a badge and unlock its Replay Gym rematch</li>
                  <li>Unlock caps and jackets for your Trainer Card</li>
                  <li>Use three save slots to try new teams and anime lines</li>
                  <li>Turn on <b>Party Exp. Share</b>, the <b>Gen 4+ move split</b> or <b>Fairy matchups</b> in the <b>Options</b> tab of the Trainer Menu</li>
                </ul>
              </section>
            </div>
            <p className="help-touch">On a phone or tablet, use the on-screen D-pad and the A / B buttons below the game screen.</p>
          </div>
        </div>
      )}
    </div>
  );
}
