/**
 * Background Grid Scroll: a 2D-canvas perspective floor and sky grid advances forward
 * and pitches its horizon line smoothly with page scroll via GSAP ScrollTrigger.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the perspective travel lags behind scroll
const TRAVEL_CELLS = 7.5; // number of grid rows scrolled past from top to bottom
const COLS = 18; // vertical perspective lines radiating from the vanishing point
const ROWS = 22; // horizontal depth rows visible between camera and horizon
const HORIZON_START = 0.48; // horizon y fraction at scroll 0
const HORIZON_END = 0.28; // horizon y fraction at scroll 1
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const sectorEl = document.querySelector('[data-sector]');
const depthEl = document.querySelector('[data-depth]');
const pitchEl = document.querySelector('[data-pitch]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
const state = { progress: 0 };

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw(state.progress);
}

function draw(progress) {
  ctx.clearRect(0, 0, width, height);

  const horizonY = height * (HORIZON_START + (HORIZON_END - HORIZON_START) * progress);
  const vpX = width * 0.5;
  const floorHeight = height - horizonY;
  const travel = progress * TRAVEL_CELLS;
  const frac = travel % 1;

  // Deep void backdrop and luminous horizon glow.
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#05080f');
  skyGrad.addColorStop(Math.max(0.05, horizonY / height - 0.12), '#091220');
  skyGrad.addColorStop(Math.min(0.95, horizonY / height), '#10283d');
  skyGrad.addColorStop(Math.min(0.98, horizonY / height + 0.08), '#091522');
  skyGrad.addColorStop(1, '#04070d');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(vpX, horizonY, 0, vpX, horizonY, width * 0.62);
  glow.addColorStop(0, 'rgba(56, 217, 245, 0.34)');
  glow.addColorStop(0.42, 'rgba(255, 148, 77, 0.12)');
  glow.addColorStop(1, 'rgba(6, 9, 16, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle upper canopy perspective rays for spatial framing.
  ctx.lineWidth = 1;
  for (let i = -COLS; i <= COLS; i++) {
    const spread = (i / COLS) * width * 2.1;
    const edgeAlpha = Math.max(0.03, 0.14 - Math.abs(i / COLS) * 0.11);
    ctx.strokeStyle = `rgba(56, 217, 245, ${edgeAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(vpX, horizonY);
    ctx.lineTo(vpX + spread, 0);
    ctx.stroke();
  }

  // Floor vertical perspective rays converging to vanishing point.
  for (let i = -COLS; i <= COLS; i++) {
    const spread = (i / COLS) * width * 2.4;
    const major = i % 3 === 0;
    const alpha = major ? 0.34 : 0.16;
    ctx.strokeStyle = major ? `rgba(56, 217, 245, ${alpha})` : `rgba(116, 184, 218, ${alpha})`;
    ctx.lineWidth = major ? 1.25 : 0.85;
    ctx.beginPath();
    ctx.moveTo(vpX, horizonY);
    ctx.lineTo(vpX + spread, height);
    ctx.stroke();
  }

  // Horizontal perspective rows advancing continuously toward the viewer (1/z depth).
  for (let row = 0; row < ROWS; row++) {
    const z = row + (1 - frac);
    const depthNorm = 1 / (z * 0.42 + 0.58); // 0 near horizon, 1 at bottom edge
    const y = horizonY + Math.pow(depthNorm, 1.35) * floorHeight * 1.12;
    if (y > height + 2 || y < horizonY + 1) continue;

    const worldIndex = Math.floor(travel) + row;
    const isMilestone = worldIndex % 4 === 0;
    const fade = Math.min(1, Math.pow(depthNorm, 0.85) * 1.15);

    ctx.strokeStyle = isMilestone
      ? `rgba(255, 148, 77, ${(0.72 * fade).toFixed(3)})`
      : `rgba(56, 217, 245, ${(0.45 * fade).toFixed(3)})`;
    ctx.lineWidth = isMilestone ? 1.8 : 1.0;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();

    // Glowing intersection nodes along milestone latitude rows.
    if (isMilestone && depthNorm > 0.12) {
      const spanRatio = (y - horizonY) / floorHeight;
      ctx.fillStyle = `rgba(255, 166, 98, ${(0.88 * fade).toFixed(3)})`;
      for (let c = -9; c <= 9; c += 3) {
        const nx = vpX + (c / COLS) * width * 2.4 * spanRatio;
        if (nx < -10 || nx > width + 10) continue;
        const r = 1.6 + depthNorm * 2.4;
        ctx.beginPath();
        ctx.arc(nx, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Crisp glowing horizon datum line.
  const hLine = ctx.createLinearGradient(0, horizonY, width, horizonY);
  hLine.addColorStop(0, 'rgba(56, 217, 245, 0)');
  hLine.addColorStop(0.25, 'rgba(56, 217, 245, 0.55)');
  hLine.addColorStop(0.5, 'rgba(255, 226, 194, 0.95)');
  hLine.addColorStop(0.75, 'rgba(56, 217, 245, 0.55)');
  hLine.addColorStop(1, 'rgba(56, 217, 245, 0)');
  ctx.strokeStyle = hLine;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(width, horizonY);
  ctx.stroke();

  // Sync HUD telemetry.
  sectorEl.textContent = String(Math.floor(travel) + 1).padStart(2, '0');
  depthEl.textContent = `${String(Math.round(progress * 840)).padStart(3, '0')}m`;
  pitchEl.textContent = `${(12 + progress * 16).toFixed(1)}°`;
}

window.addEventListener('resize', resize);
resize();

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate() {
    draw(state.progress);
  },
});
