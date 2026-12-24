import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (parent) parent.appendChild(node);
  return node;
}

// Populate concentric paper ply spiral rings on end face
const ringsGroup = document.getElementById('roll-rings');
for (let i = 1; i <= 11; i++) {
  const t = i / 12;
  el(
    'ellipse',
    {
      cx: 0,
      cy: 0,
      rx: (18 + t * 38).toFixed(1),
      ry: (34 + t * 71).toFixed(1),
      fill: 'none',
      stroke: i % 3 === 0 ? '#cfc5b3' : '#dfd7c8',
      'stroke-width': i % 3 === 0 ? '1' : '0.7',
    },
    ringsGroup,
  );
}

// Populate radial spin indicator marks on roll face
const spinGroup = document.getElementById('roll-spin-group');
for (let i = 0; i < 6; i++) {
  const a = (i / 6) * Math.PI * 2;
  const x0 = Math.cos(a) * 26;
  const y0 = Math.sin(a) * 48;
  const x1 = Math.cos(a) * 49;
  const y1 = Math.sin(a) * 90;
  el(
    'line',
    {
      x1: x0.toFixed(1),
      y1: y0.toFixed(1),
      x2: x1.toFixed(1),
      y2: y1.toFixed(1),
      stroke: i === 0 ? '#9c6b43' : '#c6bba8',
      'stroke-width': i === 0 ? '2.2' : '1.1',
      'stroke-linecap': 'round',
      opacity: i === 0 ? '0.85' : '0.5',
    },
    spinGroup,
  );
}

// Populate horizontal ply seam lines on barrel
const plyLines = document.getElementById('roll-ply-lines');
for (let i = 0; i < 6; i++) {
  el('line', { x1: 238, x2: 400, y1: 120, y2: 120, stroke: '#cfc5b3', 'stroke-width': 1.1 }, plyLines);
}

// Populate coiled torsion spring spirals inside pivot joint
const springCoils = document.getElementById('spring-coils');
for (let i = 0; i < 3; i++) {
  const r = 8 + i * 3.6;
  el(
    'path',
    {
      d: `M${(-r).toFixed(1)},0 A${r},${r} 0 1 1 ${r.toFixed(1)},0`,
    },
    springCoils,
  );
}

const armPivot = document.getElementById('chrome-arm-pivot');
const springCoilsGroup = document.getElementById('spring-coils');
const spinArcs = document.getElementById('spin-arcs');
const rollFaceOuter = document.getElementById('roll-face-outer');
const rollBarrel = document.getElementById('roll-barrel');
const rollBarrelQuilt = document.getElementById('roll-barrel-quilt');
const ribbonBack = document.getElementById('ribbon-back');
const ribbonFace = document.getElementById('ribbon-face');
const ribbonQuilt = document.getElementById('ribbon-quilt');
const ribbonPerf = document.getElementById('ribbon-perf');
const ribbonEdgeHi = document.getElementById('ribbon-edge-hi');
const whiplashGuide = document.getElementById('whiplash-guide');
const tornSheet = document.getElementById('torn-sheet');
const tornShadow = document.getElementById('torn-shadow');
const recoilRings = document.getElementById('recoil-rings');

