import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const DRAWER_MAX_X = 365; // px in SVG space at full shoved extension
const CATCH_AT = 0.34; // scroll progress where pin meets damper hook
const SCRUB = 0.65;

const drawerGroup = document.getElementById('drawerGroup');
const midRailGroup = document.getElementById('midRailGroup');
const damperPistonGroup = document.getElementById('damperPistonGroup');
const damperSpring = document.getElementById('damperSpring');
const damperFluid = document.getElementById('damperFluid');
const damperHook = document.getElementById('damperHook');
const motionStreaks = document.getElementById('motionStreaks');
const catchIndicator = document.getElementById('catchIndicator');
const seatedIndicator = document.getElementById('seatedIndicator');
const faceEdgeGlint = document.getElementById('faceEdgeGlint');
const drawerFloorShadow = document.getElementById('drawerFloorShadow');
const annDovetail = document.getElementById('annDovetail');
const curveActive = document.getElementById('curveActive');
const curveDot = document.getElementById('curveDot');

const phaseNum = document.getElementById('phaseNum');
const phaseLabel = document.getElementById('phaseLabel');
const phaseDeck = document.getElementById('phaseDeck');
const kickerDot = document.getElementById('kickerDot');
const velVal = document.getElementById('velVal');
const distVal = document.getElementById('distVal');
const gapVal = document.getElementById('gapVal');
const damperState = document.getElementById('damperState');
const progressFill = document.getElementById('progressFill');

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Travel fraction: fast free glide from 0..CATCH_AT, then exponential-like hydraulic deceleration
function travelRemaining(t) {
  if (t <= CATCH_AT) {
    const u = t / CATCH_AT;
    return 1 - 0.56 * u;
  }
  const u = (t - CATCH_AT) / (1 - CATCH_AT);
  const eased = 1 - Math.pow(1 - u, 2.7);
  return 0.44 * (1 - eased);
}

// Instantaneous velocity (mm/s) matching the drawn velocity curve
function velocityAt(t) {
  if (t <= CATCH_AT) {
    const u = t / CATCH_AT;
    return Math.round(480 - 95 * u * u);
  }
  const u = (t - CATCH_AT) / (1 - CATCH_AT);
  return Math.round(385 * Math.pow(1 - u, 2.4));
}

// Approximate SVG curve point for the marker dot
function chartPoint(t) {
  const x = 16 + t * 288;
  const v = velocityAt(t) / 480;
  const y = 68 - v * 35;
  return { x, y };
}

function render(rawT) {
  const t = clamp01(rawT);
  const rem = travelRemaining(t);
  const drawerX = rem * DRAWER_MAX_X;
  const midRailX = drawerX * 0.52;

  drawerGroup.setAttribute('transform', `translate(${drawerX.toFixed(2)}, 0)`);
  midRailGroup.setAttribute('transform', `translate(${midRailX.toFixed(2)}, 0)`);
  annDovetail.setAttribute('transform', `translate(${drawerX.toFixed(2)}, 0)`);

  // Floor shadow contracts cleanly under the moving box
  drawerFloorShadow.setAttribute('cx', (455 + drawerX * 0.48).toFixed(1));
  drawerFloorShadow.setAttribute('rx', (175 + drawerX * 0.55).toFixed(1));

  // Damper hook waits at x=122+156 when open, engages at CATCH_AT, then retracts piston inside oil barrel
  const damperProg = clamp01((t - CATCH_AT) / (1 - CATCH_AT));
  const maxPistonTravel = 84;
  // Wait smoothly at extended position until caught
  const hookSlide = -damperProg * maxPistonTravel;
  damperPistonGroup.setAttribute('transform', `translate(${hookSlide.toFixed(2)}, 0)`);

  // Spring compresses as piston slides home
  const springScale = 1 - damperProg * 0.62;
  damperSpring.setAttribute('transform', `translate(${(110 - damperProg * 14).toFixed(2)}, 18) scale(${springScale.toFixed(3)}, 1)`);

  // Hydraulic fluid bar glows orange during peak deceleration then calms at seat
  const fluidWidth = 18 + damperProg * 58;
  const engagePulse = damperProg > 0 && damperProg < 0.96 ? Math.sin(damperProg * Math.PI) : 0;
  damperFluid.setAttribute('width', fluidWidth.toFixed(1));
  damperFluid.setAttribute('opacity', (0.28 + engagePulse * 0.7).toFixed(2));
  damperHook.setAttribute('fill', damperProg > 0 ? '#d26a26' : '#8a5d3d');

  // Velocity streaks visible during fast free glide, fade swiftly on catch
  const streakAlpha = clamp01(1 - t / 0.42);
  motionStreaks.setAttribute('opacity', (streakAlpha * 0.92).toFixed(2));
  motionStreaks.setAttribute('transform', `translate(${(drawerX * 0.25).toFixed(1)}, 0)`);

  // Catch callout rings around damper hook peak around t = 0.5
  const catchAlpha = Math.sin(clamp01((t - 0.31) / 0.46) * Math.PI);
  catchIndicator.setAttribute('opacity', Math.pow(catchAlpha, 0.8).toFixed(2));

  // Seated callout & brass edge glint fade in gracefully for the final closed state
  const seatAlpha = clamp01((t - 0.82) / 0.16);
  seatedIndicator.setAttribute('opacity', seatAlpha.toFixed(2));
  faceEdgeGlint.setAttribute('opacity', (0.22 + seatAlpha * 0.68).toFixed(2));

  // Velocity profile curve sync
  curveActive.setAttribute('stroke-dashoffset', ((1 - t) * 100).toFixed(2));
  const pt = chartPoint(t);
  curveDot.setAttribute('cx', pt.x.toFixed(1));
  curveDot.setAttribute('cy', pt.y.toFixed(1));

  // Telemetry & copy updates
  const vel = velocityAt(t);
  const remMm = Math.round(rem * 380);
  velVal.textContent = String(vel);
  distVal.textContent = String(remMm);
  gapVal.textContent = String(2 + remMm);
  progressFill.style.width = `${(t * 100).toFixed(1)}%`;

  if (t < 0.33) {
    phaseNum.textContent = '01';
    phaseLabel.textContent = 'Shoved · Free glide';
    phaseDeck.textContent =
      'Shoved hard off full extension, the steel carriage drives the maple box inward until the catch pin meets the damper hook.';
    damperState.textContent = 'Standby';
    kickerDot.style.background = '#c46a2b';
    curveDot.setAttribute('fill', '#c46a2b');
  } else if (t < 0.84) {
    phaseNum.textContent = '02';
    phaseLabel.textContent = 'Catch · Decelerating';
    phaseDeck.textContent =
      'The nylon hook locks onto the brass pin and forces oil through the cylinder orifice, shedding momentum across the final stretch.';
    damperState.textContent = 'Active';
    kickerDot.style.background = '#d97a26';
    curveDot.setAttribute('fill', '#d97a26');
  } else {
    phaseNum.textContent = '03';
    phaseLabel.textContent = 'Seated · Flush 2 mm';
    phaseDeck.textContent =
      'Silent, zero rebound. The maple slab meets the carcass reveal on a crisp two-millimetre shadow line with every runner tucked home.';
    damperState.textContent = 'Seated';
    kickerDot.style.background = '#3f6d55';
    curveDot.setAttribute('fill', '#3f6d55');
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { t: 0 };

render(0);

gsap.to(proxy, {
  t: 1,
  ease: 'none',
  onUpdate: () => render(proxy.t),
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? false : SCRUB,
  },
});

window.addEventListener('resize', () => ScrollTrigger.refresh());
