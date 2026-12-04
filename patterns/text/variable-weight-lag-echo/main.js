/**
 * Weight lag echo. Two copies of the headline sit exactly on top of each other. The pointer's
 * horizontal position feeds a weight bump whose centre the base line follows quickly and the
 * heavier amber ghost follows slowly, so the echo trails while the pointer moves and only
 * catches up when it stops. Where the ghost outweighs the base it shows as an amber fringe.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SIGMA = 0.15; // width of the weight bump, as a share of the line
const BASE_REST = 240; // resting weight of the base line
const BASE_PEAK = 880; // base weight at the bump centre
const GHOST_REST = 480; // resting weight of the echo — the heavier cut
const GHOST_PEAK = 900; // echo weight at the bump centre
const BASE_FOLLOW = 18; // 1/s smoothing of the base bump toward the pointer
const GHOST_FOLLOW = 4.2; // 1/s smoothing of the echo bump — the lag
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const baseEl = document.querySelector('[data-base]');
const ghostEl = document.querySelector('[data-echo]');
const offsetRead = document.querySelector('[data-offset]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const pairs = []; // { base, ghost, x }
let pointerX = 0.12; // pointer position across the line, normalized
let cBase = 0.12;
let cGhost = 0.12;
let prev = 0;

function split(el, which) {
  const text = el.textContent;
  el.textContent = '';
  let i = 0;
  for (const ch of text) {
    const span = document.createElement('span');
    span.textContent = ch;
    el.appendChild(span);
    if (which === 'base') pairs.push({ base: span, ghost: null, x: 0 });
    else pairs[i].ghost = span;
    i++;
  }
}

function measure() {
  const box = baseEl.getBoundingClientRect();
  const spans = baseEl.querySelectorAll('span');
  spans.forEach((span, i) => {
    const r = span.getBoundingClientRect();
    pairs[i].x = (r.left + r.width / 2 - box.left) / Math.max(1, box.width);
  });
}

function weightAt(rest, peak, x, c) {
  const d = x - c;
  const g = Math.exp(-(d * d) / (2 * SIGMA * SIGMA));
  return Math.round(rest + (peak - rest) * g);
}

function frame(now) {
  const dt = Math.min(0.06, (now - prev) / 1000);
  prev = now;
  const rateBase = Math.min(1, BASE_FOLLOW * dt);
  const rateGhost = Math.min(1, GHOST_FOLLOW * dt);
  cBase += (pointerX - cBase) * rateBase;
  cGhost += (pointerX - cGhost) * rateGhost;

  const box = baseEl.getBoundingClientRect();
  for (const pair of pairs) {
    const wb = weightAt(BASE_REST, BASE_PEAK, pair.x, cBase);
    const wg = weightAt(GHOST_REST, GHOST_PEAK, pair.x, cGhost);
    pair.base.style.fontVariationSettings = `'wght' ${wb}`;
    pair.ghost.style.fontVariationSettings = `'wght' ${wg}`;
  }
  offsetRead.textContent = `${Math.round(Math.abs(cBase - cGhost) * box.width)}px`;
  requestAnimationFrame(frame);
}

hero.addEventListener('pointermove', (e) => {
  const box = baseEl.getBoundingClientRect();
  pointerX = Math.max(-0.25, Math.min(1.25, (e.clientX - box.left) / Math.max(1, box.width)));
});

document.fonts.ready.then(() => {
  const baseText = baseEl.textContent;
  ghostEl.textContent = baseText;
  split(baseEl, 'base');
  split(ghostEl, 'ghost');
  measure();
  if (reduced) {
    // no lag without motion: park both bumps on the same centre
    cGhost = cBase = pointerX;
    for (const pair of pairs) {
      pair.base.style.fontVariationSettings = `'wght' ${weightAt(BASE_REST, BASE_PEAK, pair.x, cBase)}`;
      pair.ghost.style.fontVariationSettings = `'wght' ${weightAt(GHOST_REST, GHOST_PEAK, pair.x, cGhost)}`;
    }
    return;
  }
  requestAnimationFrame(frame);
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(measure, 120);
});
