/**
 * Scramble rotator. Every cycle the keyword decodes from random glyphs into the next word
 * with ScrambleTextPlugin, then holds as plain text while the equaliser strip beside the
 * copy keeps flickering. One timeline positions each decode at an explicit time so the
 * cycle length stays exact.
 */
import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';

gsap.registerPlugin(ScrambleTextPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const DECODE = 1.05; // seconds each word takes to decode
const HOLD = 1.25; // seconds the decoded word rests before the next scramble
const CHARS = '+<>/#%&@$01'; // glyph pool used while decoding
const SPEED = 0.35; // how much of the string stays scrambled through the decode
const WORDS = ['route', 'seal', 'mask', 'shuffle', 'verify'];
// ---------------------------------------------------------------------------------------------

const target = document.querySelector('[data-scramble]');

const cycle = DECODE + HOLD;
const timeline = gsap.timeline({ repeat: -1 });
WORDS.forEach((word, i) => {
  timeline.to(
    target,
    {
      duration: DECODE,
      ease: 'none',
      scrambleText: { text: word, chars: CHARS, speed: SPEED },
    },
    i * cycle
  );
});

// The equaliser strip: plain CSS bars with per-bar duration and delay, so the page keeps
// moving while a decoded word holds.
const eq = document.querySelector('[data-eq]');
for (let i = 0; i < 44; i++) {
  const bar = document.createElement('span');
  bar.style.setProperty('--d', (0.7 + Math.random() * 0.8).toFixed(2) + 's');
  bar.style.setProperty('--dl', (-Math.random() * 1.5).toFixed(2) + 's');
  eq.appendChild(bar);
}

gsap.from('.pitch > *, .panel', { autoAlpha: 0, y: 22, duration: 0.9, ease: 'power2.out', stagger: 0.09, delay: 0.15 });
