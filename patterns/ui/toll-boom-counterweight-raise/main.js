import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const BOOM_OPEN_DEG = 82;
const PULLEY_R = 24;

// Mechanical anchors (match SVG coordinates exactly)
const PIVOT = { x: 538, y: 496 };
const ATTACH_R = 148;
const P1 = { x: 562, y: 224 };
const CW_TOP_REST = 272;

// Precompute rest cable distance from P1 to attachment point B at 0°
const B0_X = PIVOT.x + ATTACH_R;
const B0_Y = PIVOT.y;
const DIST_0 = Math.hypot(B0_X - P1.x, B0_Y - P1.y);

const boomPivot = document.getElementById('boomPivot');
const counterweight = document.getElementById('counterweight');
const cableVert = document.getElementById('cableVert');
const cableBoom = document.getElementById('cableBoom');
const pulleyP1Spokes = document.getElementById('pulleyP1Spokes');
const pulleyP2Spokes = document.getElementById('pulleyP2Spokes');
const boomTipLed = document.getElementById('boomTipLed');
const swayTicks = document.getElementById('swayTicks');

const sigRed = document.getElementById('sigRed');
const sigAmber = document.getElementById('sigAmber');
const sigGreen = document.getElementById('sigGreen');
const dispLed = document.getElementById('dispLed');

const ticketTop = document.getElementById('ticketTop');
const ticketBottom = document.getElementById('ticketBottom');
const tearBurst = document.getElementById('tearBurst');

const car = document.getElementById('car');
const wheelF = document.getElementById('wheelF');
const wheelR = document.getElementById('wheelR');
const headlightCone = document.getElementById('headlightCone');

const hudDot = document.getElementById('hudDot');
const hudSig = document.getElementById('hudSig');
const hudAngle = document.getElementById('hudAngle');
const hudWeight = document.getElementById('hudWeight');
const railFill = document.getElementById('railFill');
const railFill2 = document.getElementById('railFill2');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;

