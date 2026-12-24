import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const track = document.getElementById('track');
const doorFront = document.getElementById('doorFront');
const doorBack = document.getElementById('doorBack');
const doorEdge = document.getElementById('doorEdge');
const handleGroup = document.getElementById('handleGroup');
const cavityGroup = document.getElementById('cavityGroup');
const spillWall = document.getElementById('spillWall');
const spillFloor = document.getElementById('spillFloor');
const beamCrack = document.getElementById('beamCrack');
const beamFlood = document.getElementById('beamFlood');
const crackSlit = document.getElementById('crackSlit');
const rimGlow = document.getElementById('rimGlow');
const suctionBands = document.getElementById('suctionBands');
const pullCue = document.getElementById('pullCue');
const mistGroup = document.getElementById('mistGroup');
const bands = ['band1', 'band2', 'band3', 'band4', 'band5'].map((id) =>
  document.getElementById(id)
);
const mists = ['mist1', 'mist2', 'mist3', 'mist4'].map((id) =>
  document.getElementById(id)
);

const hudState = document.getElementById('hudState');
const hudAngle = document.getElementById('hudAngle');
const hudVacuum = document.getElementById('hudVacuum');
const hudLight = document.getElementById('hudLight');
const meterFill = document.getElementById('meterFill');

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

const HINGE_X = 494;

const KNOBS = {
  scrub: 0.65,
  maxAngleDeg: 102,
  breakawayStart: 0.16,
  breakawayEnd: 0.56,
};

