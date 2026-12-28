import type {
  AbilityId,
  CosmeticDef,
  Element,
  EpisodeDef,
  HeldEffect,
  ItemId,
  MoveDef,
  SignaturePhase,
  SpeciesDef,
  StatusCondition,
  TacticDef,
  TacticId,
} from './types';

/* ------------------------------------------------------------------ */
/* TYPES                                                               */
/* ------------------------------------------------------------------ */

export const ELEMENT_COLORS: Record<Element, string> = {
  Normal: '#b6b29a',
  Fire: '#f08030',
  Water: '#6890f0',
  Ice: '#98d8d8',
  Electric: '#e8c22f',
  Grass: '#78c850',
  Flying: '#a890f0',
  Bug: '#a8b820',
  Poison: '#a040a0',
  Rock: '#b8a038',
  Ground: '#d8b45a',
  Psychic: '#f85888',
  Ghost: '#705898',
  Fighting: '#c03028',
  Dragon: '#7038f8',
  Fairy: '#ee99ac',
  Dark: '#705848',
  Steel: '#b8b8d0',
};

export const ELEMENT_SOFT: Record<Element, string> = {
  Normal: '#efeee3',
  Fire: '#ffe1d1',
  Water: '#d8e6ff',
  Ice: '#d9f4f7',
  Electric: '#fff3c4',
  Grass: '#d9f7dc',
  Flying: '#ece5ff',
  Bug: '#f0f2c8',
  Poison: '#f0dcf0',
  Rock: '#f0e6c4',
  Ground: '#f6e8c4',
  Psychic: '#ffe0ea',
  Ghost: '#e2dcf0',
  Fighting: '#f6d6d2',
  Dragon: '#e2d8ff',
  Fairy: '#ffe3ea',
  Dark: '#e2d8d2',
  Steel: '#e4e6f0',
};

export const TYPE_CHART: Partial<Record<Element, Partial<Record<Element, number>>>> = {
  Normal: { Rock: 0.5, Ghost: 0 },
  Fire: { Grass: 2, Bug: 2, Ice: 2, Fire: 0.5, Water: 0.5, Rock: 0.5, Dragon: 0.5, Steel: 2 },
  Water: { Fire: 2, Ground: 2, Rock: 2, Ice: 0.5, Water: 0.5, Grass: 0.5, Dragon: 0.5 },
  Ice: { Fire: 0.5, Water: 0.5, Grass: 2, Ice: 0.5, Ground: 2, Flying: 2, Dragon: 2 },
  Electric: { Water: 2, Flying: 2, Electric: 0.5, Grass: 0.5, Dragon: 0.5, Ground: 0 },
  Grass: { Water: 2, Ground: 2, Rock: 2, Fire: 0.5, Grass: 0.5, Poison: 0.5, Flying: 0.5, Bug: 0.5, Dragon: 0.5, Ice: 0.5 },
  Flying: { Grass: 2, Fighting: 2, Bug: 2, Electric: 0.5, Rock: 0.5 },
  Bug: { Grass: 2, Psychic: 2, Fire: 0.5, Fighting: 0.5, Poison: 0.5, Flying: 0.5, Ghost: 0.5 },
  Poison: { Grass: 2, Poison: 0.5, Ground: 0.5, Rock: 0.5, Ghost: 0.5 },
  Rock: { Fire: 2, Flying: 2, Bug: 2, Ice: 2, Fighting: 0.5, Ground: 0.5 },
  Ground: { Fire: 2, Electric: 2, Poison: 2, Rock: 2, Grass: 0.5, Bug: 0.5, Flying: 0 },
  Psychic: { Fighting: 2, Poison: 2, Psychic: 0.5, Dark: 0, Steel: 0.5 },
  Ghost: { Psychic: 2, Ghost: 2, Normal: 0, Dark: 0.5, Steel: 0.5 },
  Fighting: { Normal: 2, Rock: 2, Ice: 2, Poison: 0.5, Flying: 0.5, Psychic: 0.5, Bug: 0.5, Ghost: 0, Dark: 2, Steel: 2, Fairy: 0.5 },
  Dragon: { Dragon: 2, Fire: 0.5, Water: 0.5, Electric: 0.5, Grass: 0.5 },
  Dark: { Psychic: 2, Ghost: 2, Fighting: 0.5, Dark: 0.5, Fairy: 0.5 },
  Steel: { Fire: 0.5, Water: 0.5, Electric: 0.5, Ice: 2, Rock: 2, Steel: 0.5, Fairy: 2 },
};

/** Extra matchups that apply when the "Fairy matchups" option is on (Gen 6+ chart). */
export const FAIRY_TYPE_CHART: Partial<Record<Element, Partial<Record<Element, number>>>> = {
  Fairy: { Fighting: 2, Dragon: 2, Dark: 2, Fire: 0.5, Poison: 0.5, Steel: 0.5 },
  Fighting: { Fairy: 0.5 },
  Bug: { Fairy: 0.5 },
  Dragon: { Fairy: 0 },
  Poison: { Fairy: 2 },
};

/* ------------------------------------------------------------------ */
/* MOVES                                                               */
/* ------------------------------------------------------------------ */

const mv = (
  id: string,
  name: string,
  type: Element,
  power: number,
  accuracy: number,
  pp: number,
  description: string,
  extra: Partial<MoveDef> = {},
): MoveDef => ({ id, name, type, power, accuracy, pp, description, category: power > 0 ? 'physical' : undefined, ...extra });

