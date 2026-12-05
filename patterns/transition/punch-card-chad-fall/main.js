/**
 * Punched card transition. A card slams over the page, a press stamps rows of holes that open
 * as apertures onto the next view, the punched-out chads flutter down, and finally the card
 * tears along its perforation and drops away.
 */
import gsap from 'gsap';

// On a loaded gate, rAF gaps must not freeze the pass mid-cover: run on the wall clock.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const CARD_TIME = 0.3; // seconds for the card to slam in
const STAMP_START = 0.32; // seconds in, when the press starts stamping
const ROW_STEP = 0.03; // seconds between stamped rows
const PUNCH_RATE = 0.72; // share of cells that actually get punched
const TEAR_AT = 0.66; // seconds in, when the card tears along the perforation
const FALL_TIME = 0.44; // seconds for a half to drop off screen
const CHAD_TIME = 0.55; // seconds a chad takes to flutter out of view
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('.card');
const halfTop = document.querySelector('[data-half-top]');
const halfBot = document.querySelector('[data-half-bot]');
const gridTop = document.querySelector('[data-grid-top]');
const gridBot = document.querySelector('[data-grid-bot]');
const chadBox = document.querySelector('[data-chads]');
const views = {
  a: document.querySelector('[data-view="a"]'),
  b: document.querySelector('[data-view="b"]'),
};

gsap.set(views.a, { zIndex: 3 });
gsap.set(views.b, { zIndex: 1 });

const GLYPHS = '0123456789ABCDEFGHIKLMNOP·/';
const rows = []; // each row: array of its cells

function buildGrid(element, rowCount) {
  for (let r = 0; r < rowCount; r++) {
    const row = [];
    for (let c = 0; c < 16; c++) {
      const cell = document.createElement('span');
      cell.className = 'cell';
      if (Math.random() < 0.45) {
        const glyph = document.createElement('i');
        glyph.textContent = GLYPHS[(Math.random() * GLYPHS.length) | 0];
        cell.appendChild(glyph);
      }
      element.appendChild(cell);
      row.push(cell);
    }
    rows.push(row);
  }
}

buildGrid(gridTop, 5);
buildGrid(gridBot, 6);

function dropChad(cell) {
  const rect = cell.getBoundingClientRect();
  const chad = document.createElement('i');
  chad.className = 'chad';
  const size = rect.width * 0.78;
  chad.style.width = size + 'px';
  chad.style.height = size + 'px';
  chad.style.left = rect.left + rect.width * 0.11 + 'px';
  chad.style.top = rect.top + rect.height * 0.11 + 'px';
  chadBox.appendChild(chad);
  gsap.to(chad, {
    x: gsap.utils.random(-60, 70),
    y: window.innerHeight - rect.top + 140,
    rotation: gsap.utils.random(-280, 280),
    duration: gsap.utils.random(CHAD_TIME * 0.8, CHAD_TIME * 1.2),
    ease: 'power1.in',
    onComplete: () => chad.remove(),
  });
}

let running = false;
let showingB = false;

function run() {
  if (running) return;
  running = true;
  const from = showingB ? views.b : views.a;
  const to = showingB ? views.a : views.b;
  showingB = !showingB;

  cells.forEach((cell) => cell.classList.remove('open'));
  // Park the whole card above the frame; y: 0 clears the pixel translate GSAP parses out of
  // the stylesheet's percentage transform, so yPercent alone controls the park.
  gsap.set(card, { y: 0, yPercent: -120, rotation: -1.5 });
  gsap.set([halfTop, halfBot], { yPercent: 0, xPercent: 0, rotation: 0 });

  const tl = gsap.timeline({ onComplete: () => (running = false) });

  // The card slams in as one stiff sheet.
  tl.to(card, { yPercent: 0, rotation: 0, duration: CARD_TIME, ease: 'power3.in' }, 0);

  // Pages swap underneath while the card covers the frame.
  tl.add(() => {
    gsap.set(to, { zIndex: 3 });
    gsap.set(from, { zIndex: 1 });
  }, 0.5);

  // The press stamps rows top to bottom; holes open onto the next page and chads fall.
  rows.forEach((row, index) => {
    const at = STAMP_START + index * ROW_STEP;
    tl.add(() => {
      row.forEach((cell) => {
        if (Math.random() < PUNCH_RATE) {
          cell.classList.add('open');
          dropChad(cell);
        }
      });
    }, at);
  });

  // The new page settles in behind the lace of holes.
  tl.fromTo(
    to.querySelectorAll('.rise'),
    { y: 34, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: 0.34, ease: 'power2.out', stagger: 0.04, immediateRender: false },
    0.6
  );

  // The card tears along its perforation and both halves drop clear of the frame.
  tl.to(halfTop, { yPercent: 260, rotation: 9, xPercent: 4, duration: FALL_TIME, ease: 'power1.in' }, TEAR_AT);
  tl.to(halfBot, { yPercent: 260, rotation: -8, xPercent: -3, duration: FALL_TIME, ease: 'power1.in' }, TEAR_AT + 0.07);
}

const cells = rows.flat();
document.querySelectorAll('.cta').forEach((button) => button.addEventListener('click', run));
