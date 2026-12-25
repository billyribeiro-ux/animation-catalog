import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const PASS_COUNT = 5;
const LINT_COUNT = 52;
const scrub = 0.65;

const canvas = document.getElementById('polish-canvas');
const ctx = canvas.getContext('2d');

const stateLabel = document.getElementById('state-label');
const passLabel = document.getElementById('pass-label');
const clarityVal = document.getElementById('clarity-val');
const lintVal = document.getElementById('lint-val');
const clarityFill = document.getElementById('clarity-fill');
const footLabel = document.getElementById('r-foot');
const stepEls = Array.from(document.querySelectorAll('.step'));

let W = 0;
let H = 0;
let dpr = 1;
let artImg = null;
let noiseImg = null;

// Offscreen dust layer at moderate internal resolution for crisp, instant masking
const DUST_W = 640;
const DUST_H = 400;
const baseDustCanvas = document.createElement('canvas');
baseDustCanvas.width = DUST_W;
baseDustCanvas.height = DUST_H;
const workDustCanvas = document.createElement('canvas');
workDustCanvas.width = DUST_W;
workDustCanvas.height = DUST_H;
const workDustCtx = workDustCanvas.getContext('2d');

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Prebake soft-bristle cloth wipe brush (streaky fibers!) for erasing dust mask
const brushCanvas = (() => {
  const size = 148;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, r * 0.14, r, r, r);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.56, 'rgba(0,0,0,0.92)');
  grad.addColorStop(0.82, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(r, r, r * 0.94, r * 0.86, 0, 0, Math.PI * 2);
  g.fill();
  // Subtle streaky fiber notches along the outer rim
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = 'rgba(0,0,0,0.28)';
  for (let i = -3; i <= 3; i++) {
    g.fillRect(0, r + i * 16 - 2, size, 3.5);
  }
  return c;
})();

// Prebake soft grey dust cloud puff sprite
const dustPuff = (() => {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 4, r, r, r);
  grad.addColorStop(0, 'rgba(206, 208, 212, 0.56)');
  grad.addColorStop(0.42, 'rgba(176, 178, 184, 0.28)');
  grad.addColorStop(0.75, 'rgba(148, 150, 158, 0.08)');
  grad.addColorStop(1, 'rgba(140, 142, 150, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
})();

// Prebake sunlit lint speck glow
const lintGlow = (() => {
  const size = 24;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 252, 244, 0.96)');
  grad.addColorStop(0.45, 'rgba(220, 218, 210, 0.36)');
  grad.addColorStop(1, 'rgba(200, 200, 200, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
})();

// Seeded airborne lint fibers & motes catching raking light
const lintList = (() => {
  const rand = mulberry32(20491);
  return Array.from({ length: LINT_COUNT }, () => ({
    x: rand(),
    y: rand(),
    len: 3 + rand() * 11,
    ang: rand() * Math.PI,
    driftX: 0.04 + rand() * 0.14,
    driftY: -(0.06 + rand() * 0.18),
    isHair: rand() < 0.52,
    alpha: 0.4 + rand() * 0.56,
    sz: 4 + rand() * 10,
  }));
})();

// Seeded dust puffs swirling away from cloth head
const cloudList = (() => {
  const rand = mulberry32(55123);
  return Array.from({ length: 22 }, () => ({
    ox: (rand() - 0.35) * 180,
    oy: (rand() - 0.65) * 130,
    sz: 85 + rand() * 145,
    alpha: 0.34 + rand() * 0.42,
    lift: 0.6 + rand() * 0.9,
  }));
})();

