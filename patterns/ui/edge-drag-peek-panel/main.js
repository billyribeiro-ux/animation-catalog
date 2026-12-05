/**
 * Edge drag peek panel. A handle on the viewport edge is pressed and dragged: the panel
 * follows the pointer but with asymptotic elastic resistance, so the further it peels the
 * harder it gets to pull. On release the recent pointer samples give a fling velocity, and
 * the panel either springs fully open with an elastic settle or eases back out of sight.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PANEL_W = 344; // px, width of the hidden panel (matches the stylesheet)
const MAX_PULL = 396; // px, asymptotic pull limit; higher feels more resistant
const STRETCH = 208; // px, how quickly the elastic resistance ramps up
const OPEN_AT = 0.42; // fraction of the panel past which a release leaves it open
const FLING = 420; // px/s release velocity that forces the panel open
const SETTLE = 'elastic.out(1, 0.72)'; // spring used when it snaps open
// ---------------------------------------------------------------------------------------------

const panel = document.querySelector('[data-panel]');
const scrim = document.querySelector('[data-scrim]');
const handle = document.querySelector('[data-handle]');
const closeBtn = document.querySelector('[data-close]');

let dragging = false;
let startX = 0;
let pull = 0;
let moved = 0;
let samples = [];

const rubber = (dx) => MAX_PULL * (1 - Math.exp(-Math.max(0, dx) / STRETCH));

const paint = (p) => {
  gsap.set(panel, { x: -PANEL_W + p });
  gsap.set(scrim, { opacity: Math.min(1, p / PANEL_W) * 0.42 });
  scrim.style.pointerEvents = p > 6 ? 'auto' : 'none';
};

paint(0);

const settle = (shouldOpen) => {
  if (shouldOpen) {
    gsap.to(panel, { x: 0, duration: 1.15, ease: SETTLE, overwrite: 'auto' });
    gsap.to(scrim, { opacity: 0.42, duration: 0.45, ease: 'power2.out', overwrite: 'auto' });
    scrim.style.pointerEvents = 'auto';
  } else {
    gsap.to(panel, { x: -PANEL_W, duration: 0.6, ease: 'power3.in', overwrite: 'auto' });
    gsap.to(scrim, { opacity: 0, duration: 0.4, ease: 'power2.out', overwrite: 'auto' });
    scrim.style.pointerEvents = 'none';
  }
};

const velocity = () => {
  const last = samples[samples.length - 1];
  const first = samples.find((s) => last.t - s.t <= 120) || samples[0];
  const dt = (last.t - first.t) / 1000;
  return dt > 0.016 ? (last.x - first.x) / dt : 0;
};

handle.addEventListener('pointerdown', (event) => {
  dragging = true;
  moved = 0;
  pull = 0;
  startX = event.clientX;
  samples = [{ x: event.clientX, t: event.timeStamp }];
  gsap.killTweensOf([panel, scrim]);
  handle.setPointerCapture(event.pointerId);
  event.preventDefault();
});

handle.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const dx = event.clientX - startX;
  moved = Math.max(moved, Math.abs(dx));
  pull = rubber(dx);
  paint(pull);
  samples.push({ x: event.clientX, t: event.timeStamp });
  if (samples.length > 10) samples.shift();
});

const endDrag = (event) => {
  if (!dragging) return;
  dragging = false;
  if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
  if (moved < 8) {
    settle(true); // a plain tap pops the panel open
    return;
  }
  settle(pull > PANEL_W * OPEN_AT || velocity() > FLING);
};

handle.addEventListener('pointerup', endDrag);
handle.addEventListener('pointercancel', endDrag);
scrim.addEventListener('click', () => settle(false));
closeBtn.addEventListener('click', () => settle(false));
