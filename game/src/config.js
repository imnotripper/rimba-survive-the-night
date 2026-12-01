// RIMBA — Survive the Night: tuning constants. One place for every number the
// rules use, so balance changes never touch the logic in world.js.
export const STEP = 1 / 60;
export const VIEW_W = 1280;
export const VIEW_H = 720;

// The world is bigger than the screen; the camera follows the player.
export const WORLD_W = 2600;
export const WORLD_H = 1800;

// A full day is 150 s of play: 06:00-18:00 daylight, 18:00-06:00 night.
// Dawn and dusk each last 12 s, so the light visibly changes.
export const DAY_SECONDS = 150;
export const DAY_START_HOUR = 8; // day 1 begins at 08:00
export const NIGHT_START_HOUR = 18;
export const DAWN_HOUR = 6;
export const DUSK_SECONDS = 12;

export const PLAYER = {
  radius: 16,
  walkSpeed: 175,
  sprintSpeed: 265,
  sprintDrain: 22, // stamina per second while sprinting
  staminaRegen: 14, // stamina per second while not sprinting
  axeRange: 78,
  axeArc: 1.9, // radians, centred on the aim direction
  swingTime: 0.34, // seconds per axe swing
  chopTime: 0.85, // seconds of work to fell a tree / break a rock
  pickTime: 0.6, // seconds to strip a berry bush
  invulnerable: 0.9, // seconds after a wolf bite
};

export const VITALS = {
  maxHealth: 100,
  maxHunger: 100,
  maxStamina: 100,
  hungerDrainDay: 0.32, // hunger per second in daylight
  hungerDrainNight: 0.62, // hunger per second at night
  starveDamage: 2.2, // health per second while hunger is 0
  fireHeal: 1.6, // health per second resting near a lit campfire
  shelterHeal: 3.0, // health per second sleeping in a shelter
  berryHunger: 24,
  berryHealth: 4,
  meatHunger: 38,
  meatHealth: 6,
  sleepHungerCost: 14, // hunger spent sleeping through the night
  sleepHeal: 34,
};

// What each resource gives, and how much work it takes.
export const GATHER = {
  treeWood: 3,
  treeHits: 3,
  rockStone: 2,
  rockHits: 3,
  bushBerries: 3,
  regrowDays: 1, // stumps and stripped bushes come back next dawn
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, fuel: 100, fuelDrain: 0.55, lightRadius: 250, safeRadius: 150 },
  shelter: { wood: 8, stone: 0 },
};

export const WOLF = {
  radius: 15,
  walkSpeed: 148,
  chaseSpeed: 196,
  biteDamage: 9,
  biteCooldown: 1.1,
  hitsToKill: 3,
  hitsToFlee: 1, // one axe hit makes it back off for a while
  fleeTime: 3.5,
  fireKeepOut: 150, // wolves never step inside a lit fire's safe radius
  senseRadius: 520, // how far a wolf notices the player
  nightCount: (day) => Math.min(1 + day, 4), // wolves per night, grows with the days
};

export const WORLD_GEN = {
  trees: 90,
  rocks: 34,
  bushes: 26,
  clearRadius: 170, // empty ground around the spawn clearing
};

// Feeding one spare log to a lit campfire (E) adds this much fuel.
export const FIRE_REFUEL = 40;

export const BEST_KEY = 'rimba-best-days';
export const FLOATER_LIFE = 1.4;
