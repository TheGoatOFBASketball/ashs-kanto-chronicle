import { EPISODES, GYMS, SPECIES } from './data';
import type {
  BattleOutcome,
  BuildingDef,
  Dir,
  GameRun,
  ItemId,
  NpcDef,
  PickupDef,
  TriggerDef,
  WorldMap,
} from './types';

/**
 * SCRIPT ENGINE
 *
 * Everything interactive runs on small command lists. Talking to an NPC, reading a sign,
 * stepping on a hidden trigger, crossing a trainer's line of sight, picking up an item,
 * or stepping on a door all build a script. While a script runs, the player is locked.
 * Adventure.tsx implements ScriptHost to carry the commands out.
 */
export type ScriptCmd =
  | { op: 'lock' }
  | { op: 'unlock' }
  | { op: 'say'; speaker?: string; pages: string[] }
  | { op: 'facePlayer'; npc: string }
  | { op: 'move'; npc: string; dir: Dir; steps: number }
  | { op: 'emote'; npc: string; kind: '!' | '?' }
  | { op: 'wait'; ms: number }
  | { op: 'setFlag'; flag: string }
  | { op: 'badge'; gymId: string }
  | { op: 'cosmetic'; cap: string; jacket: string }
  | { op: 'give'; item: ItemId | 'coins'; amount: number }
  | { op: 'heal' }
  | { op: 'trade' }
  | { op: 'labBonus' }
  | { op: 'toast'; title: string; sub: string }
  | { op: 'save' }
  | { op: 'shop'; title: string }
  | { op: 'battle'; role: string; onWin?: ScriptCmd[] }
  | { op: 'champion' };

export interface ScriptHost {
  run: GameRun;
  lock(): void;
  unlock(): void;
  say(pages: string[], speaker?: string): Promise<void>;
  facePlayer(npcId: string): void;
  moveNpc(npcId: string, dir: Dir, steps: number): Promise<void>;
  emote(npcId: string, kind: '!' | '?'): void;
  wait(ms: number): Promise<void>;
  setFlag(flag: string): void;
  badge(gymId: string): void;
  cosmetic(cap: string, jacket: string): void;
  give(item: ItemId | 'coins', amount: number): void;
  heal(): void;
  trade(): boolean;
  labBonus(): Promise<void>;
  toast(title: string, sub: string): void;
  save(): void;
  shop(title: string): void;
  battle(role: string): Promise<BattleOutcome>;
  champion(): void;
}

/** Runs a script command by command. Returns false when a battle is lost, so the rest stops. */
export async function runScript(commands: ScriptCmd[], host: ScriptHost): Promise<boolean> {
  for (const cmd of commands) {
    if (cmd.op === 'lock') host.lock();
    else if (cmd.op === 'unlock') host.unlock();
    else if (cmd.op === 'say') await host.say(cmd.pages, cmd.speaker);
    else if (cmd.op === 'facePlayer') host.facePlayer(cmd.npc);
    else if (cmd.op === 'move') await host.moveNpc(cmd.npc, cmd.dir, cmd.steps);
    else if (cmd.op === 'emote') host.emote(cmd.npc, cmd.kind);
    else if (cmd.op === 'wait') await host.wait(cmd.ms);
    else if (cmd.op === 'setFlag') host.setFlag(cmd.flag);
    else if (cmd.op === 'badge') host.badge(cmd.gymId);
    else if (cmd.op === 'cosmetic') host.cosmetic(cmd.cap, cmd.jacket);
    else if (cmd.op === 'give') host.give(cmd.item, cmd.amount);
    else if (cmd.op === 'heal') host.heal();
    else if (cmd.op === 'trade') host.trade();
    else if (cmd.op === 'labBonus') await host.labBonus();
    else if (cmd.op === 'toast') host.toast(cmd.title, cmd.sub);
    else if (cmd.op === 'save') host.save();
    else if (cmd.op === 'shop') host.shop(cmd.title);
    else if (cmd.op === 'champion') host.champion();
    else if (cmd.op === 'battle') {
      const outcome = await host.battle(cmd.role);
      if (outcome.result !== 'win') return false;
      if (cmd.onWin && !(await runScript(cmd.onWin, host))) return false;
    }
  }
  return true;
}

/* ------------------------------ Context ------------------------------- */

export interface ScriptNpcView {
  id: string;
  x: number;
  y: number;
  dir: Dir;
  npc: NpcDef;
}

