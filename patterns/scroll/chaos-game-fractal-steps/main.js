/**
 * Chaos game: scroll steps a plotter that plays the chaos game toward a Sierpinski
 * attractor. Each step rolls a seeded die, walks halfway from the current point to the
 * chosen vertex and plots the landing; the last steps stay connected like a pen trace and
 * the plot log records every vertex. The whole drawing is a pure function of progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the plotter lags behind the scroll
const TRACK_VH = 560; // scroll range in viewport heights
const STEPS = 3600; // points plotted at full scroll
const SEED = 20241; // seed of the die roller; same seed, same drawing
const TRAIL = 14; // recent steps drawn as a connected pen trace
const START_SHOWN = 48; // points already plotted when the page opens
// ---------------------------------------------------------------------------------------------

const VERTS = [
  [0.5, 0.04],
  [0.02, 0.98],
  [0.98, 0.98],
];
const LABELS = ['A', 'B', 'C'];

const run = document.querySelector('[data-run]');
const canvas = document.querySelector('[data-plot]');
const ctx = canvas.getContext('2d');
const countOut = document.querySelector('[data-count]');
const statusOut = document.querySelector('[data-status]');
const logRows = [...document.querySelectorAll('[data-log]')];
const diePips = [...document.querySelectorAll('[data-die] i')];
// Pip layout per vertex: A top-centre, B bottom-left, C bottom-right.
const PIP_MAP = [[1], [6], [8]];

// Precompute every step with the seeded die so seeking and re-scrolling are deterministic.
let seed = SEED;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const choices = new Array(STEPS);
const points = new Array(STEPS + 1);
points[0] = [0.36, 0.62];
for (let i = 0; i < STEPS; i++) {
  const v = Math.floor(rand() * 3);
  choices[i] = v;
  const [vx, vy] = VERTS[v];
  const [px, py] = points[i];
  points[i + 1] = [(px + vx) / 2, (py + vy) / 2];
}

function layout() {
  const size = Math.max(300, Math.min(window.innerHeight * 0.62, window.innerWidth * 0.46));
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return size;
}

function draw(progress) {
  const size = parseFloat(canvas.style.width) || layout();
  const pad = size * 0.05;
  const px = (v) => pad + v * (size - pad * 2);

  ctx.clearRect(0, 0, size, size);

  // Faint graph grid.
  ctx.strokeStyle = 'rgba(23, 38, 43, 0.06)';
  ctx.lineWidth = 1;
  for (let g = 1; g < 8; g++) {
    const t = pad + ((size - pad * 2) * g) / 8;
    ctx.beginPath();
    ctx.moveTo(t, pad);
    ctx.lineTo(t, size - pad);
    ctx.moveTo(pad, t);
    ctx.lineTo(size - pad, t);
    ctx.stroke();
  }

  // The attractor's triangle and its labelled vertices.
  ctx.strokeStyle = 'rgba(23, 38, 43, 0.5)';
  ctx.beginPath();
  VERTS.forEach(([vx, vy], i) => (i ? ctx.lineTo(px(vx), px(vy)) : ctx.moveTo(px(vx), px(vy))));
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#d14b32';
  ctx.font = 'italic 500 19px "Lora Var", Georgia, serif';
  VERTS.forEach(([vx, vy], i) => {
    const off = i === 0 ? [8, -8] : i === 1 ? [-16, -6] : [10, -6];
    ctx.fillText(LABELS[i], px(vx) + off[0], px(vy) + off[1]);
  });

  const shown = Math.max(START_SHOWN, Math.round(progress * STEPS));

  // Every plotted point.
  ctx.fillStyle = 'rgba(23, 38, 43, 0.6)';
  for (let i = 0; i < shown; i++) {
    const [x, y] = points[i + 1];
    ctx.fillRect(px(x) - 1, px(y) - 1, 2, 2);
  }

  // The pen trace: the most recent steps stay connected to their vertices.
  const from = Math.max(0, shown - TRAIL);
  ctx.lineWidth = 1.2;
  for (let i = from; i < shown; i++) {
    const [sx, sy] = points[i];
    const [vx, vy] = VERTS[choices[i]];
    const [ex, ey] = points[i + 1];
    const fade = (i - from + 1) / (shown - from);
    ctx.strokeStyle = `rgba(209, 75, 50, ${(0.14 + 0.7 * fade).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(px(sx), px(sy));
    ctx.lineTo(px(vx), px(vy));
    ctx.lineTo(px(ex), px(ey));
    ctx.stroke();
  }

  // The plotter head on the newest point.
  const [hx, hy] = points[shown];
  ctx.strokeStyle = '#d14b32';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(px(hx), px(hy), 6, 0, Math.PI * 2);
  ctx.stroke();

  countOut.textContent = String(shown).padStart(4, '0');
  statusOut.textContent = progress < 0.18 ? 'SCATTERING' : progress < 0.6 ? 'STRUCTURE FORMING' : 'ATTRACTOR LOCKED';

  const last = choices[shown - 1];
  diePips.forEach((pip, i) => pip.classList.toggle('show', PIP_MAP[last].includes(i)));
  logRows.forEach((row, r) => {
    const i = shown - 1 - (logRows.length - 1 - r);
    if (i < 0) {
      row.textContent = '—';
      return;
    }
    const [x, y] = points[i + 1];
    row.innerHTML = `#${String(i + 1).padStart(4, '0')} · <b>${LABELS[choices[i]]}</b> · (${x.toFixed(3)}, ${y.toFixed(3)})`;
  });
}

let progress = 0;
ScrollTrigger.create({
  trigger: run,
  start: 'top top',
  end: 'bottom bottom',
  scrub: SCRUB,
  onUpdate(self) {
    progress = self.progress;
    draw(progress);
  },
});

layout();
draw(0);
document.fonts.ready.then(() => draw(progress));
window.addEventListener('resize', () => {
  layout();
  draw(progress);
});
