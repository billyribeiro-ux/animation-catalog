import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const TOTAL_HOLES = 6;
const HOLE_PITCH = 56;
const CRANK_CX = 400;
const CRANK_CY = 148;
const CRANK_R = 26;
const MAX_STROKE = 52; // ram travels 0..52px downward (crank bottom = 2*CRANK_R)
const RAM_BASE_WRIST_Y = 232;

const track = document.getElementById('track');
const flywheelRotor = document.getElementById('flywheel-rotor');
const spinArcs = document.getElementById('spin-arcs');
const eccentricDisc = document.getElementById('eccentric-disc');
const clutchCollar = document.getElementById('clutch-collar');
const clutchBand = document.getElementById('clutch-band');
const clutchLamp = document.getElementById('clutch-status-lamp');
const clutchLever = document.getElementById('clutch-lever');
const ramGroup = document.getElementById('ram-group');
const conRodShadow = document.getElementById('con-rod-shadow');
const conRodBody = document.getElementById('con-rod-body');
const conRodFlute = document.getElementById('con-rod-flute');
const rodTopPin = document.getElementById('rod-top-pin');
const rodBotPin = document.getElementById('rod-bot-pin');
const stripHoles = document.getElementById('strip-holes');
const droppingSlug = document.getElementById('dropping-slug');
const slugDisc = document.getElementById('slug-disc');
const impactBurst = document.getElementById('impact-burst');
const traySlugs = document.getElementById('tray-slugs');

const holeCountEl = document.getElementById('hole-count');
const phaseLabelEl = document.getElementById('phase-label');
const phaseDotEl = document.getElementById('phase-dot');
const clutchLabelEl = document.getElementById('clutch-label');
const crankDegEl = document.getElementById('crank-deg');
const progressFillEl = document.getElementById('progress-fill');

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, v);
  }
  return node;
}

// Pre-build 6 punched holes along the steel strip (hidden until stamped & indexed)
const holeNodes = [];
for (let i = 0; i < TOTAL_HOLES; i++) {
  const g = el('g', { opacity: '0' });
  // Deep oval hole cut cleanly through perspective-flat front silver strip
  const holeShadow = el('rect', {
    x: -14,
    y: 353,
    width: 28,
    height: 19,
    rx: 8,
    fill: '#131d19',
    stroke: '#4e5963',
    'stroke-width': '1.2',
  });
  const boreBevel = el('rect', {
    x: -12,
    y: 354,
    width: 24,
    height: 6,
    rx: 4,
    fill: '#2b3a34',
    opacity: '0.6',
  });
  const bottomEdge = el('path', {
    d: 'M -12 371 Q 0 374 12 371',
    fill: 'none',
    stroke: '#f2f6f8',
    'stroke-width': '1.2',
    opacity: '0.75',
  });
  g.append(holeShadow, boreBevel, bottomEdge);
  stripHoles.appendChild(g);
  holeNodes.push(g);
}

// Pre-build 6 stacked slug discs inside catch tray
const traySlugNodes = [];
const trayPositions = [
  { x: 372, y: 522 },
  { x: 400, y: 522 },
  { x: 428, y: 522 },
  { x: 386, y: 513 },
  { x: 414, y: 513 },
  { x: 400, y: 504 },
];
for (let i = 0; i < TOTAL_HOLES; i++) {
  const pos = trayPositions[i];
  const g = el('g', {
    transform: `translate(${pos.x}, ${pos.y})`,
    opacity: '0',
  });
  g.append(
    el('rect', {
      x: -12,
      y: -3,
      width: 24,
      height: 8,
      rx: 2,
      fill: 'url(#slugGrad)',
      stroke: '#2e3840',
      'stroke-width': '1',
    }),
    el('ellipse', {
      cx: 0,
      cy: -3,
      rx: 12,
      ry: 3,
      fill: '#edf2f5',
      stroke: '#4e5a64',
      'stroke-width': '0.9',
    })
  );
  traySlugs.appendChild(g);
  traySlugNodes.push(g);
}

