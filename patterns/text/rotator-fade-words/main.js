/**
 * Word rotator with a soft crossfade. The words are stacked in one inline-grid cell, so the
 * slot is as wide as the widest word and the headline never reflows as words change. A
 * repeating timeline lets each word hold, then drifts it up and out while the next rises
 * from below; a bar under the headline fills across each word's whole cycle.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOLD = 1.05; // seconds a word stays fully on stage
const CROSS = 0.6; // seconds of crossfade between two words
// ---------------------------------------------------------------------------------------------

const words = [...document.querySelectorAll('[data-slot] > span')];
const fills = [...document.querySelectorAll('[data-bars] i')];
const CYCLE = HOLD + CROSS;

// Establish the starting state before the timeline, so nothing is hidden by a built fromTo.
words.forEach((word, i) => gsap.set(word, { autoAlpha: i === 0 ? 1 : 0, yPercent: i === 0 ? 0 : 45 }));

const timeline = gsap.timeline({ repeat: -1 });
words.forEach((word, i) => {
  const next = words[(i + 1) % words.length];
  const at = i * CYCLE;
  timeline.fromTo(fills[i], { scaleX: 0 }, { scaleX: 1, duration: CYCLE, ease: 'none' }, at);
  timeline.to(word, { autoAlpha: 0, yPercent: -45, duration: CROSS, ease: 'power2.in' }, at + HOLD);
  timeline.fromTo(next, { autoAlpha: 0, yPercent: 45 }, { autoAlpha: 1, yPercent: 0, duration: CROSS, ease: 'power2.out', immediateRender: false }, at + HOLD);
});
