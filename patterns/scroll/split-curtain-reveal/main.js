/**
 * Opposing vertical split curtain reveal with counter-moving display typography.
 *
 * Two 50%-wide shutters share a full-viewport typographic composition across their center
 * seam. Scroll drives one scrubbed timeline from 0 to 1, sliding the shutters outward while
 * scaling the revealed hero frame down and sweeping its two display lines in opposite directions.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the shutters lag behind scroll
const COUNTER_TRAVEL = 14; // viewport-width percentage each hero line travels across center
const HERO_ZOOM_START = 1.2; // initial scale of the hero artwork behind the closed shutters
const PANEL_TRAVEL = 100; // xPercent each shutter travels outward at full scroll
// ---------------------------------------------------------------------------------------------

const panelLeft = document.querySelector('[data-panel-left]');
const panelRight = document.querySelector('[data-panel-right]');
const heroImg = document.querySelector('[data-hero-img]');
const lineTop = document.querySelector('[data-line-top]');
const lineBottom = document.querySelector('[data-line-bottom]');
const footer = document.querySelector('[data-footer]');
const readout = document.querySelector('[data-readout]');

gsap.set(panelLeft, { xPercent: 0 });
gsap.set(panelRight, { xPercent: 0 });
gsap.set(heroImg, { scale: HERO_ZOOM_START, filter: 'brightness(0.76)' });
gsap.set(lineTop, { x: `${-COUNTER_TRAVEL}vw` });
gsap.set(lineBottom, { x: `${COUNTER_TRAVEL}vw` });
gsap.set(footer, { opacity: 0, y: 24 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
    },
  },
});

timeline
  .to(panelLeft, { xPercent: -PANEL_TRAVEL }, 0)
  .to(panelRight, { xPercent: PANEL_TRAVEL }, 0)
  .to(heroImg, { scale: 1.0, filter: 'brightness(1)' }, 0)
  .to(lineTop, { x: `${COUNTER_TRAVEL * 0.45}vw` }, 0)
  .to(lineBottom, { x: `${-COUNTER_TRAVEL * 0.45}vw` }, 0)
  .to(footer, { opacity: 1, y: 0, duration: 0.42, ease: 'power2.out' }, 0.56);
