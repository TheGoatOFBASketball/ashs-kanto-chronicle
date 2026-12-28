import { useEffect, useState } from 'react';
import { ABILITIES, COSMETICS, EPISODES, GYMS, GYM_ORDER, ITEMS, ITEM_ORDER, MOVES, SPECIES_LIST, abilityOfSpecies, elementColor } from '../game/data';
import { STATUS_NAME, STATUS_TAG, bondOf, bondTier, expToNext, heldGiftCheck, isBallItem, medicineCheck, relearnableMoves, speciesOf } from '../game/logic';
import { DEFAULT_OPTIONS, effectiveOptions, type GameOptions, type GameRun, type ItemId } from '../game/types';
import type { AudioEngine } from '../game/audio';
import { artUrl, badgeUrl, itemKey } from '../game/gameArt';
import { PixelSprite } from './PixelSprite';
import { RigbyPikachu } from '../rigby/RigbyPikachu';

interface Props {
  run: GameRun;
  mapName: string;
  objective: string;
  audio: AudioEngine;
  onClose: () => void;
  onSave: () => void;
  onExit: () => void;
  onUseItem: (id: ItemId, uid?: string) => string;
  onSetLead: (index: number) => string;
  onEquip: (cap: string, jacket: string) => void;
  onReplayGym: (gymId: string) => void;
  onWithdraw: (uid: string) => string;
  onSwapBox: (partyUid: string, boxUid: string) => string;
  onRememberMove: (uid: string, moveId: string, forgetIndex: number | null) => string;
  onTakeItem: (uid: string) => string;
  onToggleOption: <K extends keyof GameOptions>(key: K, value: GameOptions[K]) => void;
  /** Move Deleter: forget one move of a party Pokémon. */
  onForgetMove: (uid: string, index: number) => string;
  /** Yellow Enhanced partner field move: Fly to the last Pokémon Center or Pallet Town. */
  onPartnerFly: (target: 'rest' | 'pallet') => void;
}

type Tab = 'party' | 'bag' | 'episodes' | 'trainer' | 'dex' | 'options';

const TABS: Array<{ id: Tab; label: string; icon: string }> = [
  { id: 'party', label: 'Party', icon: '❖' },
  { id: 'bag', label: 'Bag', icon: '▣' },
  { id: 'episodes', label: 'Episodes', icon: '▶' },
  { id: 'trainer', label: 'Trainer Card', icon: '★' },
  { id: 'dex', label: 'Kanto Dex', icon: '◉' },
  { id: 'options', label: 'Options', icon: '⚙' },
];

type BooleanOptionKey = { [K in keyof GameOptions]: GameOptions[K] extends boolean ? K : never }[keyof GameOptions];

/** Modern battle rules: off by default so the core game plays like FireRed. */
const OPTION_DEFS: Array<{ key: BooleanOptionKey; name: string; description: string }> = [
  { key: 'expShare', name: 'Party Exp. Share', description: 'All healthy party Pokémon gain EXP each time a foe is defeated. Off: only Pokémon that battled gain EXP.' },
  { key: 'physicalSpecialSplit', name: 'Gen 4+ move split', description: 'Special moves use Sp. Atk and Sp. Def. Off: every move uses Attack and Defense, like a simple classic rule set.' },
  { key: 'fairyMatchups', name: 'Fairy matchups', description: 'Fairy moves use the modern type chart: strong against Dragon and Fighting, resisted by Fire and Poison.' },
  { key: 'fastBattles', name: 'Fast battles', description: 'Battle messages and pauses run twice as fast. Catching and evolution scenes keep their normal speed.' },
  { key: 'follower', name: 'Pikachu follower', description: 'Partner Pikachu walks one tile behind you in the overworld.' },
  { key: 'dayNight', name: 'Day/night cycle', description: 'Yellow Enhanced tints the overworld by the local clock: dawn, day, dusk or night.' },
  { key: 'nuzlocke', name: 'Nuzlocke run', description: 'Yellow Enhanced: fainted party Pokémon are released after a battle you do not lose.' },
];

