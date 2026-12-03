/**
 * Row expand table. Resting the pointer on a booking opens that row in place — GSAP
 * eases the hidden detail area from height 0 to auto while the accent bar draws down
 * the left edge and the session title steps forward — and closes whatever row was open
 * before it, so only one line of the diary is ever unfolded.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_TIME = 0.55; // seconds for a row to open
const CLOSE_TIME = 0.4; // seconds for a row to close
const EASE_OPEN = 'power3.out';
const EASE_CLOSE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const rows = [...sheet.querySelectorAll('.row')];
let open = null;

function openRow(row) {
  if (open === row) return;
  if (open) closeRow(open);
  open = row;
  row.classList.add('is-open');
  const detail = row.querySelector('.detail');
  const inner = row.querySelector('.detail-in');
  gsap.killTweensOf([detail, inner]);
  gsap.to(detail, { height: 'auto', duration: OPEN_TIME, ease: EASE_OPEN });
  gsap.fromTo(inner, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: OPEN_TIME + 0.05, ease: EASE_OPEN, delay: 0.06 });
}

function closeRow(row) {
  row.classList.remove('is-open');
  const detail = row.querySelector('.detail');
  const inner = row.querySelector('.detail-in');
  gsap.killTweensOf([detail, inner]);
  gsap.to(detail, { height: 0, duration: CLOSE_TIME, ease: EASE_CLOSE });
  gsap.to(inner, { opacity: 0, duration: CLOSE_TIME * 0.6, ease: 'power2.in' });
}

sheet.addEventListener('pointerover', (event) => {
  const row = event.target.closest('.row');
  if (row && row !== open) openRow(row);
});

sheet.addEventListener('pointerleave', () => {
  if (open) {
    closeRow(open);
    open = null;
  }
});