function render(p) {
  const t = clamp(p, 0, 1);

  // Non-linear door swing: stubborn creep under suction (0 -> 0.34), vivid crack breakaway (0.34 -> 0.56), full sweep (0.56 -> 1)
  let angleDeg = 0;
  if (t <= 0.34) {
    angleDeg = lerp(0, 12, smooth(0.06, 0.34, t));
  } else if (t <= 0.56) {
    angleDeg = lerp(12, 34, smooth(0.34, 0.56, t));
  } else {
    angleDeg = lerp(34, KNOBS.maxAngleDeg, smooth(0.56, 1.0, t));
  }

  // Front face swings outward toward right hinge axis: scaleX shrinks smoothly to 0 as door swings perpendicular
  const rad = (angleDeg * Math.PI) / 180;
  const frontScale = Math.max(0.02, Math.cos(rad));
  const frontSkewY = -Math.sin(rad) * 4.5;
  const showFront = angleDeg < 88;
  const showBack = angleDeg >= 48;

  // Handle flex under pull tension before pop
  const tension = smooth(0.06, 0.52, t) * (1 - smooth(0.56, 0.68, t));
  const handlePullX = -tension * 8;

  // Apply front door transform around right hinge x = 494
  doorFront.setAttribute(
    'transform',
    `translate(${HINGE_X}, 322) scale(${frontScale.toFixed(4)}, 1) skewY(${frontSkewY.toFixed(2)}) translate(${-HINGE_X}, -322)`
  );
  doorFront.setAttribute('opacity', showFront ? (angleDeg > 74 ? (88 - angleDeg) / 14 : 1).toFixed(3) : '0');
  handleGroup.setAttribute('transform', `translate(${handlePullX.toFixed(2)}, 0)`);

  // Door thickness edge visible when cracked ajar
  const edgeX = HINGE_X - 304 * frontScale;
  const edgeWidth = Math.sin(rad) * 20;
  const edgeVis = smooth(0.12, 0.45, t) * (1 - smooth(0.75, 0.92, t));
  doorEdge.setAttribute('opacity', edgeVis.toFixed(3));
  doorEdge.setAttribute(
    'points',
    `${edgeX.toFixed(1)},54 ${edgeX.toFixed(1)},590 ${(edgeX - edgeWidth).toFixed(1)},584 ${(edgeX - edgeWidth).toFixed(1)},60`
  );

  // Inner door face with condiment racks unfolds smoothly outward to the right
  const backProgress = smooth(0.52, 1.0, t);
  const backScale = Math.max(0.05, lerp(0.05, 1.0, backProgress));
  const backSkewY = lerp(12, 3.2, backProgress);
  doorBack.setAttribute('opacity', showBack ? smooth(0.46, 0.64, t).toFixed(3) : '0');
  doorBack.setAttribute(
    'transform',
    `translate(${HINGE_X}, 322) scale(${backScale.toFixed(4)}, 1) skewY(${backSkewY.toFixed(2)}) translate(${-HINGE_X}, -322)`
  );

  // Cavity light flood
  const crackEnergy = smooth(0.12, 0.46, t) * (1 - smooth(0.62, 0.84, t));
  const floodEnergy = smooth(0.42, 0.94, t);
  const cavityVis = clamp(smooth(0.14, 0.4, t) * 0.68 + smooth(0.4, 0.78, t) * 0.32);

  cavityGroup.setAttribute('opacity', cavityVis.toFixed(3));
  rimGlow.setAttribute('opacity', clamp(crackEnergy * 0.95 + floodEnergy).toFixed(3));

  // Slit beam while fighting seal
  const gapPx = Math.max(0, 196 - (edgeX - edgeWidth));
  crackSlit.setAttribute('x', (196 - Math.min(18, gapPx * 0.25)).toFixed(1));
  crackSlit.setAttribute('width', (6 + Math.min(46, gapPx * 0.78)).toFixed(1));
  crackSlit.setAttribute('opacity', (crackEnergy * 1.0).toFixed(3));

  beamCrack.setAttribute('opacity', (crackEnergy * 1.0).toFixed(3));
  beamFlood.setAttribute('opacity', (floodEnergy * 0.96).toFixed(3));

  // Kitchen spill illumination
  const spillAlpha = clamp(crackEnergy * 0.68 + floodEnergy * 1.0);
  spillWall.style.opacity = spillAlpha.toFixed(3);
  spillWall.style.transform = `scale(${lerp(0.84, 1.14, floodEnergy).toFixed(3)})`;
  spillFloor.style.opacity = (spillAlpha * 1.0).toFixed(3);
  spillFloor.style.transform = `translateX(${lerp(30, -30, floodEnergy).toFixed(1)}px) scaleX(${lerp(0.75, 1.2, floodEnergy).toFixed(3)})`;

  // Magnetic gasket suction bands stretching across the crack
  const bandAlpha = smooth(0.12, 0.36, t) * (1 - smooth(0.56, 0.64, t));
  suctionBands.setAttribute('opacity', bandAlpha.toFixed(3));
  const pullSpan = Math.min(68, Math.max(4, gapPx * 0.92));
  bands.forEach((band, i) => {
    const sway = Math.sin(t * 28 + i * 1.4) * tension * 3;
    const x2 = 196 - pullSpan + sway;
    const y = 130 + i * 90;
    band.setAttribute('x1', '196');
    band.setAttribute('y1', String(y));
    band.setAttribute('x2', x2.toFixed(1));
    band.setAttribute('y2', (y + (i % 2 === 0 ? 4 : -4) * tension).toFixed(1));
  });

  // Pull indicator cue during suction resistance
  pullCue.setAttribute('opacity', (tension * 0.95).toFixed(3));
  pullCue.setAttribute('transform', `translate(${(-tension * 18).toFixed(1)}, 0)`);

  // Cold mist drifting downward and leftward
  const mistAlpha = smooth(0.32, 0.9, t);
  mistGroup.setAttribute('opacity', (mistAlpha * 0.82).toFixed(3));
  mists.forEach((m, i) => {
    const dx = -lerp(0, 42 + i * 18, floodEnergy);
    const dy = lerp(0, 26 + i * 14, floodEnergy);
    const sc = lerp(0.55, 1.25 + i * 0.1, mistAlpha);
    m.setAttribute(
      'transform',
      `translate(${dx.toFixed(1)}, ${dy.toFixed(1)}) scale(${sc.toFixed(2)})`
    );
  });

  // Update telemetry HUD
  const vacKpa = t < 0.56 ? lerp(14.2, 5.4, smooth(0.08, 0.56, t)) : lerp(5.4, 0, smooth(0.56, 0.68, t));
  const lux = Math.round(lerp(0, 280, clamp(crackEnergy * 0.25 + floodEnergy * 0.92)));
  const stateLabel =
    t < 0.16 ? 'Sealed' : t < 0.58 ? 'Breakaway' : t < 0.85 ? 'Opening' : 'Flooded';

  hudState.textContent = stateLabel;
  hudAngle.textContent = `${Math.round(angleDeg)}°`;
  hudVacuum.textContent = vacKpa > 0.2 ? `${vacKpa.toFixed(1)} kPa gasket` : '0.0 kPa released';
  hudLight.textContent = `${lux} lx spill`;
  meterFill.style.transform = `scaleX(${clamp(0.06 + t * 0.94).toFixed(3)})`;
}

render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduced) {
  window.addEventListener(
    'scroll',
    () => {
      const max = Math.max(1, track.offsetHeight - window.innerHeight);
      render(window.scrollY / max);
    },
    { passive: true }
  );
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: KNOBS.scrub,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