export const MOVES: Record<string, MoveDef> = {
  /* Normal */
  tackle: mv('tackle', 'Tackle', 'Normal', 40, 100, 35, 'A full-body charge. Plain, but always useful.'),
  scratch: mv('scratch', 'Scratch', 'Normal', 40, 100, 35, 'Rakes the foe with sharp claws.'),
  quick_attack: mv('quick_attack', 'Quick Attack', 'Normal', 40, 100, 25, 'A fast lunge that strikes before the foe can move.', { priority: 1 }),
  bite: mv('bite', 'Bite', 'Normal', 60, 100, 25, 'Bites down hard with sharp teeth.'),
  headbutt: mv('headbutt', 'Headbutt', 'Normal', 70, 100, 15, 'A sturdy ram with the top of the head.'),
  body_slam: mv('body_slam', 'Body Slam', 'Normal', 75, 100, 10, 'Drops the whole body onto the foe. May paralyze.', { effect: { kind: 'status', target: 'foe', status: 'paralysis', chance: 30 } }),
  hyper_fang: mv('hyper_fang', 'Hyper Fang', 'Normal', 80, 90, 10, 'A nasty bite that may make the foe flinch.', { flinch: 20 }),
  slash: mv('slash', 'Slash', 'Normal', 70, 100, 15, 'A quick, clean cut with sharp claws.'),
  take_down: mv('take_down', 'Take Down', 'Normal', 90, 85, 10, 'A reckless full-power charge that also hurts the user.', { recoil: 0.25 }),
  mega_punch: mv('mega_punch', 'Mega Punch', 'Normal', 80, 85, 10, 'A heavy, winding punch.'),
  mega_kick: mv('mega_kick', 'Mega Kick', 'Normal', 110, 75, 5, 'A powerful kick with a long wind-up.'),
  horn_attack: mv('horn_attack', 'Horn Attack', 'Normal', 65, 100, 15, 'Jabs the foe with a sharp horn.'),
  iron_tail: mv('iron_tail', 'Iron Tail', 'Steel', 100, 75, 15, 'Slams the foe with a tail as hard as steel.'),
  metal_claw: mv('metal_claw', 'Metal Claw', 'Steel', 50, 95, 35, 'Rakes the foe with steel-hard claws. May raise attack.', { effect: { kind: 'atk', target: 'self', stages: 1, chance: 10 } }),
  iron_head: mv('iron_head', 'Iron Head', 'Steel', 80, 100, 15, 'Slams the foe with a head as hard as iron.'),
  flash_cannon: mv('flash_cannon', 'Flash Cannon', 'Steel', 80, 100, 10, 'Fires a blast of light that may lower defense.', { effect: { kind: 'def', target: 'foe', stages: 1, chance: 10 } }),
  crunch: mv('crunch', 'Crunch', 'Dark', 80, 100, 15, 'Crunches with sharp fangs that may lower defense.', { effect: { kind: 'def', target: 'foe', stages: 1, chance: 20 } }),
  dark_pulse: mv('dark_pulse', 'Dark Pulse', 'Dark', 80, 100, 15, 'Looses a horrible aura that may make the foe flinch.', { flinch: 20 }),
  swift: mv('swift', 'Swift', 'Normal', 60, 100, 20, 'Sprays star-shaped rays that never miss.', { alwaysHit: true }),
  growl: mv('growl', 'Growl', 'Normal', 0, 100, 25, 'A cute growl that lowers the foe\'s attack.', { effect: { kind: 'atk', target: 'foe', stages: 1 } }),
  leer: mv('leer', 'Leer', 'Normal', 0, 100, 20, 'A fierce stare that lowers the foe\'s defense.', { effect: { kind: 'def', target: 'foe', stages: 1 } }),
  tail_whip: mv('tail_whip', 'Tail Whip', 'Normal', 0, 100, 20, 'Wags the tail to lower the foe\'s defense.', { effect: { kind: 'def', target: 'foe', stages: 1 } }),
  harden: mv('harden', 'Harden', 'Normal', 0, 100, 20, 'Tenses the body to raise defense.', { effect: { kind: 'def', target: 'self', stages: 1 } }),
  focus_energy: mv('focus_energy', 'Focus Energy', 'Normal', 0, 100, 15, 'Pumps up and sharpens focus. Raises the critical-hit ratio.', { effect: { kind: 'focus', target: 'self' } }),
  agility: mv('agility', 'Agility', 'Normal', 0, 100, 15, 'Relaxes the body and sharply raises speed.', { effect: { kind: 'spd', target: 'self', stages: 2 } }),
  recover: mv('recover', 'Recover', 'Normal', 0, 100, 8, 'Rests for a moment and restores half of max HP.', { effect: { kind: 'heal', target: 'self', amount: 0.5 } }),
  double_team: mv('double_team', 'Double Team', 'Normal', 0, 100, 15, 'Moves fast to raise evasion and make the foe\'s moves harder to land.', { effect: { kind: 'eva', target: 'self', stages: 1 } }),
  smokescreen: mv('smokescreen', 'Smokescreen', 'Normal', 0, 100, 20, 'Lowers the foe\'s accuracy with a cloud of thick smoke.', { effect: { kind: 'acc', target: 'foe', stages: 1 } }),

  /* Fire */
  ember: mv('ember', 'Ember', 'Fire', 40, 100, 25, 'A small burst of hot flame that may burn.', { effect: { kind: 'status', target: 'foe', status: 'burn', chance: 10 } }),
  fire_fang: mv('fire_fang', 'Fire Fang', 'Fire', 60, 95, 15, 'Bites down with blazing teeth that may burn.', { effect: { kind: 'status', target: 'foe', status: 'burn', chance: 10 } }),
  flame_wheel: mv('flame_wheel', 'Flame Wheel', 'Fire', 65, 100, 20, 'Rolls into the foe wrapped in fire that may burn.', { effect: { kind: 'status', target: 'foe', status: 'burn', chance: 10 } }),
  flamethrower: mv('flamethrower', 'Flamethrower', 'Fire', 90, 100, 15, 'A stream of intense fire that may burn the foe.', { effect: { kind: 'status', target: 'foe', status: 'burn', chance: 10 } }),
  fire_blast: mv('fire_blast', 'Fire Blast', 'Fire', 110, 85, 5, 'A huge burst of flame shaped like a star that may burn.', { effect: { kind: 'status', target: 'foe', status: 'burn', chance: 10 } }),
  will_o_wisp: mv('will_o_wisp', 'Will-O-Wisp', 'Fire', 0, 75, 15, 'Launches a sinister flame that burns the foe.', { effect: { kind: 'status', target: 'foe', status: 'burn' } }),

  /* Water */
  bubble: mv('bubble', 'Bubble', 'Water', 40, 100, 30, 'Sprays a cluster of hard bubbles.'),
  water_gun: mv('water_gun', 'Water Gun', 'Water', 40, 100, 25, 'Squirts a jet of water at the foe.'),
  aqua_jet: mv('aqua_jet', 'Aqua Jet', 'Water', 40, 100, 20, 'Rides a jet of water and strikes first.', { priority: 1 }),
  bubble_beam: mv('bubble_beam', 'Bubble Beam', 'Water', 65, 100, 20, 'A strong stream of bubbles.'),
  water_pulse: mv('water_pulse', 'Water Pulse', 'Water', 60, 100, 20, 'A pulsing blast of water.'),
  surf: mv('surf', 'Surf', 'Water', 90, 100, 15, 'A giant wave crashes down on the foe.'),
  volt_tackle: mv('volt_tackle', 'Volt Tackle', 'Electric', 120, 100, 15, 'Pikachu\'s signature electrified tackle. It may paralyze and hurts the user a little.', { recoil: 0.25, effect: { kind: 'status', target: 'foe', status: 'paralysis', chance: 10 } }),
  hydro_pump: mv('hydro_pump', 'Hydro Pump', 'Water', 110, 80, 5, 'A huge blast of water under high pressure.'),
  withdraw: mv('withdraw', 'Withdraw', 'Water', 0, 100, 15, 'Pulls into its shell to raise defense.', { effect: { kind: 'def', target: 'self', stages: 1 } }),

  /* Ice */
  ice_beam: mv('ice_beam', 'Ice Beam', 'Ice', 90, 100, 10, 'Fires a freezing beam of ice that may freeze the foe.', { effect: { kind: 'status', target: 'foe', status: 'freeze', chance: 10 } }),

  /* Electric */
  thunder_shock: mv('thunder_shock', 'Thunder Shock', 'Electric', 40, 100, 30, 'A jolt of electricity that may paralyze the foe.', { effect: { kind: 'status', target: 'foe', status: 'paralysis', chance: 10 } }),
  spark: mv('spark', 'Spark', 'Electric', 60, 100, 20, 'An electrified tackle that may paralyze the foe.', { effect: { kind: 'status', target: 'foe', status: 'paralysis', chance: 30 } }),
  thunder_wave: mv('thunder_wave', 'Thunder Wave', 'Electric', 0, 100, 20, 'A weak jolt that paralyzes the foe.', { effect: { kind: 'status', target: 'foe', status: 'paralysis' } }),
  shock_wave: mv('shock_wave', 'Shock Wave', 'Electric', 60, 100, 20, 'A fast electric blast that never misses.', { alwaysHit: true }),
  thunderbolt: mv('thunderbolt', 'Thunderbolt', 'Electric', 90, 100, 15, 'A strong bolt of lightning that may paralyze the foe.', { effect: { kind: 'status', target: 'foe', status: 'paralysis', chance: 10 } }),
  thunder: mv('thunder', 'Thunder', 'Electric', 115, 75, 10, 'A mighty thunderclap that may paralyze the foe.', { effect: { kind: 'status', target: 'foe', status: 'paralysis', chance: 30 } }),

  /* Grass */
  vine_whip: mv('vine_whip', 'Vine Whip', 'Grass', 45, 100, 25, 'Strikes with thin, whipping vines.'),
  absorb: mv('absorb', 'Absorb', 'Grass', 40, 100, 25, 'Drains energy from the foe to heal the user.', { effect: { kind: 'drain', target: 'self', amount: 0.5 } }),
  razor_leaf: mv('razor_leaf', 'Razor Leaf', 'Grass', 55, 95, 25, 'Flings sharp leaves at the foe.'),
  stun_spore: mv('stun_spore', 'Stun Spore', 'Grass', 0, 75, 20, 'Scatters a powder that paralyzes the foe.', { effect: { kind: 'status', target: 'foe', status: 'paralysis' } }),
  sleep_powder: mv('sleep_powder', 'Sleep Powder', 'Grass', 0, 75, 15, 'Scatters a soothing powder that puts the foe to sleep.', { effect: { kind: 'status', target: 'foe', status: 'sleep' } }),
  mega_drain: mv('mega_drain', 'Mega Drain', 'Grass', 60, 100, 15, 'Drains more energy from the foe to heal.', { effect: { kind: 'drain', target: 'self', amount: 0.5 } }),
  giga_drain: mv('giga_drain', 'Giga Drain', 'Grass', 80, 100, 10, 'Drains a lot of energy from the foe.', { effect: { kind: 'drain', target: 'self', amount: 0.5 } }),
  petal_dance: mv('petal_dance', 'Petal Dance', 'Grass', 90, 100, 10, 'Cuts the foe with a storm of petals.'),
  solar_beam: mv('solar_beam', 'Solar Beam', 'Grass', 110, 85, 5, 'Gathers sunlight for a turn, then fires a powerful beam.', { charge: 'took in sunlight!' }),
  synthesis: mv('synthesis', 'Synthesis', 'Grass', 0, 100, 8, 'Soaks up sunlight to restore half of max HP.', { effect: { kind: 'heal', target: 'self', amount: 0.5 } }),

  /* Flying */
  gust: mv('gust', 'Gust', 'Flying', 40, 100, 35, 'Blows a small whirlwind at the foe.'),
  peck: mv('peck', 'Peck', 'Flying', 35, 100, 35, 'Jabs the foe with a sharp beak.'),
  wing_attack: mv('wing_attack', 'Wing Attack', 'Flying', 60, 100, 35, 'Strikes the foe with spread wings.'),
  aerial_ace: mv('aerial_ace', 'Aerial Ace', 'Flying', 60, 100, 20, 'A swift cut that never misses.', { alwaysHit: true }),
  drill_peck: mv('drill_peck', 'Drill Peck', 'Flying', 80, 100, 20, 'Twists the beak like a drill.'),
  sky_attack: mv('sky_attack', 'Sky Attack', 'Flying', 110, 85, 5, 'Dives from high above in a blaze of light after a turn of charging.', { charge: 'is glowing brightly!' }),
  fly: mv('fly', 'Fly', 'Flying', 90, 95, 15, 'Soars high and dives onto the foe. Also a partner field move in Yellow Enhanced.'),

  /* Bug */
  string_shot: mv('string_shot', 'String Shot', 'Bug', 0, 95, 30, 'Wraps the foe in silk and sharply lowers speed.', { effect: { kind: 'spd', target: 'foe', stages: 2 } }),
  leech_life: mv('leech_life', 'Leech Life', 'Bug', 40, 100, 15, 'Bites the foe and drains its energy.', { effect: { kind: 'drain', target: 'self', amount: 0.5 } }),
  fury_cutter: mv('fury_cutter', 'Fury Cutter', 'Bug', 50, 95, 20, 'Slices with sharp forelegs.'),
  twineedle: mv('twineedle', 'Twineedle', 'Bug', 50, 100, 20, 'Strikes twice with both stingers. May poison.', { hits: [2, 2], effect: { kind: 'status', target: 'foe', status: 'poison', chance: 20 } }),
  bug_bite: mv('bug_bite', 'Bug Bite', 'Bug', 60, 100, 20, 'Chews on the foe with strong mandibles.'),
  silver_wind: mv('silver_wind', 'Silver Wind', 'Bug', 60, 100, 10, 'A silvery wind that can raise attack.', { effect: { kind: 'atk', target: 'self', stages: 1, chance: 10 } }),
  pin_missile: mv('pin_missile', 'Pin Missile', 'Bug', 60, 95, 20, 'Fires a volley of two to five sharp pins.', { hits: [2, 5] }),

  /* Poison */
  poison_sting: mv('poison_sting', 'Poison Sting', 'Poison', 35, 100, 35, 'Stabs with a toxic barb that may poison.', { effect: { kind: 'status', target: 'foe', status: 'poison', chance: 30 } }),
  acid: mv('acid', 'Acid', 'Poison', 40, 100, 30, 'Splashes acid that can lower defense.', { effect: { kind: 'def', target: 'foe', stages: 1, chance: 10 } }),
  smog: mv('smog', 'Smog', 'Poison', 40, 70, 20, 'Coughs up a cloud of toxic gas that may poison.', { effect: { kind: 'status', target: 'foe', status: 'poison', chance: 40 } }),
  sludge: mv('sludge', 'Sludge', 'Poison', 65, 100, 20, 'Hurls a glob of nasty sludge that may poison.', { effect: { kind: 'status', target: 'foe', status: 'poison', chance: 30 } }),
  poison_jab: mv('poison_jab', 'Poison Jab', 'Poison', 80, 100, 20, 'Stabs the foe with a toxic stinger that may poison.', { effect: { kind: 'status', target: 'foe', status: 'poison', chance: 30 } }),
  sludge_bomb: mv('sludge_bomb', 'Sludge Bomb', 'Poison', 90, 100, 10, 'Blasts the foe with a big ball of sludge that may poison.', { effect: { kind: 'status', target: 'foe', status: 'poison', chance: 30 } }),

  /* Rock */
  rock_throw: mv('rock_throw', 'Rock Throw', 'Rock', 50, 90, 15, 'Hurls a small rock at the foe.'),
  rock_tomb: mv('rock_tomb', 'Rock Tomb', 'Rock', 60, 95, 15, 'Drops rocks that slow the foe down.', { effect: { kind: 'spd', target: 'foe', stages: 1, chance: 100 } }),
  rollout: mv('rollout', 'Rollout', 'Rock', 50, 90, 20, 'Curls up and rolls into the foe.'),
  rock_slide: mv('rock_slide', 'Rock Slide', 'Rock', 75, 90, 10, 'Drops a slide of large rocks.'),
  ancient_power: mv('ancient_power', 'Ancient Power', 'Rock', 60, 100, 5, 'Hurls a prehistoric stone. Can raise attack.', { effect: { kind: 'atk', target: 'self', stages: 1, chance: 10 } }),

  /* Ground */
  sand_attack: mv('sand_attack', 'Sand Attack', 'Ground', 0, 100, 20, 'Throws sand to lower the foe\'s accuracy.', { effect: { kind: 'acc', target: 'foe', stages: 1 } }),
  mud_slap: mv('mud_slap', 'Mud-Slap', 'Ground', 20, 100, 10, 'Slaps mud into the foe\'s eyes and lowers its accuracy.', { effect: { kind: 'acc', target: 'foe', stages: 1, chance: 100 } }),
  bulldoze: mv('bulldoze', 'Bulldoze', 'Ground', 60, 100, 20, 'Shakes the ground and slows the foe.', { effect: { kind: 'spd', target: 'foe', stages: 1, chance: 100 } }),
  dig: mv('dig', 'Dig', 'Ground', 80, 100, 10, 'Burrows underground for a turn, then strikes from below. Most moves cannot hit it underground.', { charge: 'burrowed underground!' }),
  magnitude: mv('magnitude', 'Magnitude', 'Ground', 70, 100, 20, 'A shaking quake that hits the foe.'),
  earthquake: mv('earthquake', 'Earthquake', 'Ground', 100, 100, 10, 'A powerful quake that shakes the whole field.'),

  /* Psychic */
  confusion: mv('confusion', 'Confusion', 'Psychic', 50, 100, 25, 'A weak psychic force that may confuse the foe.', { effect: { kind: 'confuse', target: 'foe', chance: 10 } }),
  psybeam: mv('psybeam', 'Psybeam', 'Psychic', 65, 100, 20, 'Fires a strange rainbow-coloured beam that may confuse the foe.', { effect: { kind: 'confuse', target: 'foe', chance: 10 } }),
  psychic: mv('psychic', 'Psychic', 'Psychic', 90, 100, 10, 'A strong psychic blast that can lower defense.', { effect: { kind: 'def', target: 'foe', stages: 1, chance: 10 } }),
  meditate: mv('meditate', 'Meditate', 'Psychic', 0, 100, 20, 'Calms the mind and raises attack.', { effect: { kind: 'atk', target: 'self', stages: 1 } }),
  barrier: mv('barrier', 'Barrier', 'Psychic', 0, 100, 15, 'Builds a wall of light and sharply raises defense.', { effect: { kind: 'def', target: 'self', stages: 2 } }),

  /* Ghost */
  lick: mv('lick', 'Lick', 'Ghost', 30, 100, 30, 'Licks the foe with a cold tongue that may paralyze.', { effect: { kind: 'status', target: 'foe', status: 'paralysis', chance: 30 } }),
  confuse_ray: mv('confuse_ray', 'Confuse Ray', 'Ghost', 0, 100, 15, 'A creepy light that confuses the foe.', { effect: { kind: 'confuse', target: 'foe' } }),
  night_shade: mv('night_shade', 'Night Shade', 'Ghost', 60, 100, 15, 'A dark shadow that drains warmth.'),
  shadow_ball: mv('shadow_ball', 'Shadow Ball', 'Ghost', 80, 100, 15, 'Hurls a ball of dark shadows.'),

  /* Fighting */
  low_kick: mv('low_kick', 'Low Kick', 'Fighting', 50, 100, 20, 'A quick kick to the foe\'s legs.'),
  karate_chop: mv('karate_chop', 'Karate Chop', 'Fighting', 50, 100, 25, 'A sharp chop with the side of the hand.'),
  mach_punch: mv('mach_punch', 'Mach Punch', 'Fighting', 40, 100, 30, 'A fast punch thrown before the foe moves.', { priority: 1 }),
  brick_break: mv('brick_break', 'Brick Break', 'Fighting', 75, 100, 15, 'A strong chop that breaks through guards.'),
  seismic_toss: mv('seismic_toss', 'Seismic Toss', 'Fighting', 70, 100, 20, 'Throws the foe with fighting spirit.'),
  cross_chop: mv('cross_chop', 'Cross Chop', 'Fighting', 100, 80, 5, 'A risky double chop with both hands.'),
  bulk_up: mv('bulk_up', 'Bulk Up', 'Fighting', 0, 100, 20, 'Pumps up muscles to raise attack.', { effect: { kind: 'atk', target: 'self', stages: 1 } }),

  /* Dragon */
  dragon_rage: mv('dragon_rage', 'Dragon Rage', 'Dragon', 50, 100, 10, 'Shoots a shock wave of dragon energy.'),
  dragon_breath: mv('dragon_breath', 'Dragon Breath', 'Dragon', 60, 100, 20, 'Breathes a blast of dragon energy that may paralyze the foe.', { effect: { kind: 'status', target: 'foe', status: 'paralysis', chance: 30 } }),
  dragon_claw: mv('dragon_claw', 'Dragon Claw', 'Dragon', 80, 100, 15, 'Slashes the foe with sharp dragon claws.'),
  dragon_dance: mv('dragon_dance', 'Dragon Dance', 'Dragon', 0, 100, 15, 'A mystic dance that raises attack.', { effect: { kind: 'atk', target: 'self', stages: 1 } }),
  outrage: mv('outrage', 'Outrage', 'Dragon', 110, 100, 10, 'Ramps through the foe in a wild rage.'),

  /* Fairy (matchups apply when the Fairy matchups option is on) */
  fairy_wind: mv('fairy_wind', 'Fairy Wind', 'Fairy', 40, 100, 30, 'Whips up a gust of sparkling fairy wind.'),
  dazzling_gleam: mv('dazzling_gleam', 'Dazzling Gleam', 'Fairy', 80, 100, 10, 'Damages the foe with a powerful flash of light.'),
  moonblast: mv('moonblast', 'Moonblast', 'Fairy', 95, 100, 10, 'Borrows the power of the moon to blast the foe.'),
};

