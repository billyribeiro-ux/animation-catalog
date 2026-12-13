/**
 * Hanamichi runway pass-through. A raised plank runway thrusts from the back of the stage
 * toward the audience (drawn on a 2D canvas from one thrust value p) while the old scene
 * parts to the sides; the next page's four pieces then parade down the runway in single file
 * and step off into their final layout downstage. One click plays the pass; a second clears
 * the stage back to the first view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RUNWAY_START = 0.25; // seconds after the click the runway begins to thrust
const RUNWAY_TIME = 0.7;   // seconds for the runway to reach the audience
const FAR_SCALE = 0.13;    // scale of a piece when it enters at the back of the runway
const NEAR_SCALE = 0.82;   // scale of a piece when it reaches the downstage end
const ENTRANCES = {
  chip: { at: 0.55, walk: 0.5 },
  h1: { at: 0.68, walk: 0.56 },
  plate: { at: 0.88, walk: 0.56 },
  lede: { at: 1.02, walk: 0.56 },
};
// -----------------------------------------------------------------------------------------------

const stageEl = document.querySelector('[data-stage]');
const ctx = stageEl.getContext('2d');
const viewB = document.querySelector('[data-view-b]');
const state = { p: 0 };

let W = 1;
let H = 1;
let bgGrad, horizonGrad, woodGrad;
let tl = null;

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, stageEl.clientWidth);
  H = Math.max(1, stageEl.clientHeight);
  stageEl.width = Math.round(W * dpr);
  stageEl.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#150a0d');
  bgGrad.addColorStop(0.45, '#0e0709');
  bgGrad.addColorStop(1, '#070405');
  horizonGrad = ctx.createRadialGradient(W * 0.5, H * 0.24, 8, W * 0.5, H * 0.24, W * 0.36);
  horizonGrad.addColorStop(0, 'rgba(255, 150, 80, 0.2)');
  horizonGrad.addColorStop(1, 'rgba(255, 150, 80, 0)');
  woodGrad = ctx.createLinearGradient(0, H * 0.24, 0, H * 1.04);
  woodGrad.addColorStop(0, '#33200f');
  woodGrad.addColorStop(1, '#553618');
}
layout();
new ResizeObserver(layout).observe(stageEl);

function drawRunway(now, cx, hy) {
  const p = state.p;
  if (p <= 0.002) return;
  const ny = H * 1.04;
  const hwT = W * 0.012;
  const hwE = W * 0.14;
  const yEnd = hy + (ny - hy) * p;
  const hwEnd = hwT + (hwE - hwT) * p;
  const face = 26 * p;
  ctx.fillStyle = '#150b06';
  ctx.beginPath();
  ctx.moveTo(cx, hy);
  ctx.lineTo(cx - hwEnd, yEnd);
  ctx.lineTo(cx - hwEnd, yEnd + face);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1f1109';
  ctx.beginPath();
  ctx.moveTo(cx, hy);
  ctx.lineTo(cx + hwEnd, yEnd);
  ctx.lineTo(cx + hwEnd, yEnd + face);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = woodGrad;
  ctx.beginPath();
  ctx.moveTo(cx, hy);
  ctx.lineTo(cx + hwEnd, yEnd);
  ctx.lineTo(cx - hwEnd, yEnd);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(18, 9, 4, 0.6)';
  ctx.lineWidth = 1.5;
  for (let k = 1; k <= 9; k++) {
    const frac = k / 10;
    if (frac > p) break;
    const yy = hy + (ny - hy) * frac;
    const hw = hwT + (hwE - hwT) * frac;
    ctx.globalAlpha = 0.25 + 0.75 * frac;
    ctx.beginPath();
    ctx.moveTo(cx - hw, yy);
    ctx.lineTo(cx + hw, yy);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255, 205, 140, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, hy);
  ctx.lineTo(cx - hwEnd, yEnd);
  ctx.moveTo(cx, hy);
  ctx.lineTo(cx + hwEnd, yEnd);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 205, 140, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, hy);
  ctx.lineTo(cx, yEnd);
  ctx.stroke();
  [0.18, 0.38, 0.58, 0.78, 0.96].forEach((frac, i) => {
    if (frac > p) return;
    const yy = hy + (ny - hy) * frac;
    const hw = hwT + (hwE - hwT) * frac;
    [cx - hw, cx + hw].forEach((lx, side) => {
      const flick = 0.72 + 0.28 * Math.sin(now * 0.004 + i * 2.1 + side * 1.7);
      ctx.fillStyle = `rgba(255, 190, 110, ${(0.15 * flick).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(lx, yy, 18 * (0.4 + frac * 0.8), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 219, 162, ${(0.95 * flick).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(lx, yy, 3 + frac * 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
  });
}

function render(now) {
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = horizonGrad;
  ctx.fillRect(0, 0, W, H);
  const cx = W * 0.5;
  const hy = H * 0.24;
  for (let k = 1; k <= 9; k++) {
    const frac = k / 9;
    const yy = hy + (H - hy) * frac * frac;
    ctx.fillStyle = `rgba(214, 152, 92, ${(0.04 + 0.1 * frac).toFixed(3)})`;
    ctx.fillRect(0, yy, W, 1);
  }
  ctx.strokeStyle = 'rgba(214, 152, 92, 0.06)';
  ctx.lineWidth = 1;
  for (let k = 0; k <= 8; k++) {
    const x = (k / 8) * W;
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(cx + (x - cx) * 0.1, hy);
    ctx.stroke();
  }
  drawRunway(now, cx, hy);
  requestAnimationFrame(render);
}
requestAnimationFrame(render);

// Build the pass from the current layout so the parade paths match the runway.
function build() {
  if (tl) tl.kill();
  const far = { x: W * 0.5, y: H * 0.3 };
  const near = { x: W * 0.5, y: H * 0.74 };
  tl = gsap.timeline({ paused: true });
  tl.set(viewB, { opacity: 1 }, 0);
  tl.to('[data-copy-a]', { x: -300, autoAlpha: 0, duration: 0.4, ease: 'power2.in' }, 0.14);
  tl.to('[data-plate-a]', { x: 340, autoAlpha: 0, duration: 0.42, ease: 'power2.in' }, 0.16);
  tl.fromTo(state, { p: 0 }, { p: 1, duration: RUNWAY_TIME, ease: 'power2.out' }, RUNWAY_START);
  for (const [name, entrance] of Object.entries(ENTRANCES)) {
    const el = document.querySelector(`[data-entrance="${name}"]`);
    gsap.set(el, { x: 0, y: 0, scale: 1 });
    const box = el.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.14, ease: 'none' }, entrance.at);
    tl.fromTo(
      el,
      { x: far.x - cx, y: far.y - cy, scale: FAR_SCALE },
      { x: near.x - cx, y: near.y - cy, scale: NEAR_SCALE, duration: entrance.walk, ease: 'power1.inOut' },
      entrance.at
    );
    tl.to(el, { x: 0, y: 0, scale: 1, duration: 0.28, ease: 'power2.inOut' }, entrance.at + entrance.walk);
  }
  tl.fromTo('[data-back]', { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power2.out' }, 1.56);
}
document.fonts.ready.then(build);

document.querySelector('[data-go]').addEventListener('click', () => {
  if (tl) tl.play(0);
});
document.querySelector('[data-back]').addEventListener('click', () => {
  if (tl) tl.pause(0);
});
window.addEventListener('resize', () => build());
