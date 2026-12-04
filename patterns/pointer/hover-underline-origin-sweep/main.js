/**
 * Underline origin sweep. Each link owns one accent rule. On entry the rule picks the
 * pointer's side — left half of the link grows from the left, right half from the right —
 * and sweeps in to full width. On exit the origin flips to the side the pointer is leaving
 * through, so the rule drains away back the way it came. Two links therefore swap states
 * with two opposite sweeps when the pointer travels along the row.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DUR_IN = 0.45; // seconds to sweep in
const DUR_OUT = 0.55; // seconds to drain out
const EASE_IN = 'power2.out';
const EASE_OUT = 'power2.in';
// ---------------------------------------------------------------------------------------------

const originFor = (clientX, rect) => (clientX - rect.left < rect.width / 2 ? 'left center' : 'right center');

document.querySelectorAll('.link').forEach((link) => {
  const line = link.querySelector('[data-line]');

  link.addEventListener('pointerenter', (e) => {
    gsap.set(line, { transformOrigin: originFor(e.clientX, link.getBoundingClientRect()) });
    gsap.fromTo(line, { scaleX: 0 }, { scaleX: 1, duration: DUR_IN, ease: EASE_IN, overwrite: true });
  });

  link.addEventListener('pointerleave', (e) => {
    gsap.set(line, { transformOrigin: originFor(e.clientX, link.getBoundingClientRect()) });
    gsap.to(line, { scaleX: 0, duration: DUR_OUT, ease: EASE_OUT, overwrite: true });
  });
});
