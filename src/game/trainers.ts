import { COUNTER_STARTER, DEFAULT_RIVAL_ACE, GYMS, SPECIES } from './data';
import { createCreature } from './logic';
import type { BattleSetup, GameRun, SignaturePhase, WorldMap } from './types';

/**
 * TRAINER ROSTER
 * Every trainer battle is built from a small definition: a team, lines, a coin
 * reward and (for Gym Leaders, the Elite Four and Gary) a signature phase.
 */

export interface TrainerDef {
  id: string;
  name: string;
  title: string;
  team: Array<{ species: string; level: number }>;
  reward: number;
  intro: string;
  winText: string;
  loseText: string;
  background: 'field' | 'town' | 'city';
  isGym?: boolean;
  isRival?: boolean;
  isLeague?: boolean;
  signature?: SignaturePhase;
}

export type RivalStage = 1 | 2 | 3 | 4;

export const TRAINERS: Record<string, TrainerDef> = {
  bugcatcher: {
    id: 'bugcatcher', name: 'Bug Catcher Rick', title: 'Bug Catcher',
    team: [{ species: 'caterpie', level: 5 }, { species: 'weedle', level: 5 }],
    reward: 120, background: 'field',
    intro: 'Bug Catcher Rick: Hey! You have a Pikachu? My bugs are ready for you!',
    winText: 'My bugs need more training...', loseText: 'Told you bugs are tough!',
  },
  bugcatcher2: {
    id: 'bugcatcher2', name: 'Bug Catcher Doug', title: 'Bug Catcher',
    team: [{ species: 'metapod', level: 7 }, { species: 'kakuna', level: 7 }, { species: 'weedle', level: 8 }],
    reward: 170, background: 'field',
    intro: 'Bug Catcher Doug: My cocoons are hard as iron! Try to break through!',
    winText: 'My cocoons cracked!', loseText: 'I knew Bug-types rule the forest!',
  },
  lass: {
    id: 'lass', name: 'Lass Robin', title: 'Lass',
    team: [{ species: 'pidgey', level: 9 }, { species: 'oddish', level: 9 }],
    reward: 190, background: 'field',
    intro: 'Lass Robin: I trained on Route 3 all morning. Let\'s see your team!',
    winText: 'You are really good!', loseText: 'My team is one step ahead!',
  },
  hiker: {
    id: 'hiker', name: 'Hiker Clark', title: 'Hiker',
    team: [{ species: 'geodude', level: 10 }, { species: 'onix', level: 11 }],
    reward: 240, background: 'field',
    intro: 'Hiker Clark: These rocks rolled down from Mt. Moon. My Pokémon are just as solid!',
    winText: 'You chipped right through my rocks!', loseText: 'Solid as stone, that is me!',
  },
  nugget1: {
    id: 'nugget1', name: 'Bridge Duelist Timmy', title: 'Bridge Duelist',
    team: [{ species: 'spearow', level: 13 }, { species: 'rattata', level: 13 }],
    reward: 260, background: 'field',
    intro: 'Bridge Duelist Timmy: Nobody crosses Nugget Bridge without a battle! Go!',
    winText: 'Wow, you are fast!', loseText: 'Next time, train more!',
  },
  nugget2: {
    id: 'nugget2', name: 'Bridge Duelist Ethan', title: 'Bridge Duelist',
    team: [{ species: 'pidgey', level: 14 }, { species: 'ekans', level: 14 }],
    reward: 280, background: 'field',
    intro: 'Bridge Duelist Ethan: I am the second duelist! My team is ready!',
    winText: 'You beat me too!', loseText: 'So close!',
  },
  nugget3: {
    id: 'nugget3', name: 'Bridge Duelist Nora', title: 'Bridge Duelist',
    team: [{ species: 'oddish', level: 14 }, { species: 'psyduck', level: 15 }],
    reward: 300, background: 'field',
    intro: 'Bridge Duelist Nora: I am the last duelist before the top. Show me your best!',
    winText: 'The top of the bridge is yours!', loseText: 'My team held the bridge!',
  },
  route6a: {
    id: 'route6a', name: 'Picnicker Dana', title: 'Picnicker',
    team: [{ species: 'oddish', level: 15 }, { species: 'growlithe', level: 16 }],
    reward: 310, background: 'field',
    intro: 'Picnicker Dana: A break by the river is nice, but a battle is better!',
    winText: 'What a battle!', loseText: 'I win this picnic!',
  },
  route6b: {
    id: 'route6b', name: 'Camper Marco', title: 'Camper',
    team: [{ species: 'pidgey', level: 15 }, { species: 'sandshrew', level: 16 }],
    reward: 310, background: 'field',
    intro: 'Camper Marco: The road south goes to Vermilion City. First, beat my team!',
    winText: 'Vermilion is just south of here!', loseText: 'Keep trying, pal!',
  },
  sailor: {
    id: 'sailor', name: 'Sailor Finn', title: 'Sailor',
    team: [{ species: 'machop', level: 17 }, { species: 'psyduck', level: 18 }],
    reward: 460, background: 'town',
    intro: 'Sailor Finn: A storm hit the S.S. Anne! The crew needs a hand. Think you can help?',
    winText: 'You are a real deckhand! Take this rain poncho from the crew!', loseText: 'The sea is not kind today!',
  },
  rocket_forest: {
    id: 'rocket_forest', name: 'Jessie & James', title: 'Team Rocket Duo',
    team: [{ species: 'meowth', level: 9 }, { species: 'ekans', level: 9 }],
    reward: 380, background: 'field',
    intro: 'Jessie: Prepare for trouble! James: And make it double!',
    winText: 'Team Rocket blasts off again!', loseText: 'Looks like trouble won this time!',
  },
  rocket_anne: {
    id: 'rocket_anne', name: 'Jessie & James', title: 'Team Rocket Duo',
    team: [{ species: 'meowth', level: 17 }, { species: 'ekans', level: 18 }, { species: 'koffing', level: 19 }],
    reward: 780, background: 'town',
    intro: 'Jessie: That Rain Poncho is ours! James: And so is the S.S. Anne!',
    winText: 'Team Rocket blasts off again!', loseText: 'Team Rocket takes the ship!',
  },
  rocket1: {
    id: 'rocket1', name: 'Jessie & James', title: 'Team Rocket Duo',
    team: [{ species: 'meowth', level: 20 }, { species: 'ekans', level: 20 }, { species: 'koffing', level: 21 }],
    reward: 620, background: 'city',
    intro: 'Jessie: The Game Corner hideout is ours! James: Meowth, let us show them!',
    winText: 'Team Rocket blasts off again!', loseText: 'Team Rocket wins this round!',
  },
  rocket2: {
    id: 'rocket2', name: 'Jessie & James', title: 'Team Rocket Duo',
    team: [{ species: 'meowth', level: 27 }, { species: 'weezing', level: 28 }, { species: 'arbok', level: 29 }],
    reward: 950, background: 'city',
    intro: 'Jessie: Silph Co. belongs to Team Rocket! James: And you are in our way!',
    winText: 'Team Rocket blasts off again!', loseText: 'Team Rocket owns Silph Co.!',
  },
  rocket3: {
    id: 'rocket3', name: 'Jessie & James', title: 'Team Rocket Duo',
    team: [{ species: 'meowth', level: 30 }, { species: 'arbok', level: 31 }, { species: 'weezing', level: 31 }],
    reward: 1100, background: 'city',
    intro: 'James: We will not let you reach the president! Meowth: That is right!',
    winText: 'Team Rocket blasts off again!', loseText: 'Team Rocket never loses!',
  },
  channeler: {
    id: 'channeler', name: 'Channeler Hope', title: 'Channeler',
    team: [{ species: 'gastly', level: 27 }, { species: 'haunter', level: 29 }],
    reward: 1100, background: 'city',
    intro: 'Channeler Hope: The ghosts of Pokémon Tower are restless! Your Silph Scope can show their true shape!',
    winText: 'The spirits are calm again. Thank you, Ash.', loseText: 'The tower keeps its secrets...',
  },
  lorelei: {
    id: 'lorelei', name: 'Lorelei', title: 'Elite Four', isLeague: true,
    team: [{ species: 'starmie', level: 43 }, { species: 'lapras', level: 45 }],
    reward: 4200, background: 'city',
    intro: 'Lorelei: I am Lorelei of the Elite Four. Ice can stop any foe in its tracks!',
    winText: 'You froze right through my ice strategy!', loseText: 'The cold was too much for you.',
    signature: { name: 'Freeze Over', atHpPct: 0.5, quote: 'Lorelei\'s Lapras cloaks the field in frost! Its defense rose sharply!', foeBoosts: { def: 2 } },
  },
  bruno: {
    id: 'bruno', name: 'Bruno', title: 'Elite Four', isLeague: true,
    team: [{ species: 'machop', level: 44 }, { species: 'onix', level: 46 }, { species: 'machoke', level: 46 }],
    reward: 4400, background: 'city',
    intro: 'Bruno: I am Bruno of the Elite Four. My fighting spirit is second to none!',
    winText: 'Your bond is strong, Ash. Well fought!', loseText: 'My fighting spirit wins today.',
    signature: { name: 'Fighting Spirit', atHpPct: 0.5, quote: 'Bruno\'s Machoke pumps up its fighting spirit! Its attack rose sharply!', foeBoosts: { atk: 2 } },
  },
  agatha: {
    id: 'agatha', name: 'Agatha', title: 'Elite Four', isLeague: true,
    team: [{ species: 'gastly', level: 44 }, { species: 'golbat', level: 46 }, { species: 'arbok', level: 46 }, { species: 'haunter', level: 46 }],
    reward: 4600, background: 'city',
    intro: 'Agatha: I am Agatha of the Elite Four. Old bones and ghosts make a fine team!',
    winText: 'Heh! You have more spark than I expected, child!', loseText: 'Ghosts do not forget a grudge.',
    signature: { name: 'Shadow Veil', atHpPct: 0.5, quote: 'Agatha\'s Haunter melts into the shadows! Its speed rose sharply!', foeBoosts: { spd: 2 } },
  },
  lance: {
    id: 'lance', name: 'Lance', title: 'Elite Four', isLeague: true,
    team: [{ species: 'fearow', level: 46 }, { species: 'arcanine', level: 46 }, { species: 'dragonite', level: 48 }],
    reward: 5000, background: 'city',
    intro: 'Lance: I am Lance, the Dragon master of the Elite Four. Only the very best reach me. Show me your bond!',
    winText: 'Incredible! Your trust in Pikachu is a power greater than any dragon.', loseText: 'Dragons rule the sky today.',
    signature: { name: 'Dragon\'s Fury', atHpPct: 0.5, quote: 'Lance\'s Dragonite roars and lets out a dragon aura! Its attack rose sharply!', foeBoosts: { atk: 2 } },
  },
};

