/**
 * Ink splatter canvas mask: deterministic organic harmonic blobs and satellite droplets bloom
 * outward on a 2D canvas to wash over the outgoing view in sumi ink, swap views at the
 * midpoint, and carve expanding destination-out splatters through the veil to reveal the next view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.15; // total seconds for ink bloom-in, view swap, and reveal
const BLOB_COUNT = 12; // primary organic ink blooms across the viewport
const DROPLET_COUNT = 48; // smaller satellite ink splatter droplets
const LOBES = 52; // angular samples per organic ink polygon
const INK_COLOR = '#12141b'; // core sumi ink color
const RIM_COLOR = '#c2512c'; // warm pigment bleed halo around expanding ink edges
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const status = document.querySelector('[data-status]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = window.innerWidth;
let height = window.innerHeight;
let diag = Math.hypot(width, height);

// Deterministic PRNG so splatter geometry is reproducible across resizes and sessions.
let seed = 419;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const blobs = Array.from({ length: BLOB_COUNT }, (_, i) => ({
  nx: i === 0 ? 0.48 : 0.1 + rand() * 0.8,
  ny: i === 0 ? 0.5 : 0.12 + rand() * 0.76,
  delay: i === 0 ? 0 : 0.08 + rand() * 0.34,
  scale: i === 0 ? 0.44 : 0.24 + rand() * 0.22,
  p1: rand() * Math.PI * 2,
  p2: rand() * Math.PI * 2,
  p3: rand() * Math.PI * 2,
  a1: 0.13 + rand() * 0.12,
  a2: 0.08 + rand() * 0.09,
  a3: 0.04 + rand() * 0.05,
}));

const droplets = Array.from({ length: DROPLET_COUNT }, () => {
  const angle = rand() * Math.PI * 2;
  const dist = 0.08 + rand() * 0.52;
  return {
    angle,
    dist,
    delay: rand() * 0.36,
    radius: 7 + rand() * 24,
    stretch: 1.1 + rand() * 0.85,
  };
});

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  diag = Math.hypot(width, height);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function traceOrganicBlob(cx, cy, radius, b) {
  if (radius <= 0.5) return;
  ctx.beginPath();
  for (let i = 0; i <= LOBES; i++) {
    const t = (i / LOBES) * Math.PI * 2;
    const wobble =
      1 +
      b.a1 * Math.cos(3 * t + b.p1) +
      b.a2 * Math.cos(5 * t + b.p2) +
      b.a3 * Math.cos(8 * t + b.p3);
    const r = radius * wobble;
    const x = cx + Math.cos(t) * r;
    const y = cy + Math.sin(t) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawBloomSet(progress, fillStyle, radiusBoost = 0, power = 1.65) {
  ctx.fillStyle = fillStyle;
  for (let i = 0; i < blobs.length; i++) {
    const b = blobs[i];
    const local = Math.max(0, Math.min(1, (progress - b.delay) / (1 - b.delay)));
    if (local <= 0) continue;
    const eased = local ** power;
    const r = eased * diag * b.scale + radiusBoost;
    traceOrganicBlob(b.nx * width, b.ny * height, r, b);
    ctx.fill();
  }
  for (let i = 0; i < droplets.length; i++) {
    const d = droplets[i];
    const local = Math.max(0, Math.min(1, (progress - d.delay) / (1 - d.delay)));
    if (local <= 0) continue;
    const eased = local ** (power * 0.85);
    const reach = d.dist * diag * (0.22 + 0.78 * eased);
    const x = width * 0.5 + Math.cos(d.angle) * reach;
    const y = height * 0.5 + Math.sin(d.angle) * reach;
    const r = d.radius * eased + radiusBoost * 0.25;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(d.angle);
    ctx.scale(d.stretch, 1 / Math.sqrt(d.stretch));
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0.5, r), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

const anim = { t: 0 };
let current = 0;
let swapped = false;
let tween = null;

function renderInk() {
  const t = anim.t;
  ctx.clearRect(0, 0, width, height);
  if (t <= 0.001 || t >= 0.999) return;

  if (t < 0.52) {
    // Phase 1: organic ink splatters bloom gradually across the outgoing view.
    const p = t / 0.52;
    ctx.globalCompositeOperation = 'source-over';
    drawBloomSet(p, RIM_COLOR, 16 * (1 - p * 0.4), 1.65);
    drawBloomSet(p, INK_COLOR, 0, 1.65);
    // Briefly seal corners only at the very end of phase 1.
    if (p > 0.92) {
      ctx.globalAlpha = (p - 0.92) / 0.08;
      ctx.fillStyle = INK_COLOR;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }
  } else {
    // Phase 2: full ink veil carved rapidly by expanding destination-out organic splatters.
    const p = (t - 0.52) / 0.48;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = INK_COLOR;
    ctx.fillRect(0, 0, width, height);

    ctx.globalCompositeOperation = 'source-atop';
    drawBloomSet(p, RIM_COLOR, 20 * (1 - p * 0.5), 0.72);

    ctx.globalCompositeOperation = 'destination-out';
    drawBloomSet(p, '#000', 0, 0.72);
    ctx.globalCompositeOperation = 'source-over';
  }
}

function setActiveView(index) {
  views.forEach((v, i) => v.classList.toggle('is-active', i === index));
  label.textContent = index === 0 ? 'Wash to Folio B' : 'Wash to Folio A';
  status.textContent = index === 0 ? '01 / 02' : '02 / 02';
}

function triggerTransition() {
  const next = current === 0 ? 1 : 0;
  if (tween) tween.kill();
  anim.t = 0;
  swapped = false;

  tween = gsap.to(anim, {
    t: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      if (!swapped && anim.t >= 0.52) {
        swapped = true;
        current = next;
        setActiveView(current);
      }
      renderInk();
    },
    onComplete() {
      ctx.clearRect(0, 0, width, height);
    },
  });
}

trigger.addEventListener('click', triggerTransition);
window.addEventListener('resize', () => {
  resize();
  renderInk();
});
resize();
