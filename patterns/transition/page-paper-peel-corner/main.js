/**
 * Paper peel corner. A crease line enters at the top-right corner and travels the
 * diagonal toward the bottom-left. The outgoing sheet is clipped to everything on the
 * near side of the crease; the folded-over flap is the removed region mirrored across
 * the crease (a pure reflection, done with one CSS matrix), showing the back of the
 * paper with a shading gradient. A soft shadow bar rides along the crease itself.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.3; // seconds for the peel to travel the full diagonal
const EASE = 'power1.inOut'; // steady peel with a gentle start and landing
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const flap = document.querySelector('[data-flap]');
const flapPaper = document.querySelector('[data-flap-paper]');
const crease = document.querySelector('[data-crease]');
const count = document.querySelector('[data-count]');

// The flap carries a mirrored copy of the outgoing sheet so the fold reads as paper.
flapPaper.appendChild(document.querySelector('.page--a').cloneNode(true));

const EMPTY = 'polygon(0px 0px, 0px 0px, 0px 0px)';
const toPoly = (points) => `polygon(${points.map((p) => `${p[0]}px ${p[1]}px`).join(', ')})`;

// Crease: the line x - y = e, swept from e = W (top-right corner) down to e = -H.
// Mirroring a point across it maps (x, y) to (y + e, x - e).
function geometry(e, W, H) {
  const onTop = e >= 0 && e <= W;
  const onRight = e >= W - H && e <= W;
  const onBottom = e >= -H && e <= W - H;
  const onLeft = e >= -H && e <= 0;
  if (e >= W) return { kept: [[0, 0], [W, 0], [W, H], [0, H]], flap: null, a: [W, 0], b: [W, 0] };
  if (e <= -H) return { kept: null, flap: null, a: [0, H], b: [0, H] };
  if (onTop && onRight) {
    const p1 = [e, 0];
    const p2 = [W, W - e];
    return {
      kept: [[0, 0], p1, p2, [W, H], [0, H]],
      flap: [p1, [e, W - e], p2],
      a: p1,
      b: p2,
    };
  }
  if (onTop && onBottom) {
    const p1 = [e, 0];
    const p2 = [H + e, H];
    return {
      kept: [[0, 0], p1, p2, [0, H]],
      flap: [p1, [e, W - e], [H + e, W - e], p2],
      a: p1,
      b: p2,
    };
  }
  const p1 = [0, -e];
  const p2 = [H + e, H];
  return {
    kept: [p1, p2, [0, H]],
    flap: [p1, [e, -e], [e, W - e], [H + e, W - e], p2],
    a: p1,
    b: p2,
  };
}

const state = { p: 0 }; // peel progress; the crease position derives from live viewport size
let W = window.innerWidth;
let H = window.innerHeight;

function apply() {
  W = window.innerWidth;
  H = window.innerHeight;
  const e = W - state.p * (W + H);
  const g = geometry(e, W, H);
  sheet.style.clipPath = g.kept ? toPoly(g.kept) : EMPTY;
  flap.style.clipPath = g.flap ? toPoly(g.flap) : EMPTY;
  // matrix(0,1,1,0,e,-e) is the reflection (x, y) -> (y + e, x - e).
  flapPaper.style.transform = `matrix(0, 1, 1, 0, ${e}, ${-e})`;
  const length = Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]);
  crease.style.opacity = length > 4 ? 1 : 0;
  if (length > 4) {
    crease.style.width = `${length * 1.45}px`;
    crease.style.transform = `translate(${(g.a[0] + g.b[0]) / 2}px, ${(g.a[1] + g.b[1]) / 2}px) translate(-50%, -50%) rotate(45deg)`;
  }
}

const tl = gsap.timeline({ paused: true, onUpdate: apply });
tl.fromTo(state, { p: 0 }, { p: 1, duration: DURATION, ease: EASE }, 0);

tl.eventCallback('onComplete', () => {
  count.textContent = '15';
});
tl.eventCallback('onReverseComplete', () => {
  count.textContent = '14';
});

apply();

const next = document.querySelector('.js-next');
const back = document.querySelector('.js-back');
next.addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() < 1) tl.play();
});
back.addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() > 0) tl.reverse();
});

window.addEventListener('resize', apply);
