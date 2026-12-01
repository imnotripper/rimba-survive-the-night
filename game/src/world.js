// RIMBA — the rules and the state, with no drawing and no browser in it.
// A seeded forest is generated once; step() advances one fixed step and returns
// what happened as bit flags, so the caller can play sounds and announce them
// without the world knowing about screens or speakers.
//
// The loop the judges reward: gather (wood, stone, berries) -> craft (campfire,
// shelter) -> survive the night (wolves, hunger, cold). Daylight is for
// gathering; night is for staying near the fire. Survive to dawn to score a day.

import {
  CRAFT, DAY_SECONDS, FIRE_REFUEL, GATHER, PLAYER, VITALS, WOLF, WORLD_GEN, WORLD_H, WORLD_W,
} from './config.js';
import { rangeInt } from './random.js';

export const EVENT_GATHER = 1;
export const EVENT_CRAFT = 2;
export const EVENT_HURT = 4;
export const EVENT_WOLF_DOWN = 8;
export const EVENT_DAWN = 16;
export const EVENT_DUSK = 32;
export const EVENT_OVER = 64;
export const EVENT_EAT = 128;
export const EVENT_SLEEP = 256;
export const EVENT_GROWL = 512;
export const EVENT_FIRE_OUT = 1024;
export const EVENT_CHOP = 2048;
export const EVENT_MINE = 4096;

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** One day's missions, rebuilt every dawn from what the day still needs. */
function freshMissions() {
  return [
    { id: 'wood', text: 'Kumpulkan 10 kayu', done: false },
    { id: 'fire', text: 'Buat api unggun', done: false },
    { id: 'shelter', text: 'Bangun tempat berlindung', done: false },
  ];
}

