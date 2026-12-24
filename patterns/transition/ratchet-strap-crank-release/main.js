import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Tunables
const SCRUB = 0.6;
const STRAP_Y = 488;
const BUCKLE_BASE_X = 636;
const SLACK_SAG = 58;
const PINCH_PX = 82;
const CRANK_ANGLE = -56;

const $ = (sel) => document.querySelector(sel);

const viewOutWrap = $('#view-out-wrap');
const viewOut = $('#view-out');
const viewInHero = $('#in-hero');
const biteCrease = $('#bite-crease');
const protectors = $('#protectors');
const protectorLeft = $('#protector-left');
const protectorRight = $('#protector-right');
const stressTicks = $('#stress-ticks');

const strapGroup = $('#strap-group');
const strapLeftBase = $('#strap-left-base');
const strapLeftWeave = $('#strap-left-weave');
const strapLeftStripeA = $('#strap-left-stripe-a');
const strapLeftStripeB = $('#strap-left-stripe-b');
const strapLeftStitch = $('#strap-left-stitch');

const strapRightBase = $('#strap-right-base');
const strapRightWeave = $('#strap-right-weave');
const strapRightStripeA = $('#strap-right-stripe-a');
const strapRightStripeB = $('#strap-right-stripe-b');
const strapRightStitch = $('#strap-right-stitch');

const hookLeft = $('#hook-left');
const hookRight = $('#hook-right');
const buckle = $('#buckle');
const handlePivot = $('#handle-pivot');
const releaseLever = $('#release-lever');
const gearWheel = $('#gear-wheel');
const coilOuter = $('#coil-outer');
const coilMid = $('#coil-mid');
const pawl = $('#pawl');

const hudText = $('#hud-text');
const hudDot = $('#hud-dot');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeInCubic = (t) => t * t * t;

