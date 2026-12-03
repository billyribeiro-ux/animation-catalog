/**
 * Hex grid stagger reveal: a full-bleed flat-top honeycomb lattice flips each hexagonal mask
 * 180 degrees around its vertical axis in a staggered left-to-right wave to unveil the
 * incoming view cleanly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.88; // total seconds for the left-to-right honeycomb wave
const HEX_COLS = 9; // hexagonal columns spanning the viewport width
const TILE_SPAN = 0.36; // normalized wave duration for a single hexagon to flip 180 degrees
const ROW_OFFSET = 0.045; // subtle diagonal stagger added per row
const BUFFER_W = 640; // internal canvas width scaled up cleanly by CSS
const BUFFER_H = 360;
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const topbar = document.querySelector('[data-topbar]');
const cellLabel = document.querySelector('[data-cell-label]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const META = [
  { dark: false, bg: '#f2eee5', rim: '#b84b1a', cell: 'Specimen 01 / 02 · Mineral Lattice', label: 'Flip Hex Lattice', src: '/assets/abstract-04.jpg', imgAlpha: 0.48 },
  { dark: true, bg: '#0b1816', rim: '#4be0b0', cell: 'Specimen 02 / 02 · Basalt Core', label: 'Return to Lattice', src: '/assets/abstract-08.jpg', imgAlpha: 0.72 },
];

const textures = [null, null];
META.forEach((scene, i) => {
  const c = document.createElement('canvas');
  c.width = BUFFER_W;
  c.height = BUFFER_H;
  const img = new Image();
  img.onload = () => {
    const g = c.getContext('2d');
    g.fillStyle = scene.bg;
    g.fillRect(0, 0, BUFFER_W, BUFFER_H);
    const scale = Math.max(BUFFER_W / img.naturalWidth, BUFFER_H / img.naturalHeight);
    g.globalAlpha = scene.imgAlpha;
    g.drawImage(img, (BUFFER_W - img.naturalWidth * scale) / 2, (BUFFER_H - img.naturalHeight * scale) / 2, img.naturalWidth * scale, img.naturalHeight * scale);
    g.globalAlpha = 1;
    // Soft directional scrim matching the resting DOM scene.
    const grad = g.createLinearGradient(0, 0, BUFFER_W, 0);
    grad.addColorStop(0, scene.dark ? 'rgba(11, 24, 22, 0.72)' : 'rgba(242, 238, 229, 0.76)');
    grad.addColorStop(0.65, scene.dark ? 'rgba(11, 24, 22, 0.18)' : 'rgba(242, 238, 229, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, BUFFER_W, BUFFER_H);
  };
  img.src = scene.src;
  textures[i] = c;
});

let active = 0;
let busy = false;
let bw = BUFFER_W;
let bh = BUFFER_H;
let cells = [];
let hexR = 48;

const SQRT3 = Math.sqrt(3);

function buildGrid() {
  bw = BUFFER_W;
  bh = Math.max(200, Math.round((BUFFER_W * window.innerHeight) / Math.max(1, window.innerWidth)));
  canvas.width = bw;
  canvas.height = bh;
  hexR = bw / (1.5 * (HEX_COLS - 1));
  const dx = 1.5 * hexR;
  const dy = SQRT3 * hexR;
  const rows = Math.ceil(bh / dy) + 2;
  cells = [];
  for (let col = -1; col <= HEX_COLS; col++) {
    const cx = col * dx;
    const yShift = (col & 1) ? dy / 2 : 0;
    for (let row = -1; row <= rows; row++) {
      const cy = row * dy + yShift;
      if (cx + hexR < 0 || cx - hexR > bw || cy + hexR < 0 || cy - hexR > bh) continue;
      const normX = Math.max(0, Math.min(1, cx / bw));
      const normY = Math.max(0, Math.min(1, cy / bh));
      cells.push({ cx, cy, normX, normY });
    }
  }
}
window.addEventListener('resize', buildGrid);
buildGrid();

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function traceHex(cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawHoneycomb(fromIdx, toIdx, p) {
  ctx.clearRect(0, 0, bw, bh);
  ctx.fillStyle = '#070a0b';
  ctx.fillRect(0, 0, bw, bh);

  const texFrom = textures[fromIdx];
  const texTo = textures[toIdx];
  const rimColor = META[toIdx].rim;
  const maxDelay = 1 - TILE_SPAN;

  for (let i = 0; i < cells.length; i++) {
    const { cx, cy, normX, normY } = cells[i];
    const delay = (normX * (1 - ROW_OFFSET) + normY * ROW_OFFSET) * maxDelay;
    const raw = clamp01((p - delay) / TILE_SPAN);
    const t = raw * raw * (3 - 2 * raw);
    const showIncoming = t >= 0.5;
    const scaleX = Math.max(0.02, Math.abs(Math.cos(t * Math.PI)));
    const isFlat = t <= 0.005 || t >= 0.995;
    const radius = isFlat ? hexR + 0.8 : hexR - 0.8;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scaleX, 1);
    ctx.translate(-cx, -cy);
    traceHex(cx, cy, radius);
    ctx.clip();

    const tex = showIncoming ? texTo : texFrom;
    if (tex) ctx.drawImage(tex, 0, 0, bw, bh);

    if (!isFlat) {
      const shade = (1 - scaleX) * 0.56;
      ctx.fillStyle = `rgba(5, 8, 10, ${shade.toFixed(3)})`;
      ctx.fillRect(cx - hexR - 2, cy - hexR - 2, (hexR + 2) * 2, (hexR + 2) * 2);
    }
    ctx.restore();

    if (!isFlat) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scaleX, 1);
      ctx.translate(-cx, -cy);
      traceHex(cx, cy, radius);
      ctx.strokeStyle = rimColor;
      ctx.globalAlpha = 0.35 + (1 - scaleX) * 0.55;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

function flipLattice() {
  if (busy) return;
  busy = true;
  const from = active;
  const to = 1 - active;
  const prevCopy = views[from].querySelector('[data-copy]');
  const nextCopy = views[to].querySelector('[data-copy]');
  const state = { p: 0 };
  let swapped = false;

  gsap.set(canvas, { opacity: 1 });

  gsap.to(state, {
    p: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      const p = state.p;
      drawHoneycomb(from, to, p);
      if (p < 0.25) gsap.set(prevCopy, { opacity: 1 - p / 0.25 });
      if (!swapped && p >= 0.62) {
        swapped = true;
        views[from].classList.remove('is-active');
        views[to].classList.add('is-active');
        document.documentElement.style.background = META[to].bg;
        document.body.style.background = META[to].bg;
        topbar.classList.toggle('is-dark', META[to].dark);
        trigger.classList.toggle('is-dark', META[to].dark);
        cellLabel.textContent = META[to].cell;
        triggerLabel.textContent = META[to].label;
        gsap.set(nextCopy, { opacity: 0, y: 18 });
      }
      if (swapped) {
        const fadeOut = clamp01((0.95 - p) / 0.16);
        gsap.set(canvas, { opacity: fadeOut });
        const reveal = clamp01((p - 0.64) / 0.24);
        gsap.set(nextCopy, { opacity: reveal, y: 18 * (1 - reveal) });
      }
    },
    onComplete() {
      active = to;
      busy = false;
      gsap.set(canvas, { opacity: 0 });
      gsap.set(prevCopy, { clearProps: 'opacity' });
      gsap.set(nextCopy, { clearProps: 'opacity,transform' });
    },
  });
}

trigger.addEventListener('click', flipLattice);