function render(p) {
  // 1. Boom arm swing angle (negative deg swings right-hand arm UP)
  let deg;
  if (p < 0.14) {
    deg = 0;
  } else if (p < 0.86) {
    deg = lerp(0, BOOM_OPEN_DEG, easeInOut(seg(p, 0.14, 0.86)));
  } else {
    // Gentle dampened sway settling upright before the next car
    const t = seg(p, 0.86, 1.0);
    deg = BOOM_OPEN_DEG + Math.sin(t * Math.PI * 2.2) * (1 - t) * 3.2;
  }
  const rad = (-deg * Math.PI) / 180;
  boomPivot.setAttribute('transform', `translate(${PIVOT.x} ${PIVOT.y}) rotate(${(-deg).toFixed(2)})`);

  // 2. Exact cable attachment point B on boom collar (148px from pivot)
  const bx = PIVOT.x + Math.cos(rad) * ATTACH_R;
  const by = PIVOT.y + Math.sin(rad) * ATTACH_R;

  // Shackle offset slightly above boom centerline
  const sx = bx + Math.sin(rad) * 12;
  const sy = by - Math.cos(rad) * 12;

  // Live cable distance from pulley P1 to shackle & real counterweight drop
  const dist = Math.hypot(sx - P1.x, sy - P1.y);
  const delta = Math.max(0, DIST_0 - dist);
  const cwTopY = Math.min(450, CW_TOP_REST + delta);

  // Tangent point on P1 facing shackle
  const angleToB = Math.atan2(sy - P1.y, sx - P1.x);
  const tanAngle = angleToB - Math.PI / 2;
  const p1Tx = P1.x + Math.cos(tanAngle) * PULLEY_R;
  const p1Ty = P1.y + Math.sin(tanAngle) * PULLEY_R;

  cableBoom.setAttribute('x1', p1Tx.toFixed(1));
  cableBoom.setAttribute('y1', p1Ty.toFixed(1));
  cableBoom.setAttribute('x2', sx.toFixed(1));
  cableBoom.setAttribute('y2', sy.toFixed(1));

  cableVert.setAttribute('y2', (cwTopY - 10).toFixed(1));
  counterweight.setAttribute('transform', `translate(266 ${cwTopY.toFixed(2)})`);

  // Rotate both sheave pulleys proportionally to cable travel
  const pulleyDeg = -((delta / PULLEY_R) * 180) / Math.PI;
  pulleyP1Spokes.setAttribute('transform', `rotate(${pulleyDeg.toFixed(1)})`);
  pulleyP2Spokes.setAttribute('transform', `rotate(${pulleyDeg.toFixed(1)})`);

  // 3. Paper ticket tear sequence
  if (p < 0.14) {
    ticketTop.setAttribute('opacity', '1');
    ticketBottom.setAttribute('opacity', '1');
    ticketBottom.setAttribute('transform', 'translate(485 492) rotate(0)');
    tearBurst.setAttribute('opacity', '0');
  } else if (p < 0.72) {
    const t = seg(p, 0.14, 0.72);
    ticketTop.setAttribute('opacity', (1 - t * 0.6).toFixed(2));
    ticketBottom.setAttribute('opacity', (1 - Math.max(0, t - 0.6) / 0.4).toFixed(2));
    const tx = 485 + Math.sin(t * Math.PI) * 34 + t * 24;
    const ty = 492 + easeOut(t) * 68;
    const tr = -18 * Math.sin(t * Math.PI * 1.4) + 14 * t;
    ticketBottom.setAttribute('transform', `translate(${tx.toFixed(1)} ${ty.toFixed(1)}) rotate(${tr.toFixed(1)})`);
    tearBurst.setAttribute('opacity', Math.sin(clamp01((p - 0.14) / 0.45) * Math.PI).toFixed(2));
  } else {
    ticketTop.setAttribute('opacity', '0');
    ticketBottom.setAttribute('opacity', '0');
    tearBurst.setAttribute('opacity', '0');
  }

  // 4. Signal masthead & HUD state
  if (p < 0.25) {
    sigRed.setAttribute('fill', '#ff3b2f');
    sigRed.setAttribute('filter', 'url(#glowLens)');
    sigAmber.setAttribute('fill', '#463718');
    sigAmber.removeAttribute('filter');
    sigGreen.setAttribute('fill', '#183d25');
    sigGreen.removeAttribute('filter');
    dispLed.setAttribute('fill', '#f0a202');
    boomTipLed.setAttribute('fill', '#ff3b2f');
    hudDot.style.background = '#e03329';
    hudSig.textContent = 'STOP';
    hudWeight.textContent = 'HIGH';
  } else if (p < 0.76) {
    sigRed.setAttribute('fill', '#4a1e1b');
    sigRed.removeAttribute('filter');
    sigAmber.setAttribute('fill', '#ffb703');
    sigAmber.setAttribute('filter', 'url(#glowLens)');
    sigGreen.setAttribute('fill', '#183d25');
    sigGreen.removeAttribute('filter');
    dispLed.setAttribute('fill', '#ffb703');
    boomTipLed.setAttribute('fill', '#ffb703');
    hudDot.style.background = '#f0a202';
    hudSig.textContent = 'RISING';
    hudWeight.textContent = 'MID';
  } else {
    sigRed.setAttribute('fill', '#4a1e1b');
    sigRed.removeAttribute('filter');
    sigAmber.setAttribute('fill', '#463718');
    sigAmber.removeAttribute('filter');
    sigGreen.setAttribute('fill', '#22c55e');
    sigGreen.setAttribute('filter', 'url(#glowLens)');
    dispLed.setAttribute('fill', '#22c55e');
    boomTipLed.setAttribute('fill', '#22c55e');
    hudDot.style.background = '#16a34a';
    hudSig.textContent = 'PASS';
    hudWeight.textContent = 'LOW';
  }

  swayTicks.setAttribute('opacity', easeOut(seg(p, 0.85, 0.98)).toFixed(2));
  hudAngle.textContent = `${Math.round(deg)}°`;

  // 5. Waiting coupe rolls forward past stop line once green approaches
  let carX;
  if (p < 0.52) {
    carX = lerp(1035, 1004, easeInOut(p / 0.52));
  } else {
    carX = lerp(1004, 756, easeInOut(seg(p, 0.52, 1.0)));
  }
  const wheelRot = ((carX - 1035) / 17) * (180 / Math.PI);
  car.setAttribute('transform', `translate(${carX.toFixed(1)} 552)`);
  wheelF.setAttribute('transform', `translate(-58 26) rotate(${wheelRot.toFixed(1)})`);
  wheelR.setAttribute('transform', `translate(62 26) rotate(${wheelRot.toFixed(1)})`);
  headlightCone.setAttribute('opacity', lerp(0.12, 0.34, seg(p, 0.4, 1.0)).toFixed(2));

  // Progress rail
  railFill.style.width = `${Math.min(100, p * 200).toFixed(1)}%`;
  railFill2.style.width = `${Math.max(0, (p - 0.5) * 200).toFixed(1)}%`;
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
