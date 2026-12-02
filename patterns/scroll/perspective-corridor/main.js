/**
 * Deep CSS 3D perspective corridor driven by scroll.
 *
 * Framed architectural posters line alternating walls down a receding perspective tunnel of
 * luminous portal frames. Scroll advances the camera along the Z axis, fading distant frames
 * in from the vanishing point and retiring foreground frames smoothly before they clip past
 * the lens, culminating at a centered apse centerpiece at scroll 100%.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the camera travel lags behind scroll
const Z_SPACING = 540; // px between consecutive framed posters along the corridor
const FIRST_Z = -180; // starting Z position of the nearest foreground poster
const WALL_X = 345; // horizontal offset from corridor centerline for left/right walls
const WALL_ANGLE = 17; // degrees posters cant inward toward the viewer
const FADE_IN_FAR = -2700; // Z depth where frames begin emerging from the vanishing point
const FADE_IN_NEAR = -1150; // Z depth where distant frames reach full opacity
const FADE_OUT_START = 210; // Z depth where passed frames begin fading near the lens
const FADE_OUT_END = 520; // Z depth where passed frames disappear completely
// ---------------------------------------------------------------------------------------------

const posters = [...document.querySelectorAll('[data-poster]')];
const rings = [...document.querySelectorAll('[data-ring]')];
const depthEl = document.querySelector('[data-depth]');
const hallEl = document.querySelector('[data-hall-label]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');

const totalTravel = (posters.length - 1) * Z_SPACING - 60;
const state = { progress: 0 };

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const smoothstep = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

function render() {
  const p = clamp(state.progress, 0, 1);
  const travel = p * totalTravel;

  rings.forEach((ring, index) => {
    const baseZ = -index * Z_SPACING - 60;
    const z = baseZ + travel;
    const farAlpha = smoothstep(FADE_IN_FAR - 400, -700, z);
    const nearAlpha = 1 - smoothstep(140, 480, z);
    const alpha = farAlpha * nearAlpha * 0.9;
    ring.style.opacity = alpha.toFixed(3);
    ring.style.transform = `translate3d(0, 0, ${z.toFixed(1)}px)`;
  });

  let nearestHall = posters[0].dataset.hall;
  let bestDist = Infinity;

  posters.forEach((poster, index) => {
    const side = Number(poster.dataset.side);
    const baseZ = FIRST_Z - index * Z_SPACING;
    const z = baseZ + travel;

    const farAlpha = smoothstep(FADE_IN_FAR, FADE_IN_NEAR, z);
    const nearAlpha = side === 0 ? 1 : 1 - smoothstep(FADE_OUT_START, FADE_OUT_END, z);
    const alpha = farAlpha * nearAlpha;

    const x = side * WALL_X;
    const rotY = -side * WALL_ANGLE;

    poster.style.opacity = alpha.toFixed(3);
    poster.style.visibility = alpha < 0.01 ? 'hidden' : 'visible';
    poster.style.zIndex = String(Math.round(5000 + z));
    poster.style.transform = `translate3d(${x}px, 0, ${z.toFixed(1)}px) rotateY(${rotY}deg)`;

    const focusDist = Math.abs(z + 360);
    if (focusDist < bestDist) {
      bestDist = focusDist;
      nearestHall = poster.dataset.hall;
    }
  });

  const meters = (p * 42).toFixed(1).padStart(4, '0');
  depthEl.textContent = `${meters} m / 42.0 m`;
  hallEl.textContent = nearestHall;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  gsap.set(fillEl, { scaleX: p });
}

render();

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    duration: 1,
    ease: 'none',
    onUpdate: render,
  },
  0,
);
