/**
 * Bracket frame snap. Each menu row carries a frame of four square corner brackets,
 * collapsed to a point at the row's centre. On hover the frame springs open — a fast
 * expo-out scale from the centre, so the brackets read as snapping into their corners —
 * while the label's tracking breathes wider and the row's spec note fades in. Leaving the
 * row reverses the timeline back to the collapsed point.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SNAP = 0.6;        // seconds for the brackets to spring open
const COLLAPSE = 0.22;   // start scale of the collapsed bracket frame
const TRACK_OPEN = 0.12; // em letter-spacing of the label once the frame is open
const SPEC_DELAY = 0.1;  // seconds after the snap before the spec note fades in
// -----------------------------------------------------------------------------------------------

const items = [...document.querySelectorAll('.item')];

items.forEach((item) => {
  const box = item.querySelector('.framebox');
  const label = item.querySelector('.label');
  const spec = item.querySelector('.spec');

  gsap.set(box, { scale: COLLAPSE, opacity: 0, transformOrigin: '50% 50%' });

  const timeline = gsap.timeline({ paused: true });
  timeline
    .to(box, { scale: 1, opacity: 1, duration: SNAP, ease: 'expo.out' }, 0)
    .to(label, { letterSpacing: TRACK_OPEN, duration: SNAP, ease: 'expo.out' }, 0)
    .fromTo(spec, { opacity: 0, x: -8 }, { opacity: 1, x: 0, duration: 0.35, ease: 'power2.out' }, SPEC_DELAY);

  item.addEventListener('pointerenter', () => timeline.play());
  item.addEventListener('pointerleave', () => timeline.reverse());
});
