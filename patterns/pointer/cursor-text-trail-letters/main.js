/**
 * Letter trail. Each letter of the phrase chases the pointer toward its own slot in the
 * word, and each letter's chase is slower than the one before it. Fast travel therefore
 * smears the word along the path while the slot offsets keep it readable; when the
 * pointer rests, every letter converges and the phrase reforms centred under the cursor,
 * breathing on a small per-letter bob.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CHASE = 11; // 1/s chase rate of the lead letter
const LAG = 0.78; // each following letter chases this much slower
const SPACING = 54; // px between letter slots when the word is formed
const BOB = 2.6; // px amplitude of the idle bob
const BOB_HZ = 1.9; // idle bob frequency
// ---------------------------------------------------------------------------------------------

const letters = [...document.querySelectorAll('.trail span')];
let halves = letters.map((el) => ({ w: el.offsetWidth / 2, h: el.offsetHeight / 2 }));
const pos = letters.map(() => ({ x: window.innerWidth / 2, y: window.innerHeight / 2 }));

document.fonts.ready.then(() => {
  halves = letters.map((el) => ({ w: el.offsetWidth / 2, h: el.offsetHeight / 2 }));
});

let pointerX = window.innerWidth / 2;
let pointerY = window.innerHeight / 2;

window.addEventListener('pointermove', (event) => {
  pointerX = event.clientX;
  pointerY = event.clientY;
});

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  const t = now / 1000;
  const mid = (letters.length - 1) / 2;

  letters.forEach((el, i) => {
    const chase = 1 - Math.exp(-CHASE * LAG ** i * dt);
    const slotX = pointerX + (i - mid) * SPACING;
    const slotY = pointerY + Math.sin(t * BOB_HZ + i * 1.15) * BOB;
    const p = pos[i];
    p.x += (slotX - p.x) * chase;
    p.y += (slotY - p.y) * chase;
    el.style.transform = `translate3d(${(p.x - halves[i].w).toFixed(1)}px, ${(
      p.y - halves[i].h
    ).toFixed(1)}px, 0)`;
  });

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
