/**
 * Slant hover: the headline is split into characters once; every frame each character leans
 * (skewX) toward the pointer with a gaussian falloff, so letters under the cursor stay
 * upright while their neighbours tip toward it. A slow chase factor keeps the lean soft, and
 * a small per-character wobble plus a breathing variable weight keep the composition alive
 * while the pointer rests. The vendored Mona Sans carries only weight and width axes, so the
 * lean is a transform rather than a slant axis.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_LEAN = 16; // degrees the most exposed letter leans
const RADIUS = 0.34; // share of the headline width that feels the cursor
const CHASE = 0.14; // how fast letters chase their target lean each frame
const WOBBLE = 1.8; // degrees of breathing while the pointer is near
const REST_WEIGHT = 640; // variable weight at rest
const BREATH = 22; // amplitude of the weight breathing
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const headline = document.querySelector('[data-slant]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, { type: 'chars' });
  const chars = split.chars;
  const lean = chars.map(() => 0);
  let centres = [];
  let baseWidth = 1;

  const measure = () => {
    const box = headline.getBoundingClientRect();
    baseWidth = box.width;
    centres = chars.map((char) => {
      const r = char.getBoundingClientRect();
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    });
  };
  measure();
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(measure, 150);
  });

  let px = -100000;
  let py = -100000;
  window.addEventListener('pointermove', (event) => {
    px = event.clientX;
    py = event.clientY;
  });

  if (reduced) return;

  gsap.ticker.add((time) => {
    const t = time / 1000; // gsap.ticker hands out milliseconds
    const radius = Math.max(220, baseWidth * RADIUS);
    const radiusY = radius * 0.85;
    chars.forEach((char, i) => {
      const dx = px - centres[i].cx;
      const dy = py - centres[i].cy;
      const g = Math.exp(-(((dx / radius) ** 2) + ((dy / radiusY) ** 2)));
      const target = -MAX_LEAN * (dx / radius) * g; // negative skewX tips the top toward the cursor
      lean[i] += (target - lean[i]) * CHASE;
      const wobble = WOBBLE * g * Math.sin(t * 2.2 + i * 0.42);
      char.style.transform = `skewX(${(lean[i] + wobble).toFixed(2)}deg)`;
    });
    headline.style.fontWeight = Math.round(REST_WEIGHT + Math.sin(t * 1.1) * BREATH);
  });
});
