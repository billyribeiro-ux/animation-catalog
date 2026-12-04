/**
 * Stacked accordion words. A vertical list of oversized words shares one full-height flex
 * column; the active row grows to nearly half the stack while the others compress, its note
 * fades in and its index turns accent. Hovering another row re-balances the whole column.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GROW_ACTIVE = 2.3; // flex-grow of the open row (~44% of the stack)
const GROW_IDLE = 0.72; // flex-grow of every compressed row
const DURATION = 1.25; // seconds for the stack to re-balance
const EASE = 'power3.inOut';
const WORD_SHARE = 0.58; // active word height, share of its row
const WORD_IDLE_SHARE = 0.7; // compressed word height, share of its row
const NOTE_DELAY = 0.3; // seconds before the active note fades in
// -----------------------------------------------------------------------------------------------

const stack = document.querySelector('[data-stack]');
const idx = document.querySelector('[data-idx]');
const rows = [...document.querySelectorAll('[data-row]')];
const ACCENT = '#cdff4f';
const IDLE_NUM = '#5c5c68';
let active = 0;

function wordSize(row, isOpen) {
  const rect = stack.getBoundingClientRect();
  const word = row.querySelector('.word');
  const len = Math.max(4, word.textContent.length);
  const fitWidth = (rect.width * 0.9) / (len * 0.62);
  const rowShare = isOpen ? GROW_ACTIVE / 5.18 : GROW_IDLE / 5.18; // grow units normalised against the total
  const fitHeight = rect.height * rowShare * (isOpen ? WORD_SHARE : WORD_IDLE_SHARE);
  return Math.max(24, Math.min(fitWidth, fitHeight));
}

function apply(which, instant) {
  active = which;
  const setter = instant ? gsap.set : gsap.to;
  rows.forEach((row, i) => {
    const open = i === which;
    setter(row, { flexGrow: open ? GROW_ACTIVE : GROW_IDLE, duration: DURATION, ease: EASE, overwrite: true });
    setter(row.querySelector('.word'), { fontSize: wordSize(row, open), duration: DURATION, ease: EASE, overwrite: true });
    setter(row.querySelector('.num'), { color: open ? ACCENT : IDLE_NUM, duration: 0.5, overwrite: true });
    setter(row.querySelector('.note'), {
      autoAlpha: open ? 1 : 0,
      y: open ? 0 : 10,
      duration: 0.8,
      delay: open && !instant ? NOTE_DELAY : 0,
      ease: 'power2.out',
      overwrite: true,
    });
  });
  idx.textContent = `0${which + 1} / 0${rows.length}`;
}

rows.forEach((row, i) => {
  row.addEventListener('pointerenter', () => {
    if (i !== active) apply(i, false);
  });
});

window.addEventListener('resize', () => apply(active, true));
apply(0, true);
