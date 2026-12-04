/**
 * Week-strip day picker. An elevated dark pill glides onto the tapped date with an odometer
 * roll of the date number inside it, and the agenda list below crossfades to that day's
 * appointments while the pill is still travelling.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE = 1.35; // seconds the pill takes to reach the tapped date
const EASE = 'power3.inOut';
const SWAP_AT = 0.55; // seconds into the glide when the agenda starts changing
const ROW_FADE = 0.5; // seconds each agenda row takes to arrive
const ROW_STAGGER = 0.12; // seconds between successive rows
// ---------------------------------------------------------------------------------------------

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DATES = ['7 December', '8 December', '9 December', '10 December', '11 December', '12 December', '13 December'];
const AGENDA = [
  [['09:00', 'Team stand-up', 'Studio A'], ['11:30', 'Dentist — Clara', 'Clara Clinic'], ['16:15', 'Pilates reboot', 'Nord Studio']],
  [['10:15', 'Design review', 'Zoom'], ['14:00', 'Portfolio shoot', 'Loft 4']],
  [],
  [['08:30', 'Breakfast with Oskar', 'Café Nord'], ['12:00', 'Physio — shoulder', 'Clara Clinic'], ['18:30', 'Film club: Persona', 'Kino 2']],
  [['09:30', 'Weekly sync', 'Studio A'], ['13:00', 'Lunch with Ada', 'Bistro March']],
  [['11:00', 'Farmers market', 'Old Square'], ['19:00', 'Dinner, the cousins', 'Søster']],
  [],
];

const daysEl = document.querySelector('[data-days]');
const cells = gsap.utils.toArray('.day');
const pill = document.querySelector('[data-pill]');
const nums = document.querySelector('[data-pill-nums]');
const numSpans = nums.querySelectorAll('span');
const titleEl = document.querySelector('[data-agenda-title]');
const countEl = document.querySelector('[data-agenda-count]');
const listEl = document.querySelector('[data-agenda-list]');

let current = 0;
let cellLeft = [];
let swapCall = null;
let selectToken = 0;

function measure() {
  cellLeft = cells.map((cell) => cell.offsetLeft);
  pill.style.width = cells[0].offsetWidth + 'px';
  const h = pill.clientHeight;
  numSpans.forEach((span) => {
    span.style.height = h + 'px';
  });
  gsap.set(pill, { x: cellLeft[current] });
  gsap.set(nums, { y: -current * h });
}

function renderAgenda(index, animate) {
  titleEl.textContent = DAYS[index] + ' ' + DATES[index];
  const rows = AGENDA[index];
  countEl.textContent = rows.length ? rows.length + ' booked' : 'free';
  listEl.innerHTML = '';
  if (!rows.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'Nothing booked — keep it that way.';
    listEl.appendChild(empty);
  } else {
    rows.forEach(([time, what, where]) => {
      const row = document.createElement('div');
      row.className = 'row';
      const t = document.createElement('span');
      t.className = 'time';
      t.textContent = time;
      const w = document.createElement('span');
      w.className = 'what';
      w.textContent = what;
      const wh = document.createElement('span');
      wh.className = 'where';
      wh.textContent = where;
      row.append(t, w, wh);
      listEl.appendChild(row);
    });
  }
  if (animate) {
    gsap.from([titleEl, countEl], { y: 10, autoAlpha: 0, duration: 0.45, ease: 'power2.out' });
    gsap.from(listEl.children, { y: 14, autoAlpha: 0, duration: ROW_FADE, stagger: ROW_STAGGER, ease: 'power2.out' });
  }
}

function select(index) {
  if (index === current || !cellLeft.length) return;
  const token = ++selectToken;
  const previous = current;
  current = index;

  if (swapCall) swapCall.kill();
  swapCall = gsap.delayedCall(GLIDE * 0.62, () => {
    if (token !== selectToken) return;
    cells.forEach((cell, j) => cell.classList.toggle('is-active', j === index));
  });

  gsap.to(pill, { x: cellLeft[index], duration: GLIDE, ease: EASE, overwrite: 'auto' });
  gsap.to(nums, { y: -index * pill.clientHeight, duration: GLIDE, ease: EASE, overwrite: 'auto' });

  gsap.to(listEl.children, {
    autoAlpha: 0,
    y: -10,
    duration: 0.28,
    stagger: 0.06,
    ease: 'power2.in',
    overwrite: 'auto',
    onComplete: () => {
      if (token === selectToken) renderAgenda(index, true);
    },
  });
}

daysEl.addEventListener('click', (event) => {
  const cell = event.target.closest('.day');
  if (cell) select(Number(cell.dataset.i));
});

cells[0].classList.add('is-active');
renderAgenda(0, false);
measure();
window.addEventListener('resize', measure);
