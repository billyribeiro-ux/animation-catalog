import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Tunables
const SCRUB = 0.6;
const EXCHANGE_X = 640;
const BATON_Y = 126;
const STRIDE_AMP = 14;

const $ = (sel) => document.querySelector(sel);

const pageA = $('#page-a');
const sideA = $('#side-a');
const sideB = $('#side-b');
const seam = $('#exchange-seam');

const runner1 = $('#runner-1');
const runner2 = $('#runner-2');
const shadowR1 = $('#shadow-r1');
const shadowR2 = $('#shadow-r2');
const baton = $('#baton');
const handoffPulse = $('#handoff-pulse');
const speedLines = $('#speed-lines');

const r1LegFront = $('#r1-leg-front');
const r1LegBack = $('#r1-leg-back');
const r1ArmPath = $('#r1-arm-path');
const r1Hand = $('#r1-hand');

const r2LegFront = $('#r2-leg-front');
const r2LegBack = $('#r2-leg-back');
const r2ArmPath = $('#r2-arm-path');
const r2Hand = $('#r2-hand');
const r2FrontHand = $('#r2-front-hand');

const zoneChip = $('#zone-chip');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

function render(progress) {
  const p = clamp01(progress);

  // Runner horizontal positions carefully choreographed for 3 iconic stops:
  // p=0.0 -> R1 approaches from left (300), R2 coiled ahead on right (900)
  // p=0.5 -> R1 (564) and R2 (716) match strides; hands meet EXACTLY at x=640!
  // p=1.0 -> R1 slows far left (210), R2 surges down backstretch right (960)
  let r1x;
  let r2x;
  if (p <= 0.5) {
    const t = p / 0.5;
    r1x = lerp(290, 564, smoothstep(0, 1, t));
    r2x = lerp(910, 716, smoothstep(0, 1, t));
  } else {
    const t = (p - 0.5) / 0.5;
    r1x = lerp(564, 210, smoothstep(0, 1, t));
    r2x = lerp(716, 980, smoothstep(0, 1, t));
  }

  // Slight vertical sprint bob synchronized with stride
  const stridePhase1 = p * Math.PI * 6;
  const stridePhase2 = p * Math.PI * 6 + 0.4;
  const bob1 = -Math.abs(Math.sin(stridePhase1)) * 6;
  const bob2 = -Math.abs(Math.sin(stridePhase2)) * 6;

  const r1y = 138 + bob1;
  const r2y = 138 + bob2;

  runner1.setAttribute('transform', `translate(${r1x.toFixed(1)}, ${r1y.toFixed(1)})`);
  runner2.setAttribute('transform', `translate(${r2x.toFixed(1)}, ${r2y.toFixed(1)})`);
  shadowR1.setAttribute('cx', r1x.toFixed(1));
  shadowR2.setAttribute('cx', r2x.toFixed(1));

  // Runner fade at endpoints for clear focus on active carrier
  runner1.setAttribute('opacity', lerp(1, 0.58, smoothstep(0.68, 1, p)).toFixed(3));
  runner2.setAttribute('opacity', lerp(0.86, 1, smoothstep(0.12, 0.46, p)).toFixed(3));

  // Articulated leg swings
  const leg1 = Math.sin(stridePhase1) * STRIDE_AMP;
  const leg2 = Math.sin(stridePhase2) * STRIDE_AMP;
  r1LegFront.setAttribute('transform', `rotate(${leg1.toFixed(1)}, 4, 26)`);
  r1LegBack.setAttribute('transform', `rotate(${(-leg1).toFixed(1)}, -8, 24)`);
  r2LegFront.setAttribute('transform', `rotate(${leg2.toFixed(1)}, 4, 26)`);
  r2LegBack.setAttribute('transform', `rotate(${(-leg2).toFixed(1)}, -8, 24)`);

  // Hand extension choreography so BOTH hands touch baton at (640, 126) when p=0.5!
  const reachFactor = Math.exp(-(((p - 0.5) / 0.24) ** 2));
  const r1HandLocalX = lerp(60, 76, reachFactor);
  const r1HandLocalY = lerp(-8, -12, reachFactor);
  r1ArmPath.setAttribute(
    'd',
    `M 14 -18 L ${(r1HandLocalX * 0.56).toFixed(1)} ${(r1HandLocalY - 3).toFixed(1)} L ${r1HandLocalX.toFixed(1)} ${r1HandLocalY.toFixed(1)}`
  );
  r1Hand.setAttribute('cx', r1HandLocalX.toFixed(1));
  r1Hand.setAttribute('cy', r1HandLocalY.toFixed(1));

  const r2HandLocalX = lerp(-44, -76, reachFactor);
  const r2HandLocalY = lerp(2, -12, reachFactor);
  r2ArmPath.setAttribute(
    'd',
    `M 4 -20 L ${(r2HandLocalX * 0.48).toFixed(1)} ${(r2HandLocalY - 2).toFixed(1)} L ${r2HandLocalX.toFixed(1)} ${r2HandLocalY.toFixed(1)}`
  );
  r2Hand.setAttribute('cx', r2HandLocalX.toFixed(1));
  r2Hand.setAttribute('cy', r2HandLocalY.toFixed(1));

  // Compute baton world coordinates (follows R1 -> pinned mid-hand at 640 -> locked inside R2 front hand)
  const r1WorldHandX = r1x + r1HandLocalX;
  const r1WorldHandY = r1y + r1HandLocalY;
  const r2WorldBackX = r2x + r2HandLocalX;
  const r2WorldBackY = r2y + r2HandLocalY;
  const r2WorldCarryX = r2x + 54;
  const r2WorldCarryY = r2y - 18;
  r2FrontHand.setAttribute('opacity', smoothstep(0.54, 0.72, p).toFixed(2));

  let bx;
  let by;
  let bRot;
  if (p < 0.5) {
    bx = r1WorldHandX;
    by = r1WorldHandY;
    bRot = lerp(-18, -4, smoothstep(0.2, 0.5, p));
  } else {
    const surgeT = smoothstep(0.54, 0.9, p);
    bx = lerp(r2WorldBackX, r2WorldCarryX, surgeT);
    by = lerp(r2WorldBackY, r2WorldCarryY, surgeT);
    bRot = lerp(-4, -22, surgeT);
  }
  baton.setAttribute('transform', `translate(${bx.toFixed(1)}, ${by.toFixed(1)}) rotate(${bRot.toFixed(1)})`);

  // Handoff contact pulse ring centered dynamically right on the locked baton at p=0.5
  const pulseAlpha = Math.exp(-(((p - 0.5) / 0.14) ** 2));
  const pulseScale = 0.85 + (1 - pulseAlpha) * 0.45;
  handoffPulse.setAttribute('opacity', pulseAlpha.toFixed(3));
  handoffPulse.setAttribute(
    'transform',
    `translate(${bx.toFixed(1)}, ${by.toFixed(1)}) scale(${pulseScale.toFixed(3)})`
  );

  // Speed streaks trail behind active baton carrier (R1 early, R2 late)
  const streakX = p < 0.5 ? r1x - 42 : r2x - 42;
  const streakAlpha = 0.25 + Math.abs(p - 0.5) * 1.1;
  speedLines.setAttribute('transform', `translate(${streakX.toFixed(1)}, ${(p < 0.5 ? r1y : r2y).toFixed(1)})`);
  speedLines.setAttribute('opacity', clamp01(streakAlpha).toFixed(3));

  // Upper editorial split seam driven directly by baton handoff progress:
  // p=0.0 -> seam off right edge (100%), View A owns entire band
  // p=0.5 -> seam razor-sharp at EXACT 50%, View A & View B cleanly flank it with zero sliced text!
  // p=1.0 -> seam off left edge (0%), View B owns entire band
  const seamPct = lerp(100, 0, smoothstep(0.0, 1.0, p));
  pageA.style.clipPath = `inset(0 ${(100 - seamPct).toFixed(2)}% 0 0)`;
  seam.style.left = `${seamPct.toFixed(2)}%`;
  seam.style.opacity = (p > 0.01 && p < 0.99 ? 1 : 0).toFixed(2);

  // Fade opposite telemetry blocks cleanly so nothing ever clashes near the seam at p=0.5
  sideA.style.opacity = (1 - smoothstep(0.18, 0.44, p)).toFixed(3);
  sideB.style.opacity = smoothstep(0.56, 0.82, p).toFixed(3);

  // Broadcast readout pill
  if (p < 0.34) {
    zoneChip.textContent = 'LEG 01 · APPROACHING ZONE';
  } else if (p < 0.66) {
    zoneChip.textContent = 'HANDOFF · BOTH HANDS LOCKED';
  } else {
    zoneChip.textContent = 'LEG 02 · BACKSTRETCH CLEAR';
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
