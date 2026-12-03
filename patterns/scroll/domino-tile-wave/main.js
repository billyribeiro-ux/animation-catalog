/**
 * Domino Tile Wave.
 *
 * Twelve narrow vertical tiles sliced from a single continuous artwork tilt, lift, and catch
 * specular light in a traveling 3D Gaussian wave scrubbed directly by scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the wave crest lags behind scroll
const TILE_COUNT = 12; // number of vertical louver tiles
const WAVE_WIDTH = 2.05; // Gaussian half-width in tile indices
const MAX_TILT_Y = 58; // peak Y rotation in degrees at the wave crest
const MAX_TILT_X = 14; // peak X pitch in degrees at the wave crest
const LIFT_PX = 42; // upward Y lift in px at the wave crest
// ---------------------------------------------------------------------------------------------

const container = document.querySelector('[data-tiles]');
const crestEl = document.querySelector('[data-crest]');
const knob = document.querySelector('[data-knob]');

const tiles = Array.from({ length: TILE_COUNT }, (_, i) => {
  const tile = document.createElement('div');
  tile.className = 'tile';
  tile.style.backgroundPosition = `${(i / (TILE_COUNT - 1)) * 100}% 50%`;

  const sheen = document.createElement('div');
  sheen.className = 'tile-sheen';
  const edge = document.createElement('div');
  edge.className = 'tile-edge';
  const dot = document.createElement('div');
  dot.className = 'tile-dot';
  const num = document.createElement('span');
  num.className = 'tile-num';
  num.textContent = String(i + 1).padStart(2, '0');

  tile.append(sheen, edge, dot, num);
  container.appendChild(tile);
  return { tile, sheen, edge, dot };
});

function render(progress) {
  // Keep crest framed cleanly inside the 12-tile span at 0%, 50%, and 100%.
  const center = 1.4 + progress * (TILE_COUNT - 3.8);

  tiles.forEach(({ tile, sheen, edge, dot }, i) => {
    const dist = (i - center) / WAVE_WIDTH;
    const envelope = Math.exp(-(dist ** 2));
    const slope = -dist * envelope;

    const rotY = envelope * MAX_TILT_Y + slope * 20;
    const rotX = -envelope * MAX_TILT_X;
    const y = -envelope * LIFT_PX;
    const scale = 1 + envelope * 0.065;

    gsap.set(tile, {
      rotateY: rotY,
      rotateX: rotX,
      y,
      scale,
      zIndex: Math.round(envelope * 20),
    });

    sheen.style.opacity = (0.12 + envelope * 0.72).toFixed(3);
    edge.style.opacity = Math.max(0, (envelope - 0.35) / 0.65).toFixed(3);
    dot.style.background = envelope > 0.55 ? '#ff9d66' : 'rgba(243, 238, 230, 0.32)';
  });

  const activeTile = Math.min(TILE_COUNT, Math.max(1, Math.round(center) + 1));
  crestEl.textContent = `TILE ${String(activeTile).padStart(2, '0')} · +${MAX_TILT_Y}°`;
  knob.style.left = `${(progress * 85.8).toFixed(2)}%`;
}

render(0);

const state = { progress: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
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
    ease: 'none',
    onUpdate() {
      render(state.progress);
    },
  },
  0,
);
