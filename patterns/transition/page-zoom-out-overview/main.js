/**
 * Zoom-out overview page transition: the active page pulls back into a framed thumbnail beside
 * the incoming page on a dark studio canvas, glides laterally across the overview, and zooms
 * back into full bleed on the destination view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OVERVIEW_SCALE = 0.42; // viewport scale while both pages sit side-by-side
const CARD_RADIUS = 26; // px corner radius applied in overview mode
const PAGE_GAP_VW = 8; // vw gap between adjacent full-width pages on the track
const ZOOM_OUT_DURATION = 0.68; // seconds to pull out into overview
const PAN_DURATION = 0.68; // seconds to glide laterally between thumbnails
const ZOOM_IN_DURATION = 0.72; // seconds to zoom into the next page
// ---------------------------------------------------------------------------------------------

const camera = document.querySelector('[data-camera]');
const track = document.querySelector('[data-track]');
const pages = [...document.querySelectorAll('[data-page]')];
const rings = [...document.querySelectorAll('[data-ring]')];
const chromes = [...document.querySelectorAll('[data-chrome]')];
const labels = [...document.querySelectorAll('[data-label]')];
const readout = document.querySelector('[data-index-readout]');
const triggerBtn = document.querySelector('[data-trigger]');
const backBtn = document.querySelector('[data-back]');

const PAGE_STEP_VW = 100 + PAGE_GAP_VW;
const MID_TRACK_VW = -PAGE_STEP_VW * 0.5;

let activeIndex = 0;
let isAnimating = false;

function setFocusState(index) {
  readout.textContent = `${String(index + 1).padStart(2, '0')} / 02`;
  labels.forEach((label, i) => label.classList.toggle('is-focused', i === index));
  pages.forEach((page, i) => {
    page.style.pointerEvents = i === index ? 'auto' : 'none';
  });
}

function transitionTo(nextIndex) {
  if (isAnimating || nextIndex === activeIndex) return;
  isAnimating = true;

  const fromVw = -activeIndex * PAGE_STEP_VW;
  const toVw = -nextIndex * PAGE_STEP_VW;
  const panStartVw = MID_TRACK_VW + (fromVw - MID_TRACK_VW) * 0.08;
  const panEndVw = MID_TRACK_VW + (toVw - MID_TRACK_VW) * 0.08;

  const tl = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      isAnimating = false;
      setFocusState(activeIndex);
    },
  });

  // Phase 1: Pull back from full bleed so both pages come into view side by side.
  tl.to(camera, { scale: OVERVIEW_SCALE, duration: ZOOM_OUT_DURATION, ease: 'power3.inOut' }, 0)
    .to(track, { x: `${panStartVw}vw`, duration: ZOOM_OUT_DURATION, ease: 'power3.inOut' }, 0)
    .to(pages, { borderRadius: CARD_RADIUS, duration: ZOOM_OUT_DURATION * 0.8, ease: 'power2.out' }, 0)
    .to(chromes, { autoAlpha: 1, duration: 0.45, ease: 'power2.out' }, 0.3)
    .to(rings[activeIndex], { borderColor: 'rgba(226, 165, 94, 0.75)', duration: 0.35 }, 0.35);

  // Phase 2: Glide across the overview and hand focus from the current thumbnail to the next.
  const panAt = ZOOM_OUT_DURATION;
  tl.to(track, { x: `${panEndVw}vw`, duration: PAN_DURATION, ease: 'power2.inOut' }, panAt)
    .to(pages[activeIndex], { opacity: 0.58, duration: PAN_DURATION * 0.7, ease: 'power2.inOut' }, panAt + 0.1)
    .fromTo(
      pages[nextIndex],
      { opacity: 0.72 },
      { opacity: 1, duration: PAN_DURATION * 0.7, ease: 'power2.inOut' },
      panAt + 0.1
    )
    .to(rings[activeIndex], { borderColor: 'rgba(255, 255, 255, 0.08)', duration: 0.35 }, panAt + 0.15)
    .to(rings[nextIndex], { borderColor: 'rgba(226, 165, 94, 0.85)', duration: 0.35 }, panAt + 0.25)
    .call(() => setFocusState(nextIndex), null, panAt + PAN_DURATION * 0.45);

  // Phase 3: Zoom into the selected page until it fills the viewport again.
  const zoomInAt = ZOOM_OUT_DURATION + PAN_DURATION;
  tl.to(chromes, { autoAlpha: 0, duration: 0.35, ease: 'power2.in' }, zoomInAt)
    .to(rings[nextIndex], { borderColor: 'rgba(226, 165, 94, 0)', duration: 0.35 }, zoomInAt)
    .to(camera, { scale: 1, duration: ZOOM_IN_DURATION, ease: 'power3.inOut' }, zoomInAt)
    .to(track, { x: `${toVw}vw`, duration: ZOOM_IN_DURATION, ease: 'power3.inOut' }, zoomInAt)
    .to(pages, { borderRadius: 0, opacity: 1, duration: ZOOM_IN_DURATION * 0.8, ease: 'power2.inOut' }, zoomInAt);
}

gsap.set(pages[1], { left: `${PAGE_STEP_VW}vw` });
setFocusState(0);

triggerBtn.addEventListener('click', () => transitionTo(1));
backBtn.addEventListener('click', () => transitionTo(0));
