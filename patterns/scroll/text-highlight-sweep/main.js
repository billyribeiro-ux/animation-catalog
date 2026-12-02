/**
 * Highlighter sweep. Every <mark> gets a marker stroke inserted behind its words. When a
 * block enters the viewport its lines rise into place, then the strokes sweep from left to
 * right with a short stagger, so the emphasis looks hand-added after the words arrive.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START = 'top 78%'; // when a block's top crosses 78% of the viewport height
const ONCE = true; // sweep only the first time a block enters
const RISE = 0.9; // seconds for a line to rise into place
const SWEEP = 1.1; // seconds for one stroke to cross its words
const DELAY = 0.35; // seconds between the first line arriving and the first stroke starting
const STAGGER = 0.09; // seconds between successive lines, and between successive strokes
// ---------------------------------------------------------------------------------------------

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.querySelectorAll('[data-enter]').forEach((block) => {
    const strokes = [...block.querySelectorAll('mark')].map((mark) => mark.appendChild(document.createElement('i')));
    const lines = [...block.querySelectorAll('[data-line]')];
    gsap
      .timeline({ scrollTrigger: { trigger: block, start: START, once: ONCE } })
      .from(lines, { yPercent: 70, autoAlpha: 0, duration: RISE, ease: 'power3.out', stagger: STAGGER })
      .to(strokes, { scaleX: 1, duration: SWEEP, ease: 'power3.out', stagger: STAGGER }, DELAY);
  });
}
