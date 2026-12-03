/**
 * Horizon Grid Perspective.
 * Renders a dark retro-futurist perspective floor grid on 2D canvas that tilts flatter
 * and accelerates forward under scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the grid lags behind scroll
const COLS = 26; // vertical perspective rays
const ROWS = 24; // horizontal depth bands
const FORWARD_CYCLES = 10; // how many grid cells pass under the camera across full scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pitchEl = document.querySelector('[data-pitch]');
const velEl = document.querySelector('[data-vel]');
const distEl = document.querySelector('[data-dist]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

const state = { progress: 0 };

function render(p) {
  ctx.clearRect(0, 0, width, height);

  // Horizon rises slightly and camera tilts flatter as scroll advances.
  const horizonY = height * (0.42 + p * 0.14);
  const sunRadius = Math.min(width, height) * (0.14 + p * 0.05);

  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#07060f');
  sky.addColorStop(0.65, '#130b29');
  sky.addColorStop(1, '#31124a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizonY);

  // Glowing retro sun
  const sunGrad = ctx.createLinearGradient(0, horizonY - sunRadius * 1.6, 0, horizonY);
  sunGrad.addColorStop(0, '#ffd166');
  sunGrad.addColorStop(0.5, '#ff4fa3');
  sunGrad.addColorStop(1, '#7b2cbf');
  ctx.save();
  ctx.beginPath();
  ctx.arc(width * 0.68, horizonY - sunRadius * 0.25, sunRadius, 0, Math.PI * 2);
  ctx.fillStyle = sunGrad;
  ctx.fill();
  ctx.restore();

  // Floor base
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  floorGrad.addColorStop(0, '#180c2e');
  floorGrad.addColorStop(0.25, '#0b0818');
  floorGrad.addColorStop(1, '#05040b');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Perspective grid
  const vanishX = width * 0.5;
  const floorH = height - horizonY;
  const spread = width * (1.8 + p * 1.4);
  const zTravel = (p * p * 0.65 + p * 0.35) * FORWARD_CYCLES;
  const zFrac = zTravel - Math.floor(zTravel);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizonY, width, floorH);
  ctx.clip();

  // Vertical perspective lines
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(53, 226, 242, 0.36)';
  for (let i = -COLS / 2; i <= COLS / 2; i++) {
    const t = i / (COLS / 2);
    ctx.beginPath();
    ctx.moveTo(vanishX + t * width * 0.08, horizonY);
    ctx.lineTo(vanishX + t * spread, height);
    ctx.stroke();
  }

  // Horizontal depth lines accelerating toward the viewer
  const power = 2.1 + p * 1.1;
  for (let r = 0; r < ROWS; r++) {
    const norm = (r + zFrac) / ROWS;
    const y = horizonY + Math.pow(norm, power) * floorH;
    const alpha = Math.min(0.85, 0.1 + norm * 0.75);
    ctx.strokeStyle = `rgba(255, 79, 163, ${alpha.toFixed(2)})`;
    ctx.lineWidth = 0.8 + norm * 1.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();

  // Horizon glow seam
  const seam = ctx.createLinearGradient(0, horizonY - 14, 0, horizonY + 18);
  seam.addColorStop(0, 'rgba(255, 79, 163, 0)');
  seam.addColorStop(0.5, 'rgba(255, 79, 163, 0.85)');
  seam.addColorStop(1, 'rgba(53, 226, 242, 0)');
  ctx.fillStyle = seam;
  ctx.fillRect(0, horizonY - 14, width, 32);

  pitchEl.textContent = `${(42 - p * 26).toFixed(1)}°`;
  velEl.textContent = `${(1 + p * 4.5).toFixed(2)}x`;
  distEl.textContent = `${(zTravel * 12.4).toFixed(1).padStart(5, '0')} KM`;
}

resize();
render(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => render(state.progress),
});

window.addEventListener('resize', () => {
  resize();
  render(state.progress);
});
