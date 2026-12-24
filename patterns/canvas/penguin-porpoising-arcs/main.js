/**
 * Penguin Porpoising Arcs.
 * A 2D canvas cross-section of a Southern Ocean swell where a pod of penguins cycles
 * rhythmically through submerged runs, sweeping parabolic airborne leaps with spray sheets,
 * and clean knifing re-entries. Pure function of wall-clock seconds.
 */

// --- Tunables ---------------------------------------------------------------------------------
const POD_SIZE = 6;
const CYCLE_SECONDS = 3.8;
const LEAP_HEIGHT = 0.21; // peak airborne height above waterline (fraction of viewport height)
const WATERLINE = 0.57;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Staggered pod formation spanning across the Southern Ocean swell
const pod = Array.from({ length: POD_SIZE }, (_, i) => {
  const rank = i / (POD_SIZE - 1);
  return {
    xStart: 0.08 + rank * 0.56,
    phaseLag: (1 - rank) * 0.075,
    scale: 0.92 + (i % 3) * 0.11,
    depthBias: (i % 2 === 0 ? 1 : -1) * 0.022,
  };
});

// Subtle background tabular icebergs on the polar horizon
const bergs = [
  { x: 0.62, w: 0.17, h: 0.052 },
  { x: 0.84, w: 0.13, h: 0.038 },
];

let width = 1280;
let height = 720;
let dpr = 1;

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw(reduced ? 1.45 : 0);
}

// Rolling Southern Ocean surface swell at normalized x (0..1) and time t (seconds)
function swellY(nx, t) {
  const base = height * WATERLINE;
  const w1 = Math.sin(nx * Math.PI * 3.0 - t * 2.0) * height * 0.017;
  const w2 = Math.sin(nx * Math.PI * 6.2 - t * 3.2 + 1.1) * height * 0.006;
  return base + w1 + w2;
}

/**
 * Raw position (x, y) for a pod member at cycle phase `rawPhase` (unwrapped).
 * Sweeps strongly rightward (`spanX = 0.34 * width`) so airborne leaps form wide,
 * graceful parabolic arcs and body pitch aligns naturally with the velocity vector.
 */
function penguinPos(member, phase, t) {
  const spanX = 0.34;
  const nx = member.xStart + phase * spanX;
  const surf = swellY(nx, t);

  let y;
  let airborne = false;
  let leapProgress = 0;

  if (phase >= 0.22 && phase <= 0.62) {
    airborne = true;
    leapProgress = (phase - 0.22) / 0.4; // 0 = breach, 0.5 = apex, 1 = re-entry
    const arc = 4 * leapProgress * (1 - leapProgress);
    // Keep left-side birds slightly lower so they stay well clear of the top-left headline
    const leftClear = nx < 0.42 ? 0.72 : 1.0;
    const peak = height * LEAP_HEIGHT * member.scale * leftClear;
    y = surf - arc * peak;
  } else {
    // Hydrodynamic submerged curve beneath the swell
    const subU = phase < 0.22 ? (phase + 0.38) / 0.6 : (phase - 0.62) / 0.6;
    const diveDepth = height * (0.145 + member.depthBias);
    const wave = Math.sin(subU * Math.PI);
    y = surf + height * 0.016 + wave * diveDepth;
  }

  return { x: nx * width, y, nx, surf, airborne, leapProgress, phase };
}

function penguinKinematics(member, u, t) {
  const phase = ((u - member.phaseLag) % 1 + 1) % 1;
  const cur = penguinPos(member, phase, t);

  // Finite-difference tangent along the true screen-space trajectory
  const eps = 0.008;
  const pPrev = penguinPos(member, clamp(phase - eps, 0, 1), t);
  const pNext = penguinPos(member, clamp(phase + eps, 0, 1), t);
  const dx = Math.max(1, pNext.x - pPrev.x);
  const dy = pNext.y - pPrev.y;
  const angle = Math.atan2(dy, dx);

  return { ...cur, angle };
}

