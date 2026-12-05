/**
 * Keyboard grid navigation. Arrow keys move a floating highlight ring cell to cell through a
 * 6x2 sample grid, wrapping at the edges; each wrap lands with a squash-and-elastic nudge.
 * The status bar announces the focused sample and the on-screen keycaps flash with each move.
 * Arrow keys drive it live; when nobody is typing, an autopilot replays a path (with two edge
 * wraps) so the technique demos itself.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6;
const ROWS = 2;
const STEP_MS = 720; // autopilot: milliseconds between moves
const RESUME_MS = 2600; // autopilot: idle time after a real keypress before it takes over
const MOVE_TIME = 0.42; // seconds for a normal cell-to-cell move
const WRAP_TIME = 0.62; // seconds for a wrapping move (slower, springier)
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const halo = document.querySelector('[data-halo]');
const nameEl = document.querySelector('[data-now-name]');
const metaEl = document.querySelector('[data-now-meta]');
const cells = [...grid.querySelectorAll('.cell')];
const keycaps = new Map(['left', 'up', 'down', 'right'].map((dir) => [dir, document.querySelector(`[data-key='${dir}']`)]));

// Seeded per-cell waveform bars.
cells.forEach((cell, index) => {
  const wave = cell.querySelector('.wave');
  let seed = 11 + index * 7919;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let height = 40;
  for (let bar = 0; bar < 24; bar++) {
    height = Math.max(14, Math.min(100, height + (random() - 0.5) * 46));
    const span = document.createElement('i');
    span.style.height = `${height.toFixed(0)}%`;
    wave.appendChild(span);
  }
});

gsap.from(cells, { y: 16, autoAlpha: 0, duration: 0.5, ease: 'power3.out', stagger: 0.035, delay: 0.05 });

let col = 0;
let rowIndex = 0;
let index = 0;
let paused = false;
let resumeTimer = null;
let step = 0;

function setNow(cell) {
  nameEl.textContent = cell.querySelector('figcaption b').textContent;
  metaEl.textContent = cell.querySelector('figcaption span').textContent.toUpperCase();
  gsap.fromTo([nameEl, metaEl], { y: 7, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.28, ease: 'power2.out', overwrite: 'auto' });
}

function flashKey(dir) {
  const cap = keycaps.get(dir);
  if (!cap) return;
  gsap.fromTo(cap, { backgroundColor: 'rgba(122, 167, 255, 0.45)', boxShadow: '0 0 0 rgba(0,0,0,0.35)' }, { backgroundColor: 'rgba(255, 255, 255, 0.06)', boxShadow: '0 2px 0 rgba(0,0,0,0.35)', duration: 0.38, ease: 'power2.out', overwrite: 'auto' });
}

function select(next, wrapped, dir) {
  const previous = cells[index];
  const cell = cells[next];
  gsap.to(previous, { scale: 1, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
  gsap.to(cell, { scale: 1.045, duration: 0.35, ease: 'back.out(2)', overwrite: 'auto' });
  gsap.to(halo, {
    x: cell.offsetLeft,
    y: cell.offsetTop,
    width: cell.offsetWidth,
    height: cell.offsetHeight,
    duration: wrapped ? WRAP_TIME : MOVE_TIME,
    ease: wrapped ? 'back.out(2.2)' : 'power3.out',
    overwrite: 'auto',
  });
  if (wrapped) {
    // The little elastic nudge: the ring squashes across the seam, then springs back.
    gsap.fromTo(halo, { scaleX: 1.16, scaleY: 0.86 }, { scaleX: 1, scaleY: 1, duration: 0.6, ease: 'elastic.out(1, 0.42)' });
  }
  setNow(cell);
  flashKey(dir);
  index = next;
}

function move(dx, dy) {
  const nextCol = (col + dx + COLS) % COLS;
  const nextRow = (rowIndex + dy + ROWS) % ROWS;
  const wrapped = (dx !== 0 && col + dx !== nextCol) || (dy !== 0 && rowIndex + dy !== nextRow);
  col = nextCol;
  rowIndex = nextRow;
  const dir = dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up';
  select(nextRow * COLS + nextCol, wrapped, dir);
}

// Seat the highlight on the first cell before anything animates.
const first = cells[0];
gsap.set(halo, { x: first.offsetLeft, y: first.offsetTop, width: first.offsetWidth, height: first.offsetHeight });
gsap.set(first, { scale: 1.045 });

const DIRS = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
window.addEventListener('keydown', (event) => {
  const dir = DIRS[event.key];
  if (!dir) return;
  event.preventDefault();
  paused = true;
  clearTimeout(resumeTimer);
  resumeTimer = setTimeout(() => {
    paused = false;
  }, RESUME_MS);
  move(dir[0], dir[1]);
});

// Autopilot: six steps right (the sixth wraps), down, six left (wraps), up — forever.
const PATH = [];
for (let i = 0; i < 6; i++) PATH.push([1, 0]);
PATH.push([0, 1]);
for (let i = 0; i < 6; i++) PATH.push([-1, 0]);
PATH.push([0, -1]);

setInterval(() => {
  if (paused) return;
  const [dx, dy] = PATH[step % PATH.length];
  step += 1;
  move(dx, dy);
}, STEP_MS);

// Ambient: the live dot in the status bar keeps breathing.
gsap.to('[data-dot]', { opacity: 0.35, scale: 0.75, duration: 0.8, repeat: -1, yoyo: true, ease: 'sine.inOut' });

window.addEventListener('resize', () => {
  const cell = cells[index];
  gsap.set(halo, { x: cell.offsetLeft, y: cell.offsetTop, width: cell.offsetWidth, height: cell.offsetHeight });
});
