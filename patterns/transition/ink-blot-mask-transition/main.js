/**
 * Ink blot mask transition.
 *
 * A multi-harmonic organic polar polygon clips the incoming view as it blooms outward from the
 * center of the viewport, while a synced 2D canvas paints feathered sumi-ink bleed edges and
 * satellite splatter droplets right along the expanding organic contour.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.05; // seconds for the ink blot to bloom across the full viewport
const VERTICES = 84; // polygon resolution along the organic ink-blot perimeter
const LOBE_AMP = 0.24; // strength of the organic ink-finger lobes relative to base radius
const DROPLET_COUNT = 26; // satellite ink droplets blooming ahead of the blot boundary
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const LABELS = ['Bloom to Indigo', 'Bloom to Washi'];
const INK_COLORS = ['#0d1017', '#e9e1d2']; // bleed rim matching incoming view

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = window.innerWidth;
let height = window.innerHeight;
let activeIndex = 0;
let busy = false;

// Deterministic harmonic lobes + satellite droplets so the ink blot reads organic yet repeatable
const HARMONICS = [
  { freq: 3, amp: 0.44, phase: 0.4 },
  { freq: 5, amp: 0.28, phase: 1.9 },
  { freq: 8, amp: 0.18, phase: 3.1 },
  { freq: 13, amp: 0.1, phase: 0.8 },
];

const DROPLETS = Array.from({ length: DROPLET_COUNT }, (_, i) => {
  const s = Math.sin((i + 1) * 12.9898) * 43758.5453;
  const f = s - Math.floor(s);
  const s2 = Math.sin((i + 7) * 78.233) * 43758.5453;
  const f2 = s2 - Math.floor(s2);
  return {
    angle: (i / DROPLET_COUNT) * Math.PI * 2 + (f - 0.5) * 0.24,
    lead: 1.04 + f * 0.16,
    size: 4 + f2 * 13,
    stretch: 1.15 + f * 0.55,
  };
});

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function organicFactor(theta, progress) {
  let wave = 0;
  for (const h of HARMONICS) {
    wave += h.amp * Math.sin(theta * h.freq + h.phase + progress * 1.4);
  }
  // Lobes are strongest mid-bloom and relax as the blot covers the full corners
  const envelope = Math.sin(Math.min(1, progress) * Math.PI);
  return 1 + wave * LOBE_AMP * (0.45 + 0.85 * envelope);
}

function drawBlot(incoming, progress, rimColor) {
  const cx = width * 0.5;
  const cy = height * 0.5;
  const maxR = Math.hypot(cx, cy) * 1.28;
  const baseR = progress * maxR;

  const points = [];
  for (let i = 0; i < VERTICES; i++) {
    const theta = (i / VERTICES) * Math.PI * 2;
    const r = baseR * organicFactor(theta, progress);
    points.push({ x: cx + Math.cos(theta) * r, y: cy + Math.sin(theta) * r });
  }

  incoming.style.clipPath = `polygon(${points
    .map((p) => `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`)
    .join(', ')})`;

  ctx.clearRect(0, 0, width, height);
  if (progress <= 0.01 || progress >= 0.99) return;

  const edgeAlpha = Math.sin(progress * Math.PI);

  // Outer feathered ink bleed ring hugging the expanding polygon perimeter
  ctx.save();
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.strokeStyle = rimColor;
  ctx.globalAlpha = 0.82 * edgeAlpha;
  ctx.lineWidth = 18 + 26 * edgeAlpha;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Inner sharp wet-ink rim
  ctx.globalAlpha = 0.45 * edgeAlpha;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Satellite organic ink droplets racing just ahead of the blooming contour
  ctx.fillStyle = rimColor;
  for (const drop of DROPLETS) {
    const r = baseR * organicFactor(drop.angle, progress) * drop.lead;
    const dx = cx + Math.cos(drop.angle) * r;
    const dy = cy + Math.sin(drop.angle) * r;
    const radius = drop.size * (0.4 + 0.8 * edgeAlpha);
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(drop.angle);
    ctx.globalAlpha = 0.88 * edgeAlpha;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * drop.stretch, radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function bloomTransition() {
  if (busy) return;
  busy = true;

  const nextIndex = (activeIndex + 1) % views.length;
  const outgoing = views[activeIndex];
  const incoming = views[nextIndex];
  const rimColor = INK_COLORS[nextIndex];

  outgoing.classList.add('is-base');
  outgoing.classList.remove('is-blooming');
  incoming.classList.remove('is-base');
  incoming.classList.add('is-blooming');

  const state = { progress: 0 };
  drawBlot(incoming, 0, rimColor);

  gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      drawBlot(incoming, state.progress, rimColor);
    },
    onComplete() {
      ctx.clearRect(0, 0, width, height);
      incoming.classList.remove('is-blooming');
      incoming.classList.add('is-base');
      outgoing.classList.remove('is-base');
      incoming.style.clipPath = 'none';
      outgoing.style.clipPath = 'polygon(50% 50%, 50% 50%, 50% 50%)';
      activeIndex = nextIndex;
      label.textContent = LABELS[activeIndex];
      busy = false;
    },
  });
}

window.addEventListener('resize', resize);
trigger.addEventListener('click', bloomTransition);
resize();
views[1].style.clipPath = 'polygon(50% 50%, 50% 50%, 50% 50%)';
