/**
 * Spoonerism Onset Swap.
 *
 * The consonant onsets "cr" (Line 1: "A crushing") and "bl" (Line 2: "winter blow") detach
 * from their inline sockets, arc across the open gutter along opposing quadratic Bezier
 * trajectories, and seat into each other's positions to form "A blushing / winter crow".
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the onset flight lags behind the scroll
const ARC_LIFT_X = 112; // horizontal bow offset separating the two crossing curves
const ARC_LIFT_Y = 18; // vertical bow offset sweeping each onset through the gutter
const FLIGHT_SCALE = 1.12; // peak scale boost at mid-flight
const MAX_TILT_DEG = 11; // peak bank angle in degrees while airborne
// ---------------------------------------------------------------------------------------------

const slotA = document.querySelector('[data-slot-a]');
const slotB = document.querySelector('[data-slot-b]');
const socketA = document.querySelector('[data-socket-a]');
const socketB = document.querySelector('[data-socket-b]');
const flyerA = document.querySelector('[data-flyer-a]');
const flyerB = document.querySelector('[data-flyer-b]');
const guideA = document.querySelector('[data-guide-a]');
const guideB = document.querySelector('[data-guide-b]');
const trailA = document.querySelector('[data-trail-a]');
const trailB = document.querySelector('[data-trail-b]');
const statusEl = document.querySelector('[data-status]');
const dotEl = document.querySelector('[data-dot]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { progress: 0 };

let geom = {
  ax: 0,
  ay: 0,
  aw: 0,
  ah: 0,
  bx: 0,
  by: 0,
  bw: 0,
  bh: 0,
  cax: 0,
  cay: 0,
  cbx: 0,
  cby: 0,
  lenA: 1,
  lenB: 1,
};

function quadPoint(x0, y0, cx, cy, x1, y1, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
    y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
  };
}

function measure() {
  // Reset any temporary width override before reading natural onset widths
  slotA.style.width = '';
  slotB.style.width = '';
  const rA = slotA.getBoundingClientRect();
  const rB = slotB.getBoundingClientRect();

  // Compute centers of the two onset sockets
  const ax = rA.left;
  const ay = rA.top;
  const bx = rB.left;
  const by = rB.top;

  const midX = (ax + bx) * 0.5;
  const midY = (ay + by) * 0.5;

  // Bow A->B through the upper-right of the gutter, B->A through the lower-left
  const cax = midX + ARC_LIFT_X;
  const cay = midY - ARC_LIFT_Y;
  const cbx = midX - ARC_LIFT_X;
  const cby = midY + ARC_LIFT_Y;

  geom = {
    ax,
    ay,
    aw: rA.width,
    ah: rA.height,
    bx,
    by,
    bw: rB.width,
    bh: rB.height,
    cax,
    cay,
    cbx,
    cby,
    lenA: 1,
    lenB: 1,
  };

  // Update SVG trajectory paths anchored at the gutter-facing edges of the two sockets
  const aCx = ax + rA.width * 0.5;
  const aCy = ay + rA.height * 0.96;
  const bCx = bx + rB.width * 0.5;
  const bCy = by + rB.height * 0.1;
  const gMidX = (aCx + bCx) * 0.5;
  const gMidY = (aCy + bCy) * 0.5;
  const caCx = gMidX + ARC_LIFT_X;
  const caCy = gMidY - ARC_LIFT_Y;
  const cbCx = gMidX - ARC_LIFT_X;
  const cbCy = gMidY + ARC_LIFT_Y;

  const dA = `M ${aCx.toFixed(1)} ${aCy.toFixed(1)} Q ${caCx.toFixed(1)} ${caCy.toFixed(1)} ${bCx.toFixed(1)} ${bCy.toFixed(1)}`;
  const dB = `M ${bCx.toFixed(1)} ${bCy.toFixed(1)} Q ${cbCx.toFixed(1)} ${cbCy.toFixed(1)} ${aCx.toFixed(1)} ${aCy.toFixed(1)}`;

  guideA.setAttribute('d', dA);
  guideB.setAttribute('d', dB);
  trailA.setAttribute('d', dA);
  trailB.setAttribute('d', dB);

  geom.lenA = trailA.getTotalLength() || 1;
  geom.lenB = trailB.getTotalLength() || 1;
  trailA.setAttribute('stroke-dasharray', String(geom.lenA));
  trailB.setAttribute('stroke-dasharray', String(geom.lenB));

  render(state.progress);
}

const interpColorA = gsap.utils.interpolate(['#f4eee1', '#ec6842', '#f39878']);
const interpColorB = gsap.utils.interpolate(['#f4eee1', '#e9b95a', '#f2cf84']);

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));
  // Smooth ease for the physical arc flight
  const flight = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const air = Math.sin(flight * Math.PI); // 0 at rest, 1 at mid-air

  // Smoothly interpolate each socket's width from original onset to incoming onset
  slotA.style.width = `${geom.aw + (geom.bw - geom.aw) * flight}px`;
  slotB.style.width = `${geom.bw + (geom.aw - geom.bw) * flight}px`;

  // Compute positions along opposing arcs
  const posA = quadPoint(geom.ax, geom.ay, geom.cax, geom.cay, geom.bx, geom.by, flight);
  const posB = quadPoint(geom.bx, geom.by, geom.cbx, geom.cby, geom.ax, geom.ay, flight);

  const scale = 1 + (FLIGHT_SCALE - 1) * air;
  const tiltA = Math.sin(flight * Math.PI * 2) * MAX_TILT_DEG;
  const tiltB = -Math.sin(flight * Math.PI * 2) * MAX_TILT_DEG;

  gsap.set(flyerA, {
    x: posA.x,
    y: posA.y,
    scale,
    rotation: tiltA,
    color: interpColorA(Math.min(1, p * 1.15)),
    textShadow:
      air > 0.05
        ? `0 ${Math.round(14 * air)}px ${Math.round(28 * air)}px rgba(236, 104, 66, ${(0.45 * air).toFixed(2)})`
        : 'none',
  });

  gsap.set(flyerB, {
    x: posB.x,
    y: posB.y,
    scale,
    rotation: tiltB,
    color: interpColorB(Math.min(1, p * 1.15)),
    textShadow:
      air > 0.05
        ? `0 ${Math.round(14 * air)}px ${Math.round(28 * air)}px rgba(233, 185, 90, ${(0.45 * air).toFixed(2)})`
        : 'none',
  });

  // Dashed empty sockets appear clearly while onsets are airborne
  const socketAlpha = Math.pow(air, 0.7) * 0.92;
  gsap.set([socketA, socketB], { opacity: socketAlpha });

  // Guide curves & active progress trails across the gutter
  const guideAlpha = Math.sin(p * Math.PI) * 0.9 + (p > 0.85 ? (1 - p) * 2.2 : 0);
  guideA.style.opacity = String(Math.min(1, guideAlpha));
  guideB.style.opacity = String(Math.min(1, guideAlpha));

  const trailAlpha = p < 0.03 ? 0 : p > 0.96 ? (1 - p) * 25 : 0.95;
  trailA.style.opacity = String(Math.max(0, Math.min(1, trailAlpha)));
  trailB.style.opacity = String(Math.max(0, Math.min(1, trailAlpha)));
  trailA.setAttribute('stroke-dashoffset', String(geom.lenA * (1 - flight)));
  trailB.setAttribute('stroke-dashoffset', String(geom.lenB * (1 - flight)));

  // Update header badge and progress rail
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  gsap.set(fillEl, { scaleX: p });

  if (p < 0.08) {
    statusEl.textContent = 'INTACT · ORIGINAL';
    dotEl.style.background = '#9e938a';
  } else if (p < 0.92) {
    statusEl.textContent = 'MID-AIR · SWAPPING';
    dotEl.style.background = '#ec6842';
  } else {
    statusEl.textContent = 'SWAPPED · SPOONERISM';
    dotEl.style.background = '#e9b95a';
  }
}

document.fonts.ready.then(() => {
  measure();

  if (reduced) {
    ScrollTrigger.create({
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate(self) {
        state.progress = self.progress > 0.5 ? 1 : 0;
        render(state.progress);
      },
    });
  } else {
    const timeline = gsap.timeline({
      defaults: { duration: 1 },
      onUpdate() {
        render(state.progress);
      },
      scrollTrigger: {
        trigger: '[data-track]',
        start: 'top top',
        end: 'bottom bottom',
        scrub: SCRUB,
      },
    });
    timeline.to(state, { progress: 1, ease: 'none' }, 0);
  }

  window.addEventListener('resize', measure);
});
