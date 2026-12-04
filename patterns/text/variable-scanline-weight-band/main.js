/**
 * Scanline weight band. Every character of the specimen carries its own span; a band defined
 * in the specimen's own coordinate space sweeps down it on a fixed period, and each
 * character's vertical distance to the band centre feeds a gaussian that drives the wght and
 * wdth axes of the variable font.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 4.4; // seconds for one full sweep of the band
const BAND_SHARE = 0.3; // band height as a share of the specimen height
const FALLOFF = 0.38; // band softness; higher keeps more characters partially inflated
const W_MIN = 200; // weight outside the band
const W_MAX = 900; // weight at the band centre
const D_MIN = 75; // width axis outside the band
const D_MAX = 125; // width axis at the band centre
// ---------------------------------------------------------------------------------------------

const root = document.querySelector('[data-scan]');
const band = document.querySelector('[data-band]');
const bandRead = document.querySelector('[data-band-y]');
const coreRead = document.querySelector('[data-core]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const chars = [];
let centers = [];
let height = 1;
let bandH = 1;
let sigma = 1;

function split() {
  for (const line of root.querySelectorAll('.line')) {
    const text = line.textContent;
    line.textContent = '';
    for (const ch of text) {
      const span = document.createElement('span');
      span.textContent = ch;
      line.appendChild(span);
      chars.push(span);
    }
  }
}

function measure() {
  const box = root.getBoundingClientRect();
  height = Math.max(1, box.height);
  bandH = height * BAND_SHARE;
  sigma = bandH * FALLOFF;
  centers = chars.map((span) => {
    const r = span.getBoundingClientRect();
    return r.top + r.height / 2 - box.top;
  });
}

function apply(bandCenter) {
  band.style.top = `${bandCenter - bandH / 2}px`;
  band.style.height = `${bandH}px`;
  for (let i = 0; i < chars.length; i++) {
    const d = centers[i] - bandCenter;
    const infl = Math.exp(-(d * d) / (2 * sigma * sigma));
    chars[i].style.fontVariationSettings = `'wght' ${Math.round(W_MIN + (W_MAX - W_MIN) * infl)}, 'wdth' ${Math.round(D_MIN + (D_MAX - D_MIN) * infl)}`;
  }
  const mid = Math.exp(-((height / 2 - bandCenter) ** 2) / (2 * sigma * sigma));
  coreRead.textContent = String(Math.round(W_MIN + (W_MAX - W_MIN) * mid));
  const shown = Math.round(Math.max(0, Math.min(1, bandCenter / height)) * 100);
  bandRead.textContent = `${shown}%`;
}

function frame(now) {
  const t = (now / 1000) % PERIOD;
  const bandCenter = -bandH / 2 + (t / PERIOD) * (height + bandH);
  apply(bandCenter);
  requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  split();
  measure();
  if (reduced) {
    apply(height / 2); // park the band at the midline, no sweep
    return;
  }
  requestAnimationFrame(frame);
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(measure, 120);
});
