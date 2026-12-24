import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

// Generate crisp involute-profile cast spur gear geometry
function buildGear(group, { teeth, pitchR, spokes, fill, hubFill, holeR, strokeColor }) {
  const m = (2 * pitchR) / teeth;
  const outerR = pitchR + 0.92 * m;
  const rootR = pitchR - 1.15 * m;
  const step = (Math.PI * 2) / teeth;
  let d = '';

  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const t0 = a - step * 0.34;
    const t1 = a - step * 0.21;
    const t2 = a + step * 0.21;
    const t3 = a + step * 0.34;
    const p = (r, ang) => `${(Math.cos(ang) * r).toFixed(2)},${(Math.sin(ang) * r).toFixed(2)}`;
    d += i === 0 ? `M${p(rootR, t0)}` : `L${p(rootR, t0)}`;
    d += `L${p(outerR, t1)}L${p(outerR, t2)}L${p(rootR, t3)}`;
  }
  d += 'Z';

  el('path', { d, fill, stroke: strokeColor, 'stroke-width': 1.2, 'stroke-linejoin': 'round' }, group);

  // Recessed face ring
  const rimInner = rootR - 8;
  el('circle', { r: rimInner, fill: '#191d22', stroke: strokeColor, 'stroke-width': 1 }, group);

  // Spoke cutouts
  const spokeOuter = rimInner - 4;
  const spokeInner = holeR + 14;
  if (spokes > 0 && spokeOuter > spokeInner + 6) {
    const spStep = (Math.PI * 2) / spokes;
    for (let i = 0; i < spokes; i++) {
      const a0 = i * spStep + 0.16;
      const a1 = (i + 1) * spStep - 0.16;
      const sx0 = Math.cos(a0) * spokeInner;
      const sy0 = Math.sin(a0) * spokeInner;
      const ox0 = Math.cos(a0) * spokeOuter;
      const oy0 = Math.sin(a0) * spokeOuter;
      const ox1 = Math.cos(a1) * spokeOuter;
      const oy1 = Math.sin(a1) * spokeOuter;
      const sx1 = Math.cos(a1) * spokeInner;
      const sy1 = Math.sin(a1) * spokeInner;
      const sd = `M${sx0.toFixed(1)},${sy0.toFixed(1)}L${ox0.toFixed(1)},${oy0.toFixed(1)}A${spokeOuter.toFixed(1)},${spokeOuter.toFixed(1)} 0 0 1 ${ox1.toFixed(1)},${oy1.toFixed(1)}L${sx1.toFixed(1)},${sy1.toFixed(1)}A${spokeInner.toFixed(1)},${spokeInner.toFixed(1)} 0 0 0 ${sx0.toFixed(1)},${sy0.toFixed(1)}Z`;
      el('path', { d: sd, fill: '#111418', stroke: '#3a4149', 'stroke-width': 1 }, group);
    }
    // Cast rim highlight notch to make rotation instantly readable
    el('circle', { cx: (rimInner + spokeOuter) * 0.52, cy: 0, r: 3.4, fill: '#d4a857', opacity: 0.85 }, group);
  }

  // Center hub & shaft keyway
  el('circle', { r: holeR + 10, fill: hubFill, stroke: strokeColor, 'stroke-width': 1.2 }, group);
  el('circle', { r: holeR, fill: '#1d2126', stroke: '#8c949e', 'stroke-width': 0.9 }, group);
  el('rect', { x: -3, y: -holeR - 2, width: 6, height: 5, fill: '#d4a857', rx: 0.8 }, group);
}

// Module = 8, exact center-to-center pitch tangency:
// Main gear: Z1 = 22, R1 = 88 -> center (384, 368)
// Upper gear: Z2 = 14, R2 = 56 -> distance = 88 + 56 = 144 -> center (384, 224)
// Pinion gear: Z3 = 10? Wait Z3 = 8.5? Use M = 6.8 => Z1=24 (81.6), Z2=16 (54.4)
// Let's keep clean integer module matching SVG positions:
// dist(Main, Upper) = 368 - 224 = 144. 144 / (18 + 12) = 4.8 => m = 9.6 -> R1=86.4, R2=57.6
// dist(Main, Pinion) = 384 - 262 = 122. Actually reposition pinion cleanly at 384 - (86.4 + 38.4) = 259.2 (Z3=8 -> too few),
// so use m = 8 -> R1=88 (22T), R2=56 (14T), R3=40 (10T): dist12=144, dist13=128 (pinion at 256).
const gearMainGroup = document.getElementById('gear-main-group');
const gearUpperGroup = document.getElementById('gear-upper-group');
const gearPinionGroup = document.getElementById('gear-pinion-group');

gearPinionGroup.setAttribute('transform', 'translate(256, 368)');
document.getElementById('crank-group').setAttribute('transform', 'translate(256, 368) rotate(-140)');

buildGear(gearMainGroup, {
  teeth: 22,
  pitchR: 88,
  spokes: 5,
  fill: 'url(#gear-metal)',
  hubFill: 'url(#gear-brass)',
  holeR: 10,
  strokeColor: '#1f2328',
});

