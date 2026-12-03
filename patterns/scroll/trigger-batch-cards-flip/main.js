/**
 * Trigger batch cards flip: ScrollTrigger.batch groups cards that enter the viewport together
 * and flips each batch into place with 3D perspective.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ROTATE_X = -68; // initial 3D tilt in degrees
const OFFSET_Y = 48; // vertical travel in pixels
const DURATION = 0.8; // seconds per card flip
const STAGGER = 0.12; // seconds between cards in the same batch
const BATCH_MAX = 3; // maximum cards grouped into a single batch
const START = 'top 86%'; // viewport threshold for entering a batch
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const cards = gsap.utils.toArray('[data-batch-card]');

if (!reduced) {
  gsap.set(cards, { rotateX: ROTATE_X, y: OFFSET_Y, autoAlpha: 0 });

  ScrollTrigger.batch(cards, {
    batchMax: BATCH_MAX,
    start: START,
    once: true,
    onEnter(batch) {
      gsap.to(batch, {
        rotateX: 0,
        y: 0,
        autoAlpha: 1,
        duration: DURATION,
        stagger: STAGGER,
        ease: 'power3.out',
        overwrite: true,
      });
    },
  });
}
