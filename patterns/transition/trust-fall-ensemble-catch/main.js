import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (parent) parent.appendChild(node);
  return node;
};

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

const pageA = document.getElementById('pageA');
const pageAShade = document.getElementById('pageAShade');
const pageB = document.getElementById('pageB');
const rimGlow = document.getElementById('rimGlow');
const phaseLabel = document.getElementById('phaseLabel');
const phaseFill = document.getElementById('phaseFill');
const floorNote = document.getElementById('floorNote');
const floorSill = document.getElementById('floorSill');
const arcsLayer = document.getElementById('arcsLayer');
const passArrows = document.getElementById('passArrows');
const ensembleGroup = document.getElementById('ensembleGroup');

// 7 ensemble dancers positioned evenly across the stage apron
const X_POS = [180, 332, 486, 640, 794, 948, 1100];
const SCALE = [0.94, 0.99, 1.03, 1.08, 1.03, 0.99, 0.94];
const CATCH_OFFSETS = [0.06, 0.02, 0, 0, 0, 0.02, 0.06];

const members = X_POS.map((x, idx) => {
  const s = SCALE[idx];
  const g = el('g', { transform: `translate(${x}, 724) scale(${s})` }, ensembleGroup);

  // Subtle floor shadow oval under shoulders
  el('ellipse', { cx: 0, cy: -12, rx: 44, ry: 8, fill: 'rgba(0,0,0,0.55)' }, g);

  // Left & right articulated arms anchored at shoulders
  const armL = el('g', { transform: 'translate(-24, -104)' }, g);
  el('path', {
    d: 'M 0 0 C -14 -30, -18 -72, -10 -122',
    fill: 'none',
    stroke: '#1d1917',
    'stroke-width': 15,
    'stroke-linecap': 'round'
  }, armL);
  el('path', {
    d: 'M 0 0 C -14 -30, -18 -72, -10 -122',
    fill: 'none',
    stroke: 'url(#rimStroke)',
    'stroke-width': 2.2,
    'stroke-linecap': 'round',
    opacity: 0.72
  }, armL);
  // Open catching palm L
  const handL = el('path', {
    d: 'M -18 -118 C -26 -132, -23 -148, -17 -151 C -14 -152, -12 -144, -12 -140 C -10 -149, -6 -153, -3 -150 C -1 -148, -2 -139, -3 -136 C 1 -143, 6 -144, 7 -139 C 8 -133, 2 -121, -5 -114 Z',
    fill: '#f1c794',
    stroke: '#241b17',
    'stroke-width': 1.4
  }, armL);

  const armR = el('g', { transform: 'translate(24, -104)' }, g);
  el('path', {
    d: 'M 0 0 C 14 -30, 18 -72, 10 -122',
    fill: 'none',
    stroke: '#1d1917',
    'stroke-width': 15,
    'stroke-linecap': 'round'
  }, armR);
  el('path', {
    d: 'M 0 0 C 14 -30, 18 -72, 10 -122',
    fill: 'none',
    stroke: 'url(#rimStroke)',
    'stroke-width': 2.2,
    'stroke-linecap': 'round',
    opacity: 0.72
  }, armR);
  // Open catching palm R
  const handR = el('path', {
    d: 'M 18 -118 C 26 -132, 23 -148, 17 -151 C 14 -152, 12 -144, 12 -140 C 10 -149, 6 -153, 3 -150 C 1 -148, 2 -139, 3 -136 C -1 -143, -6 -144, -7 -139 C -8 -133, -2 -121, 5 -114 Z',
    fill: '#f1c794',
    stroke: '#241b17',
    'stroke-width': 1.4
  }, armR);

  // Sculptural torso silhouette
  const torso = el('path', {
    d: 'M -34 0 L -30 -92 C -28 -114, -16 -122, 0 -122 C 16 -122, 28 -114, 30 -92 L 34 0 Z',
    fill: 'url(#bodyGrad)',
    stroke: 'url(#rimStroke)',
    'stroke-width': 1.8
  }, g);

  // Front-facing collar / chest lapel (illuminates when the ensemble turns to face the viewer/new page!)
  const frontLapel = el('g', { opacity: 0 }, g);
  el('path', {
    d: 'M -15 -118 L 0 -86 L 15 -118 L 8 -120 L 0 -100 L -8 -120 Z',
    fill: '#e6a94e'
  }, frontLapel);
  el('line', { x1: 0, y1: -86, x2: 0, y2: -14, stroke: 'rgba(230,169,78,0.42)', 'stroke-width': 1.4 }, frontLapel);

  // Head
  const head = el('ellipse', {
    cx: 0, cy: -144, rx: 16, ry: 20,
    fill: '#231e1c',
    stroke: 'url(#rimStroke)',
    'stroke-width': 1.8
  }, g);

  // Face-turn warm rim glow (signals turning forward in Act II)
  const faceVis = el('g', { opacity: 0 }, g);
  el('path', {
    d: 'M -11 -147 C -8 -132, 8 -132, 11 -147 C 8 -154, -8 -154, -11 -147 Z',
    fill: '#e8c499',
    opacity: 0.78
  }, faceVis);
  el('circle', { cx: -4.5, cy: -145, r: 1.5, fill: '#171516' }, faceVis);
  el('circle', { cx: 4.5, cy: -145, r: 1.5, fill: '#171516' }, faceVis);

  return { g, armL, armR, handL, handR, torso, frontLapel, head, faceVis, x, s, idx };
});