export interface ScriptContext {
  map: WorldMap;
  run: GameRun;
  player: { x: number; y: number; dir: Dir };
  npcs: ScriptNpcView[];
  building?: BuildingDef;
  pickup?: PickupDef;
  sign?: string;
  trigger?: TriggerDef;
  npc?: NpcDef;
}

const say = (pages: string[], speaker?: string): ScriptCmd => ({ op: 'say', pages, speaker });
const lock: ScriptCmd = { op: 'lock' };
const unlock: ScriptCmd = { op: 'unlock' };
const save: ScriptCmd = { op: 'save' };
const flag = (f: string): ScriptCmd => ({ op: 'setFlag', flag: f });

/** Gym id -> flag key. Flags are stored as badge_<key>. */
export const GYM_BADGE_KEY: Record<string, string> = {
  brock: 'boulder',
  misty: 'cascade',
  surge: 'thunder',
  erika: 'rainbow',
  sabrina: 'marsh',
  koga: 'soul',
  blaine: 'volcano',
  giovanni: 'earth',
};

export function badgeFlag(gymId: string): string {
  return `badge_${GYM_BADGE_KEY[gymId] ?? gymId}`;
}

/* ------------------------------ Objective ------------------------------ */

/** The next episode goal for the pause menu and story toasts. */
export function objectiveFor(run: GameRun): string {
  const next = EPISODES.find((ep) => !ep.optional && !run.episodes.includes(ep.id));
  if (next) return `Ep. ${String(next.number).padStart(2, '0')}: ${next.title} - ${next.goal}`;
  return 'You are the Kanto Champion! Explore Kanto and finish your Kanto Dex.';
}

/* ------------------------------ Gym script ------------------------------ */

function gymChallenge(gymId: string, ctx: ScriptContext): ScriptCmd[] {
  const gym = GYMS[gymId];
  const { run } = ctx;
  const key = GYM_BADGE_KEY[gymId];
  if (!gym) return [say(['The Gym is closed today.'])];
  if (run.flags[`badge_${key}`] || run.badges.includes(gymId)) {
    return [say([gym.doneLine], gym.name)];
  }
  return [
    say(gym.before, gym.name),
    {
      op: 'battle',
      role: gymId,
      onWin: [
        { op: 'badge', gymId },
        say(gym.after, gym.name),
        save,
      ],
    },
  ];
}

/* ----------------------------- Rival scripts ---------------------------- */

function rivalBody(stage: number, ctx: ScriptContext): ScriptCmd[] {
  const { run } = ctx;
  const rn = run.rivalName;
  if (stage === 1) {
    if (run.flags.rival1) {
      return [say([`${rn}: I am going to train harder on Route 3. Next time, I win!`, `${rn}: Go on, the forest is north of here. See you at Cerulean City!`], rn)];
    }
    return [
      say(
        [
          `${rn}: Hey, ${run.playerName}! You finally got out of bed. I have been waiting here for an hour!`,
          `${rn}: I got a partner this morning. You only have that stubborn Pikachu? Ha! Let us see if it listens to you!`,
        ],
        rn,
      ),
      {
        op: 'battle',
        role: 'rival:1',
        onWin: [
          flag('rival1'),
          { op: 'give', item: 'coins', amount: 300 },
          say([`${rn}: What? My Spearow lost?`, `${rn}: Fine. You got lucky. Here, 300 coins. I am going to train in Viridian Forest. Smell ya later!`], rn),
          save,
        ],
      },
    ];
  }
  if (stage === 2) {
    if (run.flags.rival2) {
      return [say([`${rn}: You beat me fair and square. The bridge is yours. But I will be back at Saffron City!`], rn)];
    }
    return [
      say(
        [
          `${rn}: Well, well. You made it past the bridge duelists. I am almost impressed.`,
          `${rn}: My team got stronger too. Let us see who is ready for Vermilion Gym!`,
        ],
        rn,
      ),
      {
        op: 'battle',
        role: 'rival:2',
        onWin: [
          flag('rival2'),
          flag('nugget_cleared'),
          { op: 'give', item: 'coins', amount: 600 },
          say(
            [
              `${rn}: Argh! Why does that Pikachu never give up?`,
              `${rn}: Take the bridge prize, 600 coins. Buy some Super Potions. The road east to Vermilion City is open after you beat Misty!`,
            ],
            rn,
          ),
          save,
        ],
      },
    ];
  }
  if (stage === 3) {
    if (run.flags.rival3) {
      return [say([`${rn}: You stopped Team Rocket and beat me. The Champion seat is still mine. Come to Indigo Plateau!`], rn)];
    }
    return [
      say(
        [
          `${rn}: Silph Co., huh? You beat the Rockets on the lower floors. Not bad, ${run.playerName}.`,
          `${rn}: I came to take back what Team Rocket stole. Beat me, and the president is yours to save!`,
        ],
        rn,
      ),
      {
        op: 'battle',
        role: 'rival:3',
        onWin: [
          flag('rival3'),
          flag('silph_cleared'),
          { op: 'give', item: 'coins', amount: 2000 },
          say(
            [
              `${rn}: Hmph! I softened them up for you!`,
              `${rn}: The president is safe. Silph Co. is yours to brag about. I am heading to Indigo Plateau. Train hard, or do not come at all!`,
            ],
            rn,
          ),
          save,
        ],
      },
    ];
  }
  /* Stage 4: Champion at Indigo Plateau. */
  if (run.flags.champion) {
    return [say([`${rn}: You are the Champion now, ${run.playerName}. I will be back for that title. Count on it!`], rn)];
  }
  return [
    say(
      [
        `${rn}: So, you beat the Elite Four. I knew it would come down to us.`,
        `${rn}: I am the Champion now. My team adapts, and my bond is as strong as yours. Show me everything, ${run.playerName}!`,
      ],
      rn,
    ),
    {
      op: 'battle',
      role: 'rival:4',
      onWin: [
        flag('champion'),
        { op: 'cosmetic', cap: 'cap_champ', jacket: 'jacket_champ' },
        { op: 'give', item: 'coins', amount: 8000 },
        say(
          [
            `${rn}: ...I lost. To you. To Pikachu.`,
            `${rn}: You are the Kanto Champion, ${run.playerName}. Take care of that title. And of Pikachu.`,
          ],
          rn,
        ),
        save,
        { op: 'champion' },
      ],
    },
  ];
}

