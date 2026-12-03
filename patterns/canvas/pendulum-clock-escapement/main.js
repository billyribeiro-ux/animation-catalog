/**
 * Pendulum Clock Escapement.
 * A mechanical anchor escapement driven by wall-clock time: a swinging pendulum rocks the
 * twin-jewel anchor fork while the raked escape wheel advances in crisp, stepped half-tooth
 * impulses synchronized to each beat.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TEETH = 18; // number of raked teeth on the escape wheel
const BEAT_SECONDS = 0.62; // duration of one tick (half pendulum cycle)
const SWING_DEG = 16; // maximum pendulum deflection in degrees
const IMPULSE_FRACTION = 0.32; // portion of each beat spent advancing the wheel
const WHEEL_RADIUS_RATIO = 0.24; // escape wheel outer radius relative to viewport height
const COLORS = {
  bg: '#0d0c0a',
  guide: 'rgba(242, 184, 75, 0.12)',
  wheelFill: '#241c11',
  wheelStroke: '#f5be54',
  wheelGlow: 'rgba(245, 190, 84, 0.28)',
  anchorFill: '#2b2926',
  anchorStroke: '#e6dfd3',
  ruby: '#ef3e5c',
  rod: '#b8aa95',
  bob: '#f2b84b',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const beatEl = document.querySelector('[data-beat]');
const swingEl = document.querySelector('[data-swing]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
const startTime = performance.now();

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// Smooth cubic ease with tiny mechanical lock settle
function impulseCurve(u) {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return u * u * (3 - 2 * u);
}

function drawEscapeWheel(cx, cy, radius, angle, flash) {
  const step = (Math.PI * 2) / TEETH;
  const innerR = radius * 0.74;
  const hubR = radius * 0.24;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // Outer radial glow ring on impulse
  ctx.strokeStyle = COLORS.wheelGlow;
  ctx.lineWidth = 10 + flash * 10;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.92, 0, Math.PI * 2);
  ctx.stroke();

  // Raked club teeth path
  ctx.beginPath();
  for (let i = 0; i < TEETH; i++) {
    const a0 = i * step;
    const aRoot = a0 + step * 0.08;
    const aTipLead = a0 + step * 0.42;
    const aTipTrail = a0 + step * 0.56;
    const aBack = a0 + step * 0.52;

    const rx = Math.cos(aRoot) * innerR;
    const ry = Math.sin(aRoot) * innerR;
    if (i === 0) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);

    ctx.lineTo(Math.cos(aTipLead) * radius, Math.sin(aTipLead) * radius);
    ctx.lineTo(Math.cos(aTipTrail) * (radius * 0.97), Math.sin(aTipTrail) * (radius * 0.97));
    ctx.lineTo(Math.cos(aBack) * innerR, Math.sin(aBack) * innerR);
  }
  ctx.closePath();
  ctx.fillStyle = COLORS.wheelFill;
  ctx.fill();
  ctx.strokeStyle = COLORS.wheelStroke;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Inner cutout ring and 5 radial spokes
  ctx.fillStyle = COLORS.bg;
  ctx.beginPath();
  ctx.arc(0, 0, innerR * 0.84, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 190, 84, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.strokeStyle = COLORS.wheelStroke;
  ctx.lineWidth = 5;
  for (let s = 0; s < 5; s++) {
    const sa = (s * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(sa) * hubR, Math.sin(sa) * hubR);
    ctx.lineTo(Math.cos(sa) * innerR * 0.85, Math.sin(sa) * innerR * 0.85);
    ctx.stroke();
  }

  // Center arbor jewel
  ctx.fillStyle = COLORS.wheelFill;
  ctx.beginPath();
  ctx.arc(0, 0, hubR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.wheelStroke;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = COLORS.ruby;
  ctx.beginPath();
  ctx.arc(0, 0, hubR * 0.34, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawAnchor(px, py, radius, swingRad) {
  const span = radius * 1.15;
  const drop = radius * 0.82;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(swingRad);

  // Twin-arm anchor body
  ctx.beginPath();
  ctx.moveTo(0, -radius * 0.22);
  ctx.quadraticCurveTo(-span * 0.65, radius * 0.05, -span, drop);
  ctx.lineTo(-span * 0.82, drop + radius * 0.16);
  ctx.quadraticCurveTo(-span * 0.45, radius * 0.26, 0, radius * 0.18);
  ctx.quadraticCurveTo(span * 0.45, radius * 0.26, span * 0.82, drop + radius * 0.16);
  ctx.lineTo(span, drop);
  ctx.quadraticCurveTo(span * 0.65, radius * 0.05, 0, -radius * 0.22);
  ctx.closePath();

  ctx.fillStyle = COLORS.anchorFill;
  ctx.fill();
  ctx.strokeStyle = COLORS.anchorStroke;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Ruby entry and exit pallet stones
  ctx.fillStyle = COLORS.ruby;
  ctx.beginPath();
  ctx.roundRect(-span * 1.02, drop - radius * 0.06, radius * 0.22, radius * 0.24, 3);
  ctx.roundRect(span * 0.8, drop - radius * 0.06, radius * 0.22, radius * 0.24, 3);
  ctx.fill();

  // Pivot cap
  ctx.fillStyle = '#e6dfd3';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.ruby;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.045, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function render(nowMs) {
  const elapsed = (nowMs - startTime) / 1000 + 0.18;
  const beatFloat = elapsed / BEAT_SECONDS;
  const beatIndex = Math.floor(beatFloat);
  const beatFrac = beatFloat - beatIndex;

  // Pendulum oscillates smoothly at one half-cycle per beat
  const swingMax = (SWING_DEG * Math.PI) / 180;
  const swingRad = Math.sin(beatFloat * Math.PI) * swingMax;

  // Escape wheel advances half a tooth per beat during the impulse phase
  const stepPhase = Math.min(1, beatFrac / IMPULSE_FRACTION);
  const wheelTeethAdvanced = (beatIndex + impulseCurve(stepPhase)) * 0.5;
  const wheelAngle = (wheelTeethAdvanced / TEETH) * Math.PI * 2;
  const flash = Math.sin(stepPhase * Math.PI);

  const cx = width * 0.68;
  const wheelR = Math.min(width * 0.18, height * WHEEL_RADIUS_RATIO);
  const wheelY = height * 0.54;
  const pivotY = wheelY - wheelR * 1.46;
  const rodLen = height * 0.64;

  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle technical horology layout circles and tick arc
  ctx.strokeStyle = COLORS.guide;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, wheelY, wheelR * 1.38, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, pivotY, rodLen, Math.PI * 0.5 - swingMax * 1.35, Math.PI * 0.5 + swingMax * 1.35);
  ctx.stroke();

  // Graduated degree marks along the bottom pendulum arc
  for (let d = -20; d <= 20; d += 4) {
    const a = Math.PI * 0.5 + (d * Math.PI) / 180;
    const len = d % 8 === 0 ? 12 : 6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (rodLen - len), pivotY + Math.sin(a) * (rodLen - len));
    ctx.lineTo(cx + Math.cos(a) * (rodLen + len), pivotY + Math.sin(a) * (rodLen + len));
    ctx.stroke();
  }

  // Swinging pendulum rod and weighted bob behind the wheel
  const bobX = cx + Math.sin(swingRad) * rodLen;
  const bobY = pivotY + Math.cos(swingRad) * rodLen;

  ctx.strokeStyle = COLORS.rod;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, pivotY);
  ctx.lineTo(bobX, bobY);
  ctx.stroke();

  ctx.fillStyle = COLORS.wheelFill;
  ctx.beginPath();
  ctx.arc(bobX, bobY, wheelR * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.bob;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = COLORS.bob;
  ctx.beginPath();
  ctx.arc(bobX, bobY, wheelR * 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Escape wheel and jewelled anchor pallet
  drawEscapeWheel(cx, wheelY, wheelR, wheelAngle, flash);
  drawAnchor(cx, pivotY, wheelR, swingRad * 0.72);

  beatEl.textContent = String(beatIndex).padStart(3, '0');
  const deg = (swingRad * 180) / Math.PI;
  swingEl.textContent = `${deg >= 0 ? '+' : ''}${deg.toFixed(1)}°`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(performance.now());

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
