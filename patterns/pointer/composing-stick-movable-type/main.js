/**
 * Composing stick, movable type. Dragging the pointer left sorts metal type one letter at
 * a time out of the job case and into the composing stick, where every sort lands mirrored
 * (as cast). At full drag the quoins tighten the lockup and a proof pulls out on the stone,
 * right-reading in red ink. The whole sequence is one paused GSAP timeline scrubbed by the
 * drag, so it can be dragged back and forth like a hand press.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'MOVEABLE'; // the line to set — one sort per letter
const DRAG_SPAN = 320; // pixels of leftward drag from empty stick to pulled proof
const CASE_BINS = 'MOV EAB LERS TNIC HDUG PWQ'.replace(/ /g, '');
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const stage = document.querySelector('.stage');
const caseEl = document.querySelector('[data-case]');
const slots = [...document.querySelectorAll('.slot')];

// Build the job case: the first bins hold the letters of the word, the rest are stock.
const letters = CASE_BINS.split('');
letters.forEach((letter, i) => {
  const cell = document.createElement('div');
  cell.className = 'cell';
  cell.dataset.bin = String.fromCharCode(65 + (i % 7));
  const span = document.createElement('span');
  span.textContent = letter;
  cell.appendChild(span);
  caseEl.appendChild(cell);
});

const sources = [...caseEl.querySelectorAll('.cell')].slice(0, WORD.length);
const flys = sources.map(() => {
  const fly = document.createElement('div');
  fly.className = 'sortfly';
  const span = document.createElement('span');
  span.textContent = '\u00B7';
  fly.appendChild(span);
  stage.appendChild(fly);
  return fly;
});

let tl = null;

function build() {
  const progress = tl ? tl.progress() : 0;
  if (tl) tl.kill();
  const sRect = stage.getBoundingClientRect();
  tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });

  sources.forEach((cell, i) => {
    const cr = cell.getBoundingClientRect();
    const sr = slots[i].getBoundingClientRect();
    const fly = flys[i];
    const span = fly.querySelector('span');
    span.textContent = WORD[i];
    gsap.set(fly, {
      left: cr.left - sRect.left,
      top: cr.top - sRect.top,
      width: cr.width,
      height: cr.height,
      fontSize: cr.height * 0.52,
    });
    const at = 0.02 + i * 0.088;
    tl.set(cell.querySelector('span'), { visibility: 'hidden' }, at);
    tl.to(fly, {
      left: sr.left - sRect.left + 3,
      top: sr.top - sRect.top,
      width: sr.width - 6,
      height: sr.height,
      fontSize: sr.height * 0.56,
      duration: 0.075,
      ease: 'power2.inOut',
    }, at);
  });

  tl.to('.quoin.left', { x: -9, duration: 0.06, ease: 'power2.out' }, 0.76);
  tl.to('.quoin.right', { x: 9, duration: 0.06, ease: 'power2.out' }, 0.76);
  tl.fromTo('.proof',
    { autoAlpha: 0, y: 30, rotation: 6 },
    { autoAlpha: 1, y: 0, rotation: -2, duration: 0.1, ease: 'power2.out' },
    0.85
  );
  tl.fromTo('.stamp',
    { autoAlpha: 0, scale: 1.7, rotation: -20 },
    { autoAlpha: 1, scale: 1, rotation: -8, duration: 0.05, ease: 'power3.out' },
    0.95
  );
  tl.progress(progress);
}

document.fonts.ready.then(build);

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(build, 160);
});

// The drag scrubs the timeline: pressing and pulling left sets the line.
let x0 = null;
stage.addEventListener('pointerdown', (e) => {
  x0 = e.clientX;
  stage.setPointerCapture(e.pointerId);
  e.preventDefault();
});
stage.addEventListener('pointermove', (e) => {
  if (x0 === null || !tl) return;
  const p = Math.max(0, Math.min(1, (x0 - e.clientX) / DRAG_SPAN));
  tl.progress(p);
});
const endDrag = () => {
  x0 = null;
};
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);
