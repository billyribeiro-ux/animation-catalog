/**
 * Pufferfish poke. The fish lerps after the pointer; a click pokes it into a sudden
 * sphere of erect spikes with a squeeze wheeze (motion arcs, mouth puffs, a falling
 * tone), then it deflates in damped wobbles back to a fish. Everything is drawn from the
 * time since the poke, so the fish rests as a fish between pokes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FISH_R = 148; // body radius at rest
const SPHERE_R = 232; // body radius when fully inflated
const POKE_T = 0.13; // seconds to reach the sudden sphere
const SETTLE_T = 0.3; // the overshoot settles by this time
const HOLD_END = 1.0; // the full sphere holds until here
const DEFLATE_END = 2.6; // fully deflated, wobbling done, by here
const WHEEZE_LIFE = 1.3; // seconds the squeeze arcs and puffs stay on screen
const POKE_LIFE = 0.85; // seconds the poke starburst lasts
const SPIKES = 26;
// ---------------------------------------------------------------------------------------------

const sea = document.querySelector('[data-sea]');
const canvas = sea.querySelector('canvas');
const ctx = canvas.getContext('2d');
const elStatus = document.querySelector('[data-status]');

let W = 0;
let H = 0;
let bgGrad = null;
const pos = { x: 0, y: 0 };
const target = { x: 0, y: 0 };
let swim = 0;
let tilt = 0;
let pokeAt = null;
let lastT = null;
const pokes = [];

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const SPOTS = [];
for (let i = 0; i < 12; i++) SPOTS.push([rnd() * Math.PI * 2, 0.2 + rnd() * 0.55, 0.05 + rnd() * 0.05]);
const SHAFTS = [
  [0.22, 150, 320],
  [0.45, 110, 260],
  [0.68, 170, 350],
];
const KELP = [];
for (let i = 0; i < 6; i++) KELP.push({ x: 0.06 + i * 0.17 + rnd() * 0.05, h: 0.16 + rnd() * 0.12, bend: rnd() * 60 - 30 });
const ROCKS = [
  [0.16, 60, 22],
  [0.52, 88, 30],
  [0.86, 64, 24],
];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const clamp01 = (v) => clamp(v, 0, 1);
const easeOut = (x) => 1 - (1 - clamp01(x)) ** 2;
const smooth = (x) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

function inflation(t) {
  if (t < 0) return 0;
  if (t < POKE_T) return 1.08 * easeOut(t / POKE_T);
  if (t < SETTLE_T) return 1.08 - 0.08 * smooth((t - POKE_T) / (SETTLE_T - POKE_T));
  if (t < HOLD_END) return 1;
  if (t < DEFLATE_END) {
    const u = (t - HOLD_END) / (DEFLATE_END - HOLD_END);
    const base = (1 - u) ** 1.35;
    const wob = Math.sin(u * Math.PI * 5) * (1 - u) * 0.14 * Math.min(1, u / 0.12);
    return clamp01(base + wob);
  }
  return 0;
}

function layout() {
  const box = sea.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(420, box.width);
  H = Math.max(320, box.height);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#13505d');
  bgGrad.addColorStop(0.5, '#0c3a48');
  bgGrad.addColorStop(1, '#082834');
  if (!pokeAt) {
    pos.x = W * 0.58;
    pos.y = H * 0.52;
    target.x = W * 0.58;
    target.y = H * 0.52;
  }
}

function drawBackground() {
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(190, 235, 235, 0.05)';
  SHAFTS.forEach(([fx, w1, w2]) => {
    const x = fx * W;
    ctx.beginPath();
    ctx.moveTo(x, -20);
    ctx.lineTo(x + w1, -20);
    ctx.lineTo(x + w2, H + 20);
    ctx.lineTo(x - w1 * 0.6, H + 20);
    ctx.closePath();
    ctx.fill();
  });
  // sea floor
  ctx.fillStyle = '#07222c';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.9);
  ctx.quadraticCurveTo(W * 0.18, H * 0.84, W * 0.4, H * 0.9);
  ctx.quadraticCurveTo(W * 0.62, H * 0.95, W * 0.8, H * 0.9);
  ctx.quadraticCurveTo(W * 0.92, H * 0.87, W, H * 0.91);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ROCKS.forEach(([fx, rw, rh]) => {
    ctx.fillStyle = '#0a2e38';
    ctx.beginPath();
    ctx.ellipse(fx * W, H * 0.93, rw, rh, 0, Math.PI, 0);
    ctx.fill();
  });
  ctx.lineCap = 'round';
  KELP.forEach((k) => {
    const x = k.x * W;
    ctx.strokeStyle = '#0d4038';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, H * 0.94);
    ctx.quadraticCurveTo(x + k.bend, H * (0.94 - k.h * 0.5), x + k.bend * 0.4, H * (0.94 - k.h));
    ctx.stroke();
  });
  ctx.lineCap = 'butt';
}

function drawFish(now, t, I, speed) {
  const r = FISH_R + (SPHERE_R - FISH_R) * I;
  const sx = 1.16 - 0.16 * I;
  const sy = 0.84 + 0.16 * I;
  const yBob = t > HOLD_END && t < DEFLATE_END ? Math.sin((t - HOLD_END) * 5) * 7 : 0;
  const sway = Math.sin(swim) * 0.22 * Math.min(1, speed / 120);

  ctx.save();
  ctx.translate(pos.x, pos.y + yBob);
  ctx.rotate(tilt);

  // tail
  const ts = 1 - 0.35 * I;
  ctx.save();
  ctx.translate(-r * sx * 0.8, 0);
  ctx.rotate(sway);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.quadraticCurveTo(-r * 0.5 * ts, -r * 0.42 * ts, -r * 0.62 * ts, -r * 0.34 * ts);
  ctx.quadraticCurveTo(-r * 0.42 * ts, 0, -r * 0.62 * ts, r * 0.34 * ts);
  ctx.quadraticCurveTo(-r * 0.5 * ts, r * 0.42 * ts, 6, 0);
  ctx.closePath();
  ctx.fillStyle = '#a5854e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 50, 25, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // spikes, rooted in the body outline
  const spk = 6 + 76 * Math.max(0, I - 0.08);
  for (let i = 0; i < SPIKES; i++) {
    const a = (i / SPIKES) * Math.PI * 2 + 0.12;
    const bx = Math.cos(a) * r * 0.9 * sx;
    const by = Math.sin(a) * r * 0.9 * sy;
    const tx = Math.cos(a) * (r * 0.9 + spk);
    const ty = Math.sin(a) * (r * 0.9 + spk);
    const px = -Math.sin(a) * r * 0.075;
    const py = Math.cos(a) * r * 0.075;
    ctx.beginPath();
    ctx.moveTo(bx + px, by + py);
    ctx.lineTo(tx, ty);
    ctx.lineTo(bx - px, by - py);
    ctx.closePath();
    ctx.fillStyle = '#5a442a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(tx, ty, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ecdcb2';
    ctx.fill();
  }

  // body
  ctx.beginPath();
  const STEPS = 48;
  for (let i = 0; i <= STEPS; i++) {
    const a = (i / STEPS) * Math.PI * 2;
    const rr = r * (1 + 0.05 * I * Math.sin(a * 7 + swim * 0.7) + 0.02 * Math.sin(a * 3 - swim * 1.1) + 0.02);
    const x = Math.cos(a) * rr * sx;
    const y = Math.sin(a) * rr * sy;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  const bg = ctx.createLinearGradient(0, -r, 0, r);
  bg.addColorStop(0, '#d3ab72');
  bg.addColorStop(0.55, '#c9a05f');
  bg.addColorStop(1, '#e8d3a0');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 50, 25, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // spots
  SPOTS.forEach(([a, d, sz]) => {
    const x = Math.cos(a) * r * d * sx;
    const y = Math.sin(a) * r * d * sy;
    ctx.beginPath();
    ctx.arc(x, y, r * sz * (1 + 0.4 * I), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(94, 66, 34, 0.75)';
    ctx.fill();
  });

  // fins, splaying outward as it inflates
  ctx.fillStyle = '#a5854e';
  ctx.beginPath();
  ctx.moveTo(-r * 0.05 * sx, -r * sy + 6);
  ctx.lineTo(-r * 0.18 * sx - I * 12, -r * sy - 26 - I * 18);
  ctx.lineTo(r * 0.14 * sx + I * 12, -r * sy - 8 - I * 12);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(r * 0.1 * sx, r * 0.34 * sy);
  ctx.rotate(0.7 + sway * 0.6 + I * 0.5);
  ctx.beginPath();
  ctx.ellipse(0, 0, 26 + I * 8, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // face
  const ex = r * sx * 0.5;
  const ey = -r * sy * 0.26;
  const er = 14 + 12 * I;
  ctx.beginPath();
  ctx.arc(ex, ey, er, 0, Math.PI * 2);
  ctx.fillStyle = '#f2ead8';
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 50, 25, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const ldx = target.x - pos.x;
  const ldy = target.y - pos.y;
  const llen = Math.max(1, Math.hypot(ldx, ldy));
  const px = ex + (ldx / llen) * er * 0.4;
  const py = ey + (ldy / llen) * er * 0.4;
  ctx.beginPath();
  ctx.arc(px, py, er * 0.45, 0, Math.PI * 2);
  ctx.fillStyle = '#2f2416';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px - er * 0.16, py - er * 0.16, er * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = '#f6f2e6';
  ctx.fill();

  const mx = r * sx * 0.92;
  const my = r * 0.08;
  if (I > 0.22) {
    ctx.beginPath();
    ctx.arc(mx * 0.96, my, 4 + 10 * I, 0, Math.PI * 2);
    ctx.fillStyle = '#4a331d';
    ctx.fill();
  } else {
    ctx.strokeStyle = '#4a331d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(mx * 0.9, my - 4, 10, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // wheeze: squeeze arcs and mouth puffs
  if (t > 0 && t < WHEEZE_LIFE) {
    const wa = 1 - t / WHEEZE_LIFE;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 16 + i * 5, a - 0.22, a + 0.22);
      ctx.strokeStyle = `rgba(235, 248, 248, ${0.65 * wa})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    for (let i = 0; i < 2; i++) {
      const cxp = mx * 0.9 + 18 + t * 46 + i * 16;
      const cyp = my - 30 - t * 30 - i * 12;
      ctx.beginPath();
      ctx.arc(cxp, cyp, Math.max(1, 9 - t * 5), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(235, 248, 248, ${0.4 * wa})`;
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPokes(now) {
  for (let i = pokes.length - 1; i >= 0; i--) {
    const ev = pokes[i];
    const age = now - ev.t;
    if (age > POKE_LIFE) {
      pokes.splice(i, 1);
      continue;
    }
    const a = 1 - age / POKE_LIFE;
    const r0 = 10 + age * 34;
    ctx.strokeStyle = `rgba(240, 250, 250, ${0.75 * a})`;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let k = 0; k < 7; k++) {
      const ang = (k / 7) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(ev.x + Math.cos(ang) * r0, ev.y + Math.sin(ang) * r0);
      ctx.lineTo(ev.x + Math.cos(ang) * (r0 + 16 * a + 4), ev.y + Math.sin(ang) * (r0 + 16 * a + 4));
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }
}

function updateStatus(t) {
  let s = 'DRIFTING';
  if (t >= 0 && t < HOLD_END) s = 'POKED · WHEEZE';
  else if (t >= HOLD_END && t < DEFLATE_END) s = 'DEFLATING';
  if (elStatus.textContent !== s) elStatus.textContent = s;
  elStatus.classList.toggle('alert', s !== 'DRIFTING');
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, now - (lastT ?? now));
  lastT = now;
  const t = pokeAt == null ? -1 : now - pokeAt;
  const I = inflation(t);

  const k = Math.min(1, dt * 3.2);
  const mvx = (target.x - pos.x) * k;
  const mvy = (target.y - pos.y) * k;
  pos.x += mvx;
  pos.y += mvy;
  const speed = Math.hypot(mvx, mvy) / Math.max(dt, 0.001);
  swim += dt * Math.min(9, speed * 0.05);
  tilt += (clamp(mvy * 0.02, -0.28, 0.28) - tilt) * Math.min(1, dt * 6);

  drawBackground();
  drawPokes(now);
  drawFish(now, t, I, speed);
  updateStatus(t);
  requestAnimationFrame(frame);
}

function wheezeSound() {
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    const ac = new Ctor();
    const o = ac.createOscillator();
    const g = ac.createGain();
    const f = ac.createBiquadFilter();
    const ct = ac.currentTime;
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(320, ct);
    o.frequency.exponentialRampToValueAtTime(70, ct + 0.6);
    f.type = 'lowpass';
    f.frequency.value = 900;
    g.gain.setValueAtTime(0.001, ct);
    g.gain.exponentialRampToValueAtTime(0.08, ct + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, ct + 0.9);
    o.connect(f);
    f.connect(g);
    g.connect(ac.destination);
    o.start();
    o.stop(ct + 1);
  } catch (err) {
    /* audio is a garnish; never let it break the page */
  }
}

sea.addEventListener('pointermove', (e) => {
  const b = sea.getBoundingClientRect();
  target.x = clamp(e.clientX - b.left, W * 0.5, W - 170);
  target.y = clamp(e.clientY - b.top, H * 0.42, H - 190);
});
sea.addEventListener('pointerdown', (e) => {
  const b = sea.getBoundingClientRect();
  pokes.push({ x: e.clientX - b.left, y: e.clientY - b.top, t: performance.now() / 1000 });
  pokeAt = performance.now() / 1000;
  wheezeSound();
});

new ResizeObserver(layout).observe(sea);
layout();
requestAnimationFrame(frame);
