import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const NS = 'http://www.w3.org/2000/svg';
const SCRUB = 0.62;
const GLUE_END = 0.30;
const PLATE_START = 0.24;
const PLATE_END = 0.80;
const FOLDER_START = 0.64;
const FOLDER_END = 1.0;

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function span(p, a, b) {
  return clamp01((p - a) / (b - a));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Generate crisp engraved degree ticks around the armillary dial
(function buildDialTicks() {
  const g = document.getElementById('dial-ticks');
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const major = i % 6 === 0;
    const r1 = major ? 130 : 136;
    const r2 = 144;
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('x1', (190 + Math.cos(a) * r1).toFixed(1));
    line.setAttribute('y1', (170 + Math.sin(a) * r1).toFixed(1));
    line.setAttribute('x2', (190 + Math.cos(a) * r2).toFixed(1));
    line.setAttribute('y2', (170 + Math.sin(a) * r2).toFixed(1));
    line.setAttribute('stroke-width', major ? '1.2' : '0.65');
    g.appendChild(line);
  }
})();

const glueBead = document.getElementById('glue-bead');
const glueShine = document.getElementById('glue-shine');
const glueLen = glueBead.getTotalLength();
glueBead.style.strokeDasharray = `${glueLen}`;
glueShine.style.strokeDasharray = `${glueLen}`;

const brush = document.getElementById('glue-brush');
const folder = document.getElementById('bone-folder');
const plate = document.getElementById('tipped-plate');
const plateShadow = document.getElementById('plate-shadow');
const burnishSeam = document.getElementById('burnish-seam');
const rectoStub = document.getElementById('recto-stub');

const phaseChip = document.getElementById('phase-chip');
const colophonLine = document.getElementById('colophon-line');
const pctLabel = document.getElementById('pct-label');
const progressFill = document.getElementById('progress-fill');

function render(progress) {
  const p = clamp01(progress);

  pctLabel.textContent = `${Math.round(p * 100)}%`;
  progressFill.style.width = `${(p * 100).toFixed(1)}%`;

  if (p < 0.28) {
    phaseChip.textContent = 'I · Open Gutter';
    colophonLine.textContent = 'Adding one perfect page — drawing starch paste along the gutter register.';
  } else if (p < 0.72) {
    phaseChip.textContent = 'II · Plate Laid';
    colophonLine.textContent = 'Adding one perfect page — setting the engraved armillary plate onto its hinge.';
  } else {
    phaseChip.textContent = 'III · Bound Spread';
    colophonLine.textContent = 'Adding one perfect page — bone folder creases the tipped-in joint flat.';
  }

  // 1. Glue bead draws smoothly down the recto gutter edge (always starts 24% drawn at p=0 so story reads immediately)
  const glueRaw = span(p, 0, GLUE_END);
  const glueVis = 0.24 + 0.76 * easeOutCubic(glueRaw);
  const glueCureFade = 1 - span(p, 0.72, 0.94);
  glueBead.style.strokeDashoffset = `${(glueLen * (1 - glueVis)).toFixed(1)}`;
  glueShine.style.strokeDashoffset = `${(glueLen * (1 - glueVis)).toFixed(1)}`;
  glueBead.style.opacity = glueCureFade.toFixed(2);
  glueShine.style.opacity = (glueCureFade * 0.92).toFixed(2);

  // Brush tip tracks the active bottom of the paste bead, then smoothly exits upward-left off the book
  const brushExit = easeInOutCubic(span(p, GLUE_END, GLUE_END + 0.16));
  const brushX = 528 + brushExit * 48;
  const brushY = 52 + glueVis * 452 - brushExit * 620;
  const brushOpacity = 1 - span(p, GLUE_END + 0.04, GLUE_END + 0.16);
  brush.setAttribute('transform', `translate(${brushX.toFixed(1)}, ${brushY.toFixed(1)}) rotate(${(brushExit * 22).toFixed(1)})`);
  brush.setAttribute('opacity', clamp01(brushOpacity).toFixed(2));

  // 2. Tipped-in engraved plate swings down in 3D from its glued gutter hinge
  const plateT = span(p, PLATE_START, PLATE_END);
  const plateEase = easeInOutCubic(plateT);

  if (plateT <= 0.001) {
    plate.style.opacity = '0';
    plateShadow.style.opacity = '0';
    rectoStub.style.opacity = '1';
  } else {
    // At p=0.5 (plateT ≈ 0.46), plate sits dramatically hinged up in 3D casting a crisp dark diagonal shadow!
    const angleDeg = (1 - plateEase) * -68;
    const liftZ = (1 - plateEase) * 58;
    const shiftX = (1 - plateEase) * 14;
    const visOp = clamp01(plateT * 4.2);

    plate.style.opacity = visOp.toFixed(2);
    plate.style.transform = `translate3d(${shiftX.toFixed(1)}px, 0, ${liftZ.toFixed(1)}px) rotateY(${angleDeg.toFixed(2)}deg)`;

    // Diagonal cast shadow shrinks and fades cleanly into the page as plate lands flat
    const shOp = (1 - plateEase) * 0.92 * visOp;
    plateShadow.style.opacity = shOp.toFixed(2);
    plateShadow.style.transform = `scaleX(${(0.8 + (1 - plateEase) * 0.28).toFixed(3)}) translateX(${((1 - plateEase) * 26).toFixed(1)}px)`;

    // Backing stub hides smoothly underneath the lowered plate
    rectoStub.style.opacity = (1 - clamp01(plateT * 2.2)).toFixed(2);
  }

  // 3. Ivory bone folder enters from upper-right, sweeps down the gutter crease, and rests neatly along lower joint
  const foldT = span(p, FOLDER_START, FOLDER_END);
  if (foldT <= 0.001) {
    folder.setAttribute('opacity', '0');
    burnishSeam.style.opacity = '0';
  } else {
    const enterT = easeOutCubic(span(foldT, 0, 0.34));
    const pressT = easeInOutCubic(span(foldT, 0.28, 1.0));
    const fx = 900 - enterT * 372 + pressT * 6;
    const fy = -90 + enterT * 180 + pressT * 366;
    const fRot = -10 + enterT * 16 + pressT * 22;
    folder.setAttribute('opacity', clamp01(foldT * 4.5).toFixed(2));
    folder.setAttribute('transform', `translate(${fx.toFixed(1)}, ${fy.toFixed(1)}) rotate(${fRot.toFixed(1)})`);

    // Subtle burnished joint crease left behind by the bone folder
    burnishSeam.style.opacity = (easeOutCubic(span(foldT, 0.35, 0.95)) * 0.88).toFixed(2);
  }
}

render(0);

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: prefersReduced ? true : SCRUB,
  },
  onUpdate: () => render(proxy.p),
});

window.addEventListener('resize', () => ScrollTrigger.refresh());