/* ---------------------------- Trainer scripts --------------------------- */

function trainerBody(trainerId: string, ctx: ScriptContext): ScriptCmd[] {
  const { run } = ctx;
  const already = run.flags[`t_${trainerId}`];
  const names: Record<string, [string, string, string]> = {
    bugcatcher: ['Bug Catcher Rick', 'Bug Catcher Rick: Hey! You have a Pikachu? My bugs are ready for you!', 'Bug Catcher Rick: My bugs need more training...'],
    bugcatcher2: ['Bug Catcher Doug', 'Bug Catcher Doug: My cocoons are hard as iron! Try to break through!', 'Bug Catcher Doug: My cocoons cracked!'],
    lass: ['Lass Robin', 'Lass Robin: I trained on Route 3 all morning. Let\'s see your team!', 'Lass Robin: You are really good!'],
    hiker: ['Hiker Clark', 'Hiker Clark: These rocks rolled down from Mt. Moon. My Pokémon are just as solid!', 'Hiker Clark: You chipped right through my rocks!'],
    nugget1: ['Bridge Duelist Timmy', 'Bridge Duelist Timmy: Nobody crosses Nugget Bridge without a battle! Go!', 'Bridge Duelist Timmy: Wow, you are fast!'],
    nugget2: ['Bridge Duelist Ethan', 'Bridge Duelist Ethan: I am the second duelist! My team is ready!', 'Bridge Duelist Ethan: You beat me too!'],
    nugget3: ['Bridge Duelist Nora', 'Bridge Duelist Nora: I am the last duelist before the top. Show me your best!', 'Bridge Duelist Nora: The top of the bridge is yours!'],
    route6a: ['Picnicker Dana', 'Picnicker Dana: A break by the river is nice, but a battle is better!', 'Picnicker Dana: What a battle!'],
    route6b: ['Camper Marco', 'Camper Marco: The road south goes to Vermilion City. First, beat my team!', 'Camper Marco: Vermilion is just south of here!'],
    sailor: ['Sailor Finn', 'Sailor Finn: Let\'s see if you are as tough as a sailor!', 'Sailor Finn: You are a real deckhand!'],
    rocket_forest: ['Jessie & James', 'Jessie: Prepare for trouble! James: And make it double!', 'Meowth: That is right! Team Rocket blasts off again!'],
    rocket_anne: ['Jessie & James', 'Jessie: That Rain Poncho is ours! James: And so is this ship!', 'Meowth: We will be back with a bigger team!'],
    rocket1: ['Jessie & James', 'Jessie: The Game Corner hideout is ours! James: Meowth, let us show them!', 'Meowth: Team Rocket blasts off again!'],
    rocket2: ['Jessie & James', 'Jessie: Silph Co. belongs to Team Rocket! James: And you are in our way!', 'Meowth: The boss will hear about this!'],
    rocket3: ['Jessie & James', 'James: We will not let you reach the president!', 'Meowth: That is right! ...Wait, where did they go?'],
    channeler: ['Channeler Hope', 'Channeler Hope: The ghosts are restless! Show them your courage!', 'Channeler Hope: The spirits are calm again.'],
  };
  const entry = names[trainerId] ?? [trainerId, 'Trainer: Let\'s battle!', 'Trainer: Good battle!'];
  const [name, intro, winLine] = entry;
  if (already) {
    return [say([`${name}: That was a great battle. Keep going!`], name)];
  }
  return [
    say([intro], name),
    {
      op: 'battle',
      role: trainerId,
      onWin: [flag(`t_${trainerId}`), say([winLine], name), { op: 'toast', title: 'TRAINER DEFEATED', sub: `${name} will remember that battle.` }, save],
    },
  ];
}

