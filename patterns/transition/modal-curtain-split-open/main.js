/**
 * Curtain split modal. The dialog arrives as a solid amber block made of two stacked slabs
 * with a small round seal; the seal pops, fades, and the slabs part vertically like a curtain
 * — the top slab rising, the bottom sinking — revealing the content between them. Each slab
 * then shrinks with a small overshoot into a thin accent rail at its edge, where it stays as
 * the dialog's top and bottom borders. Closing runs the whole thing in reverse.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PART = 1.05;     // seconds for the slabs to part
const SHRINK = 0.5;    // seconds for each slab to settle into its rail
const RAIL = 10;       // px height of the settled accent rails
const CLOSED = 96;     // yPercent where the slabs meet to seal the modal
// ---------------------------------------------------------------------------------------------

const modal = document.querySelector('[data-modal]');
const backdrop = document.querySelector('[data-backdrop]');
const slabTop = document.querySelector('[data-slab-top]');
const slabBottom = document.querySelector('[data-slab-bottom]');
const seal = document.querySelector('[data-seal]');
const reveals = gsap.utils.toArray('[data-reveal]');

let busy = false;

gsap.set(slabTop, { yPercent: CLOSED, transformOrigin: '50% 0%' });
gsap.set(slabBottom, { yPercent: -CLOSED, transformOrigin: '50% 100%' });

function railScale() {
  return RAIL / (modal.offsetHeight * 0.51);
}

function open() {
  if (busy) return;
  busy = true;
  const rs = railScale();
  gsap.set(slabTop, { scaleY: 1, transformOrigin: '50% 0%' });
  gsap.set(slabBottom, { scaleY: 1, transformOrigin: '50% 100%' });
  gsap.set(reveals, { autoAlpha: 1, y: 0 });
  gsap
    .timeline()
    .to(backdrop, { autoAlpha: 1, duration: 0.4, ease: 'power1.out' }, 0)
    .fromTo(modal, { autoAlpha: 0, scale: 0.9, y: 26 }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.5, ease: 'power3.out' }, 0.05)
    .fromTo(seal, { autoAlpha: 0, scale: 0.7 }, { autoAlpha: 1, scale: 1, duration: 0.35, ease: 'back.out(2)' }, 0.3)
    .to(seal, { autoAlpha: 0, scale: 0.85, duration: 0.3, ease: 'power2.in' }, 0.75)
    .to(slabTop, { yPercent: 0, duration: PART, ease: 'power3.inOut' }, 0.55)
    .to(slabBottom, { yPercent: 0, duration: PART, ease: 'power3.inOut' }, 0.55)
    .fromTo(reveals, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.07, ease: 'power2.out' }, 0.95)
    .to(slabTop, { scaleY: rs, duration: SHRINK, ease: 'back.out(1.5)' }, 0.55 + PART - 0.12)
    .to(slabBottom, { scaleY: rs, duration: SHRINK, ease: 'back.out(1.5)' }, 0.55 + PART - 0.12);
}

function close() {
  if (!busy) return;
  busy = false;
  gsap
    .timeline({ onComplete: () => gsap.set(modal, { autoAlpha: 0 }) })
    .to(reveals, { autoAlpha: 0, y: 10, duration: 0.25, ease: 'power1.in' }, 0)
    .to([slabTop, slabBottom], { scaleY: 1, duration: 0.35, ease: 'power2.inOut' }, 0.1)
    .to(slabTop, { yPercent: CLOSED, duration: 0.7, ease: 'power3.in' }, 0.4)
    .to(slabBottom, { yPercent: -CLOSED, duration: 0.7, ease: 'power3.in' }, 0.4)
    .to(modal, { autoAlpha: 0, scale: 0.93, y: 20, duration: 0.4, ease: 'power2.in' }, 0.75)
    .to(backdrop, { autoAlpha: 0, duration: 0.45, ease: 'power1.in' }, 0.8);
}

document.querySelector('[data-liner]').addEventListener('click', open);
document.querySelector('[data-close]').addEventListener('click', close);
backdrop.addEventListener('click', close);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') close();
});
