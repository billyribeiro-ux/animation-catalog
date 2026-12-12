/**
 * Quick change cloak whirl. On click a giant crimson cloak rushes up around the centre
 * of the frame and whirls into a spinning cone of fabric that fills the shot; beneath
 * its full cover the page swaps, then the cloak is let fall and the changed page
 * stands there. Everything is drawn on one canvas from the master timeline's clock.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IN0 = 0.10;          // the cloak starts rushing up
const IN1 = 0.44;          // it is up and at full spin
const SPIN_END = 1.22;     // full spin ends, the cloak is let fall
const FALL_END = 1.56;     // the cloak is gone off the bottom edge
const MAX_SPIN = 6.5;      // rad/s at full whirl
const WEDGES = 34;         // cloth segments in the whirl
const CENTER_Y = 0.45;     // whirl centre as a fraction of the frame height
const INNER_R = 0.10;      // inner radius as a fraction of the frame height
const OUTER_R = 0.62;      // outer radius as a fraction of the frame height
const COPY_AT = 1.60;      // the new page's copy arrives once the cloth has fallen
// ---------------------------------------------------------------------------------------------

const host = document.querySelector('[data-cloak]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

function sizeCanvas() {
  canvas.width = Math.round(window.innerWidth * DPR);
  canvas.height = Math.round(window.innerHeight * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
sizeCanvas();

const PALETTE = ['#8e1f2b', '#6d1520', '#a8323a'];
const GOLD = '#d9a44e';

const pass = gsap.timeline({ paused: true });
// The swap happens beneath the full cover of the whirl.
pass.to('.view-a', { autoAlpha: 0, duration: 0.25, ease: 'power2.in' }, 0.85);
// The changed page's copy arrives after the cloth has fallen.
pass.fromTo('.view-b .rise',
  { autoAlpha: 0, y: 22 },
  { autoAlpha: 1, y: 0, duration: 0.24, stagger: 0.04, ease: 'power3.out' }, COPY_AT);
gsap.set('.view-b .rise', { autoAlpha: 0, y: 22 });

let angle = 0;
function phase(t) {
  if (t < IN0 || t > FALL_END) return null;
  if (t <= IN1) {
    const u = (t - IN0) / (IN1 - IN0);
    const rise = 1 - Math.pow(1 - u, 3);
    return { rise, alpha: u, w: MAX_SPIN * u * u, fall: 0 };
  }
  if (t <= SPIN_END) return { rise: 1, alpha: 1, w: MAX_SPIN, fall: 0 };
  const u = (t - SPIN_END) / (FALL_END - SPIN_END);
  return { rise: 1, alpha: 1 - 0.3 * u, w: MAX_SPIN * (1 - 0.6 * u), fall: u * u };
}

function drawCloak(t) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  ctx.clearRect(0, 0, W, H);
  const ph = phase(t);
  if (!ph) return;

  const yOffset = (1 - ph.rise) * H * 0.95 + ph.fall * H * 1.45;
  const cx = W / 2;
  const cy = H * CENTER_Y + yOffset;

  ctx.save();
  ctx.globalAlpha = ph.alpha;
  // Collapse the cloth as it is let fall.
  ctx.translate(cx, cy);
  ctx.scale(1 + 0.14 * ph.fall, 1 - 0.2 * ph.fall);

  // Under-cloth: one big opaque disc so nothing of the old page shows through the whirl.
  const under = ctx.createRadialGradient(0, 0, H * 0.1, 0, 0, H * 0.8);
  under.addColorStop(0, '#7d1a26');
  under.addColorStop(0.7, '#521019');
  under.addColorStop(1, '#2a070c');
  ctx.fillStyle = under;
  ctx.beginPath();
  ctx.arc(0, 0, H * 0.8, 0, Math.PI * 2);
  ctx.fill();

  // Spinning cone: wedges of cloth, twisted by radius, hem flaring downward.
  const step = (Math.PI * 2) / WEDGES;
  for (let i = 0; i < WEDGES; i++) {
    const a = angle + i * step;
    const gold = i % 6 === 2;
    const r0 = H * (INNER_R + 0.015 * Math.sin(t * 3 + i));
    let r1 = H * (OUTER_R + 0.1 * Math.sin(a * 1.5 + t * 1.7));
    r1 *= 1 + 0.3 * Math.max(0, Math.sin(a)); // the hem flares where the cloth points down
    if (gold) r1 *= 0.92;
    const a1 = a + step * 1.3;
    const mid = (a + a1) / 2;
    ctx.fillStyle = gold ? GOLD : PALETTE[i % PALETTE.length];
    ctx.globalAlpha = ph.alpha * (gold ? 0.75 : 0.92);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.quadraticCurveTo(
      Math.cos(a) * r1 * 0.62, Math.sin(a) * r1 * 0.62,
      Math.cos(mid) * r1, Math.sin(mid) * r1
    );
    ctx.arc(0, 0, r1, mid, a1, false);
    ctx.quadraticCurveTo(
      Math.cos(a1) * r0 * 0.6, Math.sin(a1) * r0 * 0.6,
      Math.cos(a1) * r0, Math.sin(a1) * r0
    );
    ctx.closePath();
    ctx.fill();
  }

  // Sheen: three bright arcs riding the whirl.
  ctx.globalAlpha = ph.alpha * 0.16;
  ctx.strokeStyle = '#ffe9c9';
  ctx.lineWidth = H * 0.02;
  for (let s = 0; s < 3; s++) {
    const a = angle * 1.15 + s * 2.1;
    ctx.beginPath();
    ctx.arc(0, 0, H * (0.28 + 0.1 * s), a, a + 1.1);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min(0.05, deltaMS / 1000);
  const t = pass.time();
  const ph = phase(t);
  if (ph) angle += ph.w * dt;
  drawCloak(t);
});

document.querySelector('.btn-next').addEventListener('click', () => {
  if (!pass.isActive() && pass.progress() === 0) pass.play(0);
});
document.querySelector('.btn-back').addEventListener('click', () => {
  if (!pass.isActive() && pass.progress() === 1) pass.reverse();
});

window.addEventListener('resize', sizeCanvas);
