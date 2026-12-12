/**
 * Rack crossing swap. A rolling wardrobe rack packed with garments trundles across the
 * viewport on click; behind its passing the page swaps to the next look. The incoming
 * page's copy and image only arrive after the rack's trailing edge has cleared their
 * column, so the moving rack never crosses the new text.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RACK_W = 1.35;        // rack width as a multiple of the viewport width
const TRAVEL_S = 1.55;      // seconds the rack takes to cross
const START_AT = 0.10;      // seconds after the click before the rack moves
const SWAP_AT = 0.55;       // the old page fades out beneath the rack
const COPY_AT = 1.38;       // headline, lede and button arrive once the rack clears them
const IMAGE_AT = 1.60;      // image and kicker arrive once the rack clears the right side
const SWAY_DEG = 3.2;       // garment sway amplitude
// ---------------------------------------------------------------------------------------------

const rack = document.querySelector('[data-rack]');
const garmentsHost = document.querySelector('[data-garments]');

// The wardrobe: nine garments of different cut and cloth, plus two empty hangers.
const FABRICS = [
  'linear-gradient(168deg, #c26a3d, #8e3c1f 65%, #7c3122)',
  'linear-gradient(168deg, #d3a049, #a8762c 65%, #8f6222)',
  'linear-gradient(168deg, #8c9464, #5f6844 65%, #4c5436)',
  'linear-gradient(168deg, #7c4260, #572a44 65%, #452036)',
  'linear-gradient(168deg, #3f7268, #2a544d 65%, #21443e)',
  'linear-gradient(168deg, #e4d7ba, #c9b896 65%, #b09d78)',
  'linear-gradient(168deg, #3a3f4a, #262a33 65%, #1c1f27)',
  'linear-gradient(168deg, #a8492a, #7c311c 65%, #632616)',
  'linear-gradient(168deg, #6d7f8e, #46586a 65%, #364655)',
];
const CUTS = [
  { h: 56, clip: 'polygon(30% 0, 70% 0, 97% 100%, 3% 100%)' },   // coat
  { h: 50, clip: 'polygon(26% 0, 74% 0, 88% 32%, 100% 100%, 0 100%, 12% 32%)' }, // dress
  { h: 60, clip: 'polygon(34% 0, 66% 0, 84% 100%, 16% 100%)' },  // robe
  { h: 44, clip: 'polygon(20% 0, 80% 0, 92% 26%, 96% 100%, 4% 100%, 8% 26%)' },  // swing top
  { h: 58, clip: 'polygon(32% 0, 68% 0, 98% 88%, 84% 100%, 16% 100%, 2% 88%)' }, // gown
  { h: 46, clip: 'polygon(28% 0, 72% 0, 90% 100%, 10% 100%)' },
  { h: 54, clip: 'polygon(26% 0, 74% 0, 86% 40%, 100% 100%, 0 100%, 14% 40%)' },
  { h: 62, clip: 'polygon(36% 0, 64% 0, 88% 100%, 12% 100%)' },
  { h: 48, clip: 'polygon(24% 0, 76% 0, 94% 100%, 6% 100%)' },
];
const EMPTY_AT = new Set([2, 6]);

for (let i = 0; i < 9; i++) {
  const g = document.createElement('div');
  g.className = 'garment';
  g.style.left = (2.2 + i * 10.7) + '%';
  const hook = '<i class="hook"></i><i class="arms"></i>';
  if (EMPTY_AT.has(i)) {
    g.innerHTML = `<div class="hanger" style="height:34px">${hook}</div>`;
  } else {
    const cut = CUTS[i];
    g.innerHTML =
      `<div class="hanger">${hook}</div>` +
      `<div class="cloth" style="--d:${(-(i * 0.73)).toFixed(2)}s;height:${cut.h}vh;` +
      `background:${FABRICS[i]};clip-path:${cut.clip}"></div>`;
  }
  garmentsHost.appendChild(g);
}

// Park the rack fully off the left edge.
const park = () => gsap.set(rack, { x: -RACK_W * window.innerWidth - 0.1 * window.innerWidth, autoAlpha: 1 });
park();

const pass = gsap.timeline({ paused: true });

// The trundle: a steady roll, left to right.
pass.to(rack, {
  x: () => 1.05 * window.innerWidth,
  duration: TRAVEL_S,
  ease: 'none',
}, START_AT);

// The old page sinks away while the rack covers it; the new page stands behind.
pass.to('.view-a', { autoAlpha: 0, duration: 0.3, ease: 'power2.in' }, SWAP_AT);

// Copy arrives only after the rack's trailing edge has cleared the text column;
// the full-width kicker and the right-side art wait for the rack to clear them too.
pass.fromTo('.view-b h1, .view-b .lede, .view-b .btn',
  { autoAlpha: 0, y: 26 },
  { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.06, ease: 'power3.out' }, COPY_AT);
pass.fromTo('.view-b .kicker, .view-b .art',
  { autoAlpha: 0, y: 26 },
  { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.05, ease: 'power3.out' }, IMAGE_AT);

document.querySelector('.btn-next').addEventListener('click', () => {
  if (!pass.isActive() && pass.progress() === 0) pass.play(0);
});
document.querySelector('.btn-back').addEventListener('click', () => {
  if (!pass.isActive() && pass.progress() === 1) pass.reverse();
});

window.addEventListener('resize', () => {
  if (!pass.isActive()) park();
});