/* ----------------------------- NPC scripts ---------------------------- */

function oakBody(ctx: ScriptContext): ScriptCmd[] {
  const { run } = ctx;
  if (run.flags.lab_bonus) {
    return [
      say(
        [
          'Professor Oak: Hello, Ash! How is your bonus partner doing?',
          'Professor Oak: A bond grows in every battle. Heal at Pokémon Centers and your whole team grows closer to you.',
        ],
        'Professor Oak',
      ),
    ];
  }
  if (!run.badges.includes('brock')) {
    return [
      say(
        [
          'Professor Oak: Ash! You woke up late, but Pikachu chose you. That is a fine start.',
          'Professor Oak: Head north through Viridian City and Viridian Forest to Pewter City. Earn the Boulder Badge from Brock.',
          'Professor Oak: When you have that badge, come back here. I have a special partner waiting for you in the lab!',
        ],
        'Professor Oak',
      ),
    ];
  }
  return [
    say(
      [
        'Professor Oak: Wonderful! You earned the Boulder Badge!',
        'Professor Oak: As promised, pick one bonus partner from my lab. Bulbasaur, Charmander or Squirtle - choose the one that fits your team!',
      ],
      'Professor Oak',
    ),
    { op: 'labBonus' },
  ];
}

function tradeBody(ctx: ScriptContext): ScriptCmd[] {
  const { run } = ctx;
  if (run.flags.traded) {
    return [say(['Collector Nina: How is Lapras doing? It loves a trainer with a big heart. Take good care of it!'], 'Collector Nina')];
  }
  const hasGloom = run.party.some((c) => c.speciesId === 'gloom') || run.box.some((c) => c.speciesId === 'gloom');
  if (!hasGloom) {
    return [
      say(
        [
          'Collector Nina: I love rare Pokémon! I am looking for a Gloom.',
          'Collector Nina: Oddish live around Route 3 and Route 6. Oddish evolves into Gloom at Lv. 14. Bring me a Gloom, and I will trade you my Lapras!',
        ],
        'Collector Nina',
      ),
    ];
  }
  return [
    say(
      [
        'Collector Nina: Oh! Is that a Gloom? It is perfect for my collection!',
        'Collector Nina: A deal is a deal. Here is Lapras, a gentle Water-type from the open sea. Take good care of it!',
      ],
      'Collector Nina',
    ),
    { op: 'trade' },
    save,
    { op: 'toast', title: 'TRADE COMPLETE', sub: 'Gloom traded for Lapras!' },
  ];
}

function npcScript(id: string, ctx: ScriptContext): ScriptCmd[] | null {
  const npc = ctx.npc;
  if (!npc) return null;
  const { run } = ctx;
  const role = npc.role ?? '';
  if (role.startsWith('gym:')) {
    return [lock, { op: 'facePlayer', npc: id }, ...gymChallenge(role.slice(4), ctx), unlock];
  }
  if (role.startsWith('rival:')) {
    return [lock, { op: 'facePlayer', npc: id }, ...rivalBody(Number(role.slice(6)), ctx), unlock];
  }
  if (role.startsWith('trainer:')) {
    return [lock, { op: 'facePlayer', npc: id }, ...trainerBody(role.slice(8), ctx), unlock];
  }
  if (role === 'oak') {
    return [lock, { op: 'facePlayer', npc: id }, ...oakBody(ctx), unlock];
  }
  if (role === 'trade') {
    return [lock, { op: 'facePlayer', npc: id }, ...tradeBody(ctx), unlock];
  }
  if (role === 'guard_west') {
    return [
      lock,
      { op: 'facePlayer', npc: id },
      say(['Gate Guard: This road leads west to the Indigo Plateau.', 'Gate Guard: It is closed to everyone without all eight Kanto badges. Come back when you have them!'], npc.name),
      unlock,
    ];
  }
  if (role === 'guard_cerulean') {
    return [
      lock,
      { op: 'facePlayer', npc: id },
      say(['Gate Guard: Sorry! The road east to Route 6 and Vermilion City is closed.', 'Gate Guard: Bring me the Cascade Badge from Cerulean Gym and I will let you pass.'], npc.name),
      unlock,
    ];
  }
  if (role === 'guard_route6') {
    return [
      lock,
      { op: 'facePlayer', npc: id },
      say(['Gate Guard: Hold on! This gate leads west to Celadon City.', 'Gate Guard: It stays closed until you earn the Thunder Badge at Vermilion Gym. Head south to Vermilion City!'], npc.name),
      unlock,
    ];
  }
  if (role === 'guard_indigo') {
    return [
      lock,
      { op: 'facePlayer', npc: id },
      say(['League Guard: Beyond this gate lies Viridian City. Good luck at the League!'], npc.name),
      unlock,
    ];
  }
  return [lock, { op: 'facePlayer', npc: id }, say(npc.lines, npc.name), unlock];
}

