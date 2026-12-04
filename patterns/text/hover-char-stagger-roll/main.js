/**
 * Char stagger roll: every character of a link sits in its own clipped slot with a duplicate
 * parked below the fold. On hover the duplicates roll up one after another with a tight
 * left-to-right stagger, so a wave of glyphs crosses the word; leaving rolls the wave back
 * down. The two faces of a character are tweened together, and the stagger runs across
 * characters, which is what keeps the wave crisp.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CHAR_DURATION = 1.6; // seconds for one character to roll a full slot
const STAGGER = 0.07; // seconds between the starts of successive characters
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function split(link) {
  const text = link.textContent;
  link.textContent = '';
  const aFaces = [];
  const bFaces = [];
  for (const ch of text) {
    if (ch === ' ') {
      link.appendChild(document.createTextNode('\u00A0'));
      continue;
    }
    const roll = document.createElement('span');
    roll.className = 'roll';
    const a = document.createElement('span');
    a.className = 'roll-face';
    a.textContent = ch;
    const b = document.createElement('span');
    b.className = 'roll-face b';
    b.setAttribute('aria-hidden', 'true');
    b.textContent = ch;
    roll.append(a, b);
    link.appendChild(roll);
    aFaces.push(a);
    bFaces.push(b);
  }
  return [aFaces, bFaces];
}

document.querySelectorAll('.roll-link').forEach((link) => {
  const [aFaces, bFaces] = split(link);
  const timeline = gsap.timeline({ paused: true });
  timeline
    .to(aFaces, { yPercent: -100, duration: CHAR_DURATION, ease: EASE, stagger: STAGGER }, 0)
    .to(bFaces, { yPercent: -100, duration: CHAR_DURATION, ease: EASE, stagger: STAGGER }, 0);

  link.addEventListener('pointerenter', () => {
    if (reduced) timeline.progress(1);
    else timeline.play();
  });
  link.addEventListener('pointerleave', () => {
    if (reduced) timeline.progress(0);
    else timeline.reverse();
  });
});
