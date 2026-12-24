import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const SCORE_X = 680;
const PANE_TOP = 88;
const PANE_BOT = 402;
const PANE_EDGE_BOT = 418;
const OFFCUT_SHIFT_X = 82;
const OFFCUT_SHIFT_Y = 12;
const OFFCUT_TILT_DEG = 8.8;

const track = document.getElementById('track');
const paneRight = document.getElementById('pane-right');
const rightShadow = document.getElementById('right-shadow');
const leftCutEdge = document.getElementById('left-cut-edge');
const rightCutEdge = document.getElementById('right-cut-edge');
const leftEdgeGleam = document.getElementById('left-edge-gleam');
const rightEdgeGleam = document.getElementById('right-edge-gleam');
const straightedge = document.getElementById('straightedge');
const scoreLine = document.getElementById('score-line');
const scoreEtchDark = document.getElementById('score-etch-dark');
const scoreSpecks = document.getElementById('score-specks');
const scoreAxisCue = document.getElementById('score-axis-cue');
const tapRipples = document.getElementById('tap-ripples');
const crackFissure = document.getElementById('crack-fissure');
const crackGlowPath = document.getElementById('crack-glow-path');
const crackCorePath = document.getElementById('crack-core-path');
const crackTip = document.getElementById('crack-tip');
const snapCallout = document.getElementById('snap-callout');
const cutterTool = document.getElementById('cutter-tool');
const cutterBody = document.getElementById('cutter-body');
const wheelSpark = document.getElementById('wheel-spark');
const benchRulerTicks = document.getElementById('bench-ruler-ticks');
const straightedgeTicks = document.getElementById('straightedge-ticks');

const chipStageEl = document.getElementById('chip-stage');
const chipSubEl = document.getElementById('chip-sub');
const chipDotEl = document.getElementById('chip-dot');

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, v);
  }
  return node;
}

// Build subtle workbench graduation ticks along bottom baseline
for (let x = 132; x <= 1032; x += 22.5) {
  const major = Math.abs((x - 132) % 90) < 1;
  benchRulerTicks.appendChild(
    el('line', {
      x1: x.toFixed(1),
      y1: 444,
      x2: x.toFixed(1),
      y2: major ? 458 : 451,
      opacity: major ? '0.9' : '0.45',
    })
  );
}

// Build graduation ticks along the steel straightedge
for (let y = 80; y <= 416; y += 14) {
  const major = (y - 80) % 56 === 0;
  straightedgeTicks.appendChild(
    el('line', {
      x1: major ? 650 : 655,
      y1: y,
      x2: 661,
      y2: y,
      opacity: major ? '0.85' : '0.45',
    })
  );
}

// Pre-build tiny glass dust specks scattered along fresh score path
const speckNodes = [];
for (let i = 0; i < 24; i++) {
  const frac = (i + 0.5) / 24;
  const sy = PANE_TOP + frac * (PANE_BOT - PANE_TOP);
  const sx = SCORE_X + (((i * 37) % 13) - 6) * 0.9;
  const dot = el('circle', {
    cx: sx.toFixed(1),
    cy: sy.toFixed(1),
    r: (0.9 + (i % 3) * 0.4).toFixed(1),
    fill: i % 2 === 0 ? '#f4ffff' : '#a8eef0',
    opacity: '0',
  });
  scoreSpecks.appendChild(dot);
  speckNodes.push({ node: dot, frac });
}