/** Line-of-sight script: the trainer gasps, walks up to the player, then gives the challenge. */
function sightScript(id: string, ctx: ScriptContext): ScriptCmd[] | null {
  const me = ctx.npcs.find((n) => n.npc.id === id);
  if (!me) return null;
  const role = me.npc.role ?? '';
  if (role.startsWith('rival:')) {
    const stage = Number(role.slice(6));
    if (stage === 1 && ctx.run.flags.rival1) return null;
    if (stage === 2 && ctx.run.flags.rival2) return null;
    if (stage === 3 && ctx.run.flags.rival3) return null;
  } else if (role.startsWith('trainer:')) {
    if (ctx.run.flags[`t_${role.slice(8)}`]) return null;
  } else if (role.startsWith('gym:')) {
    if (ctx.run.flags[badgeFlag(role.slice(4))]) return null;
  } else {
    return null;
  }
  const pre: ScriptCmd[] = [lock, { op: 'facePlayer', npc: id }, { op: 'emote', npc: id, kind: '!' }, { op: 'wait', ms: 420 }];
  const dx = ctx.player.x - me.x;
  const dy = ctx.player.y - me.y;
  if (dx === 0 && dy !== 0) {
    const steps = Math.max(0, Math.abs(dy) - 1);
    if (steps > 0) pre.push({ op: 'move', npc: id, dir: dy > 0 ? 'down' : 'up', steps });
  } else if (dy === 0 && dx !== 0) {
    const steps = Math.max(0, Math.abs(dx) - 1);
    if (steps > 0) pre.push({ op: 'move', npc: id, dir: dx > 0 ? 'right' : 'left', steps });
  }
  let body: ScriptCmd[];
  if (role.startsWith('rival:')) body = rivalBody(Number(role.slice(6)), ctx);
  else if (role.startsWith('trainer:')) body = trainerBody(role.slice(8), ctx);
  else body = gymChallenge(role.slice(4), ctx);
  return [...pre, ...body, unlock];
}

/* ------------------------------ Door scripts ---------------------------- */

function guildBadges(run: GameRun): number {
  return run.badges.length;
}

function viridianGymScript(ctx: ScriptContext): ScriptCmd[] {
  const { run } = ctx;
  const gym = GYMS.giovanni;
  if (run.badges.includes('giovanni') || run.flags.badge_earth) {
    return [say(['VIRIDIAN GYM - The lights are off and the Leader has vanished. The Earth Badge is already yours.'], 'Viridian Gym')];
  }
  if (guildBadges(run) < 7) {
    return [
      say(
        [
          'VIRIDIAN GYM - The doors are locked.',
          'A sign on the door reads: "This Gym opens only for trainers who hold seven Kanto badges."',
        ],
        'Viridian Gym',
      ),
    ];
  }
  return [say(gym.before, gym.name), { op: 'battle', role: 'giovanni', onWin: [{ op: 'badge', gymId: 'giovanni' }, say(gym.after, gym.name), save] }];
}

