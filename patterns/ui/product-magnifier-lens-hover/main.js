/**
 * Product magnifier lens. A circular lens follows the cursor over the product photo with a
 * short lerp (quickTo), and its background-image is the same artwork scaled up by ZOOM and
 * offset so the pixel region under the cursor sits at the lens centre — a real-time loupe
 * that never re-loads or re-scales the source image.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM = 2.4; // magnification of the artwork inside the lens
const LENS = 230; // lens diameter in px
const FOLLOW = 0.45; // seconds the lens takes to catch up with the cursor
// ---------------------------------------------------------------------------------------------

const photo = document.querySelector('[data-photo]');
const img = photo.querySelector('img');
const lens = document.querySelector('[data-lens]');
const hint = document.querySelector('[data-hint]');

lens.style.backgroundImage = `url("${img.getAttribute('src')}")`;
gsap.set(lens, { autoAlpha: 0, scale: 0.6 });

const xTo = gsap.quickTo(lens, 'x', { duration: FOLLOW, ease: 'power3' });
const yTo = gsap.quickTo(lens, 'y', { duration: FOLLOW, ease: 'power3' });

let entered = false;

function move(event) {
  const rect = img.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  lens.style.backgroundSize = `${rect.width * ZOOM}px ${rect.height * ZOOM}px`;
  lens.style.backgroundPosition = `${-(x * ZOOM - LENS / 2)}px ${-(y * ZOOM - LENS / 2)}px`;
  xTo(x - LENS / 2);
  yTo(y - LENS / 2);
  if (!entered) {
    entered = true;
    gsap.to(lens, { autoAlpha: 1, scale: 1, duration: 0.4, ease: 'power2.out' });
    gsap.to(hint, { autoAlpha: 0, duration: 0.3 });
  }
}

photo.addEventListener('pointerenter', move);
photo.addEventListener('pointermove', move);
photo.addEventListener('pointerleave', () => {
  entered = false;
  gsap.to(lens, { autoAlpha: 0, scale: 0.6, duration: 0.35, ease: 'power2.in' });
  gsap.to(hint, { autoAlpha: 1, duration: 0.3, delay: 0.25 });
});
