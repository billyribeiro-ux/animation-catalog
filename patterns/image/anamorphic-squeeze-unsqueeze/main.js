import gsap from 'gsap';

const DURATION = 1.55;
const SQUEEZE_FACTOR = 2.0;

// True un-squeezed 2.39:1 CinemaScope master canvas coordinates
const SCENE_W = 1152;
const SCENE_H = 482;

const BOKEH = [
  { x: 0.08, y: 0.24, r: 34, c: 'rgba(255, 168, 66, 0.56)' },
  { x: 0.14, y: 0.62, r: 22, c: 'rgba(255, 74, 88, 0.58)' },
  { x: 0.19, y: 0.36, r: 46, c: 'rgba(56, 152, 255, 0.32)' },
  { x: 0.24, y: 0.72, r: 28, c: 'rgba(255, 196, 110, 0.52)' },
  { x: 0.45, y: 0.22, r: 26, c: 'rgba(84, 210, 255, 0.45)' },
  { x: 0.51, y: 0.68, r: 38, c: 'rgba(255, 86, 112, 0.46)' },
  { x: 0.57, y: 0.31, r: 20, c: 'rgba(255, 224, 155, 0.68)' },
  { x: 0.64, y: 0.59, r: 42, c: 'rgba(48, 138, 255, 0.36)' },
  { x: 0.72, y: 0.26, r: 30, c: 'rgba(255, 174, 88, 0.58)' },
  { x: 0.79, y: 0.70, r: 24, c: 'rgba(255, 64, 92, 0.56)' },
  { x: 0.84, y: 0.35, r: 52, c: 'rgba(66, 186, 255, 0.30)' },
  { x: 0.89, y: 0.62, r: 30, c: 'rgba(255, 214, 128, 0.60)' },
  { x: 0.93, y: 0.24, r: 22, c: 'rgba(255, 102, 132, 0.52)' },
  { x: 0.04, y: 0.78, r: 40, c: 'rgba(54, 146, 255, 0.28)' },
  { x: 0.60, y: 0.79, r: 19, c: 'rgba(130, 240, 255, 0.62)' },
  { x: 0.76, y: 0.46, r: 16, c: 'rgba(255, 236, 188, 0.74)' },
];

