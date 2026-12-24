import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const BOARD_COUNT = 6;
const SCRUB = 0.6;

const planksLayer = document.getElementById('planksLayer');
const carriageGroup = document.getElementById('carriageGroup');
const logClipRect = document.getElementById('logClipRect');
const freshCutFace = document.getElementById('freshCutFace');
const wheelTop = document.getElementById('wheelTop');
const wheelBot = document.getElementById('wheelBot');
const bandBladeCut = document.getElementById('bandBladeCut');
const kerfGlow = document.getElementById('kerfGlow');
const sawdustPile = document.getElementById('sawdustPile');
const chainLinks = document.getElementById('chainLinks');
const lotTag = document.getElementById('lotTag');

const mBoards = document.getElementById('mBoards');
const mBlade = document.getElementById('mBlade');
const mGrade = document.getElementById('mGrade');
const stageName = document.getElementById('stageName');
const stageDetail = document.getElementById('stageDetail');
const railFill = document.getElementById('railFill');
const ticks = Array.from(document.querySelectorAll('#ticks span'));

const GRADES = [
  { id: 1, grade: 'NO.2', color: '#245a3d', wane: true, grain: '#c98d44' },
  { id: 2, grade: 'NO.1', color: '#b53622', wane: false, grain: '#d99e4e' },
  { id: 3, grade: 'SEL', color: '#b53622', wane: false, grain: '#e3ac5d' },
  { id: 4, grade: 'CLR', color: '#245a3d', wane: false, grain: '#e8b66c' },
  { id: 5, grade: 'NO.1', color: '#b53622', wane: false, grain: '#dba050' },
  { id: 6, grade: 'NO.2', color: '#245a3d', wane: true, grain: '#c98d44' },
];

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

const plankNodes = [];
const stickerNodes = [];

for (let i = 0; i < BOARD_COUNT; i++) {
  const info = GRADES[i];
  const g = el('g', { opacity: '0' }, planksLayer);
  const w = 186;
  const h = 22;

  // Fresh pine board body
  el(
    'rect',
    {
      x: -w / 2,
      y: -h / 2,
      width: w,
      height: h,
      rx: 2,
      fill: info.wane ? '#dfae62' : 'url(#pineFace)',
      stroke: '#6c421e',
      'stroke-width': 1.5,
    },
    g
  );

  // Dark bark wane strip on outer slab boards (#1 and #6)
  if (info.wane) {
    el(
      'rect',
      {
        x: -w / 2,
        y: i === 0 ? -h / 2 : h / 2 - 5,
        width: w,
        height: 5,
        fill: '#4a2e19',
      },
      g
    );
  }

  // Subtle horizontal pine grain lines
  el(
    'line',
    {
      x1: -w / 2 + 12,
      y1: -3,
      x2: w / 2 - 14,
      y2: -2,
      stroke: info.grain,
      'stroke-width': 1,
      opacity: 0.72,
    },
    g
  );
  el(
    'line',
    {
      x1: -w / 2 + 28,
      y1: 4,
      x2: w / 2 - 22,
      y2: 5,
      stroke: info.grain,
      'stroke-width': 0.9,
      opacity: 0.65,
    },
    g
  );

  // Board stencil number
  const num = el(
    'text',
    {
      x: -w / 2 + 14,
      y: 4,
      'font-family': "'Mona Sans Var', sans-serif",
      'font-size': 11,
      'font-weight': 800,
      fill: '#2c1c0f',
    },
    g
  );
  num.textContent = `#${info.id}`;

  // Grade stamp badge (animates landing!)
  const stamp = el('g', { transform: 'translate(38, 0) scale(1)', opacity: '0' }, g);
  el(
    'rect',
    {
      x: -24,
      y: -7.5,
      width: 48,
      height: 15,
      rx: 1.5,
      fill: 'none',
      stroke: info.color,
      'stroke-width': 1.5,
    },
    stamp
  );
  const stampTxt = el(
    'text',
    {
      x: 0,
      y: 3.5,
      'text-anchor': 'middle',
      'font-family': "'Inter Var', sans-serif",
      'font-size': 8.5,
      'font-weight': 800,
      'letter-spacing': '0.08em',
      fill: info.color,
    },
    stamp
  );
  stampTxt.textContent = info.grade;

  // Spacer stickers under upper boards in the finished pile
  if (i > 0) {
    const stL = el(
      'rect',
      {
        x: 1052,
        y: 514 - i * 28,
        width: 14,
        height: 6,
        fill: '#4a311e',
        opacity: '0',
      },
      planksLayer
    );
    const stR = el(
      'rect',
      {
        x: 1194,
        y: 514 - i * 28,
        width: 14,
        height: 6,
        fill: '#4a311e',
        opacity: '0',
      },
      planksLayer
    );
    stickerNodes.push({ stL, stR, index: i });
  }

  plankNodes.push({ g, stamp, index: i });
}

