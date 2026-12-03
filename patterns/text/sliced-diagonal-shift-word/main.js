/**
 * Sliced diagonal shift word: a bold word is clipped along a 45-degree seam into two halves
 * that slide apart along the cut axis and snap back together.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHIFT_PX = 24; // distance each half slides along the 45-degree seam
const OPEN_DURATION = 0.65; // seconds to shear apart
const HOLD_OPEN = 0.35; // seconds to hold in the sheared state
const SNAP_DURATION = 0.48; // seconds to snap back together
const HOLD_CLOSED = 0.7; // seconds to rest intact before slicing again
// ---------------------------------------------------------------------------------------------

const upper = document.querySelector('[data-upper]');
const lower = document.querySelector('[data-lower]');
const seam = document.querySelector('[data-seam]');

const tl = gsap.timeline({ repeat: -1 });

tl.to(upper, { x: -SHIFT_PX, y: -SHIFT_PX * 0.65, duration: OPEN_DURATION, ease: 'power3.out' }, 0)
  .to(lower, { x: SHIFT_PX, y: SHIFT_PX * 0.65, duration: OPEN_DURATION, ease: 'power3.out' }, 0)
  .to(seam, { opacity: 0.9, duration: OPEN_DURATION * 0.6, ease: 'power2.out' }, 0)
  .to(upper, { x: 0, y: 0, duration: SNAP_DURATION, ease: 'back.out(1.7)' }, OPEN_DURATION + HOLD_OPEN)
  .to(lower, { x: 0, y: 0, duration: SNAP_DURATION, ease: 'back.out(1.7)' }, OPEN_DURATION + HOLD_OPEN)
  .to(seam, { opacity: 0, duration: SNAP_DURATION * 0.5, ease: 'power2.in' }, OPEN_DURATION + HOLD_OPEN)
  .to(upper, { x: 0, duration: HOLD_CLOSED }, OPEN_DURATION + HOLD_OPEN + SNAP_DURATION);
