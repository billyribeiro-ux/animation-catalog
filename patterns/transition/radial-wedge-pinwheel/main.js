/**
 * Radial wedge pinwheel: eight pie wedges of the incoming scene rotate around the viewport
 * center and expand radially in a lagged, swirling sequence until they cover the screen and
 * the incoming view takes over.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.25; // total seconds for the pinwheel sweep and settle
const WEDGES = 8; // pie wedges around the center
const WEDGE_OVERLAP = 2.5; // degrees each sector overlaps its neighbour at full open
const WEDGE_LAG = 0.024; // progress delay between adjacent wedges expanding
const SWEEP = 140; // degrees the whole pinwheel rotates during the transition
const BUFFER_W = 640; // internal canvas width, CSS-scaled up
const BUFFER_H = 360;
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const topbar = document.querySelector('[data-topbar]');
const stageLabel = document.querySelector('[data-stage-label]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const META = [
  { dark: false, bg: '#f3e7d3', stage: 'Stage A · Sunlit Court', label: 'Fan to Act II' },
  { dark: true, bg: '#14121f', stage: 'Stage B · Neon Dusk', label: 'Fan back to Act I' },
];

const SOURCES = ['/assets/abstract-03.jpg', '/assets/abstract-04.jpg'];
const textures = [null, null];
let active = 0;
let busy = false;
let bw = BUFFER_W;
let bh = BUFFER_H;

function buildTexture(src) {
  const c = document.createElement('canvas');
  c.width = BUFFER_W;
  c.height = BUFFER_H;
  const img = new Image();
  img.onload = () => {
    const g = c.getContext('2d');
    const scale = Math.max(BUFFER_W / img.naturalWidth, BUFFER_H / img.naturalHeight);
    g.drawImage(img, (BUFFER_W - img.naturalWidth * scale) / 2, (BUFFER_H - img.naturalHeight * scale) / 2, img.naturalWidth * scale, img.naturalHeight * scale);
  };
  img.src = src;
  return c;
}
textures[0] = buildTexture(SOURCES[0]);
textures[1] = buildTexture(SOURCES[1]);

function resize() {
  bw = Math.max(2, Math.round(window.innerWidth / 2));
  bh = Math.max(2, Math.round(window.innerHeight / 2));
  canvas.width = bw;
  canvas.height = bh;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const outCubic = (t) => 1 - Math.pow(1 - t, 3);

function drawFrame(p) {
  const incoming = textures[1 - active];
  const outgoing = textures[active];
  const cx = bw / 2;
  const cy = bh / 2;
  const maxR = Math.hypot(bw / 2, bh / 2) + 12;

  ctx.clearRect(0, 0, bw, bh);
  if (outgoing) ctx.drawImage(outgoing, 0, 0, bw, bh);
  if (!incoming) return;

  const smoothP = p * p * (3 - 2 * p);
  const swirl = (SWEEP * Math.PI / 180) * smoothP;
  const sector = (Math.PI * 2) / WEDGES;
  const overlapRad = (WEDGE_OVERLAP * Math.PI) / 180;
  const span = 1 - (WEDGES - 1) * WEDGE_LAG;

  for (let i = 0; i < WEDGES; i++) {
    const local = clamp01((p - i * WEDGE_LAG) / Math.max(0.2, span));
    if (local <= 0) continue;
    const ease = local * local * (3 - 2 * local);
    const radius = maxR * (0.28 + 0.72 * outCubic(clamp01(local * 1.35)));
    const sweepAngle = (sector + overlapRad) * ease;
    const start = swirl + i * sector;
    const end = start + sweepAngle;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, start, end);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(incoming, 0, 0, bw, bh);
    ctx.restore();

    // Luminous radial spoke along each wedge's leading edge.
    if (ease > 0.02 && ease < 0.98) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(end) * radius, cy + Math.sin(end) * radius);
      ctx.strokeStyle = 'rgba(255, 245, 228, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Subtle center iris hub while the pinwheel is in motion.
  const hubAlpha = Math.sin(p * Math.PI);
  if (hubAlpha > 0.04) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 8 + 14 * hubAlpha, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 245, 228, ${hubAlpha * 0.75})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

function runPinwheel() {
  if (busy) return;
  busy = true;
  const from = active;
  const to = 1 - active;
  const nextCopy = views[to].querySelector('[data-copy]');
  const prevCopy = views[from].querySelector('[data-copy]');
  const state = { p: 0 };
  let swapped = false;

  gsap.set(canvas, { opacity: 1 });
  gsap.set(prevCopy, { opacity: 1 });

  gsap.to(state, {
    p: 1,
    duration: DURATION,
    ease: 'power1.inOut',
    onUpdate() {
      const p = state.p;
      drawFrame(p);
      if (!swapped && p >= 0.82) {
        swapped = true;
        views[from].classList.remove('is-active');
        views[to].classList.add('is-active');
        document.documentElement.style.background = META[to].bg;
        document.body.style.background = META[to].bg;
        topbar.classList.toggle('is-dark', META[to].dark);
        trigger.classList.toggle('is-dark', META[to].dark);
        stageLabel.textContent = META[to].stage;
        triggerLabel.textContent = META[to].label;
        gsap.set(nextCopy, { opacity: 0, y: 22 });
      }
      if (swapped) {
        gsap.set(canvas, { opacity: clamp01((0.97 - p) / 0.15) });
        gsap.set(nextCopy, { opacity: clamp01((p - 0.84) / 0.16), y: 22 * (1 - clamp01((p - 0.84) / 0.16)) });
      }
    },
    onComplete() {
      active = to;
      busy = false;
      gsap.set(canvas, { opacity: 0 });
      gsap.set(nextCopy, { clearProps: 'opacity,transform' });
      gsap.set(prevCopy, { clearProps: 'opacity' });
    },
  });
}

trigger.addEventListener('click', runPinwheel);
