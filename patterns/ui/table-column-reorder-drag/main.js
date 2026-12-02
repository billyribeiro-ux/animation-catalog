/**
 * Table column reorder by drag, animated with GSAP Flip.
 *
 * Each metric column groups its header and cells in a vertical track. Dragging a header lifts
 * the whole column smoothly with the pointer; crossing a neighbor's slot center captures a
 * Flip state of the sibling columns, reorders the DOM, compensates the dragged column's x
 * offset so it stays glued to the pointer, and animates siblings cleanly into their new slots.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DURATION = 0.42; // seconds sibling columns take to slide into their new slot
const FLIP_EASE = 'power3.out'; // easing curve for Flip column swaps
const SETTLE_DURATION = 0.34; // seconds the dragged column takes to settle on release
const DRAG_LIFT_Y = -6; // upward px lift while a column is dragged
const DRAG_SCALE = 1.02; // slight scale boost on the active column
// ---------------------------------------------------------------------------------------------

const ACCOUNTS = [
  { name: 'Northstar Logistics', tier: 'Enterprise · EMEA' },
  { name: 'Helios Biotech', tier: 'Enterprise · NA' },
  { name: 'Kuroda Robotics', tier: 'Strategic · APAC' },
  { name: 'Veridian Energy', tier: 'Enterprise · NA' },
  { name: 'Marlowe Media', tier: 'Growth · EMEA' },
  { name: 'Solstice Retail', tier: 'Enterprise · NA' },
  { name: 'Caspian Freight', tier: 'Strategic · EMEA' },
];

const COLUMNS = [
  {
    id: 'revenue',
    label: 'ARR',
    accent: '#2563eb',
    values: ['$482k', '$618k', '$390k', '$524k', '$248k', '$446k', '$362k'],
    bars: [78, 96, 62, 84, 42, 72, 58],
  },
  {
    id: 'growth',
    label: 'YoY Growth',
    accent: '#16a34a',
    values: ['+34%', '+48%', '+22%', '+19%', '+41%', '+14%', '+29%'],
    pills: ['pos', 'pos', 'pos', 'warn', 'pos', 'warn', 'pos'],
  },
  {
    id: 'margin',
    label: 'Net Margin',
    accent: '#7c3aed',
    values: ['74.2%', '81.5%', '68.9%', '72.4%', '79.0%', '64.8%', '76.1%'],
    bars: [74, 82, 69, 72, 79, 65, 76],
  },
  {
    id: 'pipeline',
    label: 'Expansion',
    accent: '#d97706',
    values: ['$140k', '$215k', '$95k', '$180k', '$84k', '$112k', '$165k'],
    bars: [65, 92, 44, 80, 38, 52, 74],
  },
];

const fixedCol = document.querySelector('[data-fixed-col]');
const colsZone = document.querySelector('[data-cols-zone]');
const orderChips = document.querySelector('[data-order-chips]');
const resetBtn = document.querySelector('[data-reset]');

ACCOUNTS.forEach((acc) => {
  const cell = document.createElement('div');
  cell.className = 'fixed-cell';
  cell.innerHTML = `<strong>${acc.name}</strong><span>${acc.tier}</span>`;
  fixedCol.appendChild(cell);
});

const colNodes = new Map();

COLUMNS.forEach((col) => {
  const el = document.createElement('div');
  el.className = 'drag-col';
  el.dataset.col = col.id;

  const header = document.createElement('div');
  header.className = 'col-header';
  header.dataset.col = col.id;
  header.innerHTML = `
    <span class="col-title">
      <span class="grip" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>
      ${col.label}
    </span>
    <span class="slot-index" data-slot-num>01</span>
  `;
  el.appendChild(header);

  col.values.forEach((val, idx) => {
    const cell = document.createElement('div');
    cell.className = 'col-cell';
    if (col.pills) {
      cell.innerHTML = `<span>${val}</span><span class="pill-${col.pills[idx]}">${col.pills[idx] === 'pos' ? 'Healthy' : 'Watch'}</span>`;
    } else {
      cell.innerHTML = `<span>${val}</span><span class="metric-bar"><span style="width:${col.bars[idx]}%;background:${col.accent}"></span></span>`;
    }
    el.appendChild(cell);
  });

  colsZone.appendChild(el);
  colNodes.set(col.id, el);
});

function syncOrderUI(activeId = null) {
  const ordered = [...colsZone.children];
  orderChips.innerHTML = '';
  ordered.forEach((el, idx) => {
    el.querySelector('[data-slot-num]').textContent = String(idx + 1).padStart(2, '0');
    const col = COLUMNS.find((c) => c.id === el.dataset.col);
    const chip = document.createElement('span');
    chip.className = `order-chip${el.dataset.col === activeId ? ' active' : ''}`;
    chip.textContent = `${idx + 1}. ${col.label}`;
    orderChips.appendChild(chip);
  });
}

syncOrderUI();

let dragging = null;

colsZone.addEventListener('pointerdown', (e) => {
  const header = e.target.closest('.col-header');
  if (!header) return;
  const colEl = header.closest('.drag-col');
  if (!colEl) return;

  e.preventDefault();
  gsap.killTweensOf(colEl);

  const ordered = [...colsZone.children];
  const slotLefts = ordered.map((node) => node.offsetLeft);
  const slotWidth = colEl.offsetWidth;
  const startOffsetLeft = colEl.offsetLeft;

  dragging = {
    colEl,
    colId: colEl.dataset.col,
    startX: e.clientX,
    startOffsetLeft,
    slotLefts,
    slotWidth,
  };

  colEl.classList.add('is-dragging');
  syncOrderUI(dragging.colId);
  gsap.to(colEl, { y: DRAG_LIFT_Y, scale: DRAG_SCALE, duration: 0.18, ease: 'power2.out' });
});

window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const { colEl, colId, startX, startOffsetLeft, slotLefts, slotWidth } = dragging;
  const dx = e.clientX - startX;
  const visualLeft = startOffsetLeft + dx;
  const visualCenter = visualLeft + slotWidth * 0.5;

  // Determine which slot center is closest to the dragged column's horizontal center.
  let targetIndex = 0;
  let bestDist = Infinity;
  slotLefts.forEach((left, idx) => {
    const dist = Math.abs(visualCenter - (left + slotWidth * 0.5));
    if (dist < bestDist) {
      bestDist = dist;
      targetIndex = idx;
    }
  });

  const ordered = [...colsZone.children];
  const currentIndex = ordered.indexOf(colEl);

  if (targetIndex !== currentIndex) {
    const siblings = ordered.filter((n) => n !== colEl);
    const state = Flip.getState(siblings);

    if (targetIndex > currentIndex) {
      colsZone.insertBefore(colEl, ordered[targetIndex].nextSibling);
    } else {
      colsZone.insertBefore(colEl, ordered[targetIndex]);
    }

    // Compensate x for the new DOM slot so the dragged column stays locked to the pointer.
    gsap.set(colEl, { x: visualLeft - colEl.offsetLeft });
    Flip.from(state, {
      duration: FLIP_DURATION,
      ease: FLIP_EASE,
      overwrite: 'auto',
    });
    syncOrderUI(colId);
  } else {
    gsap.set(colEl, { x: visualLeft - colEl.offsetLeft });
  }
});

function endDrag() {
  if (!dragging) return;
  const { colEl } = dragging;
  dragging = null;
  gsap.to(colEl, {
    x: 0,
    y: 0,
    scale: 1,
    duration: SETTLE_DURATION,
    ease: 'power3.out',
    onComplete() {
      colEl.classList.remove('is-dragging');
      syncOrderUI(null);
    },
  });
}

window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

resetBtn.addEventListener('click', () => {
  const all = [...colsZone.children];
  const state = Flip.getState(all);
  COLUMNS.forEach((col) => colsZone.appendChild(colNodes.get(col.id)));
  Flip.from(state, { duration: FLIP_DURATION, ease: FLIP_EASE });
  syncOrderUI(null);
});