/** Damaging moves that use Special Attack and Special Defense when the modern move split is on. */
const SPECIAL_MOVES = [
  'swift',
  'flash_cannon', 'dark_pulse',
  'ember', 'flamethrower', 'fire_blast',
  'bubble', 'water_gun', 'bubble_beam', 'water_pulse', 'surf', 'hydro_pump',
  'ice_beam',
  'thunder_shock', 'shock_wave', 'thunderbolt', 'thunder',
  'absorb', 'mega_drain', 'giga_drain', 'petal_dance', 'solar_beam',
  'gust', 'silver_wind',
  'acid', 'smog', 'sludge', 'sludge_bomb',
  'ancient_power', 'mud_slap',
  'confusion', 'psybeam', 'psychic',
  'night_shade', 'shadow_ball',
  'dragon_rage', 'dragon_breath',
  'fairy_wind', 'dazzling_gleam', 'moonblast',
];
for (const id of SPECIAL_MOVES) {
  if (MOVES[id]) MOVES[id].category = 'special';
}

/* ------------------------------------------------------------------ */
/* POKEMON SPECIES                                                     */
/* ------------------------------------------------------------------ */

const sp = (
  id: string,
  dex: number,
  name: string,
  element: Element,
  secondary: Element | undefined,
  base: [number, number, number, number],
  catchRate: number,
  expYield: number,
  height: string,
  weight: string,
  learnset: Array<[number, string]>,
  description: string,
  flavor: string,
  cry: [number, number],
  evolvesTo?: string,
  evolveLevel?: number,
): SpeciesDef => ({
  id,
  dex,
  name,
  element,
  secondary,
  base: { hp: base[0], atk: base[1], def: base[2], spd: base[3] },
  catchRate,
  expYield,
  height,
  weight,
  learnset: learnset.map(([level, move]) => ({ level, move })),
  description,
  flavor,
  cry,
  evolvesTo,
  evolveLevel,
});

