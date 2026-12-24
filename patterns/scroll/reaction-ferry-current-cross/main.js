import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const MAX_YAW_DEG = 34;
const SLACK_DROP = 64;
const CABLE_Y = 96;
const WEST_X = 294;
const EAST_X = 986;
const FERRY_Y = 360;

const makeSvg = (tag, attrs = {}) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

// Build wooden jetty plank seams
const buildPlanks = (parentId, xStart, xEnd) => {
  const g = document.getElementById(parentId);
  for (let y = 310; y <= 412; y += 9) {
    g.appendChild(makeSvg('line', { x1: xStart, y1: y, x2: xEnd, y2: y }));
  }
};
buildPlanks('west-planks', 207, 265);
buildPlanks('east-planks', 1015, 1073);

// Build alpine pine clusters along both embankments (clear of roads & pylons)
const pineGroup = document.getElementById('pine-trees');
const pines = [
  [54, 48, 22], [96, 152, 18], [46, 212, 24], [148, 192, 15],
  [54, 444, 21], [156, 466, 17], [84, 476, 14],
  [1218, 56, 24], [1166, 156, 18], [1232, 214, 22], [1124, 198, 14],
  [1224, 448, 23], [1122, 468, 16], [1186, 514, 20], [1236, 558, 17],
];
for (const [x, y, r] of pines) {
  const g = makeSvg('g');
  g.appendChild(makeSvg('circle', { cx: x + 4, cy: y + 5, r: r, fill: 'rgba(30,36,28,0.22)' }));
  g.appendChild(makeSvg('circle', { cx: x, cy: y, r: r, fill: '#475e49', stroke: '#2c3d2d', 'stroke-width': '1.2' }));
  g.appendChild(makeSvg('circle', { cx: x - r * 0.16, cy: y - r * 0.16, r: r * 0.58, fill: '#5f7a5e' }));
  g.appendChild(makeSvg('circle', { cx: x, cy: y, r: '2.2', fill: '#2c3d2d' }));
  pineGroup.appendChild(g);
}

// Build animated downward current streamlines & white chevrons
const streamlines = document.getElementById('streamlines');
const streamEls = [];
const streamXs = [264, 336, 412, 496, 578, 668, 756, 842, 922, 998];
streamXs.forEach((sx, i) => {
  const len = 58 + (i % 3) * 28;
  const path = makeSvg('path', {
    d: `M ${sx} -120 Q ${sx + (i % 2 === 0 ? 12 : -12)} 150 ${sx} 320 T ${sx} 740`,
    fill: 'none',
    stroke: 'rgba(183,242,246,0.20)',
    'stroke-width': i % 3 === 1 ? '1.8' : '1.2',
    'stroke-dasharray': `${len} 110`,
  });
  streamlines.appendChild(path);
  streamEls.push({ el: path, speed: 120 + (i % 4) * 32, offset: i * 55 });
});

const flowChevrons = document.getElementById('flow-chevrons');
const chevronEls = [];
const chevCoords = [
  [368, 170], [640, 210], [898, 178],
  [456, 488], [728, 512], [932, 496],
];
chevCoords.forEach(([x, y], i) => {
  const g = makeSvg('g', { opacity: '0.45' });
  g.appendChild(
    makeSvg('path', {
      d: 'M -10 -6 L 0 5 L 10 -6',
      fill: 'none',
      stroke: '#c6f4f7',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    })
  );
  flowChevrons.appendChild(g);
  chevronEls.push({ el: g, x, baseY: y, phase: i * 24 });
});

// Build subtle swirling eddies behind the ferry when crossing
const eddiesGroup = document.getElementById('eddies');
const eddyEls = [];
for (let i = 0; i < 4; i++) {
  const ring = makeSvg('circle', {
    cx: '0',
    cy: '0',
    r: String(12 + i * 7),
    fill: 'none',
    stroke: 'rgba(205,245,248,0.42)',
    'stroke-width': '1.6',
    'stroke-dasharray': `${12 + i * 4} 10`,
  });
  eddiesGroup.appendChild(ring);
  eddyEls.push(ring);
}

