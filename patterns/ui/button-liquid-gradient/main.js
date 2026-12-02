/**
 * Liquid gradient button: three blurred radial blobs inside a clipped pill expand and
 * smoothly track the pointer position on hover, with counter-motion on the secondary blobs.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_DURATION = 0.75; // seconds the liquid core lags behind the pointer
const EXPAND_DURATION = 1.1; // seconds for the blobs to swell on hover
const DRIFT_RANGE = 0.42; // share of button width/height the secondary blobs travel
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-liquid-btn]');
const blobA = document.querySelector('[data-blob-a]');
const blobB = document.querySelector('[data-blob-b]');
const blobC = document.querySelector('[data-blob-c]');

const moveCX = gsap.quickTo(blobC, 'x', { duration: FOLLOW_DURATION, ease: 'power3.out' });
const moveCY = gsap.quickTo(blobC, 'y', { duration: FOLLOW_DURATION, ease: 'power3.out' });
const moveAX = gsap.quickTo(blobA, 'x', { duration: FOLLOW_DURATION * 1.25, ease: 'power2.out' });
const moveAY = gsap.quickTo(blobA, 'y', { duration: FOLLOW_DURATION * 1.25, ease: 'power2.out' });
const moveBX = gsap.quickTo(blobB, 'x', { duration: FOLLOW_DURATION * 1.35, ease: 'power2.out' });
const moveBY = gsap.quickTo(blobB, 'y', { duration: FOLLOW_DURATION * 1.35, ease: 'power2.out' });

let hoverTl = null;

function setHover(active) {
  if (hoverTl) hoverTl.kill();
  hoverTl = gsap.timeline({ defaults: { duration: EXPAND_DURATION, ease: 'power2.out' } });
  if (active) {
    hoverTl
      .to(blobC, { scale: 1.55, opacity: 0.95 }, 0)
      .to([blobA, blobB], { scale: 1.32, opacity: 0.9 }, 0)
      .to(button, { borderColor: 'rgba(199, 210, 254, 0.55)' }, 0);
  } else {
    hoverTl
      .to(blobC, { scale: 1, opacity: 0.25, x: 0, y: 0 }, 0)
      .to([blobA, blobB], { scale: 1, opacity: 0.55, x: 0, y: 0 }, 0)
      .to(button, { borderColor: 'rgba(255, 255, 255, 0.22)' }, 0);
  }
}

function onMove(event) {
  const rect = button.getBoundingClientRect();
  const relX = (event.clientX - rect.left) / rect.width - 0.5;
  const relY = (event.clientY - rect.top) / rect.height - 0.5;

  moveCX(relX * rect.width * 0.85);
  moveCY(relY * rect.height * 0.85);
  moveAX(relX * rect.width * DRIFT_RANGE + 36);
  moveAY(relY * rect.height * DRIFT_RANGE + 14);
  moveBX(-relX * rect.width * DRIFT_RANGE - 36);
  moveBY(-relY * rect.height * DRIFT_RANGE - 14);
}

button.addEventListener('pointerenter', (event) => {
  setHover(true);
  onMove(event);
});
button.addEventListener('pointermove', onMove);
button.addEventListener('pointerleave', () => setHover(false));
