/**
 * Highlighter: key phrases are inline <mark> elements with a marker-coloured pseudo-element.
 * When a block scrolls into view, each stroke scales in from the left edge of its phrase, a
 * beat apart when a block holds several, and retracts when the block scrolls back out.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.7; // seconds for one stroke to cross its phrase
const EASE = 'power3.inOut';
const STAGGER = 0.14; // seconds between strokes that share a block
const START = 'top 82%'; // when the block's top crosses 82% of the viewport height
const TOGGLE = 'play none none reverse'; // play on entry, retract on the way back out
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  document.documentElement.classList.add('still');
} else {
  document.querySelectorAll('[data-hl]').forEach((block) => {
    // The stroke reads a CSS variable on its mark, so the tween drives the pseudo-element.
    gsap.fromTo(
      block.querySelectorAll('.hl'),
      { '--sweep': 0 },
      {
        '--sweep': 1,
        duration: DURATION,
        ease: EASE,
        stagger: STAGGER,
        scrollTrigger: { trigger: block, start: START, toggleActions: TOGGLE },
      },
    );
  });
}
