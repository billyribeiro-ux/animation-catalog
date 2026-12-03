/**
 * Liquid horizontal wave wipe.
 *
 * A vertical sine-wave polygon clip-path sweeps smoothly from right to left across the viewport,
 * revealing the incoming view while a lightweight canvas traces a luminous crest along the curve.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.45; // seconds for the sine wave to cross the viewport
const WAVE_AMPLITUDE = 11.5; // peak horizontal wave amplitude in viewport-width percent
const WAVE_CYCLES = 2.25; // number of vertical sine cycles along the viewport height
const PHASE_TRAVEL = 7.5; // radians the wave phase rolls while sweeping
const SAMPLES = 36; // polygon vertex samples along the vertical wave
const EASE = 'sine.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const canvas = document.querySelector('[data-crest]');
const ctx = canvas.getContext('2d');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const LABELS = ['Sweep to Night Tide', 'Sweep to Day Tide'];
const CREST_COLORS = ['rgba(121, 199, 227, 0.85)', 'rgba(243, 220, 184, 0.85)'];

let activeIndex = 0;
let tween = null;
let width = 1;
let height = 1;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function setResting(index) {
  const other = 1 - index;
  gsap.set(views[index], { zIndex: 2, clipPath: 'none' });
  gsap.set(views[other], { zIndex: 1, clipPath: 'polygon(100% 0%, 100% 0%, 100% 100%, 100% 100%)' });
  ctx.clearRect(0, 0, width, height);
  triggerLabel.textContent = LABELS[index];
  trigger.classList.toggle('is-dark', index === 1);
}

function renderWave(incoming, progress, color) {
  // Envelope swells amplitude in mid-flight and pinches cleanly to 0 at both edges.
  const swell = Math.sin(progress * Math.PI);
  const amp = WAVE_AMPLITUDE * (0.25 + 0.75 * swell);
  const frontX = 100 + WAVE_AMPLITUDE - progress * (100 + WAVE_AMPLITUDE * 2);

  const polygonPoints = ['100% 0%'];
  const crestPoints = [];

  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const wave =
      Math.sin(t * Math.PI * 2 * WAVE_CYCLES + progress * PHASE_TRAVEL) * amp +
      Math.cos(t * Math.PI * 2 * (WAVE_CYCLES * 0.5) - progress * PHASE_TRAVEL * 0.6) * (amp * 0.28);
    const xPct = Math.max(-5, Math.min(105, frontX + wave));
    const yPct = t * 100;
    polygonPoints.push(`${xPct.toFixed(2)}% ${yPct.toFixed(2)}%`);
    crestPoints.push([(xPct / 100) * width, t * height]);
  }
  polygonPoints.push('100% 100%');
  incoming.style.clipPath = `polygon(${polygonPoints.join(', ')})`;

  ctx.clearRect(0, 0, width, height);
  if (swell > 0.02) {
    ctx.save();
    ctx.beginPath();
    crestPoints.forEach(([px, py], idx) => {
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.lineWidth = 14;
    ctx.globalAlpha = swell * 0.24;
    ctx.stroke();

    ctx.lineWidth = 5;
    ctx.globalAlpha = swell * 0.58;
    ctx.stroke();

    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.globalAlpha = swell * 0.92;
    ctx.stroke();
    ctx.restore();
  }
}

function runWipe() {
  if (tween && tween.isActive()) return;

  const outgoing = views[activeIndex];
  const nextIndex = 1 - activeIndex;
  const incoming = views[nextIndex];
  const crestColor = CREST_COLORS[activeIndex];

  gsap.set(outgoing, { zIndex: 2, clipPath: 'none' });
  gsap.set(incoming, { zIndex: 4 });

  const state = { progress: 0 };
  renderWave(incoming, 0, crestColor);

  tween = gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      renderWave(incoming, state.progress, crestColor);
    },
    onComplete() {
      activeIndex = nextIndex;
      setResting(activeIndex);
    },
  });

  triggerLabel.textContent = LABELS[nextIndex];
  trigger.classList.toggle('is-dark', nextIndex === 1);
}

resize();
setResting(activeIndex);
window.addEventListener('resize', resize);
trigger.addEventListener('click', runWipe);
