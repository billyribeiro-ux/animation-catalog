import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Cycle profile over scroll progress p in [0, 1]:
// p = 0.00 -> Foot approaching, pedal up (0), lid closed (0°)
// p = 0.50 -> Foot pressed firmly down (1), twin-bar lifting lid wide open (78°)
// p = 1.00 -> Foot pulled back, pedal returned, lid falling softly through damped catch (~16° ajar)
function motionState(p) {
  // Pedal depression (0..1)
  const press = smooth(0.10, 0.40, p) * (1 - smooth(0.62, 0.84, p));

  // Lid angle ratio (0..1 -> 0°..78°), holds high through mid-frame, then slow damped descent
  let lidRatio = 0;
  if (p < 0.46) {
    lidRatio = smooth(0.12, 0.44, p);
  } else if (p < 0.58) {
    lidRatio = 1;
  } else {
    // Exponential soft-close damping tail ending clearly ajar at ~18° (ratio ~0.23)
    const u = clamp((p - 0.58) / 0.42);
    lidRatio = lerp(1, 0.23, 1 - Math.pow(Math.max(0, 1 - u), 1.85));
  }

  // Damper catch activity glows strongest during the falling release phase
  const damping = smooth(0.60, 0.82, p);

  // Foot motion (approach -> press -> lift back clear)
  const approach = smooth(0.0, 0.36, p);
  const retract = smooth(0.60, 0.90, p);

  return { press, lidRatio, damping, approach, retract };
}

// Precompute reference lid response curve path inside mini HUD SVG
const curveX = (t) => 6 + t * 206;
const curveY = (r) => 58 - r * 46;
let targetD = '';
for (let i = 0; i <= 60; i++) {
  const t = i / 60;
  const st = motionState(t);
  targetD += `${i === 0 ? 'M' : 'L'} ${curveX(t).toFixed(1)} ${curveY(st.lidRatio).toFixed(1)} `;
}
document.getElementById('curveTarget').setAttribute('d', targetD);

// Cache SVG handles
const lidGroup = document.getElementById('lidGroup');
const bellcrankArm = document.getElementById('bellcrankArm');
const bellcrankHi = document.getElementById('bellcrankHi');
const pedalPad = document.getElementById('pedalPad');
const bar1 = document.getElementById('bar1');
const bar1Shadow = document.getElementById('bar1Shadow');
const bar2 = document.getElementById('bar2');
const bar2Shadow = document.getElementById('bar2Shadow');
const pinC1 = document.getElementById('pinC1');
const pinC2 = document.getElementById('pinC2');
const pinL1 = document.getElementById('pinL1');
const pinL2 = document.getElementById('pinL2');
const damperRod = document.getElementById('damperRod');
const damperRodHi = document.getElementById('damperRodHi');
const damperBridge = document.getElementById('damperBridge');
const damperPin = document.getElementById('damperPin');
const damperGlow = document.getElementById('damperGlow');
const damperChamber = document.getElementById('damperChamber');
const damperCallDot = document.getElementById('damperCallDot');
const damperCallSub = document.getElementById('damperCallSub');
const footGroup = document.getElementById('footGroup');
const footShadow = document.getElementById('footShadow');
const approachArc = document.getElementById('approachArc');
const approachHead = document.getElementById('approachHead');
const pressRing = document.getElementById('pressRing');
const lidArcActive = document.getElementById('lidArcActive');
const lidArcLabel = document.getElementById('lidArcLabel');
const dampArcs = document.getElementById('dampArcs');
const forceArrow = document.getElementById('forceArrow');
const fArrowLine = document.getElementById('fArrowLine');
const fArrowHead = document.getElementById('fArrowHead');
const cutawayHighlight = document.getElementById('cutawayHighlight');

const phaseDot = document.getElementById('phaseDot');
const phaseLabel = document.getElementById('phaseLabel');
const phaseAngle = document.getElementById('phaseAngle');
const hudState = document.getElementById('hudState');
const curveLive = document.getElementById('curveLive');
const curveDot = document.getElementById('curveDot');
const mPedal = document.getElementById('mPedal');
const mLid = document.getElementById('mLid');
const mDamp = document.getElementById('mDamp');
const railFill = document.getElementById('railFill');
const stopLabels = [
  document.getElementById('stop0'),
  document.getElementById('stop1'),
  document.getElementById('stop2'),
];

// Rigid mechanical constants
const F = { x: 552, y: 434 }; // Pedal fulcrum pivot
const H = { x: 714, y: 252 }; // Lid rear hinge pivot

function rotatePt(origin, dx, dy, deg) {
  const r = (deg * Math.PI) / 180;
  return {
    x: origin.x + dx * Math.cos(r) - dy * Math.sin(r),
    y: origin.y + dx * Math.sin(r) + dy * Math.cos(r),
  };
}

