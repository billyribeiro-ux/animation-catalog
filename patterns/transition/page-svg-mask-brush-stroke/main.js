/**
 * Brush-stroke sweep. The old page is clipped by a ragged vertical seam that rides just
 * behind a drawn brush stroke, so as the stroke crosses the page the old view stays only
 * ahead of it and the new page remains behind it. The brush itself — tapered multi-pass
 * strokes with seeded jitter plus dry-brush flecks — is painted on an overlay above both
 * pages, so it visibly sweeps across and exits right, leaving the new page. Close runs
 * the sweep backwards.
 */
import gsap from 'gsap';

// The gate samples wall-clock frames; big render gaps must fast-forward the tween,
// not be trimmed away by GSAP's lag smoothing.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.2; // seconds for the brush to cross the page
const EASE = 'power1.out'; // front-loaded, so the sweep is unmistakably mid-flight early
const BAND_LEN = 1.35; // brush length as a multiple of the viewport width
const SAMPLES = 36; // points sampled along each stroke edge
const BANDS = [
  { c: 0.08, h: 0.42 }, // c: band centre as a fraction of height, h: band height
  { c: 0.37, h: 0.46 },
  { c: 0.65, h: 0.46 },
  { c: 0.95, h: 0.42 },
];
const FLECKS = 10; // dry-brush flecks past the tapered ends
const SEAM_AT = 0.94; // how far along the brush the reveal seam rides
const INK = '#c8451f'; // colour the brush is painted with; the studio's fluoro red
const SEED = 11;
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('.view-a');
const viewB = document.querySelector('.view-b');
const innerB = document.querySelector('.inner-b');
const scrim = document.querySelector('.scrim');
const bandG = document.getElementById('brush-band-g');
const brushMask = document.getElementById('brush-mask');
const enter = document.getElementById('enter');

let W = 1;
let H = 1;
let L = 1;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};

// One tapered stroke: jittered top edge out, jittered bottom edge back.
function strokePath(band, rng) {
  const cy0 = (band.c + (rng() - 0.5) * 0.05) * H;
  const hh0 = (band.h / 2) * H;
  const pts = [];
  for (let s = 0; s <= SAMPLES; s++) {
    const u = s / SAMPLES;
    const taper = smooth(Math.min(u, 1 - u) / 0.14);
    const hh = hh0 * taper * (0.85 + rng() * 0.32);
    pts.push([u * L, cy0 - hh, cy0 + hh]);
  }
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let s = 1; s <= SAMPLES; s++) d += ` L ${pts[s][0].toFixed(1)} ${pts[s][1].toFixed(1)}`;
  for (let s = SAMPLES; s >= 0; s--) d += ` L ${pts[s][0].toFixed(1)} ${pts[s][2].toFixed(1)}`;
  return `${d} Z`;
}

// A thin dry-brush streak past one of the tapered ends.
function fleckPath(rng) {
  const near = rng() < 0.5;
  const u0 = near ? 0.02 + rng() * 0.14 : 0.84 + rng() * 0.13;
  const x = u0 * L;
  const y = (0.05 + rng() * 0.9) * H;
  const len = 50 + rng() * 150;
  const th = 4 + rng() * 13;
  const ang = (rng() - 0.5) * 0.3;
  const dx = (Math.cos(ang) * len) / 2;
  const dy = (Math.sin(ang) * len) / 2;
  const nx = -Math.sin(ang) * (th / 2);
  const ny = Math.cos(ang) * (th / 2);
  const ax = x - dx;
  const ay = y - dy;
  const bx = x + dx;
  const by = y + dy;
  return `M ${(ax + nx).toFixed(1)} ${(ay + ny).toFixed(1)} L ${(bx + nx).toFixed(1)} ${(by + ny).toFixed(1)} L ${(bx - nx).toFixed(1)} ${(by - ny).toFixed(1)} L ${(ax - nx).toFixed(1)} ${(ay - ny).toFixed(1)} Z`;
}

// The reveal seam: a ragged vertical edge whose body fills leftward — everything the brush
// has already passed is hidden from the old page, everything ahead of it stays visible.
function seamPath(rng) {
  const XMAX = Math.round(W * 2.4 + 700);
  const pts = [];
  for (let y = -40; y <= H + 40; y += 16) {
    let jx = (rng() - 0.5) * 26;
    if (rng() < 0.12) jx += (rng() - 0.5) * 50;
    pts.push([jx, y]);
  }
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) d += ` L ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}`;
  return `${d} L ${-XMAX} ${H + 40} L ${-XMAX} -40 Z`;
}

function rebuild() {
  W = window.innerWidth;
  H = window.innerHeight;
  L = W * BAND_LEN;
  const rng = mulberry32(SEED);
  const NS = 'http://www.w3.org/2000/svg';

  while (bandG.firstChild) bandG.removeChild(bandG.firstChild);
  BANDS.forEach((band) => {
    const el = document.createElementNS(NS, 'path');
    el.setAttribute('d', strokePath(band, rng));
    el.setAttribute('fill', INK);
    bandG.appendChild(el);
  });
  for (let i = 0; i < FLECKS; i++) {
    const el = document.createElementNS(NS, 'path');
    el.setAttribute('d', fleckPath(rng));
    el.setAttribute('fill', INK);
    bandG.appendChild(el);
  }

  brushMask.setAttribute('d', seamPath(rng));
}

const state = { p: 0 };
function apply() {
  const bandX = -(L + 90) + (W + L + 180) * state.p;
  const seam = bandX + SEAM_AT * L;
  bandG.setAttribute('transform', `translate(${bandX.toFixed(1)} 0)`);
  brushMask.setAttribute('transform', `translate(${seam.toFixed(1)} 0)`);
}

rebuild();
apply();

gsap.set(innerB, { scale: 1.06 });
gsap.set('.hero-b', { autoAlpha: 0, y: 30 });

const tl = gsap.timeline({ paused: true });
tl.eventCallback('onStart', () => gsap.set(viewB, { visibility: 'visible' }));
tl.eventCallback('onReverseComplete', () => gsap.set(viewB, { visibility: 'hidden' }));

tl.to(state, { p: 1, duration: DURATION, ease: EASE, onUpdate: apply }, 0)
  .fromTo(innerB, { scale: 1.06 }, { scale: 1, duration: DURATION, ease: 'power2.out' }, 0)
  .to(viewA, { xPercent: -3, duration: DURATION, ease: EASE }, 0)
  .to(scrim, { opacity: 0.4, duration: DURATION, ease: 'power2.inOut' }, 0)
  .fromTo('.hero-b', { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power3.out' }, DURATION - 0.85);

enter.addEventListener('click', () => {
  if (tl.isActive()) return;
  tl.play(0);
});
document.getElementById('back').addEventListener('click', () => {
  if (tl.isActive()) return;
  tl.reverse();
});
window.addEventListener('resize', () => {
  rebuild();
  apply();
});
