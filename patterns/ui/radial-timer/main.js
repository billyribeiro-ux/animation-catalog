/**
 * Radial timer. The ring is one SVG circle normalised to 100 units; a ticker writes the
 * remaining share as a dash offset, so the ring drains evenly in real time while the digits
 * follow. Extra seconds push the ring back out, the last seconds turn it to warning colour,
 * and a finished rest sweeps the ring once as a signal.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TOTAL = 15; // seconds of rest
const EXTEND = 5; // seconds the plus button adds
const WARN_AT = 3; // seconds left when the ring turns warning colour
const TICK_SCALE = 1.05; // swell of the digits each time the second changes
const TICK_TIME = 0.45; // seconds that swell takes to settle
const SIGNAL_TIME = 1.4; // seconds of the full sweep when the rest ends
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const timer = document.querySelector('[data-timer]');
const ring = document.querySelector('[data-ring]');
const digits = document.querySelector('[data-digits]');
const label = document.querySelector('[data-label]');
const addButton = document.querySelector('[data-add]');
const skipButton = document.querySelector('[data-skip]');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

// endAt is a timestamp, so the timer stays true to wall-clock time however slow the frame rate.
const state = { endAt: 0, span: TOTAL, shown: -1, running: false };
let signal; // the ring sweep that marks a finished rest

function start(seconds) {
  signal?.kill();
  state.endAt = performance.now() + seconds * 1000;
  state.span = seconds;
  state.running = true;
  timer.classList.remove('is-warn');
  label.textContent = 'Rest';
  addButton.textContent = `+${EXTEND}s`;
  skipButton.textContent = 'Skip rest';
}

function finish() {
  state.running = false;
  timer.classList.remove('is-warn');
  label.textContent = 'Rest complete';
  addButton.textContent = 'Restart';
  skipButton.textContent = 'Next exercise';
  // One full turn as a signal, ending back on the empty ring.
  if (!calm) signal = gsap.fromTo(ring, { strokeDashoffset: 0 }, { strokeDashoffset: 100, duration: SIGNAL_TIME, ease: 'power3.inOut' });
}

function tick() {
  if (!state.running) return;
  const left = Math.max(0, (state.endAt - performance.now()) / 1000);
  ring.style.strokeDashoffset = (100 * (1 - left / state.span)).toFixed(3);
  timer.classList.toggle('is-warn', left <= WARN_AT);
  const second = Math.ceil(left);
  if (second !== state.shown) {
    state.shown = second;
    digits.textContent = clock(second);
    if (!calm) gsap.fromTo(digits, { scale: TICK_SCALE }, { scale: 1, duration: TICK_TIME, ease: EASE });
  }
  if (left === 0) finish();
}

addButton.addEventListener('click', () => {
  if (!state.running) return start(TOTAL);
  state.endAt += EXTEND * 1000;
  state.span += EXTEND;
  if (!calm) gsap.fromTo(ring, { opacity: 0.45 }, { opacity: 1, duration: 0.5, ease: 'power2.out' });
});
skipButton.addEventListener('click', () => (state.running ? finish() : start(TOTAL)));

gsap.ticker.add(tick);
if (!calm) gsap.to('.status i', { opacity: 0.25, duration: 0.7, repeat: -1, yoyo: true, ease: 'sine.inOut' });
start(TOTAL);
