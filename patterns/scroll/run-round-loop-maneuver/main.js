import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = document.getElementById('plan');

// Core geometric constants (single source of truth)
const MAIN_Y = 282;
const LOOP_Y = 136;
const P1_X = 200; // west turnout nose
const P1_END_X = 350; // west loop tangent
const P2_START_X = 810; // east loop tangent
const P2_X = 960; // east turnout nose
const BUFFER_X = 1142;

// 4 passenger coaches fixed at Platform 01 (spanning x=362..754)
const COACH_COUNT = 4;
const COACH_W = 92;
const COACH_GAP = 8;
const COACH_START_X = 362;
const COACH_END_X = COACH_START_X + COACH_COUNT * COACH_W + (COACH_COUNT - 1) * COACH_GAP; // 754

// Locomotive dimensions
const LOCO_W = 96;
const LOCO_HALF = LOCO_W / 2;
const COUPLE_GAP = 8;
const LOCO_EAST_COUPLED_X = COACH_END_X + COUPLE_GAP + LOCO_HALF; // 810
const LOCO_EAST_SHUNT_X = 1044;
const LOCO_WEST_SHUNT_X = 112;
const LOCO_WEST_COUPLED_X = COACH_START_X - COUPLE_GAP - LOCO_HALF; // 306

// Cubic Bezier evaluator with exact tangent
function cubicPt(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const x = u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x;
  const y = u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y;
  const dx = 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x);
  const dy = 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y);
  return { x, y, dx, dy };
}

function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

const p1Curve = [
  { x: P1_X, y: MAIN_Y },
  { x: (P1_X + P1_END_X) / 2, y: MAIN_Y },
  { x: (P1_X + P1_END_X) / 2, y: LOOP_Y },
  { x: P1_END_X, y: LOOP_Y },
];

const p2Curve = [
  { x: P2_START_X, y: LOOP_Y },
  { x: (P2_START_X + P2_X) / 2, y: LOOP_Y },
  { x: (P2_START_X + P2_X) / 2, y: MAIN_Y },
  { x: P2_X, y: MAIN_Y },
];

// Draw sleeper ties evenly along any polyline/curve
function sleepersMarkup(pts, step = 15, len = 28) {
  let out = '';
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    const seg = Math.hypot(dx, dy);
    const nx = -dy / seg;
    const ny = dx / seg;
    let d = (step - (acc % step)) % step;
    while (d <= seg) {
      const x = pts[i - 1].x + (dx / seg) * d;
      const y = pts[i - 1].y + (dy / seg) * d;
      out += `<line x1="${(x - nx * len / 2).toFixed(1)}" y1="${(y - ny * len / 2).toFixed(1)}" x2="${(x + nx * len / 2).toFixed(1)}" y2="${(y + ny * len / 2).toFixed(1)}" stroke="#35464a" stroke-width="4" stroke-linecap="butt"/>`;
      d += step;
    }
    acc += seg;
  }
  return out;
}

function sampleCurve(ctrl, n = 28) {
  const arr = [];
  for (let i = 0; i <= n; i++) {
    const pt = cubicPt(ctrl[0], ctrl[1], ctrl[2], ctrl[3], i / n);
    arr.push({ x: pt.x, y: pt.y });
  }
  return arr;
}

const p1Pts = sampleCurve(p1Curve, 26);
const p2Pts = sampleCurve(p2Curve, 26);
const mainPts = [{ x: 30, y: MAIN_Y }, { x: BUFFER_X, y: MAIN_Y }];
const loopPts = [{ x: P1_END_X, y: LOOP_Y }, { x: P2_START_X, y: LOOP_Y }];

// Dual parallel steel rails for authentic plan-view track look
function doubleRail(d, width = 12, color = '#c5d1d3') {
  return `
    <path d="${d}" fill="none" stroke="#0c1214" stroke-width="${width + 10}" stroke-linecap="butt"/>
    <path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="butt"/>
    <path d="${d}" fill="none" stroke="#182225" stroke-width="${width - 4.4}" stroke-linecap="butt"/>
  `;
}