// Pre-render the master un-squeezed 2.39:1 cinema frame (without horizontal flare, which animates separately!)
function buildCinemaMaster() {
  const c = document.createElement('canvas');
  c.width = SCENE_W;
  c.height = SCENE_H;
  const ctx = c.getContext('2d');

  // Atmospheric night street sky & city canyon gradient
  const bg = ctx.createLinearGradient(0, 0, SCENE_W, SCENE_H);
  bg.addColorStop(0, '#070b14');
  bg.addColorStop(0.32, '#0d1b33');
  bg.addColorStop(0.68, '#111d36');
  bg.addColorStop(1, '#080b12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SCENE_W, SCENE_H);

  // Subtle out-of-focus urban architecture silhouettes in deep background
  ctx.fillStyle = 'rgba(4, 7, 14, 0.68)';
  const towers = [
    [0, 120, 140],
    [130, 75, 110],
    [250, 150, 120],
    [520, 95, 145],
    [680, 140, 120],
    [820, 62, 160],
    [990, 118, 170],
  ];
  for (const [tx, ty, tw] of towers) {
    ctx.fillRect(tx, ty, tw, SCENE_H - ty);
  }

  // Wet asphalt reflection band along bottom fifth
  const road = ctx.createLinearGradient(0, SCENE_H * 0.76, 0, SCENE_H);
  road.addColorStop(0, 'rgba(18, 34, 62, 0.35)');
  road.addColorStop(0.5, 'rgba(8, 12, 22, 0.85)');
  road.addColorStop(1, '#04060b');
  ctx.fillStyle = road;
  ctx.fillRect(0, SCENE_H * 0.76, SCENE_W, SCENE_H * 0.24);

  // Luminous circular cinema moon / clock dial (unmistakable circle reference!)
  const moonX = SCENE_W * 0.145;
  const moonY = SCENE_H * 0.23;
  const moonR = 46;
  const moonGlow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, moonR * 2.2);
  moonGlow.addColorStop(0, 'rgba(206, 232, 255, 0.42)');
  moonGlow.addColorStop(1, 'rgba(60, 120, 220, 0)');
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#dcebff';
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(18, 34, 62, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR - 8, 0, Math.PI * 2);
  ctx.stroke();
  // Clock ticks & hands
  ctx.strokeStyle = 'rgba(14, 24, 46, 0.72)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(moonX + Math.cos(a) * (moonR - 18), moonY + Math.sin(a) * (moonR - 18));
    ctx.lineTo(moonX + Math.cos(a) * (moonR - 10), moonY + Math.sin(a) * (moonR - 10));
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(moonX, moonY);
  ctx.lineTo(moonX + 16, moonY - 12);
  ctx.moveTo(moonX, moonY);
  ctx.lineTo(moonX - 10, moonY - 22);
  ctx.stroke();

  // Bokeh orbs — creamy out-of-focus optical cinema discs drawn ROUND in 2.39:1 coordinates
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const b of BOKEH) {
    const bx = b.x * SCENE_W;
    const by = b.y * SCENE_H;
    const coreC = b.c.replace(/[\d.]+\)$/, '0.42)');
    const rimC = b.c.replace(/[\d.]+\)$/, '0.68)');
    const zeroC = b.c.replace(/[\d.]+\)$/, '0)');
    const grad = ctx.createRadialGradient(bx, by, 0, bx, by, b.r * 1.12);
    grad.addColorStop(0, coreC);
    grad.addColorStop(0.68, rimC);
    grad.addColorStop(0.86, zeroC);
    grad.addColorStop(1, zeroC);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, b.r * 1.12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Second distant out-of-focus neon marquee disc on far right
  const discX = SCENE_W * 0.855;
  const discY = SCENE_H * 0.44;
  ctx.strokeStyle = 'rgba(255, 118, 92, 0.58)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(discX, discY, 54, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(110, 206, 255, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(discX, discY, 38, 0, Math.PI * 2);
  ctx.stroke();

  // Distant oncoming car headlamp (lower-right background so horizontal flare slices cleanly beneath eyes)
  const lampX = SCENE_W * 0.69;
  const lampY = SCENE_H * 0.62;
  const lampHalo = ctx.createRadialGradient(lampX, lampY, 2, lampX, lampY, 96);
  lampHalo.addColorStop(0, 'rgba(235, 248, 255, 1)');
  lampHalo.addColorStop(0.18, 'rgba(92, 192, 255, 0.82)');
  lampHalo.addColorStop(0.58, 'rgba(26, 92, 255, 0.24)');
  lampHalo.addColorStop(1, 'rgba(10, 30, 110, 0)');
  ctx.fillStyle = lampHalo;
  ctx.beginPath();
  ctx.arc(lampX, lampY, 96, 0, Math.PI * 2);
  ctx.fill();

  // Moody chiaroscuro film-noir silhouette portrait (true human proportions in 2.39:1)
  const fx = SCENE_W * 0.36;
  const fy = SCENE_H * 0.46;

  // Tailored trench coat shoulders with subtle warm/cool cinema rim highlights
  const coatGrad = ctx.createLinearGradient(fx - 150, fy + 85, fx + 150, SCENE_H);
  coatGrad.addColorStop(0, '#161314');
  coatGrad.addColorStop(0.42, '#08090f');
  coatGrad.addColorStop(0.84, '#0c1b30');
  coatGrad.addColorStop(1, '#183760');
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.moveTo(fx - 178, SCENE_H);
  ctx.quadraticCurveTo(fx - 148, fy + 104, fx - 54, fy + 84);
  ctx.lineTo(fx + 54, fy + 84);
  ctx.quadraticCurveTo(fx + 148, fy + 106, fx + 178, SCENE_H);
  ctx.closePath();
  ctx.fill();

  // Subtle shoulder rim lighting
  ctx.strokeStyle = 'rgba(255, 178, 112, 0.38)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(fx - 170, SCENE_H - 12);
  ctx.quadraticCurveTo(fx - 142, fy + 104, fx - 56, fy + 85);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(86, 186, 255, 0.52)';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(fx + 56, fy + 85);
  ctx.quadraticCurveTo(fx + 142, fy + 106, fx + 170, SCENE_H - 12);
  ctx.stroke();

  // Sculpted dark flowing hair silhouette framing face in three-quarter noir angle
  ctx.fillStyle = '#07090f';
  ctx.beginPath();
  ctx.ellipse(fx - 8, fy + 4, 86, 112, -0.04, 0, Math.PI * 2);
  ctx.fill();

  // Softly lit neck column
  const neckGrad = ctx.createLinearGradient(fx - 26, fy + 50, fx + 28, fy + 108);
  neckGrad.addColorStop(0, '#c88b68');
  neckGrad.addColorStop(0.45, '#3b2421');
  neckGrad.addColorStop(1, '#112540');
  ctx.fillStyle = neckGrad;
  ctx.fillRect(fx - 24, fy + 56, 48, 56);

  // Sculpted chiaroscuro face shape (three-quarter Rembrandt profile shadow!)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(fx - 2, fy - 86);
  ctx.bezierCurveTo(fx + 52, fy - 84, fx + 64, fy - 24, fx + 58, fy + 18);
  ctx.bezierCurveTo(fx + 52, fy + 52, fx + 28, fy + 76, fx + 4, fy + 79);
  ctx.bezierCurveTo(fx - 26, fy + 76, fx - 54, fy + 50, fx - 58, fy + 16);
  ctx.bezierCurveTo(fx - 64, fy - 28, fx - 48, fy - 86, fx - 2, fy - 86);
  ctx.closePath();

  const faceGrad = ctx.createLinearGradient(fx - 62, fy - 42, fx + 60, fy + 26);
  faceGrad.addColorStop(0, '#f3c19a');
  faceGrad.addColorStop(0.28, '#be7a58');
  faceGrad.addColorStop(0.5, '#362123');
  faceGrad.addColorStop(0.76, '#141c2c');
  faceGrad.addColorStop(0.95, '#2b6cb0');
  faceGrad.addColorStop(1, '#79c8ff');
  ctx.fillStyle = faceGrad;
  ctx.fill();
  ctx.clip();

  // Moody cinema brow / eye-socket shadows instead of cartoon round eyes
  ctx.fillStyle = 'rgba(12, 10, 16, 0.56)';
  ctx.beginPath();
  ctx.ellipse(fx - 24, fy - 14, 18, 9, 0.08, 0, Math.PI * 2);
  ctx.ellipse(fx + 22, fy - 13, 19, 10, -0.06, 0, Math.PI * 2);
  ctx.fill();

  // Subtle lit glint inside left eye & subtle nose-bridge highlight
  ctx.fillStyle = 'rgba(255, 232, 208, 0.85)';
  ctx.beginPath();
  ctx.arc(fx - 20, fy - 14, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(160, 224, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(fx + 20, fy - 13, 2.0, 0, Math.PI * 2);
  ctx.fill();

  // Warm key highlight sweeping cheek and nose bridge
  const key = ctx.createRadialGradient(fx - 34, fy + 8, 6, fx - 24, fy + 4, 48);
  key.addColorStop(0, 'rgba(255, 208, 162, 0.42)');
  key.addColorStop(1, 'rgba(255, 180, 120, 0)');
  ctx.fillStyle = key;
  ctx.fillRect(fx - 70, fy - 60, 110, 120);

  // Subtle sculpted lips highlight
  ctx.fillStyle = 'rgba(182, 92, 82, 0.65)';
  ctx.beginPath();
  ctx.ellipse(fx - 2, fy + 38, 16, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 212, 192, 0.35)';
  ctx.beginPath();
  ctx.ellipse(fx - 4, fy + 40, 10, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Hair lock curving across forehead
  ctx.fillStyle = '#090b12';
  ctx.beginPath();
  ctx.moveTo(fx - 64, fy - 10);
  ctx.quadraticCurveTo(fx - 54, fy - 86, fx + 12, fy - 90);
  ctx.quadraticCurveTo(fx + 62, fy - 76, fx + 62, fy - 24);
  ctx.quadraticCurveTo(fx + 32, fy - 60, fx - 12, fy - 64);
  ctx.quadraticCurveTo(fx - 44, fy - 52, fx - 64, fy - 10);
  ctx.fill();

  // Crisp glowing hoop earring (unmistakable circle/oval proportion cue!)
  ctx.strokeStyle = '#ffcf82';
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.arc(fx - 64, fy + 24, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#79c8ff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(fx + 64, fy + 24, 15, 0, Math.PI * 2);
  ctx.stroke();

  // Fine cinema film grain overlay
  const grain = document.createElement('canvas');
  grain.width = 160;
  grain.height = 160;
  const gctx = grain.getContext('2d');
  const gImg = gctx.createImageData(160, 160);
  let seed = 31337;
  for (let i = 0; i < gImg.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = 112 + (seed % 34);
    gImg.data[i] = v;
    gImg.data[i + 1] = v;
    gImg.data[i + 2] = v;
    gImg.data[i + 3] = 16;
  }
  gctx.putImageData(gImg, 0, 0);
  ctx.fillStyle = ctx.createPattern(grain, 'repeat');
  ctx.fillRect(0, 0, SCENE_W, SCENE_H);

  return c;
}

const canvas = document.getElementById('cinema');
const ctx = canvas.getContext('2d');
const btn = document.getElementById('unsqueeze-btn');
const btnLabel = document.getElementById('btn-label');
const valRatio = document.getElementById('val-ratio');
const valFactor = document.getElementById('val-factor');
const valBokeh = document.getElementById('val-bokeh');
const valFlare = document.getElementById('val-flare');

const master = buildCinemaMaster();
const proxy = { p: 0 };
let expanded = false;

function drawAnamorphicFlare(gx, gy, gw, gh, p) {
  // Source lamp in normalized master coords (0.69, 0.62) — slices cleanly across background & collar below eyes
  const fx = gx + gw * 0.69;
  const fy = gy + gh * 0.62;

  ctx.save();
  // Clip strictly inside the cinema aperture gate
  ctx.beginPath();
  ctx.rect(gx, gy, gw, gh);
  ctx.clip();
  ctx.globalCompositeOperation = 'screen';

  // At p=0: tight vertical/isotropic hotspot. As p->1: streaks wildly HORIZONTALLY across the full frame!
  const halfLen = gw * (0.09 + p * 0.88);
  const thick = 26 - p * 12;

  // Wide atmospheric cobalt aura along optical axis
  const aura = ctx.createRadialGradient(fx, fy, 4, fx, fy, Math.max(40, halfLen * 0.72));
  aura.addColorStop(0, `rgba(110, 204, 255, ${0.42 + p * 0.34})`);
  aura.addColorStop(0.45, `rgba(28, 108, 255, ${0.14 + p * 0.24})`);
  aura.addColorStop(1, 'rgba(10, 40, 140, 0)');
  ctx.save();
  ctx.translate(fx, fy);
  ctx.scale(1, 0.14 + (1 - p) * 0.32);
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(40, halfLen * 0.72), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Razor-sharp horizontal blue anamorphic streak line
  const hGrad = ctx.createLinearGradient(fx - halfLen, fy, fx + halfLen, fy);
  hGrad.addColorStop(0, 'rgba(30, 120, 255, 0)');
  hGrad.addColorStop(0.28, `rgba(42, 148, 255, ${0.28 + p * 0.56})`);
  hGrad.addColorStop(0.5, `rgba(215, 245, 255, ${0.58 + p * 0.42})`);
  hGrad.addColorStop(0.72, `rgba(42, 148, 255, ${0.28 + p * 0.56})`);
  hGrad.addColorStop(1, 'rgba(30, 120, 255, 0)');

  ctx.fillStyle = hGrad;
  ctx.fillRect(fx - halfLen, fy - thick * 0.32, halfLen * 2, thick * 0.64);

  // Hot white-cyan core razor beam
  ctx.fillStyle = hGrad;
  ctx.fillRect(fx - halfLen * 0.92, fy - (1.8 + p * 2.2), halfLen * 1.84, 3.6 + p * 4.4);

  // Secondary offset parallel blue streak (classic vintage C-series coating reflection)
  if (p > 0.18) {
    const subA = (p - 0.18) / 0.82;
    ctx.globalAlpha = subA * 0.52;
    ctx.fillStyle = hGrad;
    ctx.fillRect(gx, fy - 18, gw, 2.2);
    ctx.fillRect(gx, fy + 21, gw, 2.0);
    ctx.globalAlpha = 1;
  }

  // Soft vertical optical star-spike shrinks as horizontal streak dominates
  const vAlpha = Math.max(0.08, 0.72 * (1 - p * 0.85));
  const vGrad = ctx.createLinearGradient(fx, fy - 76, fx, fy + 76);
  vGrad.addColorStop(0, 'rgba(90, 190, 255, 0)');
  vGrad.addColorStop(0.5, `rgba(200, 240, 255, ${vAlpha})`);
  vGrad.addColorStop(1, 'rgba(90, 190, 255, 0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(fx - 3, fy - 76, 6, 152);

  // Secondary ghost rings sliding horizontally along lens axis
  const ghostAlpha = p * 0.48;
  if (ghostAlpha > 0.04) {
    const gX1 = gx + gw * (0.48 - p * 0.22);
    ctx.strokeStyle = `rgba(64, 180, 255, ${ghostAlpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(gX1, fy, 18 + p * 12, 18 + p * 12, 0, 0, Math.PI * 2);
    ctx.stroke();

    const gX2 = gx + gw * (0.58 - p * 0.44);
    ctx.fillStyle = `rgba(255, 166, 98, ${ghostAlpha * 0.32})`;
    ctx.beginPath();
    ctx.arc(gX2, fy, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bright central specular point
  const core = ctx.createRadialGradient(fx, fy, 0, fx, fy, 18);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.4, 'rgba(155, 228, 255, 0.9)');
  core.addColorStop(1, 'rgba(40, 120, 255, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(fx, fy, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function renderFrame() {
  const p = Math.max(0, Math.min(1, proxy.p));
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  // Max target 2.39:1 widescreen gate fitted comfortably inside viewport
  const maxGateW = Math.min(w - 24, h * (SCENE_W / SCENE_H));
  const gateH = maxGateW * (SCENE_H / SCENE_W);
  const stretchScale = 1 / SQUEEZE_FACTOR + (1 - 1 / SQUEEZE_FACTOR) * p; // 0.5 -> 1.0
  const gateW = maxGateW * stretchScale;
  const gx = (w - gateW) * 0.5;
  const gy = (h - gateH) * 0.5;

  // Background projector darkroom matte framing
  const maxLeft = (w - maxGateW) * 0.5;
  ctx.fillStyle = '#030408';
  ctx.fillRect(maxLeft, gy, maxGateW, gateH);

  // Subtle dashed outer guide showing final 2.39:1 scope width when still squeezed
  ctx.save();
  ctx.strokeStyle = 'rgba(130, 198, 255, 0.22)';
  ctx.setLineDash([5, 6]);
  ctx.lineWidth = 1;
  ctx.strokeRect(maxLeft, gy, maxGateW, gateH);
  ctx.restore();

  // Horizontal projection scale arrows in matte wings while squeezed
  if (p < 0.94) {
    const arrowAlpha = (1 - p) * 0.55;
    ctx.save();
    ctx.strokeStyle = `rgba(92, 188, 255, ${arrowAlpha})`;
    ctx.fillStyle = `rgba(92, 188, 255, ${arrowAlpha})`;
    ctx.lineWidth = 1.5;
    const midY = gy + gateH * 0.5;
    // Left outward arrow
    if (gx - maxLeft > 30) {
      ctx.beginPath();
      ctx.moveTo(gx - 12, midY);
      ctx.lineTo(maxLeft + 14, midY);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(maxLeft + 10, midY);
      ctx.lineTo(maxLeft + 20, midY - 5);
      ctx.lineTo(maxLeft + 20, midY + 5);
      ctx.closePath();
      ctx.fill();
    }
    // Right outward arrow
    if (maxLeft + maxGateW - (gx + gateW) > 30) {
      const rEdge = maxLeft + maxGateW;
      ctx.beginPath();
      ctx.moveTo(gx + gateW + 12, midY);
      ctx.lineTo(rEdge - 14, midY);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rEdge - 10, midY);
      ctx.lineTo(rEdge - 20, midY - 5);
      ctx.lineTo(rEdge - 20, midY + 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Draw the cinema frame horizontally compressed/expanded to EXACT gateW × gateH
  ctx.drawImage(master, gx, gy, gateW, gateH);

  // Layer the animated cobalt-blue anamorphic horizontal streak flare
  drawAnamorphicFlare(gx, gy, gateW, gateH, p);

  // Crisp optical gate border & ratio stamp
  ctx.strokeStyle = p > 0.88 ? 'rgba(130, 210, 255, 0.72)' : 'rgba(243, 241, 236, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(gx, gy, gateW, gateH);

  // Small cinema corner framing brackets inside gate
  const bk = 12;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 1.5;
  const corners = [
    [gx + 8, gy + 8, 1, 1],
    [gx + gateW - 8, gy + 8, -1, 1],
    [gx + 8, gy + gateH - 8, 1, -1],
    [gx + gateW - 8, gy + gateH - 8, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * bk);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * bk, cy);
    ctx.stroke();
  }

  // Subtle ratio chip above top-left corner of active gate (outside image)
  const ratioVal = (SCENE_W / SCENE_H) * stretchScale;
  ctx.fillStyle = p > 0.88 ? '#6bc2ff' : 'rgba(243, 241, 236, 0.64)';
  ctx.font = '600 10px "Inter Var", sans-serif';
  ctx.textBaseline = 'bottom';
  ctx.fillText(
    p < 0.15 ? 'SQUEEZED GATE · 1.19:1' : p < 0.85 ? `DE-SQUEEZING · ${ratioVal.toFixed(2)}:1` : 'CINEMASCOPE · 2.39:1',
    gx,
    gy - 7
  );

  ctx.restore();

  // Bottom bar readouts
  const hFactor = 1 + p * (SQUEEZE_FACTOR - 1);
  valRatio.textContent = `${ratioVal.toFixed(2)} : 1`;
  valFactor.textContent = p < 0.15 ? `${hFactor.toFixed(2)}× (Squeezed)` : p < 0.85 ? `${hFactor.toFixed(2)}× (Stretching)` : `${hFactor.toFixed(2)}× (True Scale)`;
  valBokeh.textContent = p < 0.2 ? 'Vertical 2:1 Oval' : p < 0.82 ? 'Opening Ellipse' : 'Round Disc';
  valFlare.textContent = `${Math.round(12 + p * 88)}%`;
}

function toggle() {
  expanded = !expanded;
  btnLabel.textContent = expanded ? 'Re-squeeze 2×' : 'Un-squeeze 2×';
  gsap.killTweensOf(proxy);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) {
    proxy.p = expanded ? 1 : 0;
    renderFrame();
    return;
  }
  gsap.to(proxy, {
    p: expanded ? 1 : 0,
    duration: DURATION,
    ease: 'power2.inOut',
    onUpdate: renderFrame,
  });
}

btn.addEventListener('click', toggle);
window.addEventListener('resize', renderFrame);
renderFrame();
