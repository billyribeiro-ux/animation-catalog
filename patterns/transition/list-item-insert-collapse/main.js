/**
 * Broadcast schedule list. The add control prepends a row that grows from zero height while
 * its details fade down into place; each row's remove control folds it back to nothing.
 * The row's padding and hairline rule live inside its own box, so a collapsing row leaves
 * no gap behind and an expanding one claims its space smoothly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND = 1.25;  // seconds for a new row to reach its full height
const SETTLE = 1.15;  // seconds for a new row's content to fade and settle
const COLLAPSE = 0.8; // seconds for a removed row to fold away
const EASE = 'power2.inOut';
const MAX_ROWS = 8;   // when the list outgrows this, the oldest added row folds away
// ---------------------------------------------------------------------------------------------

const SEED = [
  { time: '20:00', title: 'Opening signal', presenter: 'with the night desk', length: '18 min', status: 'On air', tone: 'live' },
  { time: '20:30', title: 'Harbour weather, twice hourly', presenter: 'with Meta Coric', length: '24 min', status: 'Rehearsal', tone: 'soft' },
  { time: '21:15', title: 'The long interview: cartographers', presenter: 'with Heldur Kalkun', length: '70 min', status: 'On air', tone: 'live' },
  { time: '22:30', title: 'Vinyl only till sunrise', presenter: 'with Sam Ayleward', length: '85 min', status: 'Rehearsal', tone: 'soft' },
];
const POOL = [
  { time: '23:15', title: 'Tape loops at midnight', presenter: 'with Ines Vandal', length: '52 min', status: 'Queued', tone: 'queued' },
  { time: '00:10', title: 'Field notes: harbour microphones', presenter: 'with Rui Saldanha', length: '38 min', status: 'Queued', tone: 'queued' },
  { time: '01:05', title: 'Slow synth hour', presenter: 'with Ada Meretic', length: '61 min', status: 'Queued', tone: 'queued' },
  { time: '02:20', title: 'Listener letters, read warm', presenter: 'with June Okafor', length: '44 min', status: 'Queued', tone: 'queued' },
];

const board = document.querySelector('[data-board]');

function buildRow(data) {
  const row = document.createElement('article');
  row.className = 'row';
  row.innerHTML = `
    <div class="row-in">
      <span class="time">${data.time}</span>
      <span class="what"><strong>${data.title}</strong><small>${data.presenter}</small></span>
      <span class="length">${data.length}</span>
      <span class="pill pill-${data.tone}">${data.status}</span>
      <button class="del" type="button" aria-label="Remove ${data.title}">×</button>
    </div>`;
  return row;
}

function removeRow(row) {
  if (!row || row.dataset.folding) return;
  row.dataset.folding = 'true';
  gsap.to(row.querySelector('.row-in'), { opacity: 0, x: 18, duration: 0.26, ease: 'power2.in' });
  gsap.to(row, { height: 0, duration: COLLAPSE, ease: EASE, delay: 0.1, onComplete: () => row.remove() });
}

let cursor = 0;
function addSession() {
  const data = POOL[cursor++ % POOL.length];
  const row = buildRow(data);
  board.prepend(row);
  gsap.set(row, { height: 'auto' });
  const full = row.offsetHeight;
  gsap.fromTo(row, { height: 0 }, { height: full, duration: EXPAND, ease: EASE, clearProps: 'height' });
  gsap.fromTo(row.querySelector('.row-in'), { opacity: 0, y: -14 }, { opacity: 1, y: 0, duration: SETTLE, ease: 'power2.out', delay: 0.3 });
  gsap.fromTo(row, { backgroundColor: 'rgba(180, 73, 28, 0.16)' }, { backgroundColor: 'rgba(180, 73, 28, 0)', duration: 1.5, ease: 'power2.out', clearProps: 'backgroundColor' });
  const rows = [...board.querySelectorAll('.row')];
  if (rows.length > MAX_ROWS) removeRow(rows[rows.length - 1]);
}

SEED.forEach((data) => board.appendChild(buildRow(data)));
document.querySelector('.add-session').addEventListener('click', addSession);
board.addEventListener('click', (event) => {
  const del = event.target.closest('.del');
  if (del) removeRow(del.closest('.row'));
});
