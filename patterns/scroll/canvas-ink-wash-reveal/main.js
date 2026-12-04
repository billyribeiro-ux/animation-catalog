/**
 * Ink wash reveal: a field of procedural ink blots grows along a wet front that sweeps
 * across the sheet as the section scrolls in. Each blot only paints the annulus it grew
 * this frame into a persistent ink layer, so the wash darkens and feathers like real
 * ink without redrawing the whole field. The headline is knocked out of the ink, so the
 * words surface exactly where the wash has reached - the reveal and the wash are one.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BLOTS = 170; // ink blots in the wash
const SEED = 9; // blot layout seed; change for a different sheet
const WASH_WINDOW = 0.24; // scroll span over which a blot swells once the front reaches it
const SCRUB = 0.9; // seconds the wash lags behind the scroll
const INK = '26, 21, 15';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const washOut = document.querySelector('[data-wash]');
const TAU = Math.PI * 2;
const inkLayer = document.createElement('canvas');
const ink = inkLayer.getContext('2d');

let w = 1;
let h = 1;
let blots = [];

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function layout() {
  w = Math.max(1, window.innerWidth);
  h = Math.max(1, window.innerHeight);
  canvas.width = w;
  canvas.height = h;
  inkLayer.width = w;
  inkLayer.height = h;
  ink.clearRect(0, 0, w, h);

  const unit = Math.min(w, h) / 720;
  const rnd = mulberry32(SEED);
  const origin = [w * 0.14, h * 0.68];
  const end = [w * 0.74, h * 0.28];
  let maxDist = 1;
  blots = [];
  for (let i = 0; i < BLOTS; i++) {
    const t = rnd();
    const spread = 0.05 + rnd() * 0.15;
    const a = rnd() * TAU;
    const off = (rnd() + rnd() - 1) * spread;
    const bx = origin[0] + (end[0] - origin[0]) * t + Math.cos(a) * off * w;
    const by = origin[1] + (end[1] - origin[1]) * t + Math.sin(a) * off * w;
    const dist = Math.hypot(bx - origin[0], by - origin[1]);
    maxDist = Math.max(maxDist, dist);
    blots.push({
      x: bx,
      y: by,
      r0: (14 + rnd() * 54) * unit,
      delay: 0,
      window: WASH_WINDOW * (0.7 + rnd() * 0.6),
      grown: -1,
    });
  }
  for (const blot of blots) {
    const dist = Math.hypot(blot.x - origin[0], blot.y - origin[1]);
    blot.delay = (dist / maxDist) * 0.6 + rnd() * 0.08;
  }
}

function render() {
  const p = Math.min(1, Math.max(0, state.p));

  // Grow blots: each paints only the new annulus into the persistent ink layer.
  ink.globalCompositeOperation = 'source-over';
  for (const blot of blots) {
    const g = Math.min(1, Math.max(0, (p - blot.delay) / blot.window));
    if (g <= 0 || g <= blot.grown) continue;
    const eased = g * g * (3 - 2 * g);
    const r = blot.r0 * (0.3 + 1.9 * eased);
    if (blot.grown < 0) {
      // First contact: a soft wet blob with a darker heart.
      const heart = ink.createRadialGradient(blot.x, blot.y, r * 0.05, blot.x, blot.y, r);
      heart.addColorStop(0, `rgba(${INK}, 0.5)`);
      heart.addColorStop(0.7, `rgba(${INK}, 0.3)`);
      heart.addColorStop(1, `rgba(${INK}, 0)`);
      ink.fillStyle = heart;
    } else {
      const prev = blot.r0 * (0.3 + 1.9 * (blot.grown * blot.grown * (3 - 2 * blot.grown)));
      const rim = ink.createRadialGradient(blot.x, blot.y, Math.max(0.5, prev * 0.9), blot.x, blot.y, Math.max(prev + 0.6, r));
      rim.addColorStop(0, `rgba(${INK}, 0)`);
      rim.addColorStop(1, `rgba(${INK}, 0.3)`);
      ink.fillStyle = rim;
    }
    ink.beginPath();
    ink.arc(blot.x, blot.y, r, 0, TAU);
    ink.fill();
    blot.grown = g;
  }

  // Knock the page out of the wash: the words exist only where the ink has reached.
  const unit = Math.min(w, h) / 720;
  ink.globalCompositeOperation = 'destination-out';
  ink.font = `italic 400 ${Math.round(Math.min(w, h) * 0.155)}px 'Lora Var', Georgia, serif`;
  ink.textAlign = 'left';
  ink.textBaseline = 'alphabetic';
  ink.fillStyle = 'rgba(0, 0, 0, 1)';
  ink.fillText('still', w * 0.27, h * 0.44);
  ink.fillText('water', w * 0.31, h * 0.585);
  ink.fillRect(w * 0.27, h * 0.615, w * 0.2, Math.max(2, 2 * unit));
  ink.globalCompositeOperation = 'source-over';

  // Composite: paper, wash, and a carmine seal.
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(inkLayer, 0, 0);
  const seal = 44 * unit;
  ctx.fillStyle = '#a33b2a';
  ctx.beginPath();
  ctx.roundRect(w * 0.72, h * 0.66, seal, seal, 4 * unit);
  ctx.fill();
  ctx.fillStyle = 'rgba(245, 239, 227, 0.92)';
  ctx.font = `500 ${Math.round(13 * unit)}px 'Lora Var', Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(' IV ', w * 0.72 + seal / 2, h * 0.66 + seal / 2);

  washOut.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
}

// --- Scroll wiring ----------------------------------------------------------------------------
const state = { p: 0 };

gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
}).to(state, { p: 1, ease: 'none', duration: 1 }, 0);

document.fonts.ready.then(() => {
  function loop() {
    render();
    requestAnimationFrame(loop);
  }
  window.addEventListener('resize', () => {
    layout();
    render();
  });
  layout();
  render();
  requestAnimationFrame(loop);
});
