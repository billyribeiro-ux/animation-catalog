/**
 * Habit tracker grid. Clicking a cell closes out that whole day: the day's cells fill one
 * after another in a staggered wave starting from the cell you clicked, each popping its
 * ember gradient and check mark; the streak counter ticks up with a scale pulse, a "+1"
 * chip floats off the number, and the flame does a happy pulse. Clicking a completed day
 * clears it again in reverse and ticks the streak back down. The flame flickers ambiently.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 7;
const STAGGER = 0.07; // seconds between cells in the fill wave
const POP_TIME = 0.45; // seconds for one cell's pop
const TICK_TIME = 0.7; // seconds for the streak counter to roll to its new value
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const streakEl = document.querySelector('[data-streak]');
const popEl = document.querySelector('[data-pop]');
const flameWrap = document.querySelector('.flame-wrap');
const flame = document.querySelector('[data-flame]');
const glow = document.querySelector('[data-glow]');
const cells = [...grid.querySelectorAll('.cell')];

let streak = 2;

// Ambient flame flicker: two overlapping loops so the movement never looks mechanical.
gsap.to(flame, { scaleY: 1.08, skewX: 2.2, duration: 0.42, repeat: -1, yoyo: true, ease: 'sine.inOut', transformOrigin: '50% 100%' });
gsap.to(flame, { rotation: 1.6, duration: 1.3, repeat: -1, yoyo: true, ease: 'sine.inOut' });
gsap.fromTo(glow, { opacity: 0.7, scale: 1 }, { opacity: 0.4, scale: 1.16, duration: 1.05, repeat: -1, yoyo: true, ease: 'sine.inOut' });

const column = (c) => cells.filter((cell) => Number(cell.dataset.col) === c);
const isFull = (c) => column(c).every((cell) => cell.classList.contains('filled'));

function nearestCell(event) {
  let best = null;
  let bestD = Infinity;
  for (const cell of cells) {
    const rect = cell.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = cell;
    }
  }
  return best;
}

function tickStreak(next, up) {
  const from = streak;
  streak = next;
  const counter = { v: from };
  gsap.to(counter, {
    v: next,
    duration: TICK_TIME,
    ease: 'power2.out',
    onUpdate: () => {
      streakEl.textContent = Math.round(counter.v);
    },
  });
  gsap.fromTo(streakEl, { scale: 1 }, { scale: 1.22, duration: 0.2, yoyo: true, repeat: 1, ease: 'power2.out', overwrite: 'auto' });
  popEl.textContent = up ? '+1' : '−1';
  popEl.style.color = up ? '#e8541d' : '#a89a78';
  gsap.killTweensOf(popEl);
  gsap.fromTo(popEl, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: -18, duration: 0.9, ease: 'power2.out' });
  gsap.to(popEl, { autoAlpha: 0, duration: 0.3, delay: 0.75 });
  gsap.fromTo(flameWrap, { scale: 1 }, { scale: up ? 1.18 : 0.92, duration: 0.22, yoyo: true, repeat: 1, ease: 'power2.out', overwrite: 'auto' });
}

grid.addEventListener('click', (event) => {
  const clicked = event.target.closest('.cell') || nearestCell(event);
  if (!clicked) return;
  const col = Number(clicked.dataset.col);
  const fromRow = Number(clicked.dataset.row);
  const filling = !isFull(col);

  const list = column(col);
  const order = [];
  for (let i = 0; i < list.length; i += 1) order.push(list[(fromRow + i) % list.length]);

  const timeline = gsap.timeline();
  order.forEach((cell, i) => {
    const at = i * STAGGER;
    if (filling) {
      timeline.call(() => cell.classList.add('filled'), null, at);
      timeline.fromTo(cell, { scale: 0.55 }, { scale: 1, duration: POP_TIME, ease: 'back.out(2)', overwrite: 'auto' }, at);
    } else {
      timeline.call(() => cell.classList.remove('filled'), null, at);
      timeline.fromTo(cell, { scale: 1 }, { scale: 0.88, duration: 0.16, ease: 'power2.in', overwrite: 'auto' }, at);
      timeline.to(cell, { scale: 1, duration: 0.32, ease: 'back.out(2)' }, at + 0.16);
    }
  });

  const fullColumns = [0, 1, 2, 3, 4, 5, 6].filter((c) => (c === col ? filling : isFull(c))).length;
  timeline.call(() => tickStreak(fullColumns, filling), null, order.length * STAGGER + 0.2);
});