function gameCornerScript(ctx: ScriptContext): ScriptCmd[] {
  const { run } = ctx;
  if (run.flags.gamecorner_cleared) {
    return [say(['CELADON GAME CORNER - The slot machines are quiet now. The hidden door behind the poster stands open and empty.'], 'Game Corner')];
  }
  return [
    say(
      [
        'CELADON GAME CORNER - A poster on the back wall is slightly crooked...',
        'You push the poster aside and find a hidden switch! A staircase leads down into a Rocket hideout!',
      ],
      'Game Corner',
    ),
    {
      op: 'battle',
      role: 'rocket1',
      onWin: [
        flag('gamecorner_cleared'),
        flag('silph_scope'),
        say(
          [
            'Team Rocket Grunt: No! The boss will be furious!',
            'You found the SILPH SCOPE on a table! It can show the true shape of Ghost Pokémon.',
            'Hidden door cleared: Team Rocket Hideout is empty. Now Saffron City and Pokémon Tower are within reach.',
          ],
          'Rocket Hideout',
        ),
        { op: 'toast', title: 'SILPH SCOPE RECEIVED', sub: 'It can reveal Ghost Pokémon in Pokémon Tower.' },
        save,
      ],
    },
  ];
}

function silphScript(ctx: ScriptContext): ScriptCmd[] {
  const { run } = ctx;
  if (run.flags.silph_cleared) {
    return [say(['SILPH CO. - The president shakes your hand. "Silph Co. is in your debt, Ash!"'], 'Silph Co.')];
  }
  return [
    say(
      [
        'SILPH CO. - The lobby is a mess. Team Rocket grunts guard every floor!',
        'You push through the first wave of Rockets...',
      ],
      'Silph Co.',
    ),
    {
      op: 'battle',
      role: 'rocket2',
      onWin: [
        say(['The elevator opens on the top floor. A Team Rocket Elite stands in front of the president\'s office!'], 'Silph Co.'),
        {
          op: 'battle',
          role: 'rocket3',
          onWin: [
            say(
              [
                'The president\'s door swings open... and Gary is standing there!',
                `${run.rivalName}: Took you long enough, ${run.playerName}. I beat the Rockets here. Now beat me, if you can!`,
              ],
              'Silph Co.',
            ),
            {
              op: 'battle',
              role: 'rival:3',
              onWin: [
                flag('silph_cleared'),
                { op: 'give', item: 'coins', amount: 2000 },
                say(
                  [
                    'Silph President: Thank you, Ash! You saved Silph Co. and all of our workers!',
                    'Silph President: Please take this reward: 2,000 coins. Also, the Silph Scope you got earlier can calm Pokémon Tower in Lavender Town.',
                    'Silph Co. is safe. The east road from Saffron City leads to Lavender Town.',
                  ],
                  'Silph President',
                ),
                save,
                { op: 'toast', title: 'SILPH CO. SAVED', sub: 'Lavender Town and Pokémon Tower are east of Saffron City.' },
              ],
            },
          ],
        },
      ],
    },
  ];
}

function towerScript(ctx: ScriptContext): ScriptCmd[] {
  const { run } = ctx;
  if (run.flags.tower_cleared) {
    return [say(['POKEMON TOWER - The tower is calm now. Soft light drifts between the gravestones.'], 'Pokémon Tower')];
  }
  if (!run.flags.silph_scope) {
    return [
      say(
        [
          'POKEMON TOWER - A cold wind pushes you back from the door.',
          'Something unseen is blocking the stairs. Without the Silph Scope, you cannot see what it is.',
        ],
        'Pokémon Tower',
      ),
    ];
  }
  return [
    say(
      [
        'POKEMON TOWER - You hold up the Silph Scope. The ghosts show their true shapes!',
        'Channeler Hope: The spirits are restless! Can you calm them with a battle?',
      ],
      'Pokémon Tower',
    ),
    {
      op: 'battle',
      role: 'channeler',
      onWin: [
        flag('tower_cleared'),
        { op: 'give', item: 'revive', amount: 1 },
        say(
          [
            'Channeler Hope: The spirits grow quiet... They can rest now.',
            'Channeler Hope: One of them left this Revive for you. The tower is at peace. Thank you, Ash.',
            'The road south from Lavender Town leads to Fuchsia City.',
          ],
          'Pokémon Tower',
        ),
        save,
        { op: 'toast', title: 'TOWER CALMED', sub: 'Fuchsia City is south of Lavender Town.' },
      ],
    },
  ];
}

