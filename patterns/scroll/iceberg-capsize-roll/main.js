/**
 * Iceberg Capsize Roll.
 *
 * A pinned glaciology cross-section driven by a single scrubbed ScrollTrigger timeline.
 * As the reader scrolls, the berg loses hydrostatic equilibrium, rolls through 45° while
 * displacing a surging sea trough and foam crest, and settles inverted with its compressed
 * glacial-blue underside and wave-eroded base turned to the sky.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the roll lags behind scroll
const MAX_ROLL_DEG = 176; // final inverted angle in degrees
const SURGE_AMPLITUDE = 42; // peak vertical trough/crest displacement in px
const WATERLINE_RATIO = 0.52; // fraction of viewport height where calm waterline sits
const BERG_CENTER_X_RATIO = 0.64; // horizontal center of berg so editorial copy stays clear
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const copyEl = document.querySelector('[data-copy]');
const angleEl = document.querySelector('[data-angle]');
const surgeEl = document.querySelector('[data-surge]');
const stateEl = document.querySelector('[data-state]');
const fillEl = document.querySelector('[data-fill]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1280;
let height = 720;
let dpr = 1;

// Normalized polygon coordinates for the iceberg in its own local frame (origin = center of mass).
// Negative Y is above water initially (white snow-crusted unstable tip).
// Positive Y is submerged initially (compressed glacial-blue keel and wave-eroded base).
const TOP_FACETS = [
  {
    pts: [[-0.58, -0.02], [-0.46, -0.34], [-0.22, -0.58], [0.02, -0.96], [0.16, -0.44], [0.02, -0.04]],
    fill: '#f4f9fc',
  },
  {
    pts: [[0.02, -0.96], [0.24, -0.70], [0.46, -0.38], [0.58, -0.02], [0.02, -0.04], [0.16, -0.44]],
    fill: '#d5e9f5',
  },
  {
    pts: [[-0.58, -0.02], [-0.46, -0.34], [-0.30, -0.14], [-0.14, -0.02]],
    fill: '#bddaf0',
  },
  {
    pts: [[0.16, -0.44], [0.46, -0.38], [0.58, -0.02], [0.28, -0.06]],
    fill: '#b5d5eb',
  },
];

// Submerged ancient compressed glacial-blue keel with sculpted wave-eroded scallops at its base.
const KEEL_FACETS = [
  {
    pts: [[-0.58, -0.02], [-0.72, 0.24], [-0.64, 0.56], [-0.36, 0.80], [-0.08, 0.68], [-0.14, 0.28], [0.02, -0.04]],
    fill: '#3898c9',
  },
  {
    pts: [[0.02, -0.04], [-0.14, 0.28], [-0.08, 0.68], [0.22, 0.86], [0.48, 0.66], [0.36, 0.24], [0.58, -0.02]],
    fill: '#1e6e9e',
  },
  {
    pts: [[0.58, -0.02], [0.70, 0.26], [0.60, 0.56], [0.48, 0.66], [0.36, 0.24]],
    fill: '#134f78',
  },
  {
    pts: [[-0.36, 0.80], [-0.18, 0.90], [0.02, 0.78], [0.22, 0.86], [-0.08, 0.68]],
    fill: '#6ec4ea',
  },
  {
    pts: [[-0.64, 0.56], [-0.48, 0.72], [-0.36, 0.80], [-0.32, 0.44]],
    fill: '#5bb4df',
  },
];

// Crisp fracture lines across the blue ice face.
const FRACTURES = [
  [[-0.44, 0.14], [-0.22, 0.34], [-0.30, 0.64]],
  [[0.12, 0.10], [0.26, 0.42], [0.16, 0.76]],
  [[-0.06, 0.36], [0.14, 0.52], [0.40, 0.58]],
];

// Deterministic spray droplets for the mid-roll surge.
const SPRAY = Array.from({ length: 34 }, (_, i) => {
  const s1 = Math.sin(i * 12.9898) * 43758.5453;
  const s2 = Math.sin(i * 78.233 + 1.4) * 24634.6345;
  const r1 = s1 - Math.floor(s1);
  const r2 = s2 - Math.floor(s2);
  return {
    side: i % 2 === 0 ? 1 : -1,
    spread: 0.25 + r1 * 0.95,
    lift: 0.2 + r2 * 1.15,
    radius: 1.8 + (r1 * 3.4),
  };
});

// Deterministic underwater bubbles.
const BUBBLES = Array.from({ length: 26 }, (_, i) => {
  const s1 = Math.sin(i * 41.13 + 3.1) * 19384.2;
  const s2 = Math.sin(i * 93.71 + 0.7) * 51823.4;
  const r1 = s1 - Math.floor(s1);
  const r2 = s2 - Math.floor(s2);
  return {
    ox: (r1 - 0.5) * 1.65,
    oy: 0.15 + r2 * 1.15,
    radius: 1.5 + r1 * 3.2,
  };
});

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Map scroll progress [0..1] to physical roll angle so p=0 -> 0 deg, p=0.5 -> 45 deg, p=1 -> 176 deg.
function rollDegreesAt(p) {
  if (p <= 0.5) {
    const u = p / 0.5;
    // Accelerating tip-over from 0° to 45°
    return 45 * (0.28 * u + 0.72 * u * u);
  }
  const u = (p - 0.5) / 0.5;
  // Fast capsize roll through 90° and damped settle into 176°
  const eased = 1 - Math.pow(1 - u, 2.35);
  return 45 + (MAX_ROLL_DEG - 45) * eased;
}

// Surge intensity peaks sharply around mid-roll (p = 0.5) and settles into gentle residual lap at p = 1.
function surgeFactorAt(p) {
  const peak = Math.exp(-(((p - 0.5) / 0.19) ** 2));
  const settle = 0.16 * clamp01((p - 0.55) / 0.45);
  return Math.max(peak, settle);
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw(state.progress);
}

function drawPolygon(pts, scale, fill, stroke, lineWidth = 1) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i][0] * scale;
    const y = pts[i][1] * scale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function waveYAt(x, waterY, bergX, scale, p, surge) {
  const dx = (x - bergX) / scale;
  // Trough on the right (down-going side) and displaced crest further out
  const trough = -Math.exp(-(((dx - 0.58) / 0.55) ** 2)) * SURGE_AMPLITUDE * surge;
  const crestRight = Math.exp(-(((dx - 1.28) / 0.55) ** 2)) * SURGE_AMPLITUDE * 0.85 * surge;
  const crestLeft = Math.exp(-(((dx + 0.95) / 0.65) ** 2)) * SURGE_AMPLITUDE * 0.65 * surge;
  const lap = Math.sin(dx * 5.2 + p * 12) * (3 + 8 * surge);
  return waterY - trough - crestRight - crestLeft + lap;
}

function drawBerg(bergX, bergY, scale, angleRad) {
  ctx.save();
  ctx.translate(bergX, bergY);
  ctx.rotate(angleRad);

  // Draw blue keel facets first
  for (const facet of KEEL_FACETS) {
    drawPolygon(facet.pts, scale, facet.fill, 'rgba(130, 212, 245, 0.28)', 1);
  }
  // Internal crystalline fractures on the blue ice face
  ctx.strokeStyle = 'rgba(210, 242, 255, 0.48)';
  ctx.lineWidth = 1.4;
  for (const line of FRACTURES) {
    ctx.beginPath();
    line.forEach(([x, y], idx) => {
      if (idx === 0) ctx.moveTo(x * scale, y * scale);
      else ctx.lineTo(x * scale, y * scale);
    });
    ctx.stroke();
  }

  // Draw snow-crusted upper spire facets
  for (const facet of TOP_FACETS) {
    drawPolygon(facet.pts, scale, facet.fill, 'rgba(10, 35, 62, 0.14)', 1);
  }

  // Eroded waterline notch seam between firn and compressed glacial ice
  ctx.beginPath();
  ctx.moveTo(-0.58 * scale, -0.02 * scale);
  ctx.lineTo(0.02 * scale, -0.04 * scale);
  ctx.lineTo(0.58 * scale, -0.02 * scale);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
}

function drawDepthScale(waterY) {
  const x = width - 48;
  ctx.save();
  ctx.strokeStyle = 'rgba(14, 46, 77, 0.22)';
  ctx.fillStyle = '#2c5878';
  ctx.font = '500 10px "Inter Var", sans-serif';
  ctx.textAlign = 'right';

  const marks = [
    { dy: -160, label: '+40 m', dark: false },
    { dy: -80, label: '+20 m', dark: false },
    { dy: 0, label: '0 m WL', dark: false },
    { dy: 80, label: '-20 m', dark: true },
    { dy: 160, label: '-40 m', dark: true },
    { dy: 240, label: '-60 m', dark: true },
  ];

  for (const m of marks) {
    const y = waterY + m.dy;
    if (y < 24 || y > height - 20) continue;
    ctx.strokeStyle = m.dark ? 'rgba(162, 212, 240, 0.25)' : 'rgba(14, 46, 77, 0.25)';
    ctx.fillStyle = m.dark ? 'rgba(162, 212, 240, 0.72)' : '#255275';
    ctx.beginPath();
    ctx.moveTo(x - 10, y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillText(m.label, x - 16, m.dy === 0 ? y - 6 : y + 3.5);
  }
  ctx.restore();
}

function drawCallout(tx, ty, lx, ly, title, sub, align = 'left') {
  ctx.save();
  // Leader dot
  ctx.beginPath();
  ctx.arc(tx, ty, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f4f9fc';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#0c3b61';
  ctx.stroke();

  // Elbow leader line
  const midX = align === 'left' ? lx - 14 : lx + 14;
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(midX, ly);
  ctx.lineTo(lx, ly);
  ctx.strokeStyle = 'rgba(10, 42, 72, 0.65)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.textAlign = align;
  ctx.fillStyle = '#091e36';
  ctx.font = '600 11px "Inter Var", sans-serif';
  ctx.fillText(title, lx + (align === 'left' ? 6 : -6), ly - 2);

  ctx.fillStyle = '#2a5a7f';
  ctx.font = '500 11px "Inter Var", sans-serif';
  ctx.fillText(sub, lx + (align === 'left' ? 6 : -6), ly + 13);
  ctx.restore();
}

function draw(rawP) {
  const p = clamp01(rawP);
  const deg = rollDegreesAt(p);
  const rad = (deg * Math.PI) / 180;
  const surge = surgeFactorAt(p);

  const waterY = height * WATERLINE_RATIO;
  const bergX = width * BERG_CENTER_X_RATIO;
  const scale = Math.min(height * 0.34, width * 0.21);
  // Subtle hydrostatic dip during mid-roll, then slight buoyant rise once inverted
  const dip = Math.sin(Math.PI * Math.min(1, p / 0.78)) * scale * 0.14;
  const rise = clamp01((p - 0.6) / 0.4) * scale * 0.08;
  const bergY = waterY + scale * 0.06 + dip - rise;

  ctx.save();
  ctx.scale(dpr, dpr);

  // 1. Arctic sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, waterY);
  skyGrad.addColorStop(0, '#c6dfef');
  skyGrad.addColorStop(0.58, '#ddecf6');
  skyGrad.addColorStop(1, '#eef6fb');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, waterY + 2);

  // Subtle distant glacial horizon silhouette
  ctx.beginPath();
  ctx.moveTo(0, waterY);
  ctx.lineTo(width * 0.12, waterY - 22);
  ctx.lineTo(width * 0.26, waterY - 8);
  ctx.lineTo(width * 0.40, waterY - 26);
  ctx.lineTo(width * 0.56, waterY - 10);
  ctx.lineTo(width * 0.78, waterY - 18);
  ctx.lineTo(width, waterY - 6);
  ctx.lineTo(width, waterY + 2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(164, 198, 222, 0.32)';
  ctx.fill();

  // 2. Deep navy ocean backdrop (behind the submerged berg)
  const seaBack = ctx.createLinearGradient(0, waterY - 20, 0, height);
  seaBack.addColorStop(0, '#0e3254');
  seaBack.addColorStop(0.32, '#08203a');
  seaBack.addColorStop(1, '#030d19');
  ctx.fillStyle = seaBack;
  ctx.fillRect(0, waterY, width, height - waterY);

  // Underwater caustic light beams
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, waterY, width, height - waterY);
  ctx.clip();
  for (let i = 0; i < 4; i++) {
    const bx = width * (0.44 + i * 0.14);
    const beam = ctx.createLinearGradient(bx, waterY, bx - 60, height);
    beam.addColorStop(0, 'rgba(124, 208, 245, 0.10)');
    beam.addColorStop(1, 'rgba(124, 208, 245, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(bx - 28, waterY);
    ctx.lineTo(bx + 28, waterY);
    ctx.lineTo(bx - 30, height);
    ctx.lineTo(bx - 120, height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 3. Draw the iceberg itself (spans both air and water)
  drawBerg(bergX, bergY, scale, rad);

  // 4. Translucent foreground water body + surging wave profile over the submerged portion
  ctx.beginPath();
  const steps = 72;
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * width;
    const y = waveYAt(x, waterY, bergX, scale, p, surge);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();

  const seaFront = ctx.createLinearGradient(0, waterY - 30, 0, height);
  seaFront.addColorStop(0, 'rgba(13, 52, 86, 0.56)');
  seaFront.addColorStop(0.45, 'rgba(6, 28, 52, 0.72)');
  seaFront.addColorStop(1, 'rgba(3, 12, 24, 0.88)');
  ctx.fillStyle = seaFront;
  ctx.fill();

  // Underwater entrained air bubbles during roll
  if (surge > 0.08) {
    ctx.fillStyle = `rgba(220, 244, 255, ${(surge * 0.45).toFixed(3)})`;
    for (const b of BUBBLES) {
      const bx = bergX + b.ox * scale;
      const by = waterY + b.oy * scale * 0.85;
      if (by > waterY + 8 && by < height - 10) {
        ctx.beginPath();
        ctx.arc(bx, by, b.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Foam white wave crest stroke along waterline
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * width;
    const y = waveYAt(x, waterY, bergX, scale, p, surge);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(244, 249, 252, 0.92)';
  ctx.lineWidth = 2.6 + surge * 2.8;
  ctx.stroke();

  // Secondary foam ribbon just below the crest
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * width;
    const y = waveYAt(x, waterY, bergX, scale, p, surge) + 6 + Math.sin(i * 0.6 + p * 8) * 2;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(176, 224, 246, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 5. Flying foam spray droplets during mid-roll trough surge
  if (surge > 0.22) {
    ctx.fillStyle = `rgba(244, 249, 252, ${Math.min(0.95, surge * 0.95).toFixed(3)})`;
    for (const sp of SPRAY) {
      const sx = bergX + sp.side * (0.45 + sp.spread * 0.88) * scale;
      const sy = waterY - sp.lift * SURGE_AMPLITUDE * 1.45 * surge - 4;
      ctx.beginPath();
      ctx.arc(sx, sy, sp.radius * (0.6 + 0.5 * surge), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 6. Glaciology annotations & depth scale
  drawDepthScale(waterY);

  // Stage-appropriate callout leader (always positioned to the upper-right of the berg, clear of copy)
  if (p < 0.28) {
    // Transform original tip (0.02, -0.96) into world coordinates
    const tx = bergX + (0.02 * Math.cos(rad) - -0.96 * Math.sin(rad)) * scale;
    const ty = bergY + (0.02 * Math.sin(rad) + -0.96 * Math.cos(rad)) * scale;
    drawCallout(tx, ty, tx + 68, Math.max(54, ty + 6), 'UNSTABLE TIP', 'High center of mass', 'left');
  } else if (p >= 0.28 && p < 0.74) {
    // Rotation arc around the rolling berg
    const arcR = scale * 1.08;
    ctx.save();
    ctx.beginPath();
    ctx.arc(bergX, bergY, arcR, -Math.PI / 2, -Math.PI / 2 + rad);
    ctx.strokeStyle = 'rgba(12, 62, 102, 0.55)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    const midA = -Math.PI / 2 + rad * 0.5;
    const ax = bergX + Math.cos(midA) * (arcR + 18);
    const ay = bergY + Math.sin(midA) * (arcR + 18);
    drawCallout(ax - 12, ay + 6, Math.min(width - 190, ax + 36), Math.max(68, ay - 6), `CAPSIZE ROLL · ${Math.round(deg)}°`, 'Sea trough surging', 'left');
  } else {
    // Transform rightmost inverted blue keel crest (-0.18, 0.90) into world coordinates (upper-right peak)
    const kx = bergX + (-0.18 * Math.cos(rad) - 0.90 * Math.sin(rad)) * scale;
    const ky = bergY + (-0.18 * Math.sin(rad) + 0.90 * Math.cos(rad)) * scale;
    const labelX = Math.min(width - 210, bergX + scale * 0.78);
    drawCallout(kx, ky, labelX, Math.max(58, ky - 14), 'BLUE ICE UNDERSIDE', 'Eroded base inverted', 'left');
  }

  ctx.restore();

  // 7. Update telemetry & editorial phase copy
  angleEl.textContent = `${Math.round(deg)}°`;
  const surgeMeters = (surge * 4.4).toFixed(1);
  surgeEl.textContent = `+${surgeMeters} m`;
  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;

  if (p < 0.25) {
    stateEl.textContent = 'Balanced';
    copyEl.textContent =
      'Subsurface melt shifts the center of buoyancy beneath the spire. The berg balances on its waterline with an unstable tip exposed above the fjord.';
  } else if (p < 0.75) {
    stateEl.textContent = 'Capsizing';
    copyEl.textContent =
      'Past the stability threshold, the unstable tip rolls through forty-five degrees, driving a deep trough and foaming surge across the waterline.';
  } else {
    stateEl.textContent = 'Inverted';
    copyEl.textContent =
      'The berg settles upside down with its compressed glacial-blue underside turned to the sky and wave-eroded base riding above the new waterline.';
  }
}

const state = { progress: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : SCRUB,
  },
  onUpdate() {
    draw(state.progress);
  },
});

timeline.to(state, { progress: 1 }, 0);

window.addEventListener('resize', resize);
resize();
