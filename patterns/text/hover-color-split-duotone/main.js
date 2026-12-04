/**
 * Color split duotone. Every letter is drawn twice into clipped halves — cyan above the
 * midline, magenta below — so the word reads as one duotone title at rest. The pointer's
 * distance from the word's centre sets how far the halves shear apart horizontally, and
 * each half chases that amount with its own quickTo, so the split travels through the word
 * like a wave and closes back up when the pointer leaves.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHIFT = 16;    // px each half slides apart at the word's centre
const BIAS = 30;     // extra px, scaled by how far the pointer sits left or right of centre
const FOLLOW = 0.55; // seconds the halves take to catch the pointer
const WAVE = 0.09;   // extra follow time per letter, so the split travels like a wave
// -----------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const word = document.querySelector('[data-word]');

const raw = word.textContent.trim();
word.textContent = '';
const halves = [];
[...raw].forEach((ch, i) => {
  const box = document.createElement('span');
  box.className = 'ch';
  box.textContent = ch; // the base glyph sizes the box; the halves paint over it
  const top = document.createElement('span');
  top.className = 'half top';
  top.textContent = ch;
  const bot = document.createElement('span');
  bot.className = 'half bot';
  bot.textContent = ch;
  box.append(top, bot);
  word.appendChild(box);
  halves.push({
    topX: gsap.quickTo(top, 'x', { duration: FOLLOW + i * WAVE, ease: 'power3.out' }),
    botX: gsap.quickTo(bot, 'x', { duration: FOLLOW + i * WAVE, ease: 'power3.out' }),
  });
});

function shear(event) {
  const box = word.getBoundingClientRect();
  const local = (event.clientX - (box.left + box.width / 2)) / (box.width / 2);
  const clamped = Math.max(-1, Math.min(1, local));
  const shift = SHIFT + clamped * BIAS;
  halves.forEach((half) => {
    half.topX(shift);
    half.botX(-shift);
  });
}

function close() {
  halves.forEach((half) => {
    half.topX(0);
    half.botX(0);
  });
}

if (!reduced) {
  word.addEventListener('pointerenter', shear);
  word.addEventListener('pointermove', shear);
  word.addEventListener('pointerleave', close);
}
