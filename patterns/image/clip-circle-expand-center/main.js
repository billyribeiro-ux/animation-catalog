/**
 * Clip-path circle expand from centre.
 *
 * A print sits in a dimmed, slightly zoomed state. Clicking the plate expands a circular
 * clip-path on the full-colour layer from the centre of the image until it covers every
 * corner; clicking again contracts it back. `circle(75%)` is enough to cover the corners
 * because a percentage radius resolves against sqrt(w² + h²) / √2 of the box.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.4; // seconds for the aperture to open or close
const EASE = 'power2.inOut'; // keeps the circle visibly mid-flight through the whole run
const RADIUS = 75; // percent; 71% already covers the corners, 75% leaves margin
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const colour = document.querySelector('[data-colour]');
const dim = document.querySelector('[data-dim]');
const caption = document.querySelector('[data-caption]');
const button = document.querySelector('[data-button]');
const label = document.querySelector('[data-label]');

let open = false;

function toggle() {
  open = !open;
  plate.classList.toggle('open', open);
  label.textContent = open ? 'Close' : 'Expand';
  gsap.to(colour, {
    clipPath: `circle(${open ? RADIUS : 0}% at 50% 50%)`,
    duration: DURATION,
    ease: EASE,
    overwrite: true,
  });
  gsap.to(dim, { scale: open ? 1 : 1.06, duration: DURATION, ease: EASE, overwrite: true });
  gsap.to(caption, {
    autoAlpha: open ? 1 : 0,
    y: open ? 0 : 14,
    duration: 0.8,
    delay: open ? DURATION * 0.45 : 0,
    ease: 'power2.out',
    overwrite: true,
  });
}

button.addEventListener('click', toggle);
