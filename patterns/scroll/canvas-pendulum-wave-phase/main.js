/**
 * Pendulum wave phase, advanced directly by scroll.
 *
 * Fifteen pendulums share one clock: pendulum i completes (BASE + i) full oscillations over
 * the whole scroll, so its angle is AMP * sin(2π (BASE + i) p + PHASE0) — a pure function of
 * scroll progress. At p = 0 the row swings in unison, mid-scroll the small period differences
 * shear it into travelling waves, and at p = 1 every pendulum has completed a whole number of
 * swings, restoring the unison. Nothing is simulated or animated: the canvas is redrawn from
 * progress on each ScrollTrigger update.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 15; // pendulums
const BASE = 21; // full oscillations of the first pendulum across the scroll
const AMP = 0.42; // swing amplitude, radians from vertical
const PHASE0 = -Math.PI / 2; // start phase: -1 means the row starts leaning left
const PIVOT_Y = 0.24; // ceiling height as a fraction of the viewport
const SPAN = [0.09, 0.91]; // pivot row extent across the width
const LENGTH = [0.5, 0.009]; // first pendulum length, per-index shortening (fractions of height)
const FLOOR = 0.9; // floor hairline as a fraction of the viewport
const WINDOWS = [[-0.06, 0.3], [0.36, 0.62], [0.7, 1.06]]; // caption visibility windows
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let width = 2;
let height = 2;

const clamp01 = (t) => Math.max(0, Math.min(1, t));
const smooth01 = (t) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

function draw(p) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0b0a08';
  ctx.fillRect(0, 0, width, height);

  const pivotY = height * PIVOT_Y;
  const x0 = width * SPAN[0];
  const x1 = width * SPAN[1];
  const floorY = height * FLOOR;

  // Guide arcs: the full swing of every pendulum, drawn as hairlines.
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.07)';
  ctx.lineWidth = 1;
  for (let i = 0; i < COUNT; i++) {
    const px = x0 + ((x1 - x0) * i) / (COUNT - 1);
    const len = height * (LENGTH[0] - i * LENGTH[1]);
    ctx.beginPath();
    ctx.arc(px, pivotY, len, Math.PI / 2 - AMP, Math.PI / 2 + AMP);
    ctx.stroke();
  }

  // Floor hairline and its small ticks under every pivot.
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.14)';
  ctx.beginPath();
  ctx.moveTo(x0 - 40, floorY + 0.5);
  ctx.lineTo(x1 + 40, floorY + 0.5);
  ctx.stroke();

  // Ceiling bar with pivot screws.
  const barY = pivotY - 34;
  ctx.fillStyle = '#17130c';
  ctx.fillRect(x0 - 44, barY, x1 - x0 + 88, 16);
  ctx.strokeStyle = 'rgba(242, 207, 139, 0.35)';
  ctx.beginPath();
  ctx.moveTo(x0 - 44, barY + 16.5);
  ctx.lineTo(x1 + 44, barY + 16.5);
  ctx.stroke();

  let phaseSum = 0;
  for (let i = 0; i < COUNT; i++) {
    const px = x0 + ((x1 - x0) * i) / (COUNT - 1);
    const len = height * (LENGTH[0] - i * LENGTH[1]);
    const phase = TAU * (BASE + i) * p + PHASE0;
    const angle = AMP * Math.sin(phase);
    phaseSum += Math.sin(phase);
    const bx = px + Math.sin(angle) * len;
    const by = pivotY + Math.cos(angle) * len;
    const r = 12 - i * 0.24;

    ctx.strokeStyle = 'rgba(244, 241, 234, 0.16)';
    ctx.beginPath();
    ctx.moveTo(px + 0.5, floorY);
    ctx.lineTo(px + 0.5, floorY - 6);
    ctx.stroke();

    // Rod.
    ctx.strokeStyle = 'rgba(163, 129, 74, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, pivotY);
    ctx.lineTo(bx, by);
    ctx.stroke();

    // Pivot screw.
    ctx.fillStyle = '#f2cf8b';
    ctx.beginPath();
    ctx.arc(px, pivotY, 3, 0, TAU);
    ctx.fill();

    // Bob with a warm glow.
    const grad = ctx.createRadialGradient(bx - r * 0.35, by - r * 0.4, r * 0.15, bx, by, r);
    grad.addColorStop(0, '#f6dc95');
    grad.addColorStop(0.65, '#a8813c');
    grad.addColorStop(1, '#5f4619');
    ctx.save();
    ctx.shadowColor = 'rgba(255, 196, 100, 0.5)';
    ctx.shadowBlur = 15;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(11, 10, 8, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Unison readout: how close the row is to swinging as a single body.
  const unison = Math.abs(phaseSum / COUNT);
  readout.textContent = `${String(Math.round(unison * 100)).padStart(3, '0')}%`;
}

function updateCaptions(p) {
  for (let i = 0; i < captions.length; i++) {
    const a = WINDOWS[i][0];
    const b = WINDOWS[i][1];
    const fin = smooth01((p - a) / 0.06);
    const fout = 1 - smooth01((p - b) / 0.08);
    const alpha = Math.min(fin, fout);
    const el = captions[i];
    el.style.opacity = alpha.toFixed(3);
    el.style.visibility = alpha > 0.001 ? 'visible' : 'hidden';
    el.style.transform = `translate3d(0, ${((1 - fin) * 12).toFixed(1)}px, 0)`;
  }
}

function layout() {
  width = Math.max(2, window.innerWidth);
  height = Math.max(2, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

let currentProgress = 0;
function render(p) {
  draw(p);
  updateCaptions(p);
  fill.style.transform = `scaleX(${p.toFixed(4)})`;
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    currentProgress = self.progress;
    render(currentProgress);
  },
});

window.addEventListener('resize', () => {
  layout();
  render(currentProgress);
});

layout();
render(0);
