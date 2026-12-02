/**
 * The fundamental scroll reveal: a group's children fade in and rise a short distance, one after
 * another, when the group enters the viewport. One gsap.from() per group with a ScrollTrigger
 * that plays it. Put data-reveal on a container to stagger its children, or data-reveal="self"
 * to reveal a single element.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RISE = 48; // px an element travels upward while it fades in
const DURATION = 1; // seconds for one element to arrive
const STAGGER = 0.09; // seconds between siblings
const EASE = 'power3.out';
const START = 'top 82%'; // a group starts when its top crosses 82% of the viewport height
const TOGGLE_ACTIONS = 'play none none none'; // 'play none none reverse' also hides it again on the way out
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Wait for the fonts so every trigger is measured on the final layout.
document.fonts.ready.then(() => {
  if (reduced) return;
  document.querySelectorAll('[data-reveal]').forEach((element) => {
    const targets = element.dataset.reveal === 'self' ? element : [...element.children];
    if (!targets.length) return;
    gsap.from(targets, {
      y: RISE,
      autoAlpha: 0,
      duration: DURATION,
      ease: EASE,
      stagger: STAGGER,
      scrollTrigger: { trigger: element, start: START, toggleActions: TOGGLE_ACTIONS },
    });
  });
});
