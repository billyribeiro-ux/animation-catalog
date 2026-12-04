/**
 * Scramble-on-hover button label.
 *
 * Hovering fires a scramble that resolves back to the real label left to right; pointer
 * travel across the button re-arms it so the label keeps cracking while the pointer moves,
 * and a click fires a short border flash.
 */
import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';

gsap.registerPlugin(ScrambleTextPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const LABEL_TEXT = 'Request early access';
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/<>*+=';
const SCRAMBLE_DURATION = 2.2; // seconds of the whole scramble
const REVEAL_DELAY = 1.4; // seconds the label churns as pure glyphs before resolving
const REARM_DISTANCE = 26; // pointer travel in px that re-triggers a scramble
const REARM_COOLDOWN = 0.16; // seconds between two scrambles
const FLASH_SECONDS = 0.6; // seconds the click border flash lasts
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-scramble-btn]');
const label = document.querySelector('[data-scramble-label]');
const flash = document.querySelector('[data-flash]');

let lastX = 0;
let lastY = 0;
let lastStart = 0;

const scramble = () => {
  const now = performance.now();
  if (now - lastStart < REARM_COOLDOWN * 1000) return;
  lastStart = now;
  gsap.to(label, {
    duration: SCRAMBLE_DURATION,
    ease: 'none',
    overwrite: true,
    scrambleText: { text: LABEL_TEXT, chars: GLYPHS, revealDelay: REVEAL_DELAY },
  });
};

button.addEventListener('pointerenter', (event) => {
  lastX = event.clientX;
  lastY = event.clientY;
  scramble();
});

button.addEventListener('pointermove', (event) => {
  if (Math.hypot(event.clientX - lastX, event.clientY - lastY) < REARM_DISTANCE) return;
  lastX = event.clientX;
  lastY = event.clientY;
  scramble();
});

button.addEventListener('click', () => {
  gsap.fromTo(flash, { opacity: 1 }, { opacity: 0, duration: FLASH_SECONDS, ease: 'power2.out' });
  gsap.fromTo(
    button,
    { borderColor: 'rgba(255, 90, 31, 0.95)' },
    {
      borderColor: 'rgba(43, 47, 56, 1)',
      duration: FLASH_SECONDS,
      ease: 'power2.out',
      onComplete: () => gsap.set(button, { clearProps: 'borderColor' }),
    }
  );
});