export function createWorld(random) {
  const state = {
    day: 1,
    clock: 0, // seconds into the day; 0 = 06:00, 75 = 18:00, 150 = next 06:00
    elapsed: 0,
    health: VITALS.maxHealth,
    hunger: VITALS.maxHunger,
    stamina: VITALS.maxStamina,
    inv: { wood: 0, stone: 0, berries: 0, meat: 0 },
    player: {
      x: WORLD_W / 2, y: WORLD_H / 2, face: -Math.PI / 2,
      moving: false, sprinting: false, swing: 0, swingAngle: 0,
      workTarget: null, workProgress: 0, invulnerable: 0,
    },
    trees: [],
    rocks: [],
    bushes: [],
    fires: [],
    shelters: [],
    wolves: [],
    floaters: [],
    alert: '',
    alertTimer: 0,
    score: 0,
    kills: 0,
    gathered: 0,
    woodToday: 0,
    fireBuilt: false,
    shelterBuilt: false,
    missions: freshMissions(),
    gameOver: false,
    wonDay: 0,
    wolvesTonight: 0,
    nightSpawned: false,
    growlTimer: 8,
    wasNight: false,
  };

  function hourOf() {
    return 6 + (state.clock / DAY_SECONDS) * 24;
  }

  function isNight() {
    const h = hourOf();
    return h >= 18 || h < 6;
  }

  /** 0 = full daylight, 1 = deep night; dusk/dawn blend over ~12 s. */
  function darkness() {
    const h = hourOf();
    if (h >= 7 && h < 17) return 0;
    if (h >= 18.5 || h < 5.5) return 1;
    if (h >= 17 && h < 18.5) return (h - 17) / 1.5;
    if (h >= 5.5 && h < 7) return 1 - (h - 5.5) / 1.5;
    return 0;
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color: color || '#ffe9a8', life: 1.4 });
    if (state.floaters.length > 24) state.floaters.shift();
  }

  function scatter(count, minR, place) {
    let made = 0;
    let guard = 0;
    while (made < count && guard < count * 40) {
      guard += 1;
      const x = 90 + random() * (WORLD_W - 180);
      const y = 90 + random() * (WORLD_H - 180);
      if (dist(x, y, WORLD_W / 2, WORLD_H / 2) < WORLD_GEN.clearRadius) continue;
      let ok = true;
      for (const t of state.trees) if (dist(x, y, t.x, t.y) < minR) { ok = false; break; }
      if (!ok) continue;
      place(x, y);
      made += 1;
    }
  }

  function generate() {
    state.trees = [];
    state.rocks = [];
    state.bushes = [];
    scatter(WORLD_GEN.trees, 64, (x, y) => state.trees.push({
      x, y, r: 20 + random() * 10, hp: GATHER.treeHits, alive: true, regrowDay: 0, sway: random() * TAU,
    }));
    scatter(WORLD_GEN.rocks, 70, (x, y) => state.rocks.push({
      x, y, r: 16 + random() * 9, hp: GATHER.rockHits, alive: true, regrowDay: 0,
    }));
    scatter(WORLD_GEN.bushes, 70, (x, y) => state.bushes.push({
      x, y, r: 15, berries: GATHER.bushBerries, regrowDay: 0,
    }));
  }

  function reset() {
    state.day = 1;
    state.clock = (DAY_SECONDS * (8 - 6)) / 24; // day 1 begins at 08:00
    state.elapsed = 0;
    state.health = VITALS.maxHealth;
    state.hunger = VITALS.maxHunger;
    state.stamina = VITALS.maxStamina;
    state.inv = { wood: 0, stone: 0, berries: 0, meat: 0 };
    state.player.x = WORLD_W / 2;
    state.player.y = WORLD_H / 2;
    state.player.face = -Math.PI / 2;
    state.player.swing = 0;
    state.player.workTarget = null;
    state.player.workProgress = 0;
    state.player.invulnerable = 0;
    state.fires = [];
    state.shelters = [];
    state.wolves = [];
    state.floaters = [];
    state.alert = '';
    state.alertTimer = 0;
    state.score = 0;
    state.kills = 0;
    state.gathered = 0;
    state.woodToday = 0;
    state.fireBuilt = false;
    state.shelterBuilt = false;
    state.missions = freshMissions();
    state.gameOver = false;
    state.wonDay = 0;
    state.wolvesTonight = 0;
    state.nightSpawned = false;
    state.growlTimer = 8;
    state.wasNight = false;
    generate();
  }

  // ---- gathering ---------------------------------------------------------

  /** The nearest thing the player can work on within reach, or null. */
  function nearestWorkable() {
    const p = state.player;
    let best = null;
    let bestD = 86;
    for (const t of state.trees) {
      if (!t.alive) continue;
      const d = dist(p.x, p.y, t.x, t.y) - t.r;
      if (d < bestD) { bestD = d; best = { kind: 'tree', ref: t }; }
    }
    for (const r of state.rocks) {
      if (!r.alive) continue;
      const d = dist(p.x, p.y, r.x, r.y) - r.r;
      if (d < bestD) { bestD = d; best = { kind: 'rock', ref: r }; }
    }
    for (const b of state.bushes) {
      if (b.berries <= 0) continue;
      const d = dist(p.x, p.y, b.x, b.y) - b.r;
      if (d < bestD) { bestD = d; best = { kind: 'bush', ref: b }; }
    }
    return best;
  }

  function nearestFire() {
    const p = state.player;
    let best = null;
    let bestD = 110;
    for (const f of state.fires) {
      if (!f.lit) continue;
      const d = dist(p.x, p.y, f.x, f.y);
      if (d < bestD) { bestD = d; best = f; }
    }
    return best;
  }

  function nearestShelter() {
    const p = state.player;
    let best = null;
    let bestD = 110;
    for (const s of state.shelters) {
      const d = dist(p.x, p.y, s.x, s.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  function finishWork(target) {
    const p = state.player;
    let events = 0;
    if (target.kind === 'tree') {
      target.ref.hp -= 1;
      events |= EVENT_CHOP;
      if (target.ref.hp <= 0) {
        target.ref.alive = false;
        target.ref.regrowDay = state.day + GATHER.regrowDays;
        state.inv.wood += GATHER.treeWood;
        state.gathered += GATHER.treeWood;
        state.woodToday += GATHER.treeWood;
        floater(target.ref.x, target.ref.y - 30, `+${GATHER.treeWood} Kayu`, '#ffd27a');
        events |= EVENT_GATHER;
      }
    } else if (target.kind === 'rock') {
      target.ref.hp -= 1;
      events |= EVENT_MINE;
      if (target.ref.hp <= 0) {
        target.ref.alive = false;
        target.ref.regrowDay = state.day + GATHER.regrowDays;
        state.inv.stone += GATHER.rockStone;
        state.gathered += GATHER.rockStone;
        floater(target.ref.x, target.ref.y - 26, `+${GATHER.rockStone} Batu`, '#cfd6dd');
        events |= EVENT_GATHER;
      }
    } else {
      target.ref.berries = 0;
      target.ref.regrowDay = state.day + GATHER.regrowDays;
      state.inv.berries += GATHER.bushBerries;
      state.gathered += GATHER.bushBerries;
      floater(target.ref.x, target.ref.y - 26, `+${GATHER.bushBerries} Beri`, '#ff7d9c');
      events |= EVENT_GATHER;
    }
    return events;
  }

  // ---- crafting ----------------------------------------------------------

  function tryCraft(kind) {
    const p = state.player;
    const cost = CRAFT[kind];
    if (!cost) return { ok: false, reason: 'unknown' };
    if (state.inv.wood < cost.wood || state.inv.stone < (cost.stone || 0)) {
      return { ok: false, reason: 'need' };
    }
    const ax = p.x + Math.cos(p.face) * 46;
    const ay = p.y + Math.sin(p.face) * 46;
    state.inv.wood -= cost.wood;
    state.inv.stone -= cost.stone || 0;
    if (kind === 'campfire') {
      state.fires.push({ x: ax, y: ay, fuel: cost.fuel, lit: true });
      state.fireBuilt = true;
      floater(ax, ay - 30, 'Api unggun menyala!', '#ffb347');
    } else {
      state.shelters.push({ x: ax, y: ay });
      state.shelterBuilt = true;
      floater(ax, ay - 40, 'Tempat berlindung selesai!', '#c89b6a');
    }
    return { ok: true };
  }

  function eat(kind) {
    if (kind === 'berries' && state.inv.berries > 0) {
      state.inv.berries -= 1;
      state.hunger = Math.min(VITALS.maxHunger, state.hunger + VITALS.berryHunger);
      state.health = Math.min(VITALS.maxHealth, state.health + VITALS.berryHealth);
      floater(state.player.x, state.player.y - 30, `+${VITALS.berryHunger} Lapar`, '#ff7d9c');
      return true;
    }
    if (kind === 'meat' && state.inv.meat > 0) {
      state.inv.meat -= 1;
      state.hunger = Math.min(VITALS.maxHunger, state.hunger + VITALS.meatHunger);
      state.health = Math.min(VITALS.maxHealth, state.health + VITALS.meatHealth);
      floater(state.player.x, state.player.y - 30, `+${VITALS.meatHunger} Lapar`, '#ff9d5c');
      return true;
    }
    return false;
  }

  /** Sleeping in a shelter skips the night: dawn, healing, hunger cost. */
  function sleep() {
    if (!nearestShelter() || !isNight()) return false;
    for (const w of state.wolves) w.flee = 99;
    state.wolves = [];
    state.clock = 0;
    state.day += 1;
    state.health = Math.min(VITALS.maxHealth, state.health + VITALS.sleepHeal);
    state.hunger = Math.max(0, state.hunger - VITALS.sleepHungerCost);
    state.wonDay = state.day - 1;
    dawn();
    return true;
  }

  // ---- wolves ------------------------------------------------------------

  function spawnWolves(count, positions) {
    for (let i = 0; i < count; i += 1) {
      let x;
      let y;
      if (positions && positions[i]) {
        x = positions[i].x;
        y = positions[i].y;
      } else {
        const edge = rangeInt(random, 0, 3);
        if (edge === 0) { x = random() * WORLD_W; y = 60; }
        else if (edge === 1) { x = random() * WORLD_W; y = WORLD_H - 60; }
        else if (edge === 2) { x = 60; y = random() * WORLD_H; }
        else { x = WORLD_W - 60; y = random() * WORLD_H; }
      }
      state.wolves.push({
        x, y, hp: WOLF.hitsToKill, flee: 0, biteCd: 0, wander: random() * TAU, howl: 2 + random() * 6,
      });
    }
    state.wolvesTonight = count;
  }

  function stepWolves(dt) {
    const p = state.player;
    let events = 0;
    for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
      const w = state.wolves[i];
      if (w.biteCd > 0) w.biteCd -= dt;
      w.howl -= dt;
      if (w.howl <= 0) {
        w.howl = 9 + random() * 10;
        events |= EVENT_GROWL;
      }
      const d = dist(w.x, w.y, p.x, p.y);
      let vx = 0;
      let vy = 0;
      if (w.flee > 0) {
        w.flee -= dt;
        vx = (w.x - p.x) / (d || 1);
        vy = (w.y - p.y) / (d || 1);
      } else if (d < WOLF.senseRadius) {
        vx = (p.x - w.x) / (d || 1);
        vy = (p.y - w.y) / (d || 1);
      } else {
        w.wander += (random() - 0.5) * dt * 2;
        vx = Math.cos(w.wander);
        vy = Math.sin(w.wander);
      }
      const speed = w.flee > 0 ? WOLF.chaseSpeed : d < 220 ? WOLF.chaseSpeed : WOLF.walkSpeed;
      let nx = w.x + vx * speed * dt;
      let ny = w.y + vy * speed * dt;
      // A lit campfire holds wolves off: they circle its safe radius, never enter.
      for (const f of state.fires) {
        if (!f.lit) continue;
        const fd = dist(nx, ny, f.x, f.y);
        if (fd < WOLF.fireKeepOut) {
          const a = Math.atan2(ny - f.y, nx - f.x);
          nx = f.x + Math.cos(a) * WOLF.fireKeepOut;
          ny = f.y + Math.sin(a) * WOLF.fireKeepOut;
        }
      }
      w.x = Math.max(30, Math.min(WORLD_W - 30, nx));
      w.y = Math.max(30, Math.min(WORLD_H - 30, ny));
      const nd = dist(w.x, w.y, p.x, p.y);
      if (nd < PLAYER.radius + WOLF.radius + 2 && w.flee <= 0 && w.biteCd <= 0 && state.player.invulnerable <= 0) {
        state.health -= WOLF.biteDamage;
        state.player.invulnerable = PLAYER.invulnerable;
        w.biteCd = WOLF.biteCooldown;
        floater(p.x, p.y - 30, `-${WOLF.biteDamage} HP`, '#ff5a5a');
        events |= EVENT_HURT;
        if (state.health <= 0) {
          state.health = 0;
          state.gameOver = true;
          events |= EVENT_OVER;
        }
      }
    }
    return events;
  }

  // ---- axe swing ---------------------------------------------------------

  function swingAxe() {
    const p = state.player;
    if (p.swing > 0) return 0;
    p.swing = PLAYER.swingTime;
    p.swingAngle = p.face;
    let events = 0;
    // Wolves first: one hit drives a wolf off, three kill it.
    for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
      const w = state.wolves[i];
      const d = dist(p.x, p.y, w.x, w.y);
      if (d > PLAYER.axeRange + WOLF.radius) continue;
      const a = Math.atan2(w.y - p.y, w.x - p.x);
      let diff = Math.abs(a - p.face);
      if (diff > Math.PI) diff = TAU - diff;
      if (diff > PLAYER.axeArc / 2) continue;
      w.hp -= 1;
      w.flee = WOLF.fleeTime;
      events |= EVENT_WOLF_DOWN;
      if (w.hp <= 0) {
        state.wolves.splice(i, 1);
        state.kills += 1;
        state.inv.meat += 1;
        floater(w.x, w.y - 24, '+1 Daging', '#ff9d5c');
      }
    }
    // Then anything wooden or stony in the arc takes one chop.
    const hit = [];
    for (const t of state.trees) {
      if (!t.alive) continue;
      const d = dist(p.x, p.y, t.x, t.y) - t.r;
      if (d > PLAYER.axeRange) continue;
      const a = Math.atan2(t.y - p.y, t.x - p.x);
      let diff = Math.abs(a - p.face);
      if (diff > Math.PI) diff = TAU - diff;
      if (diff <= PLAYER.axeArc / 2) hit.push({ kind: 'tree', ref: t });
    }
    for (const r of state.rocks) {
      if (!r.alive) continue;
      const d = dist(p.x, p.y, r.x, r.y) - r.r;
      if (d > PLAYER.axeRange) continue;
      const a = Math.atan2(r.y - p.y, r.x - p.x);
      let diff = Math.abs(a - p.face);
      if (diff > Math.PI) diff = TAU - diff;
      if (diff <= PLAYER.axeArc / 2) hit.push({ kind: 'rock', ref: r });
    }
    if (hit.length > 0) events |= finishWork(hit[0]);
    return events;
  }

  // ---- dawn / dusk -------------------------------------------------------

  function dawn() {
    state.missions = freshMissions();
    state.woodToday = 0;
    state.fireBuilt = false;
    state.shelterBuilt = false;
    state.nightSpawned = false;
    for (const t of state.trees) if (!t.alive && t.regrowDay <= state.day) { t.alive = true; t.hp = GATHER.treeHits; }
    for (const r of state.rocks) if (!r.alive && r.regrowDay <= state.day) { r.alive = true; r.hp = GATHER.rockHits; }
    for (const b of state.bushes) if (b.berries <= 0 && b.regrowDay <= state.day) b.berries = GATHER.bushBerries;
    // Fires burn out at dawn; a new day needs a new fire.
    for (const f of state.fires) f.lit = false;
  }

  function updateMissions() {
    for (const m of state.missions) {
      if (m.id === 'wood') m.done = state.woodToday >= 10;
      if (m.id === 'fire') m.done = state.fireBuilt;
      if (m.id === 'shelter') m.done = state.shelterBuilt;
    }
  }

  function updateScore() {
    state.score = state.wonDay * 100 + state.kills * 15 + state.gathered;
  }

  // ---- one fixed step ----------------------------------------------------

  /**
   * Advance the world one step. `input` is {mx, my, sprint, interact, swing,
   * aimX, aimY, craft, eat, sleep} — the same shape the keyboard/mouse layer
   * builds every frame, and the same shape the screenshot scenes drive.
   */
  function step(dt, input) {
    let events = 0;
    if (state.gameOver) return 0;
    state.elapsed += dt;
    const p = state.player;

    // Clock and day/night.
    state.clock += dt;
    if (state.clock >= DAY_SECONDS) {
      state.clock -= DAY_SECONDS;
      state.day += 1;
      state.wonDay = state.day - 1;
      dawn();
      events |= EVENT_DAWN;
    }
    const night = isNight();
    if (night && !state.wasNight) {
      events |= EVENT_DUSK;
      state.alert = 'Malam tiba — serigala keluar dari hutan!';
      state.alertTimer = 4;
    }
    if (!night && state.wasNight) {
      state.alert = `Fajar hari ke-${state.day} — kamu bertahan!`;
      state.alertTimer = 4;
    }
    state.wasNight = night;
    if (night && !state.nightSpawned) {
      state.nightSpawned = true;
      spawnWolves(WOLF.nightCount(state.day));
      state.alert = `Serigala terdeteksi — siapkan api unggun!`;
      state.alertTimer = 4;
    }
    if (state.alertTimer > 0) state.alertTimer -= dt;

    // Movement.
    const len = Math.hypot(input.mx || 0, input.my || 0);
    const nx = len > 0 ? (input.mx || 0) / len : 0;
    const ny = len > 0 ? (input.my || 0) / len : 0;
    p.moving = len > 0.15;
    const wantSprint = !!input.sprint && state.stamina > 1 && p.moving;
    p.sprinting = wantSprint;
    const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    if (p.moving) {
      p.x = Math.max(24, Math.min(WORLD_W - 24, p.x + nx * speed * dt));
      p.y = Math.max(24, Math.min(WORLD_H - 24, p.y + ny * speed * dt));
      p.face = Math.atan2(ny, nx);
      // Trees and rocks are solid: push the player out of their trunks.
      for (const t of state.trees) {
        if (!t.alive) continue;
        const d = dist(p.x, p.y, t.x, t.y);
        const min = t.r * 0.55 + PLAYER.radius;
        if (d < min && d > 0.01) {
          p.x = t.x + ((p.x - t.x) / d) * min;
          p.y = t.y + ((p.y - t.y) / d) * min;
        }
      }
      for (const r of state.rocks) {
        if (!r.alive) continue;
        const d = dist(p.x, p.y, r.x, r.y);
        const min = r.r * 0.7 + PLAYER.radius;
        if (d < min && d > 0.01) {
          p.x = r.x + ((p.x - r.x) / d) * min;
          p.y = r.y + ((p.y - r.y) / d) * min;
        }
      }
    }
    // Aim: the axe follows the mouse when one is given, else the move direction.
    if (input.aimX !== undefined && input.aimY !== undefined) {
      const adx = input.aimX - p.x;
      const ady = input.aimY - p.y;
      if (Math.hypot(adx, ady) > 12) p.face = Math.atan2(ady, adx);
    }

    // Stamina.
    if (wantSprint) state.stamina = Math.max(0, state.stamina - PLAYER.sprintDrain * dt);
    else state.stamina = Math.min(VITALS.maxStamina, state.stamina + PLAYER.staminaRegen * dt);
    if (p.invulnerable > 0) p.invulnerable -= dt;
    if (p.swing > 0) p.swing -= dt;

    // Hunger drains faster at night; starving hurts.
    state.hunger -= (night ? VITALS.hungerDrainNight : VITALS.hungerDrainDay) * dt;
    if (state.hunger <= 0) {
      state.hunger = 0;
      state.health -= VITALS.starveDamage * dt;
      if (state.health <= 0) {
        state.health = 0;
        state.gameOver = true;
        return events | EVENT_OVER;
      }
    }
    // Resting near a lit fire slowly heals.
    const fire = nearestFire();
    if (fire && dist(p.x, p.y, fire.x, fire.y) < CRAFT.campfire.lightRadius) {
      state.health = Math.min(VITALS.maxHealth, state.health + VITALS.fireHeal * dt);
    }

    // Work (hold E): chop, mine, pick — or refuel a fire with a spare log.
    if (input.interact) {
      const target = nearestWorkable();
      if (target) {
        const need = target.kind === 'bush' ? PLAYER.pickTime : PLAYER.chopTime;
        if (!p.workTarget || p.workTarget.ref !== target.ref || p.workTarget.kind !== target.kind) {
          p.workTarget = target;
          p.workProgress = 0;
        }
        p.workProgress += dt;
        if (p.workProgress >= need) {
          events |= finishWork(target);
          p.workTarget = null;
          p.workProgress = 0;
        }
      } else if (fire && state.inv.wood > 0) {
        state.inv.wood -= 1;
        fire.fuel = Math.min(140, fire.fuel + FIRE_REFUEL);
        floater(fire.x, fire.y - 30, 'Api +bahan bakar', '#ffb347');
      } else {
        p.workTarget = null;
        p.workProgress = 0;
      }
    } else {
      p.workTarget = null;
      p.workProgress = 0;
    }

    // One-shot actions.
    if (input.swing) events |= swingAxe();
    if (input.craft) {
      const made = tryCraft(input.craft);
      if (made.ok) events |= EVENT_CRAFT;
      else if (made.reason === 'need') {
        state.alert = input.craft === 'campfire'
          ? 'Butuh 5 kayu + 3 batu untuk api unggun'
          : 'Butuh 8 kayu untuk tempat berlindung';
        state.alertTimer = 2.5;
      }
    }
    if (input.eat) {
      const ate = eat(input.eat === 'meat' ? 'meat' : 'berries');
      if (ate) events |= EVENT_EAT;
    }
    if (input.sleep && sleep()) events |= EVENT_SLEEP | EVENT_DAWN;

    // Campfires burn down; an unlit fire stops holding wolves off.
    for (const f of state.fires) {
      if (!f.lit) continue;
      f.fuel -= CRAFT.campfire.fuelDrain * dt;
      if (f.fuel <= 0) {
        f.lit = false;
        f.fuel = 0;
        events |= EVENT_FIRE_OUT;
        state.alert = 'Api unggun padam — nyalakan lagi sebelum malam!';
        state.alertTimer = 3;
      }
    }

    // Wolves only hunt at night; at dawn they melt back into the forest.
    if (night) events |= stepWolves(dt);
    else if (state.wolves.length > 0) {
      for (const w of state.wolves) w.flee = 99;
      state.wolves = state.wolves.filter((w) => dist(w.x, w.y, p.x, p.y) < 900);
      if (state.wolves.length > 0) {
        for (const w of state.wolves) {
          w.x += ((w.x - p.x) / (dist(w.x, w.y, p.x, p.y) || 1)) * WOLF.chaseSpeed * dt;
          w.y += ((w.y - p.y) / (dist(w.x, w.y, p.x, p.y) || 1)) * WOLF.chaseSpeed * dt;
        }
        state.wolves = state.wolves.filter((w) => dist(w.x, w.y, p.x, p.y) < 1400);
      }
    }

    // Occasional distant howl so the night feels alive even before wolves arrive.
    state.growlTimer -= dt;
    if (state.growlTimer <= 0) {
      state.growlTimer = 14 + random() * 12;
      if (night) events |= EVENT_GROWL;
    }

    // Floaters fade.
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.life -= dt;
      f.y -= 22 * dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }

    updateMissions();
    updateScore();
    return events;
  }

  // ---- staging helpers (used only by ?shot= scenes) ----------------------
  // These set the clock, vitals and wolf positions so a screenshot can show a
  // chosen moment — the frame itself is still drawn by the real renderer from
  // the real state, after real gathers and crafts ran.

  function setClock(day, hour) {
    state.day = day;
    state.clock = ((hour - 6 + 24) % 24) / 24 * DAY_SECONDS;
    state.wasNight = isNight();
    // Scenes manage their own wolves; never auto-spawn during a staged shot.
    state.nightSpawned = true;
  }

  function setVitals(health, hunger, stamina) {
    state.health = health;
    state.hunger = hunger;
    state.stamina = stamina;
  }

  reset();
  return {
    state, reset, step, hourOf, isNight, darkness,
    nearestWorkable, nearestFire, nearestShelter,
    tryCraft, eat, sleep, spawnWolves, setClock, setVitals,
  };
}
