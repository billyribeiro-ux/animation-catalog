/**
 * Cube grid wave. A 7x5 field of real CSS 3D cubes (six faces each) sits in a perspective
 * stage. Scroll scrubs a phase value; every cube reads a diagonal coordinate u = (row+col)
 * and takes rotationX/rotationY from sin/cos of (phase*TRAVEL - u*SPAN), so a ripple
 * travels along the diagonal as you scroll, lifting each cube toward the camera on its
 * crest. Hue and lightness are driven per cube through CSS custom properties consumed by
 * hsl(), so the palette sweeps with the wave.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0;     // seconds the wave lags behind the scroll
const COLS = 7;        // cubes across
const ROWS = 5;        // cubes down
const SIZE = 84;       // px edge of one cube
const GAP = 26;        // px between cubes
const TUMBLE = 62;     // deg of rotation at a wave crest
const TRAVEL = 2.1;    // wave periods the ripple crosses over the full scroll
const SPAN = 0.9;      // periods the diagonal spans (wave steepness)
const LIFT = 26;       // px a cube rises toward the camera at the crest
const HUE_BASE = 190;  // hue of the near corner of the grid
const HUE_SPREAD = 90; // hue added across the diagonal
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const HALF = SIZE / 2;
const FACES = [
  ['front', `translateZ(${HALF}px)`],
  ['back', `rotateY(180deg) translateZ(${HALF}px)`],
  ['right side', `rotateY(90deg) translateZ(${HALF}px)`],
  ['left side', `rotateY(-90deg) translateZ(${HALF}px)`],
  ['top', `rotateX(90deg) translateZ(${HALF}px)`],
  ['bottom side', `rotateX(-90deg) translateZ(${HALF}px)`],
];

const cubes = [];
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const cube = document.createElement('div');
    cube.className = 'cube';
    cube.style.left = `${col * (SIZE + GAP)}px`;
    cube.style.top = `${row * (SIZE + GAP)}px`;
    cube.innerHTML = FACES.map(([cls, tf]) => `<div class="f ${cls}" style="transform:${tf}"></div>`).join('');
    grid.appendChild(cube);
    cubes.push({ el: cube, row, col });
  }
}

const apply = (p) => {
  for (const { el, row, col } of cubes) {
    const u = (row + col) / (ROWS + COLS - 2);
    const t = (p * TRAVEL - u * SPAN) * Math.PI * 2;
    const s = Math.sin(t);
    const c = Math.cos(t);
    gsap.set(el, { rotationX: s * TUMBLE, rotationY: c * TUMBLE, z: LIFT * 0.5 + LIFT * s });
    el.style.setProperty('--h', (HUE_BASE + u * HUE_SPREAD + p * 150).toFixed(1));
    el.style.setProperty('--l', (46 + s * 13).toFixed(1));
  }
};

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      apply(self.progress);
      if (readout) readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      if (fill) gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to({ p: 0 }, { p: 1 }, 0);

apply(0);