export const SPECIES_LIST: SpeciesDef[] = [
  sp('bulbasaur', 1, 'Bulbasaur', 'Grass', 'Poison', [45, 49, 49, 45], 0.45, 64, '2\'04"', '15 lb',
    [[1, 'tackle'], [1, 'growl'], [4, 'vine_whip'], [7, 'absorb'], [10, 'razor_leaf'], [13, 'stun_spore'], [16, 'mega_drain'], [20, 'petal_dance'], [24, 'solar_beam']],
    'A shy seed Pokémon with a bulb that drinks the morning sun.', 'The bulb on its back grows as it rests. It seems calmer when it hears a familiar voice.', [340, 520], 'ivysaur', 14),
  sp('ivysaur', 2, 'Ivysaur', 'Grass', 'Poison', [60, 62, 63, 60], 0.3, 142, '3\'03"', '29 lb',
    [[1, 'tackle'], [1, 'growl'], [1, 'vine_whip'], [7, 'absorb'], [10, 'razor_leaf'], [13, 'stun_spore'], [16, 'mega_drain'], [20, 'petal_dance'], [24, 'solar_beam']],
    'A confident battler whose bud has opened into a bright pink bloom.', 'Its leaves give off a sweet scent that relaxes allies in a tough battle.', [380, 620]),
  sp('charmander', 4, 'Charmander', 'Fire', undefined, [39, 52, 43, 65], 0.45, 62, '2\'00"', '19 lb',
    [[1, 'scratch'], [1, 'growl'], [4, 'ember'], [8, 'fire_fang'], [12, 'slash'], [16, 'flame_wheel'], [20, 'flamethrower'], [24, 'fire_blast']],
    'A lively lizard with a flame that flickers with its mood.', 'It trains hard to prove it is worthy of a place beside its trainer.', [430, 660], 'charmeleon', 14),
  sp('charmeleon', 5, 'Charmeleon', 'Fire', undefined, [58, 64, 58, 80], 0.3, 142, '3\'07"', '42 lb',
    [[1, 'scratch'], [1, 'growl'], [1, 'ember'], [8, 'fire_fang'], [12, 'slash'], [16, 'flame_wheel'], [20, 'flamethrower'], [24, 'fire_blast']],
    'A fierce fighter that loves a close battle.', 'Its tail flame burns hotter when its partner is in danger.', [460, 720]),
  sp('squirtle', 7, 'Squirtle', 'Water', undefined, [44, 48, 65, 43], 0.45, 63, '1\'08"', '20 lb',
    [[1, 'tackle'], [1, 'tail_whip'], [4, 'bubble'], [7, 'water_gun'], [10, 'withdraw'], [13, 'aqua_jet'], [16, 'bubble_beam'], [20, 'water_pulse'], [24, 'surf'], [28, 'hydro_pump']],
    'A playful turtle with a hard shell and a soft heart.', 'It shoots foamy bubbles to show it trusts you.', [380, 600], 'wartortle', 14),
  sp('wartortle', 8, 'Wartortle', 'Water', undefined, [59, 63, 80, 58], 0.3, 142, '3\'03"', '49 lb',
    [[1, 'tackle'], [1, 'tail_whip'], [1, 'bubble'], [7, 'water_gun'], [10, 'withdraw'], [13, 'aqua_jet'], [16, 'bubble_beam'], [20, 'water_pulse'], [24, 'surf'], [28, 'hydro_pump']],
    'A steady Water-type with a fluffy tail that never stops swaying.', 'The scratches on its shell tell the story of many battles it won with friends.', [420, 640]),
  sp('caterpie', 10, 'Caterpie', 'Bug', undefined, [45, 30, 35, 45], 0.75, 39, '1\'00"', '6 lb',
    [[1, 'tackle'], [1, 'string_shot'], [6, 'bug_bite']],
    'A tiny green caterpillar with a yellow ring on its head.', 'It spins sticky silk to slow down foes. It eats leaves all day to prepare for evolution.', [640, 900], 'metapod', 7),
  sp('metapod', 11, 'Metapod', 'Bug', undefined, [50, 20, 55, 30], 0.6, 72, '2\'04"', '22 lb',
    [[1, 'tackle'], [1, 'harden'], [1, 'string_shot']],
    'A hard cocoon that waits quietly for the day it can fly.', 'Its shell is as hard as iron, but it can still be moved by a warm voice.', [300, 480], 'butterfree', 11),
  sp('butterfree', 12, 'Butterfree', 'Bug', 'Flying', [60, 45, 50, 70], 0.35, 178, '3\'07"', '70 lb',
    [[1, 'gust'], [1, 'tackle'], [1, 'string_shot'], [10, 'confusion'], [13, 'stun_spore'], [15, 'sleep_powder'], [16, 'psybeam'], [20, 'silver_wind'], [24, 'aerial_ace']],
    'A gentle butterfly that scatters sparkling dust from its wings.', 'It searches for sweet honey every day and shares it with the partner it trusts.', [480, 760]),
  sp('weedle', 13, 'Weedle', 'Bug', 'Poison', [40, 35, 30, 50], 0.75, 39, '1\'00"', '7 lb',
    [[1, 'poison_sting'], [1, 'string_shot'], [6, 'bug_bite']],
    'A small larva with a sharp stinger on its head.', 'It hides in tall grass and eats leaves. Its sting makes foes flinch, so approach with care.', [620, 880], 'kakuna', 7),
  sp('kakuna', 14, 'Kakuna', 'Bug', 'Poison', [45, 25, 50, 35], 0.6, 72, '2\'00"', '22 lb',
    [[1, 'poison_sting'], [1, 'harden'], [1, 'string_shot']],
    'A yellow cocoon that can barely move.', 'It stays still and waits. Its stinger still stings anyone who pokes it.', [280, 460], 'beedrill', 11),
  sp('beedrill', 15, 'Beedrill', 'Bug', 'Poison', [65, 80, 40, 75], 0.3, 178, '3\'03"', '65 lb',
    [[1, 'poison_sting'], [1, 'string_shot'], [1, 'fury_cutter'], [10, 'twineedle'], [15, 'poison_jab'], [20, 'pin_missile'], [24, 'aerial_ace']],
    'An angry bee with twin stingers as sharp as spears.', 'It attacks in a swarm when its forest home is threatened.', [540, 820]),
  sp('pidgey', 16, 'Pidgey', 'Normal', 'Flying', [40, 45, 40, 56], 0.7, 50, '1\'00"', '4 lb',
    [[1, 'tackle'], [1, 'gust'], [4, 'sand_attack'], [7, 'quick_attack'], [10, 'wing_attack'], [14, 'aerial_ace'], [18, 'drill_peck']],
    'A common little bird that kicks up sand to protect itself.', 'It prefers open fields and calm winds. Many young trainers catch one as their first partner.', [520, 820], 'pidgeotto', 12),
  sp('pidgeotto', 17, 'Pidgeotto', 'Normal', 'Flying', [63, 60, 55, 71], 0.35, 122, '3\'07"', '66 lb',
    [[1, 'tackle'], [1, 'gust'], [1, 'sand_attack'], [7, 'quick_attack'], [10, 'wing_attack'], [14, 'aerial_ace'], [18, 'drill_peck'], [22, 'sky_attack']],
    'A proud bird with wide wings and sharp eyes.', 'It claims a large territory and patrols it every morning.', [560, 900], 'pidgeot', 26),
  sp('pidgeot', 18, 'Pidgeot', 'Normal', 'Flying', [83, 80, 75, 91], 0.2, 216, '4\'11"', '87 lb',
    [[1, 'tackle'], [1, 'gust'], [1, 'quick_attack'], [10, 'wing_attack'], [14, 'aerial_ace'], [18, 'drill_peck'], [22, 'sky_attack']],
    'A majestic bird whose wings kick up gale-force winds.', 'It flies at Mach speed to protect its flock. A loyal partner to a strong trainer.', [600, 980]),
  sp('rattata', 19, 'Rattata', 'Normal', undefined, [30, 56, 35, 72], 0.72, 51, '1\'00"', '8 lb',
    [[1, 'tackle'], [1, 'tail_whip'], [4, 'quick_attack'], [7, 'bite'], [10, 'double_team'], [13, 'hyper_fang'], [18, 'take_down']],
    'A clever rodent with strong front teeth.', 'It never gives up. It will follow a trainer who treats it well everywhere.', [560, 860]),
  sp('spearow', 21, 'Spearow', 'Normal', 'Flying', [40, 60, 30, 70], 0.7, 52, '1\'00"', '4 lb',
    [[1, 'peck'], [1, 'growl'], [5, 'quick_attack'], [9, 'wing_attack'], [11, 'double_team'], [13, 'aerial_ace'], [19, 'drill_peck']],
    'A noisy bird that flits through the grass.', 'It is small but fierce. It never backs down from a fight near its nest.', [580, 860], 'fearow', 16),
  sp('fearow', 22, 'Fearow', 'Normal', 'Flying', [65, 90, 65, 100], 0.3, 155, '3\'11"', '84 lb',
    [[1, 'peck'], [1, 'growl'], [1, 'quick_attack'], [9, 'wing_attack'], [11, 'double_team'], [13, 'aerial_ace'], [19, 'drill_peck'], [24, 'sky_attack']],
    'A sharp-beaked hunter with huge, worn wings.', 'It flies high above the clouds and dives like an arrow.', [560, 900]),
  sp('ekans', 23, 'Ekans', 'Poison', undefined, [35, 60, 44, 55], 0.65, 58, '6\'07"', '15 lb',
    [[1, 'poison_sting'], [1, 'leer'], [6, 'bite'], [10, 'acid'], [14, 'sludge'], [18, 'poison_jab'], [22, 'sludge_bomb']],
    'A purple snake that moves without a sound.', 'It can unhinge its jaw to swallow big meals. Team Rocket often uses it.', [520, 800], 'arbok', 16),
  sp('arbok', 24, 'Arbok', 'Poison', undefined, [60, 85, 69, 80], 0.3, 157, '11\'06"', '143 lb',
    [[1, 'poison_sting'], [1, 'leer'], [1, 'bite'], [10, 'acid'], [14, 'sludge'], [18, 'poison_jab'], [22, 'sludge_bomb'], [24, 'crunch'], [26, 'iron_tail']],
    'A cobra with a pattern on its hood that terrifies foes.', 'It can flatten its hood to warn intruders. It is fast and very dangerous.', [460, 780]),
  sp('pikachu', 25, 'Pikachu', 'Electric', undefined, [35, 55, 40, 90], 0.5, 82, '1\'04"', '13 lb',
    [[1, 'thunder_shock'], [1, 'growl'], [1, 'tail_whip'], [4, 'quick_attack'], [8, 'spark'], [10, 'thunder_wave'], [12, 'volt_tackle'], [14, 'thunderbolt'], [16, 'surf'], [18, 'iron_tail'], [20, 'fly'], [22, 'thunder']],
    'An Electric mouse with a stubborn streak and a heart bigger than its cheeks.', 'It stores static in its red cheeks. It only warms up to a trainer who never gives up on it.', [700, 1100]),
  sp('raichu', 26, 'Raichu', 'Electric', undefined, [60, 90, 55, 110], 0.3, 180, '2\'07"', '66 lb',
    [[1, 'thunder_shock'], [1, 'quick_attack'], [1, 'spark'], [10, 'thunder_wave'], [14, 'thunderbolt'], [16, 'double_team'], [18, 'iron_tail'], [22, 'thunder']],
    'A proud Electric mouse with a long, lightning-shaped tail.', 'It can store huge energy in its cheeks. It is gentle with trainers it respects.', [680, 1080]),
  sp('sandshrew', 27, 'Sandshrew', 'Ground', undefined, [50, 75, 85, 40], 0.65, 60, '2\'00"', '26 lb',
    [[1, 'scratch'], [1, 'sand_attack'], [5, 'mud_slap'], [9, 'rollout'], [12, 'bulldoze'], [15, 'dig'], [18, 'magnitude'], [22, 'earthquake']],
    'A small digger with a tough, brick-like hide.', 'It curls into a ball to protect itself and can dig fast through loose soil.', [620, 880], 'sandslash', 16),
  sp('sandslash', 28, 'Sandslash', 'Ground', undefined, [75, 100, 110, 65], 0.3, 158, '3\'03"', '65 lb',
    [[1, 'scratch'], [1, 'sand_attack'], [1, 'mud_slap'], [9, 'rollout'], [12, 'bulldoze'], [15, 'dig'], [18, 'magnitude'], [22, 'slash'], [26, 'earthquake']],
    'A fast digger covered in long, hard spines.', 'When it curls up, its spines bristle like a wall of spears.', [600, 900]),
  sp('zubat', 41, 'Zubat', 'Poison', 'Flying', [40, 45, 35, 55], 0.7, 49, '2\'07"', '17 lb',
    [[1, 'leech_life'], [1, 'gust'], [8, 'bite'], [12, 'wing_attack'], [14, 'double_team'], [16, 'poison_jab'], [20, 'aerial_ace']],
    'A cave dweller with no eyes that finds its way by sound.', 'It flaps silently through the dark and drinks the energy of sleeping creatures.', [660, 940], 'golbat', 16),
  sp('golbat', 42, 'Golbat', 'Poison', 'Flying', [75, 80, 70, 90], 0.3, 159, '5\'03"', '121 lb',
    [[1, 'leech_life'], [1, 'gust'], [1, 'bite'], [12, 'wing_attack'], [14, 'double_team'], [16, 'poison_jab'], [20, 'aerial_ace'], [24, 'sludge_bomb']],
    'A big-mouthed bat that flies on silent wings.', 'It can drain a whole herd in one night. Keep your distance.', [620, 920]),
  sp('oddish', 43, 'Oddish', 'Grass', 'Poison', [45, 50, 55, 30], 0.7, 64, '1\'08"', '12 lb',
    [[1, 'absorb'], [1, 'growl'], [5, 'acid'], [9, 'stun_spore'], [12, 'mega_drain'], [14, 'fairy_wind'], [15, 'razor_leaf'], [17, 'sleep_powder'], [18, 'petal_dance'], [22, 'sludge_bomb']],
    'A tiny plant that buries itself in the soil by day.', 'At night it walks on its little roots, looking for rich ground to sleep in.', [520, 780], 'gloom', 14),
  sp('gloom', 44, 'Gloom', 'Grass', 'Poison', [60, 65, 70, 40], 0.35, 138, '2\'07"', '19 lb',
    [[1, 'absorb'], [1, 'growl'], [1, 'acid'], [9, 'stun_spore'], [12, 'mega_drain'], [15, 'razor_leaf'], [18, 'petal_dance'], [20, 'sleep_powder'], [22, 'sludge_bomb'], [26, 'dazzling_gleam'], [28, 'solar_beam'], [30, 'giga_drain']],
    'A drooling flower whose scent makes foes dizzy.', 'It smells awful, but only because it stores sweet honey for its friends.', [480, 760]),
  sp('psyduck', 54, 'Psyduck', 'Water', undefined, [50, 52, 48, 55], 0.65, 64, '2\'07"', '43 lb',
    [[1, 'scratch'], [1, 'tail_whip'], [5, 'water_gun'], [8, 'confusion'], [12, 'bubble_beam'], [16, 'psybeam'], [20, 'ice_beam'], [22, 'surf'], [26, 'hydro_pump']],
    'A confused duck that always has a headache.', 'It is often seen holding its head. When its headache peaks, strange power leaks out.', [560, 820]),
  sp('growlithe', 58, 'Growlithe', 'Fire', undefined, [55, 70, 45, 60], 0.65, 65, '2\'04"', '42 lb',
    [[1, 'bite'], [1, 'ember'], [6, 'fire_fang'], [10, 'flame_wheel'], [14, 'take_down'], [16, 'will_o_wisp'], [18, 'flamethrower'], [22, 'fire_blast']],
    'A brave puppy that barks at anything stronger than itself.', 'It is loyal to a fault. It will guard its partner\'s home day and night.', [480, 760], 'arcanine', 20),
  sp('arcanine', 59, 'Arcanine', 'Fire', undefined, [90, 110, 80, 95], 0.25, 194, '6\'03"', '342 lb',
    [[1, 'bite'], [1, 'ember'], [1, 'fire_fang'], [10, 'flame_wheel'], [14, 'take_down'], [18, 'flamethrower'], [22, 'fire_blast'], [24, 'crunch'], [26, 'dragon_breath']],
    'A legendary fire hound with a proud mane.', 'It is fast and strong. A single roar can make the air shimmer with heat.', [460, 740]),
  sp('abra', 63, 'Abra', 'Psychic', undefined, [25, 20, 15, 90], 0.6, 62, '2\'11"', '43 lb',
    [[1, 'confusion'], [1, 'meditate'], [8, 'psybeam'], [14, 'swift'], [18, 'psychic'], [22, 'recover']],
    'A shy psychic who sleeps most of the day.', 'It can sense danger before it arrives. When it wakes, it can bend spoons with a thought.', [540, 820], 'alakazam', 16),
  sp('alakazam', 65, 'Alakazam', 'Psychic', undefined, [55, 50, 45, 120], 0.25, 186, '4\'11"', '106 lb',
    [[1, 'confusion'], [1, 'meditate'], [1, 'psybeam'], [14, 'swift'], [18, 'psychic'], [22, 'recover'], [24, 'dark_pulse'], [26, 'barrier'], [28, 'flash_cannon']],
    'A brilliant psychic with a very high IQ.', 'Its brain never stops growing. It remembers everything that happens around it.', [500, 800]),
  sp('machop', 66, 'Machop', 'Fighting', undefined, [70, 80, 50, 35], 0.65, 61, '2\'07"', '43 lb',
    [[1, 'low_kick'], [1, 'leer'], [4, 'karate_chop'], [8, 'focus_energy'], [10, 'mach_punch'], [13, 'brick_break'], [17, 'seismic_toss'], [21, 'cross_chop']],
    'A small fighter who trains by lifting boulders.', 'It never skips training. It grows stronger with every battle.', [520, 760], 'machoke', 16),
  sp('machoke', 67, 'Machoke', 'Fighting', undefined, [80, 100, 70, 45], 0.35, 142, '4\'11"', '155 lb',
    [[1, 'low_kick'], [1, 'leer'], [1, 'karate_chop'], [8, 'focus_energy'], [10, 'mach_punch'], [13, 'brick_break'], [16, 'metal_claw'], [17, 'seismic_toss'], [21, 'cross_chop'], [24, 'bulk_up']],
    'A muscular fighter that wears a power belt.', 'It can lift a truck with one arm. It loves a fair fight.', [480, 740]),
  sp('geodude', 74, 'Geodude', 'Rock', 'Ground', [40, 80, 100, 20], 0.65, 60, '1\'04"', '44 lb',
    [[1, 'tackle'], [1, 'harden'], [5, 'rock_throw'], [8, 'mud_slap'], [11, 'rock_tomb'], [14, 'magnitude'], [17, 'rock_slide'], [20, 'earthquake']],
    'A rock with two strong arms that clings to mountain paths.', 'It looks like a stone, so travellers often trip over it. It is friendly when you get to know it.', [180, 320], 'graveler', 18),
  sp('graveler', 75, 'Graveler', 'Rock', 'Ground', [55, 95, 115, 35], 0.35, 137, '3\'03"', '232 lb',
    [[1, 'tackle'], [1, 'harden'], [1, 'rock_throw'], [8, 'mud_slap'], [11, 'rock_tomb'], [14, 'magnitude'], [16, 'iron_head'], [17, 'rock_slide'], [20, 'earthquake']],
    'A rolling boulder with powerful stone fists.', 'It rolls down hills with a roar. Nothing gets in its way.', [160, 300]),
  sp('ponyta', 77, 'Ponyta', 'Fire', undefined, [50, 85, 55, 90], 0.65, 82, '3\'03"', '66 lb',
    [[1, 'tackle'], [1, 'growl'], [5, 'ember'], [9, 'fire_fang'], [13, 'flame_wheel'], [17, 'take_down'], [19, 'will_o_wisp'], [21, 'flamethrower'], [25, 'fire_blast']],
    'A horse with a fiery mane and swift hooves.', 'It runs fast enough to chase a speeding car. Its flames do not burn those it trusts.', [500, 780]),
  sp('magnemite', 81, 'Magnemite', 'Electric', undefined, [25, 35, 70, 45], 0.65, 65, '1\'00"', '13 lb',
    [[1, 'tackle'], [1, 'thunder_shock'], [6, 'spark'], [11, 'shock_wave'], [14, 'thunder_wave'], [18, 'thunderbolt'], [20, 'flash_cannon'], [22, 'thunder']],
    'A floating metal ball with a single eye and two magnets.', 'It hums with static. It often appears near power stations and power lines.', [340, 600]),
  sp('gastly', 92, 'Gastly', 'Ghost', 'Poison', [30, 35, 30, 80], 0.65, 62, '4\'03"', '0.2 lb',
    [[1, 'lick'], [1, 'confuse_ray'], [8, 'night_shade'], [14, 'shadow_ball'], [18, 'sludge'], [22, 'sludge_bomb']],
    'A ghost made of purple gas and a mischievous grin.', 'It hides in the dark and plays tricks. It is hurt by almost nothing that is not Ghost or Psychic.', [600, 900], 'haunter', 15),
  sp('haunter', 93, 'Haunter', 'Ghost', 'Poison', [45, 50, 45, 95], 0.35, 142, '5\'03"', '0.2 lb',
    [[1, 'lick'], [1, 'confuse_ray'], [8, 'night_shade'], [14, 'shadow_ball'], [18, 'sludge'], [22, 'sludge_bomb'], [26, 'psychic']],
    'A grinning ghost with a drifting, clawed hand.', 'It slips through walls and follows anyone who tells a scary story.', [560, 880]),
  sp('onix', 95, 'Onix', 'Rock', 'Ground', [35, 45, 160, 70], 0.35, 77, '28\'10"', '463 lb',
    [[1, 'tackle'], [1, 'harden'], [1, 'rock_throw'], [9, 'rock_tomb'], [12, 'rollout'], [15, 'bulldoze'], [18, 'rock_slide'], [21, 'dig'], [24, 'earthquake']],
    'A giant snake made of linked boulders.', 'It burrows through the earth at 50 miles an hour. Its horn is said to sense weak points.', [120, 260]),
  sp('voltorb', 100, 'Voltorb', 'Electric', undefined, [40, 30, 50, 100], 0.65, 66, '1\'08"', '23 lb',
    [[1, 'tackle'], [1, 'spark'], [8, 'shock_wave'], [11, 'rollout'], [14, 'swift'], [16, 'double_team'], [18, 'thunderbolt'], [22, 'thunder']],
    'A round creature that looks exactly like a Poké Ball.', 'It rolls down slopes and shocks anyone who mistakes it for an item.', [300, 560]),
  sp('koffing', 109, 'Koffing', 'Poison', undefined, [40, 65, 95, 35], 0.65, 68, '2\'00"', '2 lb',
    [[1, 'tackle'], [1, 'smog'], [8, 'sludge'], [10, 'smokescreen'], [12, 'acid'], [16, 'sludge_bomb'], [20, 'flamethrower'], [24, 'thunderbolt']],
    'A round floating ball of toxic gas.', 'It stores poison inside its body and can release a terrible smell at any time.', [300, 520], 'weezing', 20),
  sp('weezing', 110, 'Weezing', 'Poison', undefined, [65, 90, 120, 60], 0.35, 172, '3\'11"', '21 lb',
    [[1, 'tackle'], [1, 'smog'], [1, 'sludge'], [10, 'smokescreen'], [12, 'acid'], [16, 'sludge_bomb'], [20, 'flamethrower'], [24, 'thunderbolt'], [28, 'shadow_ball']],
    'Two twin gas balls joined together.', 'It mixes gases inside its body. It smells even worse than Koffing.', [280, 500]),
  sp('staryu', 120, 'Staryu', 'Water', undefined, [30, 45, 55, 85], 0.65, 68, '2\'07"', '76 lb',
    [[1, 'tackle'], [1, 'water_gun'], [5, 'swift'], [10, 'bubble_beam'], [13, 'recover'], [16, 'water_pulse'], [18, 'dazzling_gleam'], [20, 'surf'], [22, 'ice_beam'], [24, 'hydro_pump']],
    'A star-shaped creature with a glowing red core.', 'It gathers with others of its kind under the night sky. It can regrow any lost arm.', [480, 760], 'starmie', 16),
  sp('starmie', 121, 'Starmie', 'Water', 'Psychic', [60, 75, 85, 115], 0.3, 182, '3\'07"', '176 lb',
    [[1, 'tackle'], [1, 'water_gun'], [1, 'swift'], [10, 'bubble_beam'], [13, 'recover'], [16, 'water_pulse'], [18, 'psychic'], [20, 'surf'], [22, 'ice_beam'], [24, 'hydro_pump'], [26, 'moonblast']],
    'A mysterious violet star with a polished gold core.', 'Its core shines in seven colours. It is said to read the hearts of those around it.', [500, 820]),
  sp('lapras', 131, 'Lapras', 'Water', undefined, [130, 85, 80, 60], 0.35, 219, '8\'02"', '485 lb',
    [[1, 'water_gun'], [1, 'growl'], [8, 'bubble_beam'], [12, 'body_slam'], [16, 'water_pulse'], [18, 'ice_beam'], [20, 'surf'], [26, 'hydro_pump'], [30, 'thunderbolt']],
    'A gentle sea creature that carries riders across the water.', 'It loves calm seas and singing. It is kind to anyone who does not fear it.', [380, 640]),
  sp('dragonite', 149, 'Dragonite', 'Dragon', 'Flying', [91, 134, 95, 80], 0.25, 270, '7\'03"', '463 lb',
    [[1, 'wing_attack'], [1, 'dragon_rage'], [10, 'dragon_breath'], [18, 'dragon_dance'], [22, 'aerial_ace'], [26, 'dragon_claw'], [30, 'outrage']],
    'A kind-hearted dragon with vast power.', 'It flies through storms to help people in trouble. It is said to be the guardian of the sea.', [440, 700]),
];

