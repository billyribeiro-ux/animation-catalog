/**
 * Mask-up reveal. Every headline, card and row sits inside an overflow-hidden mask and
 * slides up from below it — the mask clips the travel so only the clean rise is visible.
 * Blocks marked data-stagger share one tween so their children arrive a beat apart; the rest
 * reveal individually on their own ScrollTrigger. Accent rules draw in after the type lands.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.1; // seconds for one masked block to arrive
const STAGGER = 0.12; // seconds between children of a staggered group
const EASE = 'power4.out'; // arrival curve; the mask hides the start of the travel
const START = 'top 88%'; // when a block begins revealing, as a ScrollTrigger start
const RULE_DELAY = 0.4; // seconds after the reveal that the accent rule draws in
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const items = gsap.utils.toArray('[data-reveal]');

if (!reduced) {
  // The from-state is set up front, before any trigger exists, so nothing flashes.
  gsap.set(items, { yPercent: 118 });

  // Staggered groups: one tween for the whole group, its children arriving in turn.
  document.querySelectorAll('[data-stagger]').forEach((group) => {
    gsap.to(group.querySelectorAll('[data-reveal]'), {
      yPercent: 0,
      duration: DURATION,
      ease: EASE,
      stagger: STAGGER,
      scrollTrigger: { trigger: group, start: START, once: true },
    });
  });

  // Standalone blocks reveal on their own trigger; the mask is their clipping frame.
  items
    .filter((el) => !el.closest('[data-stagger]'))
    .forEach((el) => {
      gsap.to(el, {
        yPercent: 0,
        duration: DURATION,
        ease: EASE,
        scrollTrigger: { trigger: el.parentElement, start: START, once: true },
      });
    });

  // Accent rules draw from the left once the type above them has landed.
  document.querySelectorAll('[data-rule]').forEach((rule) => {
    gsap.from(rule, {
      scaleX: 0,
      duration: 1,
      ease: 'power3.inOut',
      delay: RULE_DELAY,
      scrollTrigger: { trigger: rule.parentElement, start: START, once: true },
    });
  });
}
