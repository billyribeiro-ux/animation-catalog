/**
 * Dial rotate. Each letter sits in a split-flap tile: a rotor with a front and a back face
 * turns 180° around the X axis, the back face carries the next word's letter, and when the
 * rotor lands it is reset invisibly with the new letter in front and the following word's
 * letter behind. Hovering the board keeps the words cycling; leaving it lets the word rest.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['ROTATION', 'GYRATION', 'WHIRLING', 'SPINNING'];
const FLIP = 0.55; // seconds one tile takes to turn
const STAGGER = 0.05; // seconds between tiles
const EVERY = 1.5; // seconds between advances while hovered
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const cells = WORDS[0].split('').map(() => {
  const cell = document.createElement('div');
  cell.className = 'cell';
  cell.innerHTML = '<div class="rotor"><div class="face front"></div><div class="face back"></div></div>';
  board.appendChild(cell);
  const rotor = cell.firstElementChild;
  return { rotor, front: rotor.children[0], back: rotor.children[1] };
});

let word = 0;
let flipping = false;
let hovered = false;
let timer = null;

cells.forEach((cell, i) => {
  cell.front.textContent = WORDS[0][i];
  cell.back.textContent = WORDS[1][i];
});

function advance() {
  if (flipping) return;
  flipping = true;
  word = (word + 1) % WORDS.length;
  const target = WORDS[word];
  const after = WORDS[(word + 1) % WORDS.length];
  cells.forEach((cell, i) => {
    cell.back.textContent = target[i];
    gsap.to(cell.rotor, {
      rotationX: -180,
      duration: FLIP,
      delay: i * STAGGER,
      ease: 'power2.inOut',
      onComplete() {
        gsap.set(cell.rotor, { rotationX: 0 });
        cell.front.textContent = target[i];
        cell.back.textContent = after[i];
        if (i === cells.length - 1) flipping = false;
      },
    });
  });
}

function schedule() {
  timer = gsap.delayedCall(EVERY, () => {
    if (!hovered) return;
    advance();
    schedule();
  });
}

board.addEventListener('pointerenter', () => {
  hovered = true;
  advance();
  schedule();
});
board.addEventListener('pointerleave', () => {
  hovered = false;
  if (timer) timer.kill();
});