// Dockside ripples (visible when moored West/East)
const dockRipples = document.getElementById('dock-ripples');
const dockRing1 = makeSvg('ellipse', { cx: WEST_X, cy: FERRY_Y + 4, rx: 38, ry: 82, fill: 'none', stroke: 'rgba(206,245,248,0.34)', 'stroke-width': '1.4' });
const dockRing2 = makeSvg('ellipse', { cx: WEST_X, cy: FERRY_Y + 4, rx: 52, ry: 98, fill: 'none', stroke: 'rgba(206,245,248,0.20)', 'stroke-width': '1' });
dockRipples.appendChild(dockRing1);
dockRipples.appendChild(dockRing2);

// DOM references
const ferryHull = document.getElementById('ferry-hull');
const traveller = document.getElementById('traveller-block');
const spanCable = document.getElementById('span-cable');
const spanGlint = document.getElementById('span-cable-glint');
const spanShadow = document.getElementById('span-shadow');
const cableBadge = document.getElementById('cable-badge');
const cableBadgeText = document.getElementById('cable-badge-text');

const bridleBow = document.getElementById('bridle-bow');
const bridleStern = document.getElementById('bridle-stern');
const bridleGlint = document.getElementById('bridle-tension-glint');
const westMooring = document.getElementById('west-mooring');
const eastMooring = document.getElementById('east-mooring');

const wakeGroup = document.getElementById('wake-group');
const bowWave = document.getElementById('bow-wave');
const wakeLeft = document.getElementById('wake-left');
const wakeRight = document.getElementById('wake-right');

const forceVectors = document.getElementById('force-vectors');
const vecCurrent = document.getElementById('vec-current');
const vecTension = document.getElementById('vec-tension');
const vecThrust = document.getElementById('vec-thrust');
const lblCurrent = document.getElementById('lbl-current');
const lblTension = document.getElementById('lbl-tension');
const lblThrust = document.getElementById('lbl-thrust');

const valCross = document.getElementById('val-cross');
const valYaw = document.getElementById('val-yaw');
const valCable = document.getElementById('val-cable');
const valBerth = document.getElementById('val-berth');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Rotate local point around ferry center
const rotatePt = (lx, ly, deg) => {
  const r = (deg * Math.PI) / 180;
  return [
    lx * Math.cos(r) - ly * Math.sin(r),
    lx * Math.sin(r) + ly * Math.cos(r),
  ];
};

