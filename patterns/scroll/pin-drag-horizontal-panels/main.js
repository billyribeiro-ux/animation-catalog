/**
 * Pin drag horizontal panels.
 *
 * A full-viewport exhibition section pins via ScrollTrigger while vertical scroll drags a
 * horizontal track of showcase panels across the screen, paired with subtle internal image
 * parallax. Direct horizontal pointer dragging maps back to window scroll so both inputs
 * share one continuous position.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the horizontal track lags behind scroll
const IMAGE_PARALLAX = 8; // percent each panel image shifts horizontally inside its frame
const DRAG_GAIN = 1.35; // scroll pixels moved per pixel of horizontal pointer drag
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const track = document.querySelector('[data-track]');
const panels = gsap.utils.toArray('[data-panel]');
const parallaxImgs = gsap.utils.toArray('[data-parallax]');
const ticks = gsap.utils.toArray('[data-ticks] span');
const fill = document.querySelector('[data-fill]');
const countEl = document.querySelector('[data-count]');
const offsetEl = document.querySelector('[data-offset]');

const getTravel = () => Math.max(1, track.scrollWidth - window.innerWidth);

gsap.set(track, { x: 0 });
gsap.set(parallaxImgs, { xPercent: -IMAGE_PARALLAX });
gsap.set(fill, { scaleX: 0 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: stage,
    pin: true,
    start: 'top top',
    end: () => `+=${getTravel()}`,
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      const p = self.progress;
      const active = Math.min(panels.length - 1, Math.round(p * (panels.length - 1)));
      countEl.textContent = `${String(active + 1).padStart(2, '0')} / ${String(panels.length).padStart(2, '0')}`;
      ticks.forEach((tick, i) => tick.classList.toggle('is-active', i === active));
      gsap.set(fill, { scaleX: p });
      offsetEl.textContent = `${String(Math.round(p * getTravel())).padStart(4, '0')} px`;
    },
  },
});

timeline
  .to(track, { x: () => -getTravel() }, 0)
  .to(parallaxImgs, { xPercent: IMAGE_PARALLAX }, 0);

// Allow dragging horizontally with a pointer by forwarding horizontal deltas to vertical scroll.
let dragging = false;
let lastX = 0;

stage.addEventListener('pointerdown', (event) => {
  dragging = true;
  lastX = event.clientX;
  stage.classList.add('is-dragging');
  stage.setPointerCapture(event.pointerId);
});

stage.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const dx = event.clientX - lastX;
  lastX = event.clientX;
  window.scrollBy(0, -dx * DRAG_GAIN);
});

const stopDrag = () => {
  dragging = false;
  stage.classList.remove('is-dragging');
};
stage.addEventListener('pointerup', stopDrag);
stage.addEventListener('pointercancel', stopDrag);