function apply(rawP) {
  const p = clamp(rawP);

  // --- Phase curves ---
  // 0.00 -> 0.50: Page A tips backward in a dramatic trust fall into rising hands
  // 0.50 -> 0.90: Ensemble hoists & passes Page A overhead out of frame while Page B rises behind
  // 0.76 -> 1.00: Ensemble turns forward facing Page B, hands lowered and settled
  const fall = smooth(seg(p, 0.0, 0.52));
  const passUp = smooth(seg(p, 0.44, 0.88));
  const catchPeak = Math.sin(clamp((p - 0.1) / 0.76) * Math.PI); // 0 -> 1 around p=0.48 -> 0
  const revealB = smooth(seg(p, 0.36, 0.84));
  const turnFwd = smooth(seg(p, 0.68, 0.96));

  // --- Page A: upright -> tilted backward mid-fall (lifted high enough so hands cradle bottom edge cleanly) -> overhead out ---
  const rotX = lerp(0, 56, fall) - lerp(0, 18, passUp);
  const scaleA = lerp(1, 0.78, fall) * lerp(1, 0.92, passUp);
  const yA = lerp(0, -148, fall) + lerp(0, -760, passUp);
  const zA = lerp(0, -60, fall);
  const opA = p < 0.74 ? 1 : 1 - smooth(seg(p, 0.74, 0.9));

  pageA.style.transform = `translate3d(0, ${yA.toFixed(1)}px, ${zA.toFixed(1)}px) rotateX(${rotX.toFixed(2)}deg) scale(${scaleA.toFixed(4)})`;
  pageA.style.opacity = opA.toFixed(3);
  pageAShade.style.opacity = clamp(fall * 0.48 - passUp * 0.2).toFixed(3);

  // --- Page B: rises cleanly behind once Page A clears the catch peak (no colliding copy at p=0.5) ---
  const scaleB = lerp(0.9, 1.0, revealB);
  const yB = lerp(38, 0, revealB);
  const opB = smooth(seg(p, 0.56, 0.88));
  pageB.style.transform = `translateX(-50%) translate3d(0, ${yB.toFixed(1)}px, 0) scale(${scaleB.toFixed(4)})`;
  pageB.style.opacity = opB.toFixed(3);

  // --- Motion arcs & ambient glow ---
  arcsLayer.style.opacity = clamp(catchPeak * 1.15).toFixed(3);
  passArrows.style.opacity = clamp(smooth(seg(p, 0.28, 0.5)) * (1 - smooth(seg(p, 0.65, 0.85)))).toFixed(3);
  rimGlow.style.opacity = (0.24 + catchPeak * 0.62).toFixed(3);
  floorSill.style.opacity = lerp(0.9, 0.55, turnFwd).toFixed(3);

  // --- Ensemble choreography ---
  members.forEach((m) => {
    const localDelay = CATCH_OFFSETS[m.idx];
    // Rise up dramatically from below the sill at p=0.45..0.55, then settle cleanly along the apron at p=1
    const rise = smooth(seg(p, 0.08 + localDelay, 0.44)) * (1 - smooth(seg(p, 0.64, 0.94)));
    // At p=0: standing tucked low along bottom edge (visible shoulders/heads peeking)
    // At p=0.5: tall & lunging forward to cradle the falling page
    // At p=1.0: calm, grounded front-facing ensemble framing the bottom edge below Page B
    const baseAtZero = 84;
    const baseAtMid = -12 - (3 - Math.abs(m.idx - 3)) * 16; // subtle arc formation, tallest center
    const baseAtEnd = 24;

    let bodyY;
    if (p < 0.5) {
      bodyY = lerp(baseAtZero, baseAtMid, smooth(seg(p, 0.04 + localDelay, 0.48)));
    } else {
      bodyY = lerp(baseAtMid, baseAtEnd, smooth(seg(p, 0.54, 0.94)));
    }

    // Center dancers lean slightly inward toward the catch; outer ones angle sharply up to cradle sides
    const fanAngle = (m.idx - 3) * 8;
    const reachUp = rise;

    // Arm angles:
    // At p=0: tucked quietly down (+/- 148 deg)
    // At p=0.5: thrust high overhead catching page A underside (+/- 12..26 deg inward)
    // At p=1.0: relaxed & open outward framing the stage (+/- 118 deg)
    let armDegL, armDegR;
    if (p < 0.5) {
      const t = smooth(seg(p, 0.06 + localDelay, 0.46));
      armDegL = lerp(-136, -14 + fanAngle * 0.45, t);
      armDegR = lerp(136, 14 + fanAngle * 0.45, t);
    } else {
      const t = smooth(seg(p, 0.54, 0.92));
      armDegL = lerp(-14 + fanAngle * 0.45, -124, t);
      armDegR = lerp(14 + fanAngle * 0.45, 124, t);
    }

    const armStretch = 1 + reachUp * 0.34;
    const armShiftY = lerp(0, -14, reachUp);

    m.g.setAttribute('transform', `translate(${m.x}, ${(724 + bodyY).toFixed(1)}) scale(${m.s})`);
    m.armL.setAttribute('transform', `translate(-24, ${( -104 + armShiftY ).toFixed(1)}) rotate(${armDegL.toFixed(1)}) scale(1, ${armStretch.toFixed(2)})`);
    m.armR.setAttribute('transform', `translate(24, ${( -104 + armShiftY ).toFixed(1)}) rotate(${armDegR.toFixed(1)}) scale(1, ${armStretch.toFixed(2)})`);

    // Swap fill & illuminate face/lapel as the ensemble turns forward toward Page B
    m.torso.setAttribute('fill', turnFwd > 0.45 ? 'url(#bodyGradFront)' : 'url(#bodyGrad)');
    m.frontLapel.setAttribute('opacity', turnFwd.toFixed(3));
    m.faceVis.setAttribute('opacity', turnFwd.toFixed(3));
    // Subtle hand glow at catch apex
    const handFill = reachUp > 0.25 ? '#ffd49b' : '#d8b48e';
    m.handL.setAttribute('fill', handFill);
    m.handR.setAttribute('fill', handFill);
  });

  // --- Readouts ---
  phaseFill.style.width = `${(p * 100).toFixed(1)}%`;
  if (p < 0.24) {
    phaseLabel.textContent = '01 / 02 · Upright';
    floorNote.textContent = 'Floor Marks 01–07 · Ready Beneath the Sill';
  } else if (p < 0.72) {
    phaseLabel.textContent = 'Pass · Mid-Fall Catch';
    floorNote.textContent = 'Fourteen Palms Rising · Passing Sheet Overhead';
  } else {
    phaseLabel.textContent = '02 / 02 · Settled';
    floorNote.textContent = 'Company Turned Forward · Act II Upright';
  }
}

apply(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : 0.6
  },
  onUpdate: () => apply(proxy.p)
});

window.addEventListener('resize', () => ScrollTrigger.refresh());
