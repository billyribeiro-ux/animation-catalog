/**
 * Tinder-style swipe stack. The top card follows the pointer with tilt and ink
 * stamps — LIKE inks in past the keep side, NOPE past the pass side — while the
 * card behind scales up to take its place. A drag past the threshold flies the
 * card off and promotes the next one; a short drag springs back elastically.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const THRESHOLD = 130;  // px past which a swipe commits
const STAMP_FROM = 36;  // px where the verdict stamp starts to appear
const STAMP_TO = 96;    // px where the stamp is fully inked
const TILT_PER_PX = 0.05; // degrees of tilt per px of horizontal drag
const MAX_TILT = 15;    // tilt clamp, degrees
const VERTICAL_DAMP = 0.45; // how much vertical drag the card follows
const FLY_TIME = 0.55;  // seconds a committed card takes to fly off
// ---------------------------------------------------------------------------------------------

const CAST = [
  { img: '/assets/abstract-05.jpg', name: 'Mara Ellison', line: 'modular synth · Berlin', tags: ['drone', 'analog'] },
  { img: '/assets/abstract-02.jpg', name: 'Jun Park', line: 'vocal design · Seoul', tags: ['grain', 'choir'] },
  { img: '/assets/abstract-07.jpg', name: 'Adaeze Okafor', line: 'drum machines · Lagos', tags: ['perc', 'dub'] },
];

const deck = document.querySelector('[data-deck]');
const dxOut = document.querySelector('[data-dx]');
const passOut = document.querySelector('[data-pass]');
const keepOut = document.querySelector('[data-keep]');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
let cards = []; // bottom … top
let held = null;
let busy = false;

function build() {
  cards = CAST.map((data) => {
    const el = document.createElement('article');
    el.className = 'card';
    el.innerHTML = `
      <img src="${data.img}" alt="" draggable="false" />
      <div class="meta">
        <h2>${data.name}</h2>
        <p>${data.line}</p>
        <ul class="chips">${data.tags.map((t) => `<li>${t}</li>`).join('')}</ul>
      </div>
      <span class="stamp stamp-like">LIKE</span>
      <span class="stamp stamp-nope">NOPE</span>`;
    deck.appendChild(el);
    return el;
  });
  layout();
  gsap.from(deck, { y: 26, autoAlpha: 0, duration: 0.7, ease: 'power3.out' });
}

function layout() {
  const n = cards.length;
  cards.forEach((el, i) => {
    const depth = n - 1 - i; // 0 = top of the stack
    gsap.set(el, { zIndex: 10 + i, x: 0, y: depth * 18, scale: 1 - depth * 0.06, rotation: 0 });
    el.classList.toggle('is-top', depth === 0);
  });
}

function readout(dx) {
  const shown = Math.round(dx);
  dxOut.textContent = `${shown < 0 ? '−' : '+'}${String(Math.abs(shown)).padStart(3, '0')}`;
  const ink = Math.round(clamp01((Math.abs(dx) - STAMP_FROM) / (STAMP_TO - STAMP_FROM)) * 100);
  passOut.textContent = `${dx < 0 ? ink : 0}%`;
  keepOut.textContent = `${dx > 0 ? ink : 0}%`;
}

deck.addEventListener('pointerdown', (event) => {
  if (busy) return;
  const el = event.target.closest('.card');
  if (!el || !el.classList.contains('is-top')) return;
  event.preventDefault();
  el.classList.add('is-held');
  held = { el, startX: event.clientX, startY: event.clientY, dx: 0, dy: 0 };
});

window.addEventListener('pointermove', (event) => {
  if (!held) return;
  held.dx = event.clientX - held.startX;
  held.dy = event.clientY - held.startY;
  const { el, dx, dy } = held;
  gsap.set(el, {
    x: dx,
    y: dy * VERTICAL_DAMP,
    rotation: Math.max(-MAX_TILT, Math.min(MAX_TILT, dx * TILT_PER_PX)),
  });
  const ink = clamp01((Math.abs(dx) - STAMP_FROM) / (STAMP_TO - STAMP_FROM));
  gsap.set(el.querySelector('.stamp-like'), { opacity: dx > 0 ? ink : 0 });
  gsap.set(el.querySelector('.stamp-nope'), { opacity: dx < 0 ? ink : 0 });
  const next = cards[cards.length - 2];
  if (next) {
    const rise = clamp01(Math.abs(dx) / (THRESHOLD * 1.7));
    gsap.set(next, { scale: 0.94 + 0.06 * rise, y: 18 * (1 - rise) });
  }
  readout(dx);
});

window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);
function endDrag() {
  if (!held) return;
  const { el, dx, dy } = held;
  el.classList.remove('is-held');
  held = null;
  if (Math.abs(dx) > THRESHOLD && !busy) {
    commit(el, dx, dy);
  } else {
    gsap.to(el, { x: 0, y: 0, rotation: 0, duration: 0.9, ease: 'elastic.out(1, 0.55)' });
    gsap.to(el.querySelectorAll('.stamp'), { opacity: 0, duration: 0.25, overwrite: true });
    const next = cards[cards.length - 2];
    if (next) gsap.to(next, { scale: 0.94, y: 18, duration: 0.6, ease: 'power3.out', overwrite: true });
    readout(0);
  }
}

function commit(el, dx, dy) {
  busy = true;
  const sign = Math.sign(dx) || 1;
  gsap.to(el, {
    x: sign * window.innerWidth * 0.75,
    y: dy * VERTICAL_DAMP + 60,
    rotation: sign * 32,
    duration: FLY_TIME,
    ease: 'power3.in',
    onComplete: () => {
      // The flown card recycles to the bottom; everyone else moves up one.
      cards = [el, ...cards.filter((c) => c !== el)];
      gsap.set(el.querySelector('.stamp-like'), { opacity: 0 });
      gsap.set(el.querySelector('.stamp-nope'), { opacity: 0 });
      layout();
      cards.forEach((c) => {
        const depth = cards.length - 1 - cards.indexOf(c);
        const toY = depth * 18;
        const toScale = 1 - depth * 0.06;
        gsap.fromTo(
          c,
          { y: toY + 12, scale: toScale - 0.03 },
          { y: toY, scale: toScale, duration: 0.5, ease: 'power3.out', overwrite: true }
        );
      });
      gsap.delayedCall(0.5, () => {
        busy = false;
      });
      readout(0);
    },
  });
}

build();
