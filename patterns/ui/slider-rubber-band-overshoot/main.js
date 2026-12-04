/**
 * Slider with rubber-band overshoot.
 *
 * Dragging the thumb past either end no longer clamps: the value pins at the limit while the
 * whole rail stretches toward the pointer with an iOS-style rubber curve, thins under tension
 * and vibrates slightly while held. Releasing springs the rail back with an elastic wobble.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START = 20; // value when the page opens, percent
const GIVE = 150; // px of rubber stretch approached at infinite pull
const FIRMNESS = 0.72; // how quickly extra pull stops adding stretch
const THIN = 2.4; // how strongly the rail thins as it stretches
const TENSION = 115; // px of stretch at which the tension tint saturates
const JITTER = 3.5; // px of tension vibration while held past the end
const SNAP = { duration: 1.05, ease: 'elastic.out(1.05, 0.45)' }; // release spring
// ---------------------------------------------------------------------------------------------

const slider = document.querySelector('[data-slider]');
const railWrap = document.querySelector('[data-railwrap]');
const fill = document.querySelector('[data-fill]');
const tension = document.querySelector('[data-tension]');
const thumb = document.querySelector('[data-thumb]');
const big = document.querySelector('[data-big]');
const limit = document.querySelector('[data-limit]');

const state = { raw: START }; // percent, may sit outside 0–100 while overshot
let dragging = false;
let lastX = 0;
let shownBig = -1;

const rubber = (overPx) => GIVE * (1 - 1 / ((overPx * FIRMNESS) / GIVE + 1));

const overshoot = () => {
  if (state.raw < 0) return -state.raw;
  if (state.raw > 100) return state.raw - 100;
  return 0;
};

const render = (jitterPx = 0) => {
  const w = railWrap.clientWidth || 1;
  const overPct = overshoot();
  const overPx = (overPct / 100) * w;
  const stretch = rubber(overPx) + jitterPx;
  const v = Math.min(100, Math.max(0, state.raw));

  if (stretch > 0.01) {
    const origin = state.raw < 0 ? '100% 50%' : '0% 50%';
    const sx = 1 + stretch / w;
    const sy = Math.max(0.5, 1 - (stretch / w) * THIN);
    gsap.set(railWrap, { scaleX: sx, scaleY: sy, transformOrigin: origin });
    gsap.set(thumb, {
      x: (v / 100) * w + (state.raw < 0 ? -stretch : stretch),
      scaleX: 1 + Math.min(0.28, stretch / 260),
      scaleY: 1 - Math.min(0.2, stretch / 370),
    });
  } else {
    gsap.set(railWrap, { scaleX: 1, scaleY: 1 });
    gsap.set(thumb, { x: (v / 100) * w, scaleX: 1, scaleY: 1 });
  }
  gsap.set(tension, { opacity: Math.min(0.65, stretch / TENSION) });
  gsap.set(fill, { scaleX: v / 100, transformOrigin: '0 50%' });

  const shown = Math.round(v);
  if (shown !== shownBig) {
    shownBig = shown;
    big.textContent = String(shown);
    gsap.fromTo(big, { scale: 1.14 }, { scale: 1, duration: 0.3, ease: 'power2.out' });
  }
  const pinned = overPct > 0;
  if (limit.style.visibility !== (pinned ? 'visible' : 'hidden')) {
    gsap.set(limit, { visibility: pinned ? 'visible' : 'hidden' });
    if (pinned) gsap.fromTo(limit, { opacity: 0, y: 4 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' });
  }
};

slider.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  try {
    slider.setPointerCapture(event.pointerId);
  } catch {}
  gsap.killTweensOf(state);
  dragging = true;
  lastX = event.clientX;
  render();
});

slider.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const w = railWrap.clientWidth || 1;
  state.raw += ((event.clientX - lastX) / w) * 100;
  lastX = event.clientX;
  render();
});

const release = () => {
  if (!dragging) return;
  dragging = false;
  gsap.to(state, {
    raw: Math.min(100, Math.max(0, state.raw)),
    duration: SNAP.duration,
    ease: SNAP.ease,
    onUpdate: () => render(),
  });
};
slider.addEventListener('pointerup', release);
slider.addEventListener('pointercancel', release);

const frame = (nowMs) => {
  if (dragging && overshoot() > 0) {
    const w = railWrap.clientWidth || 1;
    const stretch = rubber((overshoot() / 100) * w);
    const amp = Math.min(JITTER, stretch * 0.1);
    render(Math.sin((nowMs / 1000) * 42) * amp);
  }
  requestAnimationFrame(frame);
};
render();
requestAnimationFrame(frame);