const applyState = (p) => {
  // Crossing horizontal progress (pause briefly at West & East berths so stills lock crisply)
  const crossP = smooth(0.08, 0.88, p);
  const hullX = WEST_X + (EAST_X - WEST_X) * crossP;
  // Subtle slight downstream drift while crossing under load, pulled straight at landings
  const crossingArc = Math.sin(crossP * Math.PI);
  const hullY = FERRY_Y + crossingArc * 28;

  // Hull yaw: straight (0°) moored West -> boldly angled (+34°) into downward current midstream -> straight (0°) moored East!
  // Positive rotation angles bow slightly EAST (upstream-right) so current slams port flank and pushes hull East!
  const yawDeg = crossingArc * MAX_YAW_DEG;
  ferryHull.setAttribute('transform', `translate(${hullX.toFixed(1)} ${hullY.toFixed(1)}) rotate(${yawDeg.toFixed(2)})`);

  // Overhead span cable slackens dramatically after arriving at East landing (0.82..1.0)
  const slackP = smooth(0.8, 0.98, p);
  const sag = 4 + crossingArc * 10 + slackP * SLACK_DROP;
  const spanD = `M 196 ${CABLE_Y} Q 640 ${(CABLE_Y + sag).toFixed(1)} 1084 ${CABLE_Y}`;
  spanCable.setAttribute('d', spanD);
  spanGlint.setAttribute('d', spanD);
  // Water shadow lags lower so height/slack drop reads unmistakably
  spanShadow.setAttribute('d', `M 196 ${CABLE_Y + 22} Q 640 ${(CABLE_Y + 22 + sag * 1.12).toFixed(1)} 1084 ${CABLE_Y + 22}`);

  // Traveller rides along exact quadratic Bezier point of span cable at parameter t
  const travT = 0.11 + 0.78 * crossP;
  const travX = (1 - travT) * (1 - travT) * 196 + 2 * (1 - travT) * travT * 640 + travT * travT * 1084;
  const travY = (1 - travT) * (1 - travT) * CABLE_Y + 2 * (1 - travT) * travT * (CABLE_Y + sag) + travT * travT * CABLE_Y;
  traveller.setAttribute('transform', `translate(${travX.toFixed(1)} ${travY.toFixed(1)})`);

  // Cable status badge above center
  cableBadge.setAttribute('transform', `translate(640 ${(CABLE_Y - 34 + sag * 0.42).toFixed(1)})`);
  if (slackP > 0.55) {
    cableBadgeText.textContent = 'Cable Slack';
    cableBadgeText.setAttribute('fill', '#ffd5c8');
  } else if (crossingArc > 0.35) {
    cableBadgeText.textContent = 'Under Load';
    cableBadgeText.setAttribute('fill', '#fce4a6');
  } else {
    cableBadgeText.textContent = 'Cable Taut';
    cableBadgeText.setAttribute('fill', '#f2ede2');
  }

  // Twin bridle lines from traveller to bow & stern deck cleats
  const [bowLx, bowLy] = rotatePt(0, -48, yawDeg);
  const [sternLx, sternLy] = rotatePt(0, 46, yawDeg);
  const bowX = hullX + bowLx;
  const bowY = hullY + bowLy;
  const sternX = hullX + sternLx;
  const sternY = hullY + sternLy;

  // Bridles hang dead-straight under crossing load, drape smoothly into clearly separated slack curves at East landing
  const bridleSag = slackP * 68 + (1 - crossingArc) * (1 - slackP) * 10;
  const midBowX = (travX + bowX) * 0.5 - slackP * 44;
  const midBowY = (travY + bowY) * 0.5 + bridleSag;
  const midSternX = (travX + sternX) * 0.5 - slackP * 92;
  const midSternY = (travY + sternY) * 0.5 + bridleSag * 1.24;

  const bowD = `M ${travX.toFixed(1)} ${(travY + 8).toFixed(1)} Q ${midBowX.toFixed(1)} ${midBowY.toFixed(1)} ${bowX.toFixed(1)} ${bowY.toFixed(1)}`;
  const sternD = `M ${travX.toFixed(1)} ${(travY + 8).toFixed(1)} Q ${midSternX.toFixed(1)} ${midSternY.toFixed(1)} ${sternX.toFixed(1)} ${sternY.toFixed(1)}`;
  bridleBow.setAttribute('d', bowD);
  bridleStern.setAttribute('d', sternD);
  bridleGlint.setAttribute('d', bowD);
  bridleGlint.setAttribute('opacity', (crossingArc * 0.85).toFixed(2));
  bridleGlint.setAttribute('stroke-dashoffset', (-p * 260).toFixed(1));

  // Mooring lines fast at West start & East landing
  westMooring.setAttribute('opacity', (1 - smooth(0.04, 0.14, p)).toFixed(2));
  eastMooring.setAttribute('opacity', smooth(0.86, 0.96, p).toFixed(2));

  // Flowing river streamlines & chevrons advance with scroll
  streamEls.forEach((s) => {
    s.el.setAttribute('stroke-dashoffset', (-(p * s.speed * 4 + s.offset)).toFixed(1));
  });
  chevronEls.forEach((c) => {
    const cy = ((c.baseY + p * 180 + c.phase) % 520) + 45;
    c.el.setAttribute('transform', `translate(${c.x} ${cy.toFixed(1)})`);
  });

  // Bow wave, chevron wake & stern eddies intensify mid-crossing
  wakeGroup.setAttribute('opacity', (crossingArc * 0.95).toFixed(2));
  if (crossingArc > 0.02) {
    const [tipX, tipY] = rotatePt(0, -68, yawDeg);
    const bx = hullX + tipX;
    const by = hullY + tipY;
    bowWave.setAttribute(
      'd',
      `M ${(bx - 30).toFixed(1)} ${(by + 28).toFixed(1)} Q ${bx.toFixed(1)} ${(by - 14).toFixed(1)} ${(bx + 32).toFixed(1)} ${(by + 26).toFixed(1)}`
    );
    wakeLeft.setAttribute(
      'd',
      `M ${(bx - 28).toFixed(1)} ${(by + 24).toFixed(1)} C ${(hullX - 58).toFixed(1)} ${(hullY + 56).toFixed(1)} ${(hullX - 72).toFixed(1)} ${(hullY + 128).toFixed(1)} ${(hullX - 96).toFixed(1)} ${(hullY + 188).toFixed(1)}`
    );
    wakeRight.setAttribute(
      'd',
      `M ${(bx + 26).toFixed(1)} ${(by + 22).toFixed(1)} C ${(hullX + 18).toFixed(1)} ${(hullY + 64).toFixed(1)} ${(hullX + 4).toFixed(1)} ${(hullY + 132).toFixed(1)} ${(hullX - 24).toFixed(1)} ${(hullY + 190).toFixed(1)}`
    );
    eddyEls.forEach((ring, i) => {
      const ex = hullX - 22 - i * 16 + Math.sin(p * 12 + i) * 6;
      const ey = hullY + 86 + i * 28;
      ring.setAttribute('cx', ex.toFixed(1));
      ring.setAttribute('cy', ey.toFixed(1));
      ring.setAttribute('opacity', ((1 - i * 0.2) * 0.55).toFixed(2));
    });
  }

  // Calm dockside ripples when moored at West or East
  const mooredAlpha = 1 - crossingArc;
  dockRipples.setAttribute('opacity', (mooredAlpha * 0.85).toFixed(2));
  const rxHost = p < 0.5 ? WEST_X : EAST_X;
  dockRing1.setAttribute('cx', rxHost);
  dockRing2.setAttribute('cx', rxHost);

  // Force vector diagram fades cleanly in during crossing
  const vecAlpha = smooth(0.18, 0.34, p) * (1 - smooth(0.68, 0.82, p));
  forceVectors.setAttribute('opacity', vecAlpha.toFixed(2));
  if (vecAlpha > 0.02) {
    // Anchor vector origins right beside the ferry hull
    const ox = hullX;
    const oy = hullY;

    // 1. Current vector pushing straight South (down)
    vecCurrent.setAttribute('x1', ox.toFixed(1));
    vecCurrent.setAttribute('y1', (oy + 58).toFixed(1));
    vecCurrent.setAttribute('x2', ox.toFixed(1));
    vecCurrent.setAttribute('y2', (oy + 146).toFixed(1));
    lblCurrent.setAttribute('transform', `translate(${(ox + 60).toFixed(1)} ${(oy + 114).toFixed(1)})`);

    // 2. Cable tension pulling diagonally toward traveller
    const dxT = travX - ox;
    const dyT = travY - oy;
    const lenT = Math.hypot(dxT, dyT) || 1;
    const tx = ox + (dxT / lenT) * 126;
    const ty = oy + (dyT / lenT) * 126;
    vecTension.setAttribute('x1', (ox - 10).toFixed(1));
    vecTension.setAttribute('y1', (oy - 44).toFixed(1));
    vecTension.setAttribute('x2', tx.toFixed(1));
    vecTension.setAttribute('y2', ty.toFixed(1));
    lblTension.setAttribute('transform', `translate(${(tx - 66).toFixed(1)} ${(ty + 18).toFixed(1)})`);

    // 3. Resultant horizontal lift/thrust pushing East across river!
    vecThrust.setAttribute('x1', (ox + 34).toFixed(1));
    vecThrust.setAttribute('y1', oy.toFixed(1));
    vecThrust.setAttribute('x2', (ox + 150).toFixed(1));
    vecThrust.setAttribute('y2', oy.toFixed(1));
    lblThrust.setAttribute('transform', `translate(${(ox + 152).toFixed(1)} ${(oy - 32).toFixed(1)})`);
  }

  // Banner live readouts
  valCross.textContent = `${String(Math.round(crossP * 100)).padStart(2, '0')}%`;
  valYaw.textContent = `${yawDeg >= 1 ? '+' : ''}${Math.round(yawDeg)}°`;
  if (slackP > 0.55) {
    valCable.textContent = 'Slack';
    valCable.classList.add('is-accent');
  } else if (crossingArc > 0.35) {
    valCable.textContent = 'Loaded';
    valCable.classList.remove('is-accent');
  } else {
    valCable.textContent = 'Taut';
    valCable.classList.remove('is-accent');
  }
  valBerth.textContent = crossP < 0.08 ? 'West Bank' : crossP > 0.92 ? 'East Bank' : 'Midstream';
};

applyState(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (!reduced) {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => applyState(proxy.p),
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
  });
} else {
  ScrollTrigger.create({
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => applyState(self.progress),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
