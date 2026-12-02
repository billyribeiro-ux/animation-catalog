/**
 * Spotlight shrink-expand: a 2D canvas destination-out mask contracts a circular spotlight
 * down to a glowing bright dot at the viewport center, switches scenes during the pinpoint
 * hold, and blooms smoothly back open.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHRINK_DURATION = 1.05; // seconds for the spotlight beam to shrink to center dot
const HOLD_DURATION = 0.24; // brief bright-dot pulse at center while scenes switch
const BLOOM_DURATION = 1.15; // seconds for the spotlight to bloom back open
const DOT_RADIUS = 10; // minimum circular radius in canvas pixels at peak contraction
const CANVAS_WIDTH = 640; // compact internal canvas width for crisp, fast software rendering
const SHRINK_EASE = 'power2.inOut'; // closing spotlight easing curve
const BLOOM_EASE = 'power2.out'; // opening bloom easing curve
// ---------------------------------------------------------------------------------------------

const acts = [...document.querySelectorAll('[data-act]')];
const canvas = document.querySelector('[data-iris]');
const ctx = canvas.getContext('2d');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const cueStatus = document.querySelector('[data-cue-status]');

let activeIndex = 0;
let timeline = null;
let cw = CANVAS_WIDTH;
let ch = 360;

function resize() {
  const aspect = Math.max(0.5, window.innerWidth / Math.max(1, window.innerHeight));
  cw = CANVAS_WIDTH;
  ch = Math.round(cw / aspect);
  canvas.width = cw;
  canvas.height = ch;
}

resize();

function maxRadius() {
  return Math.hypot(cw * 0.5, ch * 0.5) * 1.05;
}

function drawSpotlight(radius) {
  const cx = cw * 0.5;
  const cy = ch * 0.5;
  const maxR = maxRadius();
  const norm = Math.max(0, Math.min(1, (radius - DOT_RADIUS) / Math.max(1, maxR - DOT_RADIUS)));

  ctx.clearRect(0, 0, cw, ch);

  // Dark theater surround with subtle framing line.
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#07080b';
  ctx.fillRect(0, 0, cw, ch);

  ctx.strokeStyle = 'rgba(244, 239, 230, 0.1)';
  ctx.lineWidth = 1;
  ctx.strokeRect(cw * 0.04, ch * 0.05, cw * 0.92, ch * 0.9);

  // Punch out the circular spotlight aperture revealing the live DOM scene underneath.
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(0.5, radius), 0, Math.PI * 2);
  ctx.fill();

  // Soft luminous golden spotlight rim around the circular edge.
  ctx.globalCompositeOperation = 'source-over';
  const rimAlpha = Math.max(0, Math.min(1, Math.sin(norm * Math.PI) * 0.95 + (1 - norm) * 0.65));
  if (rimAlpha > 0.01) {
    const ringGrad = ctx.createRadialGradient(
      cx, cy, Math.max(0, radius - 14),
      cx, cy, radius + 24
    );
    ringGrad.addColorStop(0, 'rgba(255, 236, 188, 0)');
    ringGrad.addColorStop(0.45, `rgba(255, 240, 202, ${(rimAlpha * 0.9).toFixed(3)})`);
    ringGrad.addColorStop(0.62, `rgba(255, 204, 114, ${(rimAlpha * 0.45).toFixed(3)})`);
    ringGrad.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = ringGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 24, 0, Math.PI * 2);
    ctx.fill();
  }

  // Radiant incandescent bright dot at center as the spotlight contracts tightly.
  const dotPower = Math.pow(Math.max(0, 1 - norm * 1.9), 1.35);
  if (dotPower > 0.01) {
    const glowR = 26 + dotPower * 86;
    const dotGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    dotGrad.addColorStop(0, `rgba(255, 255, 255, ${dotPower.toFixed(3)})`);
    dotGrad.addColorStop(0.16, `rgba(255, 242, 198, ${(dotPower * 0.95).toFixed(3)})`);
    dotGrad.addColorStop(0.4, `rgba(255, 205, 118, ${(dotPower * 0.42).toFixed(3)})`);
    dotGrad.addColorStop(1, 'rgba(255, 180, 80, 0)');
    ctx.fillStyle = dotGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();
  }
}

function spotlightTo(nextIndex) {
  if (timeline) timeline.kill();
  resize();

  const startR = maxRadius();
  const state = { radius: startR };

  canvas.style.opacity = '1';
  drawSpotlight(startR);

  timeline = gsap.timeline({
    onComplete() {
      canvas.style.opacity = '0';
      ctx.clearRect(0, 0, cw, ch);
      document.body.classList.toggle('is-prism', activeIndex === 1);
      label.textContent = activeIndex === 0 ? 'Spotlight to Act II' : 'Spotlight to Act I';
      cueStatus.textContent = activeIndex === 0 ? 'CUE 01 · FULL BEAM' : 'CUE 02 · FULL BEAM';
      timeline = null;
    },
  });

  timeline
    .to(state, {
      radius: DOT_RADIUS,
      duration: SHRINK_DURATION,
      ease: SHRINK_EASE,
      onUpdate() {
        drawSpotlight(state.radius);
        cueStatus.textContent = 'IRIS CLOSING · PINPOINT';
      },
    }, 0)
    .call(() => {
      activeIndex = nextIndex;
      acts.forEach((act, idx) => act.classList.toggle('is-active', idx === activeIndex));
      document.body.classList.toggle('is-prism', activeIndex === 1);
      cueStatus.textContent = 'SCENE SWAP · CENTER DOT';
    }, [], SHRINK_DURATION + HOLD_DURATION * 0.5)
    .to(state, {
      radius: startR,
      duration: BLOOM_DURATION,
      ease: BLOOM_EASE,
      onUpdate() {
        drawSpotlight(state.radius);
        cueStatus.textContent = 'IRIS BLOOMING · OPEN';
      },
    }, SHRINK_DURATION + HOLD_DURATION);
}

trigger.addEventListener('click', () => {
  spotlightTo(1 - activeIndex);
});

window.addEventListener('resize', resize);
