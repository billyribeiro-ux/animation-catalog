/**
 * Grid 3D cube facets. The plate is a grid of CSS cubes; each cube carries one slice of an
 * artwork on its front facet, another on its right facet and a third on its back facet.
 * A scroll-scrubbed timeline rotates every cube 180° around Y in a wave from the centre,
 * so the picture swaps to the second artwork facet by facet and then to the third.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 8; // cubes across
const ROWS = 4; // cubes down
const IMAGES = [
  '/assets/abstract-01.jpg', // front facet
  '/assets/abstract-03.jpg', // right facet
  '/assets/abstract-05.jpg', // back facet
];
const SCRUB = 0.8; // seconds the cubes lag behind the scroll
const WAVE_SPREAD = 0.5; // share of the timeline the flip wave takes to cross the grid
const PERSPECTIVE = 1100; // px, shared vanishing distance for the whole grid
const FACE_SHADE = [1, 0.86, 0.86]; // brightness per facet so the turn reads in 3D
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const value = document.querySelector('[data-value]');
const turn = document.querySelector('[data-turn]');
const plateItems = [...document.querySelectorAll('[data-plate]')];

const cubes = [];
const cells = [];

// One-time DOM build; sizes are px so they are set (and re-set on resize) in layout().
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    const cube = document.createElement('div');
    cube.className = 'cube';
    const faces = IMAGES.map((src, f) => {
      const face = document.createElement('div');
      face.className = 'face';
      // The right facet rests on the cell's left-edge plane once the cube lands on 180°,
      // where perspective makes it front-facing for off-centre columns. It carries the
      // resting artwork's slice so those glancing faces blend into the flat end wall.
      const faceSrc = f === 1 ? IMAGES[2] : src;
      face.style.backgroundImage = `url(${faceSrc})`;
      face.style.backgroundSize = `${COLS * 100}% ${ROWS * 100}%`;
      face.style.backgroundPosition = `${(col / (COLS - 1)) * 100}% ${(row / (ROWS - 1)) * 100}%`;
      face.style.filter = `brightness(${FACE_SHADE[f]})`;
      cube.appendChild(face);
      return { face, f };
    });
    cell.appendChild(cube);
    grid.appendChild(cell);
    cubes.push(cube);
    cells.push({ cell, faces, col, row });
  }
}

let cellSize = 0;

function layout() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  cellSize = Math.max(40, Math.floor(Math.min((vw * 0.72) / COLS, (vh * 0.58) / ROWS)));
  grid.style.width = `${cellSize * COLS}px`;
  grid.style.height = `${cellSize * ROWS}px`;
  grid.style.perspective = `${PERSPECTIVE}px`;
  const half = cellSize / 2;
  cells.forEach(({ cell, faces, col, row }) => {
    cell.style.left = `${col * cellSize}px`;
    cell.style.top = `${row * cellSize}px`;
    cell.style.width = `${cellSize}px`;
    cell.style.height = `${cellSize}px`;
    faces.forEach(({ face, f }) => {
      const pose = f === 0 ? '' : `rotateY(${f * 90}deg) `;
      face.style.transform = `${pose}translateZ(${half}px)`;
    });
  });
}
layout();
window.addEventListener('resize', layout);

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const percent = Math.round(self.progress * 100);
      value.textContent = String(percent).padStart(3, '0');
      const active = self.progress < 0.3 ? 0 : self.progress < 0.74 ? 1 : 2;
      turn.textContent = `facet 0${active + 1}`;
      plateItems.forEach((item, index) => item.classList.toggle('is-active', index === active));
    },
  },
});

// Total duration is 1 by construction: the wave reaches the last cube exactly at the end.
timeline.to(
  cubes,
  {
    rotationY: 180,
    duration: 1 - WAVE_SPREAD,
    ease: 'power2.inOut',
    stagger: { each: WAVE_SPREAD / (cubes.length - 1), grid: [ROWS, COLS], from: 'center' },
  },
  0
);
