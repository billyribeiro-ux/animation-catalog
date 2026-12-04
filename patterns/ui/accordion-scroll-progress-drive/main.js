/**
 * Scroll-driven accordion.
 *
 * A sticky stage holds four accordion rows. The scroll position — scrubbed through one
 * timeline — peels each panel open in turn: the open row collapses back to its strip while
 * the next one expands to fill the stage, so exactly one panel is open at any scroll depth
 * and the visitor never clicks anything. Heights are function-based so a resize re-measures
 * the open height through ScrollTrigger's refresh.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STRIP = 76; // collapsed height of a row, px
const STEPS = [0.06, 0.37, 0.68]; // scroll progress where each hand-over starts
const HAND = 0.24; // length of one hand-over on the 0-1 timeline
const SCRUB = 0.7; // seconds the rows lag behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const rows = [...document.querySelectorAll('[data-row]')];
const bodies = rows.map((row) => row.querySelector('[data-body]'));
const pluses = rows.map((row) => row.querySelector('[data-plus]'));
const readout = document.querySelector('[data-readout]');

const openHeight = () => Math.max(STRIP + 120, stage.clientHeight - STRIP * (rows.length - 1));

gsap.set(rows[0], { height: openHeight() });
rows.slice(1).forEach((row) => gsap.set(row, { height: STRIP }));
gsap.set(bodies[0], { opacity: 1 });
gsap.set(pluses[0], { rotate: 45 });

const timeline = gsap.timeline({
  defaults: { ease: 'power2.inOut' },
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

for (let i = 1; i < rows.length; i++) {
  const t = STEPS[i - 1];
  timeline
    .to(rows[i - 1], { height: () => STRIP, duration: HAND }, t)
    .to(rows[i], { height: openHeight, duration: HAND }, t)
    .to(bodies[i - 1], { opacity: 0, y: -16, duration: HAND * 0.4 }, t)
    .fromTo(bodies[i], { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: HAND * 0.45, immediateRender: false }, t + HAND * 0.5)
    .to(pluses[i - 1], { rotate: 0, duration: HAND * 0.5 }, t)
    .to(pluses[i], { rotate: 45, duration: HAND * 0.5 }, t);
}
