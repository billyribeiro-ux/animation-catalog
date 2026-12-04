/**
 * Reel-wind drag slideshow.
 *
 * Dragging the film gate horizontally winds a supply and a take-up reel in proportion to
 * how far the strip has travelled: the supply pack shrinks as the take-up pack grows and
 * both spool with the drag. On release the strip snaps to the frame line with a soft
 * back-eased overshoot — the film seating into register.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GAP = 28; // px between film frames
const RANGE_SHARE = 0.6; // share of the viewport the rubber band can travel
const STIFFNESS = 0.55; // rubber-band constant; higher = looser
const ADVANCE_AT = 0.14; // fraction of a slot past which a release advances
const SETTLE = 0.95; // seconds for the registration settle
const ANGLE_MAX = 420; // degrees a reel turns across the full slideshow
const FILM_START = 84; // supply pack radius at the first frame
const FILM_END = 50; // supply pack radius at the last frame
// ---------------------------------------------------------------------------------------------

const viewport = document.querySelector('[data-viewport]');
const strip = document.querySelector('[data-strip]');
const frames = [...strip.querySelectorAll('.frame')];
const frameLabel = document.querySelector('[data-frame]');
const regLabel = document.querySelector('[data-reg]');
const reels = {
  supply: {
    film: document.querySelector('[data-reel="supply"] [data-film]'),
    spokes: document.querySelector('[data-reel="supply"] [data-spokes]'),
  },
  take: {
    film: document.querySelector('[data-reel="take"] [data-film]'),
    spokes: document.querySelector('[data-reel="take"] [data-spokes]'),
  },
};
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const n = frames.length;

// A float position in slot units.
const state = { pos: 0 };

const rubber = (px) => {
  const D = viewport.clientWidth * RANGE_SHARE;
  const a = Math.abs(px);
  return Math.sign(px) * D * (1 - 1 / ((a * STIFFNESS) / D + 1));
};

const setReels = (p) => {
  const span = FILM_START - FILM_END;
  reels.supply.film.setAttribute('r', (FILM_START - span * clamp01(p)).toFixed(1));
  reels.take.film.setAttribute('r', (FILM_END + span * clamp01(p)).toFixed(1));
  const angle = ANGLE_MAX * gsap.utils.clamp(-0.12, 1, p);
  reels.supply.spokes.setAttribute('transform', `rotate(${angle.toFixed(2)} 100 100)`);
  reels.take.spokes.setAttribute('transform', `rotate(${(-angle).toFixed(2)} 100 100)`);
};

function render() {
  const slot = viewport.clientWidth + GAP;
  strip.style.transform = `translate3d(${(-state.pos * slot).toFixed(2)}px,0,0)`;
  setReels(state.pos / (n - 1));
  const shown = gsap.utils.clamp(0, n - 1, Math.round(state.pos));
  frameLabel.textContent = `FRAME ${String(shown + 1).padStart(2, '0')}`;
}

// --- Pointer handling --------------------------------------------------------------------------
let dragging = false;
let startX = 0;
let base = 0;

viewport.addEventListener('pointerdown', (event) => {
  gsap.killTweensOf(state);
  regLabel.textContent = 'winding';
  dragging = true;
  startX = event.clientX;
  base = state.pos;
  viewport.setPointerCapture(event.pointerId);
  viewport.classList.add('is-dragging');
});

viewport.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const raw = -(event.clientX - startX); // positive when pulling toward the next frame
  state.pos = base + rubber(raw) / viewport.clientWidth;
});

const release = () => {
  if (!dragging) return;
  dragging = false;
  viewport.classList.remove('is-dragging');
  const delta = state.pos - base;
  const target = delta <= -ADVANCE_AT ? base + 1 : delta >= ADVANCE_AT ? base - 1 : base;
  regLabel.textContent = 'registering…';
  gsap.to(state, {
    pos: gsap.utils.clamp(0, n - 1, target),
    duration: SETTLE,
    ease: 'back.out(1.6)',
    onComplete() {
      regLabel.textContent = 'registration ok';
    },
  });
};
viewport.addEventListener('pointerup', release);
viewport.addEventListener('pointercancel', release);

window.addEventListener('resize', render);
render();

// The gate redraws every frame so drags, reel winding and the settle all render live.
function frame() {
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
