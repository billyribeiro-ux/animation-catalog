/**
 * Split-screen counter scroll. Two fixed viewport halves hold tall columns of entries. One
 * scrubbed timeline drives both from the same scroll progress: the dark column rides up
 * through the page while the light column rides back down, in lockstep, so a reader climbs
 * one story and descends its counterpart at the same time.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the columns lag behind the scroll
// ---------------------------------------------------------------------------------------------

const leftCol = document.querySelector('[data-col-left]');
const rightCol = document.querySelector('[data-col-right]');
const readout = document.querySelector('[data-readout]');

// The distance each column slides: its own height minus one viewport. The columns are the
// same height, so one number serves both directions.
const travel = () => leftCol.scrollHeight - window.innerHeight;

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
    },
  },
});

// Left column starts at its top and rides up. The right column's fromTo deliberately starts
// fully scrolled (that IS its resting state) and returns to its top as the page runs out.
timeline.to(leftCol, { y: () => -travel(), duration: 1 }, 0);
timeline.fromTo(rightCol, { y: () => -travel() }, { y: 0, ease: 'none', duration: 1 }, 0);
