import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const BELT_SPEED = 420;
const FLIP_MAX_DEG = 64;

const SVG_NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};

// Build belt slats
const beltSlats = document.getElementById('beltSlats');
const SLAT_PITCH = 42;
for (let x = -SLAT_PITCH * 2; x < 1260 + SLAT_PITCH * 2; x += SLAT_PITCH) {
  beltSlats.appendChild(
    svgEl('path', {
      d: `M ${x} 316 L ${x + 16} 364 L ${x} 410`,
      fill: 'none',
      stroke: '#303945',
      'stroke-width': 3,
      opacity: 0.72,
    })
  );
  beltSlats.appendChild(
    svgEl('line', {
      x1: x + 21,
      y1: 318,
      x2: x + 21,
      y2: 408,
      stroke: '#111519',
      'stroke-width': 1.5,
      opacity: 0.55,
    })
  );
}

// Build drum tick marks
const drumTicksL = document.getElementById('drumTicksL');
const drumTicksR = document.getElementById('drumTicksR');
for (let i = 0; i < 6; i++) {
  drumTicksL.appendChild(svgEl('line', { x1: 66, y1: 325 + i * 16, x2: 80, y2: 325 + i * 16 }));
  drumTicksR.appendChild(svgEl('line', { x1: 1200, y1: 325 + i * 16, x2: 1214, y2: 325 + i * 16 }));
}

// Build gravity rollers inside both angled chutes
function populateRollers(containerId, startLeftX, startRightX) {
  const g = document.getElementById(containerId);
  for (let i = 0; i < 11; i++) {
    const t = (i + 0.5) / 11;
    const y = 414 + t * 222;
    const dx = t * 46;
    g.appendChild(
      svgEl('rect', {
        x: startLeftX + dx,
        y: y - 5,
        width: startRightX - startLeftX,
        height: 10,
        rx: 4,
        fill: i % 2 === 0 ? '#3f4854' : '#343c46',
        stroke: '#171c22',
        'stroke-width': 1,
      })
    );
    g.appendChild(
      svgEl('line', {
        x1: startLeftX + dx + 8,
        y1: y - 2,
        x2: startRightX + dx - 8,
        y2: y - 2,
        stroke: '#6c7785',
        'stroke-width': 1,
        opacity: 0.45,
      })
    );
  }
}
populateRollers('chute1Rollers', 609, 721);
populateRollers('chute2Rollers', 879, 991);

// Cached DOM references
const box1 = document.getElementById('box1');
const box2 = document.getElementById('box2');
const box3 = document.getElementById('box3');
const flipper1Arm = document.getElementById('flipper1Arm');
const flipper2Arm = document.getElementById('flipper2Arm');
const flip1Arcs = document.getElementById('flip1Arcs');
const flip2Arcs = document.getElementById('flip2Arcs');
const laserBeam = document.getElementById('laserBeam');
const laserAperture = document.getElementById('laserAperture');
const beltLaserPool = document.getElementById('beltLaserPool');
const scanLine = document.getElementById('scanLine');
const scanGlow = document.getElementById('scanGlow');
const laserTag = document.getElementById('laserTag');
const loadedBadges = document.getElementById('loadedBadges');

const boardId = document.getElementById('boardId');
const boardGrade = document.getElementById('boardGrade');
const boardRoute = document.getElementById('boardRoute');
const boardBar = document.getElementById('boardBar');
const lampIdle = document.getElementById('lampIdle');
const lampScan = document.getElementById('lampScan');
const lampOk = document.getElementById('lampOk');
const chute1Led = document.getElementById('chute1Led');
const chute2Led = document.getElementById('chute2Led');

const hudDot = document.getElementById('hudDot');
const hudState = document.getElementById('hudState');
const hudCount = document.getElementById('hudCount');
const hudSpeed = document.getElementById('hudSpeed');
const railFill = document.getElementById('railFill');
const railFill2 = document.getElementById('railFill2');
const railPct = document.getElementById('railPct');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;