/* ------------------------------ RIVAL ------------------------------ */

export function rivalBase(run: GameRun): string {
  return run.labStarterId ? COUNTER_STARTER[run.labStarterId] ?? 'charmander' : 'charmander';
}

export function rivalAce(run: GameRun): string {
  const base = rivalBase(run);
  return SPECIES[base]?.evolvesTo ?? DEFAULT_RIVAL_ACE;
}

export function rivalAceName(run: GameRun, stage: RivalStage): string {
  if (stage <= 1) return SPECIES[rivalBase(run)].name;
  return SPECIES[rivalAce(run)]?.name ?? 'Charmeleon';
}

export function rivalTeam(run: GameRun, stage: RivalStage): Array<{ species: string; level: number }> {
  const base = rivalBase(run);
  const ace = rivalAce(run);
  if (stage === 1) return [{ species: 'spearow', level: 6 }, { species: base, level: 6 }];
  if (stage === 2) return [{ species: 'pidgeotto', level: 15 }, { species: 'sandshrew', level: 15 }, { species: ace, level: 17 }];
  if (stage === 3) return [{ species: 'pidgeotto', level: 33 }, { species: 'sandslash', level: 34 }, { species: ace, level: 35 }];
  return [
    { species: 'pidgeot', level: 48 },
    { species: 'sandslash', level: 47 },
    { species: 'alakazam', level: 47 },
    { species: 'arcanine', level: 48 },
    { species: ace, level: 50 },
  ];
}

