/**
 * Kinetic poster columns. Each column is one sentence of display type repeated twice inside
 * a clipped vertical rail; the rail travels exactly one copy's height before the tween
 * loops, so the seam is invisible. Neighbouring columns drift in alternating directions at
 * slightly different speeds, which keeps the poster from looking mechanical.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 66;                        // px per second a column travels
const SPEED_JITTER = 0.24;               // how far each column may stray from SPEED
const DIRECTIONS = [-1, 1, -1, 1];       // one per column: -1 slides up, 1 slides down
const PHASES = [0.12, 0.58, 0.34, 0.8];  // starting position of each loop, 0-1
// ---------------------------------------------------------------------------------------------

const columns = [...document.querySelectorAll('[data-col]')];
let tweens = [];

function build() {
  tweens.forEach((tween) => tween.kill());
  tweens = [];
  columns.forEach((col, index) => {
    const stack = col.querySelector('[data-stack]');
    if (stack.children.length < 2) stack.appendChild(stack.children[0].cloneNode(true));
    const copyHeight = stack.scrollHeight / 2;
    const dir = DIRECTIONS[index % DIRECTIONS.length];
    const start = dir < 0 ? 0 : -copyHeight;
    const speed = SPEED * (1 + SPEED_JITTER * Math.sin(index * 2.1));
    const tween = gsap.fromTo(
      stack,
      { y: start },
      { y: start + copyHeight * dir, duration: copyHeight / speed, ease: 'none', repeat: -1 },
    );
    tween.progress(PHASES[index % PHASES.length]);
    tweens.push(tween);
  });
}

build();
document.fonts.ready.then(build);
window.addEventListener('resize', build);