export const SPECIES: Record<string, SpeciesDef> = Object.fromEntries(
  SPECIES_LIST.map((s) => [s.id, s]),
);

/** Real Gen 3 base Sp. Atk / Sp. Def for every species in the game. */
const SPECIAL_BASE: Record<string, [number, number]> = {
  bulbasaur: [65, 65], ivysaur: [80, 80], charmander: [60, 50], charmeleon: [80, 65],
  squirtle: [50, 64], wartortle: [65, 80], caterpie: [20, 20], metapod: [25, 25],
  butterfree: [90, 80], weedle: [20, 20], kakuna: [25, 25], beedrill: [45, 80],
  pidgey: [35, 35], pidgeotto: [50, 50], pidgeot: [70, 70], rattata: [25, 35],
  spearow: [31, 31], fearow: [61, 61], ekans: [40, 54], arbok: [65, 79],
  pikachu: [50, 50], raichu: [90, 80], sandshrew: [20, 30], sandslash: [45, 55],
  zubat: [30, 40], golbat: [65, 75], oddish: [75, 65], gloom: [85, 75],
  psyduck: [65, 50], growlithe: [70, 50], arcanine: [100, 80], abra: [105, 55],
  alakazam: [135, 85], machop: [35, 35], machoke: [50, 60], geodude: [30, 30],
  graveler: [45, 45], ponyta: [65, 65], magnemite: [95, 55], gastly: [100, 35],
  haunter: [115, 55], onix: [30, 45], voltorb: [55, 55], koffing: [60, 45],
  weezing: [85, 70], staryu: [70, 55], starmie: [100, 85], lapras: [85, 95],
  dragonite: [100, 100],
};

