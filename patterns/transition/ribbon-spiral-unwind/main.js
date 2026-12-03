/**
 * Ribbon spiral unwind transition.
 * Four nested color bands sweep radially and angularly from the viewport center on a 2D canvas,
 * covering the outgoing view before unwinding outward to reveal the incoming editorial spread.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.1; // total seconds for wind-in and unwind-out
const BAND_COLORS = ['#1d3557', '#e86842', '#f2b84b', '#f5f0e6'];
const STAGGER = 0.08; // normalized progress offset between nested bands
const ROTATION_TURNS = 0.65; // angular sweep in full turns
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const trigger = document.querySelector('[data-trigger]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let active = 0;
let swapped = false;
let busy = false;
const state = { progress: 0 };

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw();
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  const p = state.progress;
  if (p <= 0 || p >= 1) return;

  const cx = width / 2;
  const cy = height / 2;
  const maxR = Math.hypot(cx, cy) * 1.12;
  const count = BAND_COLORS.length;
  const bandThick = maxR / count;

  for (let i = count - 1; i >= 0; i--) {
    const delay = i * STAGGER;
    const span = 1 - (count - 1) * STAGGER;
    const local = Math.max(0, Math.min(1, (p - delay) / span));
    if (local <= 0 || local >= 1) continue;

    // First half winds in (0 -> 0.5), second half unwinds out (0.5 -> 1).
    const entering = local < 0.5;
    const t = entering ? local * 2 : (local - 0.5) * 2;
    const ease = t * t * (3 - 2 * t);

    const startAngle = -Math.PI / 2 + i * 0.55 + (entering ? 0 : ease * Math.PI * 2 * (1 + ROTATION_TURNS));
    const sweep = entering ? ease * Math.PI * 2 : (1 - ease) * Math.PI * 2;
    const rOuter = (i + 1) * bandThick * (entering ? 0.35 + 0.65 * ease : 1 + 0.18 * ease);
    const rInner = Math.max(0, i * bandThick * (entering ? 0.35 + 0.65 * ease : 1 - 0.12 * ease));

    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, startAngle, startAngle + sweep);
    if (rInner > 0.5) {
      ctx.arc(cx, cy, rInner, startAngle + sweep, startAngle, true);
    } else {
      ctx.lineTo(cx, cy);
    }
    ctx.closePath();
    ctx.fillStyle = BAND_COLORS[i];
    ctx.fill();
  }
}

function swap() {
  if (busy) return;
  busy = true;
  swapped = false;
  state.progress = 0;

  const next = (active + 1) % views.length;

  gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      if (!swapped && state.progress >= 0.5) {
        swapped = true;
        views[active].style.zIndex = '1';
        views[next].style.zIndex = '2';
      }
      draw();
    },
    onComplete() {
      active = next;
      state.progress = 0;
      draw();
      trigger.textContent = active === 0 ? 'Unwind Next Spread' : 'Return to First Spread';
      busy = false;
    },
  });
}

window.addEventListener('resize', resize);
resize();
trigger.addEventListener('click', swap);
