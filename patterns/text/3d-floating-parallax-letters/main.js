/**
 * Letters suspended at individual z-depths. Each glyph of the word is placed in a
 * perspective scene at its own translateZ, plus a small personal bob. A camera element
 * drifts on a slow Lissajous path (translate + tiny yaw/pitch), so near letters sweep
 * wide across the frame while far letters barely move — parallax without any pointer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'LAYERED';
const DEPTHS = [-420, -230, 150, -80, 330, -170, 410]; // px of translateZ per letter
const SPREAD = [-10, 6, -4, 12, -14, 4, -6]; // px of static x offset per letter
const GHOST = new Set([1, 4]); // letters drawn as outlines
const HOT = new Set([2]); // letters drawn in the accent colour
const DRIFT_X = 46; // px of horizontal camera travel
const DRIFT_Y = 26; // px of vertical camera travel
const TILT = 9; // degrees of camera yaw at the extremes
const PITCH = 4.5; // degrees of camera pitch at the extremes
const FLOAT = 13; // px of each letter's personal bob
// ---------------------------------------------------------------------------------------------

const cam = document.querySelector('[data-cam]');
const lettersEl = document.querySelector('[data-letters]');
const camX = document.querySelector('[data-cam-x]');
const camY = document.querySelector('[data-cam-y]');

const letters = [...WORD].map((char, i) => {
  const span = document.createElement('span');
  span.className = 'lt';
  if (GHOST.has(i)) span.classList.add('ghost');
  if (HOT.has(i)) span.classList.add('hot');
  span.textContent = char;
  lettersEl.appendChild(span);
  return span;
});

function frame(now) {
  const t = now / 1000;
  const cx = DRIFT_X * Math.sin(t * 0.33);
  const cy = DRIFT_Y * Math.sin(t * 0.21 + 1.3);
  const yaw = TILT * Math.sin(t * 0.16);
  const pitch = PITCH * Math.sin(t * 0.11 + 2.1);
  cam.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) rotateY(${yaw.toFixed(2)}deg) rotateX(${pitch.toFixed(2)}deg)`;

  letters.forEach((el, i) => {
    const bob = FLOAT * Math.sin(t * (0.5 + (i % 3) * 0.13) + i * 1.9);
    el.style.transform = `translate3d(${SPREAD[i % SPREAD.length]}px, ${bob.toFixed(1)}px, ${DEPTHS[i % DEPTHS.length]}px)`;
  });

  camX.textContent = `${cx >= 0 ? '+' : ''}${cx.toFixed(2)}`;
  camY.textContent = `${cy >= 0 ? '+' : ''}${cy.toFixed(2)}`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
