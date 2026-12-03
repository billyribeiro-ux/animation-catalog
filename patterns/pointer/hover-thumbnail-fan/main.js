/**
 * Hover thumbnail fan: hovering a project title fans three crisp micro-thumbnails
 * outward from behind the text in a smooth staggered arc, with subtle horizontal
 * tracking and lean as the pointer glides across the title row.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FAN_SPREAD_X = 148; // horizontal offset of left and right thumbnails in px
const FAN_LIFT_Y = 74; // upward vertical lift of the outer arc thumbnails in px
const CENTER_LIFT_Y = 98; // extra lift for the middle crest thumbnail in px
const FAN_ANGLE = 14; // outward rotation in degrees for the side cards
const OPEN_DURATION = 0.72; // seconds to fan the cards outward
const CLOSE_DURATION = 0.42; // seconds to tuck cards back behind the title
const STAGGER = 0.065; // seconds between successive cards fanning out
const TRACK_SHIFT = 115; // horizontal parallax shift following the pointer across the row
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-project]')];

const arcTargets = [
  { x: -FAN_SPREAD_X, y: -FAN_LIFT_Y, rotation: -FAN_ANGLE },
  { x: 0, y: -CENTER_LIFT_Y, rotation: 0 },
  { x: FAN_SPREAD_X, y: -FAN_LIFT_Y, rotation: FAN_ANGLE },
];

rows.forEach((row) => {
  const fan = row.querySelector('[data-fan]');
  const thumbs = [...row.querySelectorAll('[data-thumb]')];
  let tween = null;
  const moveX = gsap.quickTo(fan, 'x', { duration: 0.45, ease: 'power3.out' });
  const tilt = gsap.quickTo(fan, 'rotation', { duration: 0.45, ease: 'power3.out' });

  gsap.set(thumbs, { x: 0, y: 14, rotation: 0, scale: 0.42, opacity: 0 });
  gsap.set(fan, { x: 0, rotation: 0 });

  row.addEventListener('pointerenter', () => {
    row.classList.add('is-active');
    if (tween) tween.kill();
    tween = gsap.to(thumbs, {
      x: (i) => arcTargets[i].x,
      y: (i) => arcTargets[i].y,
      rotation: (i) => arcTargets[i].rotation,
      scale: 1,
      opacity: 1,
      duration: OPEN_DURATION,
      stagger: STAGGER,
      ease: 'back.out(1.35)',
    });
  });

  row.addEventListener('pointermove', (event) => {
    const rect = row.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    moveX(nx * TRACK_SHIFT);
    tilt(nx * 6.5);
  });

  row.addEventListener('pointerleave', () => {
    row.classList.remove('is-active');
    if (tween) tween.kill();
    moveX(0);
    tilt(0);
    tween = gsap.to(thumbs, {
      x: 0,
      y: 14,
      rotation: 0,
      scale: 0.42,
      opacity: 0,
      duration: CLOSE_DURATION,
      stagger: 0.03,
      ease: 'power2.in',
    });
  });
});
