/**
 * Type explode and reassemble. The headline is split into per-letter spans once. A click
 * blasts every letter outward along its own ray from the word's centre with rotation and a
 * colour flash, then staggered letters fly home with a back-out settle, as if the word were
 * typeset again. A repeated click kills the running timeline and restarts from rest.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BLAST_TIME = 0.62;  // seconds the letters take to fly out
const SET_TIME = 1.15;    // seconds each letter takes to fly home
const HOLD = 0.18;        // seconds the scatter holds before returning
const SET_STAGGER = 0.03; // seconds between letters starting home
const DIST_MIN = 110;     // px scatter distance, nearest letter
const DIST_MAX = 300;     // px scatter distance, farthest letter
const INK = '#1a1610';
const ACCENT = '#b8451a';
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const word = document.querySelector('[data-word]');
const status = document.querySelector('[data-status]');

const text = word.textContent;
word.textContent = '';
const chars = [];
for (const ch of text) {
  const span = document.createElement('span');
  span.className = 'char';
  span.textContent = ch;
  word.appendChild(span);
  chars.push(span);
}

let tl = null;

function explode() {
  if (tl) tl.kill();
  gsap.set(chars, { x: 0, y: 0, rotation: 0, color: INK });

  const box = word.getBoundingClientRect();
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;

  tl = gsap.timeline({
    onComplete: () => {
      status.textContent = 'state — resting';
      tl = null;
    },
  });
  status.textContent = 'state — in flight';

  chars.forEach((ch, i) => {
    const b = ch.getBoundingClientRect();
    const ox = b.left + b.width / 2 - cx;
    const oy = b.top + b.height / 2 - cy;
    const ang = Math.atan2(oy, ox) + (Math.random() * 0.9 - 0.45);
    const dist = DIST_MIN + Math.random() * (DIST_MAX - DIST_MIN);
    const home = HOLD + 0.55 + SET_STAGGER * i;
    tl.to(ch, {
      x: Math.cos(ang) * dist,
      y: Math.sin(ang) * dist - 60,
      rotation: gsap.utils.random(-75, 75),
      duration: BLAST_TIME,
      ease: 'power3.out',
    }, 0);
    tl.to(ch, { color: ACCENT, duration: 0.18, ease: 'power2.out' }, 0);
    tl.to(ch, { x: 0, y: 0, rotation: 0, duration: SET_TIME, ease: 'back.out(1.5)' }, home);
    tl.to(ch, { color: INK, duration: 0.45, ease: 'power2.out' }, home + 0.1);
  });
  tl.call(() => {
    status.textContent = 'state — setting';
  }, null, HOLD + 0.4);
}

word.addEventListener('click', explode);
