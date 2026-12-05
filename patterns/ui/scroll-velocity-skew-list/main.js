/**
 * Velocity skew list.
 *
 * A ticker samples window.scrollY every frame and turns the per-frame delta into px/s of scroll
 * velocity. A spike clamps straight into degrees of skewY (rise is instant); once the scrolling
 * settles the skew decays exponentially back to upright, so flicks bend the rows and a resting
 * page leaves them perfectly straight.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SKEW = 10; // clamp on the row shear, in degrees
const VELOCITY_DIVISOR = 500; // scroll px/s divided by this gives degrees of skew
const RELAX_RATE = 2.0; // 1/s: exponential decay of the shear once scrolling settles
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const PROJECTS = [
  ['Meridian Sound', 'Identity · Web', 2026],
  ['Casa Lumen', 'Art direction', 2026],
  ['Northline Atlas', 'Editorial · Print', 2025],
  ['Paper Engine', 'Type design', 2025],
  ['Veldt Records', 'Identity · Motion', 2025],
  ['Studio IJssel', 'Web · Interaction', 2025],
  ['Common Ground', 'Campaign', 2025],
  ['Halcyon Air', 'Identity · Web', 2024],
  ['Fern & Fold', 'Packaging', 2024],
  ['Kiln Works', 'Art direction', 2024],
  ['Blue Hour Cinema', 'Title sequence', 2024],
  ['Moss Archive', 'Editorial · Web', 2024],
  ['Tandem Type', 'Type design', 2024],
  ['Ostad Lab', 'Identity · Motion', 2024],
];

const index = document.querySelector('[data-index]');
PROJECTS.forEach(([name, tags, year], i) => {
  const row = document.createElement('article');
  row.className = 'row';
  row.dataset.row = '';
  row.innerHTML = `<span class="num">${String(i + 1).padStart(2, '0')}</span><h3>${name}</h3><span class="tags">${tags}</span><span class="year">${year}</span>`;
  index.appendChild(row);
});

const rows = gsap.utils.toArray('[data-row]');
const skewSetter = gsap.quickSetter(rows, 'skewY', 'deg');
const clampSkew = gsap.utils.clamp(-MAX_SKEW, MAX_SKEW);

let lastY = window.scrollY;
let skew = 0;

gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min(0.05, Math.max(deltaMS, 1) / 1000);
  const y = window.scrollY;
  const velocity = (y - lastY) / Math.max(dt, 1 / 240);
  lastY = y;
  const target = clampSkew(velocity / VELOCITY_DIVISOR);
  if (Math.abs(target) > Math.abs(skew)) skew = target;
  else skew += -skew * (1 - Math.exp(-dt * RELAX_RATE));
  skewSetter(skew);
});