/** Base Sp. Atk / Sp. Def for a species; falls back to a mix of its other base stats. */
export function specialBaseOf(species: SpeciesDef): { spAtk: number; spDef: number } {
  const hit = SPECIAL_BASE[species.id];
  if (hit) return { spAtk: hit[0], spDef: hit[1] };
  return {
    spAtk: Math.round((species.base.atk + species.base.spd) / 2),
    spDef: Math.round((species.base.def + species.base.spd) / 2),
  };
}

/* ------------------------------------------------------------------ */
/* ABILITIES                                                           */
/* ------------------------------------------------------------------ */

export interface AbilityDef {
  name: string;
  description: string;
}

export const ABILITIES: Record<AbilityId, AbilityDef> = {
  static: { name: 'Static', description: 'A 30% chance to paralyze a foe that hits this Pokémon with a physical move.' },
  poisonpoint: { name: 'Poison Point', description: 'A 30% chance to poison a foe that hits this Pokémon with a physical move.' },
  blaze: { name: 'Blaze', description: 'Fire moves deal 50% more damage when the holder has one third of its HP or less.' },
  torrent: { name: 'Torrent', description: 'Water moves deal 50% more damage when the holder has one third of its HP or less.' },
  overgrow: { name: 'Overgrow', description: 'Grass moves deal 50% more damage when the holder has one third of its HP or less.' },
  swarm: { name: 'Swarm', description: 'Bug moves deal 50% more damage when the holder has one third of its HP or less.' },
  intimidate: { name: 'Intimidate', description: 'Lowers the foe\'s attack by one stage when this Pokémon enters the battle.' },
  levitate: { name: 'Levitate', description: 'Ground moves cannot hit this Pokémon.' },
};

/** The ability of each species that has one. Other species fight without a special ability. */
export const ABILITY_BY_SPECIES: Partial<Record<string, AbilityId>> = {
  bulbasaur: 'overgrow', ivysaur: 'overgrow', oddish: 'overgrow', gloom: 'overgrow',
  charmander: 'blaze', charmeleon: 'blaze', ponyta: 'blaze',
  squirtle: 'torrent', wartortle: 'torrent', psyduck: 'torrent', staryu: 'torrent', starmie: 'torrent', lapras: 'torrent',
  caterpie: 'swarm', butterfree: 'swarm', beedrill: 'poisonpoint',
  pikachu: 'static', raichu: 'static', voltorb: 'static',
  growlithe: 'intimidate', arcanine: 'intimidate', arbok: 'intimidate',
  gastly: 'levitate', haunter: 'levitate', koffing: 'levitate', weezing: 'levitate',
};

/** Ability id of a species, or undefined when it has none. */
export function abilityOfSpecies(speciesId: string): AbilityId | undefined {
  return ABILITY_BY_SPECIES[speciesId];
}

/* ------------------------------------------------------------------ */
/* PARTNERS, ITEMS, BOND                                               */
/* ------------------------------------------------------------------ */

export const PARTNER_SPECIES = 'pikachu';
export const LAB_STARTERS = ['bulbasaur', 'charmander', 'squirtle'];
export const COUNTER_STARTER: Record<string, string> = {
  bulbasaur: 'charmander',
  charmander: 'squirtle',
  squirtle: 'bulbasaur',
};
/** Gary's default ace when the player skipped the lab bonus. */
export const DEFAULT_RIVAL_ACE = 'charmeleon';

export const BOND_START_PARTNER = 40;
export const BOND_START = 15;
export const BOND_MAX = 100;
/** Bond thresholds that unlock battle perks. */
export const BOND_CRIT = 40;
export const BOND_EVADE = 60;
export const BOND_HANG_ON = 80;

