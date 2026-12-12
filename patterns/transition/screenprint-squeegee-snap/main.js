/**
 * Screenprint squeegee snap.
 *
 * The incoming page is printed through a screen: an ink-loaded mesh floods down with one
 * hard squeegee drag (the blade rides the leading edge, its shadow travelling ahead of the
 * ink), the swap happens while the sheet is covered, then the mesh snaps off upward and the
 * shadow lifts with it — leaving the new page printed crisp.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DROP = 0.8;   // seconds for the inked screen to flood down
const HOLD = 0.05;  // seconds the ink holds before the mesh snaps off
const SNAP = 0.35;  // seconds for the snap-off reveal
const T0 = 0.35;    // when the screen starts dropping
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-a]');
const viewB = document.querySelector('[data-b]');
const mesh = document.querySelector('.mesh');
const bar = document.querySelector('.bar');

gsap.set(mesh, { top: '-130%' });
gsap.set(bar, { top: '-14%' });
gsap.set(viewB, { autoAlpha: 0 });

document.querySelector('.go').addEventListener('click', () => {
  const cover = T0 + DROP;
  const snap = cover + HOLD;
  gsap
    .timeline()
    .to('[data-copy]', { yPercent: 24, autoAlpha: 0, duration: 0.2, ease: 'power2.in', stagger: 0.04 }, T0)
    .to(mesh, { top: '0%', duration: DROP, ease: 'power1.inOut' }, T0)
    .to(bar, { top: '97%', duration: DROP, ease: 'power1.inOut' }, T0)
    .to(bar, { top: '116%', autoAlpha: 0, duration: 0.16, ease: 'power2.out' }, cover - 0.02)
    .set(viewB, { autoAlpha: 1 }, cover - 0.02)
    .set(viewA, { autoAlpha: 0 }, cover - 0.01)
    .to(mesh, { top: '-130%', duration: SNAP, ease: 'power2.inOut' }, snap);
});

document.querySelector('.ret').addEventListener('click', () => window.location.reload());
