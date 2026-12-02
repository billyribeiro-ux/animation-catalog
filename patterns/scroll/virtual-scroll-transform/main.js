/**
 * Virtual scroll: wheel and touch never move the page natively. Their deltas add to a target, a
 * requestAnimationFrame loop eases a current value toward it, and a fixed content layer is
 * translated by that value. A slim custom track stands in for the native scrollbar.
 *
 * The document keeps a real scroll range (a spacer), so window.scrollTo, keyboard scrolling and
 * assistive technology keep working: whatever moves the native position becomes the new target,
 * and the loop writes the eased value back so the two never drift apart.
 */

// --- Tunables ---------------------------------------------------------------------------------
const EASE = 14; // per second; larger is snappier. Time-based, so the feel survives low frame rates
const WHEEL_MULTIPLIER = 1; // page pixels per wheel pixel
const TOUCH_MULTIPLIER = 1.5; // page pixels per finger pixel
const SNAP = 0.1; // px; closer than this to the target, land exactly on it
// ---------------------------------------------------------------------------------------------

const content = document.querySelector('[data-content]');
const spacer = document.querySelector('[data-spacer]');
const track = document.querySelector('[data-track]');
const thumb = document.querySelector('[data-thumb]');
const percent = document.querySelector('[data-percent]');

let limit = 0; // furthest the page can scroll
let target = 0; // where the input wants to be
let current = 0; // where the layer is drawn; eased toward target
let written = -1; // last native position this loop set itself
let thumbHeight = 0;
let thumbTravel = 0;
let dragging = false;
let touchY = 0;
let last = performance.now();

const clamp = (value) => Math.min(limit, Math.max(0, value));

// The spacer is exactly as tall as the fixed layer; the thumb shows the viewport's share of it.
const measure = () => {
  const height = content.offsetHeight;
  spacer.style.height = `${height}px`;
  limit = Math.max(0, height - window.innerHeight);
  target = clamp(target);
  current = clamp(current);
  thumbHeight = limit > 0 ? Math.max(44, (window.innerHeight / height) * track.clientHeight) : track.clientHeight;
  thumbTravel = track.clientHeight - thumbHeight;
  thumb.style.height = `${thumbHeight}px`;
};
new ResizeObserver(measure).observe(content);
window.addEventListener('resize', measure);
measure();
current = clamp(window.scrollY);

// Wheel input is consumed here instead of scrolling the document.
window.addEventListener(
  'wheel',
  (event) => {
    if (event.ctrlKey) return; // pinch to zoom
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? window.innerHeight : 1;
    target = clamp(target + event.deltaY * unit * WHEEL_MULTIPLIER);
  },
  { passive: false }
);

// One finger drags the page; anything more (a pinch) is left to the browser.
window.addEventListener('touchstart', (event) => (touchY = event.touches[0].clientY), { passive: true });
window.addEventListener(
  'touchmove',
  (event) => {
    if (event.touches.length !== 1 || event.scale !== 1) return;
    event.preventDefault();
    target = clamp(target + (touchY - event.touches[0].clientY) * TOUCH_MULTIPLIER);
    touchY = event.touches[0].clientY;
  },
  { passive: false }
);

// The custom track: press anywhere on it to send the target there, then drag to steer.
const moveTo = (clientY) => {
  const rect = track.getBoundingClientRect();
  const along = thumbTravel > 0 ? (clientY - rect.top - thumbHeight / 2) / thumbTravel : 0;
  target = clamp(Math.min(1, Math.max(0, along)) * limit);
};
track.addEventListener('pointerdown', (event) => {
  dragging = true;
  track.setPointerCapture(event.pointerId);
  moveTo(event.clientY);
});
track.addEventListener('pointermove', (event) => dragging && moveTo(event.clientY));
const release = () => (dragging = false);
track.addEventListener('pointerup', release);
track.addEventListener('pointercancel', release);

function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;

  // Somebody else moved the native position since the last frame (keyboard, window.scrollTo, a
  // find-in-page jump): adopt it as the target.
  if (window.scrollY !== written) target = clamp(window.scrollY);

  current += (target - current) * (1 - Math.exp(-EASE * dt));
  if (Math.abs(target - current) < SNAP) current = target;
  content.style.transform = `translate3d(0, ${-current.toFixed(2)}px, 0)`;

  // Write the eased position back, so the native position never disagrees with what is drawn.
  const page = Math.round(current);
  if (page !== written) {
    written = page;
    window.scrollTo(0, page);
  }

  const progress = limit > 0 ? current / limit : 0;
  thumb.style.transform = `translate3d(0, ${(progress * thumbTravel).toFixed(1)}px, 0)`;
  percent.textContent = String(Math.round(progress * 100)).padStart(3, '0');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