export function rivalReward(stage: RivalStage): number {
  return [0, 180, 700, 1800, 6000][stage] ?? 180;
}

/* ------------------------------ SETUP BUILDER ------------------------------ */

/** Yellow Enhanced difficulty shifts foe levels: Casual -2, Balanced 0, Challenge +2. */
export function foeLevelFor(level: number, run: GameRun): number {
  const opts = run.options;
  if (!opts?.yellowEnhanced) return level;
  if (opts.difficulty === 'casual') return Math.max(2, level - 2);
  if (opts.difficulty === 'challenge') return level + 2;
  return level;
}

function teamCreatures(team: Array<{ species: string; level: number }>, bond = 25, run?: GameRun) {
  return team.map((t) => createCreature(t.species, run ? foeLevelFor(t.level, run) : t.level, { bond }));
}

/** Builds the BattleSetup for any trainer id: a gym leader, a rival stage ('rival:2'), or a regular trainer. */
export function buildTrainerSetup(id: string, run: GameRun): BattleSetup | null {
  /* Gym Leader */
  const gym = GYMS[id];
  if (gym) {
    return {
      kind: 'trainer',
      title: `Gym Leader ${gym.name}`,
      subtitle: `${gym.city} · ${gym.badge}`,
      opponentName: gym.name,
      opponentParty: teamCreatures(gym.team, 30, run),
      intro: `Gym Leader ${gym.name} challenges you!`,
      winText: `You earned the ${gym.badge}!`,
      loseText: `${gym.name} wins this round. Train up and try again!`,
      reward: gym.reward,
      canRun: false,
      background: 'town',
      trainerId: id,
      isGym: true,
      signature: gym.signature,
    };
  }

  /* Rival */
  if (id.startsWith('rival:')) {
    const stage = Number(id.split(':')[1]) as RivalStage;
    if (stage < 1 || stage > 4) return null;
    const aceName = rivalAceName(run, stage);
    const sig: SignaturePhase | undefined =
      stage === 4
        ? {
            name: 'Champion\'s Bond',
            atHpPct: 0.4,
            quote: `${run.rivalName}'s ${aceName} refuses to lose! Its attack and speed rose!`,
            foeBoosts: { atk: 1, spd: 1 },
          }
        : stage >= 2
          ? {
              name: 'Rival\'s Resolve',
              atHpPct: 0.35,
              quote: `${run.rivalName}'s ${aceName} digs deep for a comeback! Its attack rose!`,
              foeBoosts: { atk: 1 },
            }
          : undefined;
    return {
      kind: 'trainer',
      title: stage === 4 ? `Champion ${run.rivalName}` : `Rival ${run.rivalName}`,
      subtitle: stage === 4 ? 'Pokémon League Final' : `Rival Battle ${stage} of 4`,
      opponentName: run.rivalName,
      opponentParty: teamCreatures(rivalTeam(run, stage), 28, run),
      intro: `${run.rivalName}: Smell ya later, ${run.playerName}! Let's battle!`,
      winText: `You beat ${run.rivalName}!`,
      loseText: `${run.rivalName} wins this round!`,
      reward: rivalReward(stage),
      canRun: false,
      background: stage === 4 ? 'city' : 'town',
      trainerId: `rival:${stage}`,
      isRival: true,
      isLeague: stage === 4,
      signature: sig,
    };
  }

  /* Regular trainer or Elite Four member */
  const t = TRAINERS[id];
  if (!t) return null;
  return {
    kind: 'trainer',
    title: t.title === 'Elite Four' ? `Elite Four ${t.name}` : t.name,
    subtitle: t.title === 'Elite Four' ? 'Pokémon League Gauntlet' : t.title,
    opponentName: t.name,
    opponentParty: teamCreatures(t.team, t.isLeague ? 30 : 20, run),
    intro: t.intro,
    winText: t.winText,
    loseText: t.loseText,
    reward: t.reward,
    canRun: false,
    background: t.background,
    trainerId: id,
    isLeague: t.isLeague,
    signature: t.signature,
  };
}

/** Builds a Replay Gym rematch (from the Trainer Card) for a leader the player already beat. */
export function buildGymRematch(gymId: string, run: GameRun): BattleSetup | null {
  const base = buildTrainerSetup(gymId, run);
  if (!base) return null;
  return {
    ...base,
    title: `Rematch: ${base.opponentName}`,
    subtitle: 'Replay Gym · No badge change',
    reward: Math.round(base.reward * 0.6),
    rematch: true,
  };
}

/* ------------------------------ WILD ------------------------------ */

export function buildWildSetup(map: WorldMap, speciesId: string, level: number, run?: GameRun): BattleSetup | null {
  const sp = SPECIES[speciesId];
  if (!sp) return null;
  if (run) level = foeLevelFor(level, run);
  const bond = 10;
  return {
    kind: 'wild',
    title: 'Wild Pokémon',
    subtitle: `Lv. ${level} ${sp.name}`,
    opponentName: `Wild ${sp.name}`,
    opponentParty: [createCreature(speciesId, level, { bond })],
    intro: `A wild ${sp.name} appeared!`,
    winText: `The wild ${sp.name} was defeated!`,
    loseText: 'You were overwhelmed!',
    reward: 0,
    canRun: true,
    background: map.battleBg,
  };
}