buildGear(gearUpperGroup, {
  teeth: 14,
  pitchR: 56,
  spokes: 4,
  fill: 'url(#gear-metal)',
  hubFill: 'url(#gear-brass)',
  holeR: 9,
  strokeColor: '#1f2328',
});

buildGear(gearPinionGroup, {
  teeth: 10,
  pitchR: 40,
  spokes: 0,
  fill: 'url(#gear-brass)',
  hubFill: '#2f353d',
  holeR: 11,
  strokeColor: '#5c4116',
});

// Build horizontal turning ribs inside roller window
const dieRibs = document.getElementById('die-ribs');
const anvilRibs = document.getElementById('anvil-ribs');
for (let i = 0; i < 6; i++) {
  el('line', { x1: 6, x2: 112, y1: 0, y2: 0, stroke: '#5a3d12', 'stroke-width': 2 }, dieRibs);
  el('line', { x1: 6, x2: 112, y1: 0, y2: 0, stroke: '#252a30', 'stroke-width': 2 }, anvilRibs);
}

// DOM handles
const crankGroup = document.getElementById('crank-group');
const crankKnob = document.getElementById('crank-knob');
const crankArc = document.getElementById('crank-arc');
const coinFeed = document.getElementById('coin-feed');
const coinInNip = document.getElementById('coin-in-nip');
const coinNipBody = document.getElementById('coin-nip-body');
const coinNipRim = document.getElementById('coin-nip-rim');
const coinExit = document.getElementById('coin-exit');
const coinExitGlint = document.getElementById('coin-exit-glint');
const exitCallout = document.getElementById('exit-callout');
const nipGlow = document.getElementById('nip-glow');
const stressSparks = document.getElementById('stress-sparks');

const mAngle = document.getElementById('m-angle');
const mForce = document.getElementById('m-force');
const mAxis = document.getElementById('m-axis');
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