// Build authentic layered matte grey dust plate with settled corner drifts & surface lint
function buildBaseDust() {
  const g = baseDustCanvas.getContext('2d');
  g.clearRect(0, 0, DUST_W, DUST_H);

  // Primary matte grey dust veil
  const baseGrad = g.createLinearGradient(0, 0, DUST_W, DUST_H);
  baseGrad.addColorStop(0, 'rgba(136, 138, 142, 0.96)');
  baseGrad.addColorStop(0.45, 'rgba(154, 155, 159, 0.93)');
  baseGrad.addColorStop(1, 'rgba(122, 124, 129, 0.97)');
  g.fillStyle = baseGrad;
  g.fillRect(0, 0, DUST_W, DUST_H);

  // Heavier grey corner dust drifts & soft accumulation clouds
  const drifts = [
    [0, 0, 290, 'rgba(176, 177, 180, 0.55)'],
    [DUST_W, 0, 310, 'rgba(116, 118, 124, 0.46)'],
    [DUST_W * 0.45, DUST_H * 0.62, 260, 'rgba(182, 183, 186, 0.38)'],
    [0, DUST_H, 280, 'rgba(104, 106, 112, 0.52)'],
    [DUST_W, DUST_H, 300, 'rgba(162, 164, 168, 0.42)'],
  ];
  for (const [dx, dy, rad, col] of drifts) {
    const gr = g.createRadialGradient(dx, dy, 10, dx, dy, rad);
    gr.addColorStop(0, col);
    gr.addColorStop(1, 'rgba(130, 132, 136, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, DUST_W, DUST_H);
  }

  // Fine granular noise texture overlay from local /assets/noise.png
  if (noiseImg) {
    g.save();
    g.globalAlpha = 0.24;
    const pat = g.createPattern(noiseImg, 'repeat');
    if (pat) {
      g.fillStyle = pat;
      g.fillRect(0, 0, DUST_W, DUST_H);
    }
    g.restore();
  }

  // Resting micro-specks & tiny pale lint hairs trapped on the dusty glass
  const rand = mulberry32(8191);
  g.fillStyle = 'rgba(222, 224, 228, 0.56)';
  for (let i = 0; i < 420; i++) {
    const sx = rand() * DUST_W;
    const sy = rand() * DUST_H;
    const sr = 0.6 + rand() * 1.4;
    g.fillRect(sx, sy, sr, sr);
  }
  g.strokeStyle = 'rgba(232, 234, 236, 0.46)';
  g.lineWidth = 0.9;
  for (let i = 0; i < 46; i++) {
    const sx = rand() * DUST_W;
    const sy = rand() * DUST_H;
    const ang = rand() * Math.PI;
    const len = 4 + rand() * 10;
    g.beginPath();
    g.moveTo(sx, sy);
    g.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    g.stroke();
  }

  // Faint old linear scratch streaks in the dust
  g.strokeStyle = 'rgba(98, 100, 106, 0.28)';
  g.lineWidth = 2.2;
  for (let i = 0; i < 7; i++) {
    const sy = 38 + rand() * (DUST_H - 76);
    g.beginPath();
    g.moveTo(rand() * 120, sy);
    g.quadraticCurveTo(DUST_W * 0.5, sy + (rand() - 0.5) * 44, DUST_W - rand() * 100, sy + (rand() - 0.5) * 32);
    g.stroke();
  }
}

// Evaluate point along broad diagonal-sweeping cloth wipe path (normalized plate coords 0..1)
// Returns { x, y, ang, pass }
function sampleWipePath(t) {
  // 5 broad angled overlapping passes sweeping upper-left -> lower-right
  const segs = [
    { x0: -0.1, y0: 0.16, x1: 1.08, y1: 0.08, arch: -0.09 },
    { x0: 1.08, y0: 0.18, x1: -0.08, y1: 0.36, arch: 0.08 },
    { x0: -0.08, y0: 0.48, x1: 1.08, y1: 0.34, arch: -0.08 },
    { x0: 1.08, y0: 0.56, x1: -0.08, y1: 0.76, arch: 0.09 },
    { x0: -0.08, y0: 0.86, x1: 1.1, y1: 0.96, arch: -0.07 },
  ];
  const total = segs.length;
  const scaled = clamp(t, 0, 0.9999) * total;
  const idx = Math.floor(scaled);
  const u = scaled - idx;
  const s = segs[idx];
  const x = lerp(s.x0, s.x1, u);
  const y = lerp(s.y0, s.y1, u) + Math.sin(u * Math.PI) * s.arch;
  const dx = s.x1 - s.x0;
  const dy = s.y1 - s.y0 + Math.cos(u * Math.PI) * Math.PI * s.arch;
  return { x, y, ang: Math.atan2(dy, dx), pass: idx + 1 };
}

function drawCloth(cx, cy, ang, dustTint, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang * 0.16 - 0.12);
  ctx.scale(scale, scale);

  // Soft grounded shadow beneath folded linen cloth
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.moveTo(-66, -42);
  ctx.lineTo(74, -28);
  ctx.lineTo(86, 56);
  ctx.lineTo(-42, 68);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Back folded corner layer peeking out
  ctx.beginPath();
  ctx.moveTo(-58, -44);
  ctx.quadraticCurveTo(4, -56, 62, -38);
  ctx.quadraticCurveTo(78, 8, 66, 50);
  ctx.quadraticCurveTo(-8, 62, -62, 42);
  ctx.quadraticCurveTo(-76, -2, -58, -44);
  ctx.closePath();
  ctx.fillStyle = '#c4baa5';
  ctx.fill();
  ctx.strokeStyle = 'rgba(84, 76, 64, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Main upper draped square-folded linen handkerchief
  const cPath = new Path2D();
  cPath.moveTo(-62, -26);
  cPath.quadraticCurveTo(-8, -50, 56, -34);
  cPath.quadraticCurveTo(78, -6, 66, 36);
  cPath.quadraticCurveTo(22, 58, -42, 46);
  cPath.quadraticCurveTo(-74, 24, -62, -26);
  cPath.closePath();

  const clothGrad = ctx.createLinearGradient(-60, -48, 64, 52);
  clothGrad.addColorStop(0, '#f2ebdc');
  clothGrad.addColorStop(0.45, '#ded5c2');
  clothGrad.addColorStop(0.85, '#c2b8a3');
  clothGrad.addColorStop(1, '#afa490');
  ctx.fillStyle = clothGrad;
  ctx.fill(cPath);

  // Subtle linen weave texture & dust smear on leading edge
  ctx.save();
  ctx.clip(cPath);
  ctx.strokeStyle = 'rgba(130, 118, 98, 0.08)';
  ctx.lineWidth = 1;
  for (let i = -80; i <= 80; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, -60);
    ctx.lineTo(i + 12, 60);
    ctx.stroke();
  }
  if (dustTint > 0.05) {
    const smGrad = ctx.createRadialGradient(34, 18, 6, 28, 12, 62);
    smGrad.addColorStop(0, `rgba(116, 118, 124, ${0.42 * dustTint})`);
    smGrad.addColorStop(1, 'rgba(120, 122, 126, 0)');
    ctx.fillStyle = smGrad;
    ctx.fillRect(-90, -70, 180, 140);
  }
  ctx.restore();

  // Overlapping corner flap shadow & crisp fabric creases
  ctx.beginPath();
  ctx.moveTo(-48, -18);
  ctx.quadraticCurveTo(-4, 6, 58, -10);
  ctx.lineTo(62, 14);
  ctx.quadraticCurveTo(-2, 28, -56, 12);
  ctx.closePath();
  ctx.fillStyle = 'rgba(120, 110, 92, 0.14)';
  ctx.fill();

  ctx.strokeStyle = 'rgba(104, 94, 78, 0.36)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-50, -20);
  ctx.quadraticCurveTo(-2, 2, 56, -12);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 250, 240, 0.62)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-46, 10);
  ctx.quadraticCurveTo(-4, -2, 54, 16);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(98, 88, 74, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-36, 30);
  ctx.quadraticCurveTo(10, 22, 48, 32);
  ctx.stroke();

  // Stitched hem border highlight
  ctx.strokeStyle = 'rgba(255, 248, 232, 0.5)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.stroke(cPath);
  ctx.setLineDash([]);

  ctx.restore();
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(proxy.p);
}