function clamp(v, lo = 0, hi = 1) {
  return Math.min(hi, Math.max(lo, v));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function setLine(line, x1, y1, x2, y2) {
  line.setAttribute('x1', x1.toFixed(2));
  line.setAttribute('y1', y1.toFixed(2));
  line.setAttribute('x2', x2.toFixed(2));
  line.setAttribute('y2', y2.toFixed(2));
}

/**
 * Choreography across scroll progress p in [0..1]:
 *   0.00        : Ram at top (TDC, crank 0°), flywheel spinning, clutch open, strip completely blank (00 holes).
 *   0.00 - 0.50 : Clutch engages, eccentric rotates to 180°, ram drives down to BDC exactly at p = 0.50.
 *                 At p = 0.50, hole #1 is punched and a steel slug drops prominently into the chute.
 *   0.50 - 1.00 : Ram returns up while press cycles through rapid indexing strokes; strip advances forward
 *                 leaving a neat horizontal row of 6 punched holes across the silver strip and 6 slugs in the tray.
 */
function render(p) {
  const progress = clamp(p);

  // Flywheel spins continuously (non-multiple of 60° so spokes shift distinctly in every stop)
  const flywheelAngle = progress * 932;
  flywheelRotor.setAttribute('transform', `rotate(${flywheelAngle.toFixed(1)})`);
  const spinArcOpacity = progress < 0.25 ? 0.95 : progress > 0.88 ? 0.45 : 0.72;
  spinArcs.setAttribute('opacity', spinArcOpacity.toFixed(2));
  spinArcs.setAttribute('transform', `rotate(${(progress * 240).toFixed(1)})`);

  // Crankshaft angle:
  // 0.0 -> 0.5 maps smoothly 0° -> 180° (bottom dead center right at preview-1!)
  // 0.5 -> 1.0 maps 180° -> 360° (back at TDC with row indexed forward)
  const crankDeg = progress <= 0.5
    ? (progress / 0.5) * 180
    : 180 + ((progress - 0.5) / 0.5) * 180;
  const rad = (crankDeg * Math.PI) / 180;

  eccentricDisc.setAttribute('transform', `rotate(${crankDeg.toFixed(2)})`);

  // Exact eccentric crank pin coordinates
  const pinX = CRANK_CX + Math.sin(rad) * CRANK_R;
  const pinY = CRANK_CY - Math.cos(rad) * CRANK_R;

  // Vertical ram displacement driven by cosine of eccentric angle
  const ramDrop = ((1 - Math.cos(rad)) / 2) * MAX_STROKE;
  const wristY = RAM_BASE_WRIST_Y + ramDrop;

  ramGroup.setAttribute('transform', `translate(0, ${ramDrop.toFixed(2)})`);

  setLine(conRodShadow, pinX, pinY, CRANK_CX, wristY);
  setLine(conRodBody, pinX, pinY, CRANK_CX, wristY);
  const fluteInset = 0.2;
  setLine(
    conRodFlute,
    pinX + (CRANK_CX - pinX) * fluteInset,
    pinY + (wristY - pinY) * fluteInset,
    CRANK_CX + (pinX - CRANK_CX) * fluteInset,
    wristY + (pinY - wristY) * fluteInset
  );
  rodTopPin.setAttribute('cx', pinX.toFixed(2));
  rodTopPin.setAttribute('cy', pinY.toFixed(2));
  rodBotPin.setAttribute('cy', wristY.toFixed(2));

  // Clutch engagement state (engaged during active stroke, open at start and resting park)
  const engaged = progress > 0.08 && progress < 0.86;
  const clutchShift = engaged ? -18 : 0;
  clutchCollar.setAttribute('transform', `translate(${clutchShift}, 0)`);
  clutchBand.setAttribute('fill', engaged ? '#d44b2c' : '#8b96a0');
  clutchLamp.setAttribute('fill', engaged ? '#ff6944' : '#6b7770');
  clutchLever.setAttribute('stroke', engaged ? '#e86a46' : '#c99640');

  // Punch hole & dropping slug logic:
  // At p = 0.00 -> 0 holes (completely blank strip)
  // At p = 0.50 -> 1 hole punched at die center, bright slug actively dropping down chute!
  // At p = 1.00 -> 6 neat evenly-spaced holes arrayed across the silver strip!
  let punchedCount = 0;
  if (progress >= 0.44 && progress < 0.58) {
    punchedCount = 1;
  } else if (progress >= 0.58) {
    const idxT = clamp((progress - 0.58) / 0.36);
    punchedCount = Math.min(TOTAL_HOLES, 1 + Math.round(idxT * (TOTAL_HOLES - 1)));
  }

  // Position holes: feed strip cleanly forward (left-to-right) so by p = 1.0
  // all 6 holes sit neatly centered and unobstructed across the wide silver strip.
  const indexShift = clamp((progress - 0.55) / 0.42);
  const easedShift = easeOutCubic(indexShift);
  const rowCenterX = 400;
  // First hole forms at x = 400; as the strip indexes, holes march outward along the right & left flanks
  const finalLeftX = 258; // 6 holes at pitch 56 -> 258, 314, 370, 426, 482, 538 (well balanced across strip!)
  for (let i = 0; i < TOTAL_HOLES; i++) {
    const visible = i < punchedCount;
    const node = holeNodes[i];
    if (!visible) {
      node.setAttribute('opacity', '0');
    } else {
      node.setAttribute('opacity', '1');
      let hx;
      if (progress < 0.58) {
        hx = rowCenterX;
      } else {
        const targetX = finalLeftX + i * HOLE_PITCH;
        // Slide smoothly outward from punch center as strip indexes forward
        const spreadT = clamp((progress - 0.58) / 0.38);
        const startX = rowCenterX - (punchedCount - 1 - i) * (HOLE_PITCH * spreadT);
        hx = startX * (1 - easedShift) + targetX * easedShift;
      }
      node.setAttribute('transform', `translate(${hx.toFixed(1)}, 0)`);
    }
  }

  // Dropping slug visible right through bottom-of-stroke (vivid at p = 0.50!)
  if (progress >= 0.42 && progress <= 0.66) {
    const dropT = clamp((progress - 0.42) / 0.24);
    const slugOpacity = dropT < 0.15 ? dropT / 0.15 : dropT > 0.85 ? (1 - dropT) / 0.15 : 1;
    // At p = 0.50, dropT = 0.333 -> slug sits crisply mid-chute at y ≈ 446!
    const slugY = 404 + Math.pow(dropT, 1.05) * 108;
    droppingSlug.setAttribute('opacity', slugOpacity.toFixed(2));
    slugDisc.setAttribute('transform', `translate(400, ${slugY.toFixed(1)}) rotate(${((dropT - 0.33) * 14).toFixed(1)})`);
  } else {
    droppingSlug.setAttribute('opacity', '0');
  }

  // Crisp shear ring burst around BDC (p ~ 0.44..0.56)
  if (progress >= 0.44 && progress <= 0.56) {
    const bT = 1 - Math.abs(progress - 0.5) / 0.06;
    impactBurst.setAttribute('opacity', clamp(bT * 1.1).toFixed(2));
    const scale = 0.9 + (1 - bT) * 0.35;
    impactBurst.setAttribute('transform', `translate(400, 368) scale(${scale.toFixed(2)})`);
  } else {
    impactBurst.setAttribute('opacity', '0');
  }

  // Slugs accumulated in brass catch tray
  const trayCount = progress < 0.62 ? 0 : Math.min(TOTAL_HOLES, punchedCount);
  for (let i = 0; i < TOTAL_HOLES; i++) {
    traySlugNodes[i].setAttribute('opacity', i < trayCount ? '1' : '0');
  }

  // Update counter HUD
  holeCountEl.textContent = String(punchedCount).padStart(2, '0');
  crankDegEl.textContent = `${String(Math.round(crankDeg)).padStart(3, '0')}°`;
  progressFillEl.style.width = `${(progress * 100).toFixed(1)}%`;
  clutchLabelEl.textContent = engaged ? 'CLUTCH ENGAGED' : 'CLUTCH OPEN';
  phaseDotEl.classList.toggle('engaged', engaged);

  if (progress < 0.12) {
    phaseLabelEl.textContent = 'IDLE · TOP DEAD';
  } else if (progress < 0.44) {
    phaseLabelEl.textContent = 'DESCENDING';
  } else if (progress <= 0.56) {
    phaseLabelEl.textContent = 'BOTTOM DEAD · SHEAR';
  } else if (progress < 0.92) {
    phaseLabelEl.textContent = 'STRIP INDEXING';
  } else {
    phaseLabelEl.textContent = 'INDEXED · COMPLETE';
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
