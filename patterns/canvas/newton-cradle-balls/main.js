/**
 * Precision 2D Newton's Cradle.
 *
 * Five chrome spheres hang from a machined steel gantry. Momentum transfers across the row
 * on each impact with subtle micro-recoil in the interior balls, velocity-scaled motion blur
 * ghosts, dynamic floor cast shadows and pre-rendered metallic sphere shading.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BALL_COUNT = 5; // number of suspended metallic spheres
const LIFT_COUNT = 1; // spheres released on each side (1 or 2)
const MAX_ANGLE = 0.66; // peak release angle in radians (~37.8 deg)
const PERIOD = 2.35; // full left-right-left oscillation period in seconds
const BLUR_STEPS = 10; // number of motion-blur ghost samples behind fast spheres
const IMPACT_SHOCK = 0.022; // subtle angular shock ripple through middle spheres on impact
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const angleEl = document.querySelector('[data-angle]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cx = 0;
let beamY = 0;
let rodLen = 260;
let radius = 34;
let floorY = 600;
let sphereSprite = null;
let spriteSize = 128;

function buildSphereSprite(r) {
  const pad = 6;
  const size = Math.ceil((r + pad) * 2 * DPR);
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const o = off.getContext('2d');
  const c = size * 0.5;
  const sr = r * DPR;

  // Base metallic chrome sphere gradient.
  o.save();
  o.beginPath();
  o.arc(c, c, sr, 0, Math.PI * 2);
  o.clip();

  const body = o.createRadialGradient(c - sr * 0.34, c - sr * 0.36, sr * 0.06, c, c, sr * 1.05);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.22, '#e8ecf2');
  body.addColorStop(0.48, '#8d96a3');
  body.addColorStop(0.74, '#2a2f38');
  body.addColorStop(0.92, '#5a534a');
  body.addColorStop(1, '#c8b69e');
  o.fillStyle = body;
  o.fillRect(0, 0, size, size);

  // Studio horizon reflection band.
  const band = o.createLinearGradient(0, c - sr, 0, c + sr);
  band.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  band.addColorStop(0.42, 'rgba(255, 255, 255, 0.04)');
  band.addColorStop(0.54, 'rgba(18, 20, 25, 0.34)');
  band.addColorStop(0.84, 'rgba(218, 174, 128, 0.24)');
  band.addColorStop(1, 'rgba(255, 245, 232, 0.36)');
  o.fillStyle = band;
  o.fillRect(0, 0, size, size);

  // Crisp primary specular highlight.
  const spec = o.createRadialGradient(
    c - sr * 0.34,
    c - sr * 0.36,
    0,
    c - sr * 0.34,
    c - sr * 0.36,
    sr * 0.42
  );
  spec.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  spec.addColorStop(0.35, 'rgba(255, 255, 255, 0.48)');
  spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
  o.fillStyle = spec;
  o.fillRect(0, 0, size, size);

  // Subtle rim bevel.
  o.strokeStyle = 'rgba(20, 22, 26, 0.28)';
  o.lineWidth = 1.4 * DPR;
  o.beginPath();
  o.arc(c, c, sr - 0.7 * DPR, 0, Math.PI * 2);
  o.stroke();
  o.restore();

  sphereSprite = off;
  spriteSize = size / DPR;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  cx = side ? width * 0.66 : width * 0.5;
  beamY = height * 0.19;
  rodLen = Math.min(height * 0.43, width * (side ? 0.24 : 0.36));
  radius = Math.max(17, Math.min(30, rodLen * 0.108));
  floorY = beamY + rodLen + radius * 2.5;
  buildSphereSprite(radius);
}

// Compute each ball's angle and angular velocity at time t.
const angles = new Float32Array(BALL_COUNT);
const omegas = new Float32Array(BALL_COUNT);
const pivotXs = new Float32Array(BALL_COUNT);

function sampleState(t, outAngles, outOmegas) {
  const w = (Math.PI * 2) / PERIOD;
  const phase = t * w;
  const s = Math.sin(phase);
  const c = Math.cos(phase);

  // Time since most recent zero-crossing impact for crisp contact shockwave.
  const halfT = PERIOD * 0.5;
  const sinceImpact = ((t % halfT) + halfT) % halfT;
  const impactDir = s >= 0 ? 1 : -1;
  const shockEnv = Math.exp(-sinceImpact * 14) * Math.sin(sinceImpact * 38);

  for (let i = 0; i < BALL_COUNT; i++) {
    let a = 0;
    let om = 0;
    if (s < 0 && i < LIFT_COUNT) {
      a = s * MAX_ANGLE;
      om = c * MAX_ANGLE * w;
    } else if (s > 0 && i >= BALL_COUNT - LIFT_COUNT) {
      a = s * MAX_ANGLE;
      om = c * MAX_ANGLE * w;
    } else {
      // Micro elastic recoil propagates softly across resting spheres right after collision.
      const dist = impactDir > 0 ? i : BALL_COUNT - 1 - i;
      a = impactDir * IMPACT_SHOCK * shockEnv * (0.45 + 0.14 * dist);
      om = 0;
    }
    outAngles[i] = a;
    outOmegas[i] = om;
  }
  return { sinceImpact, impactDir, activeAngle: s * MAX_ANGLE };
}

function render(now) {
  const t = now + 0.32; // start cleanly mid-swing on the first capture
  const state = sampleState(t, angles, omegas);

  const deg = (state.activeAngle * 180) / Math.PI;
  angleEl.textContent = `${deg >= 0 ? '+' : ''}${deg.toFixed(1)}°`;

  // Warm studio backdrop.
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f1ede5';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural drafting floor horizon & soft shadow base.
  const baseW = radius * BALL_COUNT * 2 + rodLen * 1.15;
  ctx.fillStyle = '#e7e1d6';
  ctx.fillRect(0, floorY, width, height - floorY);
  ctx.fillStyle = 'rgba(24, 23, 21, 0.1)';
  ctx.fillRect(0, floorY, width, 1);

  // Etched angle protractor arc behind the cradle.
  const arcCenterY = beamY;
  ctx.save();
  ctx.strokeStyle = 'rgba(24, 23, 21, 0.085)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.arc(cx, arcCenterY, rodLen, Math.PI * 0.5 - MAX_ANGLE - 0.12, Math.PI * 0.5 + MAX_ANGLE + 0.12);
  ctx.stroke();
  ctx.setLineDash([]);

  // Protractor ticks at -45, 0, +45 deg.
  for (const mark of [-MAX_ANGLE, 0, MAX_ANGLE]) {
    const x1 = cx + Math.sin(mark) * (rodLen - 10);
    const y1 = arcCenterY + Math.cos(mark) * (rodLen - 10);
    const x2 = cx + Math.sin(mark) * (rodLen + 14);
    const y2 = arcCenterY + Math.cos(mark) * (rodLen + 14);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();

  // Machined steel gantry frame sized wider than the peak swing envelope so spheres never cross the uprights.
  const span = (BALL_COUNT - 1) * radius * 2;
  const maxSwingReach = span * 0.5 + Math.sin(MAX_ANGLE) * rodLen + radius * 1.55;
  const frameHalf = Math.min(width * 0.31, maxSwingReach);
  const frameLeft = cx - frameHalf;
  const frameRight = cx + frameHalf;

  // Base plinth.
  ctx.fillStyle = '#201e1c';
  ctx.beginPath();
  ctx.roundRect(frameLeft - 18, floorY - 12, frameHalf * 2 + 36, 18, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(frameLeft - 14, floorY - 11, frameHalf * 2 + 28, 2);

  // Vertical uprights.
  ctx.strokeStyle = '#252321';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(frameLeft, floorY - 10);
  ctx.lineTo(frameLeft + 14, beamY);
  ctx.moveTo(frameRight, floorY - 10);
  ctx.lineTo(frameRight - 14, beamY);
  ctx.stroke();

  // Horizontal suspension beam.
  ctx.fillStyle = '#1d1c1a';
  ctx.beginPath();
  ctx.roundRect(frameLeft + 4, beamY - 7, frameHalf * 2 - 8, 14, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(frameLeft + 14, beamY - 5, frameHalf * 2 - 28, 2);

  // Brass corner pins.
  ctx.fillStyle = '#c47234';
  for (const px of [frameLeft + 14, frameRight - 14]) {
    ctx.beginPath();
    ctx.arc(px, beamY, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Compute pivots.
  const firstPivot = cx - ((BALL_COUNT - 1) * radius * 2) * 0.5;
  for (let i = 0; i < BALL_COUNT; i++) {
    pivotXs[i] = firstPivot + i * radius * 2;
  }

  // Dynamic cast shadows on the studio floor.
  for (let i = 0; i < BALL_COUNT; i++) {
    const a = angles[i];
    const bx = pivotXs[i] + Math.sin(a) * rodLen;
    const by = beamY + Math.cos(a) * rodLen;
    const lift = Math.max(0, (beamY + rodLen - by) / (rodLen * 0.35));
    const shadowAlpha = Math.max(0.05, 0.24 - lift * 0.14);
    const rx = radius * (0.95 + lift * 0.55);
    const ry = radius * (0.22 + lift * 0.1);
    ctx.fillStyle = `rgba(26, 22, 18, ${shadowAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(bx, floorY - 12, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw suspension wires first so metallic spheres sit cleanly in front of anchors.
  for (let i = 0; i < BALL_COUNT; i++) {
    const px = pivotXs[i];
    const a = angles[i];
    const bx = px + Math.sin(a) * rodLen;
    const by = beamY + Math.cos(a) * rodLen;

    // Twin V-wires (subtle depth cue).
    ctx.strokeStyle = 'rgba(34, 32, 30, 0.28)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(px - 6, beamY + 4);
    ctx.lineTo(bx, by - radius * 0.85);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(28, 27, 26, 0.62)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(px + 6, beamY + 4);
    ctx.lineTo(bx, by - radius * 0.85);
    ctx.stroke();

    // Brass eyelet on top of sphere.
    ctx.fillStyle = '#b45a24';
    ctx.beginPath();
    ctx.arc(bx, by - radius * 0.92, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle motion-blur ghost trail behind high-velocity spheres.
  const ghostHalf = spriteSize * 0.5;
  for (let i = 0; i < BALL_COUNT; i++) {
    const speed = Math.abs(omegas[i]);
    if (speed < 0.18) continue;
    const blurSpan = Math.min(0.11, speed * 0.048);
    const dir = Math.sign(omegas[i]);
    for (let s = BLUR_STEPS; s >= 1; s--) {
      const frac = s / BLUR_STEPS;
      const ga = angles[i] - dir * blurSpan * frac;
      // Do not bleed ghost past the collision contact wall.
      if ((i < LIFT_COUNT && ga > 0) || (i >= BALL_COUNT - LIFT_COUNT && ga < 0)) continue;
      const gx = pivotXs[i] + Math.sin(ga) * rodLen;
      const gy = beamY + Math.cos(ga) * rodLen;
      ctx.globalAlpha = (1 - frac) * 0.16;
      ctx.drawImage(sphereSprite, gx - ghostHalf, gy - ghostHalf, spriteSize, spriteSize);
    }
  }

  // Draw crisp metallic spheres.
  ctx.globalAlpha = 1;
  for (let i = 0; i < BALL_COUNT; i++) {
    const a = angles[i];
    const bx = pivotXs[i] + Math.sin(a) * rodLen;
    const by = beamY + Math.cos(a) * rodLen;
    ctx.drawImage(sphereSprite, bx - ghostHalf, by - ghostHalf, spriteSize, spriteSize);
  }

  // Crisp copper-white impulse ring at the impact interface right after collision.
  if (state.sinceImpact < 0.24) {
    const p = state.sinceImpact / 0.24;
    const contactIdx = state.impactDir > 0 ? LIFT_COUNT - 1 : BALL_COUNT - LIFT_COUNT - 1;
    const ix = (pivotXs[contactIdx] + pivotXs[contactIdx + 1]) * 0.5;
    const iy = beamY + rodLen;
    ctx.save();
    ctx.strokeStyle = `rgba(180, 90, 36, ${((1 - p) * 0.65).toFixed(3)})`;
    ctx.lineWidth = 2.2 * (1 - p * 0.6);
    ctx.beginPath();
    ctx.arc(ix, iy, radius * (0.3 + p * 1.15), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Ensure unused variable lint-cleanliness for baseW: subtle floor reflection rule.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.fillRect(cx - baseW * 0.35, floorY + 1, baseW * 0.7, 1);
}

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
