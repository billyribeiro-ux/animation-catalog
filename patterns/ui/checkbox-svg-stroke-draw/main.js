/**
 * Checkbox with an SVG stroke-drawn checkmark.
 *
 * Every checkbox is a small SVG: a rounded box, an accent ink layer and a check path whose
 * dashoffset is drawn from its measured length, with a springy box pop timed to the draw.
 * Clicking "Select all" draws the header check and then cascades down the list, each row's
 * stroke drawing in turn while the row tints and the "n selected" counter ticks up.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CHECK_DURATION = 0.55; // seconds one checkmark takes to draw
const ALL_FIRST_DELAY = 0.35; // seconds after the header check that rows begin
const ALL_STAGGER = 0.16; // seconds between successive rows
// ---------------------------------------------------------------------------------------------

const FILES = [
  { name: 'IMG_4021.jpg', meta: '3.4 MB · 2 min ago', img: 1 },
  { name: 'IMG_4022.jpg', meta: '2.8 MB · 9 min ago', img: 2 },
  { name: 'Dune-walk.heic', meta: '4.1 MB · 31 min ago', img: 3 },
  { name: 'Harbour-0412.jpg', meta: '5.6 MB · 1 h ago', img: 4 },
  { name: 'Atelier-visit.mp4', meta: '21.9 MB · 2 h ago', img: 5 },
  { name: 'Sketches-02.png', meta: '1.2 MB · 3 h ago', img: 6 },
];

const CB = `
  <svg class="cb" viewBox="0 0 22 22" aria-hidden="true">
    <rect class="cb-ink" x="1" y="1" width="20" height="20" rx="6" fill="#2563eb" opacity="0" />
    <rect class="cb-box" x="1" y="1" width="20" height="20" rx="6" fill="none" stroke="#9fb0c5" stroke-width="1.6" />
    <path class="cb-check" d="M6 11.6 L9.9 15.4 L16.1 7.7" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
  </svg>`;

const rowsWrap = document.querySelector('[data-rows]');
const chip = document.querySelector('[data-chip]');
const selectAll = document.querySelector('[data-select-all]');

FILES.forEach((file) => {
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = `${CB}<img class="thumb" src="/assets/abstract-0${file.img}.jpg" alt="" /><div class="file"><b>${file.name}</b><span>${file.meta}</span></div>`;
  rowsWrap.appendChild(row);
});

function prepare(container, rowEl) {
  const cb = container.querySelector('.cb');
  const check = cb.querySelector('.cb-check');
  const len = check.getTotalLength();
  check.setAttribute('stroke-dasharray', String(len));
  check.setAttribute('stroke-dashoffset', String(len));
  return {
    cb,
    check,
    ink: cb.querySelector('.cb-ink'),
    box: cb.querySelector('.cb-box'),
    len,
    row: rowEl,
    on: false,
  };
}

const headUnit = prepare(selectAll, null);
const rowUnits = [...rowsWrap.children].map((row) => prepare(row, row));

let lastChip = -1;

function updateChip() {
  const n = rowUnits.filter((unit) => unit.on).length;
  chip.textContent = `${n} selected`;
  chip.classList.toggle('show', n > 0);
  if (n > 0 && n !== lastChip) {
    gsap.fromTo(chip, { scale: 0.94 }, { scale: 1, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
  }
  lastChip = n;
}

function setCB(unit, on, delay) {
  gsap.to(unit.check, { attr: { 'stroke-dashoffset': on ? 0 : unit.len }, duration: CHECK_DURATION, delay, ease: 'power2.inOut' });
  gsap.to(unit.ink, { opacity: on ? 1 : 0, duration: 0.3, delay, ease: 'power1.out' });
  gsap.to(unit.box, { stroke: on ? '#2563eb' : '#9fb0c5', duration: 0.3, delay });
  gsap.fromTo(
    unit.cb,
    { scale: 0.88 },
    { scale: 1, duration: 0.5, delay, ease: 'elastic.out(1, 0.55)', overwrite: 'auto', immediateRender: false }
  );
  gsap.delayedCall(delay, () => {
    unit.on = on;
    if (unit.row) unit.row.classList.toggle('on', on);
    updateChip();
  });
}

let allOn = false;

selectAll.addEventListener('click', () => {
  allOn = !allOn;
  setCB(headUnit, allOn, 0);
  rowUnits.forEach((unit, i) => setCB(unit, allOn, ALL_FIRST_DELAY + i * ALL_STAGGER));
});

rowUnits.forEach((unit) => {
  unit.cb.addEventListener('click', () => setCB(unit, !unit.on, 0));
});

updateChip();
