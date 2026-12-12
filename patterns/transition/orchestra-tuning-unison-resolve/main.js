/**
 * Orchestra tuning, unison resolve.
 *
 * Waveform lines wander chaotically across a dark page like an orchestra tuning. One click
 * locks them one desk at a time into a single clean unison line; when the hall is together,
 * the new cream page resolves along that line, opening from a bright slit at the pitch.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LINES = 11; // waveform lines wandering before the click
const LOCK_FIRST = 0.15; // second the first desk locks to the unison
const LOCK_STAGGER = 0.065; // seconds between successive desks locking
const LOCK_DUR = 0.55; // seconds one desk takes to merge into the line
const OPEN_AT = 1.4; // second the new page starts resolving along the line
const UNISON_AMP = 30; // px amplitude of the clean unison wave
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

let W = 1;
let H = 1;
let S = 1;
let bandGrad = null;
let started = false;
let clickAt = 0;

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const PALETTE = [
  [224, 163, 92],
  [127, 184, 168],
  [212, 127, 106],
  [164, 143, 208],
  [224, 201, 106],
  [111, 163, 212],
  [207, 154, 184],
  [143, 208, 143],
  [212, 178, 106],
  [106, 208, 195],
  [224, 138, 106],
];
const IVORY = [242, 226, 196];

const lines = [];
for (let i = 0; i < LINES; i++) {
  lines.push({
    frac: 0.25 + 0.5 * (i / (LINES - 1)),
    amp: 24 + rnd() * 46,
    k: 0.0045 + rnd() * 0.005,
    sp: 0.55 + rnd() * 0.9,
    ph: rnd() * Math.PI * 2,
    color: PALETTE[i],
    lockAt: LOCK_FIRST + i * LOCK_STAGGER,
  });
}

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, canvas.clientWidth);
  H = Math.max(1, canvas.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  S = Math.max(0.7, Math.min(W / 1280, H / 720));
  // A lit band behind the strings, so the hall is a designed field rather than a void.
  bandGrad = ctx.createLinearGradient(0, H * 0.16, 0, H * 0.84);
  bandGrad.addColorStop(0, 'rgba(38, 51, 74, 0)');
  bandGrad.addColorStop(0.45, 'rgba(38, 51, 74, 0.95)');
  bandGrad.addColorStop(0.62, 'rgba(43, 56, 80, 0.9)');
  bandGrad.addColorStop(1, 'rgba(38, 51, 74, 0)');
}

function draw(nowSec) {
  // Two clocks, both made in seconds once: the wander never stops, the convergence
  // starts at the click.
  const t = started ? nowSec - clickAt : 0;
  const tw = nowSec;
  const centerY = H * 0.5;

  ctx.fillStyle = '#0d0f13';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, H * 0.16, W, H * 0.68);

  for (const ln of lines) {
    const p = Math.max(0, Math.min(1, (t - ln.lockAt) / LOCK_DUR));
    const e = p * p * (3 - 2 * p);
    const baseY = H * ln.frac + (centerY - H * ln.frac) * e;
    const amp = (ln.amp + (UNISON_AMP - ln.amp) * e) * S;
    const sp = ln.sp + (0.5 - ln.sp) * e;
    const ph = ln.ph * (1 - e);
    const c = ln.color.map((v, j) => Math.round(v + (IVORY[j] - v) * e));
    ctx.strokeStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${0.6 + 0.35 * e})`;
    ctx.lineWidth = (2 + 0.8 * e) * Math.max(1, S);
    ctx.beginPath();
    for (let x = 0; x <= W + 10; x += 10) {
      const y =
        baseY +
        amp * Math.sin(x * ln.k + tw * sp + ph) +
        amp * 0.38 * Math.sin(x * ln.k * 2.17 - tw * sp * 0.8 + ph * 1.6 + 2);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function frame(nowMs) {
  draw(nowMs / 1000);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);

const tl = gsap.timeline({ paused: true });
// The old copy holds until the lines have nearly locked, then steps aside.
tl.to('.view-a', { autoAlpha: 0, y: -8, duration: 0.3, ease: 'power2.in' }, 1.3);
// The new page resolves along the unison line, opening from a bright slit at the pitch.
tl.fromTo(
  '.view-b',
  { clipPath: 'inset(50% 0% 50% 0%)' },
  { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.45, ease: 'power2.inOut', immediateRender: false },
  OPEN_AT
);
tl.fromTo(
  '[data-flash]',
  { autoAlpha: 0.85 },
  { autoAlpha: 0, duration: 0.45, ease: 'power2.out', immediateRender: false },
  OPEN_AT + 0.05
);
tl.fromTo(
  '.bfade',
  { autoAlpha: 0, y: 10 },
  { autoAlpha: 1, y: 0, duration: 0.22, ease: 'power2.out', stagger: 0.025, immediateRender: false },
  1.55
);

document.querySelector('.trigger').addEventListener('click', () => {
  if (started) return;
  started = true;
  clickAt = performance.now() / 1000;
  tl.play(0);
});

document.querySelector('.reset-view').addEventListener('click', () => {
  started = false;
  tl.pause(0);
  gsap.set('.view-a', { autoAlpha: 1, y: 0 });
  gsap.set('.view-b', { clipPath: 'inset(50% 0% 50% 0%)' });
  gsap.set('.bfade', { autoAlpha: 0, y: 10 });
  gsap.set('[data-flash]', { autoAlpha: 0 });
});