const mArm = document.getElementById('m-arm');
const mSpin = document.getElementById('m-spin');
const mDrop = document.getElementById('m-drop');
const mSpring = document.getElementById('m-spring');
const phaseName = document.getElementById('phase-name');
const phasePct = document.getElementById('phase-pct');
const railFill = document.getElementById('rail-fill');
const stepEls = [
  document.getElementById('step-0'),
  document.getElementById('step-1'),
  document.getElementById('step-2'),
];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Build dynamic S-curve whiplash sheet descending from roll tangent (x=292..446, y=288)
function buildRibbonPaths(dropLen, whipAmp, curlX, tearGap) {
  const leftTop = 290;
  const rightTop = 448;
  const topY = 286;

  // Control points along S-curve whiplash
  const y1 = topY + dropLen * 0.34;
  const y2 = topY + dropLen * 0.72;
  const botY = topY + dropLen;

  const s1 = whipAmp * 1.15;
  const s2 = -whipAmp * 0.72 + curlX;

  const xL1 = leftTop + s1;
  const xL2 = leftTop + s2;
  const xLB = leftTop + curlX * 1.1;

  const xR1 = rightTop + s1 * 1.05;
  const xR2 = rightTop + s2 * 0.92;
  const xRB = rightTop + curlX * 1.08 + tearGap * 0.3;

  const faceD =
    `M${leftTop},${topY} ` +
    `C${xL1.toFixed(1)},${y1.toFixed(1)} ${xL2.toFixed(1)},${y2.toFixed(1)} ${xLB.toFixed(1)},${botY.toFixed(1)} ` +
    `L${xRB.toFixed(1)},${(botY - 6 + tearGap * 0.4).toFixed(1)} ` +
    `C${xR2.toFixed(1)},${y2.toFixed(1)} ${xR1.toFixed(1)},${y1.toFixed(1)} ${rightTop},${topY} Z`;

  // Slight underside thickness edge shifted down-left
  const backD =
    `M${leftTop - 4},${topY + 4} ` +
    `C${(xL1 - 10).toFixed(1)},${y1.toFixed(1)} ${(xL2 - 10).toFixed(1)},${y2.toFixed(1)} ${(xLB - 6).toFixed(1)},${(botY + 6).toFixed(1)} ` +
    `L${xRB.toFixed(1)},${(botY + 1 + tearGap * 0.4).toFixed(1)} ` +
    `L${xLB.toFixed(1)},${botY.toFixed(1)} Z`;

  // Perforation seam positioned 56% down the ribbon during unspool
  const perfT = 0.56;
  const py = topY + dropLen * perfT;
  const pXL = lerp(leftTop, xLB, perfT) + s1 * 0.42 - s2 * 0.14;
  const pXR = lerp(rightTop, xRB, perfT) + s1 * 0.42 - s2 * 0.14;
  const perfD = `M${pXL.toFixed(1)},${py.toFixed(1)} Q${((pXL + pXR) * 0.5).toFixed(1)},${(py + whipAmp * 0.16).toFixed(1)} ${pXR.toFixed(1)},${(py - 4).toFixed(1)}`;

  const edgeHiD = `M${(rightTop - 2).toFixed(1)},${topY} C${(xR1 - 2).toFixed(1)},${y1.toFixed(1)} ${(xR2 - 2).toFixed(1)},${y2.toFixed(1)} ${(xRB - 2).toFixed(1)},${(botY - 6 + tearGap * 0.4).toFixed(1)}`;

  return { faceD, backD, perfD, edgeHiD };
}

