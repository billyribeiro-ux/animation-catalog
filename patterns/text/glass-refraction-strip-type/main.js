/**
 * Glass refraction strip type: sweeps a vertical three-zone cylindrical glass bar across a
 * bold headline. Each vertical slit holds a synchronized clone of the typography scaled around
 * the lens axis with bevel refraction offsets and subtle chromatic dispersion.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LENS_WIDTH = 210; // px width of the sweeping vertical glass lens bar
const SWEEP_PERIOD = 3.6; // seconds for a full left-to-right-and-back sweep
const CORE_MAGNIFY_X = 1.26; // horizontal optical magnification in the center lens zone
const CORE_MAGNIFY_Y = 1.13; // vertical magnification in the center lens zone
const EDGE_MAGNIFY_X = 1.4; // stronger cylindrical stretch on the outer glass bevels
const BEVEL_REFRACT_PX = 16; // lateral refraction shift in px on the left/right bevels
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const lens = document.querySelector('[data-lens]');
const worlds = [...document.querySelectorAll('[data-world]')];
const axisEl = document.querySelector('[data-axis]');

const SLIT_OFFSETS = [0, 0.2, 0.8]; // matches 20% / 60% / 20% CSS grid columns

let stageW = 1000;
let stageH = 420;

function layout() {
  stageW = Math.max(320, stage.clientWidth);
  stageH = Math.max(240, stage.clientHeight);
  lens.style.width = `${LENS_WIDTH}px`;
  worlds.forEach((world) => {
    world.style.width = `${stageW}px`;
    world.style.height = `${stageH}px`;
  });
}

const startTime = performance.now();

function update() {
  const elapsed = (performance.now() - startTime) / 1000;
  // Start near the left edge of the headline so frames 0, 1, 2 sweep left -> center -> right.
  const phase = ((elapsed + 0.1) / SWEEP_PERIOD) * Math.PI * 2;
  const norm = 0.5 - 0.5 * Math.cos(phase);

  const minX = stageW * 0.2;
  const maxX = Math.max(minX + 40, stageW * 0.8 - LENS_WIDTH);
  const lensX = minX + (maxX - minX) * norm;
  const lensCenterX = lensX + LENS_WIDTH * 0.5;

  gsap.set(lens, { x: lensX });

  worlds.forEach((world, idx) => {
    const slitLeft = lensX + SLIT_OFFSETS[idx] * LENS_WIDTH;
    const isCore = idx === 1;
    const refractShift = idx === 0 ? -BEVEL_REFRACT_PX : idx === 2 ? BEVEL_REFRACT_PX : 0;
    const sx = isCore ? CORE_MAGNIFY_X : EDGE_MAGNIFY_X;
    const sy = isCore ? CORE_MAGNIFY_Y : 1.07;

    world.style.transformOrigin = `${lensCenterX.toFixed(1)}px 50%`;
    gsap.set(world, {
      x: -slitLeft + refractShift,
      scaleX: sx,
      scaleY: sy,
    });
  });

  axisEl.textContent = `${String(Math.round(norm * 100)).padStart(2, '0')}%`;
}

new ResizeObserver(() => {
  layout();
  update();
}).observe(stage);

layout();
update();
gsap.ticker.add(update);
