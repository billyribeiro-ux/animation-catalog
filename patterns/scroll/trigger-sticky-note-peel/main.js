/**
 * Trigger sticky note peel: sticky notes drop onto the board with 3D lift and settle into
 * slight natural angles while their bottom-right corner curls up on scroll enter.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DROP_Y = -64; // initial vertical offset before dropping onto the board
const LIFT_ROTATE_X = 28; // initial 3D pitch in degrees
const DURATION = 0.85; // seconds for the drop and settle
const STAGGER = 0.1; // seconds between notes in a batch
const PEEL_SCALE = 1; // resting scale of the peeled corner curl
const START = 'top 85%'; // ScrollTrigger start position
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const notes = gsap.utils.toArray('[data-note]');

if (reduced) {
  notes.forEach((note) => {
    gsap.set(note, { rotation: Number(note.dataset.tilt || 0) });
  });
} else {
  notes.forEach((note) => {
    const peel = note.querySelector('[data-peel]');
    gsap.set(note, {
      y: DROP_Y,
      rotateX: LIFT_ROTATE_X,
      rotation: Number(note.dataset.tilt || 0) * 3,
      scale: 1.06,
      autoAlpha: 0,
    });
    gsap.set(peel, { scale: 0.15 });
  });

  ScrollTrigger.batch(notes, {
    batchMax: 3,
    start: START,
    once: true,
    onEnter(batch) {
      batch.forEach((note, index) => {
        const tilt = Number(note.dataset.tilt || 0);
        const peel = note.querySelector('[data-peel]');
        const tl = gsap.timeline({ delay: index * STAGGER });
        tl.to(note, {
          y: 0,
          rotateX: 0,
          rotation: tilt,
          scale: 1,
          autoAlpha: 1,
          duration: DURATION,
          ease: 'back.out(1.4)',
        }).to(
          peel,
          {
            scale: PEEL_SCALE,
            duration: 0.45,
            ease: 'power2.out',
          },
          '-=0.35'
        );
      });
    },
  });
}
