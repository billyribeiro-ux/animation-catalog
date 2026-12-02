/**
 * Repeat stagger: a headline is repeated as stacked copies. They start piled behind the
 * original, then stagger apart a beat at a time, each one rising a step further and fading a
 * step more. The hero repeats on load; blocks marked `enter` wait until they scroll into view.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COPIES = 5; // stacked copies, the original line included
const GAP = 0.5; // em that each copy rests above the copy in front of it
const FADE = 0.19; // opacity lost per copy
const STAGGER = 0.11; // seconds between copies setting off
const DURATION = 1.25; // seconds for one copy to travel to its place
const EASE = 'expo.out';
const START = 'top 80%'; // when an `enter` block repeats
const WAVE = 0.9; // percent of its height that a settled copy drifts up and down by
const WAVE_TIME = 1.7; // seconds per drift
const WAVE_LAG = 0.22; // seconds between one copy's drift and the next
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-echo]').forEach((element) => {
  // Keep one readable line for assistive technology and rebuild it as identical visual copies.
  const text = element.textContent.trim();
  element.setAttribute('aria-label', text);
  element.textContent = '';
  element.style.setProperty('--headroom', (COPIES - 1) * GAP + 'em');
  const copies = [];
  for (let index = COPIES - 1; index >= 0; index--) {
    const copy = document.createElement('span');
    copy.className = 'echo-copy';
    copy.setAttribute('aria-hidden', 'true');
    copy.textContent = text;
    element.append(copy);
    copies[index] = copy; // the original ends up last in the DOM, so it paints on top
  }
  const echoes = copies.slice(1);
  const rest = { y: (index) => -(index + 1) * GAP + 'em', opacity: (index) => 1 - (index + 1) * FADE };

  if (reduced) {
    gsap.set(echoes, rest);
    return;
  }

  gsap.fromTo(echoes, { y: 0, opacity: 0 }, {
    ...rest,
    duration: DURATION,
    ease: EASE,
    stagger: STAGGER,
    scrollTrigger: element.dataset.echo === 'enter' && {
      trigger: element,
      start: START,
      toggleActions: 'play none none reverse',
    },
  });

  // Once spread, the copies drift a little out of step, so the echo keeps moving like sound.
  echoes.forEach((copy, index) => {
    gsap.to(copy, {
      yPercent: -WAVE,
      duration: WAVE_TIME,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
      delay: DURATION + STAGGER * index * 2,
    });
  });
});
