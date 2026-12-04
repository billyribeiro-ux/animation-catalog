/**
 * Sortable table with an animated reorder. Clicking a header flips its chevron through half a
 * turn and GSAP Flip carries every row to its new position, so a re-sort reads as motion
 * instead of an instant jump. Clicking the active header again reverses the direction and
 * flips the chevron back.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const FLIP = 1.5;    // seconds the rows take to reach their new order
const STAGGER = 0.03; // seconds between rows
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const LABELS = {
  invoice: 'Invoice number',
  client: 'Client name',
  issued: 'Issue date',
  status: 'Status',
  amount: 'Amount',
};

const body = document.querySelector('[data-rows]');
const note = document.querySelector('[data-note]');
const heads = [...document.querySelectorAll('.th')];

let active = 'issued';
let dir = 1; // 1 ascending, -1 descending

const value = (row, key) => {
  const raw = row.dataset[key];
  const asNumber = Number(raw);
  return Number.isNaN(asNumber) ? raw : asNumber;
};

const sortedRows = () =>
  [...body.children].sort((a, b) => {
    const va = value(a, active);
    const vb = value(b, active);
    const cmp = typeof va === 'string' ? va.localeCompare(vb) : va - vb;
    return cmp * dir;
  });

function sort(key) {
  if (key === active) {
    dir = -dir;
  } else {
    active = key;
    dir = key === 'issued' ? 1 : -1;
  }

  const rows = [...body.children];
  const state = Flip.getState(rows);
  sortedRows().forEach((row) => body.appendChild(row));
  Flip.from(state, { duration: FLIP, ease: EASE, stagger: STAGGER });

  heads.forEach((head) => {
    const on = head.dataset.key === active;
    head.classList.toggle('active', on);
    head.setAttribute('aria-sort', on ? (dir === 1 ? 'ascending' : 'descending') : 'none');
  });
  note.textContent = `${LABELS[active]} — ${dir === 1 ? 'ascending' : 'descending'}`;
}

heads.forEach((head) => {
  head.addEventListener('click', () => sort(head.dataset.key));
});