const mainD = `M 30 ${MAIN_Y} L ${BUFFER_X} ${MAIN_Y}`;
const loopD = `M ${P1_END_X} ${LOOP_Y} L ${P2_START_X} ${LOOP_Y}`;
const p1D = `M ${P1_X} ${MAIN_Y} C ${p1Curve[1].x} ${p1Curve[1].y}, ${p1Curve[2].x} ${p1Curve[2].y}, ${P1_END_X} ${LOOP_Y}`;
const p2D = `M ${P2_START_X} ${LOOP_Y} C ${p2Curve[1].x} ${p2Curve[1].y}, ${p2Curve[2].x} ${p2Curve[2].y}, ${P2_X} ${MAIN_Y}`;

// Full chess-move trajectory path for faint dashed guide + glowing progress overlay
const fullTrailD = [
  `M ${LOCO_EAST_COUPLED_X} ${MAIN_Y - 1}`,
  `L ${LOCO_EAST_SHUNT_X} ${MAIN_Y - 1}`,
  `L ${P2_X} ${MAIN_Y}`,
  `C ${p2Curve[2].x} ${p2Curve[2].y}, ${p2Curve[1].x} ${p2Curve[1].y}, ${P2_START_X} ${LOOP_Y}`,
  `L ${P1_END_X} ${LOOP_Y}`,
  `C ${p1Curve[2].x} ${p1Curve[2].y}, ${p1Curve[1].x} ${p1Curve[1].y}, ${P1_X} ${MAIN_Y}`,
  `L ${LOCO_WEST_SHUNT_X} ${MAIN_Y}`,
  `L ${LOCO_WEST_COUPLED_X} ${MAIN_Y}`,
].join(' ');