function anneScript(ctx: ScriptContext): ScriptCmd[] {
  const { run } = ctx;
  if (run.flags.anne_cleared) {
    return [say(['S.S. ANNE - The great ship has set sail. The crew waves to you from the deck. The rain poncho in your bag is a fine memory!'], 'S.S. Anne')];
  }
  const duo: ScriptCmd[] = ctx.run.options?.yellowEnhanced
    ? [
        say(
          [
            'S.S. ANNE - Rain hammers the deck. Two figures in white uniforms block the gangway!',
            'Jessie: Prepare for trouble! James: And make it double! Meowth: And hand over that Rain Poncho!',
          ],
          'S.S. Anne',
        ),
        {
          op: 'battle',
          role: 'rocket_anne',
          onWin: [
            say(
              [
                'Jessie: Team Rocket blasts off again!',
                'Sailor Finn: You chased those two off! The crew can finish tying down the cargo now.',
              ],
              'S.S. Anne',
            ),
          ],
        },
      ]
    : [];
  return [
    ...duo,
    say(
      [
        'S.S. ANNE - Rain hammers the deck. The crew is busy tying down cargo!',
        'Sailor Finn: Hey, kid! A storm hit us at port. Give us a hand and the S.S. Anne can sail again!',
      ],
      'S.S. Anne',
    ),
    {
      op: 'battle',
      role: 'sailor',
      onWin: [
        flag('anne_cleared'),
        { op: 'give', item: 'coins', amount: 500 },
        { op: 'cosmetic', cap: 'cap_rain', jacket: 'jacket_rain' },
        say(
          [
            'Sailor Finn: You are a real deckhand! The cargo is safe and the S.S. Anne can sail again.',
            'Sailor Finn: Take this RAIN PONCHO from the crew, plus 500 coins for your help.',
            'You can wear the poncho from your Trainer Card!',
          ],
          'S.S. Anne',
        ),
        save,
        { op: 'toast', title: 'RAIN PONCHO UNLOCKED', sub: 'Equip it on your Trainer Card in the pause menu.' },
      ],
    },
  ];
}

