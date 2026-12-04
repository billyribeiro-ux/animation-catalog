/**
 * Bottom sheet with three snap points.
 *
 * The sheet's height is the whole state: dragging writes it live (with a rubber band beyond
 * the top snap), releasing snaps to whichever of PEEK / HALF / FULL is nearest. While the
 * height travels, the inner hero image and the info list are translated at different rates
 * — a subtle parallax that makes the sheet feel layered rather than resized.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PEEK_F = 0.24; // peek height as a fraction of the viewport
const HALF_F = 0.52;
const FULL_F = 0.86;
const RUBBER = 0.22; // how much over-drag past a bound still moves the sheet
const SNAP_SECONDS = 0.6;
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const dim = document.querySelector('[data-dim]');
const hero = document.querySelector('[data-hero] img');
const info = document.querySelector('[data-info]');
const chip = document.querySelector('[data-chip]');

let PEEK;
let HALF;
let FULL;
const state = { h: 0 };

function bounds() {
  const vh = window.innerHeight;
  PEEK = Math.round(vh * PEEK_F);
  HALF = Math.round(vh * HALF_F);
  FULL = Math.round(vh * FULL_F);
  state.h = gsap.utils.clamp(PEEK, FULL, state.h || PEEK);
}

function apply() {
  sheet.style.height = `${Math.round(state.h)}px`;
  const t = gsap.utils.clamp(0, 1, (state.h - PEEK) / (FULL - PEEK));
  gsap.set(dim, { opacity: t * 0.38 });
  gsap.set(hero, { y: t * 30 });
  gsap.set(info, { y: t * 14 });
  chip.textContent = state.h > (HALF + FULL) / 2 ? 'FULL' : state.h > (PEEK + HALF) / 2 ? 'HALF' : 'PEEK';
}

bounds();
state.h = PEEK;
apply();

let drag = null;

sheet.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button')) return;
  drag = { y: e.clientY, h: state.h };
  sheet.setPointerCapture(e.pointerId);
  sheet.classList.add('is-dragging');
  gsap.killTweensOf(state);
});

sheet.addEventListener('pointermove', (e) => {
  if (!drag) return;
  let h = drag.h + (drag.y - e.clientY);
  if (h > FULL) h = FULL + (h - FULL) * RUBBER;
  if (h < PEEK) h = PEEK - (PEEK - h) * RUBBER;
  state.h = h;
  apply();
});

const release = () => {
  if (!drag) return;
  drag = null;
  sheet.classList.remove('is-dragging');
  const snap = [PEEK, HALF, FULL].reduce((a, b) => (Math.abs(b - state.h) < Math.abs(a - state.h) ? b : a));
  gsap.to(state, { h: snap, duration: SNAP_SECONDS, ease: 'power3.out', onUpdate: apply });
};

sheet.addEventListener('pointerup', release);
sheet.addEventListener('pointercancel', release);

document.querySelector('[data-save]').addEventListener('click', (e) => {
  const on = e.currentTarget.textContent === 'Save';
  e.currentTarget.textContent = on ? 'Saved ✓' : 'Save';
});

window.addEventListener('resize', () => {
  bounds();
  apply();
});