export interface ItemDef {
  id: ItemId;
  name: string;
  price: number;
  short: string;
  description: string;
  /** Catch-rate multiplier for a Ball that can be thrown in a wild battle. Undefined for other items. */
  catchBonus?: number;
  /** Highest catch chance (0..1) this Ball can reach. */
  catchMax?: number;
  /** HP restored to one Pokémon (Potion, Super Potion). */
  heal?: number;
  /** Status conditions this item cures. 'all' cures any status condition. */
  cures?: StatusCondition[] | 'all';
  /** Restores a fainted Pokémon with half of its HP (Revive). */
  revives?: boolean;
  /** Restores HP to full and cures any status condition (Full Restore). */
  full?: boolean;
  /** Held item effect. When set, the item is given to a Pokémon instead of used. */
  held?: HeldEffect;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  orb: { id: 'orb', name: 'Poké Ball', price: 200, short: 'BALL', catchBonus: 1, catchMax: 0.95, description: 'A capsule for catching wild Pokémon. It works best when the wild Pokémon is weak or has a status condition.' },
  greatball: { id: 'greatball', name: 'Great Ball', price: 600, short: 'GREAT', catchBonus: 1.5, catchMax: 0.98, description: 'A high-performance Ball for catching wild Pokémon. Its catch rate is 1.5 times that of a Poké Ball.' },
  ultraball: { id: 'ultraball', name: 'Ultra Ball', price: 1200, short: 'ULTRA', catchBonus: 2, catchMax: 0.99, description: 'A Ball with a very high catch rate. It catches wild Pokémon twice as often as a Poké Ball.' },
  potion: { id: 'potion', name: 'Potion', price: 300, short: 'POTION', heal: 30, description: 'Restores 30 HP to one Pokémon.' },
  superpotion: { id: 'superpotion', name: 'Super Potion', price: 700, short: 'SUPER', heal: 70, description: 'Restores 70 HP to one Pokémon.' },
  fullrestore: { id: 'fullrestore', name: 'Full Restore', price: 3000, short: 'FULL RESTORE', full: true, cures: 'all', description: 'Fully restores one Pokémon\'s HP and cures any status condition.' },
  revive: { id: 'revive', name: 'Revive', price: 1500, short: 'REVIVE', revives: true, description: 'Wakes one fainted Pokémon and restores half of its HP.' },
  fullheal: { id: 'fullheal', name: 'Full Heal', price: 600, short: 'FULL HEAL', cures: 'all', description: 'Cures any status condition of one Pokémon.' },
  antidote: { id: 'antidote', name: 'Antidote', price: 100, short: 'ANTIDOTE', cures: ['poison'], description: 'Cures poison. Use it on a poisoned Pokémon.' },
  paralyzeheal: { id: 'paralyzeheal', name: 'Paralyze Heal', price: 200, short: 'PARALYZE HEAL', cures: ['paralysis'], description: 'Cures paralysis of one Pokémon.' },
  burnheal: { id: 'burnheal', name: 'Burn Heal', price: 250, short: 'BURN HEAL', cures: ['burn'], description: 'Heals a burn on one Pokémon.' },
  iceheal: { id: 'iceheal', name: 'Ice Heal', price: 250, short: 'ICE HEAL', cures: ['freeze'], description: 'Thaws a frozen Pokémon.' },
  awakening: { id: 'awakening', name: 'Awakening', price: 200, short: 'AWAKENING', cures: ['sleep'], description: 'Wakes a sleeping Pokémon.' },
  cheriberry: { id: 'cheriberry', name: 'Cheri Berry', price: 300, short: 'CHERI BERRY', held: { cures: ['paralysis'] }, description: 'A held item. Cures paralysis once, when the holder gets paralyzed.' },
  chestoberry: { id: 'chestoberry', name: 'Chesto Berry', price: 300, short: 'CHESTO BERRY', held: { cures: ['sleep'] }, description: 'A held item. Wakes the holder once, when it falls asleep.' },
  pechaberry: { id: 'pechaberry', name: 'Pecha Berry', price: 300, short: 'PECHA BERRY', held: { cures: ['poison'] }, description: 'A held item. Cures poison once, when the holder is poisoned.' },
  lumberry: { id: 'lumberry', name: 'Lum Berry', price: 600, short: 'LUM BERRY', held: { cures: 'all' }, description: 'A held item. Cures any status condition once.' },
  sitrusberry: { id: 'sitrusberry', name: 'Sitrus Berry', price: 800, short: 'SITRUS BERRY', held: { healPct: 0.25 }, description: 'A held item. Restores 25% of max HP once, when HP drops to half or less.' },
  magnet: { id: 'magnet', name: 'Magnet', price: 1500, short: 'MAGNET', held: { element: 'Electric', multiplier: 1.2 }, description: 'A held item. Electric moves deal 20% more damage.' },
  charcoal: { id: 'charcoal', name: 'Charcoal', price: 1500, short: 'CHARCOAL', held: { element: 'Fire', multiplier: 1.2 }, description: 'A held item. Fire moves deal 20% more damage.' },
  mysticwater: { id: 'mysticwater', name: 'Mystic Water', price: 1500, short: 'MYSTIC WATER', held: { element: 'Water', multiplier: 1.2 }, description: 'A held item. Water moves deal 20% more damage.' },
  miracleseed: { id: 'miracleseed', name: 'Miracle Seed', price: 1500, short: 'MIRACLE SEED', held: { element: 'Grass', multiplier: 1.2 }, description: 'A held item. Grass moves deal 20% more damage.' },
  lightball: { id: 'lightball', name: 'Light Ball', price: 2000, short: 'LIGHT BALL', held: { pikachuBoost: 2 }, description: 'A held item for Pikachu. Doubles its Attack and Sp. Atk. Partner Pikachu starts with one in Yellow Enhanced.' },
};

/** Every item in bag and shop order: Balls, medicine, then held items. */
export const ITEM_ORDER: ItemId[] = [
  'orb', 'greatball', 'ultraball',
  'potion', 'superpotion', 'fullrestore', 'revive', 'fullheal', 'antidote', 'paralyzeheal', 'burnheal', 'iceheal', 'awakening',
  'cheriberry', 'chestoberry', 'pechaberry', 'lumberry', 'sitrusberry',
  'magnet', 'charcoal', 'mysticwater', 'miracleseed', 'lightball',
];

/* ------------------------------------------------------------------ */
/* FIELD TACTICS                                                       */
/* ------------------------------------------------------------------ */

export const TACTICS: TacticDef[] = [
  {
    id: 'horn',
    name: 'Aim for the Horn',
    tag: 'Field Tactic',
    description: 'Pikachu-style precision. For the rest of this battle, your Electric moves hit Rock and Ground Pokémon for super-effective damage.',
    unlockBadges: 0,
    hint: 'Ready from the start',
  },
  {
    id: 'counter',
    name: 'Counter Shield',
    tag: 'Field Tactic',
    description: 'Spin the attack into a shield. For 3 turns, damage from the foe drops by 40% and a quarter of it bounces back.',
    unlockBadges: 2,
    hint: 'Unlocks with 2 badges',
  },
  {
    id: 'switch',
    name: 'Fast-Switch Momentum',
    tag: 'Field Tactic',
    description: 'Swap partners at full speed. Your next switch-in gets +1 Speed and the foe gets no free hit.',
    unlockBadges: 3,
    hint: 'Unlocks with 3 badges',
  },
  {
    id: 'charge',
    name: 'Overcharge',
    tag: 'Field Tactic',
    description: 'Charge up like a big Thunderbolt finish. For the rest of this battle, your Electric moves never miss and land critical hits 25% of the time.',
    unlockBadges: 5,
    hint: 'Unlocks with 5 badges',
  },
  {
    id: 'guard',
    name: 'Never Give Up!',
    tag: 'Field Tactic',
    description: 'Ash-style grit. The first knockout hit on your active Pokémon this battle leaves it with 1 HP.',
    unlockBadges: 6,
    hint: 'Unlocks with 6 badges',
  },
  {
    id: 'aura',
    name: 'Champion\'s Aura',
    tag: 'Field Tactic',
    description: 'A bond that shines like the League. Cures your active Pokémon\'s status condition and raises its attack, defense, speed, accuracy and evasion by 1 stage.',
    unlockBadges: 8,
    hint: 'Unlocks with 8 badges',
  },
];

export const TACTIC_BY_ID: Record<TacticId, TacticDef> = Object.fromEntries(
  TACTICS.map((t) => [t.id, t]),
) as Record<TacticId, TacticDef>;

/* ------------------------------------------------------------------ */
/* GYM LEADERS                                                         */
/* ------------------------------------------------------------------ */

export interface GymDef {
  id: string;
  name: string;
  city: string;
  type: Element;
  badge: string;
  episode: string;
  reward: number;
  team: Array<{ species: string; level: number }>;
  signature: SignaturePhase;
  before: string[];
  after: string[];
  doneLine: string;
}

export const GYMS: Record<string, GymDef> = {
  brock: {
    id: 'brock', name: 'Brock', city: 'Pewter City', type: 'Rock', badge: 'Boulder Badge',
    episode: 'ep04', reward: 600,
    team: [{ species: 'geodude', level: 10 }, { species: 'onix', level: 12 }],
    signature: { name: 'Granite Wall', atHpPct: 0.5, quote: 'Brock\'s Onix digs in behind a wall of stone! Its defense rose sharply!', foeBoosts: { def: 2 } },
    before: [
      'Brock: I\'m Brock, Pewter\'s Gym Leader. My rock-hard will is plain to see in my Pokémon!',
      'Brock: My team is Rock-type. Electric moves should not work on them... unless you have a clever tactic. Show me, Ash!',
    ],
    after: [
      'Brock: Your Pikachu aimed right for Onix\'s horn! I have never seen a Ground-type shaken by an Electric move like that!',
      'Brock: Take the Boulder Badge. It proves that you and Pikachu trust each other in a real battle. Oak\'s Lab also has a bonus partner for you now.',
    ],
    doneLine: 'Brock: A true bond can change the rules of a battle. Keep training, Ash.',
  },
  misty: {
    id: 'misty', name: 'Misty', city: 'Cerulean City', type: 'Water', badge: 'Cascade Badge',
    episode: 'ep07', reward: 900,
    team: [{ species: 'staryu', level: 15 }, { species: 'starmie', level: 17 }],
    signature: { name: 'Counter Shield', atHpPct: 0.5, quote: 'Misty\'s Starmie spins into a Counter Shield! Its speed rose sharply!', foeBoosts: { spd: 2 } },
    before: [
      'Misty: Hi! I\'m Misty, the Gym Leader of Cerulean City. My policy is an all-out attack with Water-type Pokémon!',
      'Misty: Pikachu is strong against Water... but Starmie and I have a few tricks of our own. Let\'s go, Ash!',
    ],
    after: [
      'Misty: Wow! Your Pikachu moves like it can read your mind. That Counter Shield idea? You should try it yourself!',
      'Misty: Take the Cascade Badge. The road east to Vermilion is open now. And try Nugget Bridge to the north for fun!',
    ],
    doneLine: 'Misty: You can now use the Counter Shield tactic in battle. Go show it off!',
  },
  surge: {
    id: 'surge', name: 'Lt. Surge', city: 'Vermilion City', type: 'Electric', badge: 'Thunder Badge',
    episode: 'ep09', reward: 1200,
    team: [{ species: 'voltorb', level: 18 }, { species: 'magnemite', level: 18 }, { species: 'raichu', level: 20 }],
    signature: { name: '10,000 Volts', atHpPct: 0.5, quote: 'Lt. Surge\'s Raichu gets pumped up with 10,000 volts! Its attack rose sharply!', foeBoosts: { atk: 2 } },
    before: [
      'Lt. Surge: Hey, kid! You\'re not from around here, are you? I\'m Lieutenant Surge, the Lightning American!',
      'Lt. Surge: My Electric Pokémon grew up on the battlefield. Your Pikachu is cute, but can it ride the lightning? Let\'s find out!',
    ],
    after: [
      'Lt. Surge: Whoa! Your Pikachu out-shone my Raichu! That\'s some bond, kid!',
      'Lt. Surge: Take the Thunder Badge. Now I see why they call you the kid with the lightning heart!',
    ],
    doneLine: 'Lt. Surge: Fast-Switch Momentum is yours now. Swap partners and keep the foe on their toes!',
  },
  erika: {
    id: 'erika', name: 'Erika', city: 'Celadon City', type: 'Grass', badge: 'Rainbow Badge',
    episode: 'ep12', reward: 1600,
    team: [{ species: 'oddish', level: 21 }, { species: 'gloom', level: 23 }, { species: 'gloom', level: 24 }],
    signature: { name: 'Petal Veil', atHpPct: 0.5, quote: 'Erika\'s Gloom releases a sweet, dizzying pollen! Its defense rose and it recovered some HP!', foeBoosts: { def: 1 }, healPct: 0.25 },
    before: [
      'Erika: Hello, Ash. I am Erika, the Celadon Gym Leader. I teach the art of flower arranging here.',
      'Erika: My Pokémon are all Grass-type. Please, show me how you and your partner bloom in battle.',
    ],
    after: [
      'Erika: Your Pikachu was radiant. Even my Gloom could not hide from it.',
      'Erika: Please take the Rainbow Badge. The Game Corner has been noisy lately... Team Rocket may be near. Be careful.',
    ],
    doneLine: 'Erika: The Game Corner hides a secret door. I hope you will be careful in there.',
  },
  koga: {
    id: 'koga', name: 'Koga', city: 'Fuchsia City', type: 'Poison', badge: 'Soul Badge',
    episode: 'ep17', reward: 1900,
    team: [{ species: 'koffing', level: 28 }, { species: 'golbat', level: 29 }, { species: 'weezing', level: 30 }],
    signature: { name: 'Smoke Screen', atHpPct: 0.5, quote: 'Koga\'s Weezing fills the air with thick smoke! Its defense rose sharply!', foeBoosts: { def: 2 }, playerDrops: { spd: 1 } },
    before: [
      'Koga: A challenger, hm? I am Koga, the ninja master of Fuchsia Gym.',
      'Koga: Poison is stealth and patience. Foes fall before they see the blow. Show me your focus!',
    ],
    after: [
      'Koga: Mm! Your bond is strong. I was unable to hide from your Pikachu\'s lightning.',
      'Koga: You have earned the Soul Badge. Go now. The sea road east leads to Cinnabar Island.',
    ],
    doneLine: 'Koga: Strike from the shadows, and never let the foe read your next move.',
  },
  sabrina: {
    id: 'sabrina', name: 'Sabrina', city: 'Saffron City', type: 'Psychic', badge: 'Marsh Badge',
    episode: 'ep16', reward: 2200,
    team: [{ species: 'abra', level: 32 }, { species: 'alakazam', level: 34 }],
    signature: { name: 'Future Sight', atHpPct: 0.5, quote: 'Sabrina\'s Alakazam sees every move before it happens! Its speed rose sharply!', foeBoosts: { spd: 2 } },
    before: [
      'Sabrina: I saw your arrival in a vision long before you came. I am Sabrina, Saffron\'s Gym Leader.',
      'Sabrina: Psychic power can scatter words. But a true bond speaks without words. Let me test yours.',
    ],
    after: [
      'Sabrina: The future has changed before my eyes. You and Pikachu are one.',
      'Sabrina: Take the Marsh Badge. I see a long road ahead of you, Ash. Walk it with courage.',
    ],
    doneLine: 'Sabrina: I see a volcano island in your future. And after it, the Indigo Plateau.',
  },
  blaine: {
    id: 'blaine', name: 'Blaine', city: 'Cinnabar Island', type: 'Fire', badge: 'Volcano Badge',
    episode: 'ep18', reward: 2500,
    team: [{ species: 'growlithe', level: 36 }, { species: 'ponyta', level: 36 }, { species: 'arcanine', level: 38 }],
    signature: { name: 'Blaze', atHpPct: 0.5, quote: 'Blaine\'s Arcanine roars and blazes bright! Its attack rose sharply!', foeBoosts: { atk: 2 } },
    before: [
      'Blaine: Hahaha! I am Blaine, the hot-headed leader of Cinnabar Gym!',
      'Blaine: My fiery Pokémon will roast you! Do you have the guts to brave the heat? Show me!',
    ],
    after: [
      'Blaine: You\'re hot, kid! Your Pikachu\'s bond glows brighter than my Arcanine\'s mane!',
      'Blaine: Take the Volcano Badge! The eighth Gym is in Viridian City. The final badge waits there.',
    ],
    doneLine: 'Blaine: The Viridian Gym has opened its doors at last. Go claim that eighth badge!',
  },
  giovanni: {
    id: 'giovanni', name: 'Giovanni', city: 'Viridian City', type: 'Ground', badge: 'Earth Badge',
    episode: 'ep19', reward: 3000,
    team: [{ species: 'sandslash', level: 40 }, { species: 'graveler', level: 40 }, { species: 'onix', level: 42 }],
    signature: { name: 'Ground Zero', atHpPct: 0.5, quote: 'Giovanni\'s Onix charges through solid rock! Its defense rose sharply!', foeBoosts: { def: 2 }, playerDrops: { spd: 1 } },
    before: [
      'Giovanni: So... we meet at last, Ash. I am the Viridian Gym Leader, Giovanni.',
      'Giovanni: Team Rocket was my dream. You stopped it at Silph Co. Now show me the power of a trainer who fights for friends.',
    ],
    after: [
      'Giovanni: I am defeated... and by a boy with a bond, no less.',
      'Giovanni: The Earth Badge is yours. The Indigo Plateau road is now open. Do not disappoint me. Hahaha!',
    ],
    doneLine: 'Giovanni: The Indigo Plateau lies west of Viridian. Go and face the Elite Four.',
  },
};