function render(rawP) {
  const p = clamp01(rawP);

  // Bell curve of pull / unspool peak centered at p = 0.48
  const pullBell = Math.sin(clamp01(p / 0.86) * Math.PI);
  const whiplash = Math.pow(pullBell, 0.9);
  const recoilT = smooth(0.68, 1.0, p);

  // Subtle roll radius shrink after sheets are torn off (108 -> 98)
  const radShrink = lerp(1, 0.91, smooth(0.45, 0.95, p));
  const rx = 58 * radShrink;
  const ry = 108 * radShrink;
  const topY = 206 - ry;
  const botY = 206 + ry;

  const barrelD = `M292,${topY.toFixed(1)} L452,${topY.toFixed(1)} A${rx.toFixed(1)},${ry.toFixed(1)} 0 0 1 452,${botY.toFixed(1)} L292,${botY.toFixed(1)} A${rx.toFixed(1)},${ry.toFixed(1)} 0 0 1 292,${topY.toFixed(1)} Z`;
  rollBarrel.setAttribute('d', barrelD);
  rollBarrelQuilt.setAttribute('d', barrelD);
  rollFaceOuter.setAttribute('rx', rx.toFixed(1));
  rollFaceOuter.setAttribute('ry', ry.toFixed(1));
  ringsGroup.setAttribute('transform', `scale(${radShrink.toFixed(3)})`);

  // Spin rotation of roll end face + ply seams moving down barrel
  const spinAngleDeg = p * 540 + whiplash * 140;
  spinGroup.setAttribute('transform', `rotate(${(spinAngleDeg % 360).toFixed(1)})`);

  const plys = plyLines.children;
  for (let i = 0; i < plys.length; i++) {
    const u = (i / plys.length + p * 3.1) % 1;
    const py = topY + 14 + u * (ry * 2 - 28);
    plys[i].setAttribute('y1', py.toFixed(1));
    plys[i].setAttribute('y2', py.toFixed(1));
    plys[i].setAttribute('x1', (288 + (1 - Math.sin(u * Math.PI)) * 16).toFixed(1));
    plys[i].setAttribute('x2', (418 + Math.sin(u * Math.PI) * 14).toFixed(1));
    plys[i].setAttribute('opacity', (Math.sin(u * Math.PI) * 0.52).toFixed(2));
  }

  // Chrome spring arm swings outward under pull, then snaps tightly back with tiny spring settle
  const armFlexDeg = whiplash * 30 - Math.sin(recoilT * Math.PI) * 2.5;
  armPivot.setAttribute('transform', `translate(322, 526) rotate(${armFlexDeg.toFixed(2)})`);
  springCoilsGroup.setAttribute('transform', `rotate(${(armFlexDeg * 3.8).toFixed(1)})`);

  // Fast-spin arcs fade up around p = 0.25..0.72
  const spinVis = smooth(0.18, 0.40, p) * (1 - smooth(0.68, 0.85, p));
  spinArcs.setAttribute('opacity', (spinVis * 0.78).toFixed(3));
  spinArcs.setAttribute('transform', `translate(452, 206) rotate(${(p * 180).toFixed(1)})`);

  // Paper ribbon unspools in dramatic whiplash S-curve, then retracts cleanly after tear
  let dropLen;
  let whipAmp;
  let curlX;
  let tearGap = 0;

  if (p < 0.72) {
    const u = smooth(0.0, 0.52, p);
    const snap = smooth(0.52, 0.72, p);
    dropLen = lerp(108, 232, u) - snap * 96;
    whipAmp = lerp(8, 132, whiplash);
    curlX = lerp(0, 74, u) - snap * 60;
    tearGap = smooth(0.45, 0.66, p) * 18;
  } else {
    // Recoil phase: short crisp lead tab winds tight back below chrome brake lip
    const r = smooth(0.72, 1.0, p);
    dropLen = lerp(142, 76, r);
    whipAmp = lerp(34, 4, r);
    curlX = lerp(12, -2, r);
  }

  const { faceD, backD, perfD, edgeHiD } = buildRibbonPaths(dropLen, whipAmp, curlX, tearGap);
  ribbonBack.setAttribute('d', backD);
  ribbonFace.setAttribute('d', faceD);
  ribbonQuilt.setAttribute('d', faceD);
  ribbonPerf.setAttribute('d', perfD);
  ribbonPerf.setAttribute('opacity', p < 0.76 ? '0.85' : '0.45');
  ribbonEdgeHi.setAttribute('d', edgeHiD);

  whiplashGuide.setAttribute('opacity', (spinVis * 0.92).toFixed(3));

  // Torn sheet glides softly down to rest on sunlit marble countertop at p=0.66..1.0
  const sheetVis = smooth(0.64, 0.80, p);
  const sheetSettle = smooth(0.64, 0.96, p);
  const sx = lerp(-24, 0, sheetSettle);
  const sy = lerp(-76, 0, sheetSettle);
  const sRot = lerp(-12, 0, sheetSettle);
  tornSheet.setAttribute('opacity', sheetVis.toFixed(3));
  tornSheet.setAttribute('transform', `translate(${sx.toFixed(1)}, ${sy.toFixed(1)}) rotate(${sRot.toFixed(1)} 590 572)`);
  tornShadow.setAttribute('opacity', (sheetVis * 0.14).toFixed(3));

  recoilRings.setAttribute('opacity', smooth(0.84, 0.98, p).toFixed(3));

  // Readouts
  const rpm = Math.round(spinVis * 310);
  const dropCm = (dropLen * 0.105).toFixed(0);
  const springN = (0.4 + whiplash * 5.8).toFixed(1);

  mArm.textContent = `${armFlexDeg.toFixed(1)}°`;
  mSpin.textContent = `${rpm} rpm`;
  mDrop.textContent = `${dropCm} cm`;
  mSpring.textContent = `${springN} N`;
  phasePct.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  railFill.style.width = `${(p * 100).toFixed(1)}%`;

  let phaseIdx = 0;
  let label = 'Seated & Held';
  if (p >= 0.24 && p < 0.72) {
    phaseIdx = 1;
    label = 'Whiplash Unspool';
  } else if (p >= 0.72) {
    phaseIdx = 2;
    label = 'Torn & Recoiled';
  }
  phaseName.textContent = label;
  stepEls.forEach((s, i) => s.classList.toggle('active', i === phaseIdx));
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(0.5);
} else {
  render(0);
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
