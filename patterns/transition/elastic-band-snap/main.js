/**
 * Elastic band snap.
 * A thick slate rubber band stretched low across a sand page snaps upward to its top pins
 * on click. As it travels, the sand page rolls up behind it like a window blind to reveal
 * a teal page underneath, and the band rebounds once at the top before settling taut.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SNAP_DURATION = 1.88; // seconds from click to settled band at the top
const ANCHOR_Y = 44; // pixels from top edge where the left/right pins anchor the band
const STRETCH_RATIO = 0.86; // viewport height fraction of the stretched band apex
const BAND_THICKNESS = 22; // stroke width in pixels of the slate rubber band
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const sandPage = document.querySelector('[data-sand]');
const snapBtn = document.querySelector('.snap-trigger');
const resetBtn = document.querySelector('[data-reset]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

let width = 1280;
let height = 720;
let dpr = 1;
let isSnapped = false;

// anim.p runs 0 -> 1 over SNAP_DURATION
const anim = { p: 0 };

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function evalMotion(p) {
  const stretchedEdgeY = height * 0.81;
  const stretchedApexY = height * STRETCH_RATIO;
  const topY = ANCHOR_Y;

  // Phase 1 (0.00 -> 0.12): brief elastic quiver before release
  // Phase 2 (0.12 -> 0.72): main upward snap across the viewport (at p ~ 0.56 / 1.05s, band is mid-page!)
  // Phase 3 (0.72 -> 1.00): one crisp elastic rebound downward (+64px) then settling taut at ANCHOR_Y
  let edgeY = stretchedEdgeY;
  let bandApexY = stretchedApexY;
  let wakeY = height + 40;
  let rollRadius = 0;

  if (p <= 0.12) {
    const q = p / 0.12;
    const quiver = Math.sin(q * Math.PI * 2) * 7;
    edgeY = stretchedEdgeY;
    bandApexY = stretchedApexY + quiver;
    wakeY = height + 40;
    rollRadius = 0;
  } else if (p <= 0.72) {
    const u = (p - 0.12) / 0.6;
    const eased = Math.pow(u, 1.55);
    edgeY = stretchedEdgeY + (topY - stretchedEdgeY) * eased;
    // Center of the rubber band leads slightly ahead of its side anchors as it snaps upward
    const leadBow = Math.sin(u * Math.PI) * 34;
    bandApexY = edgeY - leadBow + (stretchedApexY - stretchedEdgeY) * (1 - u);
    // The sand blind rolls up closely behind the band's wake
    const wakeLag = Math.min(height, edgeY + 18 * (1 - eased * 0.5));
    wakeY = Math.max(0, Math.min(height, wakeLag));
    rollRadius = Math.sin(Math.min(1, u * 1.15) * Math.PI) * 34 + 14 * (1 - eased);
  } else {
    const r = (p - 0.72) / 0.28;
    // One clean damped rebound at the top, settling smoothly to 0 by r = 1
    const rebound = Math.sin(r * Math.PI) * Math.pow(1 - r, 1.35) * 76;
    edgeY = topY;
    bandApexY = topY + rebound;
    wakeY = 0;
    rollRadius = Math.max(0, (1 - r * 3.2) * 14);
  }

  return { edgeY, bandApexY, wakeY, rollRadius };
}

function drawRollerBlindWake(wakeY, rollRadius) {
  if (wakeY <= 2 || rollRadius <= 1) return;

  // Cast shadow onto the revealed teal page below the rolling edge
  const shadowH = rollRadius * 2.2;
  const shadowGrad = ctx.createLinearGradient(0, wakeY, 0, wakeY + shadowH);
  shadowGrad.addColorStop(0, 'rgba(4, 24, 28, 0.44)');
  shadowGrad.addColorStop(0.5, 'rgba(4, 24, 28, 0.18)');
  shadowGrad.addColorStop(1, 'rgba(4, 24, 28, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(0, wakeY, width, shadowH);

  // Cylindrical rolled sand sheet (curled blind tube with underside highlight + crease)
  const rollTop = wakeY - rollRadius * 1.5;
  const rollBottom = wakeY + rollRadius * 0.45;
  const rollGrad = ctx.createLinearGradient(0, rollTop, 0, rollBottom);
  rollGrad.addColorStop(0, '#c8baa0');
  rollGrad.addColorStop(0.28, '#f5eedf');
  rollGrad.addColorStop(0.58, '#dfd2b8');
  rollGrad.addColorStop(0.85, '#b6a78b');
  rollGrad.addColorStop(1, '#8c7e65');

  ctx.fillStyle = rollGrad;
  ctx.fillRect(0, rollTop, width, rollBottom - rollTop);

  // Crisp top seam where flat sand meets the rolling curl
  ctx.strokeStyle = 'rgba(28, 36, 43, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, rollTop);
  ctx.lineTo(width, rollTop);
  ctx.stroke();

  // Subtle highlight ridge along the cylinder
  ctx.strokeStyle = 'rgba(255, 253, 248, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, rollTop + (rollBottom - rollTop) * 0.3);
  ctx.lineTo(width, rollTop + (rollBottom - rollTop) * 0.3);
  ctx.stroke();
}

function drawSlateBand(edgeY, apexY, p) {
  const pinXLeft = 36;
  const pinXRight = width - 36;
  const topPinY = ANCHOR_Y;

  // Subtle vertical tension rails at the far left & right margins showing the snap path
  ctx.save();
  ctx.strokeStyle = p < 0.72 ? 'rgba(51, 64, 78, 0.26)' : 'rgba(244, 239, 228, 0.14)';
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(pinXLeft, topPinY);
  ctx.lineTo(pinXLeft, edgeY);
  ctx.moveTo(pinXRight, topPinY);
  ctx.lineTo(pinXRight, edgeY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Top anchor sockets
  [pinXLeft, pinXRight].forEach((px) => {
    ctx.save();
    ctx.fillStyle = '#202a34';
    ctx.beginPath();
    ctx.arc(px, topPinY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7b8c9c';
    ctx.beginPath();
    ctx.arc(px - 1.5, topPinY - 1.5, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Quadratic curve control point so the midpoint passes exactly through (width/2, apexY)
  const ctrlX = width * 0.5;
  const ctrlY = 2 * apexY - edgeY;

  const stretchNorm = clamp01((edgeY - topPinY) / (height * 0.81 - topPinY));
  const thickness = BAND_THICKNESS * (1 - stretchNorm * 0.12);

  // Drop shadow of the band onto the page beneath
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(14, 22, 28, 0.28)';
  ctx.lineWidth = thickness + 4;
  ctx.beginPath();
  ctx.moveTo(pinXLeft, edgeY + 10);
  ctx.quadraticCurveTo(ctrlX, ctrlY + 12, pinXRight, edgeY + 10);
  ctx.stroke();
  ctx.restore();

  // Main thick slate rubber band body
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#33404e';
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.moveTo(pinXLeft, edgeY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, pinXRight, edgeY);
  ctx.stroke();

  // Upper beveled specular edge on the rubber band
  ctx.strokeStyle = '#5a6c7e';
  ctx.lineWidth = thickness * 0.34;
  ctx.beginPath();
  ctx.moveTo(pinXLeft, edgeY - thickness * 0.22);
  ctx.quadraticCurveTo(ctrlX, ctrlY - thickness * 0.22, pinXRight, edgeY - thickness * 0.22);
  ctx.stroke();

  // Lower dark core shadow on the rubber band
  ctx.strokeStyle = '#1d262f';
  ctx.lineWidth = thickness * 0.22;
  ctx.beginPath();
  ctx.moveTo(pinXLeft, edgeY + thickness * 0.3);
  ctx.quadraticCurveTo(ctrlX, ctrlY + thickness * 0.3, pinXRight, edgeY + thickness * 0.3);
  ctx.stroke();
  ctx.restore();

  // Sliding slate end-caps on the band
  [pinXLeft, pinXRight].forEach((px) => {
    ctx.save();
    ctx.fillStyle = '#202a34';
    ctx.beginPath();
    ctx.arc(px, edgeY, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8fa0b0';
    ctx.beginPath();
    ctx.arc(px - 2, edgeY - 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Small brass/slate release pin at the apex while stretched
  if (p < 0.14) {
    const pinAlpha = Math.max(0, 1 - p / 0.14);
    ctx.save();
    ctx.globalAlpha = pinAlpha;
    ctx.fillStyle = '#202a34';
    ctx.beginPath();
    ctx.arc(width * 0.5, apexY + 14, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9be8b';
    ctx.beginPath();
    ctx.arc(width * 0.5, apexY + 14, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function render(p) {
  ctx.clearRect(0, 0, width, height);

  const { edgeY, bandApexY, wakeY, rollRadius } = evalMotion(p);

  // Clip the sand page strictly above the rolling wake so the teal page reveals cleanly below
  if (wakeY <= 1) {
    sandPage.style.clipPath = 'inset(0 0 100% 0)';
    sandPage.style.pointerEvents = 'none';
  } else if (wakeY >= height) {
    sandPage.style.clipPath = 'inset(0 0 0% 0)';
    sandPage.style.pointerEvents = 'auto';
  } else {
    const bottomInsetPx = Math.max(0, height - wakeY);
    sandPage.style.clipPath = `inset(0 0 ${bottomInsetPx.toFixed(1)}px 0)`;
    sandPage.style.pointerEvents = 'none';
  }

  drawRollerBlindWake(wakeY, rollRadius);
  drawSlateBand(edgeY, bandApexY, p);
}

function playTo(target) {
  gsap.killTweensOf(anim);
  isSnapped = target > 0.5;
  if (reduced) {
    anim.p = target;
    render(anim.p);
    return;
  }
  gsap.to(anim, {
    p: target,
    duration: target > 0.5 ? SNAP_DURATION : SNAP_DURATION * 0.72,
    ease: 'none',
    onUpdate: () => render(anim.p),
  });
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(anim.p);
}

snapBtn.addEventListener('click', () => {
  if (!isSnapped) playTo(1);
});

resetBtn.addEventListener('click', () => {
  if (isSnapped) playTo(0);
});

window.addEventListener('resize', resize);
resize();
