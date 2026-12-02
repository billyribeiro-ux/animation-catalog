/**
 * Scramble on enter. Headings and figures arrive as noise: when a block scrolls into view
 * its characters churn through random glyphs, then lock into the real text from left to
 * right. ScrambleTextPlugin does the churning; every element has its own trigger, so
 * headings further down resolve as they are reached.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';

gsap.registerPlugin(ScrollTrigger, ScrambleTextPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%*+=@'; // what headings churn through
const DIGITS = '0123456789'; // what figures churn through
const SPEED = 0.6; // lower is slower churn
const REVEAL_DELAY = 0.2; // share of the tween spent as pure noise before letters lock in
const DURATION = 1.3; // seconds for an element to resolve
const START = 'top 85%'; // an element starts resolving when its top crosses 85% of the viewport
const TOGGLE = 'restart none none none'; // resolve again on each new entry
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Without motion every element simply reads as written.
if (!reduced) {
  document.fonts.ready.then(() => {
    gsap.utils.toArray('[data-scramble]').forEach((element) => {
      const chars = element.dataset.scramble === 'digits' ? DIGITS : GLYPHS;
      gsap
        .timeline({ scrollTrigger: { trigger: element, start: START, toggleActions: TOGGLE } })
        .to(
          element,
          {
            duration: DURATION,
            ease: 'none',
            immediateRender: true, // show noise from the first frame rather than the answer
            scrambleText: { text: '{original}', chars, speed: SPEED, revealDelay: REVEAL_DELAY, tweenLength: false },
          },
          Number(element.dataset.delay ?? 0),
        );
    });

    // Supporting copy arrives with a quiet fade so the scramble stays the only event.
    gsap.utils.toArray('[data-fade]').forEach((element) => {
      gsap.from(
        element,
        {
          autoAlpha: 0,
          y: 14,
          duration: 0.8,
          ease: 'power3.out',
          delay: Number(element.dataset.delay ?? 0),
          scrollTrigger: { trigger: element, start: START, toggleActions: TOGGLE },
        },
      );
    });
  });
}
