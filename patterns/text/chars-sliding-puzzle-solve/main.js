/**
 * Chars sliding puzzle solve. The headline's letters are rendered as bordered
 * tiles, and a fixed rotation of the tile order scrambles them across each
 * other's slots. A scroll-scrubbed timeline slides every tile home in discrete
 * hops — move, tick, move — with a small lift on each hop, until the line is
 * solved: a red rule draws under the board and corner ticks mark each tile.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the solve lags behind the scroll
const SHUFFLE_SHIFT = 5; // each tile starts this many slots around the cycle
const HOP_LEN = 0.16; // one tile's whole hop sequence on the 0–1 timeline
const HOP_STEP_SHARE = 0.62; // share of a hop spent moving, the rest is the tick
const HOP_LIFT = 7; // pixels a tile lifts while it is moving
const SOLVE_WINDOW = 0.7; // timeline window the tiles solve inside
const TICK_AT = 0.9; // when the red rule draws
// ---------------------------------------------------------------------------------------------

const h1 = document.querySelector('[data-headline]');
const board = document.querySelector('[data-board]');
const rule = document.querySelector('[data-rule]');
const readout = document.querySelector('[data-readout]');

const text = h1.textContent.trim();
h1.setAttribute('aria-label', text);
h1.textContent = '';
const tiles = [];
for (const ch of text) {
  const span = document.createElement('span');
  span.className = 'ch' + (ch === ' ' ? '' : ' tile');
  span.textContent = ch;
  span.setAttribute('aria-hidden', 'true');
  h1.appendChild(span);
  if (ch !== ' ') tiles.push(span);
}

let tl = null;

const hopsFor = (k, n) => {
  const slot = (k + SHUFFLE_SHIFT) % n;
  const dist = Math.abs(slot - k);
  return dist <= 5 ? 2 : 3;
};

function build() {
  if (tl) {
    tl.scrollTrigger.kill();
    tl.kill();
  }
  board.classList.remove('solved');
  const n = tiles.length;
  const lefts = tiles.map((tile) => tile.offsetLeft); // layout, unaffected by transforms
  const dx = tiles.map((tile, k) => lefts[(k + SHUFFLE_SHIFT) % n] - lefts[k]);

  // Starting scramble lives outside the scrubbed timeline.
  tiles.forEach((tile, k) => gsap.set(tile, { x: dx[k], y: 0 }));
  gsap.set(rule, { scaleX: 0 });

  tl = gsap.timeline({
    defaults: { duration: 1, ease: 'none' },
    scrollTrigger: {
      trigger: '.hero',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        let moves = 0;
        tiles.forEach((tile, k) => {
          const start = 0.05 + (k / n) * SOLVE_WINDOW;
          const hops = hopsFor(k, n);
          const step = HOP_LEN / hops;
          moves += Math.min(hops, Math.max(0, Math.floor((self.progress - start) / step)));
        });
        const solved = self.progress >= 0.92;
        board.classList.toggle('solved', solved);
        readout.textContent = `MOVES ${String(moves).padStart(3, '0')} · ${solved ? 'SOLVED' : 'UNSOLVED'}`;
      },
    },
  });

  tiles.forEach((tile, k) => {
    const start = 0.05 + (k / n) * SOLVE_WINDOW;
    const hops = hopsFor(k, n);
    const slotTime = HOP_LEN / hops;
    const moveDur = slotTime * HOP_STEP_SHARE;
    for (let h = 0; h < hops; h++) {
      const t = start + h * slotTime;
      const target = dx[k] * (1 - (h + 1) / hops);
      tl.to(tile, { x: target, duration: moveDur, ease: 'power2.inOut' }, t);
      tl.to(tile, { y: -HOP_LIFT, duration: moveDur * 0.5, yoyo: true, repeat: 1, ease: 'sine.inOut' }, t);
    }
  });

  tl.to(rule, { scaleX: 1, duration: 0.08, ease: 'power2.out' }, TICK_AT);
}

document.fonts.ready.then(build);

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(build, 220);
});
