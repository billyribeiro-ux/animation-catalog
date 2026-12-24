import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const track = document.getElementById('track');
const uvAmbient = document.getElementById('uvAmbient');
const rulerTicks = document.getElementById('rulerTicks');
const rosettes = document.getElementById('rosettes');
const guillocheLines = document.getElementById('guillocheLines');
const uvFibers = document.getElementById('uvFibers');

const beamClipEllipse = document.getElementById('beamClipEllipse');
const groundPool = document.getElementById('groundPool');
const beamPoly = document.getElementById('beamPoly');
const lampHead = document.getElementById('lampHead');
const armStrut = document.getElementById('armStrut');
const armHighlight = document.getElementById('armHighlight');

const stampImpression = document.getElementById('stampImpression');
const stamperTool = document.getElementById('stamperTool');

const hudState = document.getElementById('hudState');
const hudFibers = document.getElementById('hudFibers');
const hudVerdict = document.getElementById('hudVerdict');
const meterFill = document.getElementById('meterFill');

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

// Build subtle ruler ticks along mat bottom
for (let x = 500; x <= 1200; x += 20) {
  const major = x % 100 === 0;
  rulerTicks.appendChild(
    el('line', {
      x1: x,
      y1: major ? 668 : 673,
      x2: x,
      y2: 678,
    })
  );
}

// Corner rosette medallions on banknote
[
  [-264, -108],
  [264, -108],
  [-264, 108],
  [264, 108],
].forEach(([cx, cy]) => {
  rosettes.appendChild(el('circle', { cx, cy, r: 22 }));
  rosettes.appendChild(el('circle', { cx, cy, r: 14, 'stroke-dasharray': '3 3' }));
});

// Subtle guilloché lathe waves across banknote background
for (let i = -2; i <= 2; i++) {
  const y0 = i * 52;
  let d = `M -292 ${y0}`;
  for (let x = -260; x <= 292; x += 36) {
    const wy = y0 + Math.sin(x * 0.045 + i * 0.9) * 14;
    d += ` Q ${(x - 18).toFixed(1)} ${(y0 - Math.sin(x * 0.045 + i * 0.9) * 14).toFixed(1)} ${x.toFixed(1)} ${wy.toFixed(1)}`;
  }
  guillocheLines.appendChild(el('path', { d }));
}

// 26 embedded micro security fibers (deterministic coordinates so zero overlap artifacts)
const fiberColors = ['#3df4ff', '#ff4ed8', '#facc15', '#4ade80', '#c084fc'];
const fiberSeeds = [
  [-260, -68, 18, 14], [-220, 40, -14, 18], [-204, 10, 18, -10], [-156, 86, 20, -16],
  [-142, -96, 15, 22], [-88, -68, -22, 16], [-72, 54, 18, 18], [-44, -110, 24, 12],
  [-38, 102, -18, -14], [-18, -80, 16, 16], [14, 72, 22, -12], [44, -90, -16, 20],
  [68, 28, 22, 14], [92, -32, -20, -16], [108, 92, 18, -12], [128, -56, 16, 18],
  [148, 18, -18, 18], [176, -84, 22, 14], [198, 44, -14, -20], [220, -14, 18, 12],
  [248, 68, -18, 14], [-240, 14, 20, -10], [-102, 18, 16, -18], [26, -24, -16, 18],
  [162, 108, 18, -12], [-174, -122, 18, 14],
];

const fiberMeta = fiberSeeds.map(([x, y, dx, dy], i) => {
  const path = el('path', {
    d: `M ${x} ${y} Q ${x + dx * 0.5} ${y + dy * 0.1 - 6} ${x + dx} ${y + dy}`,
    fill: 'none',
    stroke: fiberColors[i % fiberColors.length],
    'stroke-width': '2.4',
    'stroke-linecap': 'round',
  });
  uvFibers.appendChild(path);
  return { x, y, el: path };
});

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

const KNOBS = {
  scrub: 0.65,
  stampStart: 0.72,
  lampRadiusX: 255,
};

const NOTE_CX = 838;
const NOTE_CY = 412;
const NOTE_RAD = (-3 * Math.PI) / 180;

function worldToNoteLocal(wx, wy) {
  const dx = wx - NOTE_CX;
  const dy = wy - NOTE_CY;
  const c = Math.cos(-NOTE_RAD);
  const s = Math.sin(-NOTE_RAD);
  return {
    x: dx * c - dy * s,
    y: dx * s + dy * c,
  };
}

