/**
 * Gantt reschedule: dragging a task bar moves it in whole-day snaps while elbow
 * dependency lines redraw to its successor live (turning red on overlap) and a chip
 * reads the new dates. The today marker stays pinned as the reference.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DAY_W = 42; // pixels per day
const DAYS_TOTAL = 24; // timeline covers Apr 1 .. Apr 24
const GUTTER = 170; // label column width
const ROW_H = 54;
const TODAY = 9; // day the today marker sits on
const MONTH = 'Apr';
const TASKS = [
  { key: 'discovery', row: 0, name: 'Discovery', start: 1, end: 5 },
  { key: 'design', row: 1, name: 'Design system', start: 4, end: 11 },
  { key: 'frontend', row: 2, name: 'Frontend build', start: 14, end: 19 },
  { key: 'content', row: 3, name: 'Content pass', start: 8, end: 13 },
  { key: 'qa', row: 4, name: 'QA & a11y', start: 19, end: 23 },
  { key: 'release', row: 5, name: 'Release', start: 23, end: 24, dark: true },
];
const DEPS = [
  ['design', 'frontend'],
  ['frontend', 'qa'],
  ['qa', 'release'],
];
// ---------------------------------------------------------------------------------------------

const TIMELINE_W = DAYS_TOTAL * DAY_W;
const readout = document.querySelector('[data-readout]');
const rowsBox = document.querySelector('[data-rows]');
const scale = document.querySelector('[data-scale]');
const depSvg = document.querySelector('[data-deps]');
const lanes = [...rowsBox.querySelectorAll('.lane')];
const byKey = {};
const bars = {};

const xOf = (day) => (day - 1) * DAY_W;
const barLabel = (task) =>
  `${task.name}${(task.end - task.start + 1) * DAY_W >= 150 ? ` · ${MONTH} ${task.start}–${task.end}` : ''}`;

// Scale ticks: label every second day.
for (let d = 1; d <= DAYS_TOTAL; d++) {
  const tick = document.createElement('i');
  tick.style.left = `${xOf(d) + DAY_W}px`;
  scale.appendChild(tick);
  if (d % 2 === 1) {
    const label = document.createElement('span');
    label.textContent = d === 1 ? `${MONTH} 1` : String(d);
    if (d === 1) label.classList.add('month');
    label.style.left = `${xOf(d) + DAY_W / 2}px`;
    scale.appendChild(label);
  }
}

// Weekend shading.
[6, 7, 13, 14, 20, 21].forEach((d) => {
  const shade = document.createElement('div');
  shade.className = 'shade';
  shade.style.left = `${xOf(d)}px`;
  shade.style.width = `${DAY_W}px`;
  rowsBox.appendChild(shade);
});

// Bars.
TASKS.forEach((task) => {
  const bar = document.createElement('div');
  bar.className = task.dark ? 'bar dark' : 'bar';
  bar.dataset.task = task.key;
  bar.textContent = barLabel(task);
  lanes[task.row].appendChild(bar);
  bars[task.key] = bar;
  task.el = bar;
  place(task);
});

function place(task) {
  task.el.style.left = `${xOf(task.start)}px`;
  task.el.style.width = `${(task.end - task.start + 1) * DAY_W}px`;
}

// Today marker.
const today = document.querySelector('[data-today]');
today.style.left = `${GUTTER + xOf(TODAY)}px`;

// Dependency lines, recomputed from live bar positions.
const depPaths = DEPS.map(([a, b]) => {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('marker-end', 'url(#arr)');
  depSvg.appendChild(path);
  return { path, a, b };
});

function renderDeps() {
  depPaths.forEach(({ path, a, b }) => {
    const A = TASKS.find((t) => t.key === a);
    const B = TASKS.find((t) => t.key === b);
    const x1 = xOf(A.end + 1);
    const x2 = xOf(B.start);
    const y1 = A.row * ROW_H + ROW_H / 2;
    const y2 = B.row * ROW_H + ROW_H / 2;
    const conflict = x2 - x1 < 14;
    path.setAttribute('d', `M ${x1} ${y1} L ${x1 + 10} ${y1} L ${x1 + 10} ${y2} L ${Math.max(x2 - 8, x1 - 40)} ${y2}`);
    path.setAttribute('marker-end', conflict ? 'url(#arr-v)' : 'url(#arr)');
    path.classList.toggle('viol', conflict);
  });
}
renderDeps();

const idleReadout = () => {
  readout.textContent = `Sprint 2 · day ${TODAY} of ${DAYS_TOTAL} · ${TASKS.length} tasks`;
};
idleReadout();

// Drag: whole-day snaps, deps and readout update during the move.
let drag = null;
TASKS.forEach((task) => {
  task.el.addEventListener('pointerdown', (down) => {
    down.preventDefault();
    task.el.setPointerCapture(down.pointerId);
    drag = { task, originX: down.clientX, from: task.start, span: task.end - task.start };
    task.el.classList.add('dragging');
  });
  task.el.addEventListener('pointermove', (move) => {
    if (!drag || drag.task !== task) return;
    const shift = Math.round((move.clientX - drag.originX) / DAY_W);
    const start = Math.min(Math.max(drag.from + shift, 1), DAYS_TOTAL - drag.span);
    if (start === task.start) return;
    task.start = start;
    task.end = start + drag.span;
    task.el.textContent = barLabel(task);
    place(task);
    renderDeps();
    readout.textContent = `${task.name} → ${MONTH} ${task.start}–${task.end}`;
  });
  const drop = () => {
    if (!drag || drag.task !== task) return;
    drag = null;
    task.el.classList.remove('dragging');
  };
  task.el.addEventListener('pointerup', drop);
  task.el.addEventListener('pointercancel', drop);
});

// Entrance.
gsap.from('.bar', { scaleX: 0, transformOrigin: '0% 50%', duration: 0.7, stagger: 0.07, ease: 'power3.out', delay: 0.1 });
gsap.from('.row, .scalehead span', { autoAlpha: 0, duration: 0.45, stagger: 0.035, ease: 'power1.out' });