function arcPath(cx, cy, r, startDeg, endDeg) {
  const toRad = (d) => ((d + 90) * Math.PI) / 180; // crank arm points along +Y at rot=0
  const s = toRad(startDeg);
  const e = toRad(endDeg);
  const sx = cx + Math.cos(s) * r;
  const sy = cy + Math.sin(s) * r;
  const ex = cx + Math.cos(e) * r;
  const ey = cy + Math.sin(e) * r;
  const sweep = endDeg >= startDeg ? 1 : 0;
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M${sx.toFixed(1)},${sy.toFixed(1)} A${r},${r} 0 ${large} ${sweep} ${ex.toFixed(1)},${ey.toFixed(1)}`;
}

// Base angular phase alignment so gear teeth interleave nicely at t=0
const BASE_MAIN = 0;
const BASE_UPPER = 180 / 14; // half-tooth offset for meshing at vertical contact
const BASE_PINION = 180 / 10;

function render(rawP) {
  const p = clamp01(rawP);

  // Crank sweeps visibly from -140 deg (up-left 10:30) through +10 deg (right-down 5:30) to +165 deg (left-down 8:30)
  const crankDeg = lerp(-140, 165, p);
  const deltaDeg = crankDeg - -140; // 0 -> 305

  // Exact tooth-ratio rotations:
  // Pinion (10T) drives Main (22T), Main drives Upper (14T)
  const pinionDeg = BASE_PINION + deltaDeg;
  const mainDeg = BASE_MAIN - deltaDeg * (10 / 22);
  const upperDeg = BASE_UPPER + deltaDeg * (10 / 14);

  gearPinionGroup.setAttribute('transform', `translate(256, 368) rotate(${pinionDeg.toFixed(2)})`);
  gearMainGroup.setAttribute('transform', `translate(384, 368) rotate(${mainDeg.toFixed(2)})`);
  gearUpperGroup.setAttribute('transform', `translate(384, 224) rotate(${upperDeg.toFixed(2)})`);

  crankGroup.setAttribute('transform', `translate(256, 368) rotate(${crankDeg.toFixed(2)})`);
  // Counter-rotate wooden handle so highlight stays top-left
  crankKnob.setAttribute('transform', `translate(0, 124) rotate(${(-crankDeg).toFixed(2)})`);

  // Subtle swept crank arc during active pull
  const arcFade = smooth(0.08, 0.25, p) * (1 - smooth(0.84, 0.98, p));
  if (arcFade > 0.01) {
    crankArc.setAttribute('d', arcPath(256, 368, 124, Math.max(-140, crankDeg - 135), crankDeg));
    crankArc.setAttribute('opacity', (arcFade * 0.72).toFixed(3));
  } else {
    crankArc.setAttribute('opacity', '0');
  }

  // Roller turning ribs cycle smoothly across roller face height (0..62)
  const dieChildren = dieRibs.children;
  const anvilChildren = anvilRibs.children;
  for (let i = 0; i < dieChildren.length; i++) {
    const phaseU = ((i / dieChildren.length) + p * 2.2) % 1;
    const yU = 6 + phaseU * 50;
    dieChildren[i].setAttribute('y1', yU.toFixed(1));
    dieChildren[i].setAttribute('y2', yU.toFixed(1));
    dieChildren[i].setAttribute('opacity', Math.sin(phaseU * Math.PI).toFixed(2));

    const phaseA = ((i / anvilChildren.length) - p * 1.4 + 4) % 1;
    const yA = 6 + phaseA * 50;
    anvilChildren[i].setAttribute('y1', yA.toFixed(1));
    anvilChildren[i].setAttribute('y2', yA.toFixed(1));
    anvilChildren[i].setAttribute('opacity', Math.sin(phaseA * Math.PI).toFixed(2));
  }

  // 1) Feed coin slides from upper right rail (696, 126) down to chamber mouth (558, 250)
  const feedT = smooth(0.0, 0.34, p);
  const feedVis = 1 - smooth(0.30, 0.38, p);
  const fx = lerp(696, 540, feedT);
  const fy = lerp(126, 260, feedT);
  coinFeed.setAttribute('transform', `translate(${fx.toFixed(1)}, ${fy.toFixed(1)}) rotate(${(feedT * 110).toFixed(1)})`);
  coinFeed.setAttribute('opacity', feedVis.toFixed(3));

  // 2) Coin in roller nip: enters round at p=0.30, crushes into elongated glowing oval through p=0.68
  const nipIn = smooth(0.28, 0.38, p);
  const nipOut = 1 - smooth(0.68, 0.78, p);
  const nipVis = nipIn * nipOut;
  const crush = smooth(0.34, 0.66, p);

  const rxNip = lerp(18, 38, crush);
  const ryNip = lerp(18, 12.5, crush);
  const cyNip = lerp(294, 326, smooth(0.30, 0.70, p));

  coinInNip.setAttribute('opacity', nipVis.toFixed(3));
  coinNipBody.setAttribute('cx', '519');
  coinNipBody.setAttribute('cy', cyNip.toFixed(1));
  coinNipBody.setAttribute('rx', rxNip.toFixed(1));
  coinNipBody.setAttribute('ry', ryNip.toFixed(1));
  coinNipRim.setAttribute('cx', '519');
  coinNipRim.setAttribute('cy', cyNip.toFixed(1));
  coinNipRim.setAttribute('rx', (rxNip * 0.78).toFixed(1));
  coinNipRim.setAttribute('ry', (ryNip * 0.72).toFixed(1));

  // Nip heat & pressure spark lines peak sharply around p = 0.50
  const heat = Math.sin(clamp01((p - 0.30) / 0.42) * Math.PI);
  nipGlow.setAttribute('opacity', (heat * 0.92).toFixed(3));
  stressSparks.setAttribute('opacity', (heat * 0.95).toFixed(3));

  // 3) Exit embossed elongated coin: emerges from chute and settles prominently tilted in collector tray
  const exitT = smooth(0.66, 0.90, p);
  const exitVis = smooth(0.64, 0.74, p);
  // Curves gracefully from lower exit mouth (512, 434) down to prominent resting angle (261, 476)
  const ex = lerp(512, 261, exitT);
  const ey = lerp(430, 474, exitT) - Math.sin(exitT * Math.PI) * 34;
  const eScale = lerp(0.46, 1.0, smooth(0.68, 0.94, p));
  const eRot = lerp(28, -9, exitT);

  coinExit.setAttribute(
    'transform',
    `translate(${ex.toFixed(1)}, ${ey.toFixed(1)}) rotate(${eRot.toFixed(1)}) scale(${eScale.toFixed(3)})`,
  );
  coinExit.setAttribute('opacity', exitVis.toFixed(3));

  // Diagonal specular glint sweeps across finished oval coin face at p=0.82..1.00
  const glintT = smooth(0.80, 1.0, p);
  coinExitGlint.setAttribute('x', lerp(-110, 72, glintT).toFixed(1));
  exitCallout.setAttribute('opacity', smooth(0.86, 0.98, p).toFixed(3));

  // Editorial telemetry updates
  const forceVal = heat * 4.8;
  const axisMm = lerp(19.0, 31.4, crush);
  mAngle.textContent = `${Math.round(crankDeg)}°`;
  mForce.textContent = `${forceVal.toFixed(1)} t`;
  mAxis.textContent = `${axisMm.toFixed(1)} mm`;
  phasePct.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  railFill.style.width = `${(p * 100).toFixed(1)}%`;

  let phaseIdx = 0;
  let label = 'Drop Feed Rail';
  if (p >= 0.30 && p < 0.70) {
    phaseIdx = 1;
    label = 'Gear Mesh & Die Crush';
  } else if (p >= 0.70) {
    phaseIdx = 2;
    label = 'Embossed Oval Exit';
  }
  phaseName.textContent = label;
  stepEls.forEach((s, i) => s.classList.toggle('active', i === phaseIdx));
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(0.95);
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
