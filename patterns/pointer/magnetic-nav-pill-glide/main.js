/**
 * Magnetic nav pill. The highlight tracks the nearest link with a slightly under-damped
 * spring, leans a few pixels toward the raw pointer position, stretches with its own
 * velocity and relaxes as it settles, so the menu reads as one weighted object gliding
 * between targets instead of four separate hover states.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPRING = 0.14;      // spring stiffness per frame
const DAMPING = 0.72;     // velocity kept each frame (lower = snappier)
const LEAN = 0.16;        // share of the raw pointer offset the pill leans by
const PAD = 16;           // px of extra width when hugging a link
const MAX_STRETCH = 0.16; // velocity stretch cap
// ---------------------------------------------------------------------------------------------

const mast = document.querySelector('[data-mast]');
const links = document.querySelector('[data-links]');
const pill = document.querySelector('[data-pill]');
const linkEls = [...document.querySelectorAll('[data-link]')];

let rects = [];
let active = 0;
let x = 0;
let w = 80;
let tx = 0;
let tw = 80;
let v = 0;

function measure() {
  const lr = links.getBoundingClientRect();
  rects = linkEls.map((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left - lr.left + r.width / 2, w: r.width };
  });
}

function setActive(index) {
  active = index;
  tx = rects[index].x;
  tw = rects[index].w + PAD;
  linkEls.forEach((el, i) => {
    el.classList.toggle('on', i === index);
  });
}

measure();
setActive(0);
x = tx;
w = tw;
document.fonts.ready.then(() => {
  measure();
  setActive(active);
});

mast.addEventListener('pointermove', (event) => {
  if (!rects.length) return;
  const lr = links.getBoundingClientRect();
  const px = event.clientX - lr.left;
  let best = 0;
  for (let i = 1; i < rects.length; i++) {
    if (Math.abs(px - rects[i].x) < Math.abs(px - rects[best].x)) best = i;
  }
  if (best !== active) setActive(best);
  tx = rects[best].x + (px - rects[best].x) * LEAN;
});

window.addEventListener('resize', () => {
  measure();
  setActive(active);
});

function frame() {
  v += (tx - x) * SPRING;
  v *= DAMPING;
  x += v;
  w += (tw - w) * 0.2;
  const stretch = 1 + Math.min(MAX_STRETCH, Math.abs(v) / 150);
  pill.style.width = `${w.toFixed(1)}px`;
  pill.style.transform = `translate(${(x - w / 2).toFixed(1)}px, -50%) scaleX(${stretch.toFixed(3)})`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
