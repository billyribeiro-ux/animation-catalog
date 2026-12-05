/**
 * Table columns sticky lock.
 *
 * A wide comparison matrix lives in its own horizontal scroller; the gate only scrolls the
 * window, so a scrubbed ScrollTrigger copies vertical progress into the scroller's
 * scrollLeft. The first three columns are real sticky table cells with cumulative left
 * offsets, so they lock against the left edge one by one while the remaining columns keep
 * sliding beneath them. A column is flagged .locked (spine shadow, accent border) once its
 * sticky offset has engaged.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the matrix lags behind vertical scroll
const LOCK_WIDTH = 240; // width of a lockable column, and the scroll distance per lock
const LOCKABLE = 3; // leading columns that lock to the left edge
// ---------------------------------------------------------------------------------------------

const COLS = [
  { label: 'Model', cls: 'model' },
  { label: 'Motor', cls: 'plain' },
  { label: 'Price', cls: 'plain' },
  { label: 'Torque', cls: 'plain' },
  { label: 'Range', cls: 'plain' },
  { label: 'Top speed', cls: 'plain' },
  { label: 'Fast charge', cls: 'plain' },
  { label: 'Cargo', cls: 'plain' },
  { label: 'Score', cls: 'score' },
];

const ROWS = [
  { name: 'Aster R', dot: '#2f5d50', cells: ['180 kW', '$41,900', '310 Nm', '480 km', '205 km/h', '24 min', '520 L', '8.7'] },
  { name: 'Bolide S', dot: '#b0451a', cells: ['240 kW', '$52,300', '420 Nm', '420 km', '240 km/h', '19 min', '440 L', '9.1'] },
  { name: 'Corvid X', dot: '#14344e', cells: ['150 kW', '$36,700', '260 Nm', '520 km', '180 km/h', '28 min', '610 L', '8.2'] },
  { name: 'Delta Q', dot: '#8a6d1d', cells: ['200 kW', '$47,150', '340 Nm', '450 km', '210 km/h', '22 min', '505 L', '8.9'] },
  { name: 'Ember GT', dot: '#6b2f8a', cells: ['320 kW', '$68,000', '560 Nm', '390 km', '260 km/h', '17 min', '380 L', '9.4'] },
  { name: 'Fenn L', dot: '#3a3a3a', cells: ['120 kW', '$31,200', '220 Nm', '560 km', '165 km/h', '31 min', '640 L', '7.8'] },
];

const scroller = document.querySelector('[data-scroller]');
const readout = document.querySelector('[data-readout]');
const travelReadout = document.querySelector('[data-travel-readout]');
const fill = document.querySelector('[data-fill]');

const table = document.createElement('table');
table.style.width = `${COLS.length * LOCK_WIDTH}px`;
const thead = document.createElement('thead');
const headRow = document.createElement('tr');
COLS.forEach((col, index) => {
  const th = document.createElement('th');
  th.textContent = col.label;
  th.dataset.col = String(index);
  if (index < LOCKABLE) {
    th.style.left = `${index * LOCK_WIDTH}px`;
  }
  headRow.appendChild(th);
});
thead.appendChild(headRow);
table.appendChild(thead);

const tbody = document.createElement('tbody');
ROWS.forEach((row) => {
  const tr = document.createElement('tr');
  COLS.forEach((col, index) => {
    const cell = document.createElement('td');
    cell.dataset.col = String(index);
    cell.className = col.cls;
    if (index === 0) {
      const swatch = document.createElement('span');
      swatch.className = 'swatch';
      swatch.style.background = row.dot;
      cell.appendChild(swatch);
      cell.appendChild(document.createTextNode(row.name));
    } else if (index === 2) {
      cell.textContent = row.cells[index - 1];
    } else {
      cell.textContent = row.cells[index - 1];
    }
    if (col.cls === 'score') {
      const hot = parseFloat(row.cells[index - 1]) >= 9;
      cell.classList.toggle('hot', hot);
    }
    if (['plain'].includes(col.cls) && /\s(kW|Nm|km|km\/h|min|L)$/.test(row.cells[index - 1])) {
      const [value, unit] = row.cells[index - 1].split(' ');
      cell.textContent = value;
      const unitSpan = document.createElement('span');
      unitSpan.className = 'unit';
      unitSpan.textContent = unit;
      cell.appendChild(unitSpan);
    }
    if (index < LOCKABLE) {
      cell.style.left = `${index * LOCK_WIDTH}px`;
    }
    tr.appendChild(cell);
  });
  tbody.appendChild(tr);
});
table.appendChild(tbody);
scroller.appendChild(table);

const columnCells = [];
for (let index = 0; index < LOCKABLE; index++) {
  columnCells.push([...table.querySelectorAll(`[data-col="${index}"]`)]);
}

// The identity stack is locked from the first frame; deeper locks engage as scrollLeft grows.
columnCells[0].forEach((cell) => cell.classList.add('locked'));

const maxScroll = () => table.scrollWidth - scroller.clientWidth;

ScrollTrigger.create({
  trigger: '.stage-wrap',
  start: 'top top',
  end: 'bottom bottom',
  scrub: SCRUB,
  invalidateOnRefresh: true,
  onUpdate(self) {
    const progress = self.progress;
    const scrollLeft = Math.round(progress * maxScroll());
    scroller.scrollLeft = scrollLeft;
    let locked = 1;
    for (let index = 1; index < LOCKABLE; index++) {
      const engaged = scrollLeft >= index * LOCK_WIDTH - 2;
      columnCells[index].forEach((cell) => cell.classList.toggle('locked', engaged));
      if (engaged) locked += 1;
    }
    readout.textContent = `columns locked ${locked} / ${LOCKABLE}`;
    travelReadout.textContent = `${Math.round(progress * 100)}%`;
    gsap.set(fill, { scaleX: progress });
  },
});
