/**
 * Hairline draw. Every horizontal rule of an architectural index table scales from 0% to
 * 100% width, left to right, one row at a time, and each row's cells fade in just behind
 * their rule. A closing rule finishes the table; the footer draws its own rule when it
 * enters. Rules are plain divs, so a 1px line stays crisp at any zoom.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STAGGER = 0.1;        // seconds between successive row rules
const RULE_DURATION = 0.75; // seconds a rule takes to draw across
const CELL_AT = 0.12;       // seconds after its rule a row's cells start arriving
const START = 'top 82%';    // when the table begins drawing
// -----------------------------------------------------------------------------------------------

const index = document.querySelector('[data-index]');
const rules = [...index.querySelectorAll('.rule')];
const rows = [...index.querySelectorAll('[data-row]')];
const foot = document.querySelector('[data-foot]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const prime = () => {
  gsap.set(rules, { scaleX: 0 });
  rows.forEach((row) => gsap.set(row.querySelectorAll('.c'), { opacity: 0, y: 10 }));
  gsap.set(foot.querySelector('.rule'), { scaleX: 0 });
  gsap.set([foot.querySelector('.big'), foot.querySelector('.meta')], { opacity: 0, y: 14 });
};

const reveal = () => {
  gsap.set(rules, { scaleX: 1 });
  rows.forEach((row) => gsap.set(row.querySelectorAll('.c'), { opacity: 1, y: 0 }));
  gsap.set(foot.querySelector('.rule'), { scaleX: 1 });
  gsap.set([foot.querySelector('.big'), foot.querySelector('.meta')], { opacity: 1, y: 0 });
};

if (reduced) {
  reveal();
} else {
  prime();

  const timeline = gsap.timeline({ scrollTrigger: { trigger: index, start: START, once: true } });

  // rules[0] sits under the column headings; rules[1..rows.length] belong to the rows;
  // the last one closes the table.
  timeline.to(rules[0], { scaleX: 1, duration: RULE_DURATION, ease: 'power2.inOut' }, 0);
  rows.forEach((row, i) => {
    const at = 0.18 + i * STAGGER;
    timeline
      .to(rules[i + 1], { scaleX: 1, duration: RULE_DURATION, ease: 'power2.inOut' }, at)
      .to(row.querySelectorAll('.c'), { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out', stagger: 0.03 }, at + CELL_AT);
  });
  timeline.to(rules[rules.length - 1], { scaleX: 1, duration: RULE_DURATION, ease: 'power2.inOut' }, 0.18 + rows.length * STAGGER);

  gsap
    .timeline({ scrollTrigger: { trigger: foot, start: START, once: true } })
    .to(foot.querySelector('.rule'), { scaleX: 1, duration: RULE_DURATION, ease: 'power2.inOut' }, 0)
    .to(foot.querySelector('.big'), { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' }, 0.15)
    .to(foot.querySelector('.meta'), { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, 0.4);
}