function leagueScript(ctx: ScriptContext): ScriptCmd[] {
  const { run } = ctx;
  if (run.flags.champion) {
    return [say(['INDIGO PLATEAU - The Hall of Fame awaits its new Champion. Your team is remembered here forever.'], 'Pokémon League')];
  }
  if (guildBadges(run) < 8) {
    return [say(['INDIGO PLATEAU LEAGUE - The gate is closed.', `A league official checks your Badge Case: ${guildBadges(run)} of 8 badges. You need all eight to enter!`], 'Pokémon League')];
  }
  return [
    say(
      [
        'INDIGO PLATEAU LEAGUE - The great doors open. The Elite Four await!',
        'Elite Four Lorelei: Welcome, challenger. Beat all four of us and the Champion, and the title is yours!',
      ],
      'Pokémon League',
    ),
    {
      op: 'battle',
      role: 'lorelei',
      onWin: [
        say(['Lorelei: You froze right through my ice strategy. Bruno is next!'], 'Lorelei'),
        {
          op: 'battle',
          role: 'bruno',
          onWin: [
            say(['Bruno: Your bond is strong, Ash. Now face Agatha!'], 'Bruno'),
            {
              op: 'battle',
              role: 'agatha',
              onWin: [
                say(['Agatha: Heh! You have more spark than I expected. Lance is waiting!'], 'Agatha'),
                {
                  op: 'battle',
                  role: 'lance',
                  onWin: [
                    say(['Lance: Incredible! The Champion is waiting for you. Go, Ash!'], 'Lance'),
                    ...rivalBody(4, ctx),
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ];
}

function doorScript(rawAction: string, ctx: ScriptContext): ScriptCmd[] {
  const map = ctx.map;
  const b = ctx.building;
  const { run } = ctx;
  // Door script ids look like "door:<doorAction>:<mapId>"; strip the map suffix before matching.
  const tail = `:${map.id}`;
  const action = rawAction.endsWith(tail) ? rawAction.slice(0, -tail.length) : rawAction;
  if (action.startsWith('gym:')) {
    const gymId = action.slice(4);
    if (gymId === 'giovanni') return viridianGymScript(ctx);
    return gymChallenge(gymId, ctx);
  }
  switch (action) {
    case 'rest':
      return [
        { op: 'heal' },
        say(
          [
            `Welcome to the ${b?.label ?? 'Pokémon Center'}!`,
            'Your Pokémon are fully healed. Move PP is restored and every partner feels closer to you. Your bond grew!',
            'We can also keep your journey safe. Rest well!',
          ],
          'Pokémon Center',
        ),
      ];
    case 'shop':
      return [{ op: 'shop', title: b?.label ?? 'Poké Mart' }];
    case 'lab':
      if (!run.badges.includes('brock')) {
        return [say(['OAK POKEMON LAB - The lab is busy. Professor Oak is outside on the plaza.'], 'Oak Pokémon Lab')];
      }
      if (run.flags.lab_bonus) {
        return [say(['OAK POKEMON LAB - The lab is quiet. Professor Oak is out on the plaza.'], 'Oak Pokémon Lab')];
      }
      return [
        say(
          [
            'OAK POKEMON LAB - Professor Oak waves you inside.',
            'Three Poké Balls sit on the table. Pick one bonus partner for your journey!',
          ],
          'Oak Pokémon Lab',
        ),
        { op: 'labBonus' },
      ];
    case 'home':
      if (map.id === 'pallet') {
        return [
          say(
            [
              'Your house smells of fresh bread and morning tea.',
              'A note on the table reads: "Ash, you woke up late again! Pikachu is waiting at the lab. Come home for a rest anytime. - Mom"',
            ],
            'Your House',
          ),
        ];
      }
      return [say(['A cozy house with drawn curtains and a kettle humming inside.'], 'House')];
    case 'neighbor':
      if (map.id === 'pallet') {
        return [say(['RIVAL\'S HOUSE - A note on the door reads: "Gone to Viridian City. Do not wait up. - Gary"'], 'Rival\'s House')];
      }
      return [say(['The door is locked.'], 'House')];
    case 'museum':
      return [say(['PEWTER MUSEUM - The museum is closed today. The curator is busy polishing a giant fossil.'], 'Pewter Museum')];
    case 'safari':
      return [say(['SAFARI ZONE - The gate is closed today. The warden is out counting the Tauros.'], 'Safari Zone')];
    case 'anne':
      return anneScript(ctx);
    case 'gamecorner':
      return gameCornerScript(ctx);
    case 'silph':
      return silphScript(ctx);
    case 'tower':
      return towerScript(ctx);
    case 'league':
      return leagueScript(ctx);
    default:
      return [say(['The door is locked.'], 'Door')];
  }
}

/* ----------------------------- Trigger scripts ------------------------- */

function triggerScript(id: string, ctx: ScriptContext): ScriptCmd[] | null {
  const trig = ctx.trigger;
  if (!trig) return null;
  const set: ScriptCmd = { op: 'setFlag', flag: trig.flag };
  if (id === 'trigger:forest-lookout') {
    return [
      lock,
      set,
      say(
        [
          'VIRIDIAN FOREST',
          'Bug Catchers hide behind trees and watch for challengers. Tall grass hides wild Pokémon - some say a rare Pikachu lives here too!',
          'Pewter City lies north, past this forest.',
        ],
        'Viridian Forest',
      ),
      unlock,
    ];
  }
  if (id === 'trigger:route6-fork') {
    return [
      lock,
      set,
      say(
        [
          'ROUTE 6',
          'The road runs between Cerulean City in the north and Vermilion City in the south. A west gate leads to Celadon City.',
          'The gate guard will not let you pass without the Thunder Badge from Vermilion Gym.',
        ],
        'Route 6',
      ),
      unlock,
    ];
  }
  if (id === 'trigger:nugget-lookout') {
    return [
      lock,
      set,
      say(['NUGGET BRIDGE', 'Duelists wait all along the bridge. Beat them all, and a prize waits at the top!'], 'Nugget Bridge'),
      unlock,
    ];
  }
  return [set];
}

/* ------------------------------ Registry ------------------------------- */

/** Builds the command list for a script id. */
export function buildScript(id: string, ctx: ScriptContext): ScriptCmd[] | null {
  const sep = id.indexOf(':');
  const head = sep < 0 ? id : id.slice(0, sep);
  const rest = sep < 0 ? '' : id.slice(sep + 1);
  switch (head) {
    case 'npc':
      return npcScript(rest, ctx);
    case 'sight':
      return sightScript(rest, ctx);
    case 'sign':
      if (ctx.sign === undefined) return null;
      return [say(ctx.sign.split('\n'), 'Signpost')];
    case 'item': {
      const pk = ctx.map.pickups.find((p) => p.id === rest);
      if (!pk) return null;
      const message = pk.item === 'coins' ? `You found ${pk.amount} coins!` : `You found ${pk.label} x${pk.amount}!`;
      return [
        { op: 'setFlag', flag: pk.flag },
        { op: 'give', item: pk.item, amount: pk.amount },
        { op: 'toast', title: 'ITEM FOUND', sub: message },
        save,
      ];
    }
    case 'door':
      return doorScript(rest, ctx);
    case 'trigger':
      return triggerScript(id, ctx);
    case 'wild':
      return null;
    default:
      return null;
  }
}

export const SPECIES_NAMES: Record<string, string> = Object.fromEntries(
  Object.entries(SPECIES).map(([id, sp]) => [id, sp.name]),
);