function render(p) {
  p = clamp(p, 0, 1);

  // Wipe progress runs from 0.04 to 0.92; final beat clears cleanly and tucks cloth aside
  const wipeT = clamp((p - 0.03) / 0.89, 0, 1);
  const dustLift = Math.pow(clamp(1 - Math.abs(p - 0.5) / 0.44, 0, 1), 1.25);
  const clarity = Math.round(lerp(4, 100, smoothstep(0.04, 0.92, p)));
  const activePass = p < 0.05 ? 0 : p > 0.93 ? PASS_COUNT : sampleWipePath(wipeT).pass;
  const activeStep = p < 0.16 ? 0 : p < 0.84 ? 1 : 2;

  clarityVal.textContent = `${clarity}%`;
  lintVal.textContent = `${Math.round(dustLift * 100)}%`;
  clarityFill.style.width = `${clarity}%`;
  passLabel.textContent = `Pass ${activePass} / ${PASS_COUNT}`;

  stepEls.forEach((el, idx) => el.classList.toggle('active', idx === activeStep));
  if (activeStep === 0) {
    stateLabel.textContent = 'Surface Veiled';
    footLabel.textContent = 'Raking north light · Cloth poised';
  } else if (activeStep === 1) {
    stateLabel.textContent = 'Wiping Dust';
    footLabel.textContent = 'Broad linen pass · Lint airborne';
  } else {
    stateLabel.textContent = 'Glass Spotless';
    footLabel.textContent = 'Clear museum plate · Zero haze';
  }

  // Build updated masked dust layer deterministically from scroll progress
  workDustCtx.globalCompositeOperation = 'source-over';
  workDustCtx.globalAlpha = 1;
  workDustCtx.clearRect(0, 0, DUST_W, DUST_H);
  workDustCtx.drawImage(baseDustCanvas, 0, 0);

  if (wipeT > 0.005) {
    workDustCtx.save();
    workDustCtx.globalCompositeOperation = 'destination-out';
    // Carve broad overlapping wipe strokes using streaky cloth brush stamps
    const steps = Math.max(2, Math.floor(wipeT * 115));
    for (let i = 0; i <= steps; i++) {
      const u = (i / steps) * wipeT;
      const pt = sampleWipePath(u);
      const bx = pt.x * DUST_W;
      const by = pt.y * DUST_H;
      const bs = 148 * 1.15;
      workDustCtx.globalAlpha = 0.84;
      workDustCtx.drawImage(brushCanvas, bx - bs * 0.5, by - bs * 0.5, bs, bs);
    }
    workDustCtx.restore();

    // Faint residual grey smear ribbons trailing near the active pass edges during mid-wipe
    if (dustLift > 0.08 && wipeT < 0.96) {
      workDustCtx.save();
      const head = sampleWipePath(wipeT);
      const hx = head.x * DUST_W;
      const hy = head.y * DUST_H;
      const smearGrad = workDustCtx.createRadialGradient(hx, hy, 22, hx, hy, 128);
      smearGrad.addColorStop(0, 'rgba(182, 184, 188, 0.24)');
      smearGrad.addColorStop(1, 'rgba(182, 184, 188, 0)');
      workDustCtx.fillStyle = smearGrad;
      workDustCtx.fillRect(0, 0, DUST_W, DUST_H);
      workDustCtx.restore();
    }
  }

  // Final crisp dissolve at 94..100% ensures spotless edge-to-edge museum glass
  const finalDustAlpha = 1 - smoothstep(0.91, 0.99, p);

  // Clear backdrop
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#151618';
  ctx.fillRect(0, 0, W, H);

  // Layout framed museum glass print cleanly to the right of left rail
  const railSafe = W > 820 ? 372 : 28;
  const availW = W - railSafe - 52;
  const availH = H - 84;
  const plateW = Math.min(availW, Math.max(460, availH * 1.56));
  const plateH = Math.min(availH, plateW * 0.64);
  const plateX = railSafe + (availW - plateW) * 0.5;
  const plateY = (H - plateH) * 0.5;

  // Raking cool-white north-window light beam crossing background from upper-right
  ctx.save();
  const shaftGrad = ctx.createLinearGradient(W, 0, plateX - 100, H);
  shaftGrad.addColorStop(0, `rgba(235, 240, 248, ${0.14 + dustLift * 0.08})`);
  shaftGrad.addColorStop(0.55, `rgba(220, 226, 236, ${0.04 + dustLift * 0.05})`);
  shaftGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shaftGrad;
  ctx.beginPath();
  ctx.moveTo(W * 0.52, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, H * 0.42);
  ctx.lineTo(plateX - 80, H);
  ctx.lineTo(plateX - 240, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Outer museum frame shadow & matte dark steel bezel
  const framePad = 14;
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 22;
  ctx.fillStyle = '#202124';
  ctx.fillRect(plateX - framePad, plateY - framePad, plateW + framePad * 2, plateH + framePad * 2);
  ctx.restore();

  ctx.strokeStyle = 'rgba(241, 239, 233, 0.16)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(
    plateX - framePad + 0.5,
    plateY - framePad + 0.5,
    plateW + framePad * 2 - 1,
    plateH + framePad * 2 - 1
  );

  // Brass corner museum mounting clips
  const clipPositions = [
    [plateX - 6, plateY - 6],
    [plateX + plateW - 8, plateY - 6],
    [plateX - 6, plateY + plateH - 8],
    [plateX + plateW - 8, plateY + plateH - 8],
  ];
  ctx.fillStyle = '#a8926d';
  for (const [cx, cy] of clipPositions) {
    ctx.fillRect(cx, cy, 14, 14);
    ctx.strokeStyle = 'rgba(255, 240, 210, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx + 0.5, cy + 0.5, 13, 13);
  }

  // Draw crisp photograph plate & masked dust overlay
  ctx.save();
  ctx.beginPath();
  ctx.rect(plateX, plateY, plateW, plateH);
  ctx.clip();

  if (artImg) {
    ctx.drawImage(artImg, plateX, plateY, plateW, plateH);
  } else {
    ctx.fillStyle = '#283038';
    ctx.fillRect(plateX, plateY, plateW, plateH);
  }

  // Soft grey dust overlay clipped neatly to glass plate
  if (finalDustAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = finalDustAlpha;
    ctx.drawImage(workDustCanvas, plateX, plateY, plateW, plateH);
    ctx.restore();
  }

  // Subtle diagonal glass reflection sheen (sharper & brighter once glass is clean!)
  const glintAlpha = 0.04 + smoothstep(0.45, 1.0, p) * 0.11;
  const glint = ctx.createLinearGradient(plateX, plateY, plateX + plateW * 0.65, plateY + plateH * 0.85);
  glint.addColorStop(0, `rgba(255, 255, 255, ${glintAlpha})`);
  glint.addColorStop(0.26, `rgba(255, 255, 255, ${glintAlpha * 0.3})`);
  glint.addColorStop(0.4, 'rgba(255, 255, 255, 0)');
  glint.addColorStop(0.72, 'rgba(255, 255, 255, 0)');
  glint.addColorStop(0.78, `rgba(255, 255, 255, ${glintAlpha * 0.6})`);
  glint.addColorStop(0.84, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glint;
  ctx.fillRect(plateX, plateY, plateW, plateH);

  ctx.restore(); // End plate clip

  // Beveled inner glass rim highlight
  ctx.strokeStyle = `rgba(241, 239, 233, ${0.14 + smoothstep(0.5, 1.0, p) * 0.22})`;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(plateX + 0.5, plateY + 0.5, plateW - 1, plateH - 1);

  // Cloth position: resting cleanly on top-left glass corner at p=0 (clear of copy),
  // sweeping stroke head mid-scroll, tucked neatly inside bottom-right corner at p=1
  let clothX;
  let clothY;
  let clothAng;
  if (p < 0.04) {
    clothX = plateX + 78;
    clothY = plateY + 62;
    clothAng = -0.25;
  } else if (p > 0.94) {
    clothX = plateX + plateW - 74;
    clothY = plateY + plateH - 58;
    clothAng = 0.22;
  } else {
    const pt = sampleWipePath(wipeT);
    clothX = plateX + pt.x * plateW;
    clothY = plateY + pt.y * plateH;
    clothAng = pt.ang;
  }

  // Billowing grey dust clouds lifting off the moving cloth head into the raking light
  if (dustLift > 0.03) {
    ctx.save();
    for (let i = 0; i < cloudList.length; i++) {
      const c = cloudList[i];
      const cx = clothX + c.ox * (0.65 + dustLift * 0.6) - 24;
      const cy = clothY + c.oy * c.lift - dustLift * 46;
      const sz = c.sz * (0.7 + dustLift * 0.55);
      ctx.globalAlpha = c.alpha * dustLift * 0.85;
      ctx.drawImage(dustPuff, cx - sz * 0.5, cy - sz * 0.5, sz, sz);
    }
    ctx.restore();
  }

  // Folded linen polishing cloth
  const clothScale = p > 0.93 ? lerp(1.0, 0.78, smoothstep(0.93, 1.0, p)) : 1.02;
  drawCloth(clothX, clothY, clothAng, clamp(wipeT * 1.4, 0, 1), clothScale);

  // Airborne sunlit lint filaments & floating dust motes catching raking window light
  const lintAlpha = 0.22 + dustLift * 0.78;
  ctx.save();
  for (let i = 0; i < lintList.length; i++) {
    const l = lintList[i];
    const lx = plateX + ((l.x + l.driftX * p + 1) % 1) * (plateW + 120) - 60;
    const ly = plateY + ((l.y + l.driftY * p + 1) % 1) * (plateH + 100) - 50;
    const a = l.alpha * lintAlpha * (p > 0.9 ? 1 - smoothstep(0.9, 1.0, p) * 0.65 : 1);
    ctx.globalAlpha = a;
    if (l.isHair) {
      ctx.strokeStyle = 'rgba(248, 246, 240, 0.92)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + Math.cos(l.ang + p * 0.6) * l.len, ly + Math.sin(l.ang + p * 0.6) * l.len);
      ctx.stroke();
    } else {
      ctx.drawImage(lintGlow, lx - l.sz * 0.5, ly - l.sz * 0.5, l.sz, l.sz);
    }
  }
  ctx.restore();
}

const proxy = { p: 0 };

let loadedCount = 0;
function onAssetLoad() {
  loadedCount++;
  buildBaseDust();
  render(proxy.p);
}

artImg = new Image();
artImg.onload = onAssetLoad;
artImg.src = '/assets/abstract-07.jpg';

noiseImg = new Image();
noiseImg.onload = onAssetLoad;
noiseImg.src = '/assets/noise.png';

// Build initial dust immediately so first paint is never empty
buildBaseDust();
resize();
window.addEventListener('resize', resize);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub,
    },
    onUpdate: () => render(proxy.p),
  });
} else {
  ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      proxy.p = self.progress;
      render(proxy.p);
    },
  });
  render(0);
}
