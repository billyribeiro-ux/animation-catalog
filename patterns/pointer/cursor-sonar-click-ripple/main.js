/**
 * Sonar ping. Each pointer down plants a ping that emits RINGS concentric circles; every
 * ring expands on an ease-out curve while its opacity decays, so the burst reads as a sound
 * wave losing energy. A survey vessel drifts through the depth contours in the background.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RING_LIFE = 2.8; // seconds one ring travels before it dies
const RING_GAP = 0.18; // seconds between the rings of one ping
const RINGS = 4; // rings emitted per ping
const VESSEL_SPEED = 26; // ambient drift speed of the survey vessel, px/s
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const depthsEl = document.querySelector('[data-depths]');
const pingEl = document.querySelector('[data-ping]');
const returnsEl = document.querySelector('[data-returns]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let maxR = 100;
let bgGrad = null;
let contours = [];
let speckles = [];
const pings = [];
const vessel = { x: 0, y: 0, a: 0.7, trail: [] };
let pingCount = 0;
let returns = 0;
let lastTrail = 0;
let lastT = 0;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  maxR = Math.hypot(W, H) * 0.45;
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#0a1a26');
  bgGrad.addColorStop(0.7, '#07131d');
  bgGrad.addColorStop(1, '#050d14');

  let seed = 11;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  contours = [];
  speckles = [];
  [[18, 0.2], [36, 0.37], [58, 0.54], [84, 0.71], [114, 0.88]].forEach(([d, f], k) => {
    const base = H * f;
    const pts = [];
    for (let x = -24; x <= W + 24; x += 26) {
      pts.push([x, base + Math.sin(x * 0.0042 + k * 1.9) * 30 + Math.sin(x * 0.011 + k * 3.3) * 13]);
    }
    contours.push({ d, pts, base });
    const n = 14 + k * 7;
    for (let i = 0; i < n; i++) {
      const px = rand() * W;
      const py = base + Math.sin(px * 0.0042 + k * 1.9) * 30 + Math.sin(px * 0.011 + k * 3.3) * 13 + (rand() - 0.5) * 52;
      if (py > 8 && py < H - 8) speckles.push({ x: px, y: py, r: 0.8 + rand() * 1.7 });
    }
  });
  depthsEl.textContent = '';
  contours.forEach((c) => {
    const el = document.createElement('span');
    el.textContent = `−${c.d} m`;
    el.style.top = `${((c.base / H) * 100).toFixed(1)}%`;
    depthsEl.appendChild(el);
  });
  vessel.x = W * 0.24;
  vessel.y = H * 0.32;
  vessel.trail.length = 0;
}

function ease(p) {
  return 1 - (1 - p) ** 2;
}

function render(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, Math.max(0.001, t - lastT));
  lastT = t;

  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // graticule and range rings around the array centre
  ctx.strokeStyle = 'rgba(148, 203, 220, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 38; gx < W; gx += 76) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
  }
  for (let gy = 38; gy < H; gy += 76) {
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
  }
  ctx.stroke();
  const cx = W / 2;
  const cy = H / 2;
  ctx.strokeStyle = 'rgba(148, 203, 220, 0.07)';
  ctx.setLineDash([3, 8]);
  for (const r of [110, 230, 350]) {
    if (r < maxR) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy);
  ctx.lineTo(cx + 8, cy);
  ctx.moveTo(cx, cy - 8);
  ctx.lineTo(cx, cy + 8);
  ctx.stroke();

  // depth contours and seabed returns
  ctx.strokeStyle = 'rgba(127, 190, 205, 0.22)';
  ctx.lineWidth = 1.2;
  contours.forEach((c) => {
    ctx.beginPath();
    c.pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.stroke();
  });
  ctx.fillStyle = 'rgba(158, 216, 228, 0.5)';
  speckles.forEach((sp) => {
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
    ctx.fill();
  });

  // survey vessel and its dotted wake
  vessel.a += Math.sin(t * 0.21) * 0.004;
  vessel.x += Math.cos(vessel.a) * VESSEL_SPEED * dt;
  vessel.y += Math.sin(vessel.a) * VESSEL_SPEED * dt * 0.6;
  if (vessel.x < W * 0.08 || vessel.x > W * 0.92) vessel.a = Math.PI - vessel.a;
  if (vessel.y < H * 0.12 || vessel.y > H * 0.9) vessel.a = -vessel.a;
  if (t - lastTrail > 0.12) {
    vessel.trail.push([vessel.x, vessel.y, t]);
    lastTrail = t;
    if (vessel.trail.length > 26) vessel.trail.shift();
  }
  vessel.trail.forEach(([px, py, pt]) => {
    const a = Math.max(0, 1 - (t - pt) / 3) * 0.3;
    ctx.fillStyle = `rgba(159, 222, 235, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, 1.4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.save();
  ctx.translate(vessel.x, vessel.y);
  ctx.rotate(vessel.a);
  ctx.fillStyle = 'rgba(216, 240, 247, 0.9)';
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, 5);
  ctx.lineTo(-6, -5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // pings: concentric rings, each expanding on an ease-out while its opacity decays
  for (let i = pings.length - 1; i >= 0; i--) {
    const p = pings[i];
    const age = t - p.t;
    if (age > RING_LIFE + RINGS * RING_GAP + 0.4) {
      pings.splice(i, 1);
      continue;
    }
    for (let r = 0; r < RINGS; r++) {
      const a0 = age - r * RING_GAP;
      const pr = a0 / RING_LIFE;
      if (pr <= 0 || pr >= 1) continue;
      const rad = maxR * ease(pr);
      const alpha = (1 - pr) ** 1.15 * (r === 0 ? 0.95 : 0.55);
      ctx.strokeStyle = `rgba(178, 232, 244, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 3.2 - 1.6 * pr;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    const pf = age / 0.6;
    if (pf < 1) {
      ctx.fillStyle = `rgba(224, 246, 252, ${(0.6 * (1 - pf)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4 + 22 * (1 - pf), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

stage.addEventListener('pointerdown', (e) => {
  pings.push({ x: e.clientX, y: e.clientY, t: lastT });
  pingCount += 1;
  returns += 8 + Math.floor(Math.random() * 26);
  pingEl.textContent = String(pingCount).padStart(3, '0');
  returnsEl.textContent = String(returns);
});

new ResizeObserver(layout).observe(stage);
layout();
requestAnimationFrame(frame);
