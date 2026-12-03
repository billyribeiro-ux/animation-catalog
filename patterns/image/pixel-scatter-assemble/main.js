/**
 * Pixel scatter assemble: draws 448 crisp square micro-tiles of a photograph on a 2D canvas
 * that drift inward from organic radial scatter offsets and snap cleanly into a seamless plate.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 28; // horizontal micro-tile count
const ROWS = 16; // vertical micro-tile count (28 x 16 = 448 square tiles)
const SCRUB = 0.65; // seconds the assembly lags behind scroll
const MAX_SCATTER_PX = 82; // maximum radial scatter distance in CSS pixels
const MAX_ROT_DEG = 16; // gentle per-tile angular drift while scattered
const CENTER_LEAD = 0.34; // how much earlier center tiles lock compared to outer tiles
// ---------------------------------------------------------------------------------------------

const shell = document.querySelector('[data-shell]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const dispEl = document.querySelector('[data-disp]');
const lockEl = document.querySelector('[data-lock]');
const stateEl = document.querySelector('[data-state]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Precompute deterministic scatter vectors for all micro-tiles.
const tiles = [];
const maxDist = Math.hypot((COLS - 1) * 0.5, (ROWS - 1) * 0.5);
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const idx = r * COLS + c;
    const nx = (c - (COLS - 1) * 0.5) / ((COLS - 1) * 0.5);
    const ny = (r - (ROWS - 1) * 0.5) / ((ROWS - 1) * 0.5);
    const radialDist = Math.hypot(c - (COLS - 1) * 0.5, r - (ROWS - 1) * 0.5) / maxDist;
    const jitterAngle = hash(idx * 3.7 + 1.1) * Math.PI * 2;
    const jitterMag = 0.35 + hash(idx * 5.3 + 2.7) * 0.85;
    const ox = (nx * 0.65 + Math.cos(jitterAngle) * 0.55) * jitterMag;
    const oy = (ny * 0.65 + Math.sin(jitterAngle) * 0.55) * jitterMag;
    const rot = (hash(idx * 7.9 + 4.3) - 0.5) * 2 * (MAX_ROT_DEG * Math.PI / 180);
    const delay = radialDist * CENTER_LEAD + hash(idx * 11.3) * 0.08;
    tiles.push({ c, r, ox, oy, rot, delay });
  }
}

let width = 1;
let height = 1;
let imgReady = false;
const photo = new Image();
photo.onload = () => {
  imgReady = true;
  render();
};
photo.src = '/assets/abstract-06.jpg';

const state = { progress: 0 };

function resize() {
  width = Math.max(1, shell.clientWidth);
  height = Math.max(1, shell.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  render();
}

function render() {
  ctx.clearRect(0, 0, width, height);
  const p = state.progress;

  // Size each micro-tile as an exact square centered inside the stage with room for scatter.
  const tileSize = Math.floor(Math.min((width - 150) / COLS, (height - 96) / ROWS));
  const plateW = tileSize * COLS;
  const plateH = tileSize * ROWS;
  const originX = Math.round((width - plateW) * 0.5);
  const originY = Math.round((height - plateH) * 0.5);

  // Subtle target plate registration frame.
  ctx.strokeStyle = `rgba(126, 232, 199, ${(0.12 + 0.36 * p).toFixed(3)})`;
  ctx.lineWidth = 1;
  ctx.strokeRect(originX - 0.5, originY - 0.5, plateW + 1, plateH + 1);

  if (imgReady) {
    // Source crop matched to plate aspect ratio.
    const imgW = photo.naturalWidth;
    const imgH = photo.naturalHeight;
    const plateAspect = plateW / plateH;
    const imgAspect = imgW / imgH;
    let cropW = imgW;
    let cropH = imgH;
    if (plateAspect > imgAspect) cropH = imgW / plateAspect;
    else cropW = imgH * plateAspect;
    const cropX = (imgW - cropW) * 0.5;
    const cropY = (imgH - cropH) * 0.5;
    const sw = cropW / COLS;
    const sh = cropH / ROWS;

    // When fully assembled, draw flush without gaps.
    if (p > 0.992) {
      ctx.drawImage(photo, cropX, cropY, cropW, cropH, originX, originY, plateW, plateH);
    } else {
      const span = 1 - (CENTER_LEAD + 0.08);
      for (let i = 0; i < tiles.length; i++) {
        const t = tiles[i];
        const local = Math.max(0, Math.min(1, (p - t.delay) / span));
        // Cubic ease-out snap into grid slot.
        const settle = 1 - ((1 - local) ** 3);
        const scatter = 1 - settle;

        const targetX = originX + t.c * tileSize;
        const targetY = originY + t.r * tileSize;
        const dx = targetX + t.ox * MAX_SCATTER_PX * scatter;
        const dy = targetY + t.oy * MAX_SCATTER_PX * scatter;
        const scale = 0.78 + 0.22 * settle;
        const angle = t.rot * scatter;
        const drawSize = tileSize * scale + (scatter < 0.02 ? 0.5 : -1.2 * scatter);

        ctx.save();
        ctx.translate(dx + tileSize * 0.5, dy + tileSize * 0.5);
        if (Math.abs(angle) > 0.002) ctx.rotate(angle);
        ctx.globalAlpha = 0.55 + 0.45 * settle;
        ctx.drawImage(
          photo,
          cropX + t.c * sw,
          cropY + t.r * sh,
          sw,
          sh,
          -drawSize * 0.5,
          -drawSize * 0.5,
          drawSize,
          drawSize
        );
        if (scatter > 0.05) {
          ctx.strokeStyle = `rgba(255, 255, 255, ${(scatter * 0.22).toFixed(3)})`;
          ctx.lineWidth = 0.75;
          ctx.strokeRect(-drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
        }
        ctx.restore();
      }
    }
  }

  const remainPx = Math.round(MAX_SCATTER_PX * (1 - p));
  dispEl.textContent = `${remainPx}px`;
  lockEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  stateEl.textContent = p > 0.95 ? 'ASSEMBLED · 448/448 LOCKED' : p > 0.35 ? 'CONVERGING INWARD' : 'SCATTERED FIELD';
}

resize();
new ResizeObserver(resize).observe(shell);

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate: render,
}, 0);
