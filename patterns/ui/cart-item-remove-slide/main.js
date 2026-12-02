/**
 * Cart item remove slide and list close-up.
 *
 * Clicking Remove slides the target row horizontally off the track with a brief terracotta tint,
 * then captures the remaining rows with GSAP Flip before hiding the removed item so the rows
 * beneath glide upward to close the gap while the order summary recalculates smoothly.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 0.95; // seconds for the removed item to slide out horizontally
const CLOSE_DURATION = 0.65; // seconds for the remaining rows to glide upward and close the gap
const SLIDE_X = 160; // px the removed row travels rightward as it fades out
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-row]')];
const countEl = document.querySelector('[data-item-count]');
const subtotalEl = document.querySelector('[data-subtotal]');
const taxEl = document.querySelector('[data-tax]');
const totalEl = document.querySelector('[data-total]');
const undoBar = document.querySelector('[data-undo-bar]');
const undoLabel = document.querySelector('[data-undo-label]');
const undoBtn = document.querySelector('[data-undo-btn]');

const totals = { subtotal: 685 };
let lastRemoved = null;
let busy = false;

function formatMoney(value) {
  return `$${value.toFixed(2)}`;
}

function updateSummary(targetSubtotal) {
  const visibleCount = rows.filter((r) => !r.classList.contains('is-hidden')).length;
  countEl.textContent = `${visibleCount} ${visibleCount === 1 ? 'item' : 'items'}`;
  gsap.to(totals, {
    subtotal: targetSubtotal,
    duration: CLOSE_DURATION,
    ease: 'power2.out',
    onUpdate() {
      const tax = totals.subtotal * 0.08;
      subtotalEl.textContent = formatMoney(totals.subtotal);
      taxEl.textContent = formatMoney(tax);
      totalEl.textContent = formatMoney(totals.subtotal + tax);
    },
  });
}

function removeRow(row) {
  if (busy || row.classList.contains('is-hidden')) return;
  busy = true;
  lastRemoved = row;

  const remaining = rows.filter((r) => r !== row && !r.classList.contains('is-hidden'));
  const nextSubtotal = remaining.reduce((sum, r) => sum + Number(r.dataset.price), 0);

  gsap.to(row, {
    x: SLIDE_X,
    opacity: 0,
    backgroundColor: '#fdf1ee',
    borderColor: 'rgba(196, 73, 45, 0.55)',
    duration: SLIDE_DURATION,
    ease: 'power1.inOut',
    onComplete() {
      const state = Flip.getState(remaining);
      row.classList.add('is-hidden');

      Flip.from(state, {
        duration: CLOSE_DURATION,
        ease: EASE,
        stagger: 0.05,
        onComplete() {
          busy = false;
        },
      });

      updateSummary(nextSubtotal);

      undoLabel.textContent = `Removed ${row.dataset.name}`;
      gsap.fromTo(
        undoBar,
        { autoAlpha: 0, y: 10 },
        { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' }
      );
    },
  });
}

function restoreLast() {
  if (busy || !lastRemoved) return;
  busy = true;
  const row = lastRemoved;
  const visible = rows.filter((r) => !r.classList.contains('is-hidden'));
  const state = Flip.getState(visible);

  row.classList.remove('is-hidden');
  gsap.set(row, { x: -40, opacity: 0, backgroundColor: '#ffffff', borderColor: 'rgba(24, 23, 21, 0.09)' });

  Flip.from(state, { duration: 0.6, ease: EASE });
  gsap.to(row, {
    x: 0,
    opacity: 1,
    duration: 0.55,
    delay: 0.15,
    ease: 'power2.out',
    onComplete() {
      busy = false;
    },
  });

  const nextSubtotal = rows
    .filter((r) => !r.classList.contains('is-hidden'))
    .reduce((sum, r) => sum + Number(r.dataset.price), 0);
  updateSummary(nextSubtotal);
  gsap.to(undoBar, { autoAlpha: 0, y: 6, duration: 0.3 });
  lastRemoved = null;
}

rows.forEach((row) => {
  row.querySelector('[data-remove]').addEventListener('click', () => removeRow(row));
});
undoBtn.addEventListener('click', restoreLast);
