/**
 * Cassette shift, scrubbed by scroll. One value — the radius of the cog the chain
 * is currently wrapped on — drives the whole drawing: the chain path (ring wrap,
 * return run through the derailleur cage, cog wrap, and a top run that visibly
 * bows upward mid-leap), the cage angle, the leap streaks, and the gear readout.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the mechanism lags behind the scroll
const COGS = [150, 118, 89, 63, 42]; // cog radii, largest to smallest
const TEETH = [34, 26, 20, 14, 11]; // tooth counts matching COGS
const RING_R = 156; // radius the chain rides on the chainring
const LEAP1 = [0.34, 0.64]; // scroll window of the two-cog leap, 34 -> 20
const LEAP2 = [0.72, 0.84]; // second shift, 20 -> 11
const BOW = 42; // px the top run lifts above its chord mid-leap
// ---------------------------------------------------------------------------------------------

const RING = { x: 480, y: 200 };
const K = { x: 930, y: 200 };

const chain = document.querySelector('[data-chain]');
const ringG = document.querySelector('[data-ring]');
const ringTeeth = document.querySelector('[data-ring-teeth]');
const cogGroups = [...document.querySelectorAll('.cog')];
const cage = document.querySelector('[data-cage]');
const cageLeader = document.querySelector('[data-cage-leader]');
const cageDot = document.querySelector('[data-cage-dot]');
const pulleyB = document.querySelector('[data-pulley-b]');
const pulleyJ = document.querySelector('[data-pulley-j]');
const streaks = document.querySelector('[data-streaks]');
const streakEls = ['[data-sk0]', '[data-sk1]', '[data-sk2]'].map((hook) => document.querySelector(hook));
const gearEl = document.querySelector('[data-gear]');
const ratioEl = document.querySelector('[data-ratio]');
const cadenceEl = document.querySelector('[data-cadence]');
const blocks = [0, 1, 2].map((i) => document.querySelector(`[data-block="${i}"]`));

const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const q = (a, c, b, t) => (1 - t) * (1 - t) * a + 2 * t * (1 - t) * c + t * t * b;

// The wrap radius and the current leap fraction (0 when settled on a cog).
function wrapState(p) {
  if (p < LEAP1[0]) return { r: COGS[0], leap: 0 };
  if (p < LEAP1[1]) {
    const t = (p - LEAP1[0]) / (LEAP1[1] - LEAP1[0]);
    return { r: lerp(COGS[0], COGS[2], smooth(t)), leap: t };
  }
  if (p < LEAP2[0]) return { r: COGS[2], leap: 0 };
  if (p < LEAP2[1]) {
    const t = (p - LEAP2[0]) / (LEAP2[1] - LEAP2[0]);
    return { r: lerp(COGS[2], COGS[4], smooth(t)), leap: t };
  }
  return { r: COGS[4], leap: 0 };
}

let lastGearText = '';
function draw(p) {
  const { r: rWrap, leap } = wrapState(p);

  // Cage: tucked under a big cog, hanging long behind a small one.
  const s = (COGS[0] - rWrap) / (COGS[0] - COGS[4]);
  const jp = { x: lerp(882, 846, s), y: lerp(352, 332, s) };
  const bp = { x: lerp(868, 806, s), y: lerp(428, 414, s) };
  cage.setAttribute('x1', jp.x);
  cage.setAttribute('y1', jp.y);
  cage.setAttribute('x2', bp.x);
  cage.setAttribute('y2', bp.y);
  pulleyB.setAttribute('transform', `translate(${bp.x} ${bp.y})`);
  pulleyJ.setAttribute('transform', `translate(${jp.x} ${jp.y})`);

  // The cage label's leader follows the cage as it swings.
  const midX = (jp.x + bp.x) / 2;
  const midY = (jp.y + bp.y) / 2;
  cageLeader.setAttribute('x2', (midX + 10).toFixed(1));
  cageLeader.setAttribute('y2', (midY + 6).toFixed(1));
  cageDot.setAttribute('cx', (midX + 10).toFixed(1));
  cageDot.setAttribute('cy', (midY + 6).toFixed(1));

  // Chain: ring wrap (left), return run, cog wrap (right), leaping top run.
  const t1 = { x: RING.x, y: RING.y - RING_R };
  const b1 = { x: RING.x, y: RING.y + RING_R };
  const topY = K.y - rWrap;
  const botY = K.y + rWrap;
  const wrapR = rWrap + 2;
  const ctrlY = t1.y - BOW * Math.sin(Math.PI * leap);
  chain.setAttribute(
    'd',
    `M ${t1.x} ${t1.y} A ${RING_R} ${RING_R} 0 0 0 ${b1.x} ${b1.y}` +
      ` L ${jp.x} ${jp.y} L ${bp.x} ${bp.y} L ${K.x} ${botY}` +
      ` A ${wrapR} ${wrapR} 0 0 1 ${K.x} ${topY}` +
      ` Q 705 ${ctrlY} ${t1.x} ${t1.y}`
  );

  // Leap streaks along the top run, brightest mid-leap.
  const glow = 0.85 * Math.sin(Math.PI * leap);
  streaks.setAttribute('opacity', glow.toFixed(3));
  if (glow > 0.02) {
    const p0 = { x: K.x, y: topY };
    const c = { x: 705, y: ctrlY };
    [0.45, 0.58, 0.71].forEach((u, i) => {
      const x = q(p0.x, c.x, t1.x, u);
      const y = q(p0.y, c.y, t1.y, u);
      const dx = 2 * (1 - u) * (c.x - p0.x) + 2 * u * (t1.x - c.x);
      const dy = 2 * (1 - u) * (c.y - p0.y) + 2 * u * (t1.y - c.y);
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      streakEls[i].setAttribute('x1', x - 14 * ux);
      streakEls[i].setAttribute('y1', y - 14 * uy);
      streakEls[i].setAttribute('x2', x + 14 * ux);
      streakEls[i].setAttribute('y2', y + 14 * uy);
    });
  }

  // Rotation: the ring and each cog turn with the scroll, small cogs faster.
  ringG.setAttribute('transform', `rotate(${(p * 90).toFixed(2)} ${RING.x} ${RING.y})`);
  ringTeeth.setAttribute('transform', `rotate(${(p * 90).toFixed(2)} ${RING.x} ${RING.y})`);
  cogGroups.forEach((g, i) => {
    g.setAttribute('transform', `rotate(${(p * 90 * (34 / TEETH[i])).toFixed(2)} ${K.x} ${K.y})`);
  });

  // Readouts.
  let idx = 0;
  let best = Infinity;
  COGS.forEach((r, i) => {
    const d = Math.abs(r - rWrap);
    if (d < best) {
      best = d;
      idx = i;
    }
  });
  let gearText;
  if (leap > 0 && p < LEAP2[0] + 0.02) gearText = `34 → ${TEETH[2]}`;
  else if (leap > 0) gearText = `${TEETH[2]} → ${TEETH[4]}`;
  else gearText = `34 × ${TEETH[idx]}`;
  if (gearText !== lastGearText) {
    lastGearText = gearText;
    gearEl.textContent = gearText;
    ratioEl.textContent = (34 / (leap > 0 ? (p < LEAP2[0] + 0.02 ? TEETH[2] : TEETH[4]) : TEETH[idx])).toFixed(2);
  }
  cadenceEl.textContent = String(Math.round(62 + 36 * p));

  // Stage copy crossfade; first and last stage never fade to blank.
  const windows = [
    [0, LEAP1[0]],
    [LEAP1[0], LEAP2[0]],
    [LEAP2[0], 1],
  ];
  blocks.forEach((block, i) => {
    const [a, b] = windows[i];
    const fadeIn = i === 0 ? 1 : clamp01((p - a) / 0.03);
    const fadeOut = i === 2 ? 1 : 1 - clamp01((p - (b - 0.03)) / 0.03);
    const vis = fadeIn * fadeOut;
    block.style.opacity = vis.toFixed(3);
    block.style.transform = `translateY(${((1 - fadeIn) * 10).toFixed(1)}px)`;
  });
}

draw(0);

const clock = { p: 0 };
gsap.to(clock, {
  p: 1,
  ease: 'none',
  duration: 1,
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => draw(clock.p),
});
