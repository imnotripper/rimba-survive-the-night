// All sound is synthesized with WebAudio — short bleeps and thuds built in code,
// so the game ships no audio files and makes no network request. The context is
// created lazily on the first user gesture (browsers block audio before that).
// Every effect is one small function; mute toggles with M.

let ctx = null;
let muted = false;
let crackleTimer = 0;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

/** A single oscillator blip: frequency slides from `from` to `to` over `dur`. */
function blip(from, to, dur, type, gain) {
  if (muted) return;
  const ac = ensure();
  if (!ac || ac.state === 'suspended') return;
  try {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    const t = ac.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    // Audio is decoration; a failure here must never break the game.
  }
}

/** A short filtered-noise burst, used for chops, thuds and fire crackle. */
function noise(dur, cutoff, gain) {
  if (muted) return;
  const ac = ensure();
  if (!ac || ac.state === 'suspended') return;
  try {
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
  } catch {
    // Audio is decoration; a failure here must never break the game.
  }
}

export const audio = {
  /** Call from the first key/click so later sounds are allowed to play. */
  unlock() {
    const ac = ensure();
    if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
  },
  toggleMute() {
    muted = !muted;
    return muted;
  },
  isMuted() {
    return muted;
  },
  chop() {
    // Slight pitch variation so repeated chops do not sound mechanical.
    const base = 140 + Math.random() * 30;
    noise(0.09, 900, 0.5);
    blip(base, 70, 0.08, 'triangle', 0.25);
  },
  mine() {
    const base = 320 + Math.random() * 60;
    noise(0.07, 2400, 0.4);
    blip(base, 180, 0.06, 'square', 0.12);
  },
  pickup() {
    blip(620, 940, 0.1, 'sine', 0.22);
  },
  eat() {
    blip(300, 180, 0.12, 'sine', 0.2);
    blip(420, 260, 0.1, 'sine', 0.14);
  },
  craft() {
    blip(392, 392, 0.09, 'triangle', 0.2);
    blip(523, 523, 0.12, 'triangle', 0.2);
    blip(659, 659, 0.16, 'triangle', 0.2);
  },
  fire() {
    noise(0.3, 1400, 0.25);
    blip(180, 90, 0.25, 'sawtooth', 0.08);
  },
  swing() {
    noise(0.12, 1800, 0.16);
  },
  wolfHit() {
    blip(220, 90, 0.18, 'sawtooth', 0.25);
    noise(0.1, 700, 0.3);
  },
  growl() {
    blip(95, 55, 0.7, 'sawtooth', 0.16);
  },
  hurt() {
    blip(160, 60, 0.22, 'sawtooth', 0.3);
    noise(0.15, 500, 0.35);
  },
  dawn() {
    blip(523, 784, 0.35, 'sine', 0.16);
    blip(659, 988, 0.4, 'sine', 0.12);
  },
  dusk() {
    blip(392, 262, 0.4, 'sine', 0.14);
  },
  gameOver() {
    blip(330, 330, 0.25, 'triangle', 0.2);
    blip(262, 262, 0.3, 'triangle', 0.2);
    blip(196, 130, 0.6, 'triangle', 0.22);
  },
  /** Occasional fire crackle while a campfire burns nearby; call every frame. */
  crackle(dt, nearFire) {
    if (!nearFire || muted) return;
    crackleTimer -= dt;
    if (crackleTimer <= 0) {
      crackleTimer = 0.4 + Math.random() * 1.1;
      noise(0.05, 2600, 0.12);
    }
  },
};