const hpClass = (pct: number) => (pct > 50 ? 'hp-green' : pct > 20 ? 'hp-yellow' : 'hp-red');
const pad2 = (n: number) => String(n).padStart(2, '0');
const DIFFICULTIES: Array<{ id: GameOptions['difficulty']; label: string }> = [
  { id: 'casual', label: 'Casual' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'challenge', label: 'Challenge' },
];

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function PauseMenu({ run, mapName, objective, audio, onClose, onSave, onExit, onUseItem, onSetLead, onEquip, onReplayGym, onWithdraw, onSwapBox, onRememberMove, onForgetMove, onTakeItem, onPartnerFly, onToggleOption }: Props) {
  const [tab, setTab] = useState<Tab>('party');
  const [notice, setNotice] = useState('');
  // Bag picker: choose the party Pokémon for a medicine or a held item.
  const [picker, setPicker] = useState<{ id: ItemId; mode: 'use' | 'give' } | null>(null);
  // PC Box swap: uid of the boxed Pokémon that comes to the party, or null.
  const [swapUid, setSwapUid] = useState<string | null>(null);
  // Move Reminder / Move Deleter: uid of the Pokémon, chosen move and mode, or null when closed.
  const [reminder, setReminder] = useState<{ uid: string; moveId: string | null; mode?: 'remember' | 'forget' } | null>(null);
  // X / Esc closes the Move Reminder or Move Deleter card first, without closing the whole Trainer Menu.
  useEffect(() => {
    if (!reminder) return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k !== 'x' && k !== 'escape' && k !== 'backspace') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      audio.ui();
      setReminder(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [reminder]);
  const options: GameOptions = effectiveOptions(run.options);
  const enhanced = options.yellowEnhanced;
  const [dexSel, setDexSel] = useState<string>(run.party[0]?.speciesId ?? 'pikachu');
  const selectedSpecies = SPECIES_LIST.find((s) => s.id === dexSel) ?? SPECIES_LIST[0];
  const seen = new Set(run.seen);
  const caught = new Set(run.caught);
  const equipped = run.equipped ?? { cap: 'cap_kanto', jacket: 'jacket_kanto' };
  const partner = run.party.find((c) => c.uid === run.partnerUid) ?? run.party[0];
  const nextEpisode = EPISODES.find((ep) => !ep.optional && !run.episodes.includes(ep.id));

  const switchTab = (t: Tab) => {
    audio.ui();
    setNotice('');
    setPicker(null);
    setSwapUid(null);
    setReminder(null);
    setTab(t);
  };

  const setLead = (i: number) => {
    audio.ui();
    setNotice(onSetLead(i));
  };

  const save = () => {
    audio.save();
    onSave();
    setNotice(`Journey saved to slot ${run.slot ?? 1}.`);
  };

  const equip = (capId: string, jacketId: string) => {
    const key = capId.endsWith('champ') ? 'champ' : capId.endsWith('league') ? 'league' : capId.endsWith('rain') ? 'rain' : 'kanto';
    const jacket = run.cosmetics.includes(`jacket_${key}`) ? `jacket_${key}` : jacketId;
    audio.confirm();
    onEquip(capId, jacket);
    const capName = COSMETICS.find((c) => c.id === capId)?.name ?? 'Gear';
    setNotice(`Now wearing: ${capName} + ${COSMETICS.find((c) => c.id === jacket)?.name ?? 'Jacket'}.`);
  };

  const replay = (gymId: string) => {
    audio.confirm();
    onReplayGym(gymId);
  };

  return (
    <div className="pause-layer" role="dialog" aria-label="Trainer menu">
      <div className="pause-panel">
        <div className="pause-head">
          <div className="pause-title">
            <span className="pause-sun" aria-hidden="true" />
            <div>
              <b>TRAINER MENU</b>
              <em>{mapName} · {formatTime(run.playSeconds)} · Slot {run.slot ?? 1}{enhanced ? ' · ⚡ Yellow Enhanced' : ''}</em>
            </div>
          </div>
          <button type="button" className="mini-btn" onClick={() => { audio.cancel(); onClose(); }}>Close (X)</button>
        </div>

        <div className="pause-tabs" role="tablist" aria-label="Menu sections">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`pause-tab ${tab === t.id ? 'is-active' : ''}`}
              onClick={() => switchTab(t.id)}
            >
              <span aria-hidden="true">{t.icon}</span> {t.label}
            </button>
          ))}
        </div>

        {notice && <div className="pause-notice" role="status">{notice}</div>}

        <div className="pause-body">
          {tab === 'party' && (
            <div className="menu-party">
              <div className="menu-party-list">
                {run.party.map((c, i) => {
                  const sp = speciesOf(c);
                  const pct = Math.max(0, Math.min(100, (c.hp / Math.max(1, c.maxHp)) * 100));
                  const expPct = Math.max(0, Math.min(100, (c.exp / Math.max(1, expToNext(c.level))) * 100));
                  const alive = c.hp > 0;
                  const tier = bondTier(bondOf(c));
                  return (
                    <div key={c.uid} className={`menu-mon ${alive ? '' : 'is-fainted'}`}>
                      <div className="menu-mon-sprite">
                        <PixelSprite speciesId={c.speciesId} size={54} />
                      </div>
                      <div className="menu-mon-main">
                        <div className="menu-mon-top">
                          <b>{sp.name}</b>
                          <span>Lv.{c.level}</span>
                          {i === 0 && <em className="lead-chip">LEAD</em>}
                          {c.uid === run.partnerUid && <em className="partner-chip">PARTNER</em>}
                          {alive && c.status && (
                            <span className={`status-badge is-${c.status}`} title={STATUS_NAME[c.status]}>{STATUS_TAG[c.status]}</span>
                          )}
                          {!alive && <em className="status-chip">FAINTED</em>}
                        </div>
                        <div className="menu-mon-tags">
                          <span className="type-chip" style={{ background: elementColor(sp.element) }}>{sp.element}</span>
                          {sp.secondary && <span className="type-chip" style={{ background: elementColor(sp.secondary) }}>{sp.secondary}</span>}
                          {abilityOfSpecies(c.speciesId) && (
                            <span className="ability-chip" title={ABILITIES[abilityOfSpecies(c.speciesId)!].description}>
                              {ABILITIES[abilityOfSpecies(c.speciesId)!].name}
                            </span>
                          )}
                          {c.heldItem && (
                            <span className="held-chip" title={ITEMS[c.heldItem].description}>Holds {ITEMS[c.heldItem].name}</span>
                          )}
                          <span className={`bond-chip ${bondOf(c) >= 80 ? 'is-clutch' : ''}`} title={tier.perks.join(' · ')}>♥ Bond {bondOf(c)} · {tier.label}</span>
                          <span className="mon-stat">ATK {c.atk}</span>
                          <span className="mon-stat">DEF {c.def}</span>
                          {options.physicalSpecialSplit && (
                            <>
                              <span className="mon-stat">SP.ATK {c.spAtk ?? c.atk}</span>
                              <span className="mon-stat">SP.DEF {c.spDef ?? c.def}</span>
                            </>
                          )}
                          <span className="mon-stat">SPD {c.spd}</span>
                        </div>
                        <div className="hp-track small"><div className={`hp-fill ${hpClass(pct)}`} style={{ width: `${pct}%` }} /></div>
                        <div className="menu-mon-numbers">
                          <span>HP {c.hp}/{c.maxHp}</span>
                          <span>EXP {c.exp}/{expToNext(c.level)}</span>
                        </div>
                        <div className="exp-track"><div className="exp-fill" style={{ width: `${expPct}%` }} /></div>
                        <div className="menu-moves">
                          {c.moves.map((m) => (
                            <span key={m.id} className="menu-move">{m.id.replace(/_/g, ' ')} <small>{m.pp}/{m.maxPp}</small></span>
                          ))}
                        </div>
                      </div>
                      <div className="menu-mon-action">
                        {i > 0 && alive && (
                          <button type="button" className="mini-btn" onClick={() => setLead(i)}>Make lead</button>
                        )}
                        {c.heldItem && (
                          <button
                            type="button"
                            className="mini-btn"
                            title="Take the held item back into your bag"
                            onClick={() => { audio.ui(); setNotice(onTakeItem(c.uid)); }}
                          >
                            Take {ITEMS[c.heldItem].name}
                          </button>
                        )}
                        <button
                          type="button"
                          className="mini-btn"
                          onClick={() => { audio.ui(); setNotice(''); setReminder({ uid: c.uid, moveId: null, mode: 'remember' }); }}
                        >
                          Move Reminder
                        </button>
                        <button
                          type="button"
                          className="mini-btn"
                          title="Move Deleter: forget one move, keeping at least one"
                          onClick={() => { audio.ui(); setNotice(''); setReminder({ uid: c.uid, moveId: null, mode: 'forget' }); }}
                        >
                          Move Deleter
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="menu-party-side">
                {enhanced && partner && (
                  <div className="side-card rigby-field-card">
                    <h4>Partner Field Moves</h4>
                    <div className="rigby-field-stage">
                      {partner.speciesId === 'pikachu' ? <RigbyPikachu size={92} /> : <PixelSprite speciesId={partner.speciesId} size={64} />}
                    </div>
                    <p>No HM slaves needed. Pikachu uses <b>Fly</b> from here to soar to your last Pokémon Center or back to Pallet Town.</p>
                    <div className="partner-fly-row">
                      <button type="button" className="mini-btn" onClick={() => { audio.confirm(); onPartnerFly('rest'); }}>✈ Last Pokémon Center</button>
                      <button type="button" className="mini-btn" onClick={() => { audio.confirm(); onPartnerFly('pallet'); }}>✈ Pallet Town</button>
                    </div>
                  </div>
                )}
                <div className="side-card">
                  <h4>Partner Bond</h4>
                  {partner ? (
                    <p>
                      <b>{speciesOf(partner).name}</b> is at <b>Bond {bondOf(partner)}</b> ({bondTier(bondOf(partner)).label}).<br />
                      {bondTier(bondOf(partner)).perks.join(' · ')}
                    </p>
                  ) : (
                    <p className="muted">No partner yet.</p>
                  )}
                </div>
                <div className="side-card">
                  <h4>PC Box</h4>
                  {run.box.length === 0 ? (
                    <p className="muted">Pokémon you catch with a full party stay here. They are safe and resting.</p>
                  ) : swapUid ? (
                    <div className="swap-pick">
                      <p className="muted">
                        Choose a party Pokémon to send to the Box in place of{' '}
                        <b>{speciesOf(run.box.find((c) => c.uid === swapUid) ?? run.box[0]).name}</b>:
                      </p>
                      <div className="reserve-list">
                        {run.party.map((c) => (
                          <button
                            key={c.uid}
                            type="button"
                            className="reserve-chip is-action"
                            onClick={() => {
                              const msg = onSwapBox(c.uid, swapUid);
                              const ok = msg.includes('joined your party');
                              if (ok) audio.ui();
                              else audio.cancel();
                              setNotice(msg);
                              if (ok) setSwapUid(null);
                            }}
                          >
                            <b>{speciesOf(c).name}</b> Lv.{c.level} <em>→ Box</em>
                          </button>
                        ))}
                      </div>
                      <button type="button" className="mini-btn" onClick={() => { audio.cancel(); setSwapUid(null); }}>Cancel swap</button>
                    </div>
                  ) : (
                    <div className="reserve-list">
                      {run.box.map((c) => (
                        <div key={c.uid} className="reserve-row">
                          <button
                            type="button"
                            className="reserve-chip is-action"
                            disabled={run.party.length >= 6}
                            title={run.party.length >= 6 ? 'Your party is full. Use Swap to trade places.' : 'Send to party'}
                            onClick={() => { audio.ui(); setNotice(onWithdraw(c.uid)); }}
                          >
                            <b>{speciesOf(c).name}</b> Lv.{c.level} <em>→ Party</em>
                          </button>
                          <button
                            type="button"
                            className="mini-btn reserve-swap"
                            title="Swap with a party Pokémon"
                            onClick={() => { audio.ui(); setNotice(''); setSwapUid(c.uid); }}
                          >
                            Swap
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {run.box.length > 0 && !swapUid && run.party.length >= 6 && (
                    <p className="muted">Your party has 6 Pokémon. Use Swap to trade one for a boxed Pokémon.</p>
                  )}
                </div>
                <div className="side-card">
                  <h4>Quick tip</h4>
                  <p>Your lead Pokémon is the first one sent out in battle. Make a healthy Pokémon the lead before a big fight.</p>
                </div>
              </div>
            </div>
          )}

          {tab === 'bag' && (
            <div className="menu-bag">
              <div className="menu-bag-list">
                {ITEM_ORDER.map((id) => {
                  const item = ITEMS[id];
                  return (
                    <div key={id} className="menu-item">
                      <div className="item-icon rom" aria-hidden="true"><img src={artUrl(`items/${itemKey(id)}`)} alt="" /></div>
                      <div className="menu-item-main">
                        <div className="menu-item-top"><b>{item.name}</b><span>×{run.bag[id]}</span></div>
                        <p>{item.description}</p>
                      </div>
                      <button
                        type="button"
                        className="mini-btn"
                        disabled={run.bag[id] <= 0 || isBallItem(id)}
                        onClick={() => {
                          setNotice('');
                          if (item.held) {
                            audio.ui();
                            setPicker({ id, mode: 'give' });
                          } else {
                            audio.ui();
                            setPicker({ id, mode: 'use' });
                          }
                        }}
                      >
                        {isBallItem(id) ? 'Battle only' : item.held ? 'Give' : 'Use'}
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="menu-bag-side">
                {picker && (() => {
                  const pItem = ITEMS[picker.id];
                  return (
                    <div className="side-card picker-card">
                      <h4>{picker.mode === 'give' ? `Give ${pItem.name} to...` : `Use ${pItem.name} on...`}</h4>
                      <div className="picker-list">
                        {run.party.map((c) => {
                          const problem = picker.mode === 'give' ? heldGiftCheck(c, picker.id) : medicineCheck(c, picker.id);
                          const sp = speciesOf(c);
                          return (
                            <button
                              key={c.uid}
                              type="button"
                              className={`picker-btn ${problem ? 'is-unavailable' : ''}`}
                              title={problem ?? ''}
                              onClick={() => {
                                if (problem) {
                                  audio.cancel();
                                  setNotice(problem);
                                  return;
                                }
                                audio.ui();
                                setNotice(onUseItem(picker.id, c.uid));
                                setPicker(null);
                              }}
                            >
                              <b>{sp.name}</b>
                              <span>
                                {c.hp}/{c.maxHp} HP{c.status ? ` · ${STATUS_NAME[c.status]}` : ''}
                                {c.heldItem ? ` · holds ${ITEMS[c.heldItem].name}` : ''}
                              </span>
                              {problem && <small>{problem}</small>}
                            </button>
                          );
                        })}
                      </div>
                      <button type="button" className="mini-btn" onClick={() => { audio.cancel(); setPicker(null); }}>Cancel</button>
                    </div>
                  );
                })()}
                <div className="side-card purse-card">
                  <span className="coin-dot rom" aria-hidden="true"><img src={artUrl('items/coin')} alt="" /></span>
                  <div><em>COIN PURSE</em><b>{run.coins.toLocaleString('en-US')}</b></div>
                </div>
                <div className="side-card">
                  <h4>Using items here</h4>
                  <p>Pick a Pokémon for a Potion, a cure or a Revive. Give a Berry or a booster to one Pokémon to hold: it works once in battle. Balls work only in wild battles, where a Great Ball or Ultra Ball catches more often than a Poké Ball.</p>
                </div>
                <div className="side-card">
                  <h4>Poké Marts</h4>
                  <p>Pokémon Centers and Poké Marts are marked on every town map. Step onto the door to go inside.</p>
                </div>
              </div>
            </div>
          )}

          {tab === 'episodes' && (
            <div className="menu-episodes">
              <div className="episode-current">
                <span className="episode-kicker">{run.ended ? 'SERIES FINALE' : 'NOW PLAYING'}</span>
                {nextEpisode ? (
                  <>
                    <b>Ep. {pad2(nextEpisode.number)}: {nextEpisode.title}</b>
                    <p>{nextEpisode.goal}</p>
                  </>
                ) : (
                  <>
                    <b>Kanto Champion</b>
                    <p>You beat the Elite Four and Gary. Keep exploring Kanto, replay Gyms and finish your Kanto Dex.</p>
                  </>
                )}
                <span className="episode-progress">
                  Episodes complete: {run.episodes.length}/{EPISODES.length} (Ep. 05 is optional)
                </span>
              </div>
              <div className="episode-list">
                {EPISODES.map((ep) => {
                  const done = run.episodes.includes(ep.id);
                  const isNext = nextEpisode?.id === ep.id;
                  return (
                    <div key={ep.id} className={`episode-card ${done ? 'is-done' : ''} ${isNext ? 'is-next' : ''} ${ep.optional ? 'is-optional' : ''}`}>
                      <div className="episode-card-top">
                        <b>Ep. {pad2(ep.number)}: {ep.title}</b>
                        <span className={`episode-status ${done ? 'is-done' : isNext ? 'is-next' : ''}`}>
                          {done ? 'DONE' : isNext ? 'NEXT' : ep.optional ? 'OPTIONAL' : 'LOCKED'}
                        </span>
                      </div>
                      <p>{ep.goal}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'trainer' && (
            <div className="menu-trainer">
              <div className="trainer-card">
                <div className="trainer-badge" aria-hidden="true">⚡</div>
                <div>
                  <em>KANTO TRAINER</em>
                  <h3>{run.playerName}</h3>
                  <p>Rival: {run.rivalName} · Home: Pallet Town · Badges: {run.badges.length}/8</p>
                </div>
                {partner && (
                  <div className="trainer-card-partner">
                    {enhanced && partner.speciesId === 'pikachu' ? <RigbyPikachu size={54} /> : <PixelSprite speciesId={partner.speciesId} size={46} />}
                    <span>♥ {bondOf(partner)}</span>
                  </div>
                )}
              </div>

              <div className="side-card badges-card">
                <h4>Kanto Badges</h4>
                <div className="badge-grid">
                  {GYM_ORDER.map((id) => {
                    const gym = GYMS[id];
                    const earned = run.badges.includes(id);
                    return (
                      <span key={id} className={`badge-slot ${earned ? 'is-earned' : ''}`} title={gym.badge}>
                        <i aria-hidden="true"><img className="badge-img" src={badgeUrl(id)} alt="" /></i>
                        <b>{gym.badge.replace(' Badge', '')}</b>
                        <em>{gym.name}</em>
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="trainer-stats">
                <div><em>TIME</em><b>{formatTime(run.playSeconds)}</b></div>
                <div><em>WINS</em><b>{run.wins}</b></div>
                <div><em>SEEN</em><b>{run.seen.length}/{SPECIES_LIST.length}</b></div>
                <div><em>CAUGHT</em><b>{run.caught.length}/{SPECIES_LIST.length}</b></div>
                <div><em>TURNS</em><b>{run.turns}</b></div>
                <div><em>COINS</em><b>{run.coins.toLocaleString('en-US')}</b></div>
              </div>

              <div className="side-card gear-card">
                <h4>Cap &amp; Jacket</h4>
                <div className="gear-groups">
                  {(['cap', 'jacket'] as const).map((kind) => (
                    <div key={kind} className="gear-group">
                      <span className="gear-kind">{kind === 'cap' ? 'CAPS' : 'JACKETS'}</span>
                      <div className="gear-list">
                        {COSMETICS.filter((c) => c.kind === kind).map((c) => {
                          const owned = run.cosmetics.includes(c.id);
                          const on = equipped[kind] === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              className={`gear-item ${on ? 'is-on' : ''} ${owned ? '' : 'is-locked'}`}
                              disabled={!owned}
                              title={owned ? c.description : `Unlock: ${c.unlock}`}
                              onClick={() => {
                                audio.ui();
                                const key = c.id.endsWith('champ') ? 'champ' : c.id.endsWith('league') ? 'league' : c.id.endsWith('rain') ? 'rain' : 'kanto';
                                const cap = kind === 'cap' ? c.id : `cap_${key}`;
                                const jacket = kind === 'jacket' ? c.id : `jacket_${key}`;
                                equip(cap, jacket);
                              }}
                            >
                              <b>{c.name}</b>
                              <small>{on ? 'Wearing' : owned ? 'Tap to wear' : c.unlock}</small>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
                <p className="muted">Your cap and jacket show on the overworld and on this Trainer Card.</p>
              </div>

              <div className="side-card replay-card">
                <h4>Replay Gym</h4>
                {run.badges.length === 0 ? (
                  <p className="muted">Beat a Gym Leader to unlock a Replay Gym rematch. Rematches give coins and Bond, and never change your badges or story.</p>
                ) : (
                  <div className="replay-list">
                    {GYM_ORDER.filter((id) => run.badges.includes(id)).map((id) => (
                      <button key={id} type="button" className="mini-btn replay-btn" onClick={() => replay(id)}>
                        Replay {GYMS[id].name} <small>{GYMS[id].city}</small>
                      </button>
                    ))}
                  </div>
                )}
                <p className="muted">Rematches scale to the leader's original team. Try new tactics and partners without a new save.</p>
              </div>

              <div className="trainer-goal">
                <span>CURRENT GOAL</span>
                <p>{objective}</p>
              </div>
              <div className="pause-actions">
                <button type="button" className="pixel-btn primary" onClick={save}>Save Game</button>
                <button type="button" className="pixel-btn" onClick={() => { onSave(); onExit(); }}>Title Screen</button>
              </div>
              <p className="muted center">The game also saves when you enter a new area, heal, shop, or finish a battle.</p>
            </div>
          )}

          {tab === 'dex' && (
            <div className="menu-dex">
              <div className="dex-grid">
                {SPECIES_LIST.map((sp) => {
                  const isSeen = seen.has(sp.id);
                  const isCaught = caught.has(sp.id);
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      className={`dex-cell ${dexSel === sp.id ? 'is-active' : ''} ${!isSeen ? 'is-unknown' : ''}`}
                      onClick={() => { audio.ui(); setDexSel(sp.id); }}
                    >
                      <span className="dex-num">#{String(sp.dex).padStart(3, '0')}</span>
                      <span className="dex-mini"><PixelSprite speciesId={sp.id} size={34} /></span>
                      <span className="dex-cell-name">{isSeen ? sp.name : '???'}</span>
                      <span className="dex-cell-state">{isCaught ? '●' : isSeen ? '◐' : '○'}</span>
                    </button>
                  );
                })}
              </div>
              <div className="dex-detail">
                <div className="dex-detail-head">
                  <PixelSprite speciesId={selectedSpecies.id} size={82} />
                  <div>
                    <span className="dex-num">#{String(selectedSpecies.dex).padStart(3, '0')}</span>
                    <h3>{seen.has(selectedSpecies.id) ? selectedSpecies.name : 'Unknown Pokémon'}</h3>
                    {seen.has(selectedSpecies.id) ? (
                      <>
                        <div className="dex-tags">
                          <span className="type-chip" style={{ background: elementColor(selectedSpecies.element) }}>{selectedSpecies.element}</span>
                          {selectedSpecies.secondary && (
                            <span className="type-chip" style={{ background: elementColor(selectedSpecies.secondary) }}>{selectedSpecies.secondary}</span>
                          )}
                          <span className="dex-status">{caught.has(selectedSpecies.id) ? 'CAUGHT' : 'SEEN ONLY'}</span>
                        </div>
                        <p className="dex-measure">Height {selectedSpecies.height} · Weight {selectedSpecies.weight}</p>
                        {abilityOfSpecies(selectedSpecies.id) && (
                          <p className="dex-ability">
                            Ability: <b>{ABILITIES[abilityOfSpecies(selectedSpecies.id)!].name}</b> — {ABILITIES[abilityOfSpecies(selectedSpecies.id)!].description}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="dex-measure">Not seen yet. Explore Kanto to find this Pokémon.</p>
                    )}
                  </div>
                </div>
                {seen.has(selectedSpecies.id) && (
                  <>
                    <p className="dex-desc">{selectedSpecies.description}</p>
                    <p className="dex-flavor">{selectedSpecies.flavor}</p>
                  </>
                )}
                <div className="dex-legend"><span>● Caught</span><span>◐ Seen</span><span>○ Unknown</span></div>
              </div>
            </div>
          )}

          {tab === 'options' && (
            <div className="menu-options">
              <div className="options-list">
                {OPTION_DEFS.map((o) => {
                  const on = Boolean(options[o.key]);
                  const locked = enhanced && (o.key === 'physicalSpecialSplit' || o.key === 'fairyMatchups');
                  return (
                    <div key={o.key} className={`option-row ${on ? 'is-on' : ''}`}>
                      <div className="option-text">
                        <b>{o.name}</b>
                        <p>{o.description}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={on}
                        aria-label={`${o.name}: ${on ? 'On' : 'Off'}`}
                        disabled={locked}
                        title={locked ? 'Yellow Enhanced always runs this modern rule.' : undefined}
                        className={`option-switch ${on ? 'is-on' : ''}`}
                        onClick={() => {
                          if (locked) return;
                          audio.ui();
                          onToggleOption(o.key, !on as never);
                          setNotice(`${o.name}: ${on ? 'Off' : 'On'}.`);
                        }}
                      >
                        <span className="option-switch-track" aria-hidden="true"><i /></span>
                        <b>{locked ? 'ALWAYS ON' : on ? 'ON' : 'OFF'}</b>
                      </button>
                    </div>
                  );
                })}
                {enhanced && (
                  <div className="option-row is-on enh-difficulty-row">
                    <div className="option-text">
                      <b>Difficulty</b>
                      <p>Casual: foes are 2 levels lower and you deal +12% damage. Balanced: standard Kanto. Challenge: foes are 2 levels higher and deal +12% damage.</p>
                    </div>
                    <div className="enh-pills compact">
                      {DIFFICULTIES.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          className={`enh-pill ${options.difficulty === d.id ? 'is-chosen' : ''}`}
                          aria-pressed={options.difficulty === d.id}
                          onClick={() => {
                            audio.ui();
                            onToggleOption('difficulty', d.id);
                            setNotice(`Difficulty: ${d.label}.`);
                          }}
                        >
                          <b>{d.label}</b>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="menu-options-side">
                <div className="side-card">
                  <h4>{enhanced ? 'Yellow Enhanced rules' : 'Classic by default'}</h4>
                  <p>{enhanced ? 'Yellow Enhanced always runs the modern move split, Fairy matchups, partner perks and the new Kanto features. Switch off the journey mode in a Classic run to use the original FireRed rule set.' : 'Every option starts off, so battles play like classic FireRed. Your choices save with this journey and load with it on any device.'}</p>
                </div>
                <div className="side-card">
                  <h4>Party Exp. Share</h4>
                  <p>When on, every healthy party Pokémon gets EXP each time a foe is defeated. Pokémon that battled still earn the most.</p>
                </div>
                <div className="side-card">
                  <h4>Move split and Fairy</h4>
                  <p>With the move split on, special moves use Sp. Atk and Sp. Def. The battle screen shows PHYSICAL or SPECIAL on each move and prints Sp. Atk and Sp. Def on this Party tab.</p>
                </div>
                <div className="side-card">
                  <h4>Fast battles</h4>
                  <p>When on, battle messages and pauses run twice as fast. Ball throws, catching and evolution scenes keep their normal speed so they stay in step with the battle animation.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {reminder && (() => {
          const mon = run.party.find((c) => c.uid === reminder.uid);
          if (!mon) return null;
          const sp = speciesOf(mon);
          const known = new Set(mon.moves.map((m) => m.id));
          const options = relearnableMoves(mon).filter((id) => !known.has(id));
          const chosen = reminder.moveId ? MOVES[reminder.moveId] : null;
          const deleting = reminder.mode === 'forget';
          const pick = (moveId: string) => {
            audio.ui();
            if (mon.moves.length < 4) {
              const msg = onRememberMove(mon.uid, moveId, null);
              setNotice(msg);
              if (msg.includes('remembered')) setReminder(null);
              return;
            }
            setReminder({ uid: mon.uid, moveId, mode: 'remember' });
          };
          const forget = (index: number) => {
            if (!reminder.moveId) return;
            const msg = onRememberMove(mon.uid, reminder.moveId, index);
            setNotice(msg);
            if (msg.includes('remembered')) setReminder(null);
            else audio.cancel();
          };
          const deleteMove = (index: number) => {
            const msg = onForgetMove(mon.uid, index);
            setNotice(msg);
            if (msg.includes('forgot')) {
              audio.confirm();
              setReminder(null);
            } else audio.cancel();
          };
          return (
            <div className="reminder-layer" role="dialog" aria-label={deleting ? 'Move Deleter' : 'Move Reminder'}>
              <div className="reminder-panel">
                <div className="reminder-head">
                  <b>{deleting ? 'MOVE DELETER' : 'MOVE REMINDER'}</b>
                  <button type="button" className="mini-btn" onClick={() => { audio.cancel(); setReminder(null); }}>Close (X)</button>
                </div>
                <p className="reminder-sub">
                  {deleting
                    ? `Choose a move for ${sp.name} to forget. It must keep at least one move.`
                    : chosen
                      ? `${sp.name} wants to remember ${chosen.name}. Choose one of its moves to forget.`
                      : options.length > 0
                        ? `Choose a move for ${sp.name} to remember. It can recall any move from its own learnset up to Lv.${mon.level}.`
                        : `${sp.name} has no other moves to remember at Lv.${mon.level}.`}
                </p>
                {notice && <div className="pause-notice" role="status">{notice}</div>}
                {deleting ? (
                  <div className="reminder-grid">
                    {mon.moves.map((m, i) => {
                      const mv = MOVES[m.id];
                      return (
                        <button key={m.id} type="button" className="reminder-move" disabled={mon.moves.length <= 1} onClick={() => deleteMove(i)}>
                          <span className="reminder-move-top"><b>{mv.name}</b><em>PP {m.pp}/{m.maxPp}</em></span>
                          <span className="reminder-move-mid">
                            <span className="type-chip" style={{ background: elementColor(mv.type) }}>{mv.type}</span>
                            <span className="mon-stat">PWR {mv.power > 0 ? mv.power : '—'}</span>
                            <span className="mon-stat">ACC {mv.accuracy}</span>
                          </span>
                          <small>{mon.moves.length <= 1 ? 'A Pokémon must keep at least one move.' : `Forget ${mv.name}. ${mv.description}`}</small>
                        </button>
                      );
                    })}
                  </div>
                ) : chosen ? (
                  <div className="reminder-grid">
                    {mon.moves.map((m, i) => {
                      const mv = MOVES[m.id];
                      return (
                        <button key={m.id} type="button" className="reminder-move" onClick={() => forget(i)}>
                          <span className="reminder-move-top"><b>{mv.name}</b><em>PP {m.pp}/{m.maxPp}</em></span>
                          <span className="reminder-move-mid">
                            <span className="type-chip" style={{ background: elementColor(mv.type) }}>{mv.type}</span>
                            <span className="mon-stat">PWR {mv.power > 0 ? mv.power : '—'}</span>
                            <span className="mon-stat">ACC {mv.accuracy}</span>
                          </span>
                          <small>{mv.description}</small>
                        </button>
                      );
                    })}
                    <button type="button" className="reminder-move reminder-back" onClick={() => { audio.cancel(); setReminder({ uid: mon.uid, moveId: null, mode: 'remember' }); }}>
                      <b>← Back</b>
                      <small>Keep the four moves {sp.name} knows now.</small>
                    </button>
                  </div>
                ) : options.length > 0 ? (
                  <div className="reminder-grid">
                    {options.map((moveId) => {
                      const mv = MOVES[moveId];
                      return (
                        <button key={moveId} type="button" className="reminder-move" onClick={() => pick(moveId)}>
                          <span className="reminder-move-top"><b>{mv.name}</b><em>PP {mv.pp}</em></span>
                          <span className="reminder-move-mid">
                            <span className="type-chip" style={{ background: elementColor(mv.type) }}>{mv.type}</span>
                            <span className="mon-stat">PWR {mv.power > 0 ? mv.power : '—'}</span>
                            <span className="mon-stat">ACC {mv.accuracy}</span>
                          </span>
                          <small>{mv.description}</small>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })()}

        <div className="pause-foot">
          <span><kbd>X</kbd> / <kbd>Esc</kbd> close menu</span>
          <span>{objective}</span>
        </div>
      </div>
    </div>
  );
}