export const GYM_ORDER = ['brock', 'misty', 'surge', 'erika', 'koga', 'sabrina', 'blaine', 'giovanni'];

/* ------------------------------------------------------------------ */
/* EPISODES                                                            */
/* ------------------------------------------------------------------ */

export const EPISODES: EpisodeDef[] = [
  { id: 'ep01', number: 1, title: 'The Pokémon That Chose You', goal: 'Leave Pallet Town with Pikachu and reach Viridian City.', flag: 'visited_viridian' },
  { id: 'ep02', number: 2, title: 'Rival at the Checkpoint', goal: 'Beat Gary at the north road of Viridian City.', flag: 'rival1' },
  { id: 'ep03', number: 3, title: 'Trouble in Viridian Forest', goal: 'Cross Viridian Forest and reach Pewter City.', flag: 'visited_pewter' },
  { id: 'ep04', number: 4, title: 'Showdown in Pewter', goal: 'Defeat Gym Leader Brock and earn the Boulder Badge. Try Aim for the Horn!', flag: 'badge_boulder' },
  { id: 'ep05', number: 5, title: 'The Lab Partner', goal: 'Return to Oak\'s Lab in Pallet Town and pick your bonus partner.', flag: 'lab_bonus', optional: true },
  { id: 'ep06', number: 6, title: 'The Mt. Moon Trail', goal: 'Cross Route 3 and reach Cerulean City.', flag: 'visited_cerulean' },
  { id: 'ep07', number: 7, title: 'The Tomboyish Mermaid', goal: 'Defeat Gym Leader Misty at Cerulean Gym for the Cascade Badge.', flag: 'badge_cascade' },
  { id: 'ep08', number: 8, title: 'Duels on Nugget Bridge', goal: 'Beat the bridge duelists and Gary at the top of Nugget Bridge.', flag: 'nugget_cleared' },
  { id: 'ep09', number: 9, title: 'The Lightning Lieutenant', goal: 'Defeat Lt. Surge at Vermilion Gym for the Thunder Badge.', flag: 'badge_thunder' },
  { id: 'ep10', number: 10, title: 'All Hands on the S.S. Anne', goal: 'Help the crew inside the S.S. Anne at Vermilion port.', flag: 'anne_cleared' },
  { id: 'ep11', number: 11, title: 'The Rainbow City', goal: 'Take the west gate on Route 6 and reach Celadon City.', flag: 'visited_celadon' },
  { id: 'ep12', number: 12, title: 'Kimono Colours', goal: 'Defeat Gym Leader Erika at Celadon Gym for the Rainbow Badge.', flag: 'badge_rainbow' },
  { id: 'ep13', number: 13, title: 'Rocket Hideout', goal: 'Clear the Game Corner hideout in Celadon and win the Silph Scope.', flag: 'gamecorner_cleared' },
  { id: 'ep14', number: 14, title: 'Silph Co. Sprint', goal: 'Save Silph Co. in Saffron City and beat Gary on the top floor.', flag: 'silph_cleared' },
  { id: 'ep15', number: 15, title: 'The Ghost of Pokémon Tower', goal: 'Use the Silph Scope to calm Pokémon Tower in Lavender Town.', flag: 'tower_cleared' },
  { id: 'ep16', number: 16, title: 'The Psychic Saffron', goal: 'Defeat Gym Leader Sabrina at Saffron Gym for the Marsh Badge.', flag: 'badge_marsh' },
  { id: 'ep17', number: 17, title: 'The Poison Ninja', goal: 'Defeat Gym Leader Koga in Fuchsia City for the Soul Badge.', flag: 'badge_soul' },
  { id: 'ep18', number: 18, title: 'The Volcano Blaine', goal: 'Defeat Gym Leader Blaine on Cinnabar Island for the Volcano Badge.', flag: 'badge_volcano' },
  { id: 'ep19', number: 19, title: 'The Eighth Badge', goal: 'Defeat Gym Leader Giovanni at Viridian Gym for the Earth Badge.', flag: 'badge_earth' },
  { id: 'ep20', number: 20, title: 'The Indigo League', goal: 'Beat the Elite Four and Champion Gary at Indigo Plateau.', flag: 'champion' },
];

/* ------------------------------------------------------------------ */
/* TRAINER CARD GEAR (COSMETICS)                                       */
/* ------------------------------------------------------------------ */

export const COSMETICS: CosmeticDef[] = [
  { id: 'cap_kanto', name: 'Original Kanto Cap', kind: 'cap', description: 'The red cap you left home with.', unlock: 'Starter gear' },
  { id: 'jacket_kanto', name: 'Original Kanto Jacket', kind: 'jacket', description: 'Your first travelling jacket, blue with a gold trim.', unlock: 'Starter gear' },
  { id: 'cap_rain', name: 'Rain Poncho Hood', kind: 'cap', description: 'A bright yellow hood for stormy sea winds.', unlock: 'S.S. Anne port quest' },
  { id: 'jacket_rain', name: 'Rain Poncho', kind: 'jacket', description: 'A bright yellow poncho from the S.S. Anne crew.', unlock: 'S.S. Anne port quest' },
  { id: 'cap_league', name: 'League Finals Cap', kind: 'cap', description: 'A white and red cap for the League stage.', unlock: 'Earn all 8 badges' },
  { id: 'jacket_league', name: 'League Finals Jacket', kind: 'jacket', description: 'A white and red jacket cut for the Indigo Plateau.', unlock: 'Earn all 8 badges' },
  { id: 'cap_champ', name: 'Kanto Champion Cap', kind: 'cap', description: 'A gold-trimmed cap for the new Kanto Champion.', unlock: 'Become Champion' },
  { id: 'jacket_champ', name: 'Kanto Champion Jacket', kind: 'jacket', description: 'A gold-trimmed jacket for the new Kanto Champion.', unlock: 'Become Champion' },
];

export const COSMETIC_BY_ID: Record<string, CosmeticDef> = Object.fromEntries(COSMETICS.map((c) => [c.id, c]));

export const elementColor = (e: Element): string => ELEMENT_COLORS[e] ?? ELEMENT_COLORS.Normal;

export function typeLabel(sp: { element: Element; secondary?: Element }): string {
  return sp.secondary ? `${sp.element}/${sp.secondary}` : sp.element;
}
