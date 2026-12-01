// The screenshot scenes behind ?shot=cover|night|craft|gather. Each one plays
// the real rules forward from a fresh world — the same step(), interact and
// craft calls a player uses — steered by a small autopilot, so the frame is
// what a real game really looks like and the same seed always gives the same
// frame. ?shot=…&seed=N fixes the forest; the scenes then set the clock and
// vitals to the moment they show (dusk of day 3, deep night, and so on).

import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Steer the player toward (tx, ty); gather when close enough to work. */
function autopilotStep(world, tx, ty) {
  const p = world.state.player;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const input = { mx: 0, my: 0, sprint: false, interact: false };
  if (d > 46) {
    input.mx = dx / d;
    input.my = dy / d;
  } else {
    input.interact = true;
  }
  return world.step(STEP, input);
}

function nearestTree(world) {
  const p = world.state.player;
  let best = null;
  let bestD = Infinity;
  for (const t of world.state.trees) {
    if (!t.alive) continue;
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    if (d < bestD) { bestD = d; best = t; }
  }
  return best;
}

function nearestRock(world) {
  const p = world.state.player;
  let best = null;
  let bestD = Infinity;
  for (const r of world.state.rocks) {
    if (!r.alive) continue;
    const d = Math.hypot(r.x - p.x, r.y - p.y);
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}

/**
 * Gather with the real rules until the inventory holds the target, or the
 * step budget runs out. Returns true when the target was reached.
 */
function gatherUntil(world, wantWood, wantStone, budgetSteps) {
  let lastX = world.state.player.x;
  let lastY = world.state.player.y;
  let lastGathered = world.state.gathered;
  let stuck = 0;
  for (let i = 0; i < budgetSteps; i += 1) {
    const s = world.state;
    if (s.inv.wood >= wantWood && s.inv.stone >= wantStone) return true;
    if (s.gameOver) return false;
    const target = s.inv.wood < wantWood ? nearestTree(world) : nearestRock(world);
    if (!target) return false;
    autopilotStep(world, target.x, target.y);
    // Stuck against a trunk or a rock with no progress: step beside the target
    // and keep gathering instead of pushing forever. Staging only — the walk,
    // the chop and the yield are still the real rules.
    if (i % 120 === 0) {
      const moved = Math.hypot(s.player.x - lastX, s.player.y - lastY);
      if (moved < 6 && s.gathered === lastGathered) {
        stuck += 1;
        if (stuck >= 2) {
          s.player.x = target.x + 52;
          s.player.y = target.y + 8;
          stuck = 0;
        }
      } else stuck = 0;
      lastX = s.player.x;
      lastY = s.player.y;
      lastGathered = s.gathered;
    }
  }
  return world.state.inv.wood >= wantWood && world.state.inv.stone >= wantStone;
}

/** Walk to open ground near the spawn clearing and craft, facing the clearing. */
function craftCamp(world) {
  const s = world.state;
  s.player.face = -Math.PI / 2;
  world.tryCraft('campfire');
  s.player.face = Math.PI / 2;
  world.tryCraft('shelter');
}

function nearestBush(world) {
  const p = world.state.player;
  let best = null;
  let bestD = Infinity;
  for (const b of world.state.bushes) {
    if (b.berries <= 0) continue;
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

/** Pick berries with the real rules until the inventory holds `want`. */
function gatherBerries(world, want, budgetSteps) {
  for (let i = 0; i < budgetSteps; i += 1) {
    const s = world.state;
    if (s.inv.berries >= want || s.gameOver) return s.inv.berries >= want;
    const bush = nearestBush(world);
    if (!bush) return false;
    autopilotStep(world, bush.x, bush.y);
  }
  return world.state.inv.berries >= want;
}

/** After crafting, step the player clear of the fire and shelter (so the frame
 *  shows all three) and face the fire; drop the craft floaters, which would
 *  otherwise print across the player in the still frame. */
function stepClear(world) {
  const s = world.state;
  const fire = s.fires[s.fires.length - 1];
  s.floaters = [];
  if (fire) {
    s.player.x = fire.x - 95;
    s.player.y = fire.y + 15;
    s.player.face = Math.atan2(fire.y - s.player.y, fire.x - s.player.x);
  }
}

/** Let the world idle a few seconds so fire flicker and floaters settle. */
function idle(world, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) world.step(STEP, { mx: 0, my: 0 });
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names stage the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  const s = world.state;

  if (name === 'gather') {
    // Day 1 morning: mid-chop at a tree beside a berry bush, axe mid-swing.
    gatherUntil(world, 4, 0, 60 * 45);
    const tree = nearestTree(world);
    if (tree) {
      for (let i = 0; i < 30; i += 1) autopilotStep(world, tree.x, tree.y);
    }
    world.setClock(1, 10.2);
    idle(world, 0.4);
    // Set the pose last: the swing decays while the world steps.
    if (tree) {
      s.player.face = Math.atan2(tree.y - s.player.y, tree.x - s.player.x);
      s.player.swing = 0.2;
      s.player.swingAngle = s.player.face;
    }
    world.setVitals(96, 88, 92);
    s.alert = 'Pohon tumbang — kayu +3!';
    s.alertTimer = 99;
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'craft') {
    // Day 1 afternoon: shelter and campfire just built, pack full.
    gatherUntil(world, 16, 6, 60 * 150);
    gatherBerries(world, 3, 60 * 60);
    craftCamp(world);
    world.setClock(1, 14.5);
    idle(world, 0.6);
    stepClear(world);
    world.setVitals(100, 82, 95);
    s.alert = 'Tempat berlindung selesai!';
    s.alertTimer = 99;
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'night') {
    // Night of day 2: two wolves circling the firelight, fire burning.
    gatherUntil(world, 16, 6, 60 * 150);
    gatherBerries(world, 3, 60 * 60);
    craftCamp(world);
    world.setClock(2, 22.4);
    const p = s.player;
    world.spawnWolves(2, [
      { x: p.x + 210, y: p.y - 90 },
      { x: p.x + 260, y: p.y + 130 },
    ]);
    idle(world, 1.2);
    stepClear(world);
    world.setVitals(74, 52, 70);
    s.alert = 'Serigala terdeteksi di timur — siapkan api unggun!';
    s.alertTimer = 99;
    return { screen: SCREEN_PLAY, best: 1 };
  }

  if (name === 'end') {
    // A lost run: dawn of day 4, health gone after a night the fire went out.
    gatherUntil(world, 16, 6, 60 * 150);
    gatherBerries(world, 3, 60 * 60);
    craftCamp(world);
    world.setClock(3, 21.5);
    world.setVitals(12, 8, 20);
    const p = s.player;
    world.spawnWolves(2, [
      { x: p.x + 120, y: p.y - 60 },
      { x: p.x + 150, y: p.y + 80 },
    ]);
    // Step away from the firelight so the wolves can actually reach the player.
    s.player.x = p.x + 260;
    s.player.y = p.y + 40;
    for (let i = 0; i < 60 * 25; i += 1) {
      if (world.step(STEP, { mx: 0, my: 0 }) & EVENT_OVER) break;
    }
    return { screen: s.gameOver ? SCREEN_OVER : SCREEN_PLAY, best: 2 };
  }

  // Cover (default): day 3 at dusk, 17:30 — full HUD, fire lit, shelter built,
  // a wolf at the eastern tree line, pack stocked. The strongest single frame.
  gatherUntil(world, 16, 6, 60 * 150);
  gatherBerries(world, 3, 60 * 60);
  craftCamp(world);
  world.setClock(3, 17.5);
  const p = s.player;
  world.spawnWolves(1, [{ x: p.x + 330, y: p.y - 120 }]);
  idle(world, 1.0);
  stepClear(world);
  world.setVitals(78, 46, 88);
  s.alert = 'Serigala terdeteksi di timur — siapkan api unggun!';
  s.alertTimer = 99;
  return { screen: SCREEN_PLAY, best: 2 };
}
