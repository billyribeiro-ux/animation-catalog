/**
 * Margin glide: the sidenote rail is fixed to the viewport. Whichever passage the reader is
 * in becomes active; its note glides (exponential smoothing, frame-rate independent) until it
 * sits level with that passage, and the passage lifts to full ink while the other notes recede.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE = 7; // smoothing rate per second; higher snaps faster
const ALIGN = 0.42; // viewport fraction where the active note centres
const PICK_LINE = 0.5; // viewport fraction used to decide the active passage
// ---------------------------------------------------------------------------------------------

const stack = document.querySelector('[data-stack]');
const notes = [...document.querySelectorAll('.note')];
const entries = [...document.querySelectorAll('.entry')];

let centers = [];
let targetY = 0;
let y = 0;
let active = -1;

function measure() {
  centers = notes.map((note) => note.offsetTop + note.offsetHeight / 2);
  if (active >= 0) targetY = window.innerHeight * ALIGN - centers[active];
}

function setActive(index) {
  active = index;
  notes.forEach((note, i) => note.classList.toggle('is-active', i === index));
  entries.forEach((entry, i) => entry.classList.toggle('is-active', i === index));
  targetY = window.innerHeight * ALIGN - centers[index];
}

function pick() {
  const line = window.innerHeight * PICK_LINE;
  let best = 0;
  let bestDist = Infinity;
  entries.forEach((entry, i) => {
    const rect = entry.getBoundingClientRect();
    const dist = Math.abs(rect.top + rect.height / 2 - line);
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  });
  if (best !== active) setActive(best);
}

document.fonts.ready.then(() => {
  measure();
  pick();
  y = targetY; // start level with the first passage; no glide on load
  stack.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;

  gsap.ticker.add((time, deltaMs) => {
    pick();
    const dt = Math.min(deltaMs, 100) / 1000;
    y += (targetY - y) * (1 - Math.exp(-GLIDE * dt));
    stack.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
  });
});

window.addEventListener('resize', measure);
