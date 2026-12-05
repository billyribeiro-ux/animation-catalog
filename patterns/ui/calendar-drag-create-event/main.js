/**
 * Drag-to-create on a week calendar: pressing empty grid space starts an event band
 * that stretches with the pointer, snaps to 15-minute slots and reads its times back
 * live in the header chip; releasing the pointer books it as a titled event.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START_HOUR = 8; // first hour on the grid
const END_HOUR = 17; // last hour on the grid
const HOUR_PX = 56; // pixel height of one hour
const SLOT = 15; // minutes per snap step
const MIN_SPAN = 30; // shortest bookable event, minutes
const NOW_AT = '11:20'; // fixed "now" line on the today column
const TITLES = ['Press check', 'Client call', 'Focus block', 'Studio sync', 'Paper order', 'Proof round'];
// ---------------------------------------------------------------------------------------------

const LABELS = ['Mon 7', 'Tue 8', 'Wed 9', 'Thu 10', 'Fri 11'];
const fmt = (min) => `${Math.floor(min / 60)}:${String(Math.round(min) % 60).padStart(2, '0')}`;
const snapMin = (min) => Math.round(min / SLOT) * SLOT;

const days = document.querySelector('[data-days]');
const gutter = document.querySelector('[data-gutter]');
const chip = document.querySelector('[data-chip]');
const chipText = document.querySelector('[data-chip-text]');
const columns = [...days.querySelectorAll('.day')];

// Gutter hour labels.
for (let h = START_HOUR; h < END_HOUR; h++) {
  const label = document.createElement('span');
  label.textContent = `${h}:00`;
  label.style.top = `${(h - START_HOUR) * HOUR_PX}px`;
  gutter.appendChild(label);
}

// Fixed "now" line on the today column.
const [nowH, nowM] = NOW_AT.split(':').map(Number);
const nowLine = document.createElement('div');
nowLine.className = 'now';
nowLine.style.top = `${((nowH * 60 + nowM) / 60 - START_HOUR) * HOUR_PX}px`;
columns[2].appendChild(nowLine);

// Seeded events, minutes from midnight. Wednesday keeps 9:45–15:00 clear.
const SEED = [
  { day: 0, s: 540, e: 630, t: 'Press check' },
  { day: 0, s: 780, e: 840, t: 'Studio sync' },
  { day: 1, s: 510, e: 660, t: 'Print run' },
  { day: 2, s: 540, e: 585, t: 'Paper order' },
  { day: 2, s: 900, e: 990, t: 'Bindery visit' },
  { day: 3, s: 600, e: 720, t: 'Client call' },
  { day: 4, s: 525, e: 615, t: 'Proofs' },
  { day: 4, s: 840, e: 930, t: 'Pack & ship' },
];
SEED.forEach((ev) => {
  const el = document.createElement('div');
  el.className = 'event';
  el.style.top = `${(ev.s / 60 - START_HOUR) * HOUR_PX + 1}px`;
  el.style.height = `${((ev.e - ev.s) / 60) * HOUR_PX - 2}px`;
  el.innerHTML = `<b>${ev.t}</b><span>${fmt(ev.s)} – ${fmt(ev.e)}</span>`;
  columns[ev.day].appendChild(el);
});

// Drag-to-create.
let draft = null;
let titleTick = 0;

const paint = () => {
  const { el, col, s, e } = draft;
  el.style.top = `${(s / 60 - START_HOUR) * HOUR_PX + 1}px`;
  el.style.height = `${((e - s) / 60) * HOUR_PX - 2}px`;
  el.querySelector('b').textContent = `${fmt(s)} – ${fmt(e)}`;
  chip.hidden = false;
  chipText.textContent = `New event · ${LABELS[+col.dataset.i]} · ${fmt(s)} → ${fmt(e)}`;
};

const pointerMin = (col, clientY) => {
  const box = col.getBoundingClientRect();
  return START_HOUR * 60 + ((clientY - box.top) / HOUR_PX) * 60;
};

columns.forEach((col) => {
  col.addEventListener('pointerdown', (down) => {
    if (draft) return;
    down.preventDefault();
    col.setPointerCapture(down.pointerId);
    const s = snapMin(pointerMin(col, down.clientY));
    const el = document.createElement('div');
    el.className = 'event draft';
    el.innerHTML = '<b></b><span>release to book</span>';
    col.appendChild(el);
    draft = { col, el, s, e: s + SLOT * 2 };
    paint();
  });

  col.addEventListener('pointermove', (move) => {
    if (!draft || draft.col !== col) return;
    const end = snapMin(pointerMin(col, move.clientY));
    draft.e = Math.min(Math.max(end, draft.s + MIN_SPAN), END_HOUR * 60);
    paint();
  });

  const commit = () => {
    if (!draft || draft.col !== col) return;
    const { el, s, e } = draft;
    draft = null;
    const title = TITLES[titleTick++ % TITLES.length];
    el.classList.remove('draft');
    el.innerHTML = `<b>${title}</b><span>${fmt(s)} – ${fmt(e)}</span>`;
    chipText.textContent = `Booked · ${title} · ${LABELS[+col.dataset.i]} ${fmt(s)} → ${fmt(e)}`;
    gsap.from(el, { scaleY: 0.94, transformOrigin: '50% 0%', duration: 0.45, ease: 'back.out(2.2)' });
  };
  col.addEventListener('pointerup', commit);
  col.addEventListener('pointercancel', commit);
});
