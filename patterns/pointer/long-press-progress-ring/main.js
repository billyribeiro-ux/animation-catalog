/**
 * Long-press progress ring. Holding the pointer down fills an SVG ring clockwise while the
 * label counts up; letting go early drains the ring back. Completing the hold snaps the ring
 * full, fires a haptic-like jitter with three radiating pulse waves, and swaps the button to
 * its published state. The ring's dash offset is the only animated geometry, updated in a
 * frame loop that sleeps once nothing is holding or draining.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HOLD_MS = 1500; // how long the pointer must stay down to complete
const DRAIN_SECONDS = 0.45; // how fast an interrupted hold unwinds
const RING_C = 452.39; // circumference of the r=72 ring
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const hold = document.querySelector('[data-hold]');
const fill = hold.querySelector('[data-fill]');
const pct = hold.querySelector('[data-pct]');
const micro = document.querySelector('[data-micro]');
const waves = [...hold.querySelectorAll('.waves i')];

let p = 0;
let holding = false;
let done = false;
let pressStart = 0;
let rafId = 0;
let last = 0;

const MESSAGES = {
  idle: 'Press and hold to publish',
  holding: 'Keep holding…',
  released: 'Released too soon — try again',
  done: 'Live — vol. 9 is out',
};

function apply() {
  fill.style.strokeDashoffset = (RING_C * (1 - p)).toFixed(2);
  const label = p > 0.004 ? `${Math.round(p * 100)}%` : 'Hold';
  if (pct.textContent !== label) pct.textContent = label;
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (holding) {
    p = Math.min(1, (now - pressStart) / HOLD_MS);
    if (p >= 1) {
      complete();
      rafId = 0;
      return;
    }
  } else {
    p = Math.max(0, p - dt / DRAIN_SECONDS);
  }

  apply();
  if (holding || p > 0) {
    rafId = requestAnimationFrame(frame);
  } else {
    micro.textContent = MESSAGES.idle;
    rafId = 0;
  }
}

function wake() {
  if (!rafId) {
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  }
}

function complete() {
  done = true;
  holding = false;
  hold.classList.remove('holding');
  hold.classList.add('done');
  fill.style.strokeDashoffset = '0';
  micro.textContent = MESSAGES.done;

  if (reduced) return;

  hold.animate(
    [
      { transform: 'translate(0px, 0px)' },
      { transform: 'translate(-2px, 1px)' },
      { transform: 'translate(2px, -1px)' },
      { transform: 'translate(-1px, 0px)' },
      { transform: 'translate(0px, 0px)' },
    ],
    { duration: 240, easing: 'linear' }
  );
  waves.forEach((wave, i) => {
    wave.animate(
      [
        { transform: 'scale(0.72)', opacity: 0.55 },
        { transform: 'scale(1.75)', opacity: 0 },
      ],
      { duration: 880, delay: i * 150, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
    );
  });
}

hold.addEventListener('pointerdown', (event) => {
  if (done) return;
  event.preventDefault();
  holding = true;
  pressStart = performance.now();
  hold.classList.add('holding');
  micro.textContent = MESSAGES.holding;
  wake();
});

function release() {
  if (!holding || done) return;
  holding = false;
  hold.classList.remove('holding');
  micro.textContent = MESSAGES.released;
}

window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

apply();