// Build static + dynamic SVG structure
svg.innerHTML = `
  <defs>
    <pattern id="plat-hatch" width="12" height="12" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0" x2="0" y2="12" stroke="#e8e2d1" stroke-opacity="0.06" stroke-width="2"/>
    </pattern>
    <linearGradient id="beam-grad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#f7e7ae" stop-opacity="0.52"/>
      <stop offset="100%" stop-color="#f7e7ae" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="coach-roof" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f1ecde"/>
      <stop offset="50%" stop-color="#dfd7c3"/>
      <stop offset="100%" stop-color="#bdb49f"/>
    </linearGradient>
    <linearGradient id="loco-body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f06e50"/>
      <stop offset="48%" stop-color="#e45336"/>
      <stop offset="100%" stop-color="#a83520"/>
    </linearGradient>
  </defs>

  <!-- Subtle architectural coordinate labels along top & sides -->
  <g font-family="var(--mono)" font-size="10" letter-spacing="1.4" fill="#c5d1d3" fill-opacity="0.38">
    <text x="38" y="34">WEST MAINLINE</text>
    <text x="600" y="34" text-anchor="middle">RUN-ROUND LOOP · 460 M CLEAR</text>
    <text x="1144" y="34" text-anchor="end">EAST HEADSHUNT</text>
    <line x1="38" y1="42" x2="1144" y2="42" stroke="#c5d1d3" stroke-opacity="0.12" stroke-dasharray="3 5"/>
  </g>

  <!-- Direction arrow west mainline -->
  <g fill="none" stroke="#3fd688" stroke-opacity="0.72" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M 86 242 L 42 242"/>
    <path d="M 52 235 L 41 242 L 52 249"/>
  </g>
  <text x="94" y="246" font-family="var(--mono)" font-size="10" letter-spacing="1.2" fill="#3fd688" fill-opacity="0.82">DEPART WEST</text>

  <!-- Soft ballast strip beneath tracks -->
  <g fill="none" stroke="#1f2d31" stroke-linecap="round" stroke-linejoin="round">
    <path d="${mainD}" stroke-width="46"/>
    <path d="${loopD}" stroke-width="44"/>
    <path d="${p1D}" stroke-width="42"/>
    <path d="${p2D}" stroke-width="42"/>
  </g>

  <!-- Sleeper ties -->
  <g>
    ${sleepersMarkup(mainPts, 15, 30)}
    ${sleepersMarkup(loopPts, 15, 30)}
    ${sleepersMarkup(p1Pts, 14, 28)}
    ${sleepersMarkup(p2Pts, 14, 28)}
  </g>

  <!-- Platform 01 apron & canopy -->
  <g>
    <rect x="282" y="308" width="548" height="68" rx="3" fill="#1d282b" stroke="#c5d1d3" stroke-opacity="0.28" stroke-width="1.2"/>
    <rect x="282" y="308" width="548" height="68" rx="3" fill="url(#plat-hatch)"/>
    <!-- Yellow safety tactile edge -->
    <line x1="286" y1="315" x2="826" y2="315" stroke="#f0b342" stroke-opacity="0.72" stroke-width="2.4"/>
    <!-- Subtle canopy roof bays -->
    ${[320, 444, 568, 692].map((cx) =>
      `<rect x="${cx}" y="330" width="96" height="32" rx="2" fill="#141d20" stroke="#c5d1d3" stroke-opacity="0.16" stroke-width="1"/>`
    ).join('')}
    <text x="556" y="395" text-anchor="middle" font-family="var(--mono)" font-size="11" letter-spacing="2" fill="#e8e2d1" fill-opacity="0.72">PLATFORM 01 &middot; STATION CONSIST (4 COACHES)</text>
  </g>

  <!-- Steel rails -->
  <g>
    ${doubleRail(p1D, 12, '#b0c0c4')}
    ${doubleRail(p2D, 12, '#b0c0c4')}
    ${doubleRail(loopD, 12, '#c5d1d3')}
    ${doubleRail(mainD, 12, '#d5e0e2')}
  </g>

  <!-- Buffer stop at east headshunt end -->
  <g transform="translate(${BUFFER_X}, ${MAIN_Y})">
    <rect x="0" y="-17" width="10" height="34" rx="2" fill="#e45336" stroke="#101719" stroke-width="1.2"/>
    <rect x="10" y="-12" width="10" height="24" rx="1" fill="#324145"/>
    <line x1="1" y1="-9" x2="9" y2="-9" stroke="#f8e8e2" stroke-width="1.5"/>
    <line x1="1" y1="9" x2="9" y2="9" stroke="#f8e8e2" stroke-width="1.5"/>
  </g>
  <text x="${BUFFER_X + 6}" y="${MAIN_Y + 34}" text-anchor="middle" font-family="var(--mono)" font-size="9.5" letter-spacing="1.2" fill="#e45336" fill-opacity="0.88">STOP</text>

  <!-- Faint full maneuver dashed chess-diagram arc -->
  <path d="${fullTrailD}" fill="none" stroke="#f0b342" stroke-opacity="0.22" stroke-width="2" stroke-dasharray="6 8" transform="translate(0, -18)" pointer-events="none"/>
  <!-- Active amber progress ribbon drawn behind the locomotive -->
  <path id="trail-live" d="${fullTrailD}" fill="none" stroke="#f0b342" stroke-width="3" stroke-linecap="round" stroke-opacity="0.82" transform="translate(0, -18)" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>

  <!-- Animated turnout point blades + route indicator lamps -->
  <g id="turnout-p1">
    <circle cx="${P1_X}" cy="${MAIN_Y + 30}" r="6" id="p1-lamp" fill="#3fd688" stroke="#101719" stroke-width="1.5"/>
    <text x="${P1_X}" y="${MAIN_Y + 51}" text-anchor="middle" font-family="var(--mono)" font-size="10.5" letter-spacing="1.3" fill="#e8e2d1">P1</text>
    <text id="p1-state" x="${P1_X}" y="${MAIN_Y + 64}" text-anchor="middle" font-family="var(--mono)" font-size="9" letter-spacing="1" fill="#3fd688">NORM</text>
    <line id="p1-blade" x1="${P1_X}" y1="${MAIN_Y}" x2="${P1_X + 46}" y2="${MAIN_Y}" stroke="#f0b342" stroke-width="3.6" stroke-linecap="round"/>
  </g>

  <g id="turnout-p2">
    <circle cx="${P2_X}" cy="${MAIN_Y + 30}" r="6" id="p2-lamp" fill="#3fd688" stroke="#101719" stroke-width="1.5"/>
    <text x="${P2_X}" y="${MAIN_Y + 51}" text-anchor="middle" font-family="var(--mono)" font-size="10.5" letter-spacing="1.3" fill="#e8e2d1">P2</text>
    <text id="p2-state" x="${P2_X}" y="${MAIN_Y + 64}" text-anchor="middle" font-family="var(--mono)" font-size="9" letter-spacing="1" fill="#3fd688">NORM</text>
    <line id="p2-blade" x1="${P2_X}" y1="${MAIN_Y}" x2="${P2_X - 46}" y2="${MAIN_Y}" stroke="#f0b342" stroke-width="3.6" stroke-linecap="round"/>
  </g>

  <!-- West Departure Starter Semaphore Signal -->
  <g transform="translate(142, 336)">
    <rect x="-11" y="-11" width="22" height="22" rx="4" fill="#0d1315" stroke="#c5d1d3" stroke-opacity="0.45" stroke-width="1.2"/>
    <circle id="starter-lamp" cx="0" cy="0" r="6" fill="#e45336"/>
  </g>

  <!-- Stationary passenger coaches at Platform 01 -->
  <g id="coaches">
    ${Array.from({ length: COACH_COUNT }, (_, i) => {
      const cx = COACH_START_X + i * (COACH_W + COACH_GAP);
      const num = `C${i + 1}`;
      return `
        <g transform="translate(${cx}, ${MAIN_Y})">
          <!-- Soft drop shadow -->
          <rect x="2" y="-12" width="${COACH_W}" height="30" rx="5" fill="#070a0b" fill-opacity="0.5"/>
          <!-- Main carriage body -->
          <rect x="0" y="-14" width="${COACH_W}" height="28" rx="4" fill="url(#coach-roof)" stroke="#1b2427" stroke-width="1.4"/>
          <!-- Roof vents & spine rib -->
          <line x1="8" y1="0" x2="${COACH_W - 8}" y2="0" stroke="#998f79" stroke-width="1" stroke-opacity="0.65"/>
          <circle cx="22" cy="0" r="3" fill="#b4aa95"/>
          <circle cx="70" cy="0" r="3" fill="#b4aa95"/>
          <!-- Window strip ticks -->
          <rect x="8" y="-13" width="${COACH_W - 16}" height="2.4" fill="#4f6166" fill-opacity="0.72"/>
          <rect x="8" y="10.6" width="${COACH_W - 16}" height="2.4" fill="#4f6166" fill-opacity="0.72"/>
          <text x="${COACH_W / 2}" y="3.5" text-anchor="middle" font-family="var(--mono)" font-size="9.5" font-weight="600" letter-spacing="1" fill="#2c2924">${num}</text>
          ${i < COACH_COUNT - 1 ? `<rect x="${COACH_W}" y="-6" width="${COACH_GAP}" height="12" rx="1" fill="#263135" stroke="#0d1315" stroke-width="0.8"/>` : ''}
        </g>
      `;
    }).join('')}
  </g>

  <!-- Dynamic coupling bar indicator (east & west ends of consist) -->
  <line id="couple-east" x1="${COACH_END_X}" y1="${MAIN_Y}" x2="${COACH_END_X + COUPLE_GAP}" y2="${MAIN_Y}" stroke="#f0b342" stroke-width="3.5" stroke-linecap="round"/>
  <line id="couple-west" x1="${COACH_START_X - COUPLE_GAP}" y1="${MAIN_Y}" x2="${COACH_START_X}" y2="${MAIN_Y}" stroke="#f0b342" stroke-width="3.5" stroke-linecap="round" opacity="0"/>

  <!-- End-of-train red tail marker (flips to opposite end when loco couples!) -->
  <circle id="tail-west" cx="${COACH_START_X - 2}" cy="${MAIN_Y}" r="3.5" fill="#e45336"/>
  <circle id="tail-east" cx="${COACH_END_X + 2}" cy="${MAIN_Y}" r="3.5" fill="#e45336" opacity="0"/>

  <!-- Numbered chess-move markers positioned cleanly clear of rails -->
  <g id="pins" font-family="var(--mono)" font-size="10" font-weight="600">
    <g id="pin-1" transform="translate(${LOCO_EAST_SHUNT_X}, 216)">
      <circle r="11" fill="#101719" stroke="#f0b342" stroke-width="1.6"/>
      <text y="3.5" text-anchor="middle" fill="#f0b342">1</text>
      <text y="-18" text-anchor="middle" fill="#e8e2d1" fill-opacity="0.72" font-size="9.5" letter-spacing="1">HEADSHUNT</text>
    </g>
    <g id="pin-2" transform="translate(580, 76)">
      <circle r="11" fill="#101719" stroke="#f0b342" stroke-width="1.6"/>
      <text y="3.5" text-anchor="middle" fill="#f0b342">2</text>
      <text y="-18" text-anchor="middle" fill="#e8e2d1" fill-opacity="0.78" font-size="9.5" letter-spacing="1.2">PASSING LOOP</text>
    </g>
    <g id="pin-3" transform="translate(${LOCO_WEST_SHUNT_X}, 216)">
      <circle r="11" fill="#101719" stroke="#f0b342" stroke-width="1.6"/>
      <text y="3.5" text-anchor="middle" fill="#f0b342">3</text>
      <text y="-18" text-anchor="middle" fill="#e8e2d1" fill-opacity="0.72" font-size="9.5" letter-spacing="1">CLEAR WEST</text>
    </g>
    <g id="pin-4" transform="translate(362, 216)">
      <circle r="11" fill="#101719" stroke="#3fd688" stroke-width="1.6"/>
      <text y="3.5" text-anchor="middle" fill="#3fd688">4</text>
      <text y="-18" text-anchor="middle" fill="#e8e2d1" fill-opacity="0.72" font-size="9.5" letter-spacing="1">COUPLE REAR</text>
    </g>
  </g>

  <!-- Floating callout above the train when passing on the loop -->
  <g id="pass-badge" opacity="0" transform="translate(580, 206)">
    <rect x="-92" y="-12" width="184" height="24" rx="12" fill="#141d20" stroke="#f0b342" stroke-opacity="0.7" stroke-width="1.2"/>
    <text y="3.5" text-anchor="middle" font-family="var(--mono)" font-size="10" letter-spacing="1.3" fill="#f0b342">PASSING OWN CONSIST</text>
  </g>

  <!-- The Locomotive (Class 47 plan-view roof silhouette) -->
  <g id="loco">
    <!-- Directional headlamp light cone (flipped via JS) -->
    <polygon id="headlamp-cone" points="48,-10 124,-34 124,34 48,10" fill="url(#beam-grad)"/>
    <!-- Shadow -->
    <rect x="${-LOCO_HALF + 2}" y="-13" width="${LOCO_W}" height="32" rx="7" fill="#050809" fill-opacity="0.58"/>
    <!-- Steel body shell -->
    <rect x="${-LOCO_HALF}" y="-15" width="${LOCO_W}" height="30" rx="6" fill="url(#loco-body)" stroke="#1b1412" stroke-width="1.5"/>
    <!-- Cream warning noses -->
    <rect x="${-LOCO_HALF + 1}" y="-14" width="10" height="28" rx="4" fill="#f0b342"/>
    <rect x="${LOCO_HALF - 11}" y="-14" width="10" height="28" rx="4" fill="#f0b342"/>
    <!-- Twin cab windscreens -->
    <rect x="${-LOCO_HALF + 11}" y="-11" width="5" height="22" rx="1.5" fill="#1a272b"/>
    <rect x="${LOCO_HALF - 16}" y="-11" width="5" height="22" rx="1.5" fill="#1a272b"/>
    <!-- Roof radiator louvres & exhaust fan -->
    <rect x="-22" y="-9" width="44" height="18" rx="2" fill="#9a2f1c" fill-opacity="0.58"/>
    <circle cx="-11" cy="0" r="6" fill="#231c1a" stroke="#f28970" stroke-opacity="0.55" stroke-width="1"/>
    <circle cx="11" cy="0" r="6" fill="#231c1a" stroke="#f28970" stroke-opacity="0.55" stroke-width="1"/>
    <!-- Buffers -->
    <rect x="${LOCO_HALF}" y="-10" width="4" height="4" rx="1" fill="#c5d1d3"/>
    <rect x="${LOCO_HALF}" y="6" width="4" height="4" rx="1" fill="#c5d1d3"/>
    <rect x="${-LOCO_HALF - 4}" y="-10" width="4" height="4" rx="1" fill="#c5d1d3"/>
    <rect x="${-LOCO_HALF - 4}" y="6" width="4" height="4" rx="1" fill="#c5d1d3"/>
    <!-- Crisp roof number -->
    <text id="loco-num" y="3.5" text-anchor="middle" font-family="var(--mono)" font-size="8.5" font-weight="700" letter-spacing="1" fill="#fff8ee">47</text>
  </g>
`;

