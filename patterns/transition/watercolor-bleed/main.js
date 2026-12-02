/**
 * Watercolor bleed transition.
 *
 * The incoming view expands through a fast vector polygon clip-path shaped by multi-harmonic
 * organic paper-fiber lobes while a companion 2D canvas paints layered translucent pigment
 * glazes, satellite watercolor blooms, a concentrated dark capillary backrun rim and fine ink
 * splatters ahead of the advancing wet boundary.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.25; // seconds for the watercolor bleed to saturate the viewport
const EDGE_ROUGHNESS = 0.28; // amplitude of organic paper-fiber lobes around the bloom
const WASH_LAYERS = 5; // translucent outer pigment glaze rings painted ahead of the edge
const SPLATTER_COUNT = 120; // delicate wet pigment droplets bleeding into the dry paper
const ORIGIN = { x: 0.56, y: 0.48 }; // normalized focal drop origin of the primary bleed
const SATELLITES = [
  { x: 0.34, y: 0.36, delay: 0.14, scale: 0.34, seed: 3.1 },
  { x: 0.76, y: 0.28, delay: 0.18, scale: 0.3, seed: 6.4 },
  { x: 0.28, y: 0.72, delay: 0.22, scale: 0.32, seed: 9.7 },
  { x: 0.74, y: 0.74, delay: 0.2, scale: 0.31, seed: 12.2 },
];
const PALETTES = [
  {
    fill: 'rgba(214, 168, 126, 0.22)',
    wash: 'rgba(182, 114, 68, 0.24)',
    mid: 'rgba(154, 80, 42, 0.38)',
    rim: 'rgba(116, 48, 20, 0.82)',
    drop: 'rgba(142, 72, 36, 0.52)',
  },
  {
    fill: 'rgba(26, 62, 102, 0.24)',
    wash: 'rgba(34, 82, 132, 0.26)',
    mid: 'rgba(18, 52, 92, 0.42)',
    rim: 'rgba(10, 26, 48, 0.86)',
    drop: 'rgba(24, 68, 114, 0.56)',
  },
];
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const topbar = document.querySelector('[data-topbar]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const LABELS = ['Bleed to Study II', 'Bleed to Study I'];
const VERTS = 84;

let width = window.innerWidth;
let height = window.innerHeight;
let current = 0;
let outIndex = 0;
let inIndex = 1;
let animating = false;
let startTime = 0;

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function makeHarmonics(seedBase) {
  const list = [];
  for (let k = 2; k <= 13; k++) {
    const amp = (EDGE_ROUGHNESS / Math.pow(k * 0.5, 0.82)) * (0.5 + hash(seedBase * 43 + k * 17) * 0.95);
    const phase = hash(seedBase * 71 + k * 29) * Math.PI * 2;
    list.push({ k, amp, phase });
  }
  return list;
}

const mainHarmonics = makeHarmonics(1.7);
const satelliteProfiles = SATELLITES.map((sat) => ({ ...sat, harmonics: makeHarmonics(sat.seed) }));

const splatters = Array.from({ length: SPLATTER_COUNT }, (_, i) => ({
  ang: hash(i * 19.3 + 4.1) * Math.PI * 2,
  lead: 1.03 + hash(i * 37.7 + 9.2) * 0.34,
  rx: 2.5 + hash(i * 61.1 + 2.5) * 11,
  ry: 2 + hash(i * 83.4 + 5.1) * 7.5,
  rot: hash(i * 11.7) * Math.PI * 2,
}));

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function sampleBlob(cx, cy, radius, harmonics, phaseShift, aspect = 1.18) {
  const pts = [];
  for (let i = 0; i < VERTS; i++) {
    const theta = (i / VERTS) * Math.PI * 2;
    let mod = 1;
    for (let h = 0; h < harmonics.length; h++) {
      const { k, amp, phase } = harmonics[h];
      mod += Math.sin(k * theta + phase + phaseShift * (h % 2 === 0 ? 1 : -0.65)) * amp;
    }
    const r = Math.max(0, radius * mod);
    pts.push([cx + Math.cos(theta) * r * aspect, cy + Math.sin(theta) * r]);
  }
  return pts;
}

function traceBlob(pts) {
  const n = pts.length;
  const last = pts[n - 1];
  ctx.beginPath();
  ctx.moveTo((last[0] + pts[0][0]) * 0.5, (last[1] + pts[0][1]) * 0.5);
  for (let i = 0; i < n; i++) {
    const p0 = pts[i];
    const p1 = pts[(i + 1) % n];
    ctx.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5);
  }
  ctx.closePath();
}

function finishTransition() {
  const outgoing = views[outIndex];
  const incoming = views[inIndex];
  outgoing.classList.remove('is-active');
  incoming.classList.remove('is-bleeding');
  incoming.classList.add('is-active');
  incoming.style.clipPath = '';
  ctx.clearRect(0, 0, width, height);
  current = inIndex;
  animating = false;
}

function renderFrame(now) {
  if (!animating) return;
  const elapsed = (now - startTime) / 1000;
  const progress = Math.min(1, Math.max(0, elapsed / DURATION));

  const cx = ORIGIN.x * width;
  const cy = ORIGIN.y * height;
  const maxRadius = Math.hypot(width * 0.65, height * 0.65) * 1.15;
  const growth = Math.pow(Math.min(1, progress / 0.9), 1.48);
  const radius = growth * maxRadius;
  const phaseShift = progress * 0.65;

  const incoming = views[inIndex];
  const mainPts = sampleBlob(cx, cy, radius, mainHarmonics, phaseShift, 1.16);
  const poly = mainPts.map(([px, py]) => `${px.toFixed(1)}px ${py.toFixed(1)}px`).join(', ');
  incoming.style.clipPath = `polygon(${poly})`;

  ctx.clearRect(0, 0, width, height);
  const palette = PALETTES[inIndex];
  const rimFade = progress < 0.74 ? 1 : Math.max(0, 1 - (progress - 0.74) / 0.22);

  if (radius > 2 && rimFade > 0.01) {
    const entry = Math.min(1, progress / 0.12);
    const alpha = entry * rimFade;

    // Translucent satellite watercolor blooms bleeding organically ahead of the main puddle.
    satelliteProfiles.forEach((sat) => {
      const loc = Math.min(1, Math.max(0, (progress - sat.delay) / 0.65));
      if (loc <= 0) return;
      const sr = Math.pow(loc, 1.25) * maxRadius * sat.scale;
      const sx = sat.x * width;
      const sy = sat.y * height;
      const sPts = sampleBlob(sx, sy, sr, sat.harmonics, phaseShift * 1.2, 1.1);
      traceBlob(sPts);
      ctx.fillStyle = palette.fill;
      ctx.globalAlpha = alpha * Math.min(1, loc * 2) * 0.85;
      ctx.fill();
      ctx.strokeStyle = palette.mid;
      ctx.lineWidth = 4;
      ctx.globalAlpha = alpha * 0.55;
      ctx.stroke();
    });

    // Multi-layered translucent outer watercolor wash halos bleeding into dry paper fibers.
    for (let layer = WASH_LAYERS; layer >= 1; layer--) {
      const expand = radius + layer * 22;
      const pts = sampleBlob(cx, cy, expand, mainHarmonics, phaseShift + layer * 0.22, 1.16);
      traceBlob(pts);
      ctx.strokeStyle = layer > 2 ? palette.wash : palette.mid;
      ctx.lineWidth = 26 + layer * 12;
      ctx.globalAlpha = alpha * (0.34 + (WASH_LAYERS - layer) * 0.14);
      ctx.stroke();
    }

    // Inner translucent glaze softening the inside edge of the wet pool.
    const innerPts = sampleBlob(cx, cy, Math.max(0, radius - 10), mainHarmonics, phaseShift - 0.1, 1.16);
    traceBlob(innerPts);
    ctx.strokeStyle = palette.wash;
    ctx.lineWidth = 18;
    ctx.globalAlpha = alpha * 0.52;
    ctx.stroke();

    // Concentrated dark capillary backrun rim along the exact clip edge.
    traceBlob(mainPts);
    ctx.strokeStyle = palette.rim;
    ctx.lineWidth = 8.5;
    ctx.globalAlpha = alpha * 0.88;
    ctx.stroke();

    // Fine wet pigment droplets and splatters bleeding outward from the wet front.
    ctx.fillStyle = palette.drop;
    for (let i = 0; i < splatters.length; i++) {
      const s = splatters[i];
      const dist = radius * s.lead;
      const dx = cx + Math.cos(s.ang) * dist * 1.16;
      const dy = cy + Math.sin(s.ang) * dist;
      ctx.globalAlpha = alpha * 0.62;
      ctx.beginPath();
      ctx.ellipse(dx, dy, s.rx, s.ry, s.rot, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  if (progress >= 1) {
    finishTransition();
  } else {
    requestAnimationFrame(renderFrame);
  }
}

function triggerTransition() {
  if (animating) return;
  outIndex = current;
  inIndex = (current + 1) % views.length;

  const incoming = views[inIndex];
  incoming.style.clipPath = 'polygon(50% 50%, 50% 50%, 50% 50%)';
  incoming.classList.add('is-bleeding');
  topbar.classList.toggle('is-dark', inIndex === 1);
  triggerLabel.textContent = LABELS[inIndex];

  animating = true;
  startTime = performance.now();
  renderFrame(startTime);
  requestAnimationFrame(renderFrame);
}

resize();
window.addEventListener('resize', resize);
trigger.addEventListener('click', triggerTransition);
