/**
 * Tiled Cube Rotate Grid.
 *
 * Builds a 4x3 grid of true 3D CSS photo cubes where each front face carries a slice of
 * Studio Plate A and each right face carries the matching slice of Studio Plate B. Scroll
 * drives a diagonal wave that rotates every cube 90 degrees with subtle directional shading.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 4;
const ROWS = 3;
const IMAGE_A = '/assets/abstract-01.jpg';
const IMAGE_B = '/assets/abstract-05.jpg';
const SCRUB = 0.8; // scroll smoothing lag in seconds
const TILE_DURATION = 0.44; // fraction of the timeline each individual cube spends rotating
// ---------------------------------------------------------------------------------------------

const wall = document.querySelector('[data-wall]');
const grid = document.querySelector('[data-grid]');
const degEl = document.querySelector('[data-deg]');
const fillEl = document.querySelector('[data-fill]');
const labelA = document.querySelector('[data-label-a]');
const labelB = document.querySelector('[data-label-b]');

const cubes = [];
const maxDiag = COLS - 1 + (ROWS - 1);

for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const cell = document.createElement('div');
    cell.className = 'cell';

    const cube = document.createElement('div');
    cube.className = 'cube';

    const bgPos = `${(col / (COLS - 1)) * 100}% ${(row / (ROWS - 1)) * 100}%`;

    const front = document.createElement('div');
    front.className = 'face front';
    front.style.backgroundImage = `url('${IMAGE_A}')`;
    front.style.backgroundPosition = bgPos;

    const right = document.createElement('div');
    right.className = 'face right';
    right.style.backgroundImage = `url('${IMAGE_B}')`;
    right.style.backgroundPosition = bgPos;

    const top = document.createElement('div');
    top.className = 'face top';
    const bottom = document.createElement('div');
    bottom.className = 'face bottom';

    cube.append(front, right, top, bottom);
    cell.appendChild(cube);
    grid.appendChild(cell);

    cubes.push({
      el: cube,
      front,
      right,
      diag: col + row,
      turn: 0,
    });
  }
}

let tileSize = 160;

function layout() {
  const maxW = Math.max(280, wall.clientWidth - 48);
  const maxH = Math.max(220, wall.clientHeight - 40);
  tileSize = Math.floor(Math.min((maxW - 12) / COLS, (maxH - 8) / ROWS, 200));
  grid.style.setProperty('--tile', `${tileSize}px`);
  renderCubes();
}

function renderCubes() {
  const half = tileSize / 2;
  for (const item of cubes) {
    const deg = -90 * item.turn;
    item.el.style.transform = `translateZ(${-half}px) rotateY(${deg.toFixed(2)}deg)`;
    // Subtle directional lighting: turning away darkens front, arriving brightens right.
    item.front.style.setProperty('--shade', (item.turn * 0.45).toFixed(3));
    item.right.style.setProperty('--shade', ((1 - item.turn) * 0.42).toFixed(3));
  }
}

new ResizeObserver(layout).observe(wall);
layout();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      degEl.textContent = `${String(Math.round(p * 90)).padStart(2, '0')}°`;
      gsap.set(fillEl, { scaleX: p });
      labelA.innerHTML = p < 0.5 ? '<b>01 · Chromatic Mesh</b>' : '01 · Chromatic Mesh';
      labelB.innerHTML = p >= 0.5 ? '<b>02 · Sculpted Dunes</b>' : '02 · Sculpted Dunes';
    },
  },
});

const maxStart = 1 - TILE_DURATION;
cubes.forEach((item) => {
  const startAt = (item.diag / maxDiag) * maxStart;
  timeline.to(
    item,
    {
      turn: 1,
      duration: TILE_DURATION,
      ease: 'power2.inOut',
      onUpdate: renderCubes,
    },
    startAt
  );
});