function clamp(v, lo = 0, hi = 1) {
  return Math.min(hi, Math.max(lo, v));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Scroll choreography p in [0..1]:
 *   0.00        : Stage 01 SCORE — orange cutter poised at top start edge, pane intact, tiny glint.
 *   0.00 - 0.34 : Cutter scores straight down along the steel straightedge, leaving frosted line & specks.
 *   0.34 - 0.68 : Stage 02 RUN — cutter taps beneath the bottom start edge with its brass ball,
 *                 launching a luminous cyan-white crack running up through the pane.
 *                 At p = 0.50: crack sits right at ~52% halfway across the pane!
 *   0.68 - 1.00 : Stage 03 SNAP — crack completes end-to-end, straightedge clears aside,
 *                 right offcut parts & leans aside revealing thick gleaming green-blue cut edges on both halves.
 */
function render(p) {
  const progress = clamp(p);

  // 1. Score line progress (drawn top->bottom from 0.00 to 0.34)
  const scoreT = clamp(progress / 0.34);
  const scoreEndY = lerp(PANE_TOP + 6, PANE_BOT, scoreT);
  scoreLine.setAttribute('y2', scoreEndY.toFixed(1));
  scoreEtchDark.setAttribute('y2', scoreEndY.toFixed(1));

  // Hide score line once pane snaps apart cleanly (edges take over)
  const scoreFade = progress > 0.72 ? clamp(1 - (progress - 0.72) / 0.1) : 1;
  scoreLine.setAttribute('opacity', (scoreFade * 0.95).toFixed(2));
  scoreEtchDark.setAttribute('opacity', (scoreFade * 0.65).toFixed(2));

  // Specks appear behind the scoring wheel and fade as sheet parts
  for (const s of speckNodes) {
    const on = s.frac <= scoreT ? scoreFade * 0.75 : 0;
    s.node.setAttribute('opacity', on.toFixed(2));
  }

  // 2. Crack propagation (0.34 -> 0.70; at p = 0.50 exactly halfway across pane!)
  const crackT = clamp((progress - 0.32) / 0.38);
  const crackVisible = progress >= 0.32 && progress < 0.78;
  if (crackVisible) {
    const fadeOut = progress > 0.70 ? clamp(1 - (progress - 0.70) / 0.08) : 1;
    crackFissure.setAttribute('opacity', fadeOut.toFixed(2));
    // Run crack from bottom edge (y=416) up toward top edge (y=88)
    const tipY = lerp(PANE_EDGE_BOT, PANE_TOP, crackT);
    // Tiny organic crystalline zig-zag inside the straight score plane
    const midY1 = tipY + (PANE_EDGE_BOT - tipY) * 0.33;
    const midY2 = tipY + (PANE_EDGE_BOT - tipY) * 0.66;
    const d = `M ${SCORE_X} ${PANE_EDGE_BOT} L ${SCORE_X + 0.8} ${midY2.toFixed(1)} L ${SCORE_X - 0.9} ${midY1.toFixed(1)} L ${SCORE_X} ${tipY.toFixed(1)}`;
    crackGlowPath.setAttribute('d', d);
    crackCorePath.setAttribute('d', d);
    crackTip.setAttribute('transform', `translate(${SCORE_X}, ${tipY.toFixed(1)})`);
    crackTip.setAttribute('opacity', crackT > 0.02 && crackT < 0.98 ? '1' : '0');
  } else {
    crackFissure.setAttribute('opacity', '0');
  }

  // 3. Acoustic tap ripples beneath the start edge during RUN stage
  if (progress >= 0.32 && progress <= 0.68) {
    const rT = 1 - Math.abs(progress - 0.5) / 0.18;
    const scale = 0.8 + (progress - 0.32) * 1.1;
    tapRipples.setAttribute('opacity', clamp(rT * 1.25).toFixed(2));
    tapRipples.setAttribute('transform', `translate(${SCORE_X}, 406) scale(${scale.toFixed(2)})`);
  } else {
    tapRipples.setAttribute('opacity', '0');
  }

  // 4. Snap parting & offcut leaning aside (0.68 -> 1.00)
  const snapRaw = clamp((progress - 0.68) / 0.32);
  const snapT = easeOutCubic(snapRaw);

  const shiftX = OFFCUT_SHIFT_X * snapT;
  const shiftY = OFFCUT_SHIFT_Y * snapT;
  const tilt = OFFCUT_TILT_DEG * snapT;

  // Pivot right offcut around its bottom-right corner area so it visibly leans aside cleanly
  paneRight.setAttribute(
    'transform',
    `translate(${shiftX.toFixed(1)}, ${shiftY.toFixed(1)}) rotate(${tilt.toFixed(2)}, 960, 408)`
  );
  rightShadow.setAttribute(
    'transform',
    `translate(${(shiftX * 1.05 + 8 * snapT).toFixed(1)}, ${(shiftY + 6 * snapT).toFixed(1)}) rotate(${tilt.toFixed(2)}, 960, 408)`
  );

  // Reveal thick gleaming green-blue interior cut edges on both parted sheets
  leftCutEdge.setAttribute('opacity', snapT.toFixed(2));
  rightCutEdge.setAttribute('opacity', snapT.toFixed(2));
  leftEdgeGleam.setAttribute('opacity', snapT.toFixed(2));
  rightEdgeGleam.setAttribute('opacity', snapT.toFixed(2));
  snapCallout.setAttribute('opacity', clamp((snapT - 0.45) * 1.8).toFixed(2));

  // Slide straightedge gently out of the way when pane snaps so parted gap stays completely unobstructed
  const rulerSlide = -112 * easeInOutCubic(snapRaw);
  straightedge.setAttribute('transform', `translate(${rulerSlide.toFixed(1)}, 0)`);
  scoreAxisCue.setAttribute('opacity', (progress > 0.72 ? Math.max(0, 1 - (progress - 0.72) / 0.14) : 0.85).toFixed(2));

  // 5. Orange glass cutter tool positioning across all 3 stages
  let toolX, toolY, toolRot, sparkOp;
  if (progress <= 0.34) {
    // Scoring downward straight along the steel straightedge; angle rightward clear of SCORE AXIS & copy
    toolX = SCORE_X;
    toolY = lerp(PANE_TOP + 2, PANE_BOT, scoreT);
    toolRot = 36;
    sparkOp = progress < 0.04 ? 0.9 : 0.7;
  } else if (progress <= 0.68) {
    // Positioned cleanly along lower bench apron with its brass tapping ball touching (680, 416)
    // right beneath the start of the bright propagating crack — 100% inside the viewport!
    const enterT = easeOutCubic(clamp((progress - 0.34) / 0.1));
    toolX = lerp(SCORE_X, 824, enterT);
    toolY = lerp(PANE_BOT, 450, enterT);
    toolRot = lerp(36, -77, enterT);
    sparkOp = 0.0;
  } else {
    // Resting neatly on the lower-left grey workbench apron, well clear of 0 MM & the parted glass gap
    const parkT = easeInOutCubic(clamp((progress - 0.68) / 0.25));
    toolX = lerp(824, 346, parkT);
    toolY = lerp(450, 438, parkT);
    toolRot = lerp(-77, -90, parkT);
    sparkOp = 0;
  }

  cutterTool.setAttribute('transform', `translate(${toolX.toFixed(1)}, ${toolY.toFixed(1)})`);
  cutterBody.setAttribute('transform', `rotate(${toolRot.toFixed(1)})`);
  wheelSpark.setAttribute('opacity', sparkOp.toFixed(2));

  // 6. Stage readout chip
  chipDotEl.classList.remove('run', 'snap');
  if (progress < 0.34) {
    chipStageEl.textContent = '01 · SCORE';
    const pct = Math.round(scoreT * 100);
    chipSubEl.textContent = progress <= 0.01 ? 'Wheel at start line' : `Scoring · ${pct}% etched`;
  } else if (progress < 0.70) {
    chipStageEl.textContent = '02 · RUN';
    chipDotEl.classList.add('run');
    chipSubEl.textContent = `Crack run · ${Math.round(crackT * 100)}%`;
  } else {
    chipStageEl.textContent = '03 · SNAP';
    chipDotEl.classList.add('snap');
    chipSubEl.textContent = snapT > 0.9 ? 'Offcut parted clean' : 'Parting along score';
  }
}

render(0);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reducedMotion) {
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    duration: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
} else {
  render(1);
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
