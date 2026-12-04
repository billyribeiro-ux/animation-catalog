/**
 * Waveform scrub. The full-bleed trace is a sum of three sines whose cycle count and
 * amplitude are keyed directly to scroll progress - nothing is time-based, so the wave
 * settles crisply wherever the scroll stops. Ghost traces flank the main line and a soft
 * fill sits between curve and axis, oscilloscope style.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CY0 = 1.6; // cycles across the screen at the top of the page
const CY1 = 9.4; // extra cycles added by the bottom of the page
const A0 = 46; // amplitude in px at the top of the page
const A1 = 170; // extra amplitude in px at the bottom of the page
const SCRUB = 1; // seconds the trace lags behind the scroll
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const state = { p: 0 };
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw();
}
window.addEventListener('resize', layout);

function waveY(u, A, cycles, ph) {
  return (
    A *
    (Math.sin(TAU * cycles * u + ph) * 0.62 +
      Math.sin(TAU * cycles * 1.9 * u + ph * 1.7) * 0.23 +
      Math.sin(TAU * cycles * 0.47 * u - ph * 2.3) * 0.15)
  );
}

function trace(A, cycles, ph, y0, width, style, fillToAxis) {
  ctx.beginPath();
  for (let x = 0; x <= W; x += 3) {
    const y = y0 + waveY(x / W, A, cycles, ph);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  if (fillToAxis) {
    ctx.lineTo(W, y0);
    ctx.lineTo(0, y0);
    ctx.closePath();
    ctx.fillStyle = style;
    ctx.fill();
    return;
  }
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.stroke();
}

function draw() {
  const p = state.p;
  const y0 = H * 0.52;
  const A = A0 + A1 * p;
  const cycles = CY0 + CY1 * p;
  const ph = p * 3.1;

  ctx.fillStyle = '#0a0f0d';
  ctx.fillRect(0, 0, W, H);

  // Faint measurement grid.
  ctx.strokeStyle = 'rgba(157, 245, 188, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = 60; y < H - 30; y += 90) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  for (let x = 65; x < W; x += 130) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  ctx.stroke();

  // Amplitude guides follow the live amplitude.
  ctx.setLineDash([4, 7]);
  ctx.strokeStyle = 'rgba(157, 245, 188, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, y0 - A);
  ctx.lineTo(W, y0 - A);
  ctx.moveTo(0, y0 + A);
  ctx.lineTo(W, y0 + A);
  ctx.stroke();
  ctx.setLineDash([]);

  // Centre axis.
  ctx.strokeStyle = 'rgba(157, 245, 188, 0.2)';
  ctx.beginPath();
  ctx.moveTo(0, y0);
  ctx.lineTo(W, y0);
  ctx.stroke();

  // Fill between curve and axis, then ghosts, glow and the main line.
  trace(A, cycles, ph, y0, 0, 'rgba(140, 242, 178, 0.1)', true);
  trace(A, cycles, ph - 0.55, y0, 1, 'rgba(157, 245, 188, 0.2)');
  trace(A, cycles, ph + 0.55, y0, 1, 'rgba(157, 245, 188, 0.2)');
  trace(A, cycles, ph, y0, 7, 'rgba(140, 242, 178, 0.12)');
  trace(A, cycles, ph, y0, 2.2, '#9df5bc');

  // Bottom ruler.
  ctx.strokeStyle = 'rgba(157, 245, 188, 0.3)';
  ctx.beginPath();
  for (let x = 0, i = 0; x <= W; x += 40, i++) {
    const h = i % 5 === 0 ? 9 : 5;
    ctx.moveTo(x + 0.5, H - 18);
    ctx.lineTo(x + 0.5, H - 18 + h);
  }
  ctx.stroke();

  readout.textContent = `f ${cycles.toFixed(1)} cyc · A ${(A / (A0 + A1)).toFixed(2)}`;
  gsap.set(fill, { scaleX: p });
}

gsap
  .timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        state.p = self.progress;
        draw();
      },
    },
  })
  .to(state, { p: 1, ease: 'none', duration: 1 }, 0);

layout();
