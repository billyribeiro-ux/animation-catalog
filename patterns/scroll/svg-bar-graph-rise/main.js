/**
 * SVG bar graph rise: eight quarterly bars grow from the chart baseline in a staggered
 * sequence. One scrubbed timeline drives the whole stagger, so scroll progress maps across
 * every bar evenly, and each value label lands exactly as its bar finishes rising.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the chart lags behind the scroll
const RISE = 0.55; // share of the timeline each bar spends rising
const STAGGER = 0.05; // offset between successive bars, in timeline units
const TOTAL = 601; // sum of the eight quarters, drives the tally readout
// ---------------------------------------------------------------------------------------------

const bars = gsap.utils.toArray('[data-bar]');
const values = gsap.utils.toArray('[data-value]');
const xlabels = gsap.utils.toArray('[data-x]');
const tally = document.querySelector('[data-tally]');

gsap.set(bars, { scaleY: 0, transformOrigin: '50% 100%' });
gsap.set(values, { opacity: 0 });
gsap.set(xlabels, { opacity: 0 });

const timeline = gsap.timeline({
  defaults: { ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      tally.textContent = '$' + String(Math.round(self.progress * TOTAL)).padStart(3, '0') + 'M';
    },
  },
});

// Bars rise first, label i fades in over the final stretch of bar i.
timeline.to(bars, { scaleY: 1, duration: RISE, stagger: STAGGER }, 0.04);
timeline.to(values, { opacity: 1, duration: 0.12, stagger: STAGGER, ease: 'power1.out' }, 0.04 + RISE - 0.12);
timeline.to(xlabels, { opacity: 1, duration: 0.16, stagger: 0.012, ease: 'none' }, 0.04);
