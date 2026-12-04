/**
 * Batch stagger swap for paginated lists.
 *
 * The list owns a fixed set of row slots. A pagination click runs each slot through its
 * own out / swap / in sequence, offset row by row: rows leave to the left, their content
 * is exchanged while the slot is invisible, and the new row arrives from the right while
 * later rows are still leaving. Every slot keeps its size, so the page never jumps.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUT_DISTANCE = 56;   // px a row travels left as it leaves
const OUT_DURATION = 0.4;  // seconds one row takes to leave
const ROW_STAGGER = 0.06;  // seconds between rows leaving, and between rows arriving
const IN_DISTANCE = 76;    // px the new batch starts to the right
const IN_DURATION = 0.6;   // seconds one row takes to arrive
const SWAP_LAG = 0.05;     // seconds between a row leaving and its new content arriving
const EASE_OUT = 'power2.in';
const EASE_IN = 'power3.out';
// ---------------------------------------------------------------------------------------------

const ORDERS = [
  [
    { name: 'Studio poster run', no: '#2214', date: 'Jun 12', amount: '$148.00', status: 'paid', img: 1 },
    { name: 'Field Notes, set of three', no: '#2213', date: 'Jun 12', amount: '$64.00', status: 'paid', img: 2 },
    { name: 'Linen wrap, large', no: '#2212', date: 'Jun 11', amount: '$96.50', status: 'pending', img: 3 },
    { name: 'Risograph zine, 40 pp', no: '#2211', date: 'Jun 10', amount: '$32.00', status: 'paid', img: 4 },
    { name: 'Letterpress cards, 100', no: '#2210', date: 'Jun 09', amount: '$210.00', status: 'paid', img: 5 },
    { name: 'Custom plates, brass', no: '#2209', date: 'Jun 08', amount: '$388.00', status: 'draft', img: 6 },
  ],
  [
    { name: 'Mono print, framed', no: '#2208', date: 'Jun 07', amount: '$175.00', status: 'paid', img: 7 },
    { name: 'Calendar proof round', no: '#2207', date: 'Jun 06', amount: '$58.00', status: 'pending', img: 8 },
    { name: 'Book cloth sample pack', no: '#2206', date: 'Jun 05', amount: '$24.00', status: 'paid', img: 1 },
    { name: 'Poster tube, kraft', no: '#2205', date: 'Jun 05', amount: '$12.00', status: 'paid', img: 3 },
    { name: 'Edition of fifty', no: '#2204', date: 'Jun 04', amount: '$520.00', status: 'draft', img: 5 },
    { name: 'Die-cut sleeves', no: '#2203', date: 'Jun 03', amount: '$86.00', status: 'paid', img: 2 },
  ],
  [
    { name: 'Photo book, 120 pp', no: '#2202', date: 'Jun 02', amount: '$342.00', status: 'pending', img: 4 },
    { name: 'Paper swatch deck', no: '#2201', date: 'Jun 01', amount: '$18.00', status: 'paid', img: 6 },
    { name: 'Large format scan', no: '#2200', date: 'May 31', amount: '$45.00', status: 'paid', img: 8 },
    { name: 'Boxed notecards', no: '#2199', date: 'May 30', amount: '$74.00', status: 'paid', img: 2 },
    { name: 'Screen print, triptych', no: '#2198', date: 'May 29', amount: '$265.00', status: 'draft', img: 7 },
    { name: 'Binding run, smyth', no: '#2197', date: 'May 28', amount: '$198.50', status: 'paid', img: 5 },
  ],
];
const STATUS_LABEL = { paid: 'Paid', pending: 'Pending', draft: 'Draft' };

const rows = gsap.utils.toArray('.ledger .row');
const pageLabel = document.querySelector('[data-page]');

let page = 0;
let busy = false;

function paint(row, order) {
  row.querySelector('img').src = `/assets/abstract-${String(order.img).padStart(2, '0')}.jpg`;
  row.querySelector('[data-name]').textContent = order.name;
  row.querySelector('[data-meta]').textContent = `${order.no} · ${order.date}`;
  row.querySelector('[data-amount]').textContent = order.amount;
  const chip = row.querySelector('[data-chip]');
  chip.className = `chip ${order.status}`;
  chip.textContent = STATUS_LABEL[order.status];
}

rows.forEach((row, index) => paint(row, ORDERS[0][index]));
pageLabel.textContent = `Page 1 of ${ORDERS.length}`;

function move(direction) {
  if (busy) return;
  busy = true;
  page = (page + direction + ORDERS.length) % ORDERS.length;
  const batch = ORDERS[page];
  const timeline = gsap.timeline({ onComplete: () => { busy = false; } });
  // Each slot runs its own out / swap / in sequence, offset by the stagger: the wave of
  // leaving rows overlaps the wave of arriving ones, so the list never reads as empty.
  rows.forEach((row, index) => {
    const at = index * ROW_STAGGER;
    timeline.to(row, { x: -OUT_DISTANCE, autoAlpha: 0, duration: OUT_DURATION, ease: EASE_OUT }, at);
    timeline.add(() => paint(row, batch[index]), at + OUT_DURATION + 0.01);
    timeline.fromTo(
      row,
      { x: IN_DISTANCE, autoAlpha: 0 },
      { x: 0, autoAlpha: 1, duration: IN_DURATION, ease: EASE_IN },
      at + OUT_DURATION + SWAP_LAG
    );
  });
  timeline.add(() => {
    pageLabel.textContent = `Page ${page + 1} of ${ORDERS.length}`;
  }, 0.3);
}

document.querySelector('[data-prev]').addEventListener('click', () => move(-1));
document.querySelector('[data-next]').addEventListener('click', () => move(1));