const locoEl = document.getElementById('loco');
const locoNum = document.getElementById('loco-num');
const headlampCone = document.getElementById('headlamp-cone');
const trailLive = document.getElementById('trail-live');
const p1Blade = document.getElementById('p1-blade');
const p2Blade = document.getElementById('p2-blade');
const p1Lamp = document.getElementById('p1-lamp');
const p2Lamp = document.getElementById('p2-lamp');
const p1State = document.getElementById('p1-state');
const p2State = document.getElementById('p2-state');
const starterLamp = document.getElementById('starter-lamp');
const coupleEast = document.getElementById('couple-east');
const coupleWest = document.getElementById('couple-west');
const tailWest = document.getElementById('tail-west');
const tailEast = document.getElementById('tail-east');
const passBadge = document.getElementById('pass-badge');
const statusText = document.getElementById('status-text');
const signalLamp = document.getElementById('signal-lamp');
const moveBadge = document.getElementById('move-badge');
const moveCards = Array.from(document.querySelectorAll('.move'));

function solveLoco(p) {
  let x = LOCO_EAST_COUPLED_X;
  let y = MAIN_Y;
  let angle = 0;
  let facing = 1; // +1 east, -1 west (headlamp cone)
  let p1Rev = 0;
  let p2Rev = 0;
  let phase = 0;
  let status = 'Inbound · Coupled east';
  let lampColor = '#f0b342';
  let starterColor = '#e45336';
  let trailFrac = 0;

  if (p <= 0.19) {
    // Draw forward off east head past P2 into east headshunt
    const t = easeInOutQuad(p / 0.19);
    x = LOCO_EAST_COUPLED_X + (LOCO_EAST_SHUNT_X - LOCO_EAST_COUPLED_X) * t;
    y = MAIN_Y;
    facing = 1;
    phase = 0;
    status = p < 0.03 ? 'Inbound · Coupled east' : 'Drawing to east headshunt';
    trailFrac = t * 0.15;
  } else if (p <= 0.25) {
    // Throw P2 turnout to reverse (loop road)
    const t = (p - 0.19) / 0.06;
    x = LOCO_EAST_SHUNT_X;
    y = MAIN_Y;
    facing = -1;
    p2Rev = easeInOutQuad(t);
    phase = 1;
    status = 'Setting P2 to loop road';
    trailFrac = 0.15;
  } else if (p <= 0.39) {
    // Reverse west up East S-Curve P2 onto Loop Road
    const t = easeInOutQuad((p - 0.25) / 0.14);
    if (t < 0.26) {
      const s = t / 0.26;
      x = LOCO_EAST_SHUNT_X + (P2_X - LOCO_EAST_SHUNT_X) * s;
      y = MAIN_Y;
      angle = 0;
    } else {
      const s = (t - 0.26) / 0.74;
      const pt = cubicPt(p2Curve[3], p2Curve[2], p2Curve[1], p2Curve[0], s);
      x = pt.x;
      y = pt.y;
      angle = Math.atan2(-pt.dy, -pt.dx) * (180 / Math.PI);
    }
    facing = -1;
    p2Rev = 1;
    p1Rev = Math.min(1, Math.max(0, (t - 0.45) * 2));
    phase = 1;
    status = 'Entering upper loop road';
    trailFrac = 0.15 + t * 0.21;
  } else if (p <= 0.61) {
    // Run west along Loop Road passing its own train!
    const t = (p - 0.39) / 0.22;
    x = P2_START_X + (P1_END_X - P2_START_X) * t;
    y = LOOP_Y;
    angle = 0;
    facing = -1;
    p1Rev = 1;
    p2Rev = 1;
    phase = 1;
    status = 'Passing train on loop';
    trailFrac = 0.36 + t * 0.3;
  } else if (p <= 0.75) {
    // Descend West S-Curve P1 to main west road
    const t = easeInOutQuad((p - 0.61) / 0.14);
    const pt = cubicPt(p1Curve[3], p1Curve[2], p1Curve[1], p1Curve[0], t);
    x = pt.x;
    y = pt.y;
    angle = Math.atan2(-pt.dy, -pt.dx) * (180 / Math.PI);
    facing = -1;
    p1Rev = 1;
    p2Rev = Math.max(0, 1 - t * 2);
    phase = 2;
    status = 'Descending west turnout';
    trailFrac = 0.66 + t * 0.16;
  } else if (p <= 0.83) {
    // Pull clear into west headshunt
    const t = easeInOutQuad((p - 0.75) / 0.08);
    x = P1_X + (LOCO_WEST_SHUNT_X - P1_X) * t;
    y = MAIN_Y;
    facing = -1;
    p1Rev = 1;
    phase = 2;
    status = 'Clearing west points P1';
    trailFrac = 0.82 + t * 0.08;
  } else if (p <= 0.88) {
    // Reset P1 turnout back to straight normal
    const t = (p - 0.83) / 0.05;
    x = LOCO_WEST_SHUNT_X;
    y = MAIN_Y;
    facing = 1;
    p1Rev = 1 - easeInOutQuad(t);
    phase = 2;
    status = 'Resetting P1 normal';
    trailFrac = 0.9;
  } else {
    // Set back east and couple to former rear; flip ready to depart west!
    const t = easeInOutQuad((p - 0.88) / 0.12);
    x = LOCO_WEST_SHUNT_X + (LOCO_WEST_COUPLED_X - LOCO_WEST_SHUNT_X) * t;
    y = MAIN_Y;
    facing = t > 0.82 ? -1 : 1;
    phase = 3;
    const coupled = p >= 0.96;
    status = coupled ? 'Coupled rear · Right away' : 'Setting back onto rear';
    lampColor = coupled ? '#3fd688' : '#f0b342';
    starterColor = coupled ? '#3fd688' : '#e45336';
    trailFrac = 0.9 + t * 0.1;
  }

  return { x, y, angle, facing, p1Rev, p2Rev, phase, status, lampColor, starterColor, trailFrac };
}

