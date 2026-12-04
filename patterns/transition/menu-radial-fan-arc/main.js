/**
 * Radial fan arc menu. A corner FAB fans five labelled quick-action buttons outward along a
 * quarter-circle arc centred on the button, with a stagger so the fan blooms from the corner,
 * while a faint SVG arc guide draws itself along the travel path. Tapping the FAB again, the
 * scrim or Escape folds everything back into the button.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 235; // arc radius in px, measured from the FAB centre
const ANGLES = [0, 22.5, 45, 67.5, 90]; // degrees around the quarter circle, corner outward
const DURATION = 1.7; // seconds for one button to travel the arc
const STAGGER = 0.1; // seconds between buttons leaving the corner
const EASE = 'back.out(1.4)'; // slight overshoot past the arc point
const CLOSE_DURATION = 0.7;
const CLOSE_STAGGER = 0.045;
// ---------------------------------------------------------------------------------------------

const fab = document.querySelector('[data-fab]');
const items = [...document.querySelectorAll('.fan-item')];
const scrim = document.querySelector('[data-scrim]');
const arcPath = document.querySelector('[data-arc]');
const content = document.querySelector('.content');
const fabIcon = fab.querySelector('svg');

let open = false;
const rad = (deg) => (deg * Math.PI) / 180;

// Draw the arc guide as a path centred on the FAB, from the horizontal spoke to the vertical
// spoke, and prepare it for a stroke draw.
const box = fab.getBoundingClientRect();
const cx = box.left + box.width / 2;
const cy = box.top + box.height / 2;
arcPath.setAttribute('d', `M ${cx + RADIUS} ${cy} A ${RADIUS} ${RADIUS} 0 0 0 ${cx} ${cy - RADIUS}`);
const arcLength = arcPath.getTotalLength();
gsap.set(arcPath, { strokeDasharray: arcLength, strokeDashoffset: arcLength });

gsap.set(items, { scale: 0.4, autoAlpha: 0 });
gsap.set(content, { transformOrigin: '68% 82%' });
gsap.set(fabIcon, { rotate: 0 });

function setOpen(next) {
  if (next === open) return;
  open = next;
  if (open) {
    gsap.to(items, {
      x: (i) => -Math.cos(rad(ANGLES[i])) * RADIUS,
      y: (i) => -Math.sin(rad(ANGLES[i])) * RADIUS,
      scale: 1,
      autoAlpha: 1,
      duration: DURATION,
      ease: EASE,
      stagger: STAGGER,
      overwrite: 'auto',
    });
    gsap.to(scrim, { autoAlpha: 1, duration: 0.8, ease: 'power2.out', overwrite: 'auto' });
    gsap.to(content, { scale: 0.98, duration: 1.2, ease: 'power3.out', overwrite: 'auto' });
    gsap.to(arcPath, { strokeDashoffset: 0, duration: 1.15, ease: 'power2.inOut', overwrite: 'auto' });
    gsap.to(fabIcon, { rotate: 225, duration: 0.9, ease: 'power3.inOut', overwrite: 'auto' });
  } else {
    gsap.to(items, {
      x: 0,
      y: 0,
      scale: 0.4,
      autoAlpha: 0,
      duration: CLOSE_DURATION,
      ease: 'power3.in',
      stagger: { each: CLOSE_STAGGER, from: 'end' },
      overwrite: 'auto',
    });
    gsap.to(scrim, { autoAlpha: 0, duration: 0.6, ease: 'power2.in', overwrite: 'auto' });
    gsap.to(content, { scale: 1, duration: 0.9, ease: 'power3.inOut', overwrite: 'auto' });
    gsap.to(arcPath, { strokeDashoffset: arcLength, duration: 0.7, ease: 'power2.in', overwrite: 'auto' });
    gsap.to(fabIcon, { rotate: 0, duration: 0.9, ease: 'power3.inOut', overwrite: 'auto' });
  }
}

fab.addEventListener('click', () => setOpen(!open));
scrim.addEventListener('click', () => setOpen(false));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setOpen(false);
});
