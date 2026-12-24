/**
 * Microfilm Reader Crank.
 * Dragging the brass crank pad advances a 35mm newspaper microfilm reel across the glowing
 * lightbox gate. Mid-reel motion introduces optical blur and film-gate jitter; arriving at
 * the final frame snaps focus sharp so the 1934 front page resolves cleanly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_PX = 180; // pixels of crank drag from dark leader to focused front page
const CRANK_TURNS = 2.5; // full revolutions of the brass crank across the reel
const MAX_BLUR = 5.5; // peak optical blur in pixels while rolling
const JITTER_PX = 14; // peak gate jitter in pixels during fast advance
// ---------------------------------------------------------------------------------------------

const FRAME_PITCH = 586; // 550px frame height + 36px inter-frame bar
const TOTAL_FRAMES = 3; // 0 = leader, 1..2 = rolling pages, 3 = focused front page

const padEl = document.querySelector('[data-crank-pad]');
const armEl = document.querySelector('[data-crank-arm]');
const stripEl = document.querySelector('[data-strip]');
const lampEl = document.querySelector('[data-lamp]');
const lampDotEl = document.querySelector('[data-lamp-dot]');
const sprocketEls = [...document.querySelectorAll('[data-sprocket]')];
const frameReadoutEl = document.querySelector('[data-frame-readout]');
const focusReadoutEl = document.querySelector('[data-focus-readout]');
const reelMetaEl = document.querySelector('[data-reel-meta]');
const crankPromptEl = document.querySelector('[data-crank-prompt]');
const focusPctEl = document.querySelector('[data-focus-pct]');
const focusFillEl = document.querySelector('[data-focus-fill]');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let progress = 0;

function render(rawP) {
  const p = clamp01(rawP);
  progress = p;

  // Map progress to reel travel; at p=0.50 we sit right across the inter-frame bar between
  // Frame 1 and Frame 2 so two rolling broadsheet frames are unmistakably visible in transit.
  const travel = p * (TOTAL_FRAMES * FRAME_PITCH);

  // Bell curve of optical blur & film jitter: 0 at dark leader, peak mid-roll, 0 when snapped at 1.0
  const rollIntensity = Math.sin(p * Math.PI);
  const focusSnap = p >= 0.92 ? (p - 0.92) / 0.08 : 0;
  const blur = reduced ? 0 : rollIntensity * MAX_BLUR * (1 - focusSnap);
  const jitterX = reduced ? 0 : Math.sin(p * 37.0) * rollIntensity * JITTER_PX * 0.45;
  const jitterY = reduced ? 0 : Math.cos(p * 29.0) * rollIntensity * JITTER_PX;

  gsap.set(stripEl, {
    x: jitterX,
    y: -travel + jitterY,
    filter: blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : 'none',
  });

  // Sprocket strips roll at the same pitch
  const sprocketOffset = -(travel % 68);
  sprocketEls.forEach((el) => gsap.set(el, { y: sprocketOffset }));

  // Lamp warms up rapidly as soon as cranking starts
  const lampPower = p < 0.05 ? 0.09 : Math.min(1, 0.25 + p * 1.15);
  gsap.set(lampEl, { opacity: lampPower });
  lampDotEl.classList.toggle('is-lit', p > 0.05);

  // Crank arm rotates smoothly with progress
  gsap.set(armEl, { rotation: -90 + p * 360 * CRANK_TURNS });

  // Focus meter & readouts
  const frameIdx = Math.min(TOTAL_FRAMES, Math.floor(p * TOTAL_FRAMES + 0.15));
  const focused = p >= 0.94;
  const sharpness = focused ? 100 : p < 0.04 ? 0 : Math.round((1 - rollIntensity * 0.72) * 82);

  frameReadoutEl.textContent = `${String(frameIdx).padStart(2, '0')} / 03`;
  focusReadoutEl.textContent = p < 0.04 ? 'DARK' : focused ? 'LOCKED' : 'ROLLING';
  focusReadoutEl.classList.toggle('is-locked', focused);

  reelMetaEl.textContent =
    p < 0.04
      ? 'REEL 1934-10 · STANDBY'
      : focused
        ? 'REEL 1934-10 · OCT 16, 1934 · FOCUS LOCKED'
        : `REEL 1934-10 · ADVANCING (${Math.round(p * 100)}%)`;

  crankPromptEl.textContent = focused
    ? 'FOCUS LOCKED · FRONT PAGE'
    : p > 0.04
      ? 'ROLLING FRAMES...'
      : 'DRAG CRANK TO ROLL';

  focusPctEl.textContent = `${sharpness}%`;
  gsap.set(focusFillEl, { scaleX: sharpness / 100 });
  padEl.setAttribute('aria-valuenow', String(Math.round(p * 100)));
}

// Pointer drag interaction (supports straight drag down/right or manual cranking)
let dragging = false;
let startY = 0;
let startX = 0;
let startP = 0;

padEl.addEventListener('pointerdown', (e) => {
  dragging = true;
  startY = e.clientY;
  startX = e.clientX;
  startP = progress;
  padEl.setPointerCapture(e.pointerId);
});

padEl.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dy = e.clientY - startY;
  const dx = e.clientX - startX;
  const delta = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
  render(startP + delta / DRAG_PX);
});

const endDrag = (e) => {
  if (!dragging) return;
  dragging = false;
  if (padEl.hasPointerCapture(e.pointerId)) {
    padEl.releasePointerCapture(e.pointerId);
  }
};
padEl.addEventListener('pointerup', endDrag);
padEl.addEventListener('pointercancel', endDrag);

// Wheel & keyboard support for human visitors
padEl.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    render(progress + e.deltaY * 0.0012);
  },
  { passive: false },
);

padEl.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
    e.preventDefault();
    render(progress + 0.1);
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
    e.preventDefault();
    render(progress - 0.1);
  }
});

// Initial dark-screen leader state
render(0);
