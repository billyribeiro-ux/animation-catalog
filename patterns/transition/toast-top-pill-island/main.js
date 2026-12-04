/**
 * Dynamic-island status pill: a small dot at the top of the page blooms into a rich export
 * notification — thumbnail, live percentage, countdown, waveform and a progress hairline —
 * then settles back to a dot when the render finishes.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DOT_SIZE = 18;           // px of the idle dot
const OPEN_W = 372;            // px width of the open island
const OPEN_H = 66;             // px height of the open island
const OPEN_DURATION = 1.1;     // seconds the bloom takes
const PROGRESS_DURATION = 4.6; // seconds the export takes to reach 100 percent
const DONE_HOLD = 1.5;         // seconds the success state holds before collapsing
// ---------------------------------------------------------------------------------------------

const island = document.querySelector('[data-island]');
const body = island.querySelector('[data-body]');
const title = island.querySelector('[data-title]');
const pct = island.querySelector('[data-pct]');
const eta = island.querySelector('[data-eta]');
const fill = island.querySelector('[data-fill]');
const wave = island.querySelector('[data-wave]');
const bars = [...wave.querySelectorAll('i')];
const cancelBtn = island.querySelector('[data-cancel]');
const exportBtn = document.querySelector('[data-export]');

let running = false;
let progressTween = null;
const state = { v: 0 };

gsap.set(island, { xPercent: -50 });

// A little live waveform while the island is open.
gsap.ticker.add((time) => {
  bars.forEach((bar, i) => {
    bar.style.transform = `scaleY(${(0.3 + 0.7 * Math.abs(Math.sin(time * 5 + i * 1.7))).toFixed(3)})`;
  });
});

const render = () => {
  pct.textContent = `${Math.round(state.v)}%`;
  eta.textContent = `${Math.max(0, Math.ceil((PROGRESS_DURATION * (100 - state.v)) / 100))}s`;
  gsap.set(fill, { scaleX: state.v / 100 });
};

function resetIsland() {
  title.textContent = 'Exporting master';
  state.v = 0;
  render();
  gsap.set(fill, { backgroundColor: '#d9481c' });
  running = false;
  exportBtn.classList.remove('busy');
}

function closeIsland() {
  gsap.to(body, { autoAlpha: 0, duration: 0.28, ease: 'power2.in' });
  gsap.to(island, {
    width: DOT_SIZE,
    height: DOT_SIZE,
    duration: 0.7,
    ease: 'power3.inOut',
    delay: 0.15,
    onComplete: resetIsland,
  });
}

function finish() {
  title.textContent = 'Master exported';
  gsap.fromTo(title, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' });
  gsap.set(fill, { scaleX: 1 });
  gsap.to(fill, { backgroundColor: '#6ee7a0', duration: 0.35 });
  gsap.delayedCall(DONE_HOLD, closeIsland);
}

function openIsland() {
  running = true;
  exportBtn.classList.add('busy');
  gsap.to(island, { width: OPEN_W, height: OPEN_H, duration: OPEN_DURATION, ease: 'expo.out', overwrite: 'auto' });
  gsap.to(body, { autoAlpha: 1, duration: 0.35, delay: 0.4, overwrite: 'auto' });
  gsap.fromTo(
    [island.querySelector('.thumb'), island.querySelector('.t-body'), wave, cancelBtn],
    { autoAlpha: 0, y: 10 },
    { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.07, ease: 'power3.out', delay: 0.45, overwrite: 'auto' }
  );
  state.v = 0;
  render();
  progressTween = gsap.to(state, { v: 100, duration: PROGRESS_DURATION, ease: 'power1.inOut', onUpdate: render, onComplete: finish });
}

function cancelExport() {
  if (!running) return;
  progressTween.kill();
  title.textContent = 'Export cancelled';
  gsap.fromTo(title, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 });
  gsap.to(body, { autoAlpha: 0, duration: 0.25, delay: 0.55, ease: 'power2.in' });
  gsap.to(island, { width: DOT_SIZE, height: DOT_SIZE, duration: 0.6, delay: 0.65, ease: 'power3.inOut', onComplete: resetIsland });
}

exportBtn.addEventListener('click', () => {
  if (!running) openIsland();
});
cancelBtn.addEventListener('click', cancelExport);

gsap.from('.pitch > *', { y: 26, autoAlpha: 0, duration: 0.75, ease: 'power3.out', stagger: 0.08 });
gsap.from('.shot', { y: 34, autoAlpha: 0, duration: 0.9, ease: 'power3.out', delay: 0.15 });
