/**
 * Grid zoom out pan in: zooms the camera back to reveal both scenes side-by-side in a studio
 * overview, pans smoothly to the target scene, and zooms cleanly back into full bleed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM_SCALE = 0.43; // overview scale showing both full scenes side-by-side
const GAP_VW = 5; // horizontal gap in viewport width percent between scene cards
const ZOOM_OUT_DURATION = 0.65; // seconds to pull back into the side-by-side overview
const PAN_DURATION = 0.9; // seconds to pan across from scene A to scene B
const ZOOM_IN_DURATION = 0.65; // seconds to zoom cleanly back into full bleed
const CARD_RADIUS = 24; // corner radius in pixels while zoomed out
// ---------------------------------------------------------------------------------------------

const camera = document.querySelector('[data-camera]');
const rail = document.querySelector('[data-rail]');
const cards = [...document.querySelectorAll('[data-card]')];
const overview = document.querySelector('[data-overview]');
const trigger = document.querySelector('[data-trigger]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let currentIndex = 0;
let busy = false;

function railOffset(index) {
  const stepPx = window.innerWidth * (1 + GAP_VW / 100);
  return -index * stepPx;
}

function midOffset() {
  const stepPx = window.innerWidth * (1 + GAP_VW / 100);
  return -0.5 * stepPx;
}

function swap() {
  if (busy) return;
  const nextIndex = (currentIndex + 1) % cards.length;
  const targetX = railOffset(nextIndex);

  if (reduced) {
    currentIndex = nextIndex;
    gsap.set(rail, { x: targetX });
    trigger.textContent = currentIndex === 0 ? 'Pan Gallery →' : '← Return Gallery';
    return;
  }

  busy = true;
  const midX = midOffset();
  const tPan = ZOOM_OUT_DURATION * 0.85;
  const tZoomIn = tPan + PAN_DURATION * 0.82;

  const tl = gsap.timeline({
    onComplete() {
      currentIndex = nextIndex;
      trigger.textContent = currentIndex === 0 ? 'Pan Gallery →' : '← Return Gallery';
      busy = false;
    },
  });

  // Phase 1: pull back so both scene cards sit side-by-side in frame.
  tl.to(camera, { scale: ZOOM_SCALE, duration: ZOOM_OUT_DURATION, ease: 'power2.out' }, 0)
    .to(cards, { borderRadius: CARD_RADIUS, duration: ZOOM_OUT_DURATION, ease: 'power2.out' }, 0)
    .to(rail, { x: midX, duration: ZOOM_OUT_DURATION + PAN_DURATION * 0.35, ease: 'power2.inOut' }, 0.08)
    .to(overview, { opacity: 1, duration: 0.35, ease: 'power2.out' }, 0.3);

  // Phase 2: pan across to align the target scene card.
  tl.to(rail, { x: targetX, duration: PAN_DURATION * 0.72, ease: 'power2.inOut' }, tPan + PAN_DURATION * 0.28);

  // Phase 3: zoom back to full-bleed on the incoming scene.
  tl.to(overview, { opacity: 0, duration: 0.25, ease: 'power2.in' }, tZoomIn - 0.1)
    .to(camera, { scale: 1, duration: ZOOM_IN_DURATION, ease: 'power3.inOut' }, tZoomIn)
    .to(cards, { borderRadius: 0, duration: ZOOM_IN_DURATION, ease: 'power3.inOut' }, tZoomIn);
}

window.addEventListener('resize', () => {
  if (!busy) {
    gsap.set(rail, { x: railOffset(currentIndex) });
  }
});

trigger.addEventListener('click', swap);
