/**
 * Date picker month slide. The next and previous arrows swap the month grid with a clean
 * horizontal push — the old grid slides out while the new one slides in, and the month label
 * rolls through a clipped window in the same beat. Days keep nightly prices; a seeded stay is
 * shown as a connected highlighted range, and clicking days paints a new range.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 1.7;           // seconds for the month swap
const NIGHT_RATE = 148;      // euros per night for the total readout
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
// ---------------------------------------------------------------------------------------------

const grids = document.querySelector('[data-grids]');
const label = document.querySelector('[data-label]');
const rangeNote = document.querySelector('[data-range-note]');
const sumLabel = document.querySelector('[data-sum]');

const today = new Date();
let viewY = today.getFullYear();
let viewM = today.getMonth();
const TODAY = viewY * 10000 + (viewM + 1) * 100 + today.getDate();
// A seeded stay: the 12th to the 16th of the opening month.
let anchor = viewY * 10000 + (viewM + 1) * 100 + 12;
let endpoint = viewY * 10000 + (viewM + 1) * 100 + 16;

const serial = (y, m, d) => y * 10000 + (m + 1) * 100 + d;
const price = (s) => 118 + ((s * 7919) % 13) * 5;

function paintRange(grid) {
  grid.querySelectorAll('.day').forEach((cell) => {
    const s = Number(cell.dataset.serial);
    if (!s) return;
    const inRange = s >= anchor && s <= endpoint;
    cell.classList.toggle('sel', inRange);
    cell.classList.toggle('anchor', inRange && s === anchor);
    cell.classList.toggle('endpoint', inRange && s === endpoint);
  });
}

function buildMonth(y, m) {
  const grid = document.createElement('div');
  grid.className = 'grid';
  const offset = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  for (let i = 0; i < 42; i++) {
    const day = i - offset + 1;
    const cell = document.createElement('button');
    cell.className = 'day';
    if (day >= 1 && day <= days) {
      const s = serial(y, m, day);
      cell.dataset.serial = s;
      cell.innerHTML = '<span class="num">' + day + '</span><span class="price">€' + price(s) + '</span>';
      if (s === TODAY) cell.classList.add('today');
    } else {
      cell.classList.add('blank');
      cell.disabled = true;
    }
    grid.appendChild(cell);
  }
  paintRange(grid);
  return grid;
}

function nightsBetween(a, b) {
  const toMs = (s) => new Date(Math.floor(s / 10000), Math.floor((s % 10000) / 100) - 1, s % 100).getTime();
  return Math.max(1, Math.round((toMs(b) - toMs(a)) / 86400000));
}

function refreshFoot() {
  const nights = nightsBetween(anchor, endpoint);
  rangeNote.textContent = nights + (nights === 1 ? ' night selected' : ' nights selected');
  sumLabel.textContent = '€' + (nights * NIGHT_RATE);
}
refreshFoot();

let current = buildMonth(viewY, viewM);
grids.appendChild(current);
label.querySelector('span').textContent = MONTHS[viewM] + ' ' + viewY;

let busy = false;
function rollLabel(dir) {
  const old = label.querySelector('span');
  const next = document.createElement('span');
  next.textContent = MONTHS[viewM] + ' ' + viewY;
  label.appendChild(next);
  gsap.set(next, { yPercent: 115 * dir });
  gsap.to(next, { yPercent: 0, duration: SLIDE, ease: 'power2.inOut' });
  gsap.to(old, { yPercent: -115 * dir, duration: SLIDE, ease: 'power2.inOut', onComplete: () => old.remove() });
}

function slide(dir) {
  if (busy) return;
  busy = true;
  viewM += dir;
  if (viewM > 11) { viewM = 0; viewY++; }
  if (viewM < 0) { viewM = 11; viewY--; }
  const incoming = buildMonth(viewY, viewM);
  grids.appendChild(incoming);
  gsap.set(incoming, { xPercent: 106 * dir });
  const outgoing = current;
  current = incoming;
  rollLabel(dir);
  gsap.to(outgoing, { xPercent: -106 * dir, duration: SLIDE, ease: 'power2.inOut' });
  gsap.to(incoming, {
    xPercent: 0,
    duration: SLIDE,
    ease: 'power2.inOut',
    onComplete() {
      outgoing.remove();
      busy = false;
    },
  });
}

document.querySelector('[data-next]').addEventListener('click', () => slide(1));
document.querySelector('[data-prev]').addEventListener('click', () => slide(-1));

grids.addEventListener('click', (event) => {
  const cell = event.target.closest('.day');
  if (!cell || cell.classList.contains('blank')) return;
  const s = Number(cell.dataset.serial);
  if (anchor !== null && endpoint !== null) {
    anchor = s;
    endpoint = null;
  } else if (s < anchor) {
    endpoint = anchor;
    anchor = s;
  } else {
    endpoint = s;
  }
  grids.querySelectorAll('.grid').forEach(paintRange);
  if (endpoint !== null) refreshFoot();
  else {
    rangeNote.textContent = 'Choose a check-out day';
    sumLabel.textContent = '—';
  }
});