function render(p) {
  const t = clamp(p, 0, 1);

  // UV lamp trajectory across the banknote:
  // p=0.00 -> approaching upper-left corner, beam barely grazing note edge
  // p=0.50 -> centered directly over security strip & prism crest, blazing full violet cone
  // p=1.00 -> drifted slightly leftward while the emerald verdict stamp settles cleanly on lower-right
  let lampX = 528;
  let lampY = 122;
  let targetX = 510;
  let targetY = 398;
  let beamSpread = 135;

  if (t <= 0.54) {
    const k = smooth(0.0, 0.54, t);
    lampX = lerp(528, 790, k);
    lampY = lerp(112, 162, k);
    targetX = lerp(500, 815, k);
    targetY = lerp(388, 412, k);
    beamSpread = lerp(128, 255, k);
  } else {
    const k = smooth(0.54, 1.0, t);
    lampX = lerp(790, 728, k);
    lampY = lerp(162, 152, k);
    targetX = lerp(815, 742, k);
    targetY = lerp(412, 410, k);
    beamSpread = lerp(255, 228, k);
  }

  // Lamp tilt tracks beam angle naturally
  const dx = targetX - lampX;
  const dy = targetY - lampY;
  const tiltDeg = -(Math.atan2(dx, dy) * 180) / Math.PI * 0.65;

  lampHead.setAttribute('transform', `translate(${lampX.toFixed(1)}, ${lampY.toFixed(1)}) rotate(${tiltDeg.toFixed(2)})`);
  armStrut.setAttribute('x2', (lampX - 1060).toFixed(1));
  armStrut.setAttribute('y2', lampY.toFixed(1));
  armHighlight.setAttribute('x2', (lampX - 1060).toFixed(1));
  armHighlight.setAttribute('y2', lampY.toFixed(1));

  // Beam cone polygon sweeping from lens down across the note surface
  const lensL = lampX - 42;
  const lensR = lampX + 42;
  const lensY = lampY + 14;
  beamPoly.setAttribute(
    'points',
    `${lensL.toFixed(1)},${lensY.toFixed(1)} ${lensR.toFixed(1)},${lensY.toFixed(1)} ${(targetX + beamSpread).toFixed(1)},${(targetY + 165).toFixed(1)} ${(targetX - beamSpread).toFixed(1)},${(targetY + 165).toFixed(1)}`
  );
  const beamIntensity = lerp(0.32, 0.94, smooth(0.06, 0.45, t));
  beamPoly.setAttribute('opacity', beamIntensity.toFixed(3));

  // Cutting mat ambient violet spill
  groundPool.setAttribute('cx', targetX.toFixed(1));
  groundPool.setAttribute('cy', targetY.toFixed(1));
  groundPool.setAttribute('rx', (beamSpread * 1.15).toFixed(1));
  groundPool.setAttribute('ry', (beamSpread * 0.85).toFixed(1));
  groundPool.setAttribute('opacity', lerp(0.18, 0.86, smooth(0.06, 0.45, t)).toFixed(3));

  uvAmbient.style.opacity = lerp(0.12, 0.92, smooth(0.1, 0.5, t)).toFixed(3);
  uvAmbient.style.transform = `translateX(${((targetX - 800) * 0.16).toFixed(1)}px)`;

  // Map UV clip circle cleanly into the rotated banknote's local coordinates
  const local = worldToNoteLocal(targetX, targetY);
  const rx = beamSpread * lerp(0.95, 1.12, smooth(0.1, 0.5, t));
  const ry = beamSpread * 0.82;
  beamClipEllipse.setAttribute('cx', local.x.toFixed(1));
  beamClipEllipse.setAttribute('cy', local.y.toFixed(1));
  beamClipEllipse.setAttribute('rx', rx.toFixed(1));
  beamClipEllipse.setAttribute('ry', ry.toFixed(1));

  // Count how many fibers are currently lit inside the UV beam ellipse
  let litCount = 0;
  for (const f of fiberMeta) {
    const nx = (f.x - local.x) / rx;
    const ny = (f.y - local.y) / ry;
    if (nx * nx + ny * ny <= 1.0) litCount++;
  }

  // Verdict stamp descends & leaves crisp emerald impression at lower-right margin,
  // then parks cleanly beside the right edge of the note so all engraving & serials stay unobstructed
  const stampAppear = smooth(KNOBS.stampStart, 0.86, t);
  const toolVis = smooth(0.68, 0.78, t);
  const toolX = lerp(1024, 1188, smooth(0.84, 1.0, t));
  const toolDropY = lerp(240, 474, smooth(0.68, 0.84, t)) - lerp(0, 14, smooth(0.86, 1.0, t));
  const toolScale = lerp(1.12, 0.94, smooth(0.76, 0.96, t));

  stamperTool.setAttribute('opacity', toolVis.toFixed(3));
  stamperTool.setAttribute(
    'transform',
    `translate(${toolX.toFixed(1)}, ${toolDropY.toFixed(1)}) scale(${toolScale.toFixed(3)})`
  );

  // Stamp ink impression stays crisp & glowing once pressed
  const impScale = lerp(1.16, 1.0, smooth(0.78, 0.92, t));
  stampImpression.setAttribute('opacity', stampAppear.toFixed(3));
  stampImpression.setAttribute(
    'transform',
    `translate(184, 72) rotate(-9) scale(${impScale.toFixed(3)})`
  );

  // HUD readouts
  hudState.textContent = t < 0.22 ? 'Approaching' : t < 0.72 ? 'Fibers Flaring' : 'Verified';
  hudFibers.textContent = `${litCount} / ${fiberMeta.length} fibers lit`;
  hudVerdict.textContent = t > 0.8 ? 'Pass · stamp placed' : t > 0.35 ? 'Strip confirmed' : 'Scan pending';
  meterFill.style.transform = `scaleX(${clamp(0.08 + t * 0.92).toFixed(3)})`;
}

render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduced) {
  window.addEventListener(
    'scroll',
    () => {
      const max = Math.max(1, track.offsetHeight - window.innerHeight);
      render(window.scrollY / max);
    },
    { passive: true }
  );
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: KNOBS.scrub,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
