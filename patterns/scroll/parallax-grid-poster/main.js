/**
 * Parallax grid poster. A Swiss typographic exhibition poster splits its background grid
 * rules, midground geometric blocks and foreground display headline into three stacked
 * parallax planes scrubbed by one ScrollTrigger timeline at distinct vertical travel ranges.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the parallax planes lag behind the scroll
const RULES_SHIFT = -44; // px travel for the background grid rules plane
const BLOCKS_SHIFT = -150; // px travel for the midground graphic blocks plane
const TYPE_SHIFT = 160; // px counter-travel for the foreground headline plane
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const planeRules = document.querySelector('[data-plane-rules]');
const planeBlocks = document.querySelector('[data-plane-blocks]');
const planeType = document.querySelector('[data-plane-type]');
const z1 = document.querySelector('[data-z1]');
const z2 = document.querySelector('[data-z2]');
const z3 = document.querySelector('[data-z3]');

const fmt = (v) => `${v >= 0 ? '+' : ''}${Math.round(v)}px`;

gsap.set(planeRules, { y: 0 });
gsap.set(planeBlocks, { y: 60 });
gsap.set(planeType, { y: -20 });

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      z1.textContent = fmt(RULES_SHIFT * p);
      z2.textContent = fmt(60 + (BLOCKS_SHIFT - 60) * p);
      z3.textContent = fmt(-20 + (TYPE_SHIFT + 20) * p);
    },
  },
});

timeline
  .to(planeRules, { y: RULES_SHIFT }, 0)
  .to(planeBlocks, { y: BLOCKS_SHIFT }, 0)
  .to(planeType, { y: TYPE_SHIFT }, 0);