// Deterministic sawdust arcs & sunlit dust motes on 2D canvas
const canvas = document.querySelector('.dust-canvas');
const ctx = canvas.getContext('2d');
let cw = 1280;
let ch = 720;

function seeded(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const DUST_MOTES = Array.from({ length: 68 }, (_, i) => ({
  x: 430 + seeded(i + 1) * 760,
  y: 175 + seeded(i + 101) * 380,
  r: 1.0 + seeded(i + 201) * 2.1,
  driftX: (seeded(i + 301) - 0.5) * 40,
  driftY: -22 - seeded(i + 401) * 34,
  alpha: 0.25 + seeded(i + 501) * 0.5,
}));

const SAWDUST_SPECS = Array.from({ length: 130 }, (_, i) => ({
  phase: seeded(i + 601),
  vx: 38 + seeded(i + 701) * 195,
  vy: -65 + seeded(i + 801) * 95,
  size: 1.4 + seeded(i + 901) * 2.9,
  color: i % 3 === 0 ? '#f7dc9c' : i % 3 === 1 ? '#e2ab57' : '#c78939',
}));

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cw = window.innerWidth;
  ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  canvas.style.width = `${cw}px`;
  canvas.style.height = `${ch}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function toScreen(sx, sy) {
  // Match SVG preserveAspectRatio="xMidYMid meet" for viewBox 1280x720
  const scale = Math.min(cw / 1280, ch / 720);
  const ox = (cw - 1280 * scale) / 2;
  const oy = (ch - 720 * scale) / 2;
  return { x: ox + sx * scale, y: oy + sy * scale, s: scale };
}

function drawDust(p, cutIntensity) {
  ctx.clearRect(0, 0, cw, ch);

  // Floating sunlit dust motes
  for (let i = 0; i < DUST_MOTES.length; i++) {
    const m = DUST_MOTES[i];
    const x = m.x + Math.sin(p * Math.PI * 2 + i) * 14 + m.driftX * p;
    const y = m.y + m.driftY * p * 0.45;
    const pt = toScreen(x, y);
    ctx.fillStyle = `rgba(255, 240, 198, ${(m.alpha * (0.6 + 0.4 * Math.sin(p * 8 + i))).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, m.r * pt.s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dramatic parabolic sawdust spray erupting from kerf during sawing
  if (cutIntensity > 0.02) {
    const originX = 600;
    const originY = 432;
    for (let i = 0; i < SAWDUST_SPECS.length; i++) {
      const sp = SAWDUST_SPECS[i];
      const life = (sp.phase + p * 7.5) % 1;
      const sx = originX + sp.vx * life;
      const sy = originY + sp.vy * life + 260 * life * life;
      if (sy > 565) continue;
      const pt = toScreen(sx, sy);
      const fade = Math.sin(life * Math.PI) * cutIntensity;
      ctx.globalAlpha = Math.max(0, Math.min(1, fade * 0.92));
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, sp.size * 1.3 * pt.s, sp.size * 0.72 * pt.s, life * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function render(progress) {
  const p = clamp(progress);

  // Carriage bucks right during cuts (0.08 -> 0.76), then clears left to home (0.76 -> 0.98)
  let carriageX = 96;
  let logW = 286;
  let cutIntensity = 0;

  if (p < 0.1) {
    // Ready at infeed
    carriageX = lerp(96, 178, easeInOut(p / 0.1));
    logW = 286;
    cutIntensity = 0;
  } else if (p < 0.78) {
    const k = (p - 0.1) / 0.68;
    // Buck oscillation keeps cut face pressed right against the band blade at x=598
    const pass = (k * BOARD_COUNT) % 1;
    const buck = Math.sin(pass * Math.PI) * 8;
    carriageX = lerp(274, 420, k) + buck;
    logW = Math.max(24, 598 - (carriageX + 38));
    cutIntensity = Math.sin(clamp(k, 0, 1) * Math.PI) * 0.85 + 0.25;
  } else {
    const k = (p - 0.78) / 0.22;
    carriageX = lerp(420, 62, easeInOut(k));
    logW = lerp(24, 0, clamp(k * 2.5));
    cutIntensity = lerp(0.25, 0, clamp(k * 3));
  }

  carriageGroup.setAttribute('transform', `translate(${carriageX.toFixed(1)}, 0)`);
  logClipRect.setAttribute('width', Math.max(0, logW).toFixed(1));
  freshCutFace.setAttribute('transform', `translate(${Math.max(0, logW - 12).toFixed(1)}, 0)`);
  freshCutFace.setAttribute('opacity', logW > 6 ? '1' : '0');

  // Spinning bandmill wheels
  const wheelRot = p * 2160;
  wheelTop.setAttribute('transform', `translate(588, 286) rotate(${wheelRot.toFixed(1)})`);
  wheelBot.setAttribute('transform', `translate(588, 508) rotate(${wheelRot.toFixed(1)})`);
  kerfGlow.setAttribute('opacity', clamp(cutIntensity * 0.95).toFixed(2));
  bandBladeCut.setAttribute('stroke', cutIntensity > 0.2 ? '#fff4d4' : '#dde5eb');

  // Sawdust chute cone grows as boards are sawn
  const pileScale = lerp(0.18, 1.0, easeInOut(clamp((p - 0.08) / 0.82)));
  sawdustPile.setAttribute('transform', `translate(600, 600) scale(${pileScale.toFixed(3)}, ${pileScale.toFixed(3)})`);

  // Green chain conveyor marks slide steadily right
  const chainOffset = ((p * 260) % 38).toFixed(1);
  chainLinks.setAttribute('transform', `translate(${chainOffset}, 0)`);

  // Animate each of the 6 numbered planks from blade -> fanned green chain -> stickered stack
  let boardsDone = 0;
  let lastGrade = '—';

  for (let i = 0; i < BOARD_COUNT; i++) {
    const { g, stamp } = plankNodes[i];
    const startCut = 0.08 + i * 0.095;
    const fanEnd = startCut + 0.28;
    const stackEnd = 0.72 + i * 0.042;

    if (p < startCut) {
      g.setAttribute('opacity', '0');
      stamp.setAttribute('opacity', '0');
      continue;
    }

    boardsDone++;
    const info = GRADES[i];
    const stackX = 1130;
    const stackY = 502 - i * 28;

    // Mid-journey fanned positions staggered cleanly with zero overlap
    const fanSlots = [
      { x: 868, y: 444, rot: -4 },
      { x: 842, y: 396, rot: -9 },
      { x: 814, y: 348, rot: -14 },
      { x: 782, y: 300, rot: -6 },
      { x: 750, y: 256, rot: -2 },
      { x: 716, y: 416, rot: -11 },
    ];
    const slot = fanSlots[i];
    const fanX = slot.x;
    const fanY = slot.y;
    const fanRot = slot.rot;

    let x = 610;
    let y = 398;
    let rot = 0;

    if (p < fanEnd) {
      const t = easeInOut((p - startCut) / (fanEnd - startCut));
      x = lerp(612, fanX, t);
      y = lerp(398, fanY, t);
      rot = lerp(-4, fanRot, t);
    } else if (p < stackEnd) {
      const t = easeInOut((p - fanEnd) / (stackEnd - fanEnd));
      x = lerp(fanX, stackX, t);
      y = lerp(fanY, stackY, t);
      rot = lerp(fanRot, 0, t);
    } else {
      x = stackX;
      y = stackY;
      rot = 0;
    }

    g.setAttribute('opacity', clamp((p - startCut) * 14).toFixed(2));
    g.setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${rot.toFixed(1)})`);

    // Grade stamp lands sharply once the plank reaches the green chain
    const stampStart = startCut + 0.14;
    if (p >= stampStart) {
      const st = clamp((p - stampStart) / 0.08);
      const scale = lerp(1.9, 1.0, easeOutBack(st));
      stamp.setAttribute('opacity', clamp(st * 1.4).toFixed(2));
      stamp.setAttribute('transform', `translate(38, 0) scale(${Math.max(0.95, scale).toFixed(3)})`);
      lastGrade = info.grade;
    } else {
      stamp.setAttribute('opacity', '0');
    }
  }

  // Cross-stickers settle cleanly between piled boards
  for (const s of stickerNodes) {
    const showAt = 0.72 + s.index * 0.04;
    const op = clamp((p - showAt) * 16);
    s.stL.setAttribute('opacity', op.toFixed(2));
    s.stR.setAttribute('opacity', op.toFixed(2));
  }

  // Final shipping lot tag appears once pile is complete
  const tagOp = clamp((p - 0.86) / 0.1);
  lotTag.setAttribute('opacity', tagOp.toFixed(2));
  lotTag.setAttribute('transform', `translate(1130, ${lerp(340, 326, easeOutBack(tagOp)).toFixed(1)})`);

  // Telemetry & editorial copy state
  mBoards.textContent = `${boardsDone} / ${BOARD_COUNT}`;
  mBlade.textContent = cutIntensity > 0.25 ? '9,200 FPM' : p > 0.85 ? 'PARKED' : 'IDLE';
  mGrade.textContent = lastGrade;
  railFill.style.transform = `scaleX(${p.toFixed(4)})`;

  let phaseIdx = 0;
  if (p < 0.22) {
    phaseIdx = 0;
    stageName.textContent = '01 · Indexed at the kerf';
    stageDetail.textContent = 'Pneumatic dogs clamp the rough-bark fir ahead of the vertical band blade.';
  } else if (p < 0.52) {
    phaseIdx = 1;
    stageName.textContent = '02 · Headrig breakdown';
    stageDetail.textContent = 'The carriage bucks past the blade; sawdust arcs down into the concrete chute.';
  } else if (p < 0.82) {
    phaseIdx = 2;
    stageName.textContent = '03 · Green chain & grading';
    stageDetail.textContent = 'Numbered fresh pine planks fan rightward as red and green grade stamps land.';
  } else {
    phaseIdx = 3;
    stageName.textContent = '04 · Stickered drying pile';
    stageDetail.textContent = 'Six graded boards rest between cross-stickers; the empty carriage returns home.';
  }
  ticks.forEach((t, idx) => t.classList.toggle('active', idx === phaseIdx));

  drawDust(p, cutIntensity);
}

resizeCanvas();
window.addEventListener('resize', () => {
  resizeCanvas();
  render(state.p);
});

const state = { p: 0 };
render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(1);
} else {
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
  tl.to(state, {
    p: 1,
    duration: 1,
    ease: 'none',
    onUpdate: () => render(state.p),
  });
}
