/**
 * Command palette pop. The palette snaps into the upper-center of the viewport with a
 * tight spring (back.out overshoot), a spotlight glow blooms behind it, and the command
 * rows cascade in just behind so the pop has a tail. The glow keeps breathing afterwards,
 * which is what a spotlight should do anyway.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const POP_DURATION = 0.8; // seconds for the palette body to snap in
const POP_EASE = 'back.out(1.9)'; // tight spring: quick arrival, small overshoot
const START_Y = -18; // px above its resting spot
const START_SCALE = 0.96;
const ROW_DELAY = 0.3; // seconds before the rows start cascading
const ROW_STAGGER = 0.07; // seconds between rows
const ROW_DURATION = 0.5; // seconds per row
const CLOSE_TIME = 0.45;
// ---------------------------------------------------------------------------------------------

const layer = document.querySelector('[data-layer]');
const scrim = document.querySelector('[data-scrim]');
const glow = document.querySelector('[data-glow]');
const palette = document.querySelector('[data-palette]');
const rows = [...document.querySelectorAll('[data-row]')];

// The palette is positioned with left: 50%; keep it horizontally centered while GSAP
// animates y and scale.
gsap.set(palette, { xPercent: -50 });

let current = null;

function openPalette() {
  if (current) current.kill();
  gsap.set(layer, { visibility: 'visible' });
  layer.classList.add('open');
  current = gsap
    .timeline()
    .fromTo(scrim, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power1.out' }, 0)
    .fromTo(
      glow,
      { opacity: 0, scale: 0.6 },
      { opacity: 0.85, scale: 1, duration: 0.9, ease: 'power2.out', transformOrigin: '50% 100%' },
      0
    )
    .fromTo(
      palette,
      { y: START_Y, scale: START_SCALE, autoAlpha: 0 },
      { y: 0, scale: 1, autoAlpha: 1, duration: POP_DURATION, ease: POP_EASE },
      0
    )
    .fromTo(
      rows,
      { y: 10, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: ROW_DURATION, ease: 'power2.out', stagger: ROW_STAGGER },
      ROW_DELAY
    );
}

function closePalette() {
  if (current) current.kill();
  layer.classList.remove('open');
  current = gsap
    .timeline({
      onComplete() {
        gsap.set(layer, { visibility: 'hidden' });
      },
    })
    .to(scrim, { opacity: 0, duration: CLOSE_TIME, ease: 'power1.in' }, 0)
    .to(glow, { opacity: 0, scale: 0.8, duration: CLOSE_TIME, ease: 'power2.in' }, 0)
    .to(
      palette,
      { y: START_Y * 0.6, scale: START_SCALE, autoAlpha: 0, duration: CLOSE_TIME, ease: 'power2.in' },
      0
    );
}

document.querySelectorAll('[data-open]').forEach((el) => el.addEventListener('click', openPalette));
scrim.addEventListener('click', closePalette);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closePalette();
});
