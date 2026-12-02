/**
 * Cylindrical rolling drum time picker.
 *
 * Each column holds a scrollable list whose vertical offset is animated by GSAP. On every
 * tick, items near the central focus band scale up and face forward while items further away
 * tilt away on the X axis and fade, creating a tactile mechanical wheel roll.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ITEM_HEIGHT = 54; // px height of each drum row
const STAGE_HEIGHT = 270; // px height of the visible drum window
const ROLL_DURATION = 1.65; // seconds for a single column to roll to a preset
const COLUMN_STAGGER = 0.24; // seconds between hour, minute and period columns starting
const ROLL_EASE = 'power3.inOut'; // deceleration curve for column rolls
const TILT_DEG = 26; // degrees of cylindrical X tilt per row away from center
// ---------------------------------------------------------------------------------------------

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));
const PERIODS = ['AM', 'PM'];

const CENTER_OFFSET = (STAGE_HEIGHT - ITEM_HEIGHT) / 2;
const readoutEl = document.querySelector('[data-readout]');
const slotLabelEl = document.querySelector('[data-slot-label]');
const confirmBtn = document.querySelector('[data-confirm]');
const statusEl = document.querySelector('[data-status]');
const bandEl = document.querySelector('[data-band]');
const presetBtns = [...document.querySelectorAll('.preset-btn')];

function createColumn(selector, values, initialIndex) {
  const colEl = document.querySelector(selector);
  const trackEl = colEl.querySelector('.wheel-track');
  const items = values.map((val, idx) => {
    const el = document.createElement('div');
    el.className = 'wheel-item';
    el.textContent = val;
    el.addEventListener('click', () => rollTo(column, idx, 0.85));
    trackEl.appendChild(el);
    return el;
  });

  const column = {
    colEl,
    trackEl,
    items,
    values,
    state: { index: initialIndex },
    targetIndex: initialIndex,
    tween: null,
  };

  colEl.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const step = e.deltaY > 0 ? 1 : -1;
      const next = Math.max(0, Math.min(values.length - 1, column.targetIndex + step));
      rollTo(column, next, 0.45);
    },
    { passive: false },
  );

  renderColumn(column);
  return column;
}

function renderColumn(column) {
  const current = column.state.index;
  const y = CENTER_OFFSET - current * ITEM_HEIGHT;
  gsap.set(column.trackEl, { y });

  const nearest = Math.round(current);
  column.items.forEach((item, idx) => {
    const dist = idx - current;
    const abs = Math.abs(dist);
    const scale = Math.max(0.74, 1 - abs * 0.11);
    const opacity = Math.max(0.14, 1 - abs * 0.34);
    const rotateX = Math.max(-68, Math.min(68, -dist * TILT_DEG));
    gsap.set(item, { scale, opacity, rotateX });
    item.classList.toggle('is-selected', idx === nearest);
  });
}

function updateReadout() {
  const h = HOURS[Math.max(0, Math.min(HOURS.length - 1, Math.round(hourCol.state.index)))];
  const m = MINUTES[Math.max(0, Math.min(MINUTES.length - 1, Math.round(minuteCol.state.index)))];
  const p = PERIODS[Math.max(0, Math.min(PERIODS.length - 1, Math.round(periodCol.state.index)))];
  const formatted = `${h}:${m} ${p}`;
  readoutEl.textContent = formatted;
  confirmBtn.textContent = `Hold ${formatted}`;
}

function rollTo(column, nextIndex, duration = ROLL_DURATION, delay = 0) {
  column.targetIndex = nextIndex;
  if (column.tween) column.tween.kill();
  column.tween = gsap.to(column.state, {
    index: nextIndex,
    duration,
    delay,
    ease: ROLL_EASE,
    onUpdate() {
      renderColumn(column);
      updateReadout();
    },
    onComplete() {
      renderColumn(column);
      updateReadout();
    },
  });
}

const hourCol = createColumn('[data-col="hour"]', HOURS, 8); // 09
const minuteCol = createColumn('[data-col="minute"]', MINUTES, 6); // 30
const periodCol = createColumn('[data-col="period"]', PERIODS, 0); // AM
updateReadout();

presetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const h = Number(btn.dataset.h);
    const m = Number(btn.dataset.m);
    const p = Number(btn.dataset.p);

    presetBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    slotLabelEl.textContent = btn.dataset.label;
    statusEl.textContent = 'Rolling drums into slot…';

    gsap.fromTo(
      bandEl,
      { borderColor: 'rgba(200, 75, 36, 0.72)', scaleX: 0.985 },
      { borderColor: 'rgba(200, 75, 36, 0.26)', scaleX: 1, duration: ROLL_DURATION + COLUMN_STAGGER * 2, ease: 'power2.out' },
    );

    rollTo(hourCol, h, ROLL_DURATION, 0);
    rollTo(minuteCol, m, ROLL_DURATION, COLUMN_STAGGER);
    rollTo(periodCol, p, ROLL_DURATION * 0.72, COLUMN_STAGGER * 2.2);

    gsap.delayedCall(ROLL_DURATION + COLUMN_STAGGER * 2.2, () => {
      statusEl.textContent = 'Room B available';
    });
  });
});

confirmBtn.addEventListener('click', () => {
  statusEl.textContent = `Held ${readoutEl.textContent}`;
  gsap.fromTo(confirmBtn, { scale: 0.95 }, { scale: 1, duration: 0.4, ease: 'back.out(2)' });
});
