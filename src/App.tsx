import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioEngine } from './game/audio';
import { BOND_START_PARTNER } from './game/data';
import { createCreature, emptyBag, listSaveSlots, loadRun, saveRun, saveRecency, type SaveSlotInfo } from './game/logic';
import { START_POSITION } from './game/maps';
import { DEFAULT_OPTIONS, SAVE_VERSION, YELLOW_OPTIONS, type GameRun, type NewGameConfig } from './game/types';
import { Adventure } from './components/Adventure';
import { EndingScreen } from './components/EndingScreen';
import { IntroFilm } from './components/IntroFilm';
import { TitleScreen } from './components/TitleScreen';

type Screen = 'intro' | 'title' | 'adventure' | 'ending';

const summaryOf = (run: GameRun): string =>
  `${run.playerName} · ${run.party.length} Pokémon · ${run.badges?.length ?? 0}/8 badges${run.ended ? ' · Champion' : ''}`;

export default function App() {
  const audioRef = useRef<AudioEngine | null>(null);
  if (!audioRef.current) audioRef.current = new AudioEngine();
  const audio = audioRef.current;

  // The Gengar vs. Nidorino film plays first, before the title screen.
  const [screen, setScreen] = useState<Screen>('intro');
  const [run, setRun] = useState<GameRun | null>(null);
  const [slots, setSlots] = useState<SaveSlotInfo[]>(() => listSaveSlots());
  const [muted, setMuted] = useState(audio.muted);

  const refreshSlots = useCallback(() => {
    const next = listSaveSlots();
    setSlots(next);
    return next;
  }, []);

  useEffect(() => {
    refreshSlots();
  }, [refreshSlots]);

  // The boot film starts its FireRed cue itself (IntroFilm) at the film's current
  // time. Browsers keep sound off until the first click or key press; unlock then
  // so the film's music and sound effects can start. TitleScreen starts and stops
  // the original opening theme, which plays only on the title screen.
  useEffect(() => {
    if (screen === 'intro') audio.unlockOnFirstGesture();
  }, [audio, screen]);

  const toggleMute = () => {
    const next = !muted;
    audio.setMuted(next);
    setMuted(next);
    if (!next && !audio.unlocked) audio.unlock();
  };

  const handleNewGame = (playerName: string, slot: number, config: NewGameConfig = { mode: 'classic', difficulty: 'balanced', nuzlocke: false, follower: true, dayNight: false }) => {
    const yellow = config.mode === 'yellow';
    const options = yellow
      ? {
          ...YELLOW_OPTIONS,
          difficulty: config.difficulty,
          nuzlocke: config.nuzlocke,
          follower: config.follower,
          dayNight: config.dayNight,
        }
      : { ...DEFAULT_OPTIONS, follower: true };
    const partner = createCreature('pikachu', 7, { bond: BOND_START_PARTNER, partner: yellow });
    if (yellow) {
      // Yellow Enhanced partner: Light Ball, plus the anime signature moves from the start.
      partner.moves = ['thunder_shock', 'quick_attack', 'iron_tail', 'volt_tackle'].map((id) => {
        const pp = ({ thunder_shock: 30, quick_attack: 25, iron_tail: 15, volt_tackle: 15 } as Record<string, number>)[id] ?? 15;
        return { id, pp, maxPp: pp };
      });
      partner.heldItem = 'lightball';
    }
    const now = Date.now();
    const fresh: GameRun = {
      version: SAVE_VERSION,
      slot,
      playerName,
      rivalName: 'Gary',
      starterId: 'pikachu',
      partnerUid: partner.uid,
      labStarterId: undefined,
      mapId: START_POSITION.mapId,
      x: START_POSITION.x,
      y: START_POSITION.y,
      dir: START_POSITION.dir,
      party: [partner],
      box: [],
      bag: { ...emptyBag(), orb: 5, potion: 3 },
      coins: 750,
      flags: { visited_pallet: true },
      seen: ['pikachu'],
      caught: ['pikachu'],
      badges: [],
      episodes: [],
      cosmetics: ['cap_kanto', 'jacket_kanto'],
      equipped: { cap: 'cap_kanto', jacket: 'jacket_kanto' },
      restMap: 'pallet',
      restX: START_POSITION.x,
      restY: START_POSITION.y,
      playSeconds: 0,
      wins: 0,
      turns: 0,
      startedAt: now,
      lastSavedAt: now,
      options,
    };
    saveRun(fresh);
    refreshSlots();
    setRun(fresh);
    setScreen('adventure');
  };

  const handleContinue = (slot: number) => {
    const saved = loadRun(slot);
    if (!saved) return;
    setRun(saved);
    setScreen('adventure');
  };

  const handleSave = useCallback((updated: GameRun) => {
    saveRun(updated);
    setRun(updated);
    setSlots(listSaveSlots());
  }, []);

  const handleTitle = () => {
    refreshSlots();
    setScreen('title');
  };

  const handleChampion = (finalRun: GameRun) => {
    saveRun(finalRun);
    setRun(finalRun);
    setSlots(listSaveSlots());
    // EndingScreen stops the music and plays its victory fanfare when it opens.
    setScreen('ending');
  };

  const keepExploring = () => {
    const current = run;
    if (!current) return;
    const saved = loadRun(current.slot ?? 1) ?? current;
    setRun(saved);
    setScreen('adventure');
  };

  const latest = slots
    .filter((s): s is { slot: number; run: GameRun } => Boolean(s.run))
    .sort((a, b) => saveRecency(b.run) - saveRecency(a.run))[0];

  return (
    <div className="app-shell">
      <header className="app-bar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">⚡</span>
          <div>
            <b>ASH'S KANTO CHRONICLE</b>
            <em>Pokémon · A fan-made Kanto journey</em>
          </div>
        </div>
        <div className="app-bar-actions">
          <span className="app-kbd-hint">Arrows / WASD move · Z talk · B hold to run · X menu</span>
          <button
            type="button"
            className={`sound-toggle ${muted ? 'is-muted' : ''}`}
            onClick={toggleMute}
            aria-pressed={muted}
            aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
          >
            <span className="sound-dot" aria-hidden="true" />
            Sound: {muted ? 'Off' : 'On'}
          </button>
        </div>
      </header>

      <main className="app-main">
        {screen === 'intro' && <IntroFilm audio={audio} onFinish={() => setScreen('title')} />}
        {screen === 'title' && (
          <TitleScreen
            audio={audio}
            slots={slots}
            latestSlot={latest?.slot ?? null}
            onContinue={handleContinue}
            onNewGame={handleNewGame}
          />
        )}
        {screen === 'adventure' && run && (
          <Adventure
            key={`run-${run.slot}-${run.startedAt}`}
            initialRun={run}
            audio={audio}
            onSave={handleSave}
            onTitle={handleTitle}
            onChampion={handleChampion}
          />
        )}
        {screen === 'ending' && run && (
          <EndingScreen run={run} audio={audio} onKeepExploring={keepExploring} onTitle={handleTitle} />
        )}
      </main>

      <footer className="app-footer">
        Pokémon: Ash's Kanto Chronicle is a free, non-commercial fan project. Pokémon and Pokémon character names are trademarks of
        Nintendo, Creatures Inc. and GAME FREAK inc. This project is not affiliated with, sponsored by, or endorsed by them. Its code,
        maps and map tiles were made for this fan game. Music, sound effects, creature, character, item and badge sprites come from
        Pokémon FireRed Version, except the title theme, which was made for this fan game. The title screen is based on the FireRed title screen, with an Ash and Pikachu mascot made for this fan game.
      </footer>
    </div>
  );
}