function buildRibbon(x0, y0, cx1, cy1, cx2, cy2, x1, y1, halfH) {
  const top = `M ${x0.toFixed(1)} ${(y0 - halfH).toFixed(1)} C ${cx1.toFixed(1)} ${(cy1 - halfH).toFixed(1)}, ${cx2.toFixed(1)} ${(cy2 - halfH).toFixed(1)}, ${x1.toFixed(1)} ${(y1 - halfH).toFixed(1)}`;
  const bot = `L ${x1.toFixed(1)} ${(y1 + halfH).toFixed(1)} C ${cx2.toFixed(1)} ${(cy2 + halfH).toFixed(1)}, ${cx1.toFixed(1)} ${(cy1 + halfH).toFixed(1)}, ${x0.toFixed(1)} ${(y0 + halfH).toFixed(1)} Z`;
  const mid = `M ${x0.toFixed(1)} ${y0.toFixed(1)} C ${cx1.toFixed(1)} ${cy1.toFixed(1)}, ${cx2.toFixed(1)} ${cy2.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  const stripeA = `M ${x0.toFixed(1)} ${(y0 - halfH * 0.56).toFixed(1)} C ${cx1.toFixed(1)} ${(cy1 - halfH * 0.56).toFixed(1)}, ${cx2.toFixed(1)} ${(cy2 - halfH * 0.56).toFixed(1)}, ${x1.toFixed(1)} ${(y1 - halfH * 0.56).toFixed(1)}`;
  const stripeB = `M ${x0.toFixed(1)} ${(y0 + halfH * 0.56).toFixed(1)} C ${cx1.toFixed(1)} ${(cy1 + halfH * 0.56).toFixed(1)}, ${cx2.toFixed(1)} ${(cy2 + halfH * 0.56).toFixed(1)}, ${x1.toFixed(1)} ${(y1 + halfH * 0.56).toFixed(1)}`;
  return { area: `${top} ${bot}`, mid, stripeA, stripeB };
}

function applyRibbon(isLeft, geom) {
  if (isLeft) {
    strapLeftBase.setAttribute('d', geom.area);
    strapLeftWeave.setAttribute('d', geom.area);
    strapLeftStripeA.setAttribute('d', geom.stripeA);
    strapLeftStripeB.setAttribute('d', geom.stripeB);
    strapLeftStitch.setAttribute('d', geom.mid);
  } else {
    strapRightBase.setAttribute('d', geom.area);
    strapRightWeave.setAttribute('d', geom.area);
    strapRightStripeA.setAttribute('d', geom.stripeA);
    strapRightStripeB.setAttribute('d', geom.stripeB);
    strapRightStitch.setAttribute('d', geom.mid);
  }
}

function buildPinchClipPath(pinchPx) {
  if (pinchPx < 0.5) return 'none';
  const leftEdge = (pinchPx / 1280) * 100;
  const rightEdge = 100 - leftEdge;
  const midPct = (STRAP_Y / 720) * 100;
  const topKnee = midPct - 32;
  const botKnee = midPct + 26;
  const pts = [
    '0% 0%',
    '100% 0%',
    `100% ${topKnee.toFixed(1)}%`,
    `${(100 - leftEdge * 0.45).toFixed(2)}% ${(midPct - 12).toFixed(1)}%`,
    `${rightEdge.toFixed(2)}% ${midPct.toFixed(1)}%`,
    `${(100 - leftEdge * 0.45).toFixed(2)}% ${(midPct + 12).toFixed(1)}%`,
    `100% ${botKnee.toFixed(1)}%`,
    '100% 100%',
    '0% 100%',
    `0% ${botKnee.toFixed(1)}%`,
    `${(leftEdge * 0.45).toFixed(2)}% ${(midPct + 12).toFixed(1)}%`,
    `${leftEdge.toFixed(2)}% ${midPct.toFixed(1)}%`,
    `${(leftEdge * 0.45).toFixed(2)}% ${(midPct - 12).toFixed(1)}%`,
    `0% ${topKnee.toFixed(1)}%`,
  ];
  return `polygon(${pts.join(', ')})`;
}

function render(progress) {
  const p = clamp01(progress);

  // Phase 1: 0 -> 0.56 (slack -> cranked tight)
  const cinchT = smoothstep(0.0, 0.52, p);
  // Phase 2: 0.56 -> 1.0 (release lever pops -> strap whips loose -> outgoing springs off)
  const releasePop = smoothstep(0.54, 0.66, p);
  const flyT = clamp01((p - 0.58) / 0.42);
  const flyEase = easeOutCubic(flyT);
  const flyAccel = easeInCubic(flyT);

  // Active tension rises smoothly then snaps to zero on release
  const tension = cinchT * (1 - smoothstep(0.56, 0.64, p));

  // Page waist cinch (inward bow around strap height)
  const pinch = PINCH_PX * tension;
  viewOut.style.clipPath = buildPinchClipPath(pinch);
  biteCrease.style.opacity = (tension * 0.92).toFixed(3);

  // Outgoing page lifts & springs off once strap lets go
  const outLiftY = -flyAccel * 108;
  const outScale = 1 - tension * 0.015 - flyT * 0.05;
  const outRot = flyT * -2.2;
  const outOpacity = 1 - smoothstep(0.66, 0.94, p);
  viewOutWrap.style.transform = `translate3d(0, ${outLiftY.toFixed(2)}%, 0) scale(${outScale.toFixed(4)}) rotate(${outRot.toFixed(2)}deg)`;
  viewOutWrap.style.opacity = outOpacity.toFixed(3);

  // Incoming hero settles slightly upward into full prominence
  const inLift = (1 - smoothstep(0.62, 1.0, p)) * 28;
  const inScale = 0.95 + smoothstep(0.62, 1.0, p) * 0.05;
  viewInHero.style.transform = `translate3d(0, ${inLift.toFixed(1)}px, 0) scale(${inScale.toFixed(4)})`;

  // Buckle position and handle articulation
  const sag = SLACK_SAG * (1 - cinchT);
  const bx = BUCKLE_BASE_X - cinchT * 52 + flyEase * 195;
  const by = STRAP_Y + sag * 0.72 + flyEase * 245;
  const buckleRot = (1 - cinchT) * 7 + flyEase * 28;
  buckle.setAttribute(
    'transform',
    `translate(${bx.toFixed(1)}, ${by.toFixed(1)}) rotate(${buckleRot.toFixed(1)})`
  );
  buckle.style.opacity = (1 - smoothstep(0.84, 1.0, p)).toFixed(3);

  // Crank handle lifts steeply under load, then snaps open on release
  const handleAngle = 8 * (1 - cinchT) + CRANK_ANGLE * cinchT + releasePop * 34;
  handlePivot.setAttribute('transform', `rotate(${handleAngle.toFixed(1)})`);

  // Release lever pops upward cleanly
  releaseLever.setAttribute(
    'transform',
    `translate(66, ${(-releasePop * 18).toFixed(1)}) rotate(${(releasePop * -22).toFixed(1)})`
  );

  // Spool gear spins and coils swell as webbing winds in
  const gearDeg = cinchT * 420 - flyEase * 360;
  gearWheel.setAttribute('transform', `rotate(${gearDeg.toFixed(1)})`);
  const coilR = 17 + cinchT * 11 - flyEase * 8;
  coilOuter.setAttribute('r', coilR.toFixed(1));
  coilMid.setAttribute('r', Math.max(8, coilR - 6).toFixed(1));
  pawl.setAttribute('transform', `rotate(${(-releasePop * 26).toFixed(1)}, -32, -26)`);

  // Corner protectors bite inward with the cinched page
  protectors.setAttribute('opacity', (tension * 0.96).toFixed(3));
  protectorLeft.setAttribute('transform', `translate(${(14 + pinch).toFixed(1)}, ${STRAP_Y})`);
  protectorRight.setAttribute('transform', `translate(${(1266 - pinch).toFixed(1)}, ${STRAP_Y})`);
  stressTicks.setAttribute('opacity', (smoothstep(0.28, 0.5, p) * (1 - smoothstep(0.55, 0.64, p))).toFixed(3));

  // Webbing geometry: slack catenary -> laser-taut -> flying curled recoil ends
  const halfH = 26 - tension * 3.5;
  const lxStart = 28 + pinch;
  const rxEnd = 1252 - pinch;
  hookLeft.setAttribute('transform', `translate(${(18 + pinch * 0.85).toFixed(1)}, ${STRAP_Y})`);
  hookRight.setAttribute('transform', `translate(${(1262 - pinch * 0.85).toFixed(1)}, ${STRAP_Y})`);

  if (flyT <= 0.001) {
    // Left side spans from left hook into buckle
    const lEnd = bx - 78;
    const leftGeom = buildRibbon(
      lxStart,
      STRAP_Y,
      lxStart + (lEnd - lxStart) * 0.34,
      STRAP_Y + sag * 1.12,
      lxStart + (lEnd - lxStart) * 0.68,
      STRAP_Y + sag * 1.05,
      lEnd,
      by,
      halfH
    );
    applyRibbon(true, leftGeom);

    // Right side spans from buckle to right hook
    const rStart = bx + 78;
    const rightGeom = buildRibbon(
      rStart,
      by,
      rStart + (rxEnd - rStart) * 0.32,
      STRAP_Y + sag * 1.05,
      rStart + (rxEnd - rStart) * 0.68,
      STRAP_Y + sag * 1.12,
      rxEnd,
      STRAP_Y,
      halfH
    );
    applyRibbon(false, rightGeom);
    hookLeft.style.opacity = '1';
    hookRight.style.opacity = '1';
    strapGroup.style.opacity = '1';
  } else {
    // Snap recoil: left and right straps whip wildly outward toward edges and curl cleanly in view
    const lWhipX = 118 + (1 - flyEase) * 410;
    const lWhipY = STRAP_Y + flyEase * 102;
    const leftCurl = buildRibbon(
      -20,
      STRAP_Y + 48,
      58,
      STRAP_Y - flyEase * 24,
      lWhipX * 0.88,
      lWhipY + 78,
      lWhipX,
      lWhipY - flyEase * 32,
      halfH * 0.88
    );
    applyRibbon(true, leftCurl);

    const rWhipX = 1162 - (1 - flyEase) * 380;
    const rWhipY = STRAP_Y + flyEase * 102;
    const rightCurl = buildRibbon(
      rWhipX,
      rWhipY - flyEase * 32,
      rWhipX + (1280 - rWhipX) * 0.25,
      rWhipY + 78,
      1222,
      STRAP_Y - flyEase * 24,
      1300,
      STRAP_Y + 48,
      halfH * 0.88
    );
    applyRibbon(false, rightCurl);

    hookLeft.style.opacity = (1 - smoothstep(0.65, 0.9, p)).toFixed(3);
    hookRight.style.opacity = (1 - smoothstep(0.65, 0.9, p)).toFixed(3);
    strapGroup.style.opacity = (0.96 - flyT * 0.1).toFixed(3);
  }

  // Readout status chip
  if (p < 0.14) {
    hudText.textContent = '0.0 kN · SLACK';
    hudDot.style.background = '#c9a66b';
  } else if (p < 0.56) {
    const kn = (18.4 * cinchT).toFixed(1);
    hudText.textContent = `${kn} kN · CINCHING`;
    hudDot.style.background = '#ff621c';
  } else if (p < 0.72) {
    hudText.textContent = 'PAWL RELEASED';
    hudDot.style.background = '#ffb020';
  } else {
    hudText.textContent = '0.0 kN · SPRUNG FREE';
    hudDot.style.background = '#4be08a';
  }
}

const proxy = { p: 0 };
const mm = gsap.matchMedia();

mm.add('(prefers-reduced-motion: no-preference)', () => {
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
});

mm.add('(prefers-reduced-motion: reduce)', () => {
  render(1);
});

render(0);
