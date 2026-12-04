/**
 * Ink blot stamp. Each pointer down presses an organic silhouette into the sheet: a lobed
 * blob drawn from a randomized radial function, with satellite droplets. The blot bleeds
 * through a soft halo while wet, carries a specular sheen that dies in about a second,
 * dries from indigo to matte grey, and finally fades off the paper.
 */

// --- Tunables ---------------------------------------------------------------------------------
const R_MIN = 24; // smallest blot radius, px
const R_MAX = 54; // largest blot radius, px
const DRY = 2.6; // seconds to dry from wet indigo to matte grey
const HOLD = 3.2; // seconds a dried blot holds before fading
const LIFE = 5.4; // full blot lifetime, seconds
const MAX_BLOTS = 9; // impressions kept on the sheet at once
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const rand = Math.random;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
const blots = [];
let count = 0;
let lastT = 0;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function makeLobes(kmax, ampMin, ampMax) {
  const lobes = [];
  for (let k = 2; k <= kmax; k++) {
    lobes.push({ k, a: ampMin + rand() * (ampMax - ampMin), p: rand() * Math.PI * 2 });
  }
  return lobes;
}

function makeBlot(x, y, t0) {
  const R = R_MIN + rand() * (R_MAX - R_MIN);
  const sats = [];
  const n = 3 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = R * (1.25 + rand() * 0.9);
    sats.push({ dx: Math.cos(ang) * dist, dy: Math.sin(ang) * dist, r: R * (0.07 + rand() * 0.1), lobes: makeLobes(3, 0.1, 0.2) });
  }
  return { x, y, R, t0, lobes: makeLobes(6, 0.05, 0.13), sats };
}

function blobPath(x, y, R, lobes, scale = 1) {
  const STEPS = 52;
  ctx.beginPath();
  for (let i = 0; i <= STEPS; i++) {
    const th = (i / STEPS) * Math.PI * 2;
    let r = R * scale;
    for (const L of lobes) r += R * L.a * Math.sin(L.k * th + L.p);
    const px = x + Math.cos(th) * r;
    const py = y + Math.sin(th) * r;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

function drawBlot(b, t) {
  const age = t - b.t0;
  if (age < 0 || age > LIFE) return;
  const wet = Math.max(0, 1 - age / 1.1);
  const dry = Math.min(1, age / DRY);
  const fade = Math.max(0, (age - HOLD) / (LIFE - HOLD));
  const al = 1 - fade;
  if (al <= 0) return;
  const cr = Math.round(34 + 64 * dry);
  const cg = Math.round(31 + 61 * dry);
  const cb = Math.round(68 + 52 * dry);
  // bleed halo, strongest while wet, absorbed once dry
  blobPath(b.x, b.y, b.R, b.lobes, 1.05 + 0.09 * wet);
  ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${(0.2 * (1 - dry) * al).toFixed(3)})`;
  ctx.fill();
  // body
  blobPath(b.x, b.y, b.R, b.lobes, 1);
  ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${(0.94 * al).toFixed(3)})`;
  ctx.fill();
  // wet sheen
  if (wet > 0) {
    ctx.beginPath();
    ctx.ellipse(b.x - b.R * 0.3, b.y - b.R * 0.32, b.R * 0.2, b.R * 0.12, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.35 * wet * al).toFixed(3)})`;
    ctx.fill();
  }
  // satellite droplets share the lifecycle
  b.sats.forEach((s) => {
    blobPath(b.x + s.dx, b.y + s.dy, s.r, s.lobes, 1);
    ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${(0.85 * al).toFixed(3)})`;
    ctx.fill();
  });
}

function render(now) {
  const t = now / 1000;
  ctx.clearRect(0, 0, W, H);
  for (let i = blots.length - 1; i >= 0; i--) {
    if (t - blots[i].t0 > LIFE) blots.splice(i, 1);
  }
  blots.forEach((b) => drawBlot(b, t));
}

function frame(now) {
  render(now);
  lastT = now / 1000;
  requestAnimationFrame(frame);
}

window.addEventListener('pointerdown', (e) => {
  blots.push(makeBlot(e.clientX, e.clientY, lastT));
  if (blots.length > MAX_BLOTS) blots.shift();
  count += 1;
  countEl.textContent = `Impressions · ${String(count).padStart(2, '0')}`;
});

new ResizeObserver(layout).observe(stage);
layout();
blots.push(makeBlot(W * 0.2, H * 0.26, -3.3));
count = 1;
requestAnimationFrame(frame);