function setBox(el, x, y, rot = 0, scale = 1) {
  el.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${rot.toFixed(2)}) scale(${scale.toFixed(3)})`);
}

function render(p) {
  // Belt movement
  const beltOffset = (p * BELT_SPEED) % SLAT_PITCH;
  beltSlats.setAttribute('transform', `translate(${beltOffset.toFixed(2)} 0)`);

  // Box 1: infeed (0) -> under arch (0.50) -> Chute 01 mouth (0.64) -> foot of Chute 01 (0.80..1.0)
  let b1x, b1y, b1r = 0;
  if (p < 0.5) {
    const t = p / 0.5;
    b1x = lerp(280, 465, easeInOut(t));
    b1y = 358;
  } else if (p < 0.63) {
    const t = seg(p, 0.5, 0.63);
    b1x = lerp(465, 662, t);
    b1y = 358;
  } else {
    const t = easeOut(seg(p, 0.63, 0.80));
    b1x = lerp(662, 708, t);
    b1y = lerp(358, 594, t);
    b1r = lerp(0, 5.5, t) + Math.sin(t * Math.PI) * 7;
  }
  setBox(box1, b1x, b1y, b1r, 1);

  // Box 2: queued left (0) -> approaching arch (0.50) -> arch scan (0.71) -> Chute 02 mouth (0.85) -> foot of Chute 02 (1.0)
  let b2x, b2y, b2r = 0;
  if (p < 0.5) {
    b2x = lerp(152, 294, easeInOut(p / 0.5));
    b2y = 358;
  } else if (p < 0.72) {
    b2x = lerp(294, 465, seg(p, 0.5, 0.72));
    b2y = 358;
  } else if (p < 0.86) {
    b2x = lerp(465, 932, seg(p, 0.72, 0.86));
    b2y = 358;
  } else {
    const t = easeOut(seg(p, 0.86, 0.99));
    b2x = lerp(932, 978, t);
    b2y = lerp(358, 592, t);
    b2r = lerp(0, -4.5, t) - Math.sin(t * Math.PI) * 6;
  }
  setBox(box2, b2x, b2y, b2r, 1);

  // Box 3: waits off-left at 0, enters infeed by 0.5, rests ready ahead of arch at 1.0
  let b3x;
  if (p < 0.35) {
    b3x = lerp(-60, 40, seg(p, 0, 0.35));
  } else if (p < 0.5) {
    b3x = lerp(40, 152, seg(p, 0.35, 0.5));
  } else {
    b3x = lerp(152, 316, easeOut(seg(p, 0.5, 1.0)));
  }
  setBox(box3, b3x, 358, 0, 1);

  // Pneumatic flippers
  const f1Pulse =
    p >= 0.59 && p <= 0.76
      ? Math.sin(seg(p, 0.59, 0.76) * Math.PI)
      : 0;
  const f1Deg = f1Pulse * FLIP_MAX_DEG;
  flipper1Arm.setAttribute('transform', `translate(599 306) rotate(${f1Deg.toFixed(2)})`);
  flip1Arcs.setAttribute('opacity', (f1Pulse * 0.95).toFixed(3));

  // Flipper 2 stays visibly mid-return at p=1.0 so the slap reads in preview-2
  let f2Pulse = 0;
  if (p >= 0.83 && p <= 1.0) {
    const t = seg(p, 0.83, 1.0);
    f2Pulse = t < 0.45 ? easeOut(t / 0.45) : lerp(1, 0.52, (t - 0.45) / 0.55);
  }
  const f2Deg = f2Pulse * FLIP_MAX_DEG;
  flipper2Arm.setAttribute('transform', `translate(869 306) rotate(${f2Deg.toFixed(2)})`);
  flip2Arcs.setAttribute('opacity', (f2Pulse > 0.25 ? Math.min(1, f2Pulse * 0.95) : 0).toFixed(3));

  // Laser intensity: strong peak right around p = 0.50 (Box 1) and secondary pulse around p = 0.72 (Box 2)
  const scan1 = Math.max(0, 1 - Math.abs(p - 0.5) / 0.14);
  const scan2 = Math.max(0, 1 - Math.abs(p - 0.72) / 0.08);
  const laserAmt = Math.min(1, Math.max(scan1, scan2 * 0.9));

  laserBeam.setAttribute('opacity', laserAmt.toFixed(3));
  beltLaserPool.setAttribute('opacity', (laserAmt * 0.92).toFixed(3));
  const scanY = lerp(316, 354, (Math.sin(p * Math.PI * 18) + 1) * 0.5);
  scanLine.setAttribute('y1', scanY.toFixed(1));
  scanLine.setAttribute('y2', scanY.toFixed(1));
  scanGlow.setAttribute('y', (scanY - 6).toFixed(1));
  laserAperture.setAttribute('fill', laserAmt > 0.08 ? '#ff4438' : '#4a201d');
  laserTag.textContent = scan2 > scan1 ? 'PK-4109 · STD' : 'PK-4082 · PRI';

  // Overhead Board state
  if (p < 0.34) {
    boardId.textContent = 'STANDBY';
    boardId.setAttribute('fill', '#c9d1d9');
    boardGrade.textContent = '-- . - KG';
    boardGrade.setAttribute('fill', '#7c8794');
    boardRoute.textContent = 'WAIT';
    boardRoute.setAttribute('fill', '#f5a623');
    boardBar.setAttribute('fill', '#f5a623');
    boardBar.setAttribute('opacity', '0.45');
    lampIdle.setAttribute('fill', '#f5a623');
    lampScan.setAttribute('fill', '#3a2020');
    lampOk.setAttribute('fill', '#1e3126');
    hudDot.style.background = '#f5a623';
    hudState.textContent = 'IDLE';
    hudCount.textContent = '00 / 02';
    hudSpeed.textContent = p < 0.03 ? '0.0 M/S' : '1.4 M/S';
  } else if (p < 0.64) {
    boardId.textContent = 'PK-4082';
    boardId.setAttribute('fill', '#ffffff');
    boardGrade.textContent = '04.2 KG · PRI';
    boardGrade.setAttribute('fill', '#ff7b72');
    boardRoute.textContent = '→ CHUTE 01';
    boardRoute.setAttribute('fill', '#ff4d3d');
    boardBar.setAttribute('fill', '#ff3b2f');
    boardBar.setAttribute('opacity', '0.95');
    lampIdle.setAttribute('fill', '#3d3320');
    lampScan.setAttribute('fill', '#ff3b2f');
    lampOk.setAttribute('fill', '#1e3126');
    hudDot.style.background = '#ff3b2f';
    hudState.textContent = 'SCANNING';
    hudCount.textContent = '00 / 02';
    hudSpeed.textContent = '2.4 M/S';
  } else if (p < 0.86) {
    boardId.textContent = 'PK-4109';
    boardId.setAttribute('fill', '#ffffff');
    boardGrade.textContent = '07.8 KG · STD';
    boardGrade.setAttribute('fill', '#fbbf24');
    boardRoute.textContent = '→ CHUTE 02';
    boardRoute.setAttribute('fill', '#f5a623');
    boardBar.setAttribute('fill', '#f5a623');
    boardBar.setAttribute('opacity', '0.95');
    lampIdle.setAttribute('fill', '#3d3320');
    lampScan.setAttribute('fill', '#ff3b2f');
    lampOk.setAttribute('fill', '#22c55e');
    hudDot.style.background = '#f5a623';
    hudState.textContent = 'DIVERTING';
    hudCount.textContent = '01 / 02';
    hudSpeed.textContent = '2.4 M/S';
  } else {
    boardId.textContent = '02 SORTED';
    boardId.setAttribute('fill', '#86efac');
    boardGrade.textContent = 'C1: 1 · C2: 1';
    boardGrade.setAttribute('fill', '#f4f1ea');
    boardRoute.textContent = 'CLEAR OK';
    boardRoute.setAttribute('fill', '#22c55e');
    boardBar.setAttribute('fill', '#22c55e');
    boardBar.setAttribute('opacity', '0.95');
    lampIdle.setAttribute('fill', '#3d3320');
    lampScan.setAttribute('fill', '#3a2020');
    lampOk.setAttribute('fill', '#22c55e');
    hudDot.style.background = '#22c55e';
    hudState.textContent = 'LOADED';
    hudCount.textContent = '02 / 02';
    hudSpeed.textContent = '2.4 M/S';
  }

  // Chute status LEDs & loaded tags
  chute1Led.setAttribute('fill', p >= 0.78 ? '#22c55e' : '#463232');
  chute2Led.setAttribute('fill', p >= 0.94 ? '#22c55e' : '#3f3624');
  loadedBadges.setAttribute('opacity', easeOut(seg(p, 0.91, 0.98)).toFixed(3));

  // Progress rail
  railFill.style.width = `${Math.min(100, p * 200).toFixed(1)}%`;
  railFill2.style.width = `${Math.max(0, (p - 0.5) * 200).toFixed(1)}%`;
  railPct.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduceMotion) {
  render(0.5);
} else {
  render(0);
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
