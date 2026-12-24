/**
 * UV Lamp Restoration Fluoresce.
 *
 * A conservator's Wood's lamp (365 nm UV) rests parked in ambient museum light until the
 * pointer sweeps across the portrait. Wherever the violet beam falls, later oil retouching
 * patches fluoresce bright green-yellow against the darkened original paint, updating the
 * region-by-region patch tally in real time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BEAM_RADIUS = 168; // radius of the Wood's UV lamp illumination pool in px
const LAMP_LERP = 0.25; // smoothing factor for the swinging lamp position
const AMBIENT_DIM = 0.62; // how much the ambient light dims outside the UV pool when lamp is on
const FLUORESCENCE_THRESHOLD = 0.28; // minimum beam overlap required to tally a patch as lit
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-portrait-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const modeEl = document.querySelector('[data-mode]');
const totalEl = document.querySelector('[data-total]');
const regionRows = {
  cheek: document.querySelector('[data-region="cheek"]'),
  shoulder: document.querySelector('[data-region="shoulder"]'),
  collar: document.querySelector('[data-region="collar"]'),
};
const regionCounts = {
  cheek: document.querySelector('[data-count="cheek"]'),
  shoulder: document.querySelector('[data-count="shoulder"]'),
  collar: document.querySelector('[data-count="collar"]'),
};

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Normalized restoration patches (x, y, rx, ry, rot, region)
// Cheek patches sit around (0.48..0.56, 0.39..0.51) so hovering center illuminates Left Cheek.
// Shoulder patches sit around (0.24..0.35, 0.68..0.79) so hovering (0.30, 0.70) lights Right Shoulder.
// Collar patches sit cleanly on the right side of the ruff so they don't overlap the shoulder beam.
const PATCHES = [
  { id: 'c1', region: 'cheek', x: 0.49, y: 0.46, rx: 0.044, ry: 0.032, rot: -0.25 },
  { id: 'c2', region: 'cheek', x: 0.56, y: 0.39, rx: 0.034, ry: 0.025, rot: 0.35 },
  { id: 'c3', region: 'cheek', x: 0.54, y: 0.51, rx: 0.030, ry: 0.022, rot: -0.4 },
  { id: 's1', region: 'shoulder', x: 0.30, y: 0.69, rx: 0.056, ry: 0.036, rot: -0.32 },
  { id: 's2', region: 'shoulder', x: 0.23, y: 0.77, rx: 0.044, ry: 0.030, rot: 0.22 },
  { id: 's3', region: 'shoulder', x: 0.35, y: 0.77, rx: 0.040, ry: 0.028, rot: -0.18 },
  { id: 'n1', region: 'collar', x: 0.55, y: 0.61, rx: 0.036, ry: 0.020, rot: 0.14 },
  { id: 'n2', region: 'collar', x: 0.62, y: 0.64, rx: 0.032, ry: 0.019, rot: -0.2 },
];

const REGION_TOTALS = { cheek: 3, shoulder: 3, collar: 2 };

let width = 800;
let height = 620;
let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

let lampActive = false;
let lampPower = 0;
let beamTarget = { x: 0.88, y: 0.14 };
let beamCurrent = { x: 0.88, y: 0.14 };

const ambientBuffer = document.createElement('canvas');
const ambientCtx = ambientBuffer.getContext('2d');
const uvBuffer = document.createElement('canvas');
const uvCtx = uvBuffer.getContext('2d');

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function drawPortraitBase(c, w, h, uvMode) {
  c.save();

  // Background chiaroscuro ground
  const bg = c.createRadialGradient(w * 0.52, h * 0.4, w * 0.06, w * 0.5, h * 0.5, w * 0.72);
  if (uvMode) {
    bg.addColorStop(0, '#1f1938');
    bg.addColorStop(0.55, '#131024');
    bg.addColorStop(1, '#080711');
  } else {
    bg.addColorStop(0, '#5a4026');
    bg.addColorStop(0.55, '#2f2014');
    bg.addColorStop(1, '#140e09');
  }
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);

  // Subtle gilded inner frame mat
  c.strokeStyle = uvMode ? 'rgba(134, 102, 224, 0.25)' : 'rgba(199, 139, 70, 0.32)';
  c.lineWidth = 2;
  c.strokeRect(18, 18, w - 36, h - 36);

  // Cloak and velvet shoulders (sweeping boldly across lower-left and lower-right)
  c.beginPath();
  c.moveTo(w * 0.08, h * 0.98);
  c.bezierCurveTo(w * 0.12, h * 0.72, w * 0.24, h * 0.62, w * 0.42, h * 0.59);
  c.lineTo(w * 0.64, h * 0.60);
  c.bezierCurveTo(w * 0.78, h * 0.64, w * 0.86, h * 0.78, w * 0.90, h * 0.98);
  c.closePath();
  const cloakGrad = c.createLinearGradient(w * 0.15, h * 0.62, w * 0.78, h * 0.96);
  if (uvMode) {
    cloakGrad.addColorStop(0, '#22183a');
    cloakGrad.addColorStop(0.45, '#161128');
    cloakGrad.addColorStop(1, '#0b0816');
  } else {
    cloakGrad.addColorStop(0, '#4d2b22');
    cloakGrad.addColorStop(0.45, '#2b1814');
    cloakGrad.addColorStop(1, '#140c0a');
  }
  c.fillStyle = cloakGrad;
  c.fill();

  // Brocade gold sash / shoulder fold on viewer's left (sitter's right shoulder)
  c.beginPath();
  c.moveTo(w * 0.18, h * 0.92);
  c.quadraticCurveTo(w * 0.28, h * 0.72, w * 0.40, h * 0.64);
  c.quadraticCurveTo(w * 0.36, h * 0.80, w * 0.30, h * 0.95);
  c.closePath();
  c.fillStyle = uvMode ? 'rgba(72, 54, 128, 0.45)' : 'rgba(181, 128, 62, 0.34)';
  c.fill();

  // Linen ruff / collar
  c.beginPath();
  c.ellipse(w * 0.50, h * 0.61, w * 0.145, h * 0.062, -0.05, 0, Math.PI * 2);
  const collarGrad = c.createRadialGradient(w * 0.48, h * 0.60, 8, w * 0.50, h * 0.61, w * 0.15);
  if (uvMode) {
    collarGrad.addColorStop(0, '#5a5088');
    collarGrad.addColorStop(1, '#262040');
  } else {
    collarGrad.addColorStop(0, '#e6d8be');
    collarGrad.addColorStop(0.7, '#bba683');
    collarGrad.addColorStop(1, '#786245');
  }
  c.fillStyle = collarGrad;
  c.fill();

  // Collar pleats
  c.strokeStyle = uvMode ? 'rgba(20, 14, 38, 0.55)' : 'rgba(68, 48, 28, 0.38)';
  c.lineWidth = 1.5;
  for (let i = -5; i <= 5; i++) {
    const px = w * 0.50 + i * (w * 0.022);
    c.beginPath();
    c.moveTo(px, h * 0.57);
    c.lineTo(px + i * 3, h * 0.65);
    c.stroke();
  }

  // Neck
  c.fillStyle = uvMode ? '#30254b' : '#9c6e4b';
  c.beginPath();
  c.ellipse(w * 0.51, h * 0.55, w * 0.052, h * 0.065, 0, 0, Math.PI * 2);
  c.fill();

  // Hair silhouette (framed behind and around face)
  c.beginPath();
  c.ellipse(w * 0.52, h * 0.36, w * 0.145, h * 0.20, 0.04, 0, Math.PI * 2);
  c.fillStyle = uvMode ? '#140f24' : '#1f1510';
  c.fill();

  // Sculpted 3/4 Face (center-aligned so left cheek sits cleanly at 50%, 48%)
  c.save();
  c.beginPath();
  c.ellipse(w * 0.51, h * 0.41, w * 0.105, h * 0.155, -0.04, 0, Math.PI * 2);
  const skinGrad = c.createRadialGradient(
    w * 0.48,
    h * 0.38,
    w * 0.015,
    w * 0.52,
    h * 0.42,
    w * 0.145
  );
  if (uvMode) {
    skinGrad.addColorStop(0, '#544478');
    skinGrad.addColorStop(0.58, '#362a54');
    skinGrad.addColorStop(1, '#1d1633');
  } else {
    skinGrad.addColorStop(0, '#e5c199');
    skinGrad.addColorStop(0.55, '#b88459');
    skinGrad.addColorStop(1, '#5e3b24');
  }
  c.fillStyle = skinGrad;
  c.fill();

  // Painterly facial features (brow, eyes, nose bridge, lips)
  c.strokeStyle = uvMode ? 'rgba(20, 14, 38, 0.72)' : 'rgba(54, 32, 18, 0.65)';
  c.lineWidth = 2.4;
  c.lineCap = 'round';
  // Left & right brows
  c.beginPath();
  c.moveTo(w * 0.44, h * 0.365);
  c.quadraticCurveTo(w * 0.47, h * 0.352, w * 0.495, h * 0.365);
  c.moveTo(w * 0.525, h * 0.362);
  c.quadraticCurveTo(w * 0.555, h * 0.348, w * 0.58, h * 0.362);
  c.stroke();

  // Eyes
  c.fillStyle = uvMode ? '#18122b' : '#2b1b12';
  c.beginPath();
  c.ellipse(w * 0.472, h * 0.388, w * 0.016, h * 0.0085, 0, 0, Math.PI * 2);
  c.ellipse(w * 0.548, h * 0.386, w * 0.016, h * 0.0085, 0, 0, Math.PI * 2);
  c.fill();

  // Specular catchlights
  c.fillStyle = uvMode ? 'rgba(180, 160, 255, 0.6)' : 'rgba(255, 244, 224, 0.7)';
  c.beginPath();
  c.arc(w * 0.468, h * 0.386, 2.2, 0, Math.PI * 2);
  c.arc(w * 0.544, h * 0.384, 2.2, 0, Math.PI * 2);
  c.fill();

  // Nose shadow & bridge highlight
  c.strokeStyle = uvMode ? 'rgba(16, 12, 32, 0.55)' : 'rgba(72, 42, 24, 0.48)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(w * 0.506, h * 0.38);
  c.lineTo(w * 0.496, h * 0.445);
  c.lineTo(w * 0.516, h * 0.452);
  c.stroke();

  // Lips
  c.fillStyle = uvMode ? '#3a2448' : '#8c4738';
  c.beginPath();
  c.ellipse(w * 0.508, h * 0.492, w * 0.028, h * 0.010, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();

  // Aged craquelure network across the canvas
  c.strokeStyle = uvMode ? 'rgba(124, 77, 255, 0.14)' : 'rgba(28, 18, 10, 0.22)';
  c.lineWidth = 0.85;
  for (let i = 0; i < 24; i++) {
    const sx = ((i * 137) % 100) * 0.01 * w;
    const sy = ((i * 89 + 17) % 100) * 0.01 * h;
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(sx + ((i % 3) - 1) * 34, sy + 28);
    c.lineTo(sx + ((i % 2) ? 18 : -22), sy + 64);
    c.stroke();
  }

  // Warm aged varnish glaze on ambient view
  if (!uvMode) {
    const glaze = c.createRadialGradient(w * 0.48, h * 0.42, w * 0.1, w * 0.5, h * 0.5, w * 0.72);
    glaze.addColorStop(0, 'rgba(214, 152, 72, 0.08)');
    glaze.addColorStop(1, 'rgba(14, 9, 5, 0.42)');
    c.fillStyle = glaze;
    c.fillRect(0, 0, w, h);
  } else {
    // Bright green-yellow fluorescing restoration patches under 365 nm UV
    PATCHES.forEach((p) => {
      const px = p.x * w;
      const py = p.y * h;
      const rx = p.rx * w;
      const ry = p.ry * h;

      c.save();
      c.translate(px, py);
      c.rotate(p.rot);

      // Outer fluorescent halo
      const halo = c.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx * 1.45);
      halo.addColorStop(0, 'rgba(218, 255, 68, 0.96)');
      halo.addColorStop(0.55, 'rgba(166, 245, 36, 0.78)');
      halo.addColorStop(0.85, 'rgba(108, 214, 24, 0.25)');
      halo.addColorStop(1, 'rgba(108, 214, 24, 0)');
      c.fillStyle = halo;
      c.beginPath();
      c.ellipse(0, 0, rx * 1.45, ry * 1.45, 0, 0, Math.PI * 2);
      c.fill();

      // Core irregular brushwork retouching patch
      c.fillStyle = 'rgba(232, 255, 96, 0.92)';
      c.beginPath();
      c.ellipse(-rx * 0.12, -ry * 0.08, rx * 0.76, ry * 0.68, 0.15, 0, Math.PI * 2);
      c.ellipse(rx * 0.22, ry * 0.12, rx * 0.54, ry * 0.52, -0.2, 0, Math.PI * 2);
      c.fill();

      // Subtle dashed conservator outline for precision legibility
      c.strokeStyle = 'rgba(244, 255, 166, 0.65)';
      c.lineWidth = 1;
      c.setLineDash([3, 3]);
      c.beginPath();
      c.ellipse(0, 0, rx * 1.04, ry * 1.04, 0, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);

      c.restore();
    });
  }

  c.restore();
}

function buildBuffers() {
  ambientBuffer.width = Math.round(width * dpr);
  ambientBuffer.height = Math.round(height * dpr);
  uvBuffer.width = Math.round(width * dpr);
  uvBuffer.height = Math.round(height * dpr);

  ambientCtx.save();
  ambientCtx.scale(dpr, dpr);
  drawPortraitBase(ambientCtx, width, height, false);
  ambientCtx.restore();

  uvCtx.save();
  uvCtx.scale(dpr, dpr);
  drawPortraitBase(uvCtx, width, height, true);
  uvCtx.restore();
}

function drawLampFixture(bx, by, power) {
  // Articulated Wood's lamp mounted at upper-right rim; swings to aim toward (bx, by)
  const mountX = width - 48;
  const mountY = 44;
  const angle = Math.atan2(by - mountY, bx - mountX);

  ctx.save();
  if (power > 0.02) {
    // Volumetric violet UV cone from lamp head to beam pool
    const coneGrad = ctx.createLinearGradient(mountX, mountY, bx, by);
    coneGrad.addColorStop(0, `rgba(146, 102, 255, ${(0.34 * power).toFixed(3)})`);
    coneGrad.addColorStop(0.65, `rgba(112, 62, 255, ${(0.14 * power).toFixed(3)})`);
    coneGrad.addColorStop(1, 'rgba(92, 42, 235, 0)');

    const perpX = -Math.sin(angle);
    const perpY = Math.cos(angle);
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(mountX + perpX * 14, mountY + perpY * 14);
    ctx.lineTo(bx + perpX * BEAM_RADIUS * 0.85, by + perpY * BEAM_RADIUS * 0.85);
    ctx.lineTo(bx - perpX * BEAM_RADIUS * 0.85, by - perpY * BEAM_RADIUS * 0.85);
    ctx.lineTo(mountX - perpX * 14, mountY - perpY * 14);
    ctx.closePath();
    ctx.fill();
  }

  // Lamp swivel mount and housing
  ctx.translate(mountX, mountY);
  ctx.rotate(power > 0.02 ? angle : Math.PI * 0.78);

  ctx.fillStyle = '#23202e';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-24, -15, 44, 30, 7);
  ctx.fill();
  ctx.stroke();

  // Wood's UV filter glass lens
  ctx.fillStyle = power > 0.05 ? '#8e5cff' : '#3a2d54';
  ctx.fillRect(16, -11, 7, 22);
  if (power > 0.05) {
    ctx.shadowColor = '#8e5cff';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#d3bfff';
    ctx.fillRect(19, -9, 3, 18);
  }
  ctx.restore();
}

function updateTally(bx, by, power) {
  const counts = { cheek: 0, shoulder: 0, collar: 0 };
  let totalLit = 0;

  if (power > 0.15) {
    PATCHES.forEach((p) => {
      const px = p.x * width;
      const py = p.y * height;
      const dist = Math.hypot(px - bx, py - by);
      const overlap = 1 - dist / BEAM_RADIUS;
      if (overlap >= FLUORESCENCE_THRESHOLD) {
        counts[p.region] += 1;
        totalLit += 1;
      }
    });
  }

  Object.keys(counts).forEach((key) => {
    const lit = counts[key];
    regionCounts[key].textContent = `${lit} / ${REGION_TOTALS[key]} lit`;
    regionRows[key].classList.toggle('is-lit', lit > 0);
  });

  totalEl.textContent = `${totalLit} / ${PATCHES.length} patches`;
  modeEl.textContent = power > 0.15 ? 'Wood’s UV 365 nm' : 'Ambient 3200K';
  modeEl.classList.toggle('is-uv', power > 0.15);
}

function draw() {
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  // 1. Ambient museum portrait
  ctx.drawImage(ambientBuffer, 0, 0, width, height);

  const bx = beamCurrent.x * width;
  const by = beamCurrent.y * height;

  // 2. Darkroom dim + UV fluorescence pool when lamp is active
  if (lampPower > 0.01) {
    ctx.fillStyle = `rgba(10, 8, 22, ${(AMBIENT_DIM * lampPower).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);

    // Clip to soft circular UV pool and reveal the fluorescing restoration layer
    ctx.save();
    ctx.beginPath();
    ctx.arc(bx, by, BEAM_RADIUS, 0, Math.PI * 2);
    ctx.clip();

    ctx.globalAlpha = lampPower;
    ctx.drawImage(uvBuffer, 0, 0, width, height);

    // Violet Wood's lamp pool edge wash
    const poolGrad = ctx.createRadialGradient(bx, by, BEAM_RADIUS * 0.2, bx, by, BEAM_RADIUS);
    poolGrad.addColorStop(0, 'rgba(130, 82, 255, 0.12)');
    poolGrad.addColorStop(0.75, 'rgba(116, 62, 255, 0.28)');
    poolGrad.addColorStop(1, 'rgba(18, 12, 38, 0.85)');
    ctx.fillStyle = poolGrad;
    ctx.fillRect(bx - BEAM_RADIUS, by - BEAM_RADIUS, BEAM_RADIUS * 2, BEAM_RADIUS * 2);
    ctx.restore();

    // Subtle crisp violet ring around the beam perimeter
    ctx.strokeStyle = `rgba(164, 124, 255, ${(0.45 * lampPower).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, BEAM_RADIUS - 1, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 3. Articulated Wood's UV lamp fixture
  drawLampFixture(bx, by, lampPower);

  // 4. Compact lower-left plate label inside portrait frame
  ctx.fillStyle = 'rgba(14, 12, 18, 0.72)';
  ctx.beginPath();
  ctx.roundRect(28, height - 52, 210, 26, 6);
  ctx.fill();
  ctx.font = '600 10.5px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = lampPower > 0.15 ? '#c9ff2e' : '#c78b46';
  ctx.fillText(
    lampPower > 0.15 ? '● 365 NM FLUORESCENCE ACTIVE' : '○ LAMP PARKED · AMBIENT VIEW',
    40,
    height - 35
  );

  ctx.restore();
  updateTally(bx, by, lampPower);
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const rect = stage.getBoundingClientRect();
  width = Math.max(320, Math.round(rect.width));
  height = Math.max(240, Math.round(rect.height));
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  buildBuffers();
  draw();
}

function handlePointer(event) {
  const rect = stage.getBoundingClientRect();
  beamTarget.x = clamp((event.clientX - rect.left) / rect.width, 0.08, 0.92);
  beamTarget.y = clamp((event.clientY - rect.top) / rect.height, 0.08, 0.92);
  lampActive = true;
  if (reduced) {
    beamCurrent.x = beamTarget.x;
    beamCurrent.y = beamTarget.y;
    lampPower = 1;
    draw();
  }
}

stage.addEventListener('pointerenter', handlePointer);
stage.addEventListener('pointermove', handlePointer);
stage.addEventListener('pointerleave', () => {
  lampActive = false;
  beamTarget = { x: 0.88, y: 0.14 };
  if (reduced) {
    beamCurrent = { ...beamTarget };
    lampPower = 0;
    draw();
  }
});

function tick() {
  if (!reduced) {
    const targetPower = lampActive ? 1 : 0;
    const dx = beamTarget.x - beamCurrent.x;
    const dy = beamTarget.y - beamCurrent.y;
    const dp = targetPower - lampPower;
    if (Math.abs(dx) > 0.0005 || Math.abs(dy) > 0.0005 || Math.abs(dp) > 0.002) {
      beamCurrent.x += dx * LAMP_LERP;
      beamCurrent.y += dy * LAMP_LERP;
      lampPower += dp * LAMP_LERP;
      draw();
    }
  }
  requestAnimationFrame(tick);
}

window.addEventListener('resize', resize);
document.fonts.ready.then(() => {
  resize();
  requestAnimationFrame(tick);
});
