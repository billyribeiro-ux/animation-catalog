/**
 * Depth restack. Four journal cards sit centred in a pinned stage; one scrubbed timeline lifts
 * each new card up the page while every card already on the pile scales down, slides a step
 * toward the top edge and dims a step, so the pile reads as a stack receding in depth.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8;      // seconds the stack trails the scroll
const DEPTH_SCALE = 0.13; // shrink per depth step under the pile
const DEPTH_LIFT = -9;    // yPercent toward the top edge per depth step
const DEPTH_VEIL = 0.3;   // dim per depth step under the pile
// ---------------------------------------------------------------------------------------------

const cards = gsap.utils.toArray('[data-card]');
const lifts = cards.map((card) => card.querySelector('[data-lift]'));
const veils = cards.map((card) => card.querySelector('[data-veil]'));
const count = document.querySelector('[data-count]');

cards.forEach((card, i) => {
  card.style.zIndex = i + 1;
});
gsap.set(cards, { xPercent: -50, yPercent: -50 });
gsap.set(lifts.slice(1), { yPercent: 150 });

const SEG = 1 / (cards.length - 1);
const tl = gsap.timeline({
  defaults: { duration: SEG, ease: 'power1.inOut' },
  scrollTrigger: {
    trigger: '.deck-track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      count.textContent = `0${1 + Math.round(self.progress * (cards.length - 1))}`;
    },
  },
});

cards.forEach((card, i) => {
  if (!i) return;
  const at = (i - 1) * SEG;
  tl.fromTo(lifts[i], { yPercent: 150 }, { yPercent: 0 }, at)
    .to(lifts.slice(0, i), {
      scale: (j) => 1 - DEPTH_SCALE * (i - j),
      yPercent: (j) => DEPTH_LIFT * (i - j),
    }, at)
    .to(veils.slice(0, i), { opacity: (j) => DEPTH_VEIL * (i - j) }, at);
});
