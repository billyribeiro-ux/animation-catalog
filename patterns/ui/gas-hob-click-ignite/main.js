/**
 * Lighting a gas burner. A click turns the knob to the spark position: a blue shimmer
 * ring lights up around the base and blue sparks tick from the electrode under the
 * waiting pot, then the ring catches with an ignition flash into a steady blue flame
 * crown, a thermal glow builds under the cast-iron pot and steam rises off the lid.
 * Both fx canvases draw a pure function of the clock, so sparks, flames and steam
 * keep moving between captured frames. Sparks are drawn deep blue so they register
 * against the cream enamel.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPARK_FROM = 0.3; // seconds after the click when sparks start
const SPARK_TO = 1.5; // seconds after the click when sparks stop
const IGNITE_AT = 1.55; // seconds after the click when the ring catches
const FLAME_RISE = 0.55; // seconds the flame crown takes to fill in
const GLOW_RISE = 1.8; // seconds the thermal glow ramps in
const STEAM_AT = 1.8; // seconds after the click when steam starts
const STEAM_RISE = 1.4; // seconds steam ramps to full
const TICK_MS = 90; // milliseconds between spark ticks
const RING_R = 95; // flame ring radius in stage pixels
const TONGUES = 26; // flames around the ring
const ELECTRODE = [664, 382]; // ignition pin, below the pot's bottom edge
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const knob = document.querySelector('[data-knob]');
const disc = document.querySelector('.knob-disc');
const below = document.querySelector('.fx-below');
const above = document.querySelector('.fx-above');
const bctx = below.getContext('2d');
const actx = above.getContext('2d');

const fit = () => {
  const s = Math.max(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.transform = `translate(-50%, -50%) scale(${s})`;
};
window.addEventListener('resize', fit);
fit();

// Pre-rendered glow sprites (a gradient per frame would stall the compositor).
function makeSprite(inner, outer) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, inner);
  gr.addColorStop(1, outer);
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  return c;
}
const warmGlow = makeSprite('rgba(255, 118, 40, 0.6)', 'rgba(255, 118, 40, 0)');
const blueGlow = makeSprite('rgba(90, 160, 255, 0.5)', 'rgba(90, 160, 255, 0)');

const state = { spark: 0, flame: 0, glow: 0, steam: 0 };
const CX = 640;
const CY = 400;
let lit = false;
let flashAt = -10;
let lastTick = -10;
let sparks = [];

function ignite() {
  if (lit) return;
  lit = true;
  const tl = gsap.timeline();
  tl.to(disc, { rotation: 0, duration: 0.35, ease: 'power2.inOut' }, 0);
  tl.to(state, { spark: 1, duration: 0.12 }, SPARK_FROM);
  tl.to(state, { spark: 0, duration: 0.18 }, SPARK_TO);
  tl.call(() => {
    flashAt = performance.now() / 1000;
  }, null, IGNITE_AT);
  tl.to(state, { flame: 1, duration: FLAME_RISE, ease: 'power2.out' }, IGNITE_AT);
  tl.to(disc, { rotation: 40, duration: 0.4, ease: 'power2.inOut' }, IGNITE_AT + 0.05);
  tl.to(state, { glow: 1, duration: GLOW_RISE, ease: 'sine.out' }, IGNITE_AT + 0.35);
  tl.to(state, { steam: 1, duration: STEAM_RISE, ease: 'sine.out' }, STEAM_AT);
}
knob.addEventListener('click', ignite);
gsap.set(disc, { rotation: -40 });

function tongue(ctx, bx, by, ux, uy, px, py, len, w, color) {
  const tx = bx + ux * len;
  const ty = by + uy * len;
  ctx.beginPath();
  ctx.moveTo(bx + px * w, by + py * w);
  ctx.quadraticCurveTo(bx + ux * len * 0.45 + px * w * 0.6, by + uy * len * 0.45 + py * w * 0.6, tx, ty);
  ctx.quadraticCurveTo(bx + ux * len * 0.45 - px * w * 0.6, by + uy * len * 0.45 - py * w * 0.6, bx - px * w, by - py * w);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawBelow(t, dt) {
  bctx.clearRect(0, 0, 1280, 720);
  if (state.glow > 0.01) {
    bctx.globalAlpha = 0.85 * state.glow;
    bctx.drawImage(warmGlow, CX - 160, 220, 320, 320);
    bctx.globalAlpha = 0.3 * state.glow;
    bctx.drawImage(warmGlow, CX - 300, 100, 600, 600);
    bctx.globalAlpha = 1;
  }
  if (state.spark > 0.01) {
    // shimmer around the base ring so the whole ring reads as live
    bctx.strokeStyle = `rgba(60, 120, 250, ${0.4 * state.spark})`;
    bctx.lineWidth = 9;
    bctx.beginPath();
    bctx.arc(CX, CY, RING_R, 0, Math.PI * 2);
    bctx.stroke();
    // electrode flash on every tick
    const pulse = Math.max(0, 1 - (t - lastTick) / 0.09);
    if (pulse > 0) {
      bctx.globalAlpha = 0.9 * pulse * state.spark;
      bctx.drawImage(blueGlow, ELECTRODE[0] - 28, ELECTRODE[1] - 28, 56, 56);
      bctx.globalAlpha = 1;
    }
  }
  if (state.flame > 0.01) {
    bctx.globalCompositeOperation = 'lighter';
    bctx.globalAlpha = 0.75 * state.flame;
    bctx.drawImage(blueGlow, CX - 130, CY - 130, 260, 260);
    bctx.globalAlpha = 1;
    for (let i = 0; i < TONGUES; i++) {
      const a = (i / TONGUES) * Math.PI * 2;
      const bx = CX + Math.cos(a) * RING_R;
      const by = CY + Math.sin(a) * RING_R;
      const flick = 0.55 + 0.45 * Math.sin(t * 9 + i * 2.13) * Math.sin(t * 23 + i * 0.7);
      const len = (30 + 22 * flick) * state.flame;
      const w = 9 + 4 * flick;
      const dx = Math.cos(a);
      const dy = Math.sin(a) - 1.15;
      const mag = Math.hypot(dx, dy);
      const ux = dx / mag;
      const uy = dy / mag;
      const px = -uy;
      const py = ux;
      tongue(bctx, bx, by, ux, uy, px, py, len, w, `rgba(56, 120, 250, ${0.5 * state.flame})`);
      tongue(bctx, bx, by, ux, uy, px, py, len * 0.55, w * 0.42, `rgba(185, 230, 255, ${0.7 * state.flame})`);
    }
    bctx.globalCompositeOperation = 'source-over';
  }
  if (state.spark > 0.01 && t - lastTick > TICK_MS / 1000) {
    lastTick = t;
    for (let n = 0; n < 3; n++) {
      const a = Math.random() * Math.PI * 2;
      const va = Math.random() * Math.PI * 2;
      sparks.push({
        x: CX + Math.cos(a) * (RING_R - 8),
        y: CY + Math.sin(a) * (RING_R - 8),
        vx: Math.cos(va) * 70,
        vy: Math.sin(va) * 70 - 50,
        born: t,
      });
    }
    if (sparks.length > 18) sparks.splice(0, sparks.length - 18);
  }
  if (sparks.length) {
    bctx.globalCompositeOperation = 'lighter';
    for (const s of sparks) {
      const age = (t - s.born) / 0.16;
      if (age >= 1) continue;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      bctx.globalAlpha = (1 - age) * Math.max(state.spark, 0.3);
      bctx.strokeStyle = 'rgba(50, 100, 245, 0.95)';
      bctx.lineWidth = 3;
      bctx.beginPath();
      bctx.moveTo(s.x, s.y);
      bctx.lineTo(s.x - s.vx * 0.06, s.y - s.vy * 0.06);
      bctx.stroke();
      bctx.fillStyle = 'rgba(50, 100, 245, 0.95)';
      bctx.fillRect(s.x - 2.25, s.y - 2.25, 4.5, 4.5);
      bctx.fillStyle = 'rgba(235, 245, 255, 0.9)';
      bctx.fillRect(s.x - 1.25, s.y - 1.25, 2.5, 2.5);
    }
    sparks = sparks.filter((s) => t - s.born < 0.16);
    bctx.globalCompositeOperation = 'source-over';
    bctx.globalAlpha = 1;
  }
  const fa = t - flashAt;
  if (fa >= 0 && fa < 0.35) {
    const k = fa / 0.35;
    bctx.globalCompositeOperation = 'lighter';
    bctx.globalAlpha = (1 - k) * 0.8;
    bctx.strokeStyle = 'rgba(200, 235, 255, 0.9)';
    bctx.lineWidth = 6 * (1 - k) + 1;
    bctx.beginPath();
    bctx.arc(CX, CY, 40 + k * 110, 0, Math.PI * 2);
    bctx.stroke();
    bctx.globalCompositeOperation = 'source-over';
    bctx.globalAlpha = 1;
  }
}

function drawAbove(t) {
  actx.clearRect(0, 0, 1280, 720);
  if (state.steam < 0.02) return;
  actx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const x0 = 612 + k * 40;
    const sway = Math.sin(t * 1.4 + k * 2.1);
    actx.beginPath();
    let first = true;
    for (let yy = 210; yy >= 60; yy -= 25) {
      const rise = (210 - yy) / 150;
      const x = x0 + Math.sin(yy * 0.028 + t * 1.6 + k * 2.4) * (10 + 26 * rise) + sway * 6 * rise;
      if (first) {
        actx.moveTo(x, yy);
        first = false;
      } else {
        actx.lineTo(x, yy);
      }
    }
    const a = state.steam * (0.26 - k * 0.05);
    actx.strokeStyle = `rgba(245, 243, 238, ${a})`;
    actx.lineWidth = 16 - k * 3;
    actx.stroke();
    actx.strokeStyle = `rgba(255, 255, 255, ${a * 0.7})`;
    actx.lineWidth = 6;
    actx.stroke();
  }
}

let prev = performance.now() / 1000;
function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.05, t - prev);
  prev = t;
  drawBelow(t, dt);
  drawAbove(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
