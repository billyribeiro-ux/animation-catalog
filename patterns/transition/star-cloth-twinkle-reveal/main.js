/**
 * Star cloth reveal. The outgoing page dims into a black star cloth; pin-pricks twinkle on
 * in drifting clusters and three constellations rule themselves in; the incoming page then
 * burns through the field with a short flash and settles over a quieter sky.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STARS = 380; // pin-pricks on the cloth
const CLUSTERS = 6; // drifting clusters the stars wake up in
const REST_GAIN = 0.55; // star brightness left once the new page has settled
const BURN = 0.6; // seconds the incoming page takes to burn through
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-cloth]');
const ctx = canvas.getContext('2d');
const viewA = document.querySelector('[data-a]');
const viewB = document.querySelector('[data-b]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let band = null;

let seed = 29;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const stars = [];
for (let i = 0; i < STARS; i++) {
  const cl = Math.floor(rnd() * CLUSTERS);
  stars.push({
    x: rnd(),
    y: rnd(),
    r: 0.7 + rnd() * 1.7,
    ph: rnd() * Math.PI * 2,
    sp: 0.6 + rnd() * 1.6,
    cl,
    delay: (cl / CLUSTERS) * 0.45 + rnd() * 0.1,
    big: rnd() < 0.035,
    tint: rnd() < 0.18 ? '#bcd2f2' : rnd() < 0.14 ? '#f4c98a' : '#fff3df',
  });
}

const CONSTS = [
  [
    [0.16, 0.22],
    [0.25, 0.33],
    [0.35, 0.29],
    [0.43, 0.4],
    [0.52, 0.35],
  ],
  [
    [0.65, 0.18],
    [0.72, 0.29],
    [0.63, 0.39],
    [0.7, 0.51],
  ],
  [
    [0.3, 0.63],
    [0.4, 0.58],
    [0.48, 0.67],
    [0.58, 0.62],
  ],
];

function makeBand() {
  const off = document.createElement('canvas');
  off.width = 480;
  off.height = 270;
  const b = off.getContext('2d');
  const puffs = [
    [0.62, 0.3, 150, 0.2],
    [0.45, 0.42, 120, 0.16],
    [0.74, 0.52, 130, 0.18],
    [0.3, 0.6, 100, 0.14],
    [0.55, 0.68, 110, 0.15],
    [0.85, 0.24, 90, 0.12],
  ];
  for (const [px, py, pr, pa] of puffs) {
    const g = b.createRadialGradient(px * 480, py * 270, 0, px * 480, py * 270, pr);
    g.addColorStop(0, `rgba(157, 184, 226, ${pa})`);
    g.addColorStop(1, 'rgba(157, 184, 226, 0)');
    b.fillStyle = g;
    b.fillRect(0, 0, 480, 270);
  }
  return off;
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  band = makeBand();
}
layout();
window.addEventListener('resize', layout);

const fx = { gain: 0, band: 0, lines: 0, flash: 0 };

function strokeConst(pts, prog) {
  const segs = pts.length - 1;
  const upto = prog * segs;
  ctx.beginPath();
  ctx.moveTo(pts[0][0] * W, pts[0][1] * H);
  for (let s = 0; s < segs; s++) {
    if (upto >= s + 1) {
      ctx.lineTo(pts[s + 1][0] * W, pts[s + 1][1] * H);
    } else if (upto > s) {
      const f = upto - s;
      ctx.lineTo(
        (pts[s][0] + (pts[s + 1][0] - pts[s][0]) * f) * W,
        (pts[s][1] + (pts[s + 1][1] - pts[s][1]) * f) * H
      );
      break;
    }
  }
  ctx.stroke();
}

function draw(now) {
  ctx.clearRect(0, 0, W, H);
  if (fx.band > 0.01 && band) {
    ctx.globalAlpha = Math.min(1, fx.band);
    ctx.drawImage(band, 0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  for (const s of stars) {
    const wake = Math.max(0, Math.min(1, (fx.gain - s.delay) / 0.12));
    if (wake <= 0) continue;
    const tw = 0.55 + 0.45 * Math.sin(now * 0.001 * s.sp + s.ph);
    const a = wake * tw;
    const x = s.x * W + Math.sin(now * 0.00006 + s.ph) * 8;
    const y = s.y * H + Math.cos(now * 0.00005 + s.ph) * 6;
    ctx.globalAlpha = a;
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(x, y, s.r, 0, Math.PI * 2);
    ctx.fill();
    if (s.big) {
      ctx.globalAlpha = a * 0.5;
      ctx.fillRect(x - s.r * 4, y - 0.5, s.r * 8, 1);
      ctx.fillRect(x - 0.5, y - s.r * 4, 1, s.r * 8);
    }
  }
  ctx.globalAlpha = 1;
  if (fx.lines > 0.01) {
    ctx.strokeStyle = 'rgba(214, 190, 140, 0.5)';
    ctx.lineWidth = 1;
    CONSTS.forEach((pts, i) => strokeConst(pts, Math.max(0, Math.min(1, fx.lines * CONSTS.length - i))));
    for (const pts of CONSTS) {
      for (const [px, py] of pts) {
        ctx.fillStyle = '#ffe9c4';
        ctx.beginPath();
        ctx.arc(px * W, py * H, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (fx.flash > 0.01) {
    const g = ctx.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.55);
    g.addColorStop(0, `rgba(255, 236, 200, ${0.8 * fx.flash})`);
    g.addColorStop(1, 'rgba(255, 236, 200, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
}

function stage() {
  gsap.set(viewA, { autoAlpha: 1, y: 0, filter: 'blur(0px)' });
  gsap.set(viewB, { autoAlpha: 0, scale: 1.05, filter: 'brightness(2.3) blur(14px)' });
  gsap.set(fx, { gain: 0, band: 0, lines: 0, flash: 0 });
}
stage();

const tl = gsap.timeline({ paused: true });
tl.to(viewA, { autoAlpha: 0, y: -26, filter: 'blur(5px)', duration: 0.4, ease: 'power2.in' }, 0);
tl.to(fx, { gain: 1, duration: 0.55, ease: 'power2.out' }, 0.15);
tl.to(fx, { band: 1, duration: 0.5, ease: 'power1.out' }, 0.25);
tl.to(fx, { lines: 1, duration: 0.55, ease: 'power2.out' }, 0.55);
tl.to(fx, { flash: 1, duration: 0.15, ease: 'power2.in' }, 1.7);
tl.to(fx, { flash: 0, duration: 0.3, ease: 'power2.out' }, 1.85);
tl.fromTo(
  viewB,
  { autoAlpha: 0, scale: 1.05, filter: 'brightness(2.3) blur(14px)' },
  { autoAlpha: 1, scale: 1, filter: 'brightness(1) blur(0px)', duration: BURN, ease: 'power2.out' },
  1.7
);
tl.to(fx, { gain: REST_GAIN, duration: 0.4, ease: 'power1.inOut' }, 1.9);

document.querySelector('[data-go]').addEventListener('click', () => {
  if (!tl.isActive()) tl.play(0);
});
document.querySelector('[data-back]').addEventListener('click', () => {
  tl.pause(0);
  stage();
});

function frame(now) {
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
