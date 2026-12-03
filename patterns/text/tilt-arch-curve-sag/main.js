/**
 * Arch curve sag driven by scroll.
 *
 * Display lines are split into characters that ride a continuous parabolic arch span:
 * cresting high at scroll 0%, sagging heavily downward at 50%, and springing back into a
 * tilted rising rebound at 100%, with a live SVG structural curve tracing the baseline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the arch lags behind scroll
const ARCH_HEIGHT = 132; // px vertical rise/sag amplitude at span center
const MAX_TILT_X = 16; // deg forward/back perspective pitch
const MAX_TILT_Y = 18; // deg horizontal perspective yaw across the scroll
const REBOUND_SLOPE = 62; // px asymmetric lift across the span at the closing rise
// ---------------------------------------------------------------------------------------------

const group = document.querySelector('[data-group]');
const lineEls = [...document.querySelectorAll('[data-line]')];
const svg = document.querySelector('[data-svg]');
const guideEl = document.querySelector('[data-guide]');
const curveEl = document.querySelector('[data-curve]');
const curveSubEl = document.querySelector('[data-curve-sub]');
const deflectEl = document.querySelector('[data-deflect]');
const anchorL = document.querySelector('[data-anchor-l]');
const anchorR = document.querySelector('[data-anchor-r]');
const phaseEl = document.querySelector('[data-phase]');
const deflectionEl = document.querySelector('[data-deflection]');
const progressEl = document.querySelector('[data-progress]');

const lineData = [];
const state = { progress: 0 };

function evalCurve(u, arch, slope) {
  // u in [-1, 1]; positive arch lifts center upward (negative screen y)
  const parabola = 1 - u * u;
  const y = -arch * ARCH_HEIGHT * parabola + slope * u;
  // derivative dy/du for tangent rotation
  const dydu = 2 * arch * ARCH_HEIGHT * u + slope;
  return { y, dydu };
}

function measureLines() {
  lineData.forEach((entry) => {
    entry.chars.forEach((el) => {
      el.style.transform = 'none';
    });
  });
  const primaryRect = lineData[0].el.getBoundingClientRect();
  const sharedHalf = Math.max(1, primaryRect.width * 0.5);
  const sharedCenter = primaryRect.left + sharedHalf;

  lineData.forEach((entry) => {
    entry.halfWidth = sharedHalf;
    entry.offsets = entry.chars.map((el) => {
      const box = el.getBoundingClientRect();
      return (box.left + box.width * 0.5 - sharedCenter) / sharedHalf;
    });
  });
}

function renderArch(p) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);

  // Arch rises (+1) at p=0, sags deeply (-1.08) at p=0.5, rebounds (+0.82) asymmetrically at p=1.
  const baseWave = Math.cos(p * Math.PI * 2);
  const arch = baseWave < 0 ? baseWave * 1.08 : baseWave * (1 - 0.18 * p);
  const slope = p > 0.5 ? -REBOUND_SLOPE * ((p - 0.5) * 2) ** 1.4 : 0;

  const tiltX = arch * MAX_TILT_X;
  const tiltY = -12 + p * (MAX_TILT_Y * 1.7);
  const shiftY = -arch * 14;
  group.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;

  lineData.forEach((entry) => {
    const halfW = entry.halfWidth || 380;
    for (let i = 0; i < entry.chars.length; i++) {
      const u = entry.offsets[i] || 0;
      const { y, dydu } = evalCurve(u, arch, slope);
      const angleRad = Math.atan2(dydu, halfW);
      const angleDeg = (angleRad * 180) / Math.PI;
      const tensionScale = 1 + Math.max(0, -arch) * (1 - u * u) * 0.08;
      entry.chars[i].style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) rotate(${angleDeg.toFixed(2)}deg) scaleY(${tensionScale.toFixed(3)})`;
    }
  });

  // Update structural SVG span curves behind the letters.
  const spanHalf = Math.min(vw * 0.4, 490);
  const cx = vw * 0.5;
  const baseY = vh * 0.5 + 8;
  const leftX = cx - spanHalf;
  const rightX = cx + spanHalf;

  guideEl.setAttribute('x1', leftX.toFixed(1));
  guideEl.setAttribute('y1', baseY.toFixed(1));
  guideEl.setAttribute('x2', rightX.toFixed(1));
  guideEl.setAttribute('y2', baseY.toFixed(1));

  const leftEnd = evalCurve(-1, arch, slope);
  const rightEnd = evalCurve(1, arch, slope);
  const midPt = evalCurve(0, arch, slope);

  // Quadratic Bezier passing exactly through (0, midPt.y) uses control point y = 2*mid - 0.5*(yL+yR)
  const yL = baseY + leftEnd.y;
  const yR = baseY + rightEnd.y;
  const yMid = baseY + midPt.y;
  const ctrlY = 2 * yMid - 0.5 * (yL + yR);

  curveEl.setAttribute('d', `M ${leftX.toFixed(1)} ${yL.toFixed(1)} Q ${cx.toFixed(1)} ${ctrlY.toFixed(1)} ${rightX.toFixed(1)} ${yR.toFixed(1)}`);
  curveSubEl.setAttribute('d', `M ${leftX.toFixed(1)} ${(yL - 64).toFixed(1)} Q ${cx.toFixed(1)} ${(ctrlY - 64).toFixed(1)} ${rightX.toFixed(1)} ${(yR - 64).toFixed(1)}`);

  anchorL.setAttribute('cx', leftX.toFixed(1));
  anchorL.setAttribute('cy', yL.toFixed(1));
  anchorR.setAttribute('cx', rightX.toFixed(1));
  anchorR.setAttribute('cy', yR.toFixed(1));

  deflectEl.setAttribute('x1', cx.toFixed(1));
  deflectEl.setAttribute('y1', baseY.toFixed(1));
  deflectEl.setAttribute('x2', cx.toFixed(1));
  deflectEl.setAttribute('y2', yMid.toFixed(1));

  const pxDeflect = Math.round(arch * ARCH_HEIGHT);
  deflectionEl.textContent = `${pxDeflect >= 0 ? '+' : '-'}${String(Math.abs(pxDeflect)).padStart(3, '0')} px`;
  progressEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;

  if (p < 0.28) {
    phaseEl.textContent = '01 / CREST ARCH';
  } else if (p < 0.74) {
    phaseEl.textContent = '02 / GRAVITY SAG';
  } else {
    phaseEl.textContent = '03 / REBOUND RISE';
  }
}

document.fonts.ready.then(() => {
  lineEls.forEach((el) => {
    const split = SplitText.create(el, { type: 'chars', charsClass: 'char' });
    lineData.push({ el, chars: split.chars, offsets: [], halfWidth: 380 });
  });

  measureLines();
  renderArch(0);

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
  tl.to(state, {
    progress: 1,
    duration: 1,
    ease: 'none',
    onUpdate: () => renderArch(state.progress),
  }, 0);

  window.addEventListener('resize', () => {
    measureLines();
    renderArch(state.progress);
  });
});