function render(progress) {
  const p = clamp(progress);
  const { press, lidRatio, damping, approach, retract } = motionState(p);
  const lidDeg = lidRatio * 78;

  // 1. Rotate domed steel lid around H = (714, 252)
  lidGroup.setAttribute('transform', `rotate(${lidDeg.toFixed(2)} ${H.x} ${H.y})`);

  // 2. Exact upper lid horn pins (rigidly attached to lid crank inside cavity)
  const L1 = rotatePt(H, -40, 12, lidDeg);
  const L2 = rotatePt(H, -18, 12, lidDeg);

  // 3. Rigid bellcrank lever pivoted at F = (552, 434)
  // Pedal front arm moves from tilted UP (+15°) down to pressed flat (-1°)
  const frontAngle = lerp(15, -1, press);
  const fRad = (frontAngle * Math.PI) / 180;
  const padX = F.x - 118 * Math.cos(fRad);
  const padY = F.y - 118 * Math.sin(fRad);

  // Rear linkage arm follows the same rigid lever + gentle upward offset
  const rearLift = lidRatio * 34 + press * 4 * (1 - damping);
  const C1 = { x: L1.x, y: 436 - rearLift };
  const C2 = { x: L2.x, y: 436 - rearLift };

  const crankPath = `M ${padX.toFixed(1)} ${padY.toFixed(1)} L ${F.x} ${F.y} L ${C1.x.toFixed(1)} ${C1.y.toFixed(1)} L ${C2.x.toFixed(1)} ${C2.y.toFixed(1)}`;
  bellcrankArm.setAttribute('d', crankPath);
  bellcrankHi.setAttribute('d', crankPath);

  pedalPad.setAttribute('transform', `translate(${padX.toFixed(1)}, ${padY.toFixed(1)}) rotate(${(-frontAngle * 0.5).toFixed(1)})`);

  // 4. Twin chrome push bars locked cleanly between C1->L1 and C2->L2
  bar1.setAttribute('x1', C1.x.toFixed(1));
  bar1.setAttribute('y1', C1.y.toFixed(1));
  bar1.setAttribute('x2', L1.x.toFixed(1));
  bar1.setAttribute('y2', L1.y.toFixed(1));
  bar1Shadow.setAttribute('x1', C1.x.toFixed(1));
  bar1Shadow.setAttribute('y1', C1.y.toFixed(1));
  bar1Shadow.setAttribute('x2', L1.x.toFixed(1));
  bar1Shadow.setAttribute('y2', L1.y.toFixed(1));

  bar2.setAttribute('x1', C2.x.toFixed(1));
  bar2.setAttribute('y1', C2.y.toFixed(1));
  bar2.setAttribute('x2', L2.x.toFixed(1));
  bar2.setAttribute('y2', L2.y.toFixed(1));
  bar2Shadow.setAttribute('x1', C2.x.toFixed(1));
  bar2Shadow.setAttribute('y1', C2.y.toFixed(1));
  bar2Shadow.setAttribute('x2', L2.x.toFixed(1));
  bar2Shadow.setAttribute('y2', L2.y.toFixed(1));

  pinC1.setAttribute('cx', C1.x.toFixed(1));
  pinC1.setAttribute('cy', C1.y.toFixed(1));
  pinC2.setAttribute('cx', C2.x.toFixed(1));
  pinC2.setAttribute('cy', C2.y.toFixed(1));
  pinL1.setAttribute('cx', L1.x.toFixed(1));
  pinL1.setAttribute('cy', L1.y.toFixed(1));
  pinL2.setAttribute('cx', L2.x.toFixed(1));
  pinL2.setAttribute('cy', L2.y.toFixed(1));

  // 5. Pneumatic soft-close damper piston coupled to bar 1 height
  const damperY = lerp(338, 286, lidRatio);
  const rodBottom = Math.min(358, damperY + 60);
  damperRod.setAttribute('y1', String(rodBottom));
  damperRod.setAttribute('y2', damperY.toFixed(1));
  damperRodHi.setAttribute('y1', String(rodBottom));
  damperRodHi.setAttribute('y2', damperY.toFixed(1));
  damperBridge.setAttribute('y1', damperY.toFixed(1));
  damperBridge.setAttribute('y2', damperY.toFixed(1));
  damperBridge.setAttribute('x2', C1.x.toFixed(1));
  damperPin.setAttribute('cy', damperY.toFixed(1));

  // Highlight pneumatic damper during catch/closing phase
  damperGlow.setAttribute('opacity', (damping * 0.42).toFixed(2));
  damperChamber.setAttribute('fill', damping > 0.2 ? '#ff7c2b' : '#4f565f');
  damperChamber.setAttribute('opacity', (0.45 + damping * 0.45).toFixed(2));
  damperCallDot.setAttribute('fill', damping > 0.2 ? '#c85c1f' : '#5b6066');
  damperCallSub.textContent =
    damping > 0.25
      ? 'Air-bleed resisting · catching'
      : lidRatio > 0.65
        ? 'Piston extended · primed'
        : 'Air-bleed cylinder · idle';

  cutawayHighlight.setAttribute('opacity', (0.14 + Math.max(press, damping) * 0.8).toFixed(2));

  // 6. Foot silhouette motion (approach -> press pedal -> pull cleanly back/up)
  const fx = lerp(322, 378, approach) - retract * 86;
  const fy = lerp(324, 405, approach) - retract * 72;
  const fRot = lerp(-18, -1, press) + retract * 15;
  footGroup.setAttribute('transform', `translate(${fx.toFixed(1)}, ${fy.toFixed(1)}) rotate(${fRot.toFixed(1)})`);
  footShadow.setAttribute('cx', (fx + 44).toFixed(1));
  footShadow.setAttribute('rx', lerp(56, 78, press * (1 - retract)).toFixed(1));
  footShadow.setAttribute('opacity', (0.08 + press * 0.14 * (1 - retract)).toFixed(2));

  // Approach guide arc fades once pressed
  const appAlpha = (1 - smooth(0.08, 0.3, p)).toFixed(2);
  approachArc.setAttribute('opacity', appAlpha);
  approachHead.setAttribute('opacity', appAlpha);

  // Press ring under toe at peak depression
  const ringAlpha = Math.sin(clamp((p - 0.34) / 0.24) * Math.PI);
  pressRing.setAttribute('cx', padX.toFixed(1));
  pressRing.setAttribute('cy', (padY - 4).toFixed(1));
  pressRing.setAttribute('r', (14 + ringAlpha * 18).toFixed(1));
  pressRing.setAttribute('opacity', (ringAlpha * 0.68).toFixed(2));

  // Active lid sweep arc indicator
  if (lidDeg > 2) {
    const startX = H.x - 216;
    const startY = H.y;
    const endPt = rotatePt(H, -216, 0, lidDeg);
    lidArcActive.setAttribute('d', `M ${startX} ${startY} A 216 216 0 0 1 ${endPt.x.toFixed(1)} ${endPt.y.toFixed(1)}`);
    lidArcLabel.textContent = `${Math.round(lidDeg)}°`;
    lidArcLabel.setAttribute('x', (endPt.x - 42).toFixed(1));
    lidArcLabel.setAttribute('y', (endPt.y + 8).toFixed(1));
    lidArcLabel.setAttribute('opacity', '1');
  } else {
    lidArcActive.setAttribute('d', '');
    lidArcLabel.setAttribute('opacity', '0');
  }

  // Soft-close deceleration arcs on catch phase
  dampArcs.setAttribute('opacity', (damping * 0.92).toFixed(2));

  // Force direction arrow inside cutaway spine (UP when lifting, DOWN during catch)
  if (press > 0.25 && damping < 0.2) {
    forceArrow.setAttribute('opacity', (press * 0.9).toFixed(2));
    fArrowLine.setAttribute('y1', '396');
    fArrowLine.setAttribute('y2', '334');
    fArrowHead.setAttribute('points', '704,342 709,326 714,342');
  } else if (damping > 0.2) {
    forceArrow.setAttribute('opacity', (damping * 0.95).toFixed(2));
    fArrowLine.setAttribute('y1', '326');
    fArrowLine.setAttribute('y2', '388');
    fArrowHead.setAttribute('points', '704,380 709,396 714,380');
  } else {
    forceArrow.setAttribute('opacity', '0');
  }

  // 7. Update HUD mini curve and metrics
  let liveD = '';
  const segs = 40;
  for (let i = 0; i <= segs; i++) {
    const t = (i / segs) * Math.max(0.01, p);
    const st = motionState(t);
    liveD += `${i === 0 ? 'M' : 'L'} ${curveX(t).toFixed(1)} ${curveY(st.lidRatio).toFixed(1)} `;
  }
  curveLive.setAttribute('d', liveD);
  curveDot.setAttribute('cx', curveX(p).toFixed(1));
  curveDot.setAttribute('cy', curveY(lidRatio).toFixed(1));

  const phase = p < 0.28 ? 'Foot Approach' : p < 0.64 ? 'Linkage Lift' : 'Damped Catch';
  phaseLabel.textContent = phase;
  phaseAngle.textContent = `${Math.round(lidDeg)}°`;
  phaseDot.style.background = p < 0.28 ? '#616870' : p < 0.64 ? '#c85c1f' : '#e07a32';
  hudState.textContent = p < 0.28 ? 'READY' : p < 0.64 ? 'OPEN' : 'CATCH';

  mPedal.textContent = `${Math.round(press * 100)}%`;
  mLid.textContent = `${Math.round(lidDeg)}°`;
  mDamp.textContent = damping > 0.25 ? 'Active' : lidRatio > 0.6 ? 'Armed' : 'Idle';

  railFill.style.width = `${(p * 100).toFixed(1)}%`;
  stopLabels[0].classList.toggle('is-active', p < 0.34);
  stopLabels[1].classList.toggle('is-active', p >= 0.34 && p < 0.72);
  stopLabels[2].classList.toggle('is-active', p >= 0.72);
}

render(0);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reducedMotion) {
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.65,
    },
  });
} else {
  window.addEventListener(
    'scroll',
    () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      render(max > 0 ? window.scrollY / max : 0);
    },
    { passive: true }
  );
}
