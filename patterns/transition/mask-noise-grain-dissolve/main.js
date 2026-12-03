/**
 * Mask noise grain dissolve transition.
 *
 * A low-resolution 2D canvas scaled to the viewport renders a precomputed multi-octave value
 * noise + stochastic film-grain threshold field. On click, the grain mask dissolves in to cover
 * the outgoing view, swaps the view underneath, and erodes away to reveal the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DISSOLVE_IN = 0.95; // seconds for the noise grain mask to cover the screen
const DISSOLVE_OUT = 1.05; // seconds for the noise grain mask to dissolve away
const GRID_W = 320; // offscreen noise canvas width (scaled up via CSS for crisp film grain)
const GRID_H = 180; // offscreen noise canvas height
const GRAIN_MIX = 0.42; // blend between smooth organic noise clusters and fine stochastic grain
const EDGE_BAND = 0.08; // width of the warm glowing edge along the active dissolve threshold
// ---------------------------------------------------------------------------------------------

const views = gsap.utils.toArray('[data-view]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const trigger = document.querySelector('[data-trigger]');

canvas.width = GRID_W;
canvas.height = GRID_H;

// Deterministic hash for repeatable organic noise + fine grain
function hash2(x, y) {
  let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

// Precompute normalized threshold field in [0, 1]
const totalPixels = GRID_W * GRID_H;
const thresholds = new Float32Array(totalPixels);
for (let y = 0; y < GRID_H; y++) {
  for (let x = 0; x < GRID_W; x++) {
    const idx = y * GRID_W + x;
    const coarse = smoothNoise(x * 0.045, y * 0.045) * 0.65 + smoothNoise(x * 0.12, y * 0.12) * 0.35;
    const fine = hash2(x, y);
    thresholds[idx] = coarse * (1 - GRAIN_MIX) + fine * GRAIN_MIX;
  }
}

const imgData = ctx.createImageData(GRID_W, GRID_H);
const data = imgData.data;

let current = 0;
let busy = false;

function renderMask(progress, reveal, rgb, edgeRgb) {
  // Expand progress slightly past [0, 1] so the edge band clears completely at both ends
  const t = progress * (1 + EDGE_BAND * 2) - EDGE_BAND;
  for (let i = 0; i < totalPixels; i++) {
    const th = thresholds[i];
    const p = i * 4;
    const solid = reveal ? th > t : th < t;
    const nearEdge = Math.abs(th - t) < EDGE_BAND;

    if (solid) {
      if (nearEdge) {
        data[p] = edgeRgb[0];
        data[p + 1] = edgeRgb[1];
        data[p + 2] = edgeRgb[2];
        data[p + 3] = 255;
      } else {
        data[p] = rgb[0];
        data[p + 1] = rgb[1];
        data[p + 2] = rgb[2];
        data[p + 3] = 255;
      }
    } else {
      data[p + 3] = 0;
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

function runDissolve() {
  if (busy) return;
  busy = true;
  const next = (current + 1) % views.length;
  const fillRgb = next === 1 ? [24, 21, 18] : [230, 222, 208];
  const edgeRgb = [226, 146, 86];
  const state = { p: 0 };

  const tl = gsap.timeline({
    onComplete() {
      ctx.clearRect(0, 0, GRID_W, GRID_H);
      current = next;
      busy = false;
    },
  });

  tl.to(state, {
    p: 1,
    duration: DISSOLVE_IN,
    ease: 'power2.inOut',
    onUpdate() {
      renderMask(state.p, false, fillRgb, edgeRgb);
    },
  })
    .call(() => {
      views[current].classList.remove('is-active');
      views[next].classList.add('is-active');
      trigger.classList.toggle('is-light', next === 1);
      state.p = 0;
    })
    .to(state, {
      p: 1,
      duration: DISSOLVE_OUT,
      ease: 'power2.inOut',
      onUpdate() {
        renderMask(state.p, true, fillRgb, edgeRgb);
      },
    });
}

trigger.addEventListener('click', runDissolve);
