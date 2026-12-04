/**
 * Origami corner peel.
 *
 * The top-right corner of a photograph folds back along its 45-degree crease. The flap is
 * a triangle clipped from the photo that rotates half a turn around the crease axis
 * (rotate3d along the diagonal), coming toward the viewer and landing mirrored on the
 * print, where a hidden note shows underneath. Clicking toggles the fold.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CORNER = 220; // px edge of the square corner that peels; matches the CSS
const DURATION = 2.2; // seconds for one fold or unfold
const EASE = 'power2.inOut';
const SHADOW_PEAK = 0.5; // strongest contact shadow under the lifting flap
// ---------------------------------------------------------------------------------------------

const media = document.querySelector('[data-media]');
const flap = document.querySelector('[data-flap]');
const flapFront = document.querySelector('[data-flap-front]');
const flapShade = document.querySelector('[data-flap-shade]');

// The flap front carries the photo texture, offset so it registers with the print and
// sized to the live media box so the peel stays seamless across widths.
let mediaWidth = 1;
let mediaHeight = 1;
const measure = () => {
  const rect = media.getBoundingClientRect();
  mediaWidth = Math.max(1, rect.width);
  mediaHeight = Math.max(1, rect.height);
  flapFront.style.backgroundSize = `${mediaWidth}px ${mediaHeight}px`;
  flapFront.style.backgroundPosition = `${-(mediaWidth - CORNER)}px 0px`;
};
measure();
window.addEventListener('resize', measure);

const state = { t: 0 }; // 0 flat, 1 fully folded back

const apply = () => {
  // Negative angle lifts the flap toward the viewer; the crease runs through (0, 0).
  flap.style.transform = `rotate3d(1, 1, 0, ${(-180 * state.t).toFixed(3)}deg)`;
  flapShade.style.opacity = (Math.sin(Math.PI * state.t) * SHADOW_PEAK).toFixed(3);
};
apply();

let peeled = false;
media.addEventListener('click', () => {
  peeled = !peeled;
  gsap.to(state, {
    t: peeled ? 1 : 0,
    duration: DURATION,
    ease: EASE,
    overwrite: true,
    onUpdate: apply,
  });
});
