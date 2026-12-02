/**
 * Stat bars. When a chart scrolls into view its bars grow from their baseline, one after
 * another: vertical bars rise (scaleY from the bottom), horizontal bars stretch (scaleX from
 * the left), the grid draws in first and the labels fade in behind. Each chart plays once.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BAR = 1.2; // seconds for one bar to reach its full length
const STAGGER = 0.06; // seconds between bars
const EASE = 'power4.out'; // growth curve
const START = 'top 72%'; // a chart begins as its top crosses 72% of the viewport height
const LABEL_DELAY = 0.35; // seconds before a chart's first label fades in
// ---------------------------------------------------------------------------------------------

const chart = document.querySelector('[data-chart]');
const markets = document.querySelector('[data-markets]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  if (reduced) return;
  // Vertical bars: scaled from their baseline so the corners stay put.
  gsap.from(chart.querySelectorAll('.bar i'), {
    scaleY: 0,
    transformOrigin: '50% 100%',
    duration: BAR,
    ease: EASE,
    stagger: STAGGER,
    scrollTrigger: { trigger: chart, start: START, once: true },
  });
  gsap.from(chart.querySelectorAll('.grid-lines i'), {
    scaleX: 0,
    transformOrigin: '0% 50%',
    duration: 0.9,
    ease: 'power3.out',
    stagger: 0.05,
    scrollTrigger: { trigger: chart, start: START, once: true },
  });
  gsap.from(chart.querySelectorAll('.bar__value'), {
    autoAlpha: 0,
    y: 8,
    duration: 0.5,
    ease: 'power2.out',
    delay: LABEL_DELAY,
    stagger: STAGGER,
    scrollTrigger: { trigger: chart, start: START, once: true },
  });
  // Horizontal bars: the same growth, stretched from the left.
  gsap.from(markets.querySelectorAll('.track i'), {
    scaleX: 0,
    transformOrigin: '0% 50%',
    duration: BAR,
    ease: EASE,
    stagger: 0.09,
    scrollTrigger: { trigger: markets, start: START, once: true },
  });
  gsap.from(markets.querySelectorAll('b'), {
    autoAlpha: 0,
    duration: 0.5,
    delay: LABEL_DELAY,
    stagger: 0.09,
    scrollTrigger: { trigger: markets, start: START, once: true },
  });
  ScrollTrigger.refresh();
});
