// RIMBA — everything the player sees: the forest, the firelight, the wolves,
// and a HUD drawn in the same hand-painted style as the world. All drawing is
// plain Canvas 2D shapes — no images, no fonts, no network. The camera follows
// the player; the night is a darkness layer with holes cut for the player and
// every lit campfire, so light is the game's central mechanic, not a filter.

import { CRAFT, PLAYER, VIEW_H, VIEW_W, VITALS, WORLD_H, WORLD_W } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, value) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.72)';
  rr(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  const inner = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (inner > 2) {
    rr(ctx, x + 2, y + 2, inner, h - 4, 3);
    ctx.fill();
  }
  ctx.fillStyle = '#f4f1e6';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(value), x + w - 4, y + h / 2);
  ctx.textAlign = 'left';
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const light = document.createElement('canvas');
  light.width = VIEW_W;
  light.height = VIEW_H;
  const lctx = light.getContext('2d');

  // Deterministic decoration: ground patches, flowers, stars, fireflies.
  const deco = createRandom(20261130);
  const patches = [];
  for (let i = 0; i < 150; i += 1) {
    patches.push({
      x: deco() * WORLD_W, y: deco() * WORLD_H,
      rx: 26 + deco() * 70, ry: 18 + deco() * 44,
      c: deco() < 0.5 ? 'rgba(255,255,210,0.05)' : 'rgba(0,40,10,0.09)',
    });
  }
  const flowers = [];
  for (let i = 0; i < 90; i += 1) {
    flowers.push({
      x: deco() * WORLD_W, y: deco() * WORLD_H,
      c: ['#ffd166', '#ff8fa3', '#ffffff', '#c9b8ff'][Math.floor(deco() * 4)],
    });
  }
  const stars = [];
  for (let i = 0; i < 90; i += 1) stars.push({ x: deco() * VIEW_W, y: deco() * VIEW_H * 0.5, r: 0.6 + deco() * 1.4, tw: deco() * TAU });
  const flies = [];
  for (let i = 0; i < 26; i += 1) flies.push({ a: deco() * TAU, r: 40 + deco() * 160, s: 0.3 + deco() * 0.7 });

  let camX = 0;
  let camY = 0;

  function cameraFor(state) {
    camX = Math.max(0, Math.min(WORLD_W - VIEW_W, state.player.x - VIEW_W / 2));
    camY = Math.max(0, Math.min(WORLD_H - VIEW_H, state.player.y - VIEW_H / 2));
    return { x: camX, y: camY };
  }

  function drawGround(state) {
    ctx.fillStyle = '#3f7a37';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.translate(-camX, -camY);
    for (const p of patches) {
      if (p.x < camX - 100 || p.x > camX + VIEW_W + 100 || p.y < camY - 100 || p.y > camY + VIEW_H + 100) continue;
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#2c5a28';
    ctx.beginPath();
    ctx.ellipse(WORLD_W / 2, WORLD_H / 2, 190, 150, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(210, 180, 120, 0.35)';
    ctx.beginPath();
    ctx.ellipse(WORLD_W / 2, WORLD_H / 2, 150, 112, 0, 0, TAU);
    ctx.fill();
    for (const f of flowers) {
      if (f.x < camX - 10 || f.x > camX + VIEW_W + 10 || f.y < camY - 10 || f.y > camY + VIEW_H + 10) continue;
      ctx.fillStyle = f.c;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 2.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTree(t, now) {
    if (!t.alive) {
      ctx.fillStyle = '#6b4a2f';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 12, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#8a6242';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 7, 0, TAU);
      ctx.fill();
      return;
    }
    const sway = Math.sin(now * 0.9 + t.sway) * 2.5;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(t.x + 6, t.y + 8, t.r * 0.9, t.r * 0.45, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(t.x - 5, t.y - 6, 10, 22);
    ctx.fillStyle = '#2e6b2a';
    ctx.beginPath();
    ctx.arc(t.x + sway, t.y - 18, t.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#3c8a35';
    ctx.beginPath();
    ctx.arc(t.x + sway - t.r * 0.35, t.y - 26, t.r * 0.62, 0, TAU);
    ctx.arc(t.x + sway + t.r * 0.3, t.y - 30, t.r * 0.55, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,200,0.10)';
    ctx.beginPath();
    ctx.arc(t.x + sway - t.r * 0.3, t.y - 30, t.r * 0.4, 0, TAU);
    ctx.fill();
  }

  function drawRock(r) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(r.x + 4, r.y + 6, r.r, r.r * 0.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#8d97a3';
    ctx.beginPath();
    const n = 6;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU;
      const rad = r.r * (0.8 + 0.25 * Math.sin(r.x * 0.37 + i * 2.1));
      const px = r.x + Math.cos(a) * rad;
      const py = r.y + Math.sin(a) * rad * 0.8;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(r.x - r.r * 0.25, r.y - r.r * 0.3, r.r * 0.4, r.r * 0.22, -0.5, 0, TAU);
    ctx.fill();
  }

  function drawBush(b) {
    ctx.fillStyle = '#2c6b2e';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.arc(b.x - 9, b.y + 4, b.r * 0.6, 0, TAU);
    ctx.arc(b.x + 9, b.y + 5, b.r * 0.62, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#3f9142';
    ctx.beginPath();
    ctx.arc(b.x - 4, b.y - 5, b.r * 0.55, 0, TAU);
    ctx.fill();
    if (b.berries > 0) {
      ctx.fillStyle = '#ff4d6d';
      for (let i = 0; i < b.berries; i += 1) {
        const a = (i / 3) * TAU + 0.6;
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(a) * 9, b.y + Math.sin(a) * 7, 3.4, 0, TAU);
        ctx.fill();
      }
    }
  }

  function drawShelter(s) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 16, 52, 12, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#c89b6a';
    ctx.beginPath();
    ctx.moveTo(s.x - 46, s.y + 14);
    ctx.lineTo(s.x, s.y - 44);
    ctx.lineTo(s.x + 46, s.y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a87c4f';
    ctx.beginPath();
    ctx.moveTo(s.x - 46, s.y + 14);
    ctx.lineTo(s.x, s.y - 44);
    ctx.lineTo(s.x + 8, s.y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b1a10';
    ctx.beginPath();
    ctx.moveTo(s.x - 16, s.y + 14);
    ctx.lineTo(s.x, s.y - 18);
    ctx.lineTo(s.x + 16, s.y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7a5a38';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s.x - 30, s.y - 8);
    ctx.lineTo(s.x + 30, s.y - 8);
    ctx.stroke();
  }

  function drawFire(f, now) {
    const flick = Math.sin(now * 11 + f.x) * 0.5 + Math.sin(now * 23 + f.y) * 0.5;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(f.x, f.y + 10, 44, 13, 0, 0, TAU);
    ctx.fill();
    // Warm light spilling on the ground, before the night layer dims it.
    const glow = ctx.createRadialGradient(f.x, f.y, 10, f.x, f.y, CRAFT.campfire.lightRadius);
    glow.addColorStop(0, 'rgba(255, 176, 66, 0.34)');
    glow.addColorStop(1, 'rgba(255, 176, 66, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(f.x, f.y, CRAFT.campfire.lightRadius, 0, TAU);
    ctx.fill();
    // Stone ring and logs.
    ctx.fillStyle = '#7d838c';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU;
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * 26, f.y + Math.sin(a) * 20, 6, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(f.x - 14, f.y + 6);
    ctx.lineTo(f.x + 14, f.y - 4);
    ctx.moveTo(f.x - 14, f.y - 4);
    ctx.lineTo(f.x + 14, f.y + 6);
    ctx.stroke();
    if (!f.lit) {
      ctx.fillStyle = '#3a3a3a';
      ctx.beginPath();
      ctx.arc(f.x, f.y - 2, 8, 0, TAU);
      ctx.fill();
      return;
    }
    // Flame: three layered teardrops that flicker.
    const h = 34 + flick * 5;
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - h);
    ctx.quadraticCurveTo(f.x + 15, f.y - h * 0.4, f.x, f.y + 4);
    ctx.quadraticCurveTo(f.x - 15, f.y - h * 0.4, f.x, f.y - h);
    ctx.fill();
    ctx.fillStyle = '#ffc93c';
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - h * 0.62);
    ctx.quadraticCurveTo(f.x + 9, f.y - h * 0.2, f.x, f.y + 3);
    ctx.quadraticCurveTo(f.x - 9, f.y - h * 0.2, f.x, f.y - h * 0.62);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(f.x, f.y - 6, 4.5 + flick, 0, TAU);
    ctx.fill();
    // Smoke.
    ctx.fillStyle = 'rgba(200,200,200,0.25)';
    for (let i = 0; i < 3; i += 1) {
      const t = ((now * 0.35 + i / 3) % 1);
      ctx.beginPath();
      ctx.arc(f.x + Math.sin(now + i * 2) * 6, f.y - 26 - t * 46, 4 + t * 7, 0, TAU);
      ctx.fill();
    }
    // Fuel gauge under the fire.
    ctx.fillStyle = 'rgba(8,14,10,0.7)';
    rr(ctx, f.x - 24, f.y + 22, 48, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    rr(ctx, f.x - 22, f.y + 24, 44 * Math.max(0, f.fuel / 100), 2, 1);
    ctx.fill();
  }

  function drawWolf(w, now) {
    const bob = Math.sin(now * 9 + w.x) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(w.x + 4, w.y + 10, 22, 7, 0, 0, TAU);
    ctx.fill();
    const facingLeft = false;
    void facingLeft;
    ctx.fillStyle = '#3a3f4a';
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + bob, 24, 13, 0, 0, TAU);
    ctx.fill();
    // Tail, head, ears.
    ctx.beginPath();
    ctx.moveTo(w.x - 22, w.y - 4 + bob);
    ctx.lineTo(w.x - 34, w.y - 12 + bob);
    ctx.lineTo(w.x - 30, w.y + 2 + bob);
    ctx.closePath();
    ctx.fill();
    const hx = w.x + 22;
    ctx.beginPath();
    ctx.arc(hx, w.y - 4 + bob, 11, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 6, w.y - 12 + bob);
    ctx.lineTo(hx - 2, w.y - 22 + bob);
    ctx.lineTo(hx + 2, w.y - 12 + bob);
    ctx.moveTo(hx + 4, w.y - 12 + bob);
    ctx.lineTo(hx + 9, w.y - 21 + bob);
    ctx.lineTo(hx + 11, w.y - 11 + bob);
    ctx.closePath();
    ctx.fill();
    // Snout and the glowing eyes the player spots first at night.
    ctx.fillStyle = '#2c303a';
    ctx.beginPath();
    ctx.ellipse(hx + 9, w.y - 1 + bob, 7, 5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(hx + 3, w.y - 7 + bob, 2.2, 0, TAU);
    ctx.arc(hx + 8, w.y - 7 + bob, 2.2, 0, TAU);
    ctx.fill();
    if (w.flee > 0) {
      ctx.fillStyle = '#fff';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', w.x, w.y - 26 + bob);
      ctx.textAlign = 'left';
    }
  }

  function drawPlayer(state, now) {
    const p = state.player;
    const blink = p.invulnerable > 0 && Math.floor(now * 12) % 2 === 0;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 12, 17, 6, 0, 0, TAU);
    ctx.fill();
    if (blink) ctx.globalAlpha = 0.45;
    const bob = p.moving ? Math.sin(now * 12) * 2 : 0;
    // Body: blue shirt, head, red cap — the same survivor as the mockup.
    ctx.fillStyle = '#3b6fd4';
    ctx.beginPath();
    ctx.arc(p.x, p.y + 4 + bob * 0.4, 13, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 12 + bob * 0.4, 10, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#d23c2e';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 14 + bob * 0.4, 10, Math.PI, TAU);
    ctx.fill();
    ctx.fillRect(p.x - 10, p.y - 15 + bob * 0.4, 20, 3);
    // Axe: rests on the shoulder, swings in an arc when used.
    const swingT = p.swing > 0 ? 1 - p.swing / PLAYER.swingTime : 0;
    const axeAngle = p.swing > 0
      ? p.swingAngle - 1.1 + swingT * 2.2
      : p.face + 0.6;
    const hx = p.x + Math.cos(axeAngle) * 18;
    const hy = p.y + Math.sin(axeAngle) * 18 + bob * 0.4;
    ctx.strokeStyle = '#7a5a38';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + 2);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#b9c2cc';
    ctx.beginPath();
    ctx.arc(hx + Math.cos(axeAngle) * 7, hy + Math.sin(axeAngle) * 7, 6, 0, TAU);
    ctx.fill();
    if (p.swing > 0) {
      ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - swingT)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 52, p.swingAngle - 1.1, p.swingAngle - 1.1 + swingT * 2.2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Work progress ring while gathering.
    if (p.workTarget && p.workProgress > 0) {
      const need = p.workTarget.kind === 'bush' ? PLAYER.pickTime : PLAYER.chopTime;
      const frac = Math.min(1, p.workProgress / need);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 26, 13, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = '#ffd27a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 26, 13, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
      ctx.stroke();
    }
  }

  function drawFloaters(state) {
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.fillStyle = f.color;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 3;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function drawNight(world, state, now) {
    const dark = world.darkness();
    if (dark <= 0.01) return;
    lctx.clearRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(5, 9, 34, ${dark * 0.86})`;
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Stars and the moon show through the dark.
    if (dark > 0.4) {
      for (const s of stars) {
        lctx.globalAlpha = dark * (0.4 + 0.6 * Math.abs(Math.sin(now * 1.4 + s.tw)));
        lctx.fillStyle = '#fff';
        lctx.beginPath();
        lctx.arc(s.x, s.y, s.r, 0, TAU);
        lctx.fill();
      }
      lctx.globalAlpha = dark;
      lctx.fillStyle = '#f4f1d8';
      lctx.beginPath();
      lctx.arc(VIEW_W - 150, 66, 26, 0, TAU);
      lctx.fill();
      lctx.fillStyle = 'rgba(5, 9, 34, 0.55)';
      lctx.beginPath();
      lctx.arc(VIEW_W - 158, 60, 5, 0, TAU);
      lctx.arc(VIEW_W - 142, 74, 7, 0, TAU);
      lctx.fill();
      lctx.globalAlpha = 1;
    }
    // Cut light holes for the player and every lit fire.
    lctx.globalCompositeOperation = 'destination-out';
    const p = state.player;
    let g = lctx.createRadialGradient(p.x - camX, p.y - camY, 20, p.x - camX, p.y - camY, 190);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(p.x - camX, p.y - camY, 190, 0, TAU);
    lctx.fill();
    for (const f of state.fires) {
      if (!f.lit) continue;
      const r = CRAFT.campfire.lightRadius + 40;
      g = lctx.createRadialGradient(f.x - camX, f.y - camY, 20, f.x - camX, f.y - camY, r);
      g.addColorStop(0, 'rgba(0,0,0,0.98)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(f.x - camX, f.y - camY, r, 0, TAU);
      lctx.fill();
    }
    ctx.drawImage(light, 0, 0);
    // Fireflies drift around the player once it is dark.
    if (dark > 0.5) {
      for (const fl of flies) {
        const fx = p.x - camX + Math.cos(fl.a + now * fl.s) * fl.r;
        const fy = p.y - camY + Math.sin(fl.a * 1.3 + now * fl.s) * fl.r * 0.6;
        ctx.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(now * 2 + fl.a));
        ctx.fillStyle = '#ffe66d';
        ctx.beginPath();
        ctx.arc(fx, fy, 2, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawMinimap(state) {
    const mw = 148;
    const mh = 104;
    const mx = VIEW_W - mw - 16;
    const my = 16;
    ctx.fillStyle = 'rgba(8, 14, 10, 0.78)';
    rr(ctx, mx - 4, my - 4, mw + 8, mh + 22, 10);
    ctx.fill();
    ctx.fillStyle = '#2e5d2a';
    ctx.fillRect(mx, my, mw, mh);
    const sx = mw / WORLD_W;
    const sy = mh / WORLD_H;
    ctx.fillStyle = '#c89b6a';
    for (const s of state.shelters) ctx.fillRect(mx + s.x * sx - 2, my + s.y * sy - 2, 4, 4);
    ctx.fillStyle = '#ffb347';
    for (const f of state.fires) {
      if (!f.lit) continue;
      ctx.beginPath();
      ctx.arc(mx + f.x * sx, my + f.y * sy, 3.5, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#ff5a5a';
    for (const w of state.wolves) {
      ctx.beginPath();
      ctx.arc(mx + w.x * sx, my + w.y * sy, 3, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.arc(mx + state.player.x * sx, my + state.player.y * sy, 4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mx + state.player.x * sx, my + state.player.y * sy, 5.5, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#cfd6dd';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PETA', mx + mw / 2, my + mh + 12);
    ctx.textAlign = 'left';
  }

  function drawHUD(world, state, now) {
    const night = world.isNight();
    const hour = world.hourOf();
    const hh = Math.floor(hour);
    const mm = Math.floor((hour - hh) * 60);
    const clock = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    const dayLabel = night ? 'MALAM' : 'SIANG';

    // Title + vitals, top-left.
    ctx.fillStyle = 'rgba(8, 14, 10, 0.78)';
    rr(ctx, 14, 14, 218, 52, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd27a';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText('RIMBA', 28, 36);
    ctx.fillStyle = '#cfd6dd';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText('S U R V I V E   T H E   N I G H T', 28, 54);
    ctx.fillStyle = 'rgba(8, 14, 10, 0.78)';
    rr(ctx, 14, 74, 218, 92, 10);
    ctx.fill();
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = '#f4f1e6';
    ctx.fillText('♥ Health', 26, 94);
    ctx.fillText('🍖 Hunger', 26, 120);
    ctx.fillText('⚡ Stamina', 26, 146);
    bar(ctx, 96, 86, 122, 12, state.health / VITALS.maxHealth, '#e5484d', Math.round(state.health));
    bar(ctx, 96, 112, 122, 12, state.hunger / VITALS.maxHunger, '#f5a623', Math.round(state.hunger));
    bar(ctx, 96, 138, 122, 12, state.stamina / VITALS.maxStamina, '#58c96b', Math.round(state.stamina));

    // Day + clock, top-centre.
    ctx.fillStyle = 'rgba(8, 14, 10, 0.78)';
    rr(ctx, VIEW_W / 2 - 150, 14, 300, 48, 10);
    ctx.fill();
    ctx.fillStyle = '#f4f1e6';
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`HARI ${state.day}  ·  ${clock}`, VIEW_W / 2, 36);
    ctx.fillStyle = night ? '#9db8ff' : '#ffd27a';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(night ? '☾ MALAM — serigala berburu' : '☀ SIANG — kumpulkan sebelum gelap', VIEW_W / 2, 54);
    ctx.textAlign = 'left';

    // Alert banner under the clock.
    if (state.alertTimer > 0 && state.alert) {
      ctx.font = '600 13px system-ui, sans-serif';
      const w = ctx.measureText(state.alert).width + 36;
      ctx.fillStyle = 'rgba(90, 20, 16, 0.88)';
      rr(ctx, VIEW_W / 2 - w / 2, 70, w, 28, 8);
      ctx.fill();
      ctx.fillStyle = '#ffd9d0';
      ctx.textAlign = 'center';
      ctx.fillText(`⚠ ${state.alert}`, VIEW_W / 2, 88);
      ctx.textAlign = 'left';
    }

    drawMinimap(state);

    // Missions, bottom-right.
    const mw = 250;
    const mh = 96;
    const mx = VIEW_W - mw - 16;
    const my = VIEW_H - mh - 16;
    ctx.fillStyle = 'rgba(8, 14, 10, 0.78)';
    rr(ctx, mx, my, mw, mh, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd27a';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(`MISI HARI ${state.day}`, mx + 14, my + 20);
    ctx.font = '600 12px system-ui, sans-serif';
    state.missions.forEach((m, i) => {
      ctx.fillStyle = m.done ? '#8fd694' : '#f4f1e6';
      ctx.fillText(`${m.done ? '✓' : '☐'} ${m.text}`, mx + 14, my + 42 + i * 20);
    });

    // Hotbar: the small inventory, bottom-centre.
    const slots = [
      { label: '🪓', sub: 'Kapak', n: null },
      { label: '🪵', sub: 'Kayu', n: state.inv.wood },
      { label: '🪨', sub: 'Batu', n: state.inv.stone },
      { label: '🫐', sub: 'Beri · 3', n: state.inv.berries },
      { label: '🍖', sub: 'Daging · 4', n: state.inv.meat },
      { label: '🔥', sub: 'Api', n: state.fires.filter((f) => f.lit).length },
    ];
    const sw = 58;
    const gap = 8;
    const total = slots.length * sw + (slots.length - 1) * gap;
    let sx = VIEW_W / 2 - total / 2;
    const sy = VIEW_H - 66;
    slots.forEach((s, i) => {
      ctx.fillStyle = i === 0 ? 'rgba(60, 52, 20, 0.9)' : 'rgba(8, 14, 10, 0.8)';
      rr(ctx, sx, sy, sw, 52, 9);
      ctx.fill();
      ctx.strokeStyle = i === 0 ? '#ffd27a' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = i === 0 ? 2 : 1;
      rr(ctx, sx, sy, sw, 52, 9);
      ctx.stroke();
      ctx.font = '20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(s.label, sx + sw / 2, sy + 26);
      ctx.font = '600 10px system-ui, sans-serif';
      ctx.fillStyle = '#cfd6dd';
      ctx.fillText(s.sub, sx + sw / 2, sy + 43);
      if (s.n !== null && s.n > 0) {
        ctx.fillStyle = '#ffd27a';
        ctx.font = '800 13px system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(String(s.n), sx + sw - 6, sy + 14);
        ctx.textAlign = 'left';
      }
      sx += sw + gap;
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(244,241,230,0.85)';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText('1 Api unggun (5 kayu + 3 batu)  ·  2 Shelter (8 kayu)  ·  3 Makan beri  ·  4 Makan daging', VIEW_W / 2, VIEW_H - 76);
    ctx.textAlign = 'left';

    // Controls hint, bottom-left.
    ctx.fillStyle = 'rgba(8, 14, 10, 0.72)';
    rr(ctx, 14, VIEW_H - 40, 330, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#f4f1e6';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText('WASD gerak · E kumpulkan · Klik kapak · Shift lari · F tidur', 24, VIEW_H - 23);

    // Low-health pulse.
    if (state.health <= 25 && !state.gameOver) {
      const a = 0.12 + 0.1 * Math.sin(now * 5);
      const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
      vg.addColorStop(0, 'rgba(220,40,40,0)');
      vg.addColorStop(1, `rgba(220,40,40,${a})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  function overlayPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(5, 8, 6, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = 'rgba(10, 18, 12, 0.94)';
    rr(ctx, VIEW_W / 2 - 330, VIEW_H / 2 - 170, 660, 340, 16);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    rr(ctx, VIEW_W / 2 - 330, VIEW_H / 2 - 170, 660, 340, 16);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText(title, VIEW_W / 2, VIEW_H / 2 - 96);
    ctx.fillStyle = '#f4f1e6';
    ctx.font = '600 16px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, VIEW_H / 2 - 48 + i * 30));
    ctx.textAlign = 'left';
  }

  function draw(world, screen, best, now) {
    const state = world.state;
    cameraFor(state);
    ctx.save();
    drawGround(state);
    ctx.save();
    ctx.translate(-camX, -camY);
    // Draw order: shelters and fires under trees, then the player and wolves.
    for (const s of state.shelters) drawShelter(s);
    for (const f of state.fires) drawFire(f, now);
    for (const b of state.bushes) drawBush(b);
    for (const r of state.rocks) if (r.alive) drawRock(r);
    for (const t of state.trees) drawTree(t, now);
    // Depth sort the walkers so a wolf behind a tree reads correctly.
    const walkers = [{ y: state.player.y, kind: 'player' }];
    for (const w of state.wolves) walkers.push({ y: w.y, kind: 'wolf', ref: w });
    walkers.sort((a, b) => a.y - b.y);
    for (const w of walkers) {
      if (w.kind === 'player') drawPlayer(state, now);
      else drawWolf(w.ref, now);
    }
    drawFloaters(state);
    ctx.restore();
    drawNight(world, state, now);
    // Soft vignette so the frame reads like the mockup.
    const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.45, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();

    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(5, 8, 6, 0.55)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd27a';
      ctx.font = '800 84px system-ui, sans-serif';
      ctx.fillText('RIMBA', VIEW_W / 2, 210);
      ctx.fillStyle = '#f4f1e6';
      ctx.font = '600 22px system-ui, sans-serif';
      ctx.fillText('S U R V I V E   T H E   N I G H T', VIEW_W / 2, 248);
      ctx.font = '600 17px system-ui, sans-serif';
      ctx.fillStyle = '#d8e6d0';
      ctx.fillText('Kumpulkan kayu, batu, dan beri di siang hari. Bangun api unggun dan', VIEW_W / 2, 310);
      ctx.fillText('tempat berlindung sebelum gelap — serigala berburu di malam hari.', VIEW_W / 2, 336);
      ctx.fillStyle = '#ffd27a';
      ctx.font = '700 19px system-ui, sans-serif';
      const pulse = 0.75 + 0.25 * Math.sin(now * 3);
      ctx.globalAlpha = pulse;
      ctx.fillText('Klik atau tekan Spasi untuk mulai', VIEW_W / 2, 400);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#cfd6dd';
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.fillText('WASD / panah gerak · E kumpulkan · Klik / Spasi kapak · 1 api · 2 shelter · 3 makan · Shift lari · F tidur · P jeda', VIEW_W / 2, 448);
      if (best > 0) {
        ctx.fillStyle = '#8fd694';
        ctx.fillText(`Rekor: bertahan ${best} hari`, VIEW_W / 2, 480);
      }
      ctx.textAlign = 'left';
    } else if (screen === SCREEN_PAUSED) {
      overlayPanel('JEDA', ['Istirahat sejenak — hutan menunggu.', 'Tekan P atau klik untuk lanjut.'], '#ffd27a');
    } else if (screen === SCREEN_OVER) {
      overlayPanel('MALAM TERAKHIR', [
        `Kamu bertahan ${Math.max(0, state.day - 1)} hari di Rimba.`,
        `Skor: ${state.score}  ·  Serigala dikalahkan: ${state.kills}  ·  Terkumpul: ${state.gathered}`,
        'Tekan R atau klik untuk mencoba lagi.',
      ], '#e5484d');
    } else {
      drawHUD(world, state, now);
    }
  }

  return { draw, cameraFor };
}