function drawSkyAndHorizon(t) {
  const sky = ctx.createLinearGradient(0, 0, 0, height * WATERLINE + 20);
  sky.addColorStop(0, '#bcced9');
  sky.addColorStop(0.55, '#d4e0e7');
  sky.addColorStop(1, '#e6eef2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height * WATERLINE + 30);

  // Distant polar tabular icebergs on the right horizon
  const horizonY = height * WATERLINE;
  for (const b of bergs) {
    const bx = b.x * width;
    const bw = b.w * width;
    const bh = b.h * height;
    ctx.fillStyle = 'rgba(244, 249, 252, 0.78)';
    ctx.beginPath();
    ctx.moveTo(bx - bw * 0.5, horizonY + 8);
    ctx.lineTo(bx - bw * 0.42, horizonY - bh);
    ctx.lineTo(bx + bw * 0.4, horizonY - bh * 0.94);
    ctx.lineTo(bx + bw * 0.5, horizonY + 8);
    ctx.closePath();
    ctx.fill();
  }

  // Far slate-blue ocean band behind the foreground swell
  ctx.fillStyle = '#536c7e';
  ctx.beginPath();
  ctx.moveTo(0, height * WATERLINE + 40);
  for (let i = 0; i <= 40; i++) {
    const nx = i / 40;
    const sy = height * (WATERLINE - 0.012) + Math.sin(nx * Math.PI * 2.8 - t * 1.4 + 0.8) * height * 0.011;
    ctx.lineTo(nx * width, sy);
  }
  ctx.lineTo(width, height * WATERLINE + 40);
  ctx.closePath();
  ctx.fill();
}

function drawSeaUnder(t) {
  const seaGrad = ctx.createLinearGradient(0, height * WATERLINE, 0, height);
  seaGrad.addColorStop(0, '#365063');
  seaGrad.addColorStop(0.28, '#263b4b');
  seaGrad.addColorStop(0.7, '#192935');
  seaGrad.addColorStop(1, '#101b24');

  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let i = 0; i <= 56; i++) {
    const nx = i / 56;
    ctx.lineTo(nx * width, swellY(nx, t));
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fillStyle = seaGrad;
  ctx.fill();

  // Soft diagonal underwater sun shafts
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 6; i++) {
    const rx = width * (0.14 + i * 0.16) + Math.sin(t * 0.6 + i) * 16;
    const rayW = width * 0.055;
    const rayGrad = ctx.createLinearGradient(rx, height * WATERLINE, rx + 70, height);
    rayGrad.addColorStop(0, 'rgba(182, 214, 228, 0.13)');
    rayGrad.addColorStop(1, 'rgba(120, 162, 182, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(rx, height * WATERLINE - 10);
    ctx.lineTo(rx + rayW, height * WATERLINE - 10);
    ctx.lineTo(rx + rayW + 110, height);
    ctx.lineTo(rx + 60, height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSurfaceCrest(t) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= 56; i++) {
    const nx = i / 56;
    const y = swellY(nx, t);
    if (i === 0) ctx.moveTo(nx * width, y);
    else ctx.lineTo(nx * width, y);
  }
  ctx.strokeStyle = 'rgba(232, 243, 248, 0.78)';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i <= 56; i++) {
    const nx = i / 56;
    const y = swellY(nx, t) + 5;
    if (i === 0) ctx.moveTo(nx * width, y);
    else ctx.lineTo(nx * width, y);
  }
  ctx.strokeStyle = 'rgba(138, 182, 202, 0.34)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore();
}

function drawBubbleTrail(member, k, t) {
  ctx.save();
  const samples = 18;
  // Continuous translucent slipstream ribbon behind submerged penguin
  ctx.beginPath();
  let started = false;
  for (let s = 0; s <= samples; s++) {
    const pPhase = k.phase - s * 0.011;
    if (pPhase < 0) break;
    const prev = penguinPos(member, pPhase, t);
    if (prev.airborne) {
      if (started) break;
      continue;
    }
    if (!started) {
      ctx.moveTo(prev.x, prev.y);
      started = true;
    } else {
      ctx.lineTo(prev.x, prev.y);
    }
  }
  if (started) {
    ctx.strokeStyle = 'rgba(194, 228, 240, 0.26)';
    ctx.lineWidth = 7 * member.scale;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Sparkling individual air bubbles rising slightly behind the tail
  for (let s = 1; s <= samples; s++) {
    const pPhase = k.phase - s * 0.011;
    if (pPhase < 0) break;
    const prev = penguinPos(member, pPhase, t);
    if (prev.airborne) continue;
    const fade = 1 - s / (samples + 1);
    const r = (2.4 + (s % 3) * 1.5) * member.scale * fade;
    const driftY = -s * 0.7 + Math.sin(s * 2.3 + member.xStart * 20) * 4.5 * (1 - fade);
    ctx.fillStyle = `rgba(222, 242, 250, ${fade * 0.62})`;
    ctx.beginPath();
    ctx.arc(prev.x, prev.y + driftY, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSpraySheet(member, k, t) {
  // Translucent curved spray sheet & droplets peeled off the waterline along the parabolic leap
  if (k.airborne) {
    ctx.save();
    const trailSteps = 16;
    const pts = [];
    for (let i = 0; i <= trailSteps; i++) {
      const pPhase = k.phase - i * 0.014;
      if (pPhase < 0.22) break;
      const prev = penguinPos(member, pPhase, t);
      if (prev.airborne) pts.push({ x: prev.x, y: prev.y, i });
    }

    if (pts.length > 1) {
      // Soft wide spray veil curving underneath the parabolic arc
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let j = 1; j < pts.length; j++) {
        ctx.lineTo(pts[j].x, pts[j].y + pts[j].i * 1.1);
      }
      for (let j = pts.length - 1; j >= 0; j--) {
        ctx.lineTo(pts[j].x - pts[j].i * 0.8, pts[j].y + pts[j].i * 3.8 + 4);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(242, 250, 254, 0.42)';
      ctx.fill();

      // Crisp upper spray ribbon
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let j = 1; j < pts.length; j++) {
        ctx.lineTo(pts[j].x, pts[j].y + pts[j].i * 1.3);
      }
      ctx.strokeStyle = 'rgba(248, 252, 255, 0.76)';
      ctx.lineWidth = 3.2 * member.scale;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Scattered bright spray droplets falling beneath the arc
      for (let j = 1; j < pts.length; j++) {
        const pt = pts[j];
        const alpha = (1 - j / pts.length) * 0.85;
        ctx.fillStyle = `rgba(250, 253, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(pt.x - j * 1.2, pt.y + j * 3.2 + Math.sin(j * 2.7) * 4, (2.6 - j * 0.1) * member.scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Angled surface splash crown at breach (phase ~0.22) and re-entry (phase ~0.62)
  const breachDist = Math.abs(k.phase - 0.23);
  const entryDist = Math.abs(k.phase - 0.63);
  const isEntry = entryDist < breachDist;
  const splashStrength = Math.max(
    clamp(1 - breachDist / 0.085, 0, 1),
    clamp(1 - entryDist / 0.1, 0, 1)
  );

  if (splashStrength > 0.05) {
    const sx = k.x;
    const sy = k.surf;
    ctx.save();
    for (let j = -3; j <= 3; j++) {
      // Lean splash forward on breach, fan symmetrically on clean re-entry
      const lean = isEntry ? 0 : 0.25;
      const fanAngle = -Math.PI * 0.5 + lean + j * 0.28;
      const reach = (28 + (3 - Math.abs(j)) * 13) * splashStrength * member.scale;
      const ex = sx + Math.cos(fanAngle) * reach;
      const ey = sy + Math.sin(fanAngle) * reach;
      ctx.strokeStyle = `rgba(244, 250, 253, ${splashStrength * 0.84})`;
      ctx.lineWidth = 2.6 * member.scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx + j * 5, sy);
      ctx.quadraticCurveTo(sx + j * 11, sy - reach * 0.62, ex, ey);
      ctx.stroke();

      ctx.fillStyle = `rgba(250, 253, 255, ${splashStrength * 0.9})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 2.5 * member.scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawPenguin(k, scale) {
  const L = 74 * scale;
  const H = 25 * scale;

  ctx.save();
  ctx.translate(k.x, k.y);
  ctx.rotate(k.angle);

  if (!k.airborne) {
    ctx.globalAlpha = 0.94;
  }

  // Gleaming streamlined white belly
  ctx.fillStyle = k.airborne ? '#f7fafc' : '#d2e6f0';
  ctx.beginPath();
  ctx.moveTo(L * 0.52, 0);
  ctx.quadraticCurveTo(L * 0.14, H * 0.98, -L * 0.44, H * 0.28);
  ctx.lineTo(-L * 0.52, 0);
  ctx.quadraticCurveTo(0, -H * 0.1, L * 0.52, 0);
  ctx.closePath();
  ctx.fill();

  // Subtle shadow edge along lower belly for volume
  ctx.strokeStyle = k.airborne ? 'rgba(130, 158, 176, 0.45)' : 'rgba(26, 46, 62, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Sleek jet-black dorsal back & head
  ctx.fillStyle = k.airborne ? '#101820' : '#0e1b25';
  ctx.beginPath();
  ctx.moveTo(L * 0.52, 0);
  ctx.quadraticCurveTo(L * 0.2, -H * 0.94, -L * 0.46, -H * 0.28);
  ctx.lineTo(-L * 0.56, H * 0.05);
  ctx.quadraticCurveTo(-L * 0.2, H * 0.03, L * 0.2, H * 0.06);
  ctx.quadraticCurveTo(L * 0.4, H * 0.06, L * 0.52, 0);
  ctx.closePath();
  ctx.fill();

  // Tapered beak
  ctx.fillStyle = '#e08d42';
  ctx.beginPath();
  ctx.moveTo(L * 0.48, -H * 0.12);
  ctx.lineTo(L * 0.72, H * 0.02);
  ctx.lineTo(L * 0.46, H * 0.12);
  ctx.closePath();
  ctx.fill();

  // Warm golden-amber ear patch
  ctx.fillStyle = k.airborne ? '#f0b654' : '#b89a56';
  ctx.beginPath();
  ctx.ellipse(L * 0.29, -H * 0.08, L * 0.075, H * 0.16, 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Swept hydrofoil flipper
  ctx.fillStyle = '#18242e';
  ctx.beginPath();
  ctx.moveTo(L * 0.08, H * 0.04);
  ctx.quadraticCurveTo(-L * 0.1, H * 0.88, -L * 0.34, H * 0.72);
  ctx.quadraticCurveTo(-L * 0.12, H * 0.36, -L * 0.04, H * 0.02);
  ctx.closePath();
  ctx.fill();

  // Tail & tucked feet
  ctx.fillStyle = '#141e27';
  ctx.beginPath();
  ctx.moveTo(-L * 0.46, -H * 0.16);
  ctx.lineTo(-L * 0.66, -H * 0.05);
  ctx.lineTo(-L * 0.56, H * 0.22);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function updatePhaseLabel(u) {
  let label = 'Submerged Run';
  if (u >= 0.24 && u < 0.56) label = 'Leap Apex · Breath';
  else if (u >= 0.56 && u < 0.82) label = 'Clean Re-Entry';
  if (phaseEl.textContent !== label) {
    phaseEl.textContent = label;
  }
}

function draw(tSeconds) {
  // Phase offset 0.06 aligns:
  // ~0.35s -> submerged run (u ~ 0.15)
  // ~1.40s -> leap apex (u ~ 0.43)
  // ~2.45s -> clean re-entry (u ~ 0.70)
  const u = ((tSeconds / CYCLE_SECONDS) + 0.06) % 1;

  ctx.save();
  ctx.scale(dpr, dpr);

  drawSkyAndHorizon(tSeconds);
  drawSeaUnder(tSeconds);

  const states = pod.map((member) => ({
    member,
    k: penguinKinematics(member, u, tSeconds),
  }));

  // Draw submerged bubble trails & submerged penguins behind the surface crest
  for (const { member, k } of states) {
    drawBubbleTrail(member, k, tSeconds);
    if (!k.airborne) drawPenguin(k, member.scale);
  }

  drawSurfaceCrest(tSeconds);

  // Draw airborne spray sheets, splash crowns, and leaping penguins in front of the swell
  for (const { member, k } of states) {
    drawSpraySheet(member, k, tSeconds);
    if (k.airborne) drawPenguin(k, member.scale);
  }

  ctx.restore();
  updatePhaseLabel(u);
}

let t0 = null;
function frame(nowMs) {
  if (t0 === null) t0 = nowMs;
  const elapsedSec = (nowMs - t0) / 1000;
  draw(elapsedSec);
  if (!reduced) requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
if (!reduced) {
  requestAnimationFrame(frame);
}