function render(rawP) {
  const p = Math.max(0, Math.min(1, rawP));
  const st = solveLoco(p);

  locoEl.setAttribute('transform', `translate(${st.x.toFixed(2)}, ${st.y.toFixed(2)}) rotate(${st.angle.toFixed(2)})`);
  headlampCone.setAttribute('transform', st.facing < 0 ? 'scale(-1, 1)' : 'scale(1, 1)');
  locoNum.setAttribute('transform', 'rotate(0)');

  // Live amber maneuver path
  trailLive.style.strokeDashoffset = (1 - st.trailFrac).toFixed(4);

  // Switch blades deflect between straight road & diverging loop S-curve
  p1Blade.setAttribute('x2', (P1_X + 46).toFixed(1));
  p1Blade.setAttribute('y2', (MAIN_Y - st.p1Rev * 18).toFixed(1));
  const p1On = st.p1Rev > 0.5;
  p1Lamp.setAttribute('fill', p1On ? '#f0b342' : '#3fd688');
  p1State.textContent = p1On ? 'LOOP' : 'NORM';
  p1State.setAttribute('fill', p1On ? '#f0b342' : '#3fd688');

  p2Blade.setAttribute('x2', (P2_X - 46).toFixed(1));
  p2Blade.setAttribute('y2', (MAIN_Y - st.p2Rev * 18).toFixed(1));
  const p2On = st.p2Rev > 0.5;
  p2Lamp.setAttribute('fill', p2On ? '#f0b342' : '#3fd688');
  p2State.textContent = p2On ? 'LOOP' : 'NORM';
  p2State.setAttribute('fill', p2On ? '#f0b342' : '#3fd688');

  // Starter signal aspect & coupling markers
  starterLamp.setAttribute('fill', st.starterColor);
  const eastCoupled = p < 0.04 ? 1 : 0;
  const westCoupled = p >= 0.96 ? 1 : 0;
  coupleEast.setAttribute('opacity', eastCoupled);
  coupleWest.setAttribute('opacity', westCoupled);
  tailWest.setAttribute('opacity', westCoupled ? 0 : 1);
  tailEast.setAttribute('opacity', westCoupled ? 1 : 0);

  // Floating mid-pass badge fades in neatly while crossing above consist
  const passVis = Math.max(0, Math.min(1, 1 - Math.abs(p - 0.5) / 0.14));
  passBadge.setAttribute('opacity', passVis.toFixed(3));

  // Header & chess ledger updates
  statusText.textContent = st.status;
  signalLamp.style.background = st.lampColor;
  signalLamp.style.boxShadow = `0 0 10px ${st.lampColor}`;
  moveBadge.textContent = p >= 0.96 ? '4 / 4' : `${st.phase + (p > 0.02 ? 1 : 0)} / 4`;

  moveCards.forEach((card, i) => {
    card.classList.toggle('is-active', i === st.phase);
    card.classList.toggle('is-done', i < st.phase || (i === 3 && p >= 0.96));
  });
}

render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduced) {
  window.addEventListener('scroll', () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    render(window.scrollY / max);
  }, { passive: true });
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.65,
    },
  });
}
