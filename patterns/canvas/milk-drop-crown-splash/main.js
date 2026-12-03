/**
 * Milk drop crown splash: a pure function of wall-clock phase renders an axisymmetric
 * perspective fluid crown, rim spikes, Worthington central jet, ballistic satellite droplets,
 * and expanding concentric surface ripples.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 3.8; // seconds per full drop-to-splash-to-calm cycle
const WARMUP = 0.08; // seconds into the cycle on load so frames span rising crown, peak jet & spray
const SPIKES = 16; // coronet peaks around the crown rim
const CROWN_MAX_R = 205; // maximum horizontal radius of the milk crown in px at 1280x720
const CROWN_MAX_H = 158; // maximum vertical height of the crown walls
const JET_MAX_H = 205; // height of the rebounding central Worthington jet
const GRAVITY = 380; // ballistic gravity for pinched satellite droplets
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const msOut = document.querySelector('[data-ms]');

// Deterministic per-spike variation so the crown feels organic like a real photograph.
const spikeData = Array.from({ length: SPIKES }, (_, i) => {
  const angle = (i / SPIKES) * Math.PI * 2 + 0.14;
  const jitter = Math.sin(i * 4.13) * 0.12 + Math.cos(i * 2.71) * 0.08;
  return {
    angle,
    heightScale: 1 + jitter,
    pinchTime: 0.24 + ((i * 7) % 5) * 0.025,
    speedRadial: 120 + ((i * 31) % 60),
    speedUp: 245 + ((i * 19) % 85),
    radius: 4.2 + ((i * 13) % 4) * 1.15,
    secondSpeedUp: 165 + ((i * 23) % 55),
    secondRadius: 2.5 + ((i * 11) % 3) * 0.75,
  };
});

let width = 1;
let height = 1;
let scale = 1;
let bgGrad = null;
let poolGrad = null;

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width / 1280, height / 720);

  bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#ebe5dc');
  bgGrad.addColorStop(0.56, '#ddd4c7');
  bgGrad.addColorStop(0.58, '#e8e2d8');
  bgGrad.addColorStop(1, '#cfc5b6');

  poolGrad = ctx.createRadialGradient(
    width * 0.57,
    height * 0.67,
    20 * scale,
    width * 0.57,
    height * 0.67,
    460 * scale
  );
  poolGrad.addColorStop(0, '#fdfbf7');
  poolGrad.addColorStop(0.52, '#f1ebe2');
  poolGrad.addColorStop(1, '#d8cfc0');
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);

function drawBead(x, y, r, stretchY = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, stretchY);
  // Base shadow underside of milk bead.
  ctx.fillStyle = '#c8bfb3';
  ctx.beginPath();
  ctx.arc(0, r * 0.14, r, 0, Math.PI * 2);
  ctx.fill();
  // Pure luminous milk body.
  ctx.fillStyle = '#fdfcf9';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
  ctx.fill();
  // Studio key-light specular glint.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.32, -r * 0.34, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function render(nowSec) {
  const t = (nowSec + WARMUP) % CYCLE;
  const cx = width * 0.57;
  const cy = height * 0.68;
  const perspY = 0.34; // vertical perspective squash of the circular pool plane

  // Studio cyclorama and horizon plane.
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Soft studio milk pool disc.
  ctx.fillStyle = poolGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 16 * scale, 560 * scale, 185 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  const impactAt = 0.52;
  const after = t - impactAt;

  // Telemetry display showing simulated high-speed strobe milliseconds after impact.
  const strobeMs = after >= 0 ? after * 26.5 : after * 18;
  msOut.textContent = `T ${strobeMs >= 0 ? '+' : '-'} ${Math.abs(strobeMs).toFixed(1).padStart(4, '0')} ms`;

  // Expanding concentric ripples on the milk surface after impact.
  if (after > 0) {
    for (let rIdx = 0; rIdx < 5; rIdx++) {
      const rt = after - rIdx * 0.24;
      if (rt <= 0 || rt > 2.9) continue;
      const p = rt / 2.9;
      const rad = (52 + Math.pow(p, 0.78) * 390) * scale;
      const alpha = (1 - p) * (1 - p) * 0.55;
      ctx.strokeStyle = `rgba(148, 134, 118, ${alpha * 0.65})`;
      ctx.lineWidth = (4.2 - p * 2.5) * scale;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4 * scale, rad, rad * perspY, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = (2.4 - p * 1.2) * scale;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 1 * scale, rad * 0.98, rad * perspY * 0.98, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Phase 1: Falling droplet prior to impact (and next droplet descending near cycle end).
  if (t < impactAt) {
    const p = t / impactAt;
    const dropY = cy - (1 - p * p) * 340 * scale;
    const r = 13 * scale;
    const stretch = 1 + p * 0.42;
    // Soft shadow growing on the milk pool beneath the descending drop.
    ctx.fillStyle = `rgba(128, 114, 98, ${0.06 + p * 0.16})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, (14 + (1 - p) * 16) * scale, (5 + (1 - p) * 5) * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    drawBead(cx, dropY, r, stretch);
  }

  if (after <= 0) return;

  // Crown expansion & collapse envelope.
  const crownLife = clamp01(after / 2.25);
  const crownRise = Math.sin(Math.pow(crownLife, 0.68) * Math.PI);
  const crownR = (38 + smooth(clamp01(after / 1.55)) * (CROWN_MAX_R - 38)) * scale;
  const crownH = CROWN_MAX_H * crownRise * scale;
  const flare = 1.18 + crownLife * 0.24;

  // Soft cast shadow under the erupting crown.
  if (crownRise > 0.02) {
    ctx.fillStyle = `rgba(130, 116, 100, ${crownRise * 0.22})`;
    ctx.beginPath();
    ctx.ellipse(cx + 18 * scale, cy + 12 * scale, crownR * 1.12, crownR * perspY * 1.05, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Helper to compute point on the scalloped crown rim at angle a.
  const rimPoint = (a) => {
    const spikeWave = Math.pow(0.5 + 0.5 * Math.cos(a * SPIKES), 2.4);
    const mod = 1 + 0.12 * Math.sin(a * 3 + 0.7);
    const localH = crownH * (0.58 + 0.52 * spikeWave * mod);
    const topR = crownR * (flare + 0.08 * spikeWave);
    return {
      x: cx + Math.cos(a) * topR,
      y: cy + Math.sin(a) * topR * perspY - localH,
      bx: cx + Math.cos(a) * crownR * 0.86,
      by: cy + Math.sin(a) * crownR * 0.86 * perspY,
    };
  };

  // Draw BACK half of crown wall (inner shaded cavity visible between spikes).
  if (crownRise > 0.02) {
    const steps = 64;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = Math.PI + (i / steps) * Math.PI;
      const pt = rimPoint(a);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    for (let i = steps; i >= 0; i--) {
      const a = Math.PI + (i / steps) * Math.PI;
      const pt = rimPoint(a);
      ctx.lineTo(pt.bx, pt.by);
    }
    ctx.closePath();
    const backGrad = ctx.createLinearGradient(cx, cy - crownH * 1.1, cx, cy);
    backGrad.addColorStop(0, '#f3eee6');
    backGrad.addColorStop(0.45, '#dad1c4');
    backGrad.addColorStop(1, '#bfb3a3');
    ctx.fillStyle = backGrad;
    ctx.fill();
  }

  // Central rebounding Worthington jet rising out of the impact crater.
  const jetT = after - 0.52;
  if (jetT > 0 && jetT < 2.35) {
    const jp = jetT / 2.35;
    const jEnv = Math.sin(Math.pow(jp, 0.72) * Math.PI);
    const jH = JET_MAX_H * jEnv * scale;
    const baseW = (24 - jp * 10) * scale;
    const neckW = (7.5 - jp * 3) * scale;

    ctx.beginPath();
    ctx.moveTo(cx - baseW, cy + 4 * scale);
    ctx.bezierCurveTo(cx - baseW * 0.5, cy - jH * 0.32, cx - neckW, cy - jH * 0.72, cx - neckW * 0.65, cy - jH);
    ctx.arc(cx, cy - jH, neckW * 0.65, Math.PI, 0, false);
    ctx.bezierCurveTo(cx + neckW, cy - jH * 0.72, cx + baseW * 0.5, cy - jH * 0.32, cx + baseW, cy + 4 * scale);
    ctx.closePath();

    const jetGrad = ctx.createLinearGradient(cx - baseW, cy, cx + baseW, cy);
    jetGrad.addColorStop(0, '#d8cfc3');
    jetGrad.addColorStop(0.32, '#ffffff');
    jetGrad.addColorStop(0.75, '#f2ece3');
    jetGrad.addColorStop(1, '#c5baab');
    ctx.fillStyle = jetGrad;
    ctx.fill();

    // Pinch-off apical bead hovering above the Worthington jet tip.
    if (jp > 0.24 && jp < 0.88) {
      const bp = (jp - 0.24) / 0.64;
      const beadY = cy - jH - Math.sin(bp * Math.PI) * 58 * scale - 10 * scale;
      drawBead(cx, beadY, (9.5 - bp * 3) * scale, 1.14);
    }
  }

  // Draw FRONT half of the milk crown wall with glossy studio rim highlights.
  if (crownRise > 0.02) {
    const steps = 64;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI;
      const pt = rimPoint(a);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    for (let i = steps; i >= 0; i--) {
      const a = (i / steps) * Math.PI;
      const pt = rimPoint(a);
      ctx.lineTo(pt.bx, pt.by);
    }
    ctx.closePath();
    const frontGrad = ctx.createLinearGradient(cx - crownR, cy - crownH, cx + crownR, cy + 20 * scale);
    frontGrad.addColorStop(0, '#f4efe7');
    frontGrad.addColorStop(0.28, '#ffffff');
    frontGrad.addColorStop(0.66, '#f6f1e9');
    frontGrad.addColorStop(1, '#cfc5b6');
    ctx.fillStyle = frontGrad;
    ctx.fill();

    // Rim specular highlight along the scalloped upper lip.
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI;
      const pt = rimPoint(a);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 2.6 * scale;
    ctx.stroke();
  }

  // Ballistic satellite droplets pinching off the tips of every crown spike.
  for (let i = 0; i < spikeData.length; i++) {
    const s = spikeData[i];
    const dt = after - s.pinchTime;
    if (dt <= 0) continue;

    // Launch point right at the spike tip at pinch time.
    const launchR = (38 + smooth(clamp01(s.pinchTime / 1.55)) * (CROWN_MAX_R - 38)) * 1.24 * scale;
    const launchH = CROWN_MAX_H * Math.sin(Math.pow(clamp01(s.pinchTime / 2.25), 0.68) * Math.PI) * 1.08 * s.heightScale * scale;
    const cosA = Math.cos(s.angle);
    const sinA = Math.sin(s.angle);

    // Primary satellite droplet.
    const rDist = launchR + s.speedRadial * dt * scale;
    const x1 = cx + cosA * rDist;
    const groundY1 = cy + sinA * rDist * perspY;
    const y1 = groundY1 - launchH - s.speedUp * dt * scale + 0.5 * GRAVITY * dt * dt * scale;
    if (y1 <= groundY1) {
      drawBead(x1, y1, s.radius * scale, 1.08);
    } else if (dt < 2.2) {
      // Micro splash ring where the satellite bead re-enters the milk pool.
      const splashAge = (y1 - groundY1) / (260 * scale);
      if (splashAge < 0.55) {
        const mr = (6 + splashAge * 44) * scale;
        ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - splashAge / 0.55) * 0.7})`;
        ctx.lineWidth = 1.4 * scale;
        ctx.beginPath();
        ctx.ellipse(x1, groundY1, mr, mr * perspY, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Secondary smaller trailing bead.
    const dt2 = dt - 0.12;
    if (dt2 > 0) {
      const rDist2 = launchR + s.speedRadial * 0.72 * dt2 * scale;
      const x2 = cx + cosA * rDist2;
      const groundY2 = cy + sinA * rDist2 * perspY;
      const y2 = groundY2 - launchH * 0.92 - s.secondSpeedUp * dt2 * scale + 0.5 * GRAVITY * dt2 * dt2 * scale;
      if (y2 <= groundY2) {
        drawBead(x2, y2, s.secondRadius * scale, 1);
      }
    }
  }
}

new ResizeObserver(resize).observe(hero);
resize();
render(0);

const startMs = performance.now();
function frame(nowMs) {
  render((nowMs - startMs) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
