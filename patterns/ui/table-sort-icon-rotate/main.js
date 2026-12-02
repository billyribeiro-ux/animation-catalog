/**
 * Table sort icon rotate: clicking a sortable column header smoothly rotates its arrow icon
 * 180 degrees to indicate ascending vs descending direction while the reordered rows settle
 * cleanly into their slots with a subtle directional cascade.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ICON_DURATION = 1.65; // seconds for the sort arrow icon to rotate 180 degrees
const ICON_EASE = 'power2.inOut'; // rotation curve for the sort arrow
const ROW_DURATION = 0.72; // seconds for each reordered row to glide into place
const ROW_STAGGER = 0.15; // seconds staggered across the reordered rows
const ROW_SHIFT = 14; // px vertical directional offset as rows settle
const ROW_EASE = 'power3.out'; // arrival curve for settled rows
// ---------------------------------------------------------------------------------------------

const tbody = document.querySelector('[data-tbody]');
const headers = [...document.querySelectorAll('th[data-col]')];
const sortButtons = [...document.querySelectorAll('[data-sort]')];
const readout = document.querySelector('[data-sort-readout]');

let activeKey = 'latency';
let activeDir = 'asc';
let rowTween = null;

function highlightColumn(key) {
  headers.forEach((th) => th.classList.toggle('is-sorted', th.dataset.col === key));
  tbody.querySelectorAll('td[data-cell]').forEach((cell) => {
    cell.classList.toggle('is-sorted-col', cell.dataset.cell === key);
  });
}

function sortBy(key, label) {
  if (rowTween) rowTween.kill();

  if (activeKey === key) {
    activeDir = activeDir === 'asc' ? 'desc' : 'asc';
  } else {
    activeKey = key;
    activeDir = 'asc';
  }

  highlightColumn(activeKey);
  readout.textContent = `${label} · ${activeDir === 'asc' ? 'Ascending' : 'Descending'}`;

  headers.forEach((th) => {
    const arrow = th.querySelector('[data-arrow]');
    const badge = th.querySelector('.icon-badge');
    const isCurrent = th.dataset.col === activeKey;
    const targetRot = isCurrent && activeDir === 'desc' ? 180 : 0;

    gsap.to(arrow, {
      rotation: targetRot,
      duration: isCurrent ? ICON_DURATION : 0.45,
      ease: ICON_EASE,
      overwrite: true,
    });

    if (isCurrent) {
      gsap.fromTo(
        badge,
        { scale: 0.9 },
        {
          scale: 1.1,
          duration: ICON_DURATION * 0.45,
          ease: 'power2.out',
          yoyo: true,
          repeat: 1,
          overwrite: true,
        },
      );
    }
  });

  const rows = [...tbody.querySelectorAll('tr')];
  rows.sort((a, b) => {
    const av = a.dataset[activeKey];
    const bv = b.dataset[activeKey];
    const cmp = activeKey === 'region' ? av.localeCompare(bv) : Number(av) - Number(bv);
    return activeDir === 'asc' ? cmp : -cmp;
  });

  rows.forEach((row) => tbody.appendChild(row));

  const offset = activeDir === 'desc' ? -ROW_SHIFT : ROW_SHIFT;
  rowTween = gsap.fromTo(
    rows,
    { y: offset, opacity: 0.16 },
    {
      y: 0,
      opacity: 1,
      duration: ROW_DURATION,
      stagger: ROW_STAGGER,
      delay: 0.08,
      ease: ROW_EASE,
      clearProps: 'transform',
    },
  );
}

sortButtons.forEach((btn) => {
  btn.addEventListener('click', () => sortBy(btn.dataset.sort, btn.dataset.label));
});
