// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and game over.
//
// ?seed=N fixes the forest. ?shot=cover|night|craft|gather|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. window.__rimba exposes the live state
// for play-testing and debugging.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CHOP, EVENT_CRAFT, EVENT_DUSK, EVENT_DAWN, EVENT_EAT, EVENT_FIRE_OUT, EVENT_GATHER, EVENT_GROWL, EVENT_HURT, EVENT_MINE, EVENT_OVER, EVENT_SLEEP, EVENT_WOLF_DOWN } from './world.js';
import {
  ACTION_CONFIRM, ACTION_CRAFT_FIRE, ACTION_CRAFT_SHELTER, ACTION_EAT_BERRY, ACTION_EAT_MEAT,
  ACTION_MUTE, ACTION_PAUSE, ACTION_SLEEP, ACTION_SWING, createInput,
} from './input.js';
import { audio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

// Live state for play-testing: window.__rimba.state, .day, .isNight(), .wolves.
window.__rimba = {
  state: world.state,
  hourOf: () => world.hourOf(),
  isNight: () => world.isNight(),
  darkness: () => world.darkness(),
  seed,
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (sx, sy) => {
    const rect = canvas.getBoundingClientRect();
    const cam = renderer.cameraFor(world.state);
    return {
      x: ((sx / rect.width) * 1280) + cam.x,
      y: ((sy / rect.height) * 720) + cam.y,
    };
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Bermain. Kumpulkan kayu sebelum malam.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.gameOver();
    const days = Math.max(0, world.state.day - 1);
    if (days > best) {
      best = days;
      saveBest(best);
    }
    announce(`Permainan selesai. Bertahan ${days} hari. Skor ${world.state.score}.`);
  }

  /** Play the sounds for the events one step returned. */
  function soundFor(events) {
    if (events & EVENT_GATHER) audio.pickup();
    if (events & EVENT_CHOP) audio.chop();
    if (events & EVENT_MINE) audio.mine();
    if (events & EVENT_CRAFT) audio.craft();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_HURT) audio.hurt();
    if (events & EVENT_WOLF_DOWN) audio.wolfHit();
    if (events & EVENT_GROWL) audio.growl();
    if (events & EVENT_DAWN) audio.dawn();
    if (events & EVENT_DUSK) audio.dusk();
    if (events & EVENT_SLEEP) audio.craft();
    if (events & EVENT_FIRE_OUT) audio.fire();
  }

  // One-shot actions, rebuilt fresh every frame from the input flags.
  const pending = { swing: false, craft: null, eat: null, sleep: false };

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Suara mati.' : 'Suara hidup.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      if (screen === SCREEN_OVER && !world.state.gameOver) return;
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) {
      if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Bermain.');
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
      return;
    }
    // The one-shot actions below are rebuilt fresh every frame from the flags.
    pending.swing = !!(actions & ACTION_SWING);
    pending.craft = actions & ACTION_CRAFT_FIRE ? 'campfire' : actions & ACTION_CRAFT_SHELTER ? 'shelter' : null;
    pending.eat = actions & ACTION_EAT_BERRY ? 'berries' : actions & ACTION_EAT_MEAT ? 'meat' : null;
    pending.sleep = !!(actions & ACTION_SLEEP);
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { mx: 0, my: 0 });
      return;
    }
    const read = input.read();
    const events = world.step(STEP, {
      mx: read.mx, my: read.my,
      sprint: read.sprint, interact: read.interact,
      aimX: read.aimX, aimY: read.aimY,
      swing: pending.swing, craft: pending.craft, eat: pending.eat, sleep: pending.sleep,
    });
    pending.swing = false;
    pending.craft = null;
    pending.eat = null;
    pending.sleep = false;
    soundFor(events);
    audio.crackle(STEP, world.state.fires.some((f) => f.lit));
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HURT) announce(`Serigala menggigit! Health ${Math.round(world.state.health)}.`);
    else if (events & EVENT_DAWN) announce(`Fajar hari ke-${world.state.day} — kamu bertahan!`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });
  // R restarts from the game-over screen; clicking also starts.
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyR' && screen === SCREEN_OVER) startGame();
  });
  canvas.addEventListener('pointerdown', () => {
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
  });

  announce('RIMBA — Survive the Night. Klik atau tekan Spasi untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
